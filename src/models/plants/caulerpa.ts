// Caulerpa (Caulerpa prolifera): a saltwater macroalga. Smooth runners as thick as a string creep over the sand and hold on
// with tufts of pale rootlets. From them rise flat, round-tipped blades on thin stalks, dark green low down and yellow-green
// where they grow, and here and there a young blade sprouts from the edge of an old one.
import { type BufferGeometry, Color, Vector3 } from "three";
import type { V3 } from "#models/critters/kit";
import { rng } from "#models/geo";
import { type Grip, gripsOn, type Stem } from "#models/grips";
import { path } from "#models/scape/mesher";
import { blend, grow, GROUND, LeafMesher, rows, smooth, TAU, v3, VEIN } from "./blade";

const DEEP = 0x2f6d24;
const LEAF = 0x4f9a2e;
const YOUNG = 0xb4d14e;
const RUNNER = 0x9fb45a;
const ROOTLET = 0xd9d6a8;
const _y = new Color();

/** where a seahorse's tail goes round its stalks */
export function caulerpaGrips(): Grip[] {
  const stems: Stem[] = [];
  bed(stems);
  return gripsOn(stems);
}

export const caulerpa = (): BufferGeometry => bed();

/** `stems`: writes down its stalks there */
function bed(stems?: Stem[]): BufferGeometry {
  const m = new LeafMesher(), r = rng(19), up = v3(0, 1, 0);
  /** a blade on its stalk: `h` from foot to tip, facing `way` */
  const frond = (at: Vector3, way: number, h: number, w: number, lean: number, stalk: number, age: number): Vector3[] => {
    const us = rows(11, stalk * 0.5, stalk, stalk + 0.05, stalk + 0.11, stalk + 0.17, 0.94, 0.975, 0.99), face = v3(Math.sin(way), 0, Math.cos(way)), wave = r() * TAU, curl = (r() - 0.5) * 1.5, sideways = (r() - 0.5) * 0.8;
    const across = v3(face.z, 0, -face.x), dir = up.clone().addScaledVector(face, lean * 0.4).addScaledVector(across, sideways * 0.5);
    const line = grow(at, dir, h, us, (u, du, d) => void d.addScaledVector(face, lean * 2.2 * u * du).addScaledVector(across, sideways * du));
    m.blade({
      line, us, side: across, cols: 2, kind: VEIN.ALGA,
      // a round stalk, then an oblong that widens quickly, keeps its width and ends round
      half: (u) => Math.max(0.011, w * smooth(stalk * 0.85, stalk + 0.26, u) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.8) / 0.2) ** 2)) * (0.9 + 0.1 * Math.sin(u * 7 + wave))) * (u > 0.999 ? 0.05 : 1),
      lift: (u, k, q) => 0.16 * k * k * q + smooth(stalk, stalk + 0.3, u) * k * 0.16 * q * Math.sin(u * 9 + wave),
      turn: (u) => curl * smooth(stalk, 1, u),
      paint: (u, k, o) => {
        const g = smooth(0.5, 1, u);
        if (u < stalk) blend(RUNNER, DEEP, u / stalk, 1, o);
        else blend(age > 0.7 ? LEAF : DEEP, age > 0.7 ? YOUNG : LEAF, smooth(stalk, 0.75, u) + Math.abs(k) * 0.1, 1, o).lerp(_y.setHex(YOUNG), g * g * (0.35 + 0.5 * age));
      },
    });
    return line;
  };
  // three runners from one corner to the other, over the sand and now and then a little into it
  const G = GROUND + 0.012;
  const runs: Vector3[][] = [
    [v3(-0.44, G, 0.1), v3(-0.26, G + 0.012, 0.2), v3(-0.05, G, 0.12), v3(0.18, G + 0.016, 0.2), v3(0.34, G, 0.12), v3(0.45, G + 0.02, 0.18)],
    [v3(-0.05, G, 0.12), v3(-0.14, G + 0.01, -0.06), v3(-0.29, G, -0.12), v3(-0.4, G + 0.012, -0.2)],
    [v3(0.18, G + 0.016, 0.2), v3(0.2, G, 0.0), v3(0.32, G + 0.01, -0.12), v3(0.42, G, -0.16)],
    [v3(-0.14, G + 0.01, -0.06), v3(0.02, G, -0.18), v3(0.18, G + 0.01, -0.26)],
  ];
  const across: Vector3[] = [];
  for (const [i, pts] of runs.entries()) {
    const line = path(pts, i ? 14 : 28);
    m.skin(VEIN.WAX);
    m.tube(line, 7, (u) => 0.0135 * (1 - 0.35 * smooth(0.8, 1, u)), (u, a, _n, _p, o) => blend(RUNNER, 0x7d9a3e, 0.5 + 0.5 * Math.sin(a), 1 + 0.15 * u, o));
    const gap = i ? 3 : 2;
    for (let k = 1; k < line.length; k++) {
      const at = line[k];
      if (k % gap === 0 || k === line.length - 1) across.push(at);
      // rootlets, in tufts under the runner
      if (k % 4 === 2) for (let q = 0; q < 4; q++) {
        const w = r() * TAU, d = v3(Math.cos(w) * 0.6, -0.8, Math.sin(w) * 0.6), l = 0.05 + r() * 0.05;
        m.skin(VEIN.PLAIN);
        m.tube([at.clone(), at.clone().addScaledVector(d, l * 0.5).add(v3(0, 0.006, 0)), at.clone().addScaledVector(d, l).add(v3(0, -0.012, 0))], 3, (u) => 0.0032 * (1 - 0.6 * u), (_u, _a, _n, _p, o) => o.setHex(ROOTLET));
      }
    }
  }
  across.forEach((at, i) => {
    const age = r(), young = i % 5 === 3, h = young ? 0.24 + r() * 0.2 : 0.55 + r() ** 1.3 * 0.6, stalk = 0.13 + r() * 0.1;
    const w = (young ? 0.045 : 0.058) + r() * 0.032, way = (r() - 0.5) * 3 + (i % 2) * 0.6, start = m.count, line = frond(at.clone(), way, h, w, (r() - 0.4) * 0.8, stalk, young ? 1 : age * 0.8);
    // (low on a blade, where it is narrow; the blades are soft, so they only count as thin)
    if (stems) stems.push({ from: at.toArray() as V3, to: line[Math.floor(line.length * 0.5)].toArray() as V3, r: 0.026, hold: h > 0.7 });
    // a young one from the edge of an old one
    if (!young && i % 4 === 1) frond(line[Math.floor(line.length * 0.62)].clone(), way + 0.5, h * 0.42, 0.045, 0.5, 0.22, 1);
    m.strand(start, line, 1.5);
  });
  return m.build();
}
