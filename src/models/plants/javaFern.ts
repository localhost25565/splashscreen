// Java Fern (Leptochilus pteropus): a rhizome creeping over the gravel on dark, hairy roots, with long lance-shaped
// leaves on short stalks. The skin bulges up between the slanting side veins, so an old leaf looks quilted; young ones
// are small, smooth and pale. At the tip of the oldest leaf a new plantlet grows, the way it spreads. About 22 cm tall.
import { Color, type BufferGeometry, type Vector3 } from "three";
import { rng } from "#models/geo";
import { path } from "#models/scape/mesher";
import { blend, grow, LeafMesher, rightOf, rows, smooth, v3, VEIN } from "./blade";

interface Frond {
  /** where on the rhizome it grows (0..1), and which way it leans (0 = +x, half pi = +z) */
  at: number;
  lean: number;
  len: number;
  /** how far it leans out: 0 upright, 1 level */
  out: number;
  half: number;
  twist: number;
  young?: boolean;
}
const FRONDS: Frond[] = [
  { at: 0.34, lean: 3.4, len: 2.2, out: 0.2, half: 0.145, twist: 0.5 },
  { at: 0.5, lean: 1.6, len: 2.3, out: 0.1, half: 0.155, twist: -0.3 },
  { at: 0.62, lean: 5.9, len: 2.15, out: 0.22, half: 0.15, twist: -0.5 },
  { at: 0.45, lean: 4.5, len: 1.95, out: 0.26, half: 0.14, twist: 0.3 },
  { at: 0.55, lean: 0.35, len: 1.85, out: 0.34, half: 0.15, twist: 0.35 },
  { at: 0.27, lean: 2.6, len: 1.75, out: 0.36, half: 0.14, twist: -0.4 },
  { at: 0.4, lean: 1.0, len: 1.6, out: 0.4, half: 0.135, twist: 0.5 },
  { at: 0.7, lean: 5.1, len: 1.6, out: 0.4, half: 0.135, twist: -0.4 },
  { at: 0.2, lean: 3.9, len: 1.5, out: 0.46, half: 0.13, twist: 0.4 },
  { at: 0.78, lean: 0.8, len: 1.45, out: 0.44, half: 0.13, twist: 0.3 },
  { at: 0.32, lean: 1.9, len: 1.35, out: 0.55, half: 0.125, twist: -0.3 },
  { at: 0.58, lean: 2.2, len: 1.2, out: 0.5, half: 0.115, twist: 0.4 },
  { at: 0.12, lean: 3.0, len: 1.3, out: 0.62, half: 0.12, twist: -0.3 },
  { at: 0.86, lean: 6.1, len: 1.2, out: 0.55, half: 0.11, twist: 0.4 },
  { at: 0.48, lean: 5.4, len: 2.0, out: 0.14, half: 0.14, twist: 0.4 },
  { at: 0.38, lean: 0.2, len: 1.95, out: 0.16, half: 0.14, twist: -0.45 },
  { at: 0.56, lean: 3.1, len: 1.8, out: 0.24, half: 0.135, twist: 0.45 },
  { at: 0.66, lean: 4.2, len: 1.05, out: 0.55, half: 0.105, twist: -0.4 },
  { at: 0.9, lean: 1.4, len: 0.75, out: 0.35, half: 0.07, twist: 0.3, young: true },
  { at: 0.95, lean: 5.4, len: 0.5, out: 0.3, half: 0.05, twist: -0.3, young: true },
  { at: 0.98, lean: 0.4, len: 0.3, out: 0.4, half: 0.032, twist: 0.2, young: true },
];
/** which frond carries the plantlet */
const MOTHER = 4;
const US = rows(26, 0.985), SMALL = rows(9, 0.96);
const EDGE = new Color(0x8ac94a), TIP = new Color(0x6d5a26), RHIZOME = new Color(0x56702c);

