// The scenery: dense planting, driftwood and boulders (a rockwork reef with corals in salt water) that fill the tank
// around the player's own things. It is part of the view, not of the game: nothing here is an item, gives oxygen, can be
// eaten or counts toward a limit. It grows from a seed per tank, so a tank always looks the same, leaves an open lane
// through the middle, and steps aside for whatever the player has placed. While a tool needs a clear view of the gravel
// the plants duck down (`setDucked`).
//
// Copies of each model are drawn as one InstancedMesh. `build()` works out where everything goes for the tank's size and
// water; `refresh()` hides what the player's items now stand on, and lists the wood and boulders as obstacles for pets.
import { BufferGeometry, Color, Euler, Group, InstancedMesh, MathUtils, Matrix4, Mesh, Quaternion, Vector3, type BufferAttribute, type Scene } from "three";
import { TANK, bowlRadius, type WaterKind } from "#config";
import type { Obstacle } from "#entities/pets";
import type { HardPiece } from "#systems/hardGround";
import { graphics } from "#graphics";
import { valueNoise } from "#models/critters/kit";
import { rng } from "#models/geo";
import { mushroomFar } from "#models/reef/mushroomCoral";
import { staghornFar } from "#models/reef/staghornCoral";
import * as F from "#models/scape/foliage";
import { DRAGON, REEF, SLATE, boulder, driftRoot, pebble } from "#models/scape/hardscape";
import * as C from "#models/scape/reef";
import { decorMat, plantMat, scapeStand } from "./materials";
import { floorHeight } from "./stage";

/** how a tank is landscaped: filled with planting (or reef, in salt water), or open water with only the player's things */
export type Landscape = "lush" | "open";

/** something the scenery keeps clear of: where, how wide, how tall, and whether it hangs at the surface */
export interface KeepClear {
  x: number;
  z: number;
  r: number;
  h: number;
  hangs?: boolean;
}

type Mat = "leaf" | "hard";
interface ModelDef {
  mat: Mat;
  make: () => BufferGeometry;
  /** too small or too low to be worth a shadow */
  flat?: boolean;
}
const leaf = (make: () => BufferGeometry, flat = false): ModelDef => ({ mat: "leaf", make, flat });
const hard = (make: () => BufferGeometry, flat = false): ModelDef => ({ mat: "hard", make, flat });

/** every scenery model, built the first time a tank uses it and kept */
const MODELS = {
  rotala0: leaf(() => F.stemBush(11, F.ROTALA)),
  rotala1: leaf(() => F.stemBush(12, F.ROTALA)),
  ludwigia: leaf(() => F.stemBush(21, F.LUDWIGIA)),
  hygro0: leaf(() => F.stemBush(31, F.HYGRO)),
  hygro1: leaf(() => F.stemBush(32, F.HYGRO)),
  myrio: leaf(() => F.stemBush(41, F.MYRIO)),
  vallis0: leaf(() => F.grass(51, 26, 3.1, 0.085, 0.2, 0x2f6a26, 0x8cc44c, 0.16, 9)),
  vallis1: leaf(() => F.grass(52, 22, 2.8, 0.085, 0.2, 0x2a6428, 0x7dba48, 0.2, 9)),
  fern0: leaf(() => F.fern(61)),
  fern1: leaf(() => F.fern(62, 0.8)),
  sword: leaf(() => F.rosette(71, F.SWORD)),
  redSword: leaf(() => F.rosette(72, F.RED_SWORD)),
  crypt0: leaf(() => F.rosette(81, F.CRYPT)),
  crypt1: leaf(() => F.rosette(82, F.CRYPT_GREEN)),
  crypt2: leaf(() => F.rosette(83, F.CRYPT_GREEN)),
  anubias0: leaf(() => F.rosette(91, F.ANUBIAS)),
  anubias1: leaf(() => F.rosette(92, F.ANUBIAS)),
  hair0: leaf(() => F.grass(101, 26, 0.2, 0.013, 0.13, 0x3c7a24, 0x9ccf4c, 0.55, 3), true),
  hair1: leaf(() => F.grass(102, 24, 0.26, 0.014, 0.14, 0x35701f, 0x8cc443, 0.6, 3), true),
  moss0: leaf(() => F.moss(111)),
  moss1: leaf(() => F.moss(112, 0x24481c, 0x93bd45)),
  vine0: leaf(() => F.vine(121, 1)),
  vine1: leaf(() => F.vine(122, 1.7)),
  vine2: leaf(() => F.vine(123, 2.3)),
  litter0: leaf(() => F.litter(131), true),
  litter1: leaf(() => F.litter(132), true),
  slate0: hard(() => boulder(1, SLATE)),
  slate1: hard(() => boulder(2, SLATE)),
  slate2: hard(() => boulder(5, SLATE)),
  dragon0: hard(() => boulder(7, DRAGON)),
  dragon1: hard(() => boulder(9, DRAGON)),
  dragon2: hard(() => boulder(12, DRAGON)),
  reef0: hard(() => boulder(3, REEF)),
  reef1: hard(() => boulder(8, REEF)),
  reef2: hard(() => boulder(14, REEF)),
  pebble0: hard(() => pebble(1, 0x8a8f88), true),
  pebble1: hard(() => pebble(2, 0x9c8464), true),
  staghorn: hard(staghornFar),
  mushroom: hard(mushroomFar),
  plate0: hard(() => C.plates(1, 0x6a4a7c, 0xe2b4d8)),
  plate1: hard(() => C.plates(2, 0x3f7a5c, 0xc8f0a0)),
  sponge0: hard(() => C.sponges(1, 0x8a3fa0, 0xd48ae0)),
  sponge1: hard(() => C.sponges(2, 0xc8872a, 0xffd25e)),
  polyps0: leaf(() => C.polyps(1, 0x2f9a5c, 0xc4ff8a)),
  polyps1: leaf(() => C.polyps(2, 0xd4622e, 0xffc066)),
  polyps2: leaf(() => C.polyps(3, 0x8848c0, 0xf0a0ff)),
  fan0: leaf(() => C.seaFan(1, 0x6a2a6e, 0xd070c8)),
  fan1: leaf(() => C.seaFan(2, 0xa8501e, 0xffa04a)),
  finger0: leaf(() => C.fingers(1, 0x8c6a54, 0xf0c8a0)),
  finger1: leaf(() => C.fingers(2, 0x5a7a4a, 0xc4e08a)),
} satisfies Record<string, ModelDef>;
type ModelId = keyof typeof MODELS;

