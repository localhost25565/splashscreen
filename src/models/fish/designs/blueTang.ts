// Blue tang (Paracanthurus hepatus), after photos: an oval, flat, royal-blue surgeonfish with the black "palette" mark
// (a band from the eye back along the upper flank to the tail, and a loop sweeping down and back from behind the
// pectoral fin, enclosing a blue patch), a bright yellow tail edged black above and below, black-rimmed dorsal and
// anal fins, and yellow-tinted pectorals.
import { MathUtils } from "three";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, tmpColor, pelvicPair } from "#models/fish/kit";

const sm = MathUtils.smoothstep;
const BLUE = 0x1f58e8;
const PALE = 0x5f9cf4;
const BLACK = 0x0b0f22;
const YELLOW = 0xffd21c;

/** how black the palette mark is at a body spot */
function palette(t: number, vy: number) {
  // the upper band: from behind the eye back to the tail root, sloping gently down
  const c = 0.42 - 0.12 * (0.86 - t);
  const band = (1 - sm(Math.abs(vy - c), 0.12, 0.21)) * sm(t, 0.05, 0.1) * (1 - sm(t, 0.84, 0.88));
  // the palette: a broad black oval hanging from the band over the mid flank, with a blue oval window in its top
  const outer = 1 - sm(Math.hypot((t - 0.44) / 0.27, (vy - 0.16) / 0.5), 0.84, 1.02);
  const inner = 1 - sm(Math.hypot((t - 0.44) / 0.15, (vy - 0.22) / 0.2), 0.8, 1.05);
  return Math.max(band, outer) * (1 - inner);
}

function rim(c0: number): FinShade {
  const s: FinShade = (_y, _z, u, ang, out) => {
    out.setHex(c0).multiplyScalar(0.93 + 0.07 * Math.sin(ang * 40));
    out.lerp(tmpColor.setHex(BLACK), sm(u, 0.72, 0.88));
  };
  s.rings = 8;
  return s;
}

export const blueTang: FishDesign = {
  id: "tang",
  palette: { body: [BLUE, BLACK], fin: [BLUE, BLACK] },
  profile: {
    len: 1,
    t: [0, 0.1, 0.3, 0.55, 0.78, 0.92, 1],
    h: [0.045, 0.09, 0.27, 0.33, 0.29, 0.17, 0.05],
    w: [0.015, 0.025, 0.05, 0.062, 0.058, 0.042, 0.016],
    y: [0, 0, 0, 0, 0, -0.02, -0.04],
  },
  bodyRes: [120, 96, 0.4],
  eye: { r: 0.055, ring: 0x2050c0, t: 0.86, y: 0.32 },
  pectoral: { scale: 1.1, c0: 0xffd21c, c1: 0xfff0a0 },
  // tangs row with their pectorals; the body stays fairly stiff
  wave: { k: 2.6, front: 0.15, amp: 0.7 },

  bodyColor({ t, vy }, o) {
    o.setHex(BLUE);
    o.lerp(tmpColor.setHex(PALE), sm(-vy, 0.3, 0.95) * 0.45);
    o.lerp(tmpColor.setHex(BLACK), palette(t, vy) * 0.97);
    // the yellow tail color spills a little onto the tail root, as a wedge
    o.lerp(tmpColor.setHex(YELLOW), (1 - sm(t, 0.04, 0.12)) * (1 - sm(Math.abs(vy), 0.4, 0.7)));
  },

  fins({ top, bot, z, tz, tail, DX }) {
    // a crescent tail: yellow with black upper and lower edges
    const tailShade: FinShade = (y, _z, u, _a, out) => {
      out.setHex(YELLOW).lerp(tmpColor.setHex(BLACK), sm(Math.abs(y), 0.12, 0.17) * sm(u, 0.3, 0.5));
    };
    tailShade.rings = 8;
    const tailFin = tail([[0.05, tz - 0.01], [0.14, -0.56], [0.22, -0.7], [0.18, -0.71], [0.08, -0.64], [0.0, -0.62], [-0.08, -0.64], [-0.18, -0.71], [-0.22, -0.7], [-0.14, -0.56], [-0.05, tz - 0.01]], YELLOW, BLACK, tailShade);
    const dr: P2 = [top(0.48) - 0.05, z(0.48)];
    const dorsal = place(fin(dr, [[top(0.84) - 0.01, z(0.84)], [top(0.78) + 0.07, z(0.76)], [top(0.55) + 0.1, z(0.52)], [top(0.3) + 0.11, z(0.26)], [top(0.12) + 0.05, z(0.1)], [top(0.1) - 0.01, z(0.13)]], BLUE, BLACK, 44, 0.85, rim(BLUE)), dr, DX);
    const ar: P2 = [bot(0.4) + 0.05, z(0.4)];
    const anal = place(fin(ar, [[bot(0.66) + 0.01, z(0.66)], [bot(0.6) - 0.08, z(0.58)], [bot(0.35) - 0.1, z(0.3)], [bot(0.14) - 0.05, z(0.11)], [bot(0.12) + 0.01, z(0.14)]], BLUE, BLACK, 40, 0.85, rim(BLUE)), ar, -DX);
    const vr: P2 = [bot(0.7) + 0.03, z(0.7)];
    const ventrals = pelvicPair(vr, [[bot(0.75) + 0.01, z(0.75)], [bot(0.7) - 0.09, z(0.65)], [bot(0.62) - 0.1, z(0.58)], [bot(0.6) + 0.01, z(0.62)]], BLUE, BLACK, 16);
    return [tailFin, dorsal, anal, ...ventrals];
  },
};
