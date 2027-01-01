// The burrows vampire crabs dig in damp ground above the water. A crab scrapes the mud loose below, carries it up a lump at a
// time in front of it, and puts it down beside the mouth (Critter.burrowing); this keeps where the burrows are, how far they are
// dug and where each lump lies, and draws them (models/burrow.ts, scene/burrowSkin.ts).
//
// A burrow is drawn on the ground, which keeps its shape: nothing the player sculpted or placed moves for it. They dig only where
// the ground is bare, and a burrow is gone when the ground there is reshaped, something is put on it, or the water covers it.
import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";
import { DEEP, EMPTY, HEAP, HOLE, LUMPS, MOST } from "#config/burrows";
import type { Burrow } from "#entities/pets/world";
import type { Pet } from "#entities/pets/pet";
import { buildHole, buildLump, buildRing } from "#models/burrow";
import { rng } from "#models/geo";
import { holeMat, mudMat } from "#scene/burrowSkin";

/** the ground they dig in */
export interface Bed {
  floor(x: number, z: number): number;
  slope(x: number, z: number, out: Vector3): Vector3;
  /** the color of the ground there, or null where it won't hold a burrow (gravel, or too thin) */
  mud(x: number, z: number): number | null;
  /** nothing stands or lies within r of there */
  bare(x: number, z: number, r: number): boolean;
  /** the height of the water, and the room there is: half the width and depth */
  level(): number;
  room(): { x: number; z: number; round: boolean };
}

interface Dug extends Burrow {
  /** seconds since it lost its owner */
  empty: number;
  tint: number;
  /** where each lump comes to lie: x, y, z, size */
  heap: number[];
}

const _p = new Vector3(), _s = new Vector3(), _n = new Vector3(), _up = new Vector3(0, 1, 0), _q = new Quaternion(), _r = new Quaternion(), _m = new Matrix4(), _c = new Color();
const SIZE = 0.042;
/** damp mud slumps: the heap gets no higher than this */
const TALL = 0.085;

export class BurrowSystem {
  readonly group = new Group();
  readonly list: Dug[] = [];
  private readonly holes = new InstancedMesh(buildHole(), holeMat, MOST);
  private readonly rings = new InstancedMesh(buildRing(), mudMat, MOST);
  private readonly lumps = new InstancedMesh(buildLump(), mudMat, MOST * (LUMPS + 1));
  private readonly deep = new InstancedBufferAttribute(new Float32Array(MOST), 1);
  private stale = true;
  /** told where the loose crumbs of the soil are out of the way: x, z and radius, one after another */
  onCleared: (spots: readonly number[]) => void = () => {};
  private check = 0;

  constructor(private readonly bed: Bed) {
    this.holes.geometry.setAttribute("aDeep", this.deep);
    for (const m of [this.holes, this.rings, this.lumps]) {
      m.frustumCulled = false;
      m.visible = false;
      m.receiveShadow = true;
      m.setColorAt(0, _c.set(0xffffff));
    }
    this.lumps.castShadow = true;
    this.lumps.instanceMatrix.setUsage(DynamicDrawUsage);
    this.holes.renderOrder = 0.1;
    this.group.add(this.holes, this.rings, this.lumps);
  }

  of = (owner: number): Burrow | null => this.list.find((b) => b.owner === owner) ?? null;