/** a model with how far it spreads from its middle and how tall it stands */
interface Model {
  geo: BufferGeometry;
  reach: number;
  top: number;
}
const built = new Map<ModelId, Model>();
function measure(geo: BufferGeometry): Model {
  const p = geo.getAttribute("position") as BufferAttribute;
  let reach = 0, top = 0;
  for (let i = 0; i < p.count; i++) {
    reach = Math.max(reach, p.getX(i) ** 2 + p.getZ(i) ** 2);
    top = Math.max(top, p.getY(i));
  }
  return { geo, reach: Math.sqrt(reach), top };
}
function model(id: ModelId): Model {
  let m = built.get(id);
  if (!m) {
    const geo = MODELS[id].make();
    // (the reef item models have no sway attribute: they are drawn with the hard material, which doesn't read it)
    built.set(id, (m = measure(geo)));
  }
  return m;
}

/** something a camera can't see through: a column of leaves, wood or stone */
export interface Cover {
  x: number;
  z: number;
  r: number;
  y0: number;
  y1: number;
}

/** one copy of a model, standing in the tank */
interface Placed {
  id: ModelId;
  mat: Matrix4;
  tint: Color;
  x: number;
  z: number;
  /** its footprint, and its lowest and highest point */
  r: number;
  y0: number;
  y1: number;
  /** what it grows on (hidden along with it): a placed boulder, or a piece of wood */
  on?: Placed | Wood;
  /** pets swim round it */
  solid?: Obstacle;
  hidden?: boolean;
}
interface Wood {
  mesh: Mesh;
  /** its trunk, as columns from the gravel up */
  columns: Obstacle[];
  hidden?: boolean;
}

const _m = new Matrix4(), _p = new Vector3(), _q = new Quaternion(), _s = new Vector3(), _n = new Vector3(), _q2 = new Quaternion();
const _e = new Euler(), _up = new Vector3(0, 1, 0);

export class Scape {
  private readonly group = new Group();
  private placed: Placed[] = [];
  private woods: Wood[] = [];
  private readonly meshes = new Map<ModelId, InstancedMesh>();
  private stand = 1;
  private ducked = false;
  /** wood and boulders, for pets to swim round */
  readonly obstacles: Obstacle[] = [];
  /** everything tall enough to hide a pet from the View mode camera (controls/viewMode.ts) */
  cover: readonly Cover[] = [];

  constructor(scene: Scene) {
    scene.add(this.group);
  }

  get active() {
    return this.placed.length > 0;
  }

  /** a tool needs to see and reach the gravel: the plants shrink down to stubs until it is put away */
  setDucked(on: boolean) {
    this.ducked = on;
  }

