// Shared building blocks for the fish models: body lofting, spline fins, eyes, pectorals.
// Each species file (betta.ts, guppy.ts, ...) describes its own shape and colors with these.
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, MathUtils, SphereGeometry, SplineCurve, Vector2 } from "three";
import type { Vector3 } from "three";
import type { SpeciesId } from "#config";
import { lerpHex, paint } from "#models/geo";

/** [y, z] point in the fish's side plane. Nose points toward +Z. */
export type P2 = [number, number];

export interface Profile {
  /** body length, nose to tail base */
  len: number;
  /** keyframes from tail (t=0) to nose (t=1) */
  t: number[];
  /** half-height at each key */
  h: number[];
  /** half-width at each key */
  w: number[];
  /** vertical center offset per key (belly shape) */
  y?: number[];
}

export interface Palette {
  /** body colors (meaning is up to the species' bodyColor) */
  body: [number, number];
  /** fin colors: [base, edge] */
  fin: [number, number];
}

/** Where a body vertex sits: t 0 (tail) .. 1 (nose), vy -1 (belly) .. 1 (back), plus its position. */
export interface BodySpot {
  t: number;
  vy: number;
  x: number;
  y: number;
  z: number;
}

/**
 * Per-vertex fin color: (y, z) position in the side plane, u 0 (root) .. 1 (edge),
 * ang = direction from the root (radians), used for fin-ray stripes.
 */
export type FinShade = ((y: number, z: number, u: number, ang: number, out: Color) => number | void) & {
  /** radial subdivisions a fin needs for this paint (patches need more) */
  rings?: number;
};

/** Body-space helpers handed to a species' `fins()` builder. */
export interface FinKit {
  palette: Palette;
  /** top / bottom of the body outline at t */
  top(t: number): number;
  bot(t: number): number;
  /** z position at t */
  z(t: number): number;
  /** tail root z (inside the peduncle) */
  tz: number;
  /** a tail fan rooted at [0, tz]; records how far back the tail reaches */
  tail(outline: P2[], c0?: number, c1?: number, shade?: FinShade, segs?: number): BufferGeometry;
  /** small sideways offset so overlapping membranes never z-fight */
  DX: number;
}

/** Everything that defines one fish species' look. One file per species. */
export interface FishDesign {
  id: SpeciesId;
  /** cache key when a species has several looks (defaults to id) */
  key?: string;
  palette: Palette;
  profile: Profile;
  /**
   * body mesh resolution [rings, radial, even] (more for painted patterns). Rings bunch up toward the nose and tail so
   * the ends stay round; `even` 0..1 spreads them more evenly instead, for bands and marks painted on the mid body
   * (default 0).
   */
  bodyRes?: [number, number] | [number, number, number];
  /**
   * eye radius and ring color; `t` where along the body it sits (default 0.85), `y` how high, in body half-heights
   * (default 0.28); `color` the eye itself (default glossy black; pink-red on albinos)
   */
  eye: { r: number; ring?: number; t?: number; y?: number; color?: number };
  /** swim wave shape (default: k 3.6, front 0.2, amp 1, start 0.35 of the way back from the nose) */
  wave?: { k?: number; front?: number; amp?: number; start?: number };
  /**
   * pectoral fins: size and colors; `t` where along the body they sit (default 0.68), `low` how far down the flank,
   * 0 (midline) .. 1 (belly) (default 0.4: fish whose pectorals sit low behind the gills, like arowanas, go further down);
   * `tilt` radians the tips lift as they sweep back (default 0.35; negative sweeps them down along the belly)
   */
  pectoral: { scale: number; c0?: number; c1?: number; shade?: FinShade; t?: number; low?: number; tilt?: number };
  bodyColor(spot: BodySpot, out: Color): void;
  /**
   * Reshape the body surface in place (a jutting jaw, a hump): move `p`, a vertex of the body loft. t 0 (tail) .. 1
   * (nose); ring is where it sits around its ring, -1 (belly) .. 1 (back), following the rounded nose. Colors come
   * from the unsculpted shape.
   */
  sculpt?(p: Vector3, t: number, ring: number): void;
  /** fluorescent glow 0..1: the fish gives off its own light, faintly always and much more under the Tank Light (glow tetras) */
  glow?: number;
  /** shimmer 0..1: sparkling, mirror-like flashes that ripple along the body, brighter under the Tank Light (silver dollar, neon tetra) */
  shine?: number;
  /** tail, dorsal, anal, ventral fins (pectorals are added automatically) */
  fins(k: FinKit): BufferGeometry[];
}

