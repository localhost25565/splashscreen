// Bending leaves, our own code. Each leaf is a short chain of points laid along its middle. Animals are a few rounded bars
// (capsules). Every step a point slows down as water would slow it, drifts back toward where it grew (a ribbon leaf floats
// upright by its own lift), keeps its distance to its neighbor and is pushed out of any animal in the way. A leaf nothing is
// near, and that is back in shape, rests: it costs nothing until something comes close again.
import { BufferAttribute, Box3, Matrix4, Quaternion, Vector3, type BufferGeometry } from "three";
import { VEIN } from "#scene/leafVeins";

/** a rounded bar: from a to b, r thick all round; v is how fast it moves (units a second) */
export interface Capsule { a: Vector3; b: Vector3; r: number; v: Vector3 }

/** points in a leaf's chain, its foot included */
const N = 10;
export const STEP = 1 / 60;
/** how much of its speed a point keeps from step to step */
const DRAG = 0.9;
/** how strongly it drifts back into shape */
const LIFT = 0.004;
/** how strongly each stretch turns back upright by itself, from the foot up: without it a leaf pressed flat can hang there */
const SPRING = 0.012;
/** how far off its shape a leaf may be and still be laid to rest (0.1 mm) */
const RESTED = 0.001;
/** how near an animal must be to wake a leaf, and to stir it with the water it pushes ahead */
const NEAR = 0.25, STIR = 0.3;

interface Leaf {
  /** its vertices, and for each: where along the chain it is, and its place off the chain there */
  verts: Uint32Array;
  at: Float32Array;
  off: Float32Array;
  /** its vertices' normals as grown */
  nrm: Float32Array;
  rest: Vector3[];
  p: Vector3[];
  was: Vector3[];
  seg: number[];
  box: Box3;
  half: number;
  awake: boolean;
  calm: number;
}

const _d = new Vector3(), _e = new Vector3(), _c = new Vector3(), _q = new Vector3(), _u = new Vector3(), _w = new Vector3();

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

export class Bendy {
  readonly leaves: Leaf[] = [];
  private readonly pos: BufferAttribute;
  private readonly nor: BufferAttribute;
  private readonly inv = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly turns = Array.from({ length: N }, () => new Quaternion());