  update(dt: number) {
    const to = this.ducked ? 0.12 : 1;
    if (this.stand === to) return;
    this.stand += (to - this.stand) * Math.min(1, dt * 7);
    if (Math.abs(this.stand - to) < 0.004) this.stand = to;
    scapeStand.value = this.stand;
    // (the shadow pass draws the plants full height, so a ducked plant throws none)
    for (const [id, m] of this.meshes) m.castShadow = !MODELS[id as ModelId].flat && (MODELS[id as ModelId].mat === "hard" || this.stand > 0.6);
  }

  clear() {
    for (const m of this.meshes.values()) {
      m.removeFromParent();
      m.dispose(); // the instance buffers; the models are kept
    }
    for (const w of this.woods) {
      w.mesh.removeFromParent();
      w.mesh.geometry.dispose();
    }
    this.meshes.clear();
    this.placed = [];
    this.woods = [];
    this.obstacles.length = 0;
    this.cover = [];
  }

  /** landscape the tank on screen (at its current size) from scratch */
  build(landscape: Landscape, water: WaterKind, seed: number, keep: KeepClear[]) {
    this.clear();
    if (landscape === "open") return;
    const r = rng(seed * 7919 + 13);
    if (water === "salt") this.reef(r);
    else if (TANK.round) this.bowl(r);
    else this.planted(r, seed);
    // one mesh per model, big enough for every copy of it
    const counts = new Map<ModelId, number>();
    for (const p of this.placed) counts.set(p.id, (counts.get(p.id) ?? 0) + 1);
    for (const [id, n] of counts) {
      const def = MODELS[id], mesh = new InstancedMesh(model(id).geo, def.mat === "leaf" ? plantMat : decorMat, n);
      mesh.castShadow = !def.flat;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false; // (it fills the tank: there is no view of the tank without some of it)
      this.meshes.set(id, mesh);
      this.group.add(mesh);
    }
    this.refresh(keep);
  }

