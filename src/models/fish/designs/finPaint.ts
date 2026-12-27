// Ways to paint a lifelike fish's fins (anatomy.ts draws the rays and the clear skin between them).
import { Color, MathUtils } from "three";
import type { EdgePoint, FinPaint } from "#models/fish/anatomy";
import { sample } from "#models/fish/kit";
import { hash3 } from "#models/critters/kit";

const sm = MathUtils.smoothstep;
const _c = new Color();

/** soft round spots scattered over a flank, `per` of them to a body length, `r` their radius (share of the spacing), `keep` how many of them (0..1) */
export function spots(z: number, y: number, per: number, r: number, keep = 1, seed = 1) {
  const u = z * per, w = y * per + 0.37, i = Math.floor(u), j = Math.floor(w);
  let best = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    if (hash3(i + a, j + b, seed + 5) > keep) continue;
    const d = Math.hypot(i + a + 0.2 + 0.6 * hash3(i + a, j + b, seed) - u, j + b + 0.2 + 0.6 * hash3(i + a, j + b, seed + 2) - w), size = r * (0.7 + 0.5 * hash3(i + a, j + b, seed + 8));
    best = Math.max(best, 1 - sm(d, size * 0.45, size));
  }
  return best;
}

/**
 * A mark with a smooth curved outline, for bands and patches traced from a photo: how far a spot (t, y) is from the curve
 * through `points`. For a closed one (a patch) that is below 0 inside it; an open one (`line`) is never below 0.
 */
export function mark(points: [number, number][], line = false): (t: number, y: number) => number {
  const n = points.length, seg: number[] = [], K = 6;
  const p = (i: number) => (line ? points[Math.min(n - 1, Math.max(0, i))] : points[(i + n) % n]);
  let t0 = 9, t1 = -9, y0 = 9, y1 = -9;
  for (let i = 0; i < (line ? n - 1 : n); i++) {
    const a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
    for (let k = 0; k < K; k++) {
      // (a curve through the points: Catmull-Rom)
      const u = k / K, at = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u);
      seg.push(at(0), at(1));
    }
  }
  if (line) seg.push(...points[n - 1]);
  else seg.push(seg[0], seg[1]);
  for (let i = 0; i < seg.length; i += 2) { t0 = Math.min(t0, seg[i]); t1 = Math.max(t1, seg[i]); y0 = Math.min(y0, seg[i + 1]); y1 = Math.max(y1, seg[i + 1]); }
  return (t, y) => {
    // well clear of it: how far is all the same
    const far = Math.hypot(Math.max(t0 - t, 0, t - t1), Math.max(y0 - y, 0, y - y1));
    if (far > 0.06) return far;
    let best = 9, inside = false;
    for (let i = 0; i < seg.length - 2; i += 2) {
      const ax = seg[i], ay = seg[i + 1], bx = seg[i + 2], by = seg[i + 3], dx = bx - ax, dy = by - ay;
      const k = MathUtils.clamp(((t - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      best = Math.min(best, Math.hypot(t - ax - dx * k, y - ay - dy * k));
      if (ay > y !== by > y && t < ax + ((y - ay) / dy) * dx) inside = !inside;
    }
    return inside && !line ? -best : best;
  };
}

/** the edge of a spiny fin: the skin dips between the tips of its first `n` spines, which take up the first `share` of it */
export function spiky(edge: EdgePoint[], n: number, share: number, dip: number): EdgePoint[] {
  const ks = edge.map((e) => e[0]), out: EdgePoint[] = [];
  const at = (s: number, d: number): EdgePoint => {
    const y = sample(edge.map((e) => e[1]), ks, s);
    return [s, y - Math.sign(y) * d, sample(edge.map((e) => e[2]), ks, s)];
  };
  for (let i = 0; i < n; i++) out.push(at((i / n) * share, 0), at(((i + 0.45) / n) * share, dip));
  return [...out, at(share, 0), ...edge.filter((e) => e[0] > share + 0.01)];
}

/** one color at the root running out to another at the edge; `solid` how solid the skin is there (1 = the design's own `web`) */
export const wash = (root: number, edge: number, solid = 1): FinPaint => (_s, u, _y, _z, o) => {
  o.setHex(root).lerp(_c.setHex(edge), u);
  return solid;
};

/** the same with a band of another color along the edge, starting `from` of the way out */
export const banded = (root: number, mid: number, band: number, from: number, soft = 0.2): FinPaint => (_s, u, _y, _z, o) => {
  o.setHex(root).lerp(_c.setHex(mid), sm(u, 0, from));
  const b = sm(u, from, from + soft);
  o.lerp(_c.setHex(band), b);
  return 1 + b * 0.8;
};
