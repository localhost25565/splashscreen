// Leaves that bend. A plant's model says which of its vertices are one leaf, and where that leaf's middle runs (Mesher.strand).
// Each leaf is a short chain of points along that middle; whatever moves among them (pets, the hand tools, the camera in Play
// mode) is a few rounded bars. Every step a point slows down as water would slow it, drifts back toward where it grew, keeps its
// distance to its neighbor and is pushed out of any bar in the way. A leaf that nothing touches and that is back in shape rests:
// it costs nothing until something comes close again. Only what you see: no rule of the game reads it.
import { BufferAttribute, Box3, BufferGeometry, Matrix4, Quaternion, Vector3, type Mesh } from "three";
import { bowlRadius, TANK } from "#config";
import type { Strand, Strands } from "#models/scape/mesher";

/** a rounded bar: from a to b, r thick all round; v is how fast it moves (units a second); by: whose it is */
export interface Bar { a: Vector3; b: Vector3; r: number; v: Vector3; /** the item this one holds on to: it doesn't push that */ holds?: number }

const STEP = 1 / 60;
/** the most steps in one frame: a slow device sees them move slower rather than get slower still */
const MOST = 4;
/** how much of its speed a point keeps from step to step */
const DRAG = 0.9;
/** how strongly it drifts back into shape */
const LIFT = 0.004;
/** how strongly each stretch turns back upright by itself, from the foot up: without it a leaf pressed flat can hang there */
const SPRING = 0.012;
/** how far off its shape a leaf may be and still be laid to rest (0.1 mm) */
const RESTED = 0.001;
/** how near something must be to wake a leaf, and to stir it with the water it pushes ahead */
const NEAR = 0.2, STIR = 0.3;
/** half a leaf's thickness, about */
const SKIN = 0.012;

/** what never changes about a leaf, shared by every plant of the same model */
export interface Shape {
  from: number;
  /** for each vertex: where along the chain it is, and its place off the chain there */
  at: Float32Array;
  off: Float32Array;
  rest: Vector3[];
  seg: number[];
  box: Box3;
  stiff: number;
}
interface Model { leaves: Shape[]; soft: number; box: Box3 }
interface Leaf {
  of: Shape;
  p: Vector3[];
  was: Vector3[];
  box: Box3;
  awake: boolean;
  /** still, but held out of shape by something that is still too */
  held: boolean;
  calm: number;
  /** its vertices still have to be moved to where it is */
  stale: boolean;
}
interface Plant { model: Model; leaves: (Leaf | undefined)[]; live: Leaf[]; inv: Matrix4; bars: Bar[]; geo: BufferGeometry | null }

const _d = new Vector3(), _e = new Vector3(), _c = new Vector3(), _q = new Vector3(), _u = new Vector3(), _w = new Vector3(), _k = new Vector3();
const _turn = new Quaternion(), _turns = Array.from({ length: 10 }, () => new Quaternion()), _box = new Box3();

/** the closest points of two line pieces: how far along each (0..1), left in `near` */
const near = { s: 0, t: 0 };
function closest(p1: Vector3, q1: Vector3, p2: Vector3, q2: Vector3) {
  _u.subVectors(q1, p1);
  _w.subVectors(q2, p2);
  _d.subVectors(p1, p2);
  const a = _u.dot(_u) || 1e-9, e = _w.dot(_w) || 1e-9, f = _w.dot(_d), c = _u.dot(_d), b = _u.dot(_w), m = a * e - b * b;
  let s = m > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / m)) : 0, t = (b * s + f) / e;
  if (t < 0 || t > 1) {
    t = Math.min(1, Math.max(0, t));
    s = Math.min(1, Math.max(0, (b * t - c) / a));
  }
  near.s = s;
  near.t = t;
}
/** how far a point is from a bar's skin */
function gapTo(p: Vector3, b: Bar) {
  _w.subVectors(b.b, b.a);
  const t = Math.min(1, Math.max(0, _d.subVectors(p, b.a).dot(_w) / (_w.lengthSq() || 1)));
  return _c.copy(b.a).addScaledVector(_w, t).distanceTo(p) - b.r;
}

/** the point `k` along a chain, on a smooth curve through its points */
function spot(p: Vector3[], k: number, out: Vector3) {
  const n = p.length, i = Math.min(n - 2, Math.floor(k)), t = k - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n - 1, i + 2)], t2 = t * t, t3 = t2 * t;
  const ka = -0.5 * t3 + t2 - 0.5 * t, kb = 1.5 * t3 - 2.5 * t2 + 1, kc = -1.5 * t3 + 2 * t2 + 0.5 * t, kd = 0.5 * t3 - 0.5 * t2;
  return out.set(a.x * ka + b.x * kb + c.x * kc + d.x * kd, a.y * ka + b.y * kb + c.y * kc + d.y * kd, a.z * ka + b.z * kb + c.z * kc + d.z * kd);
}