  /** show what the player's things leave room for */
  refresh(keep: KeepClear[]) {
    const clash = (x: number, z: number, r: number, y0: number, y1: number) =>
      keep.some((k) => {
        if ((k.x - x) ** 2 + (k.z - z) ** 2 > (k.r + r) ** 2) return false;
        const floor = floorHeight(k.x, k.z);
        return k.hangs ? y1 > TANK.h - k.h : y0 < floor + k.h && y1 > floor - 0.1;
      });
    this.obstacles.length = 0;
    for (const w of this.woods) {
      w.hidden = w.columns.some((c) => clash(c.x, c.z, c.r * 0.8, c.base, c.base + c.h));
      w.mesh.visible = !w.hidden;
      if (!w.hidden) this.obstacles.push(...w.columns);
    }
    const n = new Map<ModelId, number>();
    for (const p of this.placed) {
      // (what a thing grows on comes before it in the list)
      p.hidden = !!p.on?.hidden || clash(p.x, p.z, p.r * (p.solid ? 0.9 : 0.55), p.y0, p.y1);
      if (p.hidden) continue;
      if (p.solid) this.obstacles.push(p.solid);
      const mesh = this.meshes.get(p.id)!, i = n.get(p.id) ?? 0;
      mesh.setMatrixAt(i, p.mat);
      mesh.setColorAt(i, p.tint);
      n.set(p.id, i + 1);
    }
    for (const [id, mesh] of this.meshes) {
      mesh.count = n.get(id) ?? 0;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    this.cover = [
      ...this.placed.filter((p) => !p.hidden && p.y1 - p.y0 > 0.2),
      ...this.obstacles.map((o) => ({ x: o.x, z: o.z, r: o.r, y0: 0, y1: o.base + o.h })),
    ];
  }

  /** the wood and boulders on show, for hair algae to grow on */
  hardPieces(): HardPiece[] {
    const out: HardPiece[] = [];
    for (const w of this.woods) {
      if (w.hidden) continue;
      w.mesh.updateMatrixWorld();
      out.push({ key: `wood${w.mesh.position.x.toFixed(2)},${w.mesh.position.z.toFixed(2)}`, geo: w.mesh.geometry, matrix: w.mesh.matrixWorld });
    }
    for (const p of this.placed) if (p.solid && !p.hidden) out.push({ key: `stone${p.id}${p.x.toFixed(2)},${p.z.toFixed(2)}`, geo: model(p.id).geo, matrix: p.mat });
    return out;
  }

  // ------------------------------------------------------------------ placing

  /** fewer copies on Low */
  private get lots() {
    return graphics.high ? 1 : 0.6;
  }

  /**
   * Stand a model on the bed at (x, z), moved in so it stays off the glass. `sink` pushes its foot into the bed.
   */
  private plant(r: () => number, id: ModelId, x: number, z: number, scale: number, opt: { tall?: number; sink?: number; tint?: number; lean?: number } = {}): Placed {
    const m = model(id), reach = m.reach * scale;
    let tall = scale * (opt.tall ?? 1);
    const top = TANK.sand + m.top * tall;
    if (TANK.round) {
      const R = Math.max(0.05, Math.min(bowlRadius(TANK.sand + 0.1), bowlRadius(Math.min(top, TANK.h))) - reach * 0.85), d = Math.hypot(x, z);
      if (d > R) (x *= R / d), (z *= R / d);
    } else {
      const w = Math.max(0, TANK.w / 2 - reach * 0.85 - 0.06), dd = Math.max(0, TANK.d / 2 - reach * 0.85 - 0.06);
      x = MathUtils.clamp(x, -w, w);
      z = MathUtils.clamp(z, -dd, dd);
    }
    const y = floorHeight(x, z) - (opt.sink ?? 0.02);
    // (on heaped-up ground a tall plant is shorter: it stays under the water)
    if (y > TANK.sand) tall = Math.min(tall, Math.max(0.2 * scale, (TANK.h - 0.08 - y) / m.top));
    const lean = opt.lean ?? 0;
    _e.set((r() - 0.5) * lean, r() * Math.PI * 2, (r() - 0.5) * lean);
    _q.setFromEuler(_e);
    const mat = new Matrix4().compose(_p.set(x, y, z), _q, _s.set(scale, tall, scale));
    const p: Placed = { id, mat, tint: this.shade(r, opt.tint ?? 0.16), x, z, r: reach, y0: y, y1: y + m.top * tall };
    this.placed.push(p);
    return p;
  }

  /** a slightly different shade for each copy, so rows of them don't look stamped */
  private shade(r: () => number, by: number) {
    const k = 1 - by * r();
    return new Color(k * (1 + (r() - 0.5) * by), k, k * (1 - r() * by * 0.6));
  }

  /** put a model on a spot of something already placed, standing partway between straight up and square to the surface */
  private perch(r: () => number, id: ModelId, at: Vector3, out: Vector3, scale: number, on: Placed | Wood, upright = 0.5) {
    const m = model(id);
    _n.copy(out).lerp(_up, upright).normalize();
    _q.setFromUnitVectors(_up, _n).multiply(_q2.setFromAxisAngle(_up, r() * Math.PI * 2));
    const mat = new Matrix4().compose(at, _q, _s.setScalar(scale));
    // nothing may reach through the glass or out of the water
    const reach = m.reach * scale;
    if (at.y + m.top * scale > TANK.h - 0.05) return;
    if (TANK.round ? Math.hypot(at.x, at.z) + reach * 0.8 > bowlRadius(at.y) : Math.abs(at.x) + reach * 0.8 > TANK.w / 2 || Math.abs(at.z) + reach * 0.8 > TANK.d / 2) return;
    this.placed.push({ id, mat, tint: this.shade(r, 0.2), x: at.x, z: at.z, r: reach, y0: at.y, y1: at.y + m.top * scale, on });
  }

  /** a boulder `size` across, its foot sunk in the bed (or `lift` above it, resting on others) */
  private stone(r: () => number, id: ModelId, x: number, z: number, size: number, lift = 0): Placed {
    const p = this.plant(r, id, x, z, size, { tall: 0.8 + r() * 0.35, sink: 0.08 + size * 0.06 - lift, tint: 0.12, lean: 0.3 });
    const base = floorHeight(p.x, p.z), top = p.y1 - base;
    if (top > 0.2) p.solid = { x: p.x, z: p.z, r: p.r * 0.72, h: top * 0.9, base, scenery: true };
    return p;
  }

  /** a random spot on the upper side of a placed boulder: exactly on its surface, with the way out */
  private onStone(r: () => number, p: Placed, minUp: number, at: Vector3, out: Vector3): boolean {
    const g = model(p.id).geo, pos = g.getAttribute("position") as BufferAttribute, nor = g.getAttribute("normal") as BufferAttribute;
    for (let k = 0; k < 14; k++) {
      const i = Math.floor(r() * pos.count);
      out.fromBufferAttribute(nor, i).transformDirection(p.mat);
      if (out.y < minUp) continue;
      at.fromBufferAttribute(pos, i).applyMatrix4(p.mat);
      if (at.y < floorHeight(at.x, at.z) + 0.05) continue;
      at.addScaledVector(out, -0.015);
      return true;
    }
    return false;
  }

  /** moss and little plants on a boulder */
  private dressStone(r: () => number, p: Placed, moss: number, plants: number) {
    const at = new Vector3(), out = new Vector3();
    for (let i = 0; i < moss; i++) if (this.onStone(r, p, 0.35, at, out)) this.perch(r, r() < 0.5 ? "moss0" : "moss1", at, out, 0.5 + r() * 0.75, p, 0.15);
    for (let i = 0; i < plants; i++) if (this.onStone(r, p, 0.3, at, out)) this.perch(r, r() < 0.5 ? "anubias0" : "anubias1", at, out, 0.75 + r() * 0.5, p, 0.6);
  }

  /** a piece of driftwood rooted at (x, z), reaching `dir` (+1 right, -1 left) */
  private wood(r: () => number, x: number, z: number, dir: 1 | -1, reach: number, height: number, seed: number) {
    const { geo, perches, trunk } = driftRoot(seed, reach, height);
    // it comes as long, tall and deep as its branches happened to grow: fitted to the water it stands in
    const turn = dir > 0 ? (r() - 0.5) * 0.3 : Math.PI + (r() - 0.5) * 0.3;
    geo.rotateY(turn);
    geo.computeBoundingBox();
    const b = geo.boundingBox!, floor = floorHeight(x, z);
    const kx = Math.min(1, (TANK.w / 2 - 0.12 - Math.abs(x)) / Math.max(0.01, dir > 0 ? -b.min.x : b.max.x), (TANK.w / 2 - 0.12 + Math.abs(x)) / Math.max(0.01, dir > 0 ? b.max.x : -b.min.x));
    const ky = Math.min(1, (TANK.h - 0.2 - floor) / Math.max(0.01, b.max.y));
    const kz = Math.min(1, (TANK.d / 2 - 0.1 + z) / Math.max(0.01, -b.min.z), (TANK.d / 2 - 0.35 - z) / Math.max(0.01, b.max.z));
    _m.makeScale(kx, ky, kz);
    geo.applyMatrix4(_m);
    const mesh = new Mesh(geo, decorMat);
    mesh.position.set(x, floor, z);
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
    const fix = (v: Vector3) => v.clone().applyAxisAngle(_up, turn).multiply(_s.set(kx, ky, kz)).add(mesh.position);
    const w: Wood = { mesh, columns: [] };
    let last: Vector3 | null = null;
    for (const t of trunk) {
      const at = fix(t.at);
      if (t.r < 0.05 || (last && at.distanceTo(last) < 0.28)) continue;
      last = at;
      w.columns.push({ x: at.x, z: at.z, r: t.r + 0.04, h: at.y + t.r - floorHeight(at.x, at.z), base: floorHeight(at.x, at.z), scenery: true });
    }
    this.woods.push(w);
    // moss in patches along its top, small plants where branches meet the trunk
    for (const t of perches) {
      const patch = valueNoise(t.at.x * 1.1, t.at.y * 1.1, t.at.z * 1.1, seed + 40);
      if (patch < 0.42 || r() > 0.85) continue;
      const at = fix(t.at);
      at.y += t.r * ky * 0.55;
      this.perch(r, r() < 0.5 ? "moss0" : "moss1", at, _up, MathUtils.clamp(t.r * 4.4, 0.3, 0.95) * (0.8 + r() * 0.4), w, 1);
      if (patch > 0.6 && r() < 0.34) {
        at.y += 0.04;
        const id: ModelId = r() < 0.7 ? (r() < 0.5 ? "anubias0" : "anubias1") : "fern1";
        this.perch(r, id, at, _up, id === "fern1" ? 0.3 + r() * 0.14 : 0.75 + r() * 0.45, w, 1);
      }
    }
  }

  // ------------------------------------------------------------------ planted fresh water

  private planted(r: () => number, seed: number) {
    const { w: W, h: H, d: D } = TANK, lots = this.lots;
    const flip = r() < 0.5 ? 1 : -1, ph = r() * 6;
    const rocks: ModelId[] = r() < 0.5 ? ["slate0", "slate1", "slate2"] : ["dragon0", "dragon1", "dragon2"];
    const back = -D / 2;
    /** 0 at the back glass .. 1 at the front */
    const deep = (z: number) => (z - back) / D;
    /** the open lane: a winding path of bare sand, narrow far off and wide up front (< 1 inside it) */
    const lane = (x: number, z: number) => {
      const t = deep(z), mid = flip * W * (0.1 - 0.13 * Math.sin(t * 2.6 + 0.3)) + 0.15 * Math.sin(t * 7 + ph);
      return Math.abs(x - mid) / (W * (0.045 + 0.2 * t * t) + 0.12);
    };
    /** how tall things grow here: high along the sides and back, low toward the lane and the front */
    const tallAt = (x: number, z: number) => {
      const side = Math.min(1, Math.abs(x - flip * W * 0.07) / (W * 0.42));
      return (0.52 + 0.48 * side * side) * MathUtils.lerp(1, 0.25, MathUtils.smoothstep(deep(z), 0.25, 0.85));
    };
    const size = H / 3.6; // the models are made for the Medium tank

    // ---- wood and boulders: the big piece a third of the way in, a smaller one answering it from the other side
    const long = W > 12;
    this.wood(r, -flip * W * 0.33, back + D * 0.36, flip as 1 | -1, Math.min(W * 0.36, 4.4), H * 0.74, seed * 3 + 1);
    if (W > 7) this.wood(r, flip * W * 0.37, back + D * 0.3, -flip as 1 | -1, Math.min(W * 0.2, 2.6), H * 0.5, seed * 3 + 2);
    if (long) this.wood(r, flip * W * 0.12, back + D * 0.26, flip as 1 | -1, 3, H * 0.62, seed * 3 + 5);
    const cluster = (x: number, z: number, big: number) => {
      const main = this.stone(r, rocks[Math.floor(r() * 3)], x, z, big);
      this.dressStone(r, main, Math.round(9 * big), Math.round(2 * big + r()));
      const n = 3 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2, s = big * (0.28 + r() * 0.32), d = big * 0.42 + s * 0.45;
        const st = this.stone(r, rocks[Math.floor(r() * 3)], x + Math.cos(a) * d, z + Math.sin(a) * d * 0.8, s);
        this.dressStone(r, st, Math.round(4 * s + r()), r() < 0.35 ? 1 : 0);
      }
    };
    cluster(-flip * W * 0.24, back + D * 0.42, 1.25 * size);
    cluster(flip * W * 0.33, back + D * 0.4, 1.05 * size);
    if (W > 7) cluster(-flip * W * 0.41, back + D * 0.62, 0.8 * size);
    if (long) {
      cluster(flip * W * 0.17, back + D * 0.36, 1.1 * size);
      cluster(-flip * W * 0.07, back + D * 0.3, 0.8 * size);
    }

    // ---- the back: drifts of tall plants, each kind a few bushes wide, over a hem of ferns
    const tall: ModelId[][] = [["vallis0", "vallis1"], ["hygro0", "hygro1"], ["rotala0", "rotala1"], ["myrio", "myrio"], ["ludwigia", "ludwigia"], ["rotala1", "rotala0"]];
    const drift = (x: number) => Math.floor(valueNoise(x * 0.62 + ph, 3, 5, seed) * 11.9) % tall.length;
    for (const [z0, step, low] of [[0.1, 0.46, 1], [0.24, 0.56, 0.82]]) {
      for (let x = -W / 2 + 0.3; x < W / 2 - 0.2; x += step * (0.8 + r() * 0.4) / Math.sqrt(lots)) {
        const z = back + D * z0 + (r() - 0.5) * 0.25;
        if (z0 > 0.2 && lane(x, z) < 1.3) continue;
        const kind = tall[drift(x + z0 * 5)], id = kind[r() < 0.5 ? 0 : 1];
        const h = Math.min(H - TANK.sand - 0.12, (H - TANK.sand) * tallAt(x, z) * low * (0.85 + r() * 0.25));
        const m = model(id), k = h / m.top;
        this.plant(r, id, x, z, MathUtils.clamp(k, 0.55, 0.95), { tall: k / MathUtils.clamp(k, 0.55, 0.95) });
      }
    }

    // ---- the middle: broad leaves, ferns and crypts in the gaps, thinning toward the lane
    const mids: [ModelId, number][] = [["fern0", 0.75], ["fern1", 0.8], ["sword", 0.85], ["redSword", 0.8], ["crypt0", 0.95], ["crypt1", 1], ["crypt2", 0.9], ["ludwigia", 0.5], ["rotala0", 0.45]];
    const taken: [number, number, number][] = [];
    for (let i = 0; i < W * D * 9 * lots; i++) {
      const x = (r() - 0.5) * (W - 0.4), t = 0.28 + r() * 0.5, z = back + D * t;
      if (lane(x, z) < 1.12 + r() * 0.25) continue;
      const pick = Math.floor(valueNoise(x * 1.1, 9, z * 1.3, seed + 4) * 1.6 * mids.length + r() * 2) % mids.length;
      const [id, base] = mids[t > 0.55 ? 4 + (pick % 3) : pick];
      const k = base * size * (0.75 + r() * 0.4) * (t > 0.55 ? 0.85 : 1), rr = model(id).reach * k * 0.55;
      if (taken.some(([a, b, c]) => (a - x) ** 2 + (b - z) ** 2 < (c + rr) ** 2)) continue;
      taken.push([x, z, rr]);
      this.plant(r, id, x, z, k);
    }

    // ---- the front: a carpet of hair grass in soft-edged patches, with stones and fallen leaves along the lane
    const gap = 0.15 / Math.sqrt(lots);
    for (let x = -W / 2 + 0.12; x < W / 2 - 0.1; x += gap) {
      for (let z = back + D * 0.34; z < D / 2 - 0.1; z += gap) {
        const px = x + (r() - 0.5) * gap, pz = z + (r() - 0.5) * gap, l = lane(px, pz);
        const patch = valueNoise(px * 1.25, 1, pz * 1.25, seed + 8);
        if (l < 1.02 + (patch - 0.5) * 0.7 || patch < 0.3) continue;
        const edge = MathUtils.smoothstep(l, 1, 1.7);
        this.plant(r, r() < 0.5 ? "hair0" : "hair1", px, pz, 0.85 + r() * 0.3, { tall: (0.55 + 0.5 * edge) * (0.8 + r() * 0.4), sink: 0.005 });
      }
    }
    for (let i = 0; i < W * 9 * lots; i++) {
      const x = (r() - 0.5) * W, z = back + D * (0.3 + r() * 0.66), l = lane(x, z);
      if (l < 0.6 || l > 1.5) continue;
      if (r() < 0.75) this.plant(r, r() < 0.5 ? "pebble0" : "pebble1", x, z, 0.07 + r() * r() * 0.22, { sink: 0.015, tint: 0.3 });
      else this.plant(r, r() < 0.5 ? "litter0" : "litter1", x, z, 0.7 + r() * 0.4, { sink: 0, tint: 0.25 });
    }

    // ---- vines trailing into the water from the back rim, thickest over the corners
    const rim = H + TANK.head + 0.25; // (over the top edge of the glass, just under the trim: scene/tankCase.ts)
    for (let x = -W / 2 + 0.25; x < W / 2 - 0.2; x += 0.3 + r() * 0.35) {
      const side = Math.abs(x) / (W / 2);
      if (r() > 0.25 + side * 0.8) continue;
      const id: ModelId = r() < 0.4 ? "vine0" : r() < 0.6 ? "vine1" : "vine2";
      const k = size * (0.75 + side * 0.35), len = -TANK.h; // (how far down, for keeping clear of hanging gear)
      const mat = new Matrix4().compose(_p.set(x, rim, back + 0.09), _q.identity(), _s.set(0.95, k, 0.95));
      this.placed.push({ id, mat, tint: this.shade(r, 0.2), x, z: back + 0.2, r: 0.25, y0: rim + len, y1: rim });
    }
  }

