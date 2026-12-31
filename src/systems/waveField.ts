// The small waves on the water, worked out as real ones: the surface is a grid of heights, each pulled toward its neighbours,
// so rings from different splashes run through each other, add up where crests meet, bounce off the glass and go round a stone
// that stands out of the water. High with the showcase look only (config/touch.ts); systems/ripples.ts draws plain rings otherwise.
// Only what you see: nothing in the game reads it. When the water is still again it costs nothing.
import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat } from "three";
import { TANK, bowlRadius } from "#config";
import { floorHeight, maxGround } from "#scene/ground";
import { GLASS_GAP, rippleLook } from "#scene/waterSurface";
import type { Bar } from "./leafBend";

/** the smallest distance between two heights: 5 mm */
const CELL = 0.05;
/** how fast a small wave runs (about 23 cm a second in life; much faster than this and steps this long blow up) */
const SPEED = 1.9;
/** one step of the water, seconds, and the most steps in a frame (a slow device's waves run slower rather than cost more) */
const STEP = 1 / 60, MOST_STEPS = 3;
/** how fast waves die down, and how much faster the finest ones do */
const CALM = 0.8, SMOOTH = 0.0025;
/** a splash bobs up and down this fast (radians a second) and this long (seconds), sending out one ring after another */
const BOB = 36, BOBS = 0.13;
/** the highest a wave can stand: 5 mm */
const HIGHEST = 0.05;
/** below this the water is still */
const STILL = 1.2e-4;

export class WaveField {
  private nx = 0;
  private nz = 0;
  private cell = CELL;
  private h = new Float32Array(0);
  private v = new Float32Array(0);
  /** 1 where there is water, 0 past the glass and where a stone or dry land breaks the surface */
  private wet = new Uint8Array(0);
  private tex: DataTexture | null = null;
  private data = new Uint16Array(0);
  /** how far the whole surface stands off the water line: rounding and splashes at the glass leave a little, taken off again */
  private level = 0;
  /** splashes still bobbing */
  private bobs: { x: number; z: number; s: number; push: number; t: number }[] = [];
  private owed = 0;
  private moving = false;
  private stale = true;
  /** the most heights it may keep (a big tank's lie further apart); 0: off */
  private most = 0;
  /** what breaks the surface, besides the ground */
  solid: () => ((x: number, z: number) => boolean) | null = () => null;

  /** use up to `most` heights, or none */
  use(most: number) {
    if (most === this.most) return;
    this.most = most;
    this.reset();
  }
  get on() {
    return this.most > 0;
  }

  /** the tank or what stands in it changed: the edges are worked out again when the next splash comes */
  reset() {
    this.stale = true;
    this.moving = false;
    this.bobs.length = 0;
    rippleLook.on.value = 0;
  }

  private build() {
    this.stale = false;
    const w = TANK.w + 2 * GLASS_GAP, d = TANK.d + 2 * GLASS_GAP;
    this.cell = Math.max(CELL, Math.sqrt((w * d) / this.most));
    const nx = Math.max(4, Math.round(w / this.cell)), nz = Math.max(4, Math.round(d / this.cell)), n = nx * nz;
    if (nx !== this.nx || nz !== this.nz) {
      this.nx = nx;
      this.nz = nz;
      this.h = new Float32Array(n);
      this.v = new Float32Array(n);
      this.wet = new Uint8Array(n);
      this.data = new Uint16Array(n * 4);
      this.tex?.dispose();
      this.tex = new DataTexture(this.data, nx, nz, RGBAFormat, HalfFloatType);
      this.tex.minFilter = this.tex.magFilter = LinearFilter;
      this.tex.wrapS = this.tex.wrapT = ClampToEdgeWrapping;
    } else {
      this.h.fill(0);
      this.v.fill(0);
    }
    rippleLook.map.value = this.tex;
    rippleLook.size.value.set(w, d);
    const round = TANK.round ? (bowlRadius(TANK.level) + GLASS_GAP) ** 2 : Infinity, land = maxGround() > TANK.level, solid = this.solid();
    for (let j = 0, i = 0; j < nz; j++)
      for (let k = 0; k < nx; k++, i++) {
        const x = this.xAt(k), z = this.zAt(j);
        this.wet[i] = x * x + z * z < round && !(land && floorHeight(x, z) > TANK.level) && !solid?.(x, z) ? 1 : 0;
      }
  }

