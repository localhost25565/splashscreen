// Driftwood: a gnarled root of bogwood about 17 cm long. The trunk rises from a spread of roots, one limb arches over and
// comes down as a leg, and the rest taper away into bare twigs. Weather has eaten the soft wood out of it, so long furrows
// run along every limb; a little moss has settled low down.
import { Color, MathUtils, Vector3, type BufferGeometry } from "three";
import { valueNoise } from "#models/critters/kit";
import { merge, rng } from "#models/geo";
import { Mesher, path } from "#models/scape/mesher";
import type { Limb } from "./bendWood";

const { smoothstep } = MathUtils;
type P3 = [number, number, number];

/** the limbs: their line, thickness at the root and at the tip, how many rings and sides, and how many twigs they bear */
const LIMBS: { at: P3[]; r: [number, number]; res: [number, number]; twigs: number; /** the player can bend it, from this far along */ bends?: number }[] = [
  { at: [[-0.78, -0.24, 0.04], [-0.5, 0.1, 0.03], [-0.22, 0.28, -0.02], [0.08, 0.4, -0.05], [0.34, 0.6, 0.02], [0.56, 0.86, 0.1], [0.62, 1.08, 0.05]], r: [0.155, 0.014], res: [74, 34], twigs: 4, bends: 0.42 },
  { at: [[-0.3, 0.2, 0.0], [-0.08, 0.4, 0.13], [0.2, 0.46, 0.27], [0.5, 0.36, 0.35], [0.72, 0.13, 0.38], [0.86, -0.22, 0.36]], r: [0.085, 0.03], res: [48, 24], twigs: 2, bends: 0.04 },
  { at: [[-0.42, 0.12, 0.0], [-0.5, 0.36, -0.07], [-0.64, 0.6, -0.1], [-0.62, 0.84, -0.03], [-0.7, 1.0, 0.04]], r: [0.082, 0.011], res: [42, 22], twigs: 4, bends: 0.06 },
  { at: [[0.02, 0.34, -0.05], [0.12, 0.54, -0.2], [0.08, 0.76, -0.32], [0.18, 0.95, -0.38]], r: [0.058, 0.009], res: [32, 16], twigs: 3, bends: 0.08 },
  { at: [[-0.45, 0.1, -0.02], [-0.6, 0.13, -0.2], [-0.76, 0.04, -0.33], [-0.88, -0.24, -0.41]], r: [0.1, 0.035], res: [30, 22], twigs: 0 },
  { at: [[-0.45, 0.1, 0.05], [-0.58, 0.14, 0.2], [-0.7, 0.05, 0.36], [-0.8, -0.24, 0.46]], r: [0.095, 0.032], res: [30, 22], twigs: 0 },
  { at: [[-0.1, 0.27, -0.03], [0.06, 0.24, -0.2], [0.2, 0.1, -0.32], [0.3, -0.24, -0.41]], r: [0.068, 0.028], res: [30, 18], twigs: 1 },
];