export function javaFern(): BufferGeometry {
  const r = rng(7), m = new LeafMesher();
  // the rhizome, green with brown scales
  const spine = path([v3(-0.42, 0.065, 0.07), v3(-0.2, 0.085, -0.03), v3(0.02, 0.075, 0.04), v3(0.22, 0.09, -0.02), v3(0.42, 0.105, 0.05)], 44);
  const on = (at: number) => {
    const f = at * 44, i = Math.min(43, Math.floor(f));
    return spine[i].clone().lerp(spine[i + 1], f - i);
  };
  m.skin(VEIN.WAX);
  m.tube(spine, 12, (u, a) => 0.041 * Math.sqrt(1 - Math.abs(2 * u - 1) ** 9) * (1 + 0.09 * Math.sin(u * 47) + 0.05 * Math.sin(a * 3 + u * 60)) + 0.002, (u, a, n, _p, o) => {
    blend(0x3c4f1e, 0x7fa53f, u ** 2, 0.8 + 0.25 * n.y, o);
    if (Math.sin(a * 5 + Math.floor(u * 40) * 2.4) > 0.55 && u < 0.9) o.multiplyScalar(0.5);
  });
  m.skin(VEIN.PLAIN);
  // dark, wiry roots holding on to the gravel
  const root = (from: Vector3, a: number, len: number, down: number, w: number) => {
    const b = a + (r() - 0.5) * 1.4, x = Math.cos(a), z = Math.sin(a);
    m.tube(path([from, from.clone().add(v3(x * len * 0.45, 0.012, z * len * 0.45)), from.clone().add(v3(Math.cos(b) * len * 0.85, down * 0.55, Math.sin(b) * len * 0.85)), from.clone().add(v3(Math.cos(b) * len, down, Math.sin(b) * len))], 7), 3, (u) => w * (1 - 0.7 * u), (u, _a, _n, _p, o) => blend(0x20150c, 0x5a4024, u, 1, o));
  };
  for (let i = 0; i < 46; i++) {
    const u = 0.03 + (i / 45) * 0.9;
    root(on(u).add(v3(0, -0.015, 0)), (i % 2 ? 1 : -1) * 1.57 + (r() - 0.5) * 2.4, 0.09 + r() * 0.15, -0.09 - r() * 0.05, 0.0055);
  }

  const frond = (f: Frond, foot: Vector3, us: number[], cols: number, stalk: number) => {
    const out = v3(Math.cos(f.lean), 0, Math.sin(f.lean)), phase = r() * 6, shade = 0.84 + r() * 0.3, spots = !f.young && f.out > 0.35;
    // up out of the rhizome, then over: the further it leans, the more its own weight bends it
    const line = grow(foot, out.clone().multiplyScalar(0.08 + f.out * 0.6).setY(1), f.len, us, (u, du, d) => {
      d.addScaledVector(out, du * (0.1 + 0.38 * f.out));
      d.y -= du * u * (0.6 + 2.3 * f.out);
      d.addScaledVector(rightOf(out), Math.sin(u * 5 + phase) * du * 0.5);
    });
    // lance-shaped: it runs down the stalk, is widest before the middle and drawn out to a point
    const half = (u: number) => {
      const t = Math.max(0, (u - stalk) / (1 - stalk));
      return 0.012 + f.half * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.72))), 0.85) * (1.08 - 0.28 * t);
    };
    m.blade({
      line, us, side: rightOf(out), half, cols, kind: VEIN.FERN, turn: (u) => f.twist * u,
      lift: (u, k, w) => {
        const e = Math.abs(k);
        return w * 0.26 * e ** 1.4 + Math.sin(u * f.len * 9.5 + phase + (k > 0 ? 1.9 : 0)) * w * 0.27 * e * e * smooth(stalk, stalk + 0.2, u);
      },
      paint: (u, k, o) => {
        if (f.young) blend(0x5f9f2c, 0xb4e25e, 0.2 + u, shade, o);
        else blend(0x27631a, 0x5fae30, 0.1 + u * 0.85, shade, o);
        o.lerp(EDGE, 0.28 * Math.abs(k) ** 3);
        o.lerp(RHIZOME, 1 - smooth(0, stalk, u));
        if (spots) o.lerp(TIP, 0.65 * smooth(0.93, 1, u));
      },
    });
    // the round stalk, running on as the midrib
    const n = us.findIndex((u) => u > stalk + 0.34);
    m.tube(line.slice(0, n), 6, (u) => Math.max(0.0035, (0.012 + f.half * 0.035) * (1 - 0.85 * u)), (u, _a, _n, _p, o) => blend(f.young ? 0x86ad44 : 0x3b4a1c, f.young ? 0x9ccf52 : 0x2b551a, u * 1.6, 0.95, o));
    return line;
  };
  FRONDS.forEach((f, i) => {
    const start = m.count, line = frond(f, on(f.at).add(v3(0, 0.012, 0)), f.len > 0.9 ? US : SMALL, f.len > 0.9 ? 3 : 2, 0.1);
    if (i !== MOTHER) return m.strand(start, line, 2.5);
    // the plantlet: a few tiny leaves and rootlets on the leaf's tip
    const tip = line[line.length - 2];
    for (let k = 0; k < 5; k++) {
      frond({ at: 0, lean: f.lean + k * 1.26, len: 0.12 + r() * 0.1, out: 0.3 + 0.3 * r(), half: 0.017 + r() * 0.007, twist: 0.2, young: true }, tip, SMALL, 1, 0.12);
      root(tip, k * 1.3 + 0.5, 0.03 + r() * 0.04, -0.05 - r() * 0.05, 0.003);
    }
    m.strand(start, line, 2.5);
  });
  return m.build();
}