  private xAt(k: number) {
    return ((k + 0.5) / this.nx - 0.5) * (TANK.w + 2 * GLASS_GAP);
  }
  private zAt(j: number) {
    return ((j + 0.5) / this.nz - 0.5) * (TANK.d + 2 * GLASS_GAP);
  }

  /** every height within `reach` of (x, z): its number, and how far it is from there */
  private near(x: number, z: number, reach: number, f: (i: number, dx: number, dz: number) => void) {
    const sx = this.nx / (TANK.w + 2 * GLASS_GAP), sz = this.nz / (TANK.d + 2 * GLASS_GAP);
    const a = (x + TANK.w / 2 + GLASS_GAP) * sx - 0.5, b = (z + TANK.d / 2 + GLASS_GAP) * sz - 0.5;
    const k0 = Math.max(0, Math.ceil(a - reach * sx)), k1 = Math.min(this.nx - 1, Math.floor(a + reach * sx));
    const j0 = Math.max(0, Math.ceil(b - reach * sz)), j1 = Math.min(this.nz - 1, Math.floor(b + reach * sz));
    for (let j = j0; j <= j1; j++)
      for (let k = k0; k <= k1; k++) {
        const i = j * this.nx + k;
        if (this.wet[i]) f(i, (k - a) / sx, (j - b) / sz);
      }
  }

  /** something drops in or breaks the surface, and the water there bobs. `size` and `power` as for RippleSystem.emit */
  splash(x: number, z: number, size: number, power: number) {
    if (this.stale) this.build();
    // (very many at once, as under a fountain: the oldest has done most of its bobbing)
    if (this.bobs.length > 40) this.bobs.shift();
    this.bobs.push({ x, z, s: Math.max(this.cell * 1.4, 0.05 + size * 0.05), push: Math.min(1, power) * (0.5 + size * 1.4) * 130, t: 0 });
    this.moving = true;
  }

  /** what moves just under or through the surface pushes the water up ahead of it and leaves it low behind */
  wake(bars: readonly Bar[], dt: number) {
    for (const { a, b, r, v } of bars) {
      const top = a.y > b.y ? a : b, low = top === a ? b : a, gap = TANK.level - (top.y + r), speed = Math.hypot(v.x, v.z);
      if (gap > 0.25 || low.y - r > TANK.level || speed + Math.abs(v.y) < 0.12) continue;
      // (where it goes through the surface, or its highest point)
      const k = top.y > TANK.level && top.y - low.y > 1e-3 ? (TANK.level - low.y) / (top.y - low.y) : 1;
      const x = low.x + (top.x - low.x) * k, z = low.z + (top.z - low.z) * k;
      if (this.stale) this.build();
      const s = Math.max(this.cell * 1.5, r * 1.2), push = 1.6 * dt * Math.exp(-Math.max(0, gap) / 0.09);
      const vx = v.x * Math.min(1, 3 / (speed + 1e-6)), vz = v.z * Math.min(1, 3 / (speed + 1e-6)), vy = Math.max(-1.5, Math.min(1.5, v.y));
      this.near(x, z, s * 2.4, (i, dx, dz) => {
        const q = (dx * dx + dz * dz) / (s * s);
        this.v[i] += push * ((dx * vx + dz * vz) / s + vy * 0.7 * (1 - q)) * Math.exp(-q);
      });
      this.moving = true;
    }
  }