export function shapeOf(s: Strand, pos: BufferAttribute): Shape {
  const along = [0];
  for (let i = 1; i < s.line.length; i++) along.push(along[i - 1] + s.line[i].distanceTo(s.line[i - 1]));
  const len = along[along.length - 1], N = Math.min(10, Math.max(4, Math.round(3 + len * 2.6))), rest: Vector3[] = [];
  for (let i = 0, k = 0; i < N; i++) {
    const want = (i / (N - 1)) * len;
    while (k < s.line.length - 2 && along[k + 1] < want) k++;
    rest.push(new Vector3().lerpVectors(s.line[k], s.line[k + 1], Math.min(1, (want - along[k]) / Math.max(1e-6, along[k + 1] - along[k]))));
  }
  const n = s.to - s.from, at = new Float32Array(n), off = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    _q.fromBufferAttribute(pos, s.from + i);
    let best = Infinity;
    for (let j = 1; j < N; j++) {
      _u.subVectors(rest[j], rest[j - 1]);
      const t = Math.min(1, Math.max(0, _d.subVectors(_q, rest[j - 1]).dot(_u) / (_u.lengthSq() || 1))), d = _c.copy(rest[j - 1]).addScaledVector(_u, t).distanceToSquared(_q);
      if (d < best) {
        best = d;
        at[i] = Math.min(N - 1.0001, j - 1 + t);
      }
    }
    _q.sub(spot(rest, at[i], _c)).toArray(off, i * 3);
  }
  return { from: s.from, at, off, rest, seg: rest.slice(1).map((r, i) => r.distanceTo(rest[i])), box: new Box3().setFromPoints(rest), stiff: s.stiff };
}

/**
 * Move a leaf's vertices along with its chain, now at `p`: their places and normals, written to `P` and `M` (arrays of the whole
 * model); `faced`: the normals it grew with.
 */
export function layLeaf(s: Shape, p: Vector3[], faced: ArrayLike<number>, P: { [i: number]: number }, M: { [i: number]: number }) {
  const { from, at, off, rest } = s, N = p.length;
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    _turns[i].setFromUnitVectors(_d.subVectors(rest[b], rest[a]).normalize(), _e.subVectors(p[b], p[a]).normalize());
  }
  for (let i = 0; i < at.length; i++) {
    const k = at[i], j = Math.floor(k), v = (from + i) * 3;
    _turn.copy(_turns[j]).slerp(_turns[j + 1], k - j);
    spot(p, k, _c);
    _d.fromArray(off, i * 3).applyQuaternion(_turn).add(_c).toArray(P as number[], v);
    _d.fromArray(faced as number[], v).applyQuaternion(_turn).toArray(M as number[], v);
  }
}

const models = new WeakMap<BufferGeometry, Model>();
function modelOf(whole: BufferGeometry): Model {
  let m = models.get(whole);
  if (!m) {
    const s = whole.userData.strands as Strands, pos = whole.getAttribute("position") as BufferAttribute;
    m = { leaves: s.list.map((l) => shapeOf(l, pos)), soft: s.soft, box: new Box3() };
    for (const l of m.leaves) m.box.union(l.box);
    models.set(whole, m);
  }
  return m;
}

export class LeafBend {
  private readonly plants = new Map<Mesh, Plant>();
  private owed = 0;
  private count = 0;
  /** the most leaves that bend at once */
  most = 0;

  /** leaves that are moving now */
  get moving() {
    return this.count;
  }

