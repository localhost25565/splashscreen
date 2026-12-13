// Bluestreak cleaner wrasse (Labroides dimidiatus), after photos: a slim, cigar-shaped fish with a pointed snout; a
// black stripe runs from the snout through the eye to the tail tip, widening toward the back; above it pale
// yellow-white at the head turning electric blue toward the tail; a white belly; the tail fan blue with the stripe
// running through its middle.
import { Color, MathUtils } from "three";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, tmpColor } from "#models/fish/kit";

const sm = MathUtils.smoothstep;
const BLUE = 0x2c7cf0;
const PALE = 0xf2ecd2;
const BLACK = 0x101218;
const WHITE = 0xf7f8f6;
const _blue = new Color();

/** the stripe's half-width, in body half-heights: thin at the snout, broad at the tail */
const stripeW = (t: number) => 0.14 + 0.36 * (1 - t);
// blue at the back (t 0) shading to pale at the head (t 1); smoothstep needs its edges in rising order
const skin = (t: number) => tmpColor.setHex(PALE).lerp(_blue.setHex(BLUE), 1 - sm(t, 0.35, 0.75));

function finShade(): FinShade {
  const s: FinShade = (_y, _z, u, ang, out) => {
    out.setHex(BLUE).multiplyScalar(0.92 + 0.08 * Math.sin(ang * 30));
    out.lerp(_blue.setHex(BLACK), sm(u, 0.5, 0.8) * 0.6);
    return 0.85;
  };
  s.rings = 6;
  return s;
}

export const cleanerWrasse: FishDesign = {
  id: "wrasse",
  palette: { body: [BLUE, BLACK], fin: [BLUE, BLACK] },
  profile: {
    len: 1,
    t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
    h: [0.04, 0.06, 0.1, 0.115, 0.105, 0.07, 0.025],
    w: [0.02, 0.035, 0.06, 0.07, 0.066, 0.048, 0.018],
  },
  bodyRes: [60, 24],
  eye: { r: 0.042, ring: 0xd0d8e0, t: 0.87, y: 0.05 },
  pectoral: { scale: 0.65, c0: 0xdde8f0, c1: 0xffffff },
  wave: { k: 3.6, front: 0.2, amp: 1 },

  bodyColor({ t, vy }, o) {
    o.copy(skin(t));
    o.lerp(tmpColor.setHex(WHITE), sm(-vy, 0.35, 0.7));
    o.lerp(tmpColor.setHex(BLACK), 1 - sm(Math.abs(vy - 0.02), stripeW(t) - 0.05, stripeW(t) + 0.03));
  },

  fins({ top, bot, z, tz, tail, DX }) {
    const tailShade: FinShade = (y, _z, _u, ang, out) => {
      out.setHex(BLUE).multiplyScalar(0.94 + 0.06 * Math.sin(ang * 30));
      out.lerp(_blue.setHex(BLACK), 1 - sm(Math.abs(y), 0.025, 0.045));
    };
    tailShade.rings = 8;
    const tailFin = tail([[0.04, tz - 0.01], [0.08, -0.56], [0.1, -0.64], [0.05, -0.67], [0.0, -0.66], [-0.05, -0.67], [-0.1, -0.64], [-0.08, -0.56], [-0.04, tz - 0.01]], BLUE, BLACK, tailShade);
    const dr: P2 = [top(0.45) - 0.03, z(0.45)];
    const dorsal = place(fin(dr, [[top(0.75) - 0.01, z(0.75)], [top(0.7) + 0.04, z(0.7)], [top(0.4) + 0.05, z(0.38)], [top(0.15) + 0.05, z(0.12)], [top(0.1) - 0.01, z(0.14)]], BLUE, BLACK, 40, 0.85, finShade()), dr, DX);
    const ar: P2 = [bot(0.3) + 0.03, z(0.3)];
    const anal = place(fin(ar, [[bot(0.5) + 0.01, z(0.5)], [bot(0.45) - 0.04, z(0.44)], [bot(0.2) - 0.05, z(0.16)], [bot(0.1) - 0.01, z(0.1)], [bot(0.14) + 0.01, z(0.16)]], BLUE, BLACK, 30, 0.85, finShade()), ar, -DX);
    return [tailFin, dorsal, anal];
  },
};
