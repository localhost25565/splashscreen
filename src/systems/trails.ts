// The trails snails, mussels and sea stars leave: a shallow, crumbling furrow in the ground (hardly any in gravel), and on the glass
// the winding marks where a snail's rasping tongue ate through the algae film. Clean glass shows nothing. They fade in a few minutes.
// High with the showcase look only (config/visibleLife.ts). Only what you see: nothing in the game reads it and it isn't saved. When
// nothing crawls it only fades, a step a second.
import { ClampToEdgeWrapping, DataTexture, LinearFilter, RedFormat, UnsignedByteType } from "three";
import { TANK } from "#config";
import { floorHeight, surfaceMaterial, type Material } from "#scene/ground";
import { trailLook } from "#scene/trailLook";

/** a snail leaves its next mark after this far (units), at the most */
const STEP = 0.05;
/** how deep a furrow each material holds */
const HOLDS: Partial<Record<Material, number>> = { sand: 1, black: 1, white: 1, blue: 1, soil: 0.65, aqua: 0.3, gravel: 0.22 };
/** the ground as it lies */
const FLAT = 128;
/** seconds between two uploads of a map */
const SHOW = 0.12;

/** what leaves a trail: where it is, what it crawls on ("floor", "front", "back") and how long it is */
export interface Crawler { id: number; pos: { x: number; y: number; z: number }; surface: string; length: number }

interface Seen { x: number; y: number; z: number; on: string; /** how far it has come */ way: number }

