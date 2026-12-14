// Royal gramma, after photos: a small, slim fish, vivid violet at the front blending through magenta into gold at
// the back, a thin dark line slanting through the eye, a black spot at the front of the long dorsal fin, and a
// rounded, slightly forked gold tail.
import { MathUtils } from "three";
import type { Color } from "three";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, tmpColor, pelvicPair } from "#models/fish/kit";

const sm = MathUtils.smoothstep;
const VIOLET = 0x7a2bd8;
const MAGENTA = 0xb0389a;
const GOLD = 0xf6b814;
const DARK = 0x150a1e;

/** violet → gold along the body (t 1 = nose), with a soft magenta blend */
function hue(t: number, o: Color) {
  const k = sm(t, 0.38, 0.55);
  o.setHex(GOLD).lerp(tmpColor.setHex(MAGENTA), sm(t, 0.36, 0.46)).lerp(tmpColor.setHex(VIOLET), k);
  return o;
}

function finShade(zOf: (t: number) => number, spot = false): FinShade {
  const s: FinShade = (y, z, u, ang, out) => {
    hue(z - zOf(0), out);
    out.multiplyScalar(0.94 + 0.06 * Math.sin(ang * 30));
    out.lerp(tmpColor.setHex(0xfff2c0), sm(u, 0.85, 1) * 0.3);
    if (spot) out.lerp(tmpColor.setHex(DARK), 1 - sm(Math.hypot((z - zOf(0.66)) * 1.4, y - 0.17) , 0.035, 0.05));
  };
  s.rings = 10;
  return s;
}

export const royalGramma: FishDesign = {
  id: "gramma",
  palette: { body: [VIOLET, GOLD], fin: [GOLD, 0xfff0b0] },
  profile: {
    len: 1,
    t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
    h: [0.05, 0.08, 0.14, 0.17, 0.155, 0.11, 0.045],
    w: [0.025, 0.04, 0.07, 0.082, 0.078, 0.06, 0.025],
  },
  bodyRes: [60, 24],
  eye: { r: 0.06, ring: 0xd8b030 },
  pectoral: { scale: 0.7, c0: 0xc890e8, c1: 0xf0e0f8 },

  bodyColor({ t, vy }, o) {
    hue(t, o);
    o.multiplyScalar(0.9 + 0.1 * sm(-vy, -0.8, 0.5));
    // a thin dark line slanting from the snout up through the eye toward the nape
    const line = vy - (0.25 + (t - 0.85) * 3.2);
    o.lerp(tmpColor.setHex(DARK), (1 - sm(Math.abs(line), 0.05, 0.12)) * sm(t, 0.8, 0.86) * (1 - sm(t, 0.97, 1)) * 0.85);
  },

  fins({ top, bot, z, tz, tail, DX }) {
    const tailFin = tail([[0.04, tz - 0.01], [0.1, -0.56], [0.14, -0.67], [0.09, -0.7], [0.0, -0.66], [-0.09, -0.7], [-0.14, -0.67], [-0.1, -0.56], [-0.04, tz - 0.01]], GOLD, 0xfff0b0, finShade(z));
    // one long dorsal from the nape to the tail root, black-spotted at the front
    const dr: P2 = [top(0.45) - 0.04, z(0.45)];
    const dorsal = place(fin(dr, [[top(0.76) - 0.01, z(0.76)], [top(0.7) + 0.06, z(0.7)], [top(0.55) + 0.07, z(0.55)], [top(0.35) + 0.09, z(0.32)], [top(0.18) + 0.08, z(0.14)], [top(0.14) - 0.01, z(0.16)]], GOLD, 0xfff0b0, 40, 0.85, finShade(z, true)), dr, DX);
    const ar: P2 = [bot(0.32) + 0.04, z(0.32)];
    const anal = place(fin(ar, [[bot(0.5) + 0.01, z(0.5)], [bot(0.44) - 0.07, z(0.42)], [bot(0.25) - 0.08, z(0.2)], [bot(0.15) - 0.02, z(0.14)], [bot(0.18) + 0.01, z(0.2)]], GOLD, 0xfff0b0, 24, 0.85, finShade(z)), ar, -DX);
    const vr: P2 = [bot(0.66) + 0.03, z(0.66)];
    const ventrals = pelvicPair(vr, [[bot(0.72) + 0.01, z(0.72)], [bot(0.66) - 0.12, z(0.6)], [bot(0.58) - 0.14, z(0.5)], [bot(0.56) + 0.01, z(0.56)]], VIOLET, 0xd8b0f0, 16);
    return [tailFin, dorsal, anal, ...ventrals];
  },
};