  /**
   * `dt` seconds pass. `plants`: the plants that stand in the tank, each with its whole model; `bars`: what may touch them, in
   * the tank's space; `time`: the clock their sway runs on (scene/materials.ts).
   */
  update(dt: number, time: number, plants: Iterable<{ mesh: Mesh; whole: BufferGeometry; uid: number }>, bars: readonly Bar[]) {
    this.owed = Math.min(MOST * STEP, this.owed + dt);
    const steps = Math.floor(this.owed / STEP + 1e-6);
    this.owed -= steps * STEP;
    const seen = new Set<Mesh>();
    this.count = 0;
    for (const p of this.plants.values()) for (const l of p.live) if (l.awake) this.count++;
    for (const { mesh, whole, uid } of plants) {
      if (!whole.userData.strands) continue;
      seen.add(mesh);
      let plant = this.plants.get(mesh);
      // (its model is only worked out once something comes near: every plant on a slope has one of its own)
      if (plant && plant.model !== models.get(whole)) {
        this.plants.delete(mesh);
        plant = undefined;
      }
      // what is anywhere near this plant?
      mesh.updateMatrix();
      if (!whole.boundingBox) whole.computeBoundingBox();
      _box.copy(models.get(whole)?.box ?? whole.boundingBox!).applyMatrix4(mesh.matrix).expandByScalar(NEAR);
      let close = 0;
      for (const b of bars) {
        if (b.holds === uid || Math.max(b.a.x, b.b.x) + b.r < _box.min.x || Math.min(b.a.x, b.b.x) - b.r > _box.max.x || Math.max(b.a.z, b.b.z) + b.r < _box.min.z || Math.min(b.a.z, b.b.z) - b.r > _box.max.z || Math.min(b.a.y, b.b.y) - b.r > _box.max.y || Math.max(b.a.y, b.b.y) + b.r < _box.min.y) continue;
        if (!plant) this.plants.set(mesh, (plant = { model: modelOf(whole), leaves: [], live: [], inv: new Matrix4(), bars: [], geo: null }));
        if (!close) plant.inv.copy(mesh.matrix).invert();
        this.local(plant, close++, b, mesh, time);
      }
      if (!plant || (!close && !plant.live.length)) continue;
      const near = plant.bars.slice(0, close);
      for (let i = 0; i < steps; i++) this.step(plant, near, mesh.matrix);
      this.draw(plant, mesh);
    }
    for (const m of this.plants.keys()) if (!seen.has(m)) this.plants.delete(m);
  }

  /** nothing bends any more: every plant as it grew */
  clear() {
    for (const m of this.plants.keys()) straighten(m);
    this.plants.clear();
    this.count = 0;
  }

  /** a bar of the tank, in the plant's own space. The plant sways in its shader, so the bar is moved the other way by as much */
  private local(plant: Plant, i: number, b: Bar, mesh: Mesh, time: number) {
    const out = (plant.bars[i] ??= { a: new Vector3(), b: new Vector3(), r: 0, v: new Vector3() }), { soft } = plant.model, ph = mesh.position.x * 1.7 + mesh.position.z * 2.3;
    for (const [from, to] of [[b.a, out.a], [b.b, out.b]] as const) {
      to.copy(from).applyMatrix4(plant.inv);
      if (!soft) continue;
      const h = soft * (1 - Math.exp(-Math.max(0, to.y) / soft)), k = h * h * 0.06;
      to.x -= Math.sin(time * 1.3 + ph + h * 0.9) * k;
      to.z -= Math.cos(time * 1.1 + ph * 1.3 + h * 0.7) * k * 0.6;
    }
    const size = Math.max(0.05, mesh.scale.x), speed = b.v.length();
    out.v.copy(b.v).transformDirection(plant.inv).multiplyScalar(speed / size);
    out.r = b.r / size;
  }

  private readonly by: Bar[] = [];
  private step(plant: Plant, bars: readonly Bar[], matrix: Matrix4) {
    const { model } = plant;
    for (let i = 0; i < model.leaves.length; i++) {
      const s = model.leaves[i];
      let l = plant.leaves[i];
      const box = l ? l.box : s.box, p = l ? l.p : s.rest;
      this.by.length = 0;
      let stirs = false;
      for (const b of bars) {
        const far = b.r + NEAR;
        if (Math.max(b.a.x, b.b.x) + far < box.min.x || Math.min(b.a.x, b.b.x) - far > box.max.x || Math.max(b.a.y, b.b.y) + far < box.min.y || Math.min(b.a.y, b.b.y) - far > box.max.y || Math.max(b.a.z, b.b.z) + far < box.min.z || Math.min(b.a.z, b.b.z) - far > box.max.z) continue;
        this.by.push(b);
        stirs ||= b.v.lengthSq() > 0.0009;
      }
      if (!l?.awake) {
        // (one that is held to the side wakes when what holds it moves or goes; one at rest when something really comes close)
        if (l?.held ? this.by.length && !stirs : !this.by.some((b) => this.touches(p, s.seg, b))) continue;
        if (this.count >= this.most && !l?.held) continue;
        if (!l) l = plant.leaves[i] = { of: s, p: s.rest.map((r) => r.clone()), was: s.rest.map((r) => r.clone()), box: s.box.clone(), awake: false, held: false, calm: 0, stale: false };
        if (!plant.live.includes(l)) plant.live.push(l);
        l.awake = true;
        l.held = false;
        l.calm = 0;
        this.count++;
      }
      this.move(l, this.by, matrix);
    }
  }
  private touches(p: Vector3[], seg: number[], b: Bar) {
    for (let i = 1; i < p.length; i++) if (gapTo(p[i], b) < NEAR + seg[i - 1] * 0.5) return true;
    return false;
  }