/** Catmull-Rom interpolation through the profile keys: smooth silhouette, no flat spots or kinks */
export function sample(arr: number[], ts: number[], t: number) {
  t = MathUtils.clamp(t, 0, 1);
  const n = ts.length;
  let i = 1;
  while (i < n - 1 && t > ts[i]) i++;
  const k = (t - ts[i - 1]) / (ts[i] - ts[i - 1]);
  const p0 = arr[Math.max(0, i - 2)], p1 = arr[i - 1], p2 = arr[i], p3 = arr[Math.min(n - 1, i + 1)];
  const k2 = k * k, k3 = k2 * k;
  return 0.5 * (2 * p1 + (-p0 + p2) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k2 + (-p0 + 3 * p1 - 3 * p2 + p3) * k3);
}

/** Lofted body along z with rounded ends. Indexed (smooth normals). `even` 0..1: see FishDesign.bodyRes. */
export function bodyGeometry(p: Profile, rings = 22, radial = 16, even = 0) {
  const pos: number[] = [];
  const idx: number[] = [];
  const half = p.len / 2;
  const yAt = (t: number) => (p.y ? sample(p.y, p.t, t) : 0);
  // cosine ring spacing → more rings near the nose & tail so the ends stay round; `even` blends toward equal steps
  const ts: number[] = [];
  for (let r = 0; r < rings; r++) {
    const u = (r + 0.5) / rings;
    ts.push(MathUtils.lerp(0.5 - 0.5 * Math.cos(u * Math.PI), u, even));
  }
  pos.push(0, yAt(0), -half - 0.012);
  for (const t of ts) {
    // round the very ends: radius eases to 0 like an ellipsoid cap
    const cap = Math.min(1, Math.sqrt(Math.min(t, 1 - t) / 0.03));
    const h = sample(p.h, p.t, t) * (t > 0.5 ? cap : 1);
    const w = sample(p.w, p.t, t) * (t > 0.5 ? cap : 1);
    const z = -half + t * p.len;
    for (let a = 0; a < radial; a++) {
      const ang = (a / radial) * Math.PI * 2 + Math.PI / 2;
      pos.push(Math.cos(ang) * w, Math.sin(ang) * h + yAt(t), z);
    }
  }
  pos.push(0, yAt(1), half + 0.004);
  const nose = pos.length / 3 - 1;
  for (let a = 0; a < radial; a++) idx.push(0, 1 + ((a + 1) % radial), 1 + a);
  for (let r = 0; r < rings - 1; r++) {
    const b0 = 1 + r * radial, b1 = 1 + (r + 1) * radial;
    for (let a = 0; a < radial; a++) {
      const a2 = (a + 1) % radial;
      idx.push(b0 + a, b0 + a2, b1 + a, b0 + a2, b1 + a2, b1 + a);
    }
  }
  const last = 1 + (rings - 1) * radial;
  for (let a = 0; a < radial; a++) idx.push(last + a, last + ((a + 1) % radial), nose);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.userData.loft = { rings, radial };
  return g;
}

/**
 * Re-split each quad of a painted bodyGeometry along the diagonal whose two corners match in color best, so a painted
 * edge (a band, a mark) follows the diagonals instead of cutting across them. Vertex colors blend across triangles:
 * a split that crosses an edge turns a smooth slanted edge into a saw-tooth, whichever way it slants. Free: same
 * vertices, same triangle count. Needs the geometry's "color" attribute and runs before toNonIndexed().
 */