  // ------------------------------------------------------------------ the bowl

  /** the bowl holds a handful: a mossy stone, a few small plants round the back, a scrap of carpet */
  private bowl(r: () => number) {
    const R = bowlRadius(TANK.sand) - 0.1;
    const a0 = Math.PI + (r() - 0.5) * 0.7; // the middle of the back (the front glass is +z)
    const at = (a: number, k: number): [number, number] => [Math.sin(a) * R * k, Math.cos(a) * R * k];
    const st = this.stone(r, r() < 0.5 ? "slate0" : "dragon1", ...at(a0 + 0.75, 0.5), 0.55);
    this.dressStone(r, st, 5, 1);
    this.dressStone(r, this.stone(r, "slate2", ...at(a0 + 1.25, 0.62), 0.3), 2, 0);
    const ring: [ModelId, number, number, number][] = [["rotala0", -0.55, 0.62, 0.52], ["hygro0", -0.1, 0.68, 0.5], ["myrio", 0.35, 0.68, 0.5], ["fern1", -1.05, 0.6, 0.42], ["crypt1", -1.55, 0.62, 0.55], ["crypt0", 1.75, 0.66, 0.5], ["anubias0", -0.75, 0.25, 0.8]];
    for (const [id, da, k, s] of ring) this.plant(r, id, ...at(a0 + da, k), s * (0.9 + r() * 0.2));
    for (let i = 0; i < 190 * this.lots; i++) {
      const [x, z] = at(r() * Math.PI * 2, Math.sqrt(r()) * 0.97);
      const patch = valueNoise(x * 1.5, 2, z * 1.5, 4);
      if (z > 0.2 && Math.abs(x) < 0.75 && patch < 0.62) continue;
      if (patch > 0.4) this.plant(r, r() < 0.5 ? "hair0" : "hair1", x, z, 0.75, { tall: 0.7 + r() * 0.3, sink: 0.005 });
    }
    for (let i = 0; i < 16; i++) this.plant(r, r() < 0.5 ? "pebble0" : "pebble1", ...at(r() * Math.PI * 2, Math.sqrt(r()) * 0.9), 0.06 + r() * 0.1, { sink: 0.015, tint: 0.3 });
  }

