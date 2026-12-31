// Builds the scenery models (plants, wood, rock) as indexed, smooth-shaded, vertex-colored geometry: leaves as curved
// blades with a raised midrib, stems and branches as round tubes. Lighter than the item models' triangle soup, since a
// scape draws hundreds of copies of each.
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, MathUtils, Vector3 } from "three";

const UP = new Vector3(0, 1, 0);
const _t = new Vector3(), _s = new Vector3(), _n = new Vector3(), _p = new Vector3(), _q = new Vector3();
const _c = new Color(), _lo = new Color(), _hi = new Color(), _tint = new Color();

export interface LeafSpec {
  at: Vector3;
  /** which way it leaves its stem (need not be unit length) */
  dir: Vector3;
  len: number;
  /** its widest width */
  width: number;
  /** how far gravity (or light) bends it: + down, - up, as a share of its length */
  droop?: number;
  /** how much the two halves fold up along the midrib */
  fold?: number;
  /** a turn along its length, radians */
  twist?: number;
  /** ripples along the edge */
  wave?: number;
  segs?: number;
  /** where along the leaf it is widest: 0.5 the middle, smaller near the stem */
  belly?: number;
  /** how blunt the tip is: 1 pointed, 0.5 round */
  tip?: number;
  lo: number;
  hi: number;
  /** the midrib's color (default: a paler shade of the leaf) */
  rib?: number;
  /** columns on each side of the midrib (default 1): with 3 or more, side veins run along the blade between soft ridges */
  across?: number;
  /** browning at an old leaf's tip and edges, 0..1 */
  old?: number;
}

/** A leaf (or a stem with its leaves) that bends as one when something pushes it: systems/leafBend.ts */
export interface Strand {
  /** its vertices: from .. to - 1 */
  from: number;
  to: number;
  /** its middle, from the foot to the tip */
  line: Vector3[];
  /** how firmly it springs back: 1 a limp ribbon, 8 a stiff strap */
  stiff: number;
}
/** what a plant's model says of its leaves (`userData.strands`); `soft`: the height its sway is worked out with (Mesher.sway) */
export interface Strands {
  list: Strand[];
  soft: number;
}

export class Mesher {
  private readonly strands: Strand[] = [];
  /** how tall a plant sways in full (see `sway`); 0: it doesn't */
  soft = 1.5;
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly root: number[] = [];
  private readonly idx: number[] = [];
  /** for each vertex of a leaf(): which it is, how far along the leaf, where across it, and half the leaf's width there */
  private readonly leaves: number[] = [];
  /** the height each vertex sways about (see plantMat), from its own height; default: soft, and never more than a little */
  sway: (y: number) => number = (y) => (this.soft ? y - this.soft * (1 - Math.exp(-Math.max(0, y) / this.soft)) : y);

  get triangles() {
    return this.idx.length / 3;
  }

  /** vertices made so far */
  get count() {
    return this.pos.length / 3;
  }
  /** everything made since `from` is one leaf that bends along `line` */
  strand(from: number, line: Vector3[], stiff: number) {
    this.strands.push({ from, to: this.count, line: line.map((p) => p.clone()), stiff });
  }

  vert(p: Vector3, c: Color) {
    this.pos.push(p.x, p.y, p.z);
    this.col.push(c.r, c.g, c.b);
    this.root.push(this.sway(p.y));
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) {
    this.idx.push(a, b, c);
  }