  private move(l: Leaf, bars: readonly Bar[], matrix: Matrix4) {
    const { p, was } = l, { rest, seg, stiff } = l.of, N = p.length, lift = Math.min(0.1, LIFT * stiff), spring = Math.min(0.3, SPRING * stiff);
    for (let i = 1; i < N; i++) {
      _d.subVectors(p[i], was[i]).multiplyScalar(DRAG);
      was[i].copy(p[i]);
      p[i].add(_d).addScaledVector(_e.subVectors(rest[i], p[i]), lift * (1.6 - i / N));
      p[i].addScaledVector(_e.subVectors(rest[i], rest[i - 1]).add(p[i - 1]).sub(p[i]), spring);
      // the water something pushes ahead of it stirs the leaf before it is touched
      for (const b of bars) {
        const gap = gapTo(p[i], b);
        if (gap < STIR) p[i].addScaledVector(b.v, 0.05 * STEP * (1 - Math.max(0, gap) / STIR));
      }
    }
    for (let pass = 0; pass < 4; pass++) {
      // out of the bars: the whole stretch between two points, not only the points
      for (const c of bars) for (let i = 1; i < N; i++) {
        const r = c.r + SKIN, reach = r + seg[i - 1];
        // (far off by a simple measure: no need for the exact one)
        if (p[i].x + reach < Math.min(c.a.x, c.b.x) || p[i].x - reach > Math.max(c.a.x, c.b.x) || p[i].y + reach < Math.min(c.a.y, c.b.y) || p[i].y - reach > Math.max(c.a.y, c.b.y) || p[i].z + reach < Math.min(c.a.z, c.b.z) || p[i].z - reach > Math.max(c.a.z, c.b.z)) continue;
        closest(p[i - 1], p[i], c.a, c.b);
        const s = near.s;
        _q.lerpVectors(p[i - 1], p[i], s);
        _c.lerpVectors(c.a, c.b, near.t);
        _d.subVectors(_q, _c);
        const gap = _d.length();
        if (gap >= r) continue;
        if (gap < 1e-4) _d.set(-c.v.z, 0.001, c.v.x);
        _d.normalize().multiplyScalar(r - gap);
        const wa = i === 1 ? 0 : 1 - s, wb = s, k = 1 / Math.max(0.15, wa * wa + wb * wb);
        p[i - 1].addScaledVector(_d, wa * k);
        p[i].addScaledVector(_d, wb * k);
      }
      // a leaf doesn't stretch: from the foot up, each point at its own distance from the last
      for (let i = 1; i < N; i++) {
        _d.subVectors(p[i], p[i - 1]);
        const len = _d.length() || 1e-6, err = (len - seg[i - 1]) / len, lower = i === 1 ? 0 : 0.35;
        p[i].addScaledVector(_d, -err * (1 - lower));
        p[i - 1].addScaledVector(_d, err * lower);
      }
      // nor does it kink: each point leans toward the bend it grew with
      for (let i = 2; i < N; i++) {
        _c.addVectors(p[i - 2], p[i]).multiplyScalar(0.5);
        _e.addVectors(rest[i - 2], rest[i]).multiplyScalar(0.5).sub(rest[i - 1]).negate();
        p[i - 1].addScaledVector(_c.add(_e).sub(p[i - 1]), 0.12);
      }
      p[0].copy(rest[0]);
      for (let i = 1; i < N; i++) if (p[i].y < 0.02 && rest[i].y > 0.02) p[i].y = 0.02;
    }
    for (let i = 1; i < N; i++) keep(p[i], rest[i], matrix);
    let far = 0, moved = 0;
    l.box.makeEmpty();
    for (let i = 0; i < N; i++) {
      moved = Math.max(moved, p[i].distanceToSquared(was[i]));
      far = Math.max(far, p[i].distanceToSquared(rest[i]));
      l.box.expandByPoint(p[i]);
    }
    l.stale = true;
    const still = moved * 9 < RESTED * RESTED, home = far < RESTED * RESTED;
    l.calm = still ? l.calm + 1 : 0;
    if (l.calm <= (home || bars.length ? 8 : 120)) return;
    l.awake = false;
    l.held = !home && !!bars.length;
    this.count--;
    for (let i = 0; i < N; i++) was[i].copy(l.held ? p[i] : p[i].copy(rest[i]));
  }