  // ------------------------------------------------------------------ the reef

  private reef(r: () => number) {
    const { w: W, h: H, d: D } = TANK, back = -D / 2, size = H / 3.6, round = TANK.round;
    const rocks: ModelId[] = ["reef0", "reef1", "reef2"];
    const stones: Placed[] = [];
    /** a pile of live rock: big ones below, smaller ones resting in the hollows on top */
    const pile = (cx: number, cz: number, wide: number, high: number) => {
      const levels = Math.max(1, Math.round(high / 0.55));
      let below: Placed[] = [];
      for (let l = 0; l < levels; l++) {
        const course: Placed[] = [];
        const k = 1 - l / (levels + 0.6), n = Math.max(1, Math.round(wide * k * 1.7));
        for (let i = 0; i < n; i++) {
          const x = cx + ((i + 0.5) / n - 0.5) * wide * k * 1.25 + (r() - 0.5) * 0.3, s = (0.95 + r() * 0.45) * (0.72 + 0.28 * k) * Math.min(1, size + 0.15);
          const st = this.stone(r, rocks[Math.floor(r() * 3)], x, cz + (r() - 0.5) * 0.35 * k, s, l * 0.5);
          // (it rests on the nearest one below: without that one it isn't there either)
          const off = (b: Placed) => Math.hypot(b.x - st.x, b.z - st.z);
          if (below.length) st.on = below.reduce((a, b) => (off(b) < off(a) ? b : a));
          course.push(st);
          stones.push(st);
        }
        below = course;
      }
    };
    if (round) {
      pile(0.15, -0.65, 0.9, 0.7);
      pile(-0.75, -0.2, 0.5, 0.4);
    } else {
      const flip = r() < 0.5 ? 1 : -1;
      pile(-flip * W * 0.3, back + D * 0.3, W * 0.26, H * 0.62);
      pile(flip * W * 0.33, back + D * 0.28, W * 0.2, H * 0.42);
      if (W > 12) pile(flip * W * 0.06, back + D * 0.24, W * 0.12, H * 0.34);
      if (W > 7) pile(-flip * W * 0.05, back + D * 0.6, 0.7, 0.4);
    }
    // corals wherever the rock faces up: each kind gathers in its own patches, as colonies do
    const kinds: [ModelId, number, number][] = [
      ["polyps0", 0.7, 0.5], ["polyps1", 0.7, 0.5], ["polyps2", 0.65, 0.5], ["finger0", 0.75, 0.9], ["finger1", 0.7, 0.9], ["plate0", 0.75, 0.55], ["plate1", 0.7, 0.55],
      ["staghorn", 0.42, 0.95], ["mushroom", 0.55, 0.5], ["sponge0", 0.62, 0.9], ["sponge1", 0.55, 0.9], ["fan0", 0.6, 0.95], ["fan1", 0.55, 0.95],
    ];
    const at = new Vector3(), out = new Vector3(), grown: [number, number, number, number][] = [];
    const tries = Math.round(stones.length * 60 * this.lots);
    for (let i = 0; i < tries; i++) {
      const st = stones[Math.floor(r() * stones.length)];
      if (!this.onStone(r, st, 0.12, at, out)) continue;
      // under another rock: no room to grow
      if (stones.some((o) => o !== st && (o.x - at.x) ** 2 + (o.z - at.z) ** 2 < (o.r * 0.55) ** 2 && o.y1 > at.y + 0.15 && o.y0 < at.y + 0.5)) continue;
      const [id, base, upright] = kinds[Math.floor(valueNoise(at.x * 1.3, at.y * 1.3, at.z * 1.3, 77) * 1.7 * kinds.length + r() * 2.4) % kinds.length];
      const k = base * (0.65 + r() * 0.6) * Math.min(1, size + 0.1) * (round ? 0.7 : 1), rr = model(id).reach * k * 0.46;
      if (grown.some(([a, b, c, d]) => (a - at.x) ** 2 + (b - at.y) ** 2 + (c - at.z) ** 2 < (d + rr) ** 2)) continue;
      grown.push([at.x, at.y, at.z, rr]);
      this.perch(r, id, at, out, k, st, upright);
    }
    // rubble and a few low colonies on the sand at the rocks' feet
    for (let i = 0; i < W * 5 * this.lots; i++) {
      const st = stones[Math.floor(r() * stones.length)], a = r() * Math.PI * 2, d = st.r * (0.9 + r() * 0.8);
      const x = st.x + Math.cos(a) * d, z = st.z + Math.abs(Math.sin(a)) * d;
      if (r() < 0.8) this.plant(r, r() < 0.6 ? "reef1" : "reef2", x, z, 0.08 + r() * 0.16, { sink: 0.02, tint: 0.2 });
      else this.plant(r, (["polyps0", "polyps1", "polyps2"] as const)[Math.floor(r() * 3)], x, z, 0.5 + r() * 0.3, { sink: 0.01 });
    }
  }
}
