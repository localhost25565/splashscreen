// Yellow tang (Zebrasoma flavescens), after photos: a tall, flat, lemon-yellow disc with a steep forehead running
// down to a pointed, protruding snout; tall rounded dorsal and anal fins like sails, a short truncate tail, and the
// white "scalpel" spine on each side of the tail base. A paler, whiter belly and faintly ribbed fins.
import { MathUtils } from "three";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, tmpColor, pelvicPair } from "#models/fish/kit";

const sm = MathUtils.smoothstep;
const YELLOW = 0xffd200;
const PALE = 0xffe878;
const DEEP = 0xf0b400;
const WHITE = 0xf6f4ea;

/** yellow fins, with faint rays and a slightly clearer edge */
function sail(): FinShade {
  const s: FinShade = (_y, _z, u, ang, out) => {
    out.setHex(YELLOW).multiplyScalar(0.92 + 0.08 * Math.sin(ang * 46));
    out.lerp(tmpColor.setHex(DEEP), sm(u, 0.2, 0.7) * 0.4);
    return 1 - 0.25 * sm(u, 0.85, 1);
  };
  s.rings = 8;
  return s;
}

export const yellowTang: FishDesign = {
  id: "yellowTang",
  palette: { body: [YELLOW, PALE], fin: [YELLOW, DEEP] },
  profile: {
    len: 1,
    t: [0, 0.1, 0.3, 0.55, 0.75, 0.86, 0.93, 0.97, 1],
    // tall disc, then the steep forehead down to a low pointed snout
    h: [0.045, 0.085, 0.3, 0.36, 0.31, 0.19, 0.075, 0.04, 0.025],
    w: [0.014, 0.022, 0.046, 0.056, 0.05, 0.04, 0.024, 0.016, 0.01],
    y: [0, 0, 0, 0, 0, -0.035, -0.075, -0.085, -0.09],
  },
  bodyRes: [110, 72, 0.4],
  eye: { r: 0.05, ring: 0xd8a800, t: 0.82, y: 0.32 },
  pectoral: { scale: 1, c0: YELLOW, c1: PALE },
  wave: { k: 2.6, front: 0.15, amp: 0.7 },

  bodyColor({ t, vy }, o) {
    o.setHex(YELLOW);
    o.lerp(tmpColor.setHex(PALE), sm(-vy, 0.3, 0.95) * 0.5);
    o.lerp(tmpColor.setHex(DEEP), sm(vy, 0.5, 1) * 0.3);
    // the white scalpel spine on the tail base
    o.lerp(tmpColor.setHex(WHITE), 1 - sm(Math.hypot((t - 0.08) / 0.03, (vy + 0.05) / 0.28), 0.6, 1));
    // the small mouth at the snout's tip
    o.lerp(tmpColor.setHex(0x6a4a10), sm(t, 0.975, 0.995) * 0.6);
  },

  fins({ top, bot, z, tz, tail, DX }) {
    const tailFin = tail([[0.05, tz - 0.01], [0.13, -0.56], [0.19, -0.68], [0.12, -0.665], [0.0, -0.65], [-0.12, -0.665], [-0.19, -0.68], [-0.13, -0.56], [-0.05, tz - 0.01]], YELLOW, DEEP, sail());
    const dr: P2 = [top(0.45) - 0.05, z(0.45)];
    const dorsal = place(fin(dr, [[top(0.84) - 0.01, z(0.84)], [top(0.78) + 0.12, z(0.74)], [top(0.6) + 0.19, z(0.55)], [top(0.35) + 0.2, z(0.3)], [top(0.15) + 0.1, z(0.1)], [top(0.1) - 0.01, z(0.12)]], YELLOW, DEEP, 44, 0.85, sail()), dr, DX);
    const ar: P2 = [bot(0.4) + 0.05, z(0.4)];
    const anal = place(fin(ar, [[bot(0.62) + 0.01, z(0.62)], [bot(0.56) - 0.13, z(0.52)], [bot(0.35) - 0.17, z(0.3)], [bot(0.15) - 0.09, z(0.1)], [bot(0.1) + 0.01, z(0.13)]], YELLOW, DEEP, 40, 0.85, sail()), ar, -DX);
    const vr: P2 = [bot(0.7) + 0.03, z(0.7)];
    const ventrals = pelvicPair(vr, [[bot(0.75) + 0.01, z(0.75)], [bot(0.7) - 0.08, z(0.65)], [bot(0.62) - 0.09, z(0.59)], [bot(0.6) + 0.01, z(0.62)]], YELLOW, PALE, 16);
    return [tailFin, dorsal, anal, ...ventrals];
  },
};