  /** `g` is the plant's own copy of its model: each of its ribbon leaves is found by its joined-up triangles */
  constructor(readonly g: BufferGeometry) {
    this.pos = g.getAttribute("position") as BufferAttribute;
    this.nor = g.getAttribute("normal") as BufferAttribute;
    const vein = g.getAttribute("aVein"), idx = g.getIndex()!, count = this.pos.count;
    const up = Array.from({ length: count }, (_, i) => i);
    const root = (i: number) => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    };
    for (let i = 0; i < idx.count; i += 3) {
      const a = root(idx.getX(i));
      up[root(idx.getX(i + 1))] = a;
      up[root(idx.getX(i + 2))] = a;
    }
    const groups = new Map<number, number[]>();
    for (let i = 0; i < count; i++) if (vein.getW(i) === VEIN.RIBBON) {
      const r = root(i);
      groups.get(r)?.push(i) ?? groups.set(r, [i]);
    }
    for (const verts of groups.values()) this.leaves.push(this.leaf(verts));
  }

  private leaf(verts: number[]): Leaf {
    // (a ribbon's vertices come in pairs, its two edges, from the foot up)
    const mid: Vector3[] = [], along = [0];
    for (let i = 0; i + 1 < verts.length; i += 2) {
      const m = new Vector3().fromBufferAttribute(this.pos, verts[i]).add(_c.fromBufferAttribute(this.pos, verts[i + 1])).multiplyScalar(0.5);
      if (mid.length) along.push(along.at(-1)! + m.distanceTo(mid.at(-1)!));
      mid.push(m);
    }
    const len = along.at(-1)!, rest: Vector3[] = [];
    for (let i = 0, k = 0; i < N; i++) {
      const want = (i / (N - 1)) * len;
      while (k < mid.length - 2 && along[k + 1] < want) k++;
      rest.push(new Vector3().lerpVectors(mid[k], mid[k + 1], Math.min(1, (want - along[k]) / Math.max(1e-6, along[k + 1] - along[k]))));
    }
    const at = new Float32Array(verts.length), off = new Float32Array(verts.length * 3), nrm = new Float32Array(verts.length * 3);
    let half = 0;
    verts.forEach((v, i) => {
      at[i] = Math.min(N - 1.0001, (along[i >> 1] / len) * (N - 1));
      this.spot(rest, at[i], _c);
      _d.fromBufferAttribute(this.pos, v).sub(_c).toArray(off, i * 3);
      _e.fromBufferAttribute(this.nor, v).toArray(nrm, i * 3);
      half = Math.max(half, _d.length());
    });
    return { verts: Uint32Array.from(verts), at, off, nrm, rest, p: rest.map((r) => r.clone()), was: rest.map((r) => r.clone()), seg: rest.slice(1).map((r, i) => r.distanceTo(rest[i])), box: new Box3().setFromPoints(rest), half, awake: false, calm: 0 };
  }

  /** the point `k` along a chain, on a smooth curve through its points */
  private spot(p: Vector3[], k: number, out: Vector3) {
    const i = Math.floor(k), t = k - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(N - 1, i + 1)], d = p[Math.min(N - 1, i + 2)], t2 = t * t, t3 = t2 * t;
    return out.set(0, 0, 0).addScaledVector(a, -0.5 * t3 + t2 - 0.5 * t).addScaledVector(b, 1.5 * t3 - 2.5 * t2 + 1).addScaledVector(c, -1.5 * t3 + 2 * t2 + 0.5 * t).addScaledVector(d, 0.5 * t3 - 0.5 * t2);
  }

  /** leaves that are moving now */
  get awake() {
    let n = 0;
    for (const l of this.leaves) if (l.awake) n++;
    return n;
  }

  /** one step of STEP seconds; `caps` are in the plant's own space */
  step(caps: readonly Capsule[]) {
    while (this.boxes.length < caps.length) this.boxes.push(new Box3());
    caps.forEach((c, i) => this.boxes[i].makeEmpty().expandByPoint(c.a).expandByPoint(c.b).expandByScalar(c.r + NEAR));
    for (const l of this.leaves) {
      // (a leaf only ever deals with the animals right beside it)
      this.by.length = 0;
      for (let i = 0; i < caps.length; i++) if (this.boxes[i].intersectsBox(l.box)) this.by.push(caps[i]);
      if (this.by.length && !l.awake) {
        l.awake = true;
        l.calm = 0;
      }
      if (l.awake) this.move(l, this.by);
    }
  }
  private readonly boxes: Box3[] = [];
  private readonly by: Capsule[] = [];

  private move(l: Leaf, caps: readonly Capsule[]) {
    const { p, was, rest, seg } = l;
    for (let i = 1; i < N; i++) {
      _d.subVectors(p[i], was[i]).multiplyScalar(DRAG);
      was[i].copy(p[i]);
      p[i].add(_d).addScaledVector(_e.subVectors(rest[i], p[i]), LIFT * (1.6 - i / N));
      p[i].addScaledVector(_e.subVectors(rest[i], rest[i - 1]).add(p[i - 1]).sub(p[i]), SPRING);
      // the water an animal pushes ahead of it stirs the leaf before it is touched
      for (const c of caps) {
        _w.subVectors(c.b, c.a);
        const t = Math.min(1, Math.max(0, _d.subVectors(p[i], c.a).dot(_w) / (_w.lengthSq() || 1)));
        const gap = _c.copy(c.a).addScaledVector(_w, t).distanceTo(p[i]) - c.r;
        if (gap < STIR) p[i].addScaledVector(c.v, 0.05 * STEP * (1 - Math.max(0, gap) / STIR));
      }
    }
    for (let pass = 0; pass < 4; pass++) {
      // out of the animals: the whole stretch between two points, not only the points
      for (const c of caps) for (let i = 1; i < N; i++) {
        const r = c.r + 0.012, reach = r + seg[i - 1];
        // (far off by a simple measure: no need for the exact one)
        if (p[i].x + reach < Math.min(c.a.x, c.b.x) || p[i].x - reach > Math.max(c.a.x, c.b.x) || p[i].y + reach < Math.min(c.a.y, c.b.y) || p[i].y - reach > Math.max(c.a.y, c.b.y) || p[i].z + reach < Math.min(c.a.z, c.b.z) || p[i].z - reach > Math.max(c.a.z, c.b.z)) continue;
        closest(p[i - 1], p[i], c.a, c.b);
        const s = near.s;
        _q.lerpVectors(p[i - 1], p[i], s);
        _c.lerpVectors(c.a, c.b, near.t);
        _d.subVectors(_q, _c);
        const gap = _d.length();
        if (gap >= r) continue;
        if (gap < 1e-4) _d.set(-c.v.z, 0, c.v.x);
        _d.normalize().multiplyScalar(r - gap);
        const wa = i === 1 ? 0 : 1 - s, wb = s, k = 1 / Math.max(0.15, wa * wa + wb * wb);
        p[i - 1].addScaledVector(_d, wa * k);
        p[i].addScaledVector(_d, wb * k);
      }
      // a leaf doesn't stretch: from the foot up, each point at its own distance from the last
      for (let i = 1; i < N; i++) {
        _d.subVectors(p[i], p[i - 1]);
        const len = _d.length() || 1e-6, err = (len - seg[i - 1]) / len;
        const lower = i === 1 ? 0 : 0.35;
        p[i].addScaledVector(_d, -err * (1 - lower));
        p[i - 1].addScaledVector(_d, err * lower);
      }
      // nor does it kink: each point leans toward the bend it grew with
      for (let i = 2; i < N; i++) {
        _c.addVectors(p[i - 2], p[Math.min(N - 1, i)]).multiplyScalar(0.5);
        _e.addVectors(rest[i - 2], rest[i]).multiplyScalar(0.5).sub(rest[i - 1]).negate();
        p[i - 1].addScaledVector(_c.add(_e).sub(p[i - 1]), 0.12);
      }
      p[0].copy(rest[0]);
      for (let i = 1; i < N; i++) if (p[i].y < 0.02 && rest[i].y > 0.02) p[i].y = 0.02;
    }
    let far = 0;
    l.box.makeEmpty();
    for (let i = 0; i < N; i++) {
      far = Math.max(far, p[i].distanceToSquared(rest[i]), p[i].distanceToSquared(was[i]) * 9);
      l.box.expandByPoint(p[i]);
    }
    l.calm = far < RESTED * RESTED ? l.calm + 1 : 0;
    if (l.calm > 5) {
      l.awake = false;
      for (let i = 0; i < N; i++) was[i].copy(p[i].copy(rest[i]));
    }
  }

  private readonly drawn = new Set<Leaf>();
  /** move the model's vertices to where the leaves are (only those that moved) */
  draw() {
    let any = false;
    for (const l of this.leaves) {
      // (one more time after it came to rest)
      if (l.awake) this.drawn.add(l);
      else if (!this.drawn.delete(l)) continue;
      any = true;
      for (let i = 0; i < N; i++) {
        const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
        this.turns[i].setFromUnitVectors(_d.subVectors(l.rest[b], l.rest[a]).normalize(), _e.subVectors(l.p[b], l.p[a]).normalize());
      }
      for (let i = 0; i < l.verts.length; i++) {
        const v = l.verts[i], k = l.at[i], j = Math.floor(k);
        this.turn.copy(this.turns[j]).slerp(this.turns[j + 1], k - j);
        this.spot(l.p, k, _c);
        _d.fromArray(l.off, i * 3).applyQuaternion(this.turn).add(_c);
        this.pos.setXYZ(v, _d.x, _d.y, _d.z);
        _d.fromArray(l.nrm, i * 3).applyQuaternion(this.turn);
        this.nor.setXYZ(v, _d.x, _d.y, _d.z);
      }
    }
    if (any) this.pos.needsUpdate = this.nor.needsUpdate = true;
  }

  /** a capsule of the world, in this plant's space */
  local(c: Capsule, plant: Matrix4, out: Capsule) {
    this.inv.copy(plant).invert();
    out.a.copy(c.a).applyMatrix4(this.inv);
    out.b.copy(c.b).applyMatrix4(this.inv);
    out.v.copy(c.v).transformDirection(this.inv).multiplyScalar(c.v.length());
    out.r = c.r;
    return out;
  }

  /** the furthest any leaf reaches into an animal now (for the checks) */
  deepest(caps: readonly Capsule[]) {
    let deep = 0;
    for (const l of this.leaves) for (const c of caps) for (let i = 1; i < N; i++) {
      closest(l.p[i - 1], l.p[i], c.a, c.b);
      deep = Math.max(deep, c.r - _q.lerpVectors(l.p[i - 1], l.p[i], near.s).distanceTo(_c.lerpVectors(c.a, c.b, near.t)));
    }
    return deep;
  }
}