  update(dt: number) {
    if (!this.moving || this.stale) return;
    this.owed = Math.min(this.owed + dt, STEP * MOST_STEPS);
    if (this.owed < STEP) return;
    let most = 0;
    for (; this.owed >= STEP; this.owed -= STEP) most = this.step();
    if (most < STILL && !this.bobs.length) {
      this.moving = false;
      this.h.fill(0);
      this.v.fill(0);
      rippleLook.on.value = 0;
      return;
    }
    this.show();
  }

  /** one step; returns how high the highest wave stands */
  private step() {
    const { nx, nz, h, v, wet } = this, pull = STEP * (SPEED / this.cell) ** 2, keep = Math.exp(-CALM * STEP), thick = (SMOOTH * STEP) / this.cell ** 2;
    for (let j = 0, i = 0; j < nz; j++)
      for (let k = 0; k < nx; k++, i++) {
        if (!wet[i]) continue;
        const c = h[i], cv = v[i];
        // (at the glass or a stone the wave has nowhere to go: it bounces)
        const l = k > 0 && wet[i - 1] ? i - 1 : i, r = k + 1 < nx && wet[i + 1] ? i + 1 : i, u = j > 0 && wet[i - nx] ? i - nx : i, d = j + 1 < nz && wet[i + nx] ? i + nx : i;
        v[i] = cv * keep + pull * (h[l] + h[r] + h[u] + h[d] - 4 * c) + thick * (v[l] + v[r] + v[u] + v[d] - 4 * cv);
      }
    for (let b = this.bobs.length - 1; b >= 0; b--) {
      const o = this.bobs[b], push = -o.push * STEP * Math.cos(o.t * BOB) * Math.exp(-o.t / BOBS);
      // (no water is made or lost: the rim round it takes what the middle gives)
      this.near(o.x, o.z, o.s * 2.6, (i, dx, dz) => {
        const q = (dx * dx + dz * dz) / (o.s * o.s);
        v[i] += push * (1 - q) * Math.exp(-q);
      });
      if ((o.t += STEP) > BOBS * 4) this.bobs.splice(b, 1);
    }
    let most = 0, sum = 0, n = 0;
    for (let i = 0; i < h.length; i++) {
      if (!wet[i]) continue;
      sum += h[i];
      n++;
      const y = Math.max(-HIGHEST, Math.min(HIGHEST, h[i] + v[i] * STEP - this.level));
      h[i] = y;
      const a = Math.abs(y) + Math.abs(v[i]) * 0.05;
      if (a > most) most = a;
    }
    this.level = n ? sum / n : 0;
    return most;
  }

  /** hand the heights and slopes to the water's shaders */
  private show() {
    const { nx, nz, h, wet, data } = this, half = 0.5 / this.cell, to = DataUtils.toHalfFloat;
    for (let j = 0, i = 0; j < nz; j++)
      for (let k = 0; k < nx; k++, i++) {
        const l = k > 0 && wet[i - 1] ? i - 1 : i, r = k + 1 < nx && wet[i + 1] ? i + 1 : i, u = j > 0 && wet[i - nx] ? i - nx : i, d = j + 1 < nz && wet[i + nx] ? i + nx : i;
        data[i * 4] = to(h[i]);
        data[i * 4 + 1] = to((h[r] - h[l]) * half);
        data[i * 4 + 2] = to((h[d] - h[u]) * half);
      }
    this.tex!.needsUpdate = true;
    rippleLook.on.value = 1;
  }

  /** how high the water stands at (x, z) over the rolling surface */
  heightAt(x: number, z: number) {
    if (!this.moving || this.stale) return 0;
    const k = Math.round((x / (TANK.w + 2 * GLASS_GAP) + 0.5) * this.nx - 0.5), j = Math.round((z / (TANK.d + 2 * GLASS_GAP) + 0.5) * this.nz - 0.5);
    return k < 0 || j < 0 || k >= this.nx || j >= this.nz ? 0 : this.h[j * this.nx + k];
  }
}
