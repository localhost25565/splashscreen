// Java Moss Carpet (Taxiphyllum barbieri): a tangle of thin, branching strands, each set with two rows of tiny pointed
// leaves (cut out per pixel: scene/leafVeins.ts). Dark and dense below, with bright young tips reaching up out of it.
// About 16 cm across and 2 cm deep, a little cushion that crawlers walk over (its `parts` in config/catalog.ts).
import { Color, type BufferGeometry, type Vector3 } from "three";
import { rng } from "#models/geo";
import { blend, GROUND, grow, LeafMesher, rightOf, smooth, TAU, v3, VEIN } from "./blade";

const RX = 0.62, RZ = 0.5;
/** the mat's ragged outline: 1 = on the edge */
const reach = (x: number, z: number) => {
  const a = Math.atan2(z / RZ, x / RX);
  return Math.hypot(x / RX, z / RZ) / (1 + 0.07 * Math.sin(a * 3 + 0.6) + 0.06 * Math.sin(a * 5 + 2) + 0.04 * Math.sin(a * 9));
};
/** how high the dark, matted inside stands */
const mat = (x: number, z: number) => GROUND + 0.105 * (1 - smooth(0.45, 1, reach(x, z))) * (1 + 0.16 * Math.sin(x * 11 + 1) * Math.sin(z * 13)) - 0.03 * smooth(0.9, 1.1, reach(x, z));

export function javaMoss(): BufferGeometry {
  const r = rng(41), m = new LeafMesher();
  m.sway = (y) => y; // it clings: no swaying
  // the inside: a low dark mound, closed underneath
  const rings = 9, seg = 34, p = v3(0, 0, 0), c = new Color();
  m.skin(VEIN.MAT);
  const at = (i: number, j: number) => {
    const a = (j / seg) * TAU, d = i / rings;
    let x = Math.cos(a) * RX, z = Math.sin(a) * RZ;
    const k = d / reach(x, z);
    x *= k;
    z *= k;
    m.spot(x, z);
    return p.set(x * 0.87, i === rings ? 0 : mat(x, z) - 0.036, z * 0.87);
  };
  const mid = m.vert(at(0, 0), blend(0x35601e, 0, 0, 1, c)), under = m.vert(v3(0, 0, 0), c), first = under + 1;
  for (let i = 1; i <= rings; i++) for (let j = 0; j < seg; j++) m.vert(at(i, j), blend(0x2a4c18, 0x4a7a28, r(), 1, c));
  for (let j = 0; j < seg; j++) {
    const n = (j + 1) % seg;
    m.tri(mid, first + n, first + j);
    m.tri(under, first + (rings - 1) * seg + j, first + (rings - 1) * seg + n);
    for (let i = 0; i + 1 < rings; i++) {
      const a = first + i * seg + j, b = first + i * seg + n;
      m.tri(a, b, a + seg);
      m.tri(b, b + seg, a + seg);
    }
  }
  m.spot(0, 0);
  /** one leafy strand creeping over the mat, its tip lifting off it */
  const strand = (from: Vector3, head: number, len: number, up: number, segs: number, half: number, tone: number, cols: number) => {
    const us = Array.from({ length: segs + 1 }, (_, i) => i / segs), dir = v3(Math.cos(head), 0, Math.sin(head)), curl = (r() - 0.5) * 2.2, side = rightOf(dir), turn = (r() - 0.5) * 1.9;
    const line = grow(from, dir, len, us, (_u, du, d) => d.addScaledVector(side, curl * du));
    line.forEach((q, i) => i && (q.y = Math.max(from.y - 0.02, mat(q.x, q.z)) + up * us[i] ** 1.5 + 0.004));
    m.blade({
      line, us, side, cols, kind: VEIN.MOSS, turn: () => turn,
      half: (u) => half * (1 - 0.72 * u ** 3) * (0.7 + 0.3 * smooth(0, 0.2, u)),
      lift: (_u, k, w) => w * 0.45 * Math.abs(k),
      paint: (u, _k, o) => blend(0x25561a, 0x94d044, tone * tone * 0.5 + 0.7 * u * u * (0.2 + tone), 0.6 + 0.5 * tone, o),
    });
    return line;
  };
  const N = 270;
  for (let i = 0; i < N; i++) {
    // spread evenly over the mat, the outer ones pointing outward over its edge
    const a = i * 2.39996, d = Math.sqrt((i + 0.5) / N), k = (d * 0.95) / reach(Math.cos(a) * RX, Math.sin(a) * RZ), x = Math.cos(a) * RX * k, z = Math.sin(a) * RZ * k;
    const head = a + (r() - 0.5) * (d > 0.75 ? 1.5 : 5), len = 0.2 + r() * 0.17, low = i % 5 < 2, up = low ? 0 : 0.015 + r() * r() * 0.075 * (1.1 - 0.5 * d), tone = low ? 0 : 0.15 + 0.85 * r(); // (two in five lie low and dark, under the rest)
    const main = strand(v3(x, mat(x, z), z), head, len * (d > 0.8 ? 0.7 : 1), up, 5, 0.0092, tone, 1);
    for (let b = 0; b < 8; b++) {
      const f = 0.4 + b * 0.5, q = Math.min(4, Math.floor(f)), from = main[q].clone().lerp(main[q + 1], f - q);
      const along = Math.atan2(main[q + 1].z - main[q].z, main[q + 1].x - main[q].x);
      strand(from, along + (b % 2 ? 1 : -1) * (0.75 + r() * 0.35), len * (0.52 - 0.045 * b) * (0.6 + r() * 0.8), up * (0.4 + r() * 0.7), 2, 0.0082, Math.min(1, tone * 0.7 + r() * 0.4), 0);
    }
  }
  return m.build();
}