export function alignDiagonals(g: BufferGeometry) {
  const { rings, radial } = g.userData.loft as { rings: number; radial: number };
  const col = g.getAttribute("color") as BufferAttribute;
  const idx = g.getIndex()!;
  const d2 = (i: number, j: number) => {
    const r = col.getX(i) - col.getX(j), gg = col.getY(i) - col.getY(j), b = col.getZ(i) - col.getZ(j);
    return r * r + gg * gg + b * b;
  };
  let k = radial * 3; // past the tail fan
  for (let r = 0; r < rings - 1; r++) {
    const b0 = 1 + r * radial, b1 = 1 + (r + 1) * radial;
    for (let a = 0; a < radial; a++, k += 6) {
      const a2 = (a + 1) % radial;
      const A = b0 + a, B = b0 + a2, C = b1 + a, D = b1 + a2;
      // default split B–C: (A,B,C) (B,D,C); the other: A–D: (A,B,D) (A,D,C) — same winding
      if (d2(A, D) + 1e-6 < d2(B, C)) {
        idx.setX(k, A); idx.setX(k + 1, B); idx.setX(k + 2, D);
        idx.setX(k + 3, A); idx.setX(k + 4, D); idx.setX(k + 5, C);
      }
    }
  }
  idx.needsUpdate = true;
  return g;
}

/** Color a bodyGeometry per vertex (x, y, z → out), split its quads along the painted edges, shade it smooth. */
export function paintLoft(g: BufferGeometry, fn: (x: number, y: number, z: number, out: Color) => void) {
  const pos = g.getAttribute("position") as BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    fn(pos.getX(i), pos.getY(i), pos.getZ(i), c);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new BufferAttribute(col, 3));
  alignDiagonals(g);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/**
 * A thin membrane fin in the YZ plane. `outline` control points are smoothed with a
 * Catmull-Rom spline into a soft rounded edge and fanned from `root`. The root and the
 * outline's first/last points sit inside the body, so no straight base edge shows.
 * Both windings are emitted (two front faces) with one soft normal so fins light evenly.
 */
export function fin(root: P2, outline: P2[], c0: number, c1: number, segs = 40, gamma = 0.85, shade?: FinShade, rings = shade ? (shade.rings ?? 6) : 1) {
  const curve = new SplineCurve(outline.map(([y, z]) => new Vector2(z, y)));
  const pts = curve.getSpacedPoints(segs);
  let maxD = 0;
  for (const q of pts) maxD = Math.max(maxD, Math.hypot(q.x - root[1], q.y - root[0]));
  const pos: number[] = [];
  const col: number[] = [];
  const alpha: number[] = [];
  const c = new Color();
  const push = (y: number, z: number, u: number, ang: number) => {
    pos.push(0, y, z);
    // a shade may return an opacity (clear fin edges); default fully opaque
    let a: number | void = 1;
    if (shade) a = shade(y, z, u, ang, c);
    else lerpHex(c0, c1, Math.pow(u, gamma), c);
    col.push(c.r, c.g, c.b);
    // soften the rim so fin edges and tips fade out instead of ending in a hard line
    const rim = 1 - 0.6 * MathUtils.smoothstep(u, 0.8, 1);
    alpha.push((typeof a === "number" ? a : 1) * rim);
  };
  const angOf = (q: Vector2) => Math.atan2(q.y - root[0], root[1] - q.x);
  // a point a fraction f of the way from the root out to edge point q
  const at = (q: Vector2, f: number, ang: number) => {
    const y = root[0] + (q.y - root[0]) * f, z = root[1] + (q.x - root[1]) * f;
    push(y, z, (Math.hypot(q.x - root[1], q.y - root[0]) * f) / maxD, ang);
  };
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const aa = angOf(a), ab = angOf(b);
    // innermost triangle, then rings of quads out to the edge (rings > 1 lets patterns paint patches)
    push(root[0], root[1], 0, (aa + ab) / 2);
    at(a, 1 / rings, aa);
    at(b, 1 / rings, ab);
    for (let r = 1; r < rings; r++) {
      const f0 = r / rings, f1 = (r + 1) / rings;
      at(a, f0, aa); at(a, f1, aa); at(b, f1, ab);
      at(a, f0, aa); at(b, f1, ab); at(b, f0, ab);
    }
  }
  return membrane(pos, col, alpha);
}

function membrane(pos: number[], col: number[], alpha: number[]) {
  const n0 = pos.length;
  for (let i = 0; i < n0; i += 9) {
    pos.push(pos[i], pos[i + 1], pos[i + 2], pos[i + 6], pos[i + 7], pos[i + 8], pos[i + 3], pos[i + 4], pos[i + 5]);
    col.push(col[i], col[i + 1], col[i + 2], col[i + 6], col[i + 7], col[i + 8], col[i + 3], col[i + 4], col[i + 5]);
    const k = i / 3;
    alpha.push(alpha[k], alpha[k + 2], alpha[k + 1]);
  }
  const nrm = new Float32Array(pos.length);
  for (let i = 0; i < nrm.length; i += 3) {
    nrm[i + 1] = 0.8;
    nrm[i + 2] = 0.6;
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setAttribute("normal", new BufferAttribute(nrm, 3));
  g.setAttribute("aAlpha", new Float32BufferAttribute(alpha, 1));
  // marks thin fin sheets so the shader can fade them out when seen edge-on
  g.setAttribute("aMem", new BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1));
  return g;
}

