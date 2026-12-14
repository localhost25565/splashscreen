// Four-stripe damselfish (Dascyllus melanurus), after photos: a short, deep, rounded white body with three black bars
// (through the eye, behind the head, and over the rear body) and a fourth black band across the tail, black ventral
// fins and a black-edged dorsal.
import { MathUtils } from "three";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, tmpColor, pelvicPair } from "#models/fish/kit";

const sm = MathUtils.smoothstep;
const WHITE = 0xf3f3ee;
const BLACK = 0x141518;
/** [center, half-width] of the body bars, nose = 1 */
const BARS: [number, number][] = [[0.86, 0.04], [0.63, 0.07], [0.3, 0.075]];
const barAt = (t: number) => {
  let b = 0;
  for (const [c, w] of BARS) b = Math.max(b, 1 - sm(Math.abs(t - c) - w, -0.008, 0.008));
  return b;
};

function finShade(zOf: (t: number) => number, k = 1): FinShade {
  const s: FinShade = (_y, z, u, _a, out) => {
    out.setHex(WHITE).lerp(tmpColor.setHex(BLACK), Math.max(barAt(z - zOf(0)) * k, sm(u, 0.75, 0.9) * 0.6));
  };
  s.rings = 8;
  return s;
}

export const damselfish: FishDesign = {
  id: "damsel",
  palette: { body: [WHITE, BLACK], fin: [WHITE, BLACK] },
  profile: {
    len: 1,
    t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
    h: [0.06, 0.12, 0.26, 0.31, 0.27, 0.17, 0.06],
    w: [0.025, 0.04, 0.075, 0.09, 0.085, 0.065, 0.03],
    y: [0, 0, 0, 0, -0.01, -0.02, -0.03],
  },
  bodyRes: [60, 26],
  eye: { r: 0.06 },
  pectoral: { scale: 0.75, c0: 0xe8e8e0, c1: 0xfafaf6 },
  wave: { k: 3, front: 0.25, amp: 1 },

  bodyColor({ t, vy }, o) {
    o.setHex(WHITE).multiplyScalar(0.93 + 0.07 * sm(-vy, -0.7, 0.4));
    o.lerp(tmpColor.setHex(BLACK), barAt(t) * 0.96);
  },

  fins({ top, bot, z, tz, tail, DX }) {
    // the fourth band: the tail fan is black except a pale base
    const tailShade: FinShade = (_y, _z, u, _a, out) => { out.setHex(WHITE).lerp(tmpColor.setHex(BLACK), sm(u, 0.2, 0.38)); };
    tailShade.rings = 8;
    const tailFin = tail([[0.05, tz - 0.01], [0.14, -0.55], [0.2, -0.68], [0.14, -0.72], [0.0, -0.66], [-0.14, -0.72], [-0.2, -0.68], [-0.14, -0.55], [-0.05, tz - 0.01]], WHITE, BLACK, tailShade);
    const dr: P2 = [top(0.5) - 0.05, z(0.5)];
    const dorsal = place(fin(dr, [[top(0.78) - 0.01, z(0.78)], [top(0.7) + 0.12, z(0.7)], [top(0.55) + 0.13, z(0.52)], [top(0.35) + 0.13, z(0.32)], [top(0.2) + 0.06, z(0.18)], [top(0.2) - 0.01, z(0.22)]], WHITE, BLACK, 36, 0.85, finShade(z)), dr, DX);
    const ar: P2 = [bot(0.34) + 0.05, z(0.34)];
    const anal = place(fin(ar, [[bot(0.5) + 0.01, z(0.5)], [bot(0.42) - 0.12, z(0.38)], [bot(0.26) - 0.13, z(0.24)], [bot(0.18) - 0.03, z(0.17)], [bot(0.2) + 0.01, z(0.22)]], BLACK, BLACK, 24), ar, -DX);
    const vr: P2 = [bot(0.64) + 0.03, z(0.64)];
    const ventrals = pelvicPair(vr, [[bot(0.7) + 0.01, z(0.7)], [bot(0.64) - 0.12, z(0.58)], [bot(0.55) - 0.14, z(0.5)], [bot(0.54) + 0.01, z(0.56)]], BLACK, BLACK, 16);
    return [tailFin, dorsal, anal, ...ventrals];
  },
};
