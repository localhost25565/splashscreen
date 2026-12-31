// The trails snails, mussels and sea stars leave: a furrow in the ground (deep in sand, hardly any in gravel), and on the glass the
// strokes of a snail's rasping tongue, with the algae film grazed away under them. They fade in a few minutes.
// High with the showcase look only (config/visibleLife.ts). Only what you see: nothing in the game reads it and it isn't saved. When
// nothing crawls it only fades, a step a second.
import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, DynamicDrawUsage, LinearFilter, Mesh, RedFormat, UnsignedByteType, Vector3 } from "three";
import { glassZ, TANK } from "#config";
import { floorHeight, surfaceMaterial, type Material } from "#scene/ground";
import { strokeMat, trailLook } from "#scene/trailLook";

/** the most pieces of trail on the glass at once, and how long one is (units) */
const PIECES = 1400, PIECE = 0.05;
/** how deep a furrow each material holds */
const HOLDS: Partial<Record<Material, number>> = { sand: 1, black: 1, white: 1, blue: 1, soil: 0.65, aqua: 0.3, gravel: 0.22 };
/** the ground as it lies */
const FLAT = 128;
/** seconds between two uploads of a map */
const SHOW = 0.12;

/** what leaves a trail: where it is, what it crawls on ("floor", "front", "back") and how long it is */
export interface Crawler { id: number; pos: { x: number; y: number; z: number }; surface: string; length: number }

interface Seen { x: number; y: number; z: number; on: string; /** how far it has come */ way: number; /** the two corners the next piece starts from */ ends: Vector3[] | null }

