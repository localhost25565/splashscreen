// Builds the lifelike reef pieces: round tubes (branches, tentacles), folded sheets (a mushroom coral's disc) and carved
// rock, each vertex saying what skin it has (`aReef`, drawn per pixel by scene/reefSkin.ts) and how far the water moves it
// (`aFlex`).
import { type BufferAttribute, type BufferGeometry, Color, Float32BufferAttribute, Vector3 } from "three";
import { Mesher } from "#models/scape/mesher";
import { REEF } from "#scene/reefSkin";

export { REEF };
export const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const TAU = Math.PI * 2;

const _t = new Vector3(), _n = new Vector3(), _b = new Vector3(), _p = new Vector3(), _d = new Vector3(), _c = new Color();
const _a1 = new Color(), _b1 = new Color();
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** `out` = a blend of two colors, made lighter or darker by `k` */
export const blend = (a: number, b: number, t: number, k: number, out: Color) => out.copy(_a1.setHex(a)).lerp(_b1.setHex(b), clamp01(t)).multiplyScalar(k);

export interface Tube {
  /** the line it runs along, from its root (left open: bury it) to its tip (closed) */
  line: Vector3[];
  /** how far along it each of those points is, 0..1 (default: evenly spaced) */
  us?: number[];
  sides: number;
  rad: (u: number, a: number) => number;
  paint: (u: number, a: number, out: Color) => void;
  kind: number;
  /** the third number of its skin (see REEF) */
  mark?: (u: number) => number;
  /** how far the water moves it at u */
  flex?: (u: number) => number;
  phase?: number;
}

export class ReefMesher extends Mesher {
  private readonly reef: number[] = [];
  private readonly flex: number[] = [];
  private readonly here = [0, 0, 0, 0];
  private readonly give = [0, 0];
  private readonly set = new Map<number, Vector3>();
  private seams = false;

  override vert(p: Vector3, c: Color) {
    this.reef.push(...this.here);
    this.flex.push(...this.give);
    return super.vert(p, c);
  }
  /** the skin of the vertices made after this, and where on it they are */
  skin(kind: number, x = 0, y = 0, z = 0) {
    this.here[0] = x;
    this.here[1] = y;
    this.here[2] = z;
    this.here[3] = kind;
  }
  /** how far the water moves the vertices made after this, and when */
  loose(amount: number, phase = 0) {
    this.give[0] = amount;
    this.give[1] = phase;
  }

  /** the way vertex `i` faces, set by hand: a little bump that should melt into what it stands on */
  face(i: number, n: Vector3) {
    this.set.set(i, n.clone().normalize());
  }

  /** a grid of rows × cols quads that closes on itself round the columns: `point(i, j)` places (and marks) a vertex */
  sheet(rows: number, cols: number, point: (i: number, a: number, p: Vector3, c: Color) => void) {
    let base = -1;
    this.seams = true;
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        point(i, j / cols, _p, _c);
        const q = this.vert(_p, _c);
        if (base < 0) base = q;
      }
      if (i < rows) for (let j = 0; j < cols; j++) {
        const a = base + i * (cols + 1) + j, b = a + cols + 1;
        this.tri(a, a + 1, b);
        this.tri(a + 1, b + 1, b);
      }
    }
  }

  round(o: Tube) {
    const n = o.line.length;
    let row = -1;
    this.sheet(n - 1, o.sides, (i, a, p, c) => {
      const u = o.us ? o.us[i] : i / (n - 1);
      if (i !== row) {
        row = i;
        _t.subVectors(o.line[Math.min(n - 1, i + 1)], o.line[Math.max(0, i - 1)]).normalize();
        if (i === 0) _n.crossVectors(_t, Math.abs(_t.y) > 0.9 ? _d.set(1, 0, 0) : _d.set(0, 1, 0)).normalize();
        else _n.addScaledVector(_t, -_n.dot(_t)).normalize(); // carried along, so the tube never twists
        _b.crossVectors(_t, _n);
      }
      const w = a * TAU, r = o.rad(u, a);
      p.copy(o.line[i]).addScaledVector(_n, Math.cos(w) * r).addScaledVector(_b, Math.sin(w) * r);
      o.paint(u, a, c);
      this.skin(o.kind, u, a, o.mark?.(u) ?? 0);
      this.loose(o.flex?.(u) ?? 0, o.phase ?? 0);
    });
    this.loose(0);
  }

  /** a carved solid (carve() below), painted by `paint(p, n)`; x of its skin is how open each spot is */
  solid(s: Solid, kind: number, paint: (p: Vector3, n: Vector3, open: number, out: Color) => void) {
    let base = -1;
    for (let i = 0; i < s.at.length; i++) {
      paint(s.at[i], s.out[i], s.open[i], _c);
      this.skin(kind, s.open[i]);
      const q = this.vert(s.at[i], _c);
      if (base < 0) base = q;
    }
    for (let i = 0; i < s.tris.length; i += 3) this.tri(base + s.tris[i], base + s.tris[i + 1], base + s.tris[i + 2]);
  }

  override build(): BufferGeometry {
    const g = super.build();
    g.deleteAttribute("aRoot");
    g.setAttribute("aReef", new Float32BufferAttribute(this.reef, 4));
    g.setAttribute("aFlex", new Float32BufferAttribute(this.flex, 2));
    if (this.seams) weldNormals(g);
    const n = g.getAttribute("normal");
    for (const [i, a] of this.set) n.setXYZ(i, a.x, a.y, a.z);
    return g;
  }
}