  /** move the vertices of the leaves that moved to where they are now */
  private draw(plant: Plant, mesh: Mesh) {
    const had = (mesh.userData.bent as { geo: BufferGeometry } | undefined)?.geo;
    if (plant.geo && plant.geo !== had) for (const l of plant.live) l.stale = true; // (its model was cut anew, by the ground)
    if (!plant.live.some((l) => l.stale)) return;
    const g = (plant.geo = had ?? bendable(mesh)), pos = g.getAttribute("position") as BufferAttribute, nor = g.getAttribute("normal") as BufferAttribute;
    const base = (mesh.userData.bent as { base: BufferGeometry }).base, grown = base.getAttribute("position").array, faced = base.getAttribute("normal").array;
    const P = pos.array, M = nor.array;
    for (const l of plant.live) {
      if (!l.stale) continue;
      l.stale = false;
      const a3 = l.of.from * 3, n = l.of.at.length;
      if (!l.awake && !l.held) {
        for (let i = a3; i < a3 + n * 3; i++) {
          P[i] = grown[i];
          M[i] = faced[i];
        }
      } else layLeaf(l.of, l.p, faced, P, M);
      for (const x of [pos, nor]) {
        if (x.updateRanges.length > 300) x.clearUpdateRanges(); // (not drawn for a while: all of it, when it is)
        else x.addUpdateRange(a3, n * 3);
        x.needsUpdate = true;
      }
    }
    plant.live = plant.live.filter((l) => l.awake || l.held);
  }
}

/** a leaf stays inside the glass and under the water, unless it grew out of it */
function keep(p: Vector3, rest: Vector3, matrix: Matrix4) {
  _k.copy(p).applyMatrix4(matrix);
  const { x, y, z } = _k, G = 0.03;
  if (TANK.round) {
    const r = bowlRadius(y) - G, d = Math.hypot(x, z);
    if (d <= r) return;
    _k.x *= r / d;
    _k.z *= r / d;
  } else {
    const w = TANK.w / 2 - G, d = TANK.d / 2 - G;
    if (Math.abs(x) <= w && Math.abs(z) <= d && y <= TANK.level) return;
    _k.set(Math.min(w, Math.max(-w, x)), Math.min(y, TANK.level), Math.min(d, Math.max(-d, z)));
  }
  _q.copy(rest).applyMatrix4(matrix);
  if (_q.y > TANK.level - 0.02) _k.y = y;
  const dx = _k.x - x, dy = _k.y - y, dz = _k.z - z;
  if (!TANK.round ? Math.abs(_q.x) > TANK.w / 2 - G || Math.abs(_q.z) > TANK.d / 2 - G : Math.hypot(_q.x, _q.z) > bowlRadius(_q.y) - G) return;
  // back into the plant's space (it is only turned and scaled)
  const e = matrix.elements, sx = e[0] * e[0] + e[1] * e[1] + e[2] * e[2], sy = e[4] * e[4] + e[5] * e[5] + e[6] * e[6], sz = e[8] * e[8] + e[9] * e[9] + e[10] * e[10];
  p.x += (dx * e[0] + dy * e[1] + dz * e[2]) / sx;
  p.y += (dx * e[4] + dy * e[5] + dz * e[6]) / sy;
  p.z += (dx * e[8] + dy * e[9] + dz * e[10]) / sz;
}

/** give a mesh a copy of its model whose leaves can move: only their places and normals are its own */
function bendable(mesh: Mesh): BufferGeometry {
  const base = mesh.geometry, geo = new BufferGeometry();
  for (const [name, a] of Object.entries(base.attributes)) geo.setAttribute(name, name === "position" || name === "normal" ? (a.clone() as BufferAttribute) : a);
  geo.setIndex(base.index);
  geo.boundingBox = base.boundingBox;
  geo.boundingSphere = base.boundingSphere;
  geo.userData = base.userData;
  mesh.geometry = geo;
  mesh.userData.bent = { base, geo };
  return geo;
}
/** put a mesh's own model back (its leaves are bent again at the next update, if they still are) */
export function straighten(mesh: Mesh) {
  const b = mesh.userData.bent as { base: BufferGeometry; geo: BufferGeometry } | undefined;
  if (!b) return;
  mesh.geometry = b.base;
  delete mesh.userData.bent;
  for (const name of Object.keys(b.geo.attributes)) if (name !== "position" && name !== "normal") b.geo.deleteAttribute(name);
  b.geo.setIndex(null);
  b.geo.dispose();
}
