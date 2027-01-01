// Where a shrimp can cling to a plant, a stone or a piece of wood: points spread over the model's real surface, worked out
// once from its triangles. A point on a plant moves with its leaf: the sway is the one the shader draws (scene/materials.ts).
import { Vector3, type BufferAttribute, type BufferGeometry, type Matrix4 } from "three";

/** points per square unit (10 × 10 cm) of surface, and the fewest and most a model has */
const DENSE = 70, LEAST = 40, MOST = 900;

export interface PickSpots {
  n: number;
  /** x, y, z of each point, and the way out of the surface there */
  at: Float32Array;
  out: Float32Array;
  /** the height a plant's leaf sways about there */
  root: Float32Array | null;
}

const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _n = new Vector3(), _p = new Vector3();
const made = new WeakMap<BufferGeometry, PickSpots>();

/** the points on `g`, in its own space. The same model always gives the same ones, also when it was draped over a slope. */
export function spotsOn(g: BufferGeometry): PickSpots {
  let s = made.get(g);
  if (s) return s;
  const pos = g.getAttribute("position") as BufferAttribute, nor = g.getAttribute("normal") as BufferAttribute | undefined;
  const root = g.getAttribute("aRoot") as BufferAttribute | undefined, ix = g.index;
  const faces = Math.floor((ix ? ix.count : pos.count) / 3), corner = (i: number) => (ix ? ix.getX(i) : i);
  const sum = new Float32Array(faces);
  let area = 0;
  for (let f = 0; f < faces; f++) {
    _a.fromBufferAttribute(pos, corner(f * 3));
    _b.fromBufferAttribute(pos, corner(f * 3 + 1)).sub(_a);
    _c.fromBufferAttribute(pos, corner(f * 3 + 2)).sub(_a);
    sum[f] = area += _b.cross(_c).length() / 2;
  }
  const n = area > 0 ? Math.round(Math.min(MOST, Math.max(LEAST, area * DENSE))) : 0;
  s = { n, at: new Float32Array(n * 3), out: new Float32Array(n * 3), root: root ? new Float32Array(n) : null };
  for (let i = 0; i < n; i++) {
    // (evenly over the surface; where in its triangle each one lies is as good as random, and always the same)
    const want = ((i + 0.5) / n) * area, r = Math.sin(i * 12.9898) * 43758.5453, q = Math.sin(i * 78.233) * 24634.6345;
    let lo = 0, hi = faces - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sum[mid] < want) lo = mid + 1;
      else hi = mid;
    }
    let u = r - Math.floor(r), v = q - Math.floor(q);
    if (u + v > 1) (u = 1 - u), (v = 1 - v);
    const c = [corner(lo * 3), corner(lo * 3 + 1), corner(lo * 3 + 2)], k = [1 - u - v, u, v];
    _p.set(0, 0, 0);
    _n.set(0, 0, 0);
    for (let j = 0; j < 3; j++) {
      _p.addScaledVector(_a.fromBufferAttribute(pos, c[j]), k[j]);
      if (nor) _n.addScaledVector(_a.fromBufferAttribute(nor, c[j]), k[j]);
      if (s.root) s.root[i] += root!.getX(c[j]) * k[j];
    }
    if (_n.lengthSq() < 1e-6) _n.set(0, 1, 0);
    _p.toArray(s.at, i * 3);
    _n.normalize().toArray(s.out, i * 3);
  }
  made.set(g, s);
  return s;
}

/** Point `i` in the tank's space at `time`. A leaf is thin: of its two sides, the upper one is meant. */
export function spotAt(s: PickSpots, i: number, m: Matrix4, time: number, at: Vector3, out: Vector3) {
  at.fromArray(s.at, i * 3);
  out.fromArray(s.out, i * 3);
  if (s.root) {
    const h = Math.max(0, at.y - s.root[i]), k = h * h * 0.06, e = m.elements, ph = e[12] * 1.7 + e[14] * 2.3;
    at.x += Math.sin(time * 1.3 + ph + h * 0.9) * k;
    at.z += Math.cos(time * 1.1 + ph * 1.3 + h * 0.7) * k * 0.6;
  }
  at.applyMatrix4(m);
  out.transformDirection(m);
  if (s.root && out.y < 0) out.negate();
}