  /** a burrow for a crab without one: an empty one close by, or a good place to begin; null when there is neither */
  claim(owner: number, p: Vector3): Burrow | null {
    for (const b of this.list) if (b.owner < 0 && Math.hypot(b.x - p.x, b.z - p.z) < 3) {
      b.owner = owner;
      b.empty = 0;
      return b;
    }
    if (this.list.length >= MOST) return null;
    const { bed } = this, room = bed.room(), level = bed.level();
    let best: { x: number; z: number; turn: number } | null = null, top = -Infinity;
    for (let i = 0; i < 70; i++) {
      const x = (Math.random() * 2 - 1) * (room.x - 0.4), z = (Math.random() * 2 - 1) * (room.z - 0.4);
      if (room.round && Math.hypot(x, z) > room.x - 0.45) continue;
      const y = bed.floor(x, z);
      // (damp ground a little above the water, not too far off, and away from other crabs' burrows)
      const score = -0.25 * Math.hypot(x - p.x, z - p.z) - Math.abs(y - level - 0.2) + Math.random() * 0.4;
      if (score <= top || y < level + 0.05 || y > level + 1.2 || !this.fits(x, z)) continue;
      if (this.list.some((b) => Math.hypot(b.x - x, b.z - z) < 1)) continue;
      const turn = this.heapSide(x, z);
      if (turn === null) continue;
      best = { x, z, turn };
      top = score;
    }
    return best && this.add(best.x, best.z, best.turn, 0, owner);
  }
  private fits(x: number, z: number) {
    const { bed } = this;
    return bed.mud(x, z) !== null && bed.slope(x, z, _n).y > 0.86 && bed.bare(x, z, HOLE * 1.9);
  }
  /** the side the mud goes: downhill, toward the water, where there is room for it on dry ground */
  private heapSide(x: number, z: number): number | null {
    const { bed } = this, room = bed.room();
    let best: number | null = null, low = Infinity;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, hx = x + Math.sin(a) * HEAP, hz = z + Math.cos(a) * HEAP, y = bed.floor(hx, hz);
      if (Math.abs(hx) > room.x - 0.3 || Math.abs(hz) > room.z - 0.3 || (room.round && Math.hypot(hx, hz) > room.x - 0.35)) continue;
      if (y >= low || y < bed.level() + 0.01 || !bed.bare(hx, hz, 0.26)) continue;
      low = y;
      best = a;
    }
    return best;
  }

  add(x: number, z: number, turn: number, dug: number, owner: number): Burrow {
    const { bed } = this, r = rng(Math.round(Math.abs(x * 100)) * 7919 + Math.round(Math.abs(z * 100)) + 1), heap: number[] = [];
    // each lump lands near the middle of the heap and rests on those under it
    for (let i = 0; i < LUMPS; i++) {
      const a = r() * Math.PI * 2, far = Math.pow(r(), 0.7) * 0.24, s = SIZE * (0.72 + 0.56 * r());
      const lx = x + Math.sin(turn) * HEAP + Math.sin(a) * far * 1.25, lz = z + Math.cos(turn) * HEAP + Math.cos(a) * far;
      let y = bed.floor(lx, lz) + s * 0.45;
      for (let j = 0; j < heap.length; j += 4) {
        const d = Math.hypot(heap[j] - lx, heap[j + 2] - lz), reach = (heap[j + 3] + s) * 0.82;
        if (d < reach) y = Math.max(y, heap[j + 1] + Math.sqrt(reach * reach - d * d) * 0.6);
      }
      y = Math.min(y, bed.floor(lx, lz) + TALL * (1.1 - far * 1.6));
      heap.push(lx, y, lz, s);
    }
    const b: Dug = { x, z, turn, dug, owner, y: bed.floor(x, z), empty: 0, tint: bed.mud(x, z) ?? 0x4a3222, heap };
    this.list.push(b);
    this.stale = true;
    return b;
  }

  /** where the crab puts its next lump down */
  lumpSpot(b: Burrow, out: Vector3) {
    const h = (b as Dug).heap, i = Math.min(LUMPS - 1, b.dug) * 4;
    return out.set(h[i], h[i + 1], h[i + 2]);
  }
  /** how much higher than the ground the mud lies at (x, z): what walks there goes up over the heap and the ring */
  over(x: number, z: number): number {
    let y = 0;
    for (const b of this.list) {
      const d = Math.hypot(x - b.x, z - b.z) / HOLE;
      if (d > 7) continue;
      for (let k = 0; k < b.dug * (1 - b.empty / EMPTY); k++) {
        const i = k * 4, s = b.heap[i + 3], far = Math.hypot(x - b.heap[i], z - b.heap[i + 2]) / (s * 1.7);
        if (far < 1) y = Math.max(y, (b.heap[i + 1] + s * 0.55 - this.bed.floor(x, z)) * (1 - far * far));
      }
      if (d > 0.9 && d < 2) y = Math.max(y, 0.03 * Math.min(1, b.dug / 7) * Math.sin(((d - 0.9) / 1.1) * Math.PI));
    }
    return y;
  }
  /** a lump more is out of the ground */
  dump(b: Burrow) {
    b.dug = Math.min(LUMPS, b.dug + 1);
    this.stale = true;
  }

  /** `pets`: who lives here; `own`: the burrows change (not on a visit) */
  update(dt: number, pets: readonly Pet[], own = true) {
    if (own && (this.check -= dt) <= 0 && this.list.length) {
      this.check = 1;
      for (let i = this.list.length - 1; i >= 0; i--) {
        const b = this.list[i], { bed } = this;
        if (b.owner >= 0 && !pets.some((f) => f.id === b.owner)) b.owner = -1;
        if (b.owner < 0) b.empty++;
        if (b.empty < EMPTY && Math.abs(bed.floor(b.x, b.z) - b.y) < 0.07 && b.y > bed.level() && bed.mud(b.x, b.z) !== null && bed.bare(b.x, b.z, HOLE * 0.6)) continue;
        this.list.splice(i, 1);
        this.stale = true;
      }
    }
    if (!this.list.length && !this.stale) return;
    this.draw(pets);
  }

  /** the ground changed shape: what is still there lies on it again */
  settle() {
    for (const b of this.list.splice(0)) if (Math.abs(this.bed.floor(b.x, b.z) - b.y) < 0.07) Object.assign(this.add(b.x, b.z, b.turn, b.dug, b.owner), { empty: b.empty });
    this.stale = true;
  }

  private drawn = 0;
  private draw(pets: readonly Pet[]) {
    if (this.stale) {
      let n = 0;
      const spots: number[] = [];
      this.list.forEach((b, i) => {
        // the mouth widens with the first lumps, and the mud round it builds up
        const share = b.dug / LUMPS, wide = HOLE * (0.35 + 0.65 * Math.min(1, b.dug / 7)), gone = Math.max(0, 1 - b.empty / EMPTY);
        this.bed.slope(b.x, b.z, _n);
        _q.setFromUnitVectors(_up, _n).multiply(_r.setFromAxisAngle(_up, b.turn));
        // (not there at all before the first lump is out)
        const s = b.dug ? wide * Math.sqrt(gone) : 0;
        if (s) spots.push(b.x, b.z, s * 1.75);
        // (the ground is never quite flat: the mouth lies clear of its highest bump, and the ring hides the edge)
        let rise = 0;
        for (let j = 0; j < 16; j++) {
          const x = Math.sin(j * 0.785) * HOLE * (j < 8 ? 1 : 0.55), z = Math.cos(j * 0.785) * HOLE * (j < 8 ? 1 : 0.55);
          rise = Math.max(rise, (this.bed.floor(b.x + x, b.z + z) - b.y) * _n.y + x * _n.x + z * _n.z);
        }
        rise = Math.min(rise, 0.03);
        _p.set(b.x, b.y, b.z).addScaledVector(_n, rise + 0.004);
        this.holes.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(s)));
        this.deep.setX(i, (DEEP * Math.min(1, 0.1 + share)) / HOLE);
        _p.set(b.x, b.y, b.z).addScaledVector(_n, rise * 0.8);
        this.rings.setMatrixAt(i, _m.compose(_p, _q, _s.set(s, s * (0.4 + 0.6 * share), s)));
        _c.setHex(b.tint);
        this.holes.setColorAt(i, _c);
        this.rings.setColorAt(i, _c);
        for (let k = 0; k < b.dug * gone; k++) {
          const [x, y, z, size] = b.heap.slice(k * 4, k * 4 + 4);
          spots.push(x, z, size * 1.15);
          _q.setFromAxisAngle(_n.set(Math.sin(k * 2.4), 0.6, Math.cos(k * 1.7)).normalize(), k * 1.9 + b.x * 9);
          // (the ones under the heap have slumped together)
          this.lumps.setMatrixAt(n, _m.compose(_p.set(x, y, z), _q, _s.set(size, size * 0.86, size)));
          this.lumps.setColorAt(n++, _c);
        }
      });
      this.drawn = n;
      this.onCleared(spots);
      this.holes.count = this.rings.count = this.list.length;
      for (const m of [this.holes, this.rings, this.lumps]) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
      this.deep.needsUpdate = true;
      this.stale = false;
    }
    // the lumps being carried
    let n = this.drawn;
    for (const f of pets) {
      if (!f.carries(_p) || n >= MOST * (LUMPS + 1)) continue;
      _q.setFromAxisAngle(_n.set(0.6, 0.7, 0.3).normalize(), f.id * 2.1);
      this.lumps.setMatrixAt(n, _m.compose(_p, _q, _s.set(SIZE, SIZE * 0.86, SIZE)));
      this.lumps.setColorAt(n++, _c.setHex((this.of(f.id) as Dug | null)?.tint ?? 0x4a3222));
      this.lumps.instanceMatrix.needsUpdate = true;
      this.lumps.instanceColor!.needsUpdate = true;
    }
    this.lumps.count = n;
    this.holes.visible = this.rings.visible = this.list.length > 0;
    this.lumps.visible = n > 0;
  }

  /** x, z, which side the heap is, lumps dug, its owner (-1: nobody) and the seconds it has stood empty, one after another */
  toSave(): number[] | undefined {
    if (!this.list.length) return undefined;
    return this.list.flatMap((b) => [+b.x.toFixed(2), +b.z.toFixed(2), +b.turn.toFixed(2), b.dug, b.owner, b.empty]);
  }
  load(a: readonly number[]) {
    for (let i = 0; i + 5 < a.length && this.list.length < MOST; i += 6) {
      if (Math.abs(a[i]) > 50 || Math.abs(a[i + 1]) > 50) continue;
      Object.assign(this.add(a[i], a[i + 1], a[i + 2], Math.min(LUMPS, Math.max(0, Math.round(a[i + 3]))), Math.round(a[i + 4])), { empty: Math.max(0, a[i + 5]) });
    }
  }
  clear() {
    this.list.length = 0;
    this.stale = true;
  }
}