export function driftwood(): BufferGeometry {
  const r = rng(41), m = new Mesher(), t = new Color(), v = (p: P3) => new Vector3(...p);
  const limb = (line: Vector3[], r0: number, r1: number, sides: number, id: number, root: number) => {
    const turn = 0.9 + r() * 0.9, ph = r() * 6; // the grain winds slowly round the limb
    const furrow = (u: number, a: number) => {
      const g = a + u * turn, x = Math.cos(g), z = Math.sin(g);
      const n = valueNoise(x * 3.1 + ph, z * 3.1, u * 2.2 + id, 7), f = valueNoise(x * 6.4, z * 6.4 + ph, u * 3.4 + id, 11);
      return smoothstep(n * 0.62 + f * 0.38, 0.26, 0.68); // 0 in a furrow, 1 on a ridge
    };
    const rad = (u: number, a: number) => {
      const knots = 1 + 0.3 * (valueNoise(Math.cos(a) * 1.2 + ph, Math.sin(a) * 1.2, u * 5 + id, 3) - 0.5) + 0.12 * Math.sin(a * 2 + u * 7 + ph);
      const thick = r1 + (r0 - r1) * Math.pow(1 - u, 0.8) + root * r0 * Math.exp(-u * 11);
      return thick * knots * (0.76 + 0.3 * furrow(u, a)) * (root ? Math.min(1, 0.2 + u * 9) : 1); // (a limb starts as a point deep in its parent)
    };
    m.tube(line, sides, rad, (u, a, n, p, o) => {
      const k = furrow(u, a), age = valueNoise(p.x * 3.3, p.y * 3.3, p.z * 3.3, 19), fine = valueNoise(p.x * 26, p.y * 26, p.z * 26, 23);
      o.setHex(0x1f150d).lerp(t.setHex(0x644a34), smoothstep(k + (fine - 0.5) * 0.3, 0.1, 0.75)).lerp(t.setHex(0xa38a6c), smoothstep(k * 0.75 + fine * 0.35, 0.66, 1.05) * (0.35 + 0.6 * age));
      o.multiplyScalar(0.78 + 0.45 * age).multiplyScalar(0.66 + 0.34 * smoothstep(p.y, -0.02, 0.22));
      const moss = smoothstep(n.y + (fine - 0.5) * 0.9, 0.3, 0.9) * smoothstep(age, 0.4, 0.62) * (1 - smoothstep(p.y, 0.25, 0.62)) * smoothstep(p.y, 0, 0.1);
      o.lerp(t.setHex(0x3c5423).lerp(o2.setHex(0x6f8f3a), fine), moss * 0.85);
    });
  };
  const o2 = new Color(), limbs: Limb[] = [];
  /** where a branch grows out of another: the nearest point of its line */
  const nearest = (line: Vector3[], p: Vector3) => line.reduce((b, q, i) => (q.distanceToSquared(p) < line[b].distanceToSquared(p) ? i : b), 0);
  LIMBS.forEach((l, id) => {
    const line = path(l.at.map(v), l.res[0]);
    // it never runs quite straight
    line.forEach((p, i) => {
      const u = i / l.res[0], k = Math.sin(Math.PI * u) * 0.03;
      p.x += Math.sin(u * 15 + id * 2) * k;
      p.y += Math.sin(u * 19 + id) * k * 0.7;
      p.z += Math.cos(u * 13 + id * 3) * k;
    });
    const me = limbs.push({ from: m.count, sides: l.res[1], line, parent: id ? 0 : -1, at: id ? nearest(limbs[0].line, line[0]) : 0, bends: l.bends }) - 1;
    limb(line, l.r[0], l.r[1], l.res[1], id, id ? 0.35 : 0);
    for (let k = 0; k < l.twigs; k++) {
      const u = 0.42 + (0.5 * (k + r() * 0.6)) / l.twigs, i = Math.round(u * l.res[0]), at = line[i];
      const along = line[Math.min(line.length - 1, i + 2)].clone().sub(line[i - 2]).normalize();
      const side = new Vector3(r() - 0.5, 0.15 + r() * 0.5, r() - 0.5).addScaledVector(along, 0.25).normalize();
      const thick = (l.r[1] + (l.r[0] - l.r[1]) * Math.pow(1 - u, 0.8)) * 0.5, len = 0.16 + r() * 0.2;
      const bend = new Vector3(r() - 0.5, r() - 0.2, r() - 0.5).multiplyScalar(len * 0.55);
      const tw = path([at.clone(), at.clone().addScaledVector(side, len * 0.4).addScaledVector(along, len * 0.12), at.clone().addScaledVector(side, len * 0.75).add(bend.clone().multiplyScalar(0.5)), at.clone().addScaledVector(side, len).add(bend)], 14);
      limbs.push({ from: m.count, sides: 9, line: tw, parent: me, at: i });
      limb(tw, Math.min(0.026, thick), 0.0045, 9, 10 + id * 5 + k, 0.5);
    }
  });
  const g = merge([m.build()]);
  g.userData.limbs = limbs;
  return g;
}