/** vertices that lie on the same spot (where a sheet closes on itself, a tip) share one normal, so no seam shows */
function weldNormals(g: BufferGeometry) {
  const p = g.getAttribute("position"), n = g.getAttribute("normal") as BufferAttribute, at = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`, l = at.get(k);
    if (l) l.push(i);
    else at.set(k, [i]);
  }
  for (const l of at.values()) {
    if (l.length < 2) continue;
    _n.set(0, 0, 0);
    for (const i of l) _n.add(_p.fromBufferAttribute(n, i));
    if (_n.lengthSq() < 1e-8) continue;
    _n.normalize();
    for (const i of l) n.setXYZ(i, _n.x, _n.y, _n.z);
  }
}

export interface Solid {
  at: Vector3[];
  out: Vector3[];
  /** how open each spot is: 1 on an outer face .. 0 deep in a hole */
  open: number[];
  tris: number[];
}

/**
 * The surface of a solid given by a function (how far a point is from its skin: negative inside), as an even net of
 * `cell`-sized quads. `whole` is the same shape without its fine lumps: it says how open each spot is.
 */
export function carve(f: (x: number, y: number, z: number) => number, whole: (x: number, y: number, z: number) => number, lo: Vector3, hi: Vector3, cell: number): Solid {
  const nx = Math.ceil((hi.x - lo.x) / cell) + 1, ny = Math.ceil((hi.y - lo.y) / cell) + 1, nz = Math.ceil((hi.z - lo.z) / cell) + 1;
  const v = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), dy = nx, dz = nx * ny;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; ) {
    const d = f(lo.x + i * cell, lo.y + j * cell, lo.z + k * cell), far = Math.max(1, Math.floor((Math.abs(d) * 0.45) / cell)); // (far from the skin nothing happens for a while)
    for (let e = Math.min(nx, i + far); i < e; i++) v[i + j * dy + k * dz] = d;
  }
  const s: Solid = { at: [], out: [], open: [], tris: [] };
  const corner = [0, 1, dy, dy + 1, dz, dz + 1, dz + dy, dz + dy + 1];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = i + j * dy + k * dz;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of edges) {
      const va = v[q + corner[a]], vb = v[q + corner[b]];
      if (va < 0 === vb < 0) continue;
      const t = va / (va - vb);
      x += (a & 1) + ((b & 1) - (a & 1)) * t;
      y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      m++;
    }
    if (!m) continue;
    id[q] = s.at.length;
    s.at.push(new Vector3(lo.x + (i + x / m) * cell, lo.y + (j + y / m) * cell, lo.z + (k + z / m) * cell));
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) s.tris.push(a, c, b, a, d, c);
    else s.tris.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = i + j * dy + k * dz, inside = v[q] < 0;
    if (inside !== v[q + 1] < 0) quad(id[q - dy - dz], id[q - dz], id[q], id[q - dy], !inside);
    if (inside !== v[q + dy] < 0) quad(id[q - 1 - dz], id[q - 1], id[q], id[q - dz], !inside);
    if (inside !== v[q + dz] < 0) quad(id[q - 1 - dy], id[q - dy], id[q], id[q - 1], !inside);
  }
  crumbs(s);
  const e = cell * 0.7;
  for (const p of s.at) {
    const d0 = whole(p.x, p.y, p.z), n = new Vector3(whole(p.x + e, p.y, p.z) - d0, whole(p.x, p.y + e, p.z) - d0, whole(p.x, p.y, p.z + e) - d0).normalize();
    s.out.push(n);
    let open = 0;
    for (const d of [0.06, 0.18]) open += clamp01(whole(p.x + n.x * d, p.y + n.y * d, p.z + n.z * d) / d) / 2;
    s.open.push(open);
  }
  return s;
}

/** leaves only the biggest piece: no crumbs float beside it */
function crumbs(s: Solid) {
  const up = s.at.map((_, i) => i), top = (i: number) => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  for (let i = 0; i < s.tris.length; i += 3) for (const j of [1, 2]) up[top(s.tris[i + j])] = top(s.tris[i]);
  const size = new Map<number, number>();
  for (let i = 0; i < up.length; i++) size.set(top(i), (size.get(top(i)) ?? 0) + 1);
  if (size.size < 2) return;
  const main = [...size].sort((a, b) => b[1] - a[1])[0][0], at: number[] = s.at.map((_, i) => (top(i) === main ? 0 : -1));
  let n = 0;
  for (let i = 0; i < at.length; i++) if (!at[i]) at[i] = n++;
  s.at = s.at.filter((_, i) => at[i] >= 0);
  s.tris = s.tris.map((i) => at[i]);
  s.tris = s.tris.filter((_, i) => s.tris[i - (i % 3)] >= 0);
}

/** how far (x, y, z) is from an ellipsoid's skin (close enough to carve with) */
export function ball(x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = Math.sqrt(a * a + b * b + c * c);
  const p = a / rx, q = b / ry, s = c / rz, l = Math.sqrt(p * p + q * q + s * s);
  return l < 1e-6 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / l;
}
/** two solids melted into one, and one cut out of another */
export const join = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const cut = (a: number, b: number, k: number) => -join(-a, b, k);
