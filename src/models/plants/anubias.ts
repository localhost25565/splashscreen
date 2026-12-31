// Anubias (Anubias barteri): a thick green rhizome creeping over the gravel, ringed with the scars of old leaves, on
// pale cord-like roots. Its leaves are leathery and heart-shaped, dark and waxy, each on a stalk of its own; new ones open
// bright green at the growing end. The oldest lean out low, and crawlers climb about on them. About 12 cm tall.
import { Color, type BufferGeometry } from "three";
import { rng } from "#models/geo";
import { path } from "#models/scape/mesher";
import { blend, grow, LeafMesher, rightOf, rows, smooth, TAU, v3, VEIN } from "./blade";

interface Pad {
  at: number;
  /** which way it heads, how high its stalk lifts it and how far out */
  lean: number;
  up: number;
  out: number;
  len: number;
  /** how it is held: 0 level, 1 standing up, below 0 hanging */
  rise: number;
  young?: number;
}
const PADS: Pad[] = [
  // the low, old ones all round
  { at: 0.35, lean: 0.15, up: 0.3, out: 0.13, len: 0.55, rise: -0.05 },
  { at: 0.5, lean: 1.2, up: 0.32, out: 0.1, len: 0.52, rise: 0 },
  { at: 0.3, lean: 2.15, up: 0.3, out: 0.12, len: 0.54, rise: -0.05 },
  { at: 0.25, lean: 3.2, up: 0.31, out: 0.08, len: 0.52, rise: -0.05 },
  { at: 0.45, lean: 4.25, up: 0.3, out: 0.12, len: 0.54, rise: 0 },
  { at: 0.65, lean: 5.3, up: 0.33, out: 0.1, len: 0.5, rise: 0 },
  // the grown ones above them
  { at: 0.4, lean: 0.75, up: 0.55, out: 0.16, len: 0.56, rise: 0.2 },
  { at: 0.55, lean: 2.7, up: 0.74, out: 0.18, len: 0.58, rise: 0.15 },
  { at: 0.5, lean: 3.75, up: 0.5, out: 0.2, len: 0.54, rise: 0.2 },
  { at: 0.7, lean: 5.8, up: 0.66, out: 0.16, len: 0.55, rise: 0.15 },
  { at: 0.62, lean: 1.65, up: 0.8, out: 0.12, len: 0.55, rise: 0.4 },
  { at: 0.6, lean: 4.75, up: 0.86, out: 0.08, len: 0.55, rise: 0.45 },
  // and the new ones
  { at: 0.84, lean: 0.4, up: 0.5, out: 0.14, len: 0.42, rise: 0.45, young: 0.6 },
  { at: 0.95, lean: 5.9, up: 0.36, out: 0.1, len: 0.32, rise: 0.8, young: 1 },
];
const US = rows(11, 0.015, 0.035, 0.06, 0.97, 0.985);
const NEW = new Color(0x9bdc4a), EDGE = new Color(0x6fb23e);

export function anubias(): BufferGeometry {
  const r = rng(93), m = new LeafMesher();
  const spine = path([v3(-0.36, 0.075, -0.05), v3(-0.14, 0.095, 0.04), v3(0.1, 0.1, -0.02), v3(0.33, 0.14, 0.03)], 48);
  const on = (at: number) => {
    const f = at * 48, i = Math.min(47, Math.floor(f));
    return spine[i].clone().lerp(spine[i + 1], f - i);
  };
  m.skin(VEIN.WAX);
  m.tube(spine, 14, (u) => 0.05 * Math.pow(1 - Math.abs(2 * u - 1) ** 10, 0.5) * (1 + 0.07 * Math.cos(u * 14 * TAU)) * (1 - 0.18 * u) + 0.002, (u, _a, n, _p, o) => {
    blend(0x4d6f2a, 0x94c450, u ** 2, 0.82 + 0.22 * n.y, o);
    o.multiplyScalar(1 - 0.38 * Math.max(0, -Math.cos(u * 14 * TAU)) ** 6); // leaf scars
  });
  for (let i = 0; i < 22; i++) {
    const from = on(0.05 + 0.85 * (i / 21)).add(v3(0, -0.02, 0)), a = (i % 2 ? 1.57 : -1.57) + (r() - 0.5) * 2, d = 0.1 + r() * 0.17, b = a + (r() - 0.5) * 1.2;
    m.tube(path([from, from.clone().add(v3(Math.cos(a) * d * 0.5, 0.008, Math.sin(a) * d * 0.5)), v3(from.x + Math.cos(b) * d * 0.9, 0.03, from.z + Math.sin(b) * d * 0.9), v3(from.x + Math.cos(b) * d, -0.09, from.z + Math.sin(b) * d)], 8), 5, (u) => 0.0095 * (1 - 0.45 * u), (u, _a, n, _p, o) => blend(0x9aa364, 0xd8cfae, u * 1.5, 0.85 + 0.2 * n.y, o));
  }
  for (const p of PADS) {
    const out = v3(Math.cos(p.lean), 0, Math.sin(p.lean)), young = p.young ?? 0, foot = on(p.at), phase = r() * 6, hang = 0.6 + r() * 0.8, shade = 0.85 + r() * 0.3;
    const end = foot.clone().addScaledVector(out, p.out).setY(foot.y + p.up);
    const stalk = path([foot, foot.clone().addScaledVector(out, p.out * 0.3 + 0.03).setY(foot.y + p.up * 0.45), end], 9);
    const start = m.count;
    m.skin(VEIN.WAX);
    m.tube(stalk, 7, (u) => (0.018 - 0.006 * u) * (1 - 0.25 * young) + 0.009 * (1 - smooth(0, 0.18, u)), (u, _a, n, _p, o) => blend(0x47732a, 0x7fae46, 0.3 + 0.5 * u + young * 0.4, 0.84 + 0.2 * n.y, o));
    // the blade turns away from the stalk and curves down toward its tip
    const line = grow(end, out.clone().setY(p.rise + 0.12), p.len, US, (u, du, d) => {
      d.y -= du * (0.95 - 0.5 * young) * (0.3 + 1.2 * u) * hang;
      d.addScaledVector(rightOf(out), Math.sin(phase) * du * 0.25);
    });
    const wide = p.len * (0.36 - 0.07 * young);
    m.blade({
      line, us: US, side: rightOf(out), cols: 4, kind: VEIN.BROAD, turn: () => Math.sin(phase * 3) * 0.42,
      // broad near the foot, and ending in a short point
      half: (u) => wide * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.66))), 0.58) * (1 - 0.22 * smooth(0.8, 1, u)),
      back: (u, k) => p.len * 0.16 * Math.abs(k) ** 1.6 * Math.exp(-u * 8), // the two lobes of the heart
      lift: (u, k, w) => {
        const e = Math.abs(k);
        if (young > 0.8) return w * 0.9 * e * e; // still half rolled up
        return w * (0.16 * Math.sin(Math.PI * Math.min(1, e * 1.25)) - 0.2 * e * e) + Math.sin(u * 8 + phase + (k > 0 ? 2.2 : 0)) * w * 0.2 * e * e;
      },
      paint: (u, k, o) => {
        blend(0x1a4d1c, 0x3f8c2e, 0.25 + 0.5 * u, shade, o).lerp(NEW, young * 0.75);
        o.lerp(EDGE, 0.22 * Math.abs(k) ** 6);
      },
    });
    m.strand(start, [...stalk, ...line.slice(1)], 5);
  }
  return m.build();
}