function blank(w: number, h: number, value: number) {
  const t = new DataTexture(new Uint8Array(w * h).fill(value), w, h, RedFormat, UnsignedByteType);
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

export class Trails {
  private fine = 0;
  private lasts = 1;
  private now = 0;
  private ground: DataTexture | null = null;
  private glass: DataTexture | null = null;
  private readonly seen = new Map<number, Seen>();
  private fadeT = 0;
  private showT = 0;
  private stale = { ground: false, glass: false };
  /** until when there is anything left to fade */
  private until = 0;

  /** `fine` dots of the maps to a unit, 0: no trails; `lasts`: seconds until one is gone */
  use(fine: number, lasts: number) {
    if (fine === this.fine && lasts === this.lasts) return;
    this.fine = fine;
    this.lasts = Math.max(1, lasts);
    this.reset();
  }

  /** another tank, or one of another size: no trails yet */
  reset() {
    this.ground?.dispose();
    this.glass?.dispose();
    this.ground = this.glass = null;
    this.seen.clear();
    this.until = 0;
    this.stale.ground = this.stale.glass = false;
    trailLook.on.value = 0;
    trailLook.ground.value = trailLook.glass.value = null;
  }

  private build() {
    const { fine } = this, across = Math.round(TANK.w * fine);
    this.ground = blank(across, Math.round(TANK.d * fine), FLAT);
    this.glass = blank(across, Math.round(TANK.h * fine) * 2, 0);
    trailLook.ground.value = this.ground;
    trailLook.glass.value = this.glass;
    trailLook.size.value.set(TANK.w, TANK.d);
    trailLook.tall.value = TANK.h;
    trailLook.on.value = 1;
  }

  update(dt: number, crawlers: Iterable<Crawler>, bed: Material) {
    if (!this.fine) return;
    this.now += dt;
    const here = new Set<number>();
    for (const c of crawlers) {
      here.add(c.id);
      this.follow(c, bed);
    }
    for (const id of this.seen.keys()) if (!here.has(id)) this.seen.delete(id);
    if (!this.ground) return;
    if (this.now < this.until) this.fade(dt);
    if ((this.showT += dt) < SHOW) return;
    this.showT = 0;
    for (const k of ["ground", "glass"] as const) if (this.stale[k]) {
      this[k]!.needsUpdate = true;
      this.stale[k] = false;
    }
  }

  private follow(c: Crawler, bed: Material) {
    const { x, y, z } = c.pos, was = this.seen.get(c.id), glass = c.surface === "front" || c.surface === "back";
    const moved = was ? Math.hypot(x - was.x, y - was.y, z - was.z) : 0;
    if (!was || was.on !== c.surface || moved > 0.6 || (!glass && c.surface !== "floor")) {
      // (just come, stepped onto another surface, or put down somewhere else)
      this.seen.set(c.id, { x, y, z, on: c.surface, way: was?.way ?? 0 });
      return;
    }
    // (half of it: on the ground as wide as its foot, on the glass its mouth)
    const wide = Math.max(0.024, c.length * (glass ? 0.11 : 0.16));
    if (moved < Math.min(STEP, wide * 0.35)) return;
    if (!this.ground) this.build();
    if (glass) this.stroke(was, x, y, c.surface === "front" ? 1 : -1, wide, moved);
    else if (y - floorHeight(x, z) < 0.05) {
      // (on the ground itself, not on a stone)
      const deep = HOLDS[surfaceMaterial(x, z, bed)] ?? 0;
      // (never the same twice: it lifts its foot, leans to one side, and slips over firmer sand)
      const w = was.way / wide + c.id * 7.7, firm = 0.5 + 0.5 * Math.sin(w * 0.23 + 1.7 * Math.sin(w * 0.061)), sway = 0.12 * wide * Math.sin(w * 0.41 + 2 * Math.sin(w * 0.17));
      if (deep) this.press(x - ((z - was.z) / moved) * sway, z + ((x - was.x) / moved) * sway, wide * (0.92 + 0.14 * Math.sin(w * 0.31)), deep * (0.6 + 0.4 * firm));
    }
    was.x = x;
    was.y = y;
    was.z = z;
    was.way += moved;
    this.until = this.now + this.lasts + 2;
  }

  /** press the ground down round (x, z), heaping what is pushed aside along the edges */
  private press(x: number, z: number, wide: number, deep: number) {
    const { data, width, height } = this.ground!.image as unknown as { data: Uint8Array; width: number; height: number };
    const sx = width / TANK.w, sz = height / TANK.d, a = (x + TANK.w / 2) * sx - 0.5, b = (z + TANK.d / 2) * sz - 0.5, r = wide * 2.8;
    for (let j = Math.max(0, Math.ceil(b - r * sz)); j <= Math.min(height - 1, b + r * sz); j++)
      for (let i = Math.max(0, Math.ceil(a - r * sx)); i <= Math.min(width - 1, a + r * sx); i++) {
        const d = Math.hypot((i - a) / sx, (j - b) / sz) / wide, at = j * width + i, old = data[at] - FLAT;
        // (a flat bottom where its foot slid, sloping sides, a low bank)
        const h = -1 / (1 + (d / 1.05) ** 4) + 0.4 * Math.exp(-(((d - 1.75) / 0.4) ** 2));
        const want = Math.round(h * deep * 120);
        // (the ridge it pushes up ahead of itself is pressed flat as it passes)
        if (want < 0 ? want < old : old >= 0 && want > old) data[at] = FLAT + want;
      }
    this.stale.ground = true;
  }

  /** the snail's head swings from side to side as it goes, and its tongue takes the film off in short licks */
  private stroke(was: Seen, x: number, y: number, side: 1 | -1, wide: number, moved: number) {
    const { data, width, height } = this.glass!.image as unknown as { data: Uint8Array; width: number; height: number };
    const half = height / 2, sx = width / TANK.w, sy = half / TANK.h, base = side > 0 ? 0 : half, ux = (x - was.x) / moved, uy = (y - was.y) / moved;
    const turn = 1.5 * wide, dab = Math.max(0.6 / this.fine, wide * 0.3), n = Math.max(1, Math.ceil(moved / (dab * 0.25)));
    for (let k = 1; k <= n; k++) {
      const go = (moved * k) / n, w = (was.way + go) / turn, off = wide * (0.95 + 0.25 * Math.sin(w * 0.37)) * Math.sin(w * Math.PI + 0.6 * Math.sin(w * 0.53));
      const px = was.x + ux * go - uy * off, py = was.y + uy * go + ux * off, a = (px + TANK.w / 2) * sx - 0.5, b = py * sy - 0.5, r = dab * 1.6;
      for (let j = Math.max(0, Math.ceil(b - r * sy)); j <= Math.min(half - 1, b + r * sy); j++)
        for (let i = Math.max(0, Math.ceil(a - r * sx)); i <= Math.min(width - 1, a + r * sx); i++) {
          const d = Math.hypot((i - a) / sx, (j - b) / sy) / dab, at = (base + j) * width + i;
          data[at] = Math.max(data[at], Math.round(255 * Math.min(1, Math.max(0, 1.6 - d))));
        }
    }
    this.stale.glass = true;
  }

  /** the sand trickles back, and film grows over the glass again */
  private fade(dt: number) {
    const step = this.lasts / 120;
    if ((this.fadeT += dt) < step) return;
    const n = Math.floor(this.fadeT / step);
    this.fadeT -= n * step;
    const g = this.ground!.image.data as unknown as Uint8Array, w = this.glass!.image.data as unknown as Uint8Array;
    for (let i = 0; i < g.length; i++) if (g[i] !== FLAT) g[i] = g[i] < FLAT ? Math.min(FLAT, g[i] + n) : Math.max(FLAT, g[i] - n);
    for (let i = 0; i < w.length; i++) if (w[i]) w[i] = Math.max(0, w[i] - 3 * n);
    this.stale.ground = this.stale.glass = true;
  }
}