/** rotate a fin about its root and move it (rotations in radians) */
export function place(g: BufferGeometry, root: P2, x: number, rotY = 0, rotZ = 0, rotX = 0) {
  g.translate(0, -root[0], -root[1]);
  if (rotX) g.rotateX(rotX);
  if (rotZ) g.rotateZ(rotZ);
  if (rotY) g.rotateY(rotY);
  g.translate(x, root[0], root[1]);
  return g;
}

/**
 * The paired pelvic (ventral) fins: one each side of the belly's midline, rooted inside the body (`x` from the
 * midline, small enough that the root stays inside even low on the belly) and splayed a little outward (`splay`).
 * Never a single fin set off to one side: from below or in front it would float outside the narrow belly.
 */
export function pelvicPair(root: P2, outline: P2[], c0: number, c1: number, segs = 16, gamma = 0.85, shade?: FinShade, splay = 0.3, x = 0.008) {
  return [1, -1].map((s) => place(fin(root, outline, c0, c1, segs, gamma, shade), root, s * x, 0, s * splay));
}

/** glossy eye (black unless `color` says otherwise) with a white highlight */
export function eye(x: number, y: number, z: number, r: number, color = 0x0a0a10) {
  const e = paint(new SphereGeometry(r, 14, 10), (_x, _y, _z, o) => o.setHex(color), true);
  e.scale(0.6, 1, 1);
  e.translate(x, y, z);
  const hl = paint(new SphereGeometry(r * 0.3, 8, 6), (_x, _y, _z, o) => o.setHex(0xffffff), true);
  hl.translate(x + Math.sign(x) * r * 0.48, y + r * 0.36, z + r * 0.3);
  return [e, hl];
}

/** pectoral paddle; returns geometry with aPec ramp (0 at root → 1 at tip) for the flutter shader */
export function pectoral(scale: number, c0: number, c1: number, shade?: FinShade) {
  const s = scale;
  const g = fin([0, 0], [[0.02 * s, 0.03 * s], [0.05 * s, -0.04 * s], [0.035 * s, -0.14 * s], [-0.01 * s, -0.19 * s], [-0.05 * s, -0.12 * s], [-0.035 * s, 0.0], [-0.01 * s, 0.03 * s]], c0, c1, 24, 0.85, shade);
  const p = g.getAttribute("position") as BufferAttribute;
  const ramp = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) ramp[i] = Math.min(1, Math.hypot(p.getY(i), p.getZ(i)) / (0.19 * s));
  g.setAttribute("aPec", new BufferAttribute(ramp, 1));
  return g;
}

/** shared scratch color for bodyColor functions */
export const tmpColor = new Color();
export { lerpHex };

/**
 * Crowntail fringe: resample an outline into `spikes` points with valleys between them
 * pulled `depth` of the way back toward the root. The first/last `keep` points (inside the
 * body) are left alone. The spline in fin() rounds the tips so they stay soft, not needle-sharp.
 */
export function fringe(root: P2, outline: P2[], spikes: number, depth: number, keep = 1): P2[] {
  const head = outline.slice(0, keep), tail = outline.slice(outline.length - keep);
  const mid = outline.slice(keep - 1, outline.length - keep + 1);
  const curve = new SplineCurve(mid.map(([y, z]) => new Vector2(z, y)));
  const pts = curve.getSpacedPoints(spikes * 2);
  const out: P2[] = [...head];
  for (let i = 1; i < pts.length - 1; i++) {
    const q = pts[i];
    // valleys on odd points; fade the fringe in from both ends
    const edge = Math.min(1, Math.min(i, pts.length - 1 - i) / 3);
    const k = i % 2 ? 1 - depth * edge : 1;
    out.push([root[0] + (q.y - root[0]) * k, root[1] + (q.x - root[1]) * k]);
  }
  out.push(...tail);
  return out;
}