  /** a leaf: a curved blade, folded along its midrib */
  leaf(o: LeafSpec) {
    const segs = o.segs ?? 5, droop = o.droop ?? 0.2, fold = o.fold ?? 0.25, belly = o.belly ?? 0.45, tip = o.tip ?? 0.9;
    const dir = _q.copy(o.dir).normalize().clone();
    const side0 = new Vector3().crossVectors(dir, UP);
    if (side0.lengthSq() < 0.02) side0.set(Math.cos(o.at.x * 91 + o.at.z * 57), 0, Math.sin(o.at.x * 91 + o.at.z * 57)); // (straight up: any way round will do)
    side0.normalize();
    _lo.setHex(o.lo);
    _hi.setHex(o.hi);
    const pw = Math.log(0.5) / Math.log(belly);
    const base = this.pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      _p.copy(o.at).addScaledVector(dir, u * o.len);
      _p.y -= droop * o.len * u * u;
      _t.copy(dir);
      _t.y -= 2 * droop * u;
      _t.normalize();
      const turn = (o.twist ?? 0) * u;
      _n.crossVectors(side0, _t).normalize();
      _s.copy(side0).multiplyScalar(Math.cos(turn)).addScaledVector(_n, Math.sin(turn));
      _n.crossVectors(_s, _t).normalize();
      const w = (o.width / 2) * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, pw))), tip) + (i === 0 ? o.width * 0.05 : 0);
      const ripple = (o.wave ?? 0) * Math.sin(u * 19 + o.at.y * 7) * Math.sin(Math.PI * u) * w;
      _c.copy(_lo).lerp(_hi, u);
      const wide = o.across ?? 1, cols = wide * 2 + 1;
      for (let j = -wide; j <= wide; j++) {
        const k = j / wide, e = Math.abs(k), vein = wide > 1 && j !== 0 && j % 2 === 0 && e < 1;
        const p = _p.clone().addScaledVector(_s, k * w);
        if (k) p.addScaledVector(_n, fold * w * (wide > 1 ? Math.pow(e, 1.5) : 1) + ripple * k * e + (vein ? -0.035 * w : 0));
        const c = _tint.copy(_c);
        if (j === 0) o.rib !== undefined ? c.lerp(_n4(o.rib), 0.7) : c.multiplyScalar(1.28);
        else if (vein) o.rib !== undefined ? c.lerp(_n4(o.rib), 0.28) : c.multiplyScalar(1.12);
        else c.multiplyScalar(0.94);
        if (o.old) c.lerp(_n4(0x7a5a24), o.old * Math.max(0, Math.min(1, (u - 0.72) * 3 + (e - 0.7) * 1.2)));
        this.leaves.push(this.vert(p, c), u, k, w);
      }
      if (i < segs) {
        for (let j = 0; j + 1 < cols; j++) {
          const a = base + i * cols + j;
          this.tri(a, a + cols, a + 1);
          this.tri(a + 1, a + cols, a + cols + 1);
        }
      }
    }
  }

  /**
   * A round tube through `pts` (evenly spaced along it), closed to a point at its tip. `radius(u, a)` may vary round it
   * (a = angle), for knobs and ridges; `color(u, a, normal, point)` paints it.
   */
  tube(pts: Vector3[], radial: number, radius: (u: number, a: number) => number, color: (u: number, a: number, n: Vector3, p: Vector3, out: Color) => void) {
    const n = pts.length, base = this.pos.length / 3;
    const nrm = new Vector3(), bin = new Vector3(), t = new Vector3(), dir = new Vector3(), p = new Vector3(), c = new Color();
    for (let i = 0; i < n; i++) {
      t.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
      if (i === 0) nrm.crossVectors(t, Math.abs(t.y) > 0.9 ? _s.set(1, 0, 0) : UP).normalize();
      else nrm.addScaledVector(t, -nrm.dot(t)).normalize(); // carried along, so the tube never twists
      bin.crossVectors(t, nrm);
      const u = i / (n - 1);
      for (let j = 0; j < radial; j++) {
        const a = (j / radial) * Math.PI * 2;
        dir.copy(nrm).multiplyScalar(Math.cos(a)).addScaledVector(bin, Math.sin(a));
        p.copy(pts[i]).addScaledVector(dir, radius(u, a));
        color(u, a, dir, p, c);
        this.vert(p, c);
      }
      if (i < n - 1) {
        for (let j = 0; j < radial; j++) {
          const a = base + i * radial + j, b = base + i * radial + ((j + 1) % radial);
          this.tri(a, b, a + radial);
          this.tri(b, b + radial, a + radial);
        }
      }
    }
    // the tip closes on one point just past the last ring
    t.subVectors(pts[n - 1], pts[n - 2]).normalize();
    p.copy(pts[n - 1]).addScaledVector(t, radius(1, 0) * 0.7);
    color(1, 0, t, p, c);
    const end = this.vert(p, c), last = base + (n - 1) * radial;
    for (let j = 0; j < radial; j++) this.tri(last + j, last + ((j + 1) % radial), end);
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.col, 3));
    g.setAttribute("aRoot", new Float32BufferAttribute(this.root, 1));
    g.setIndex(this.pos.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(this.idx), 1) : new BufferAttribute(new Uint16Array(this.idx), 1));
    g.computeVertexNormals();
    if (this.leaves.length) {
      // (where bites are taken out of it: scene/leafVeins.ts. The last number: a leaf, not a stalk)
      const at = new Float32BufferAttribute(new Float32Array(this.count * 4), 4);
      for (let i = 0; i < this.leaves.length; i += 4) at.setXYZW(this.leaves[i], this.leaves[i + 1], this.leaves[i + 2], this.leaves[i + 3], 3);
      g.setAttribute("aLeaf", at);
    }
    if (this.strands.length) g.userData.strands = { list: this.strands, soft: this.soft } satisfies Strands;
    return g;
  }
}
const _rib = new Color();
const _n4 = (hex: number) => _rib.setHex(hex);

/** a smooth path through control points, cut into `segs` even steps */
export function path(points: Vector3[], segs: number): Vector3[] {
  const out: Vector3[] = [];
  const at = (i: number) => points[MathUtils.clamp(i, 0, points.length - 1)];
  for (let s = 0; s <= segs; s++) {
    const f = (s / segs) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(f)), t = f - i;
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const k = (pa: number, pb: number, pc: number, pd: number) => 0.5 * (2 * pb + (pc - pa) * t + (2 * pa - 5 * pb + 4 * pc - pd) * t * t + (3 * pb - pa - 3 * pc + pd) * t * t * t);
    out.push(new Vector3(k(a.x, b.x, c.x, d.x), k(a.y, b.y, c.y, d.y), k(a.z, b.z, c.z, d.z)));
  }
  return out;
}