function blank(w: number, h: number, value: number) {
  const t = new DataTexture(new Uint8Array(w * h).fill(value), w, h, RedFormat, UnsignedByteType);
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

export class Trails {
  readonly mesh: Mesh;
  private fine = 0;
  private lasts = 1;
  private now = 0;
  private ground: DataTexture | null = null;
  private glass: DataTexture | null = null;
  private readonly seen = new Map<number, Seen>();
  private readonly pos = new BufferAttribute(new Float32Array(PIECES * 12), 3).setUsage(DynamicDrawUsage);
  private readonly info = new BufferAttribute(new Float32Array(PIECES * 16), 4).setUsage(DynamicDrawUsage);
  private next = 0;
  private count = 0;
  private fadeT = 0;
  private showT = 0;
  private stale = { ground: false, glass: false };
  /** until when there is anything left to fade */
  private until = 0;

  constructor() {
    const g = new BufferGeometry(), idx = new Uint16Array(PIECES * 6);
    for (let i = 0; i < PIECES; i++) idx.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6);
    g.setIndex(new BufferAttribute(idx, 1));
    g.setAttribute("position", this.pos);
    g.setAttribute("aTrail", this.info);
    this.mesh = new Mesh(g, strokeMat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }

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
    this.next = this.count = 0;
    this.until = 0;
    this.stale.ground = this.stale.glass = false;
    this.mesh.visible = false;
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
    trailLook.lasts.value = this.lasts;
    trailLook.on.value = 1;
  }

  update(dt: number, crawlers: Iterable<Crawler>, bed: Material) {
    if (!this.fine) return;
    this.now += dt;
    trailLook.now.value = this.now;
    const here = new Set<number>();
    for (const c of crawlers) {
      here.add(c.id);
      this.follow(c, bed);
    }
    for (const id of this.seen.keys()) if (!here.has(id)) this.seen.delete(id);
    if (!this.ground) return;
    if (this.now < this.until) this.fade(dt);
    else if (this.mesh.visible) {
      this.mesh.visible = false;
      this.next = this.count = 0;
    }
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
      this.seen.set(c.id, { x, y, z, on: c.surface, way: was?.way ?? 0, ends: null });
      return;
    }
    const wide = Math.max(0.028, c.length * 0.15);
    if (moved < Math.min(PIECE, wide * 0.6)) return;
    if (!this.ground) this.build();
    if (glass) this.stroke(was, x, y, c.surface === "front" ? 1 : -1, wide, moved);
    else if (y - floorHeight(x, z) < 0.05) {
      // (on the ground itself, not on a stone)
      const deep = HOLDS[surfaceMaterial(x, z, bed)] ?? 0;
      if (deep) this.press((was.x + x) / 2, (was.z + z) / 2, wide, deep);
      if (deep) this.press(x, z, wide, deep);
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
    const sx = width / TANK.w, sz = height / TANK.d, a = (x + TANK.w / 2) * sx - 0.5, b = (z + TANK.d / 2) * sz - 0.5, r = wide * 2.2;
    for (let j = Math.max(0, Math.ceil(b - r * sz)); j <= Math.min(height - 1, b + r * sz); j++)
      for (let i = Math.max(0, Math.ceil(a - r * sx)); i <= Math.min(width - 1, a + r * sx); i++) {
        const d = Math.hypot((i - a) / sx, (j - b) / sz) / wide, at = j * width + i, old = data[at] - FLAT;
        const h = -Math.exp(-((d / 0.85) ** 2)) + 0.5 * Math.exp(-(((d - 1.45) / 0.38) ** 2));
        const want = Math.round(h * deep * 120);
        // (the ridge it pushes up ahead of itself is pressed flat as it passes)
        if (want < 0 ? want < old : old >= 0 && want > old) data[at] = FLAT + want;
      }
    this.stale.ground = true;
  }

  private stroke(was: Seen, x: number, y: number, side: 1 | -1, wide: number, moved: number) {
    // ---- the film is gone here
    const { data, width, height } = this.glass!.image as unknown as { data: Uint8Array; width: number; height: number };
    const half = height / 2, sx = width / TANK.w, sy = half / TANK.h, a = (x + TANK.w / 2) * sx - 0.5, b = y * sy - 0.5, r = wide * 1.5, base = side > 0 ? 0 : half;
    for (let j = Math.max(0, Math.ceil(b - r * sy)); j <= Math.min(half - 1, b + r * sy); j++)
      for (let i = Math.max(0, Math.ceil(a - r * sx)); i <= Math.min(width - 1, a + r * sx); i++) {
        const d = Math.hypot((i - a) / sx, (j - b) / sy) / wide, at = (base + j) * width + i;
        data[at] = Math.max(data[at], Math.round(255 * Math.min(1, Math.max(0, (1.5 - d) / 0.7))));
      }
    this.stale.glass = true;
    // ---- the strokes: a strip that carries on from its last piece
    const nx = (-(y - was.y) / moved) * wide, ny = ((x - was.x) / moved) * wide;
    const corner = (px: number, py: number) => new Vector3(px, py, glassZ(side, px, py, 0.006));
    const ends = [corner(x + nx, y + ny), corner(x - nx, y - ny)], from = was.ends ?? [corner(was.x + nx, was.y + ny), corner(was.x - nx, was.y - ny)];
    const i = this.next;
    [from[0], from[1], ends[0], ends[1]].forEach((p, k) => {
      this.pos.setXYZ(i * 4 + k, p.x, p.y, p.z);
      this.info.setXYZW(i * 4 + k, was.way + (k > 1 ? moved : 0), k % 2 ? -1 : 1, this.now, wide);
    });
    for (const at of [this.pos, this.info]) {
      at.addUpdateRange(i * 4 * at.itemSize, 4 * at.itemSize);
      if (at.updateRanges.length > 60) at.clearUpdateRanges(); // (not drawn for a while: all of it, when it is)
      at.needsUpdate = true;
    }
    was.ends = ends;
    this.next = (i + 1) % PIECES;
    this.count = Math.max(this.count, i + 1);
    this.mesh.geometry.setDrawRange(0, this.count * 6);
    this.mesh.visible = true;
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
