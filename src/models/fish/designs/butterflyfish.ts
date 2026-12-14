// Yellow longnose butterflyfish (Forcipiger flavissimus), after photos: a tall, flat, bright yellow disc drawn out
// into a long, thin tweezer snout; the upper head is a black triangle from the nape down to the eye and along the top
// of the snout, the throat and lower snout silvery white; tall spiny dorsal and soft anal fins in yellow with a
// round black eye spot near the back of the anal fin, and a clear tail.
import { MathUtils } from "three";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, tmpColor, pelvicPair } from "#models/fish/kit";

const sm = MathUtils.smoothstep;
const YELLOW = 0xffd40e;
const BLACK = 0x15161a;
const WHITE = 0xeef0f0;
const CLEAR = 0xe8ecec;

function finShade(zOf: (t: number) => number, spot: number | null): FinShade {
  const s: FinShade = (y, z, u, ang, out) => {
    out.setHex(YELLOW).multiplyScalar(0.94 + 0.06 * Math.sin(ang * 40));
    out.lerp(tmpColor.setHex(0x3a6aa8), sm(u, 0.86, 0.96) * 0.6); // a thin blue-gray rim
    if (spot !== null) out.lerp(tmpColor.setHex(BLACK), 1 - sm(Math.hypot(z - zOf(0.12), y - spot), 0.028, 0.04));
  };
  s.rings = 12;
  return s;
}

export const butterflyfish: FishDesign = {
  id: "butterfly",
  palette: { body: [YELLOW, BLACK], fin: [YELLOW, CLEAR] },
  profile: {
    len: 1,
    t: [0, 0.08, 0.25, 0.45, 0.6, 0.7, 0.78, 0.88, 1],
    // a tall disc, then a long thin snout (about a quarter of the length)
    h: [0.045, 0.09, 0.27, 0.32, 0.27, 0.16, 0.055, 0.03, 0.018],
    w: [0.014, 0.022, 0.045, 0.055, 0.05, 0.038, 0.022, 0.016, 0.012],
    y: [0, 0, 0, 0, 0.01, 0.02, 0.03, 0.03, 0.03],
  },
  bodyRes: [100, 34],
  eye: { r: 0.042, t: 0.66, y: 0.35 },
  pectoral: { scale: 0.8, c0: 0xf4f0d8, c1: 0xffffff },
  wave: { k: 2.4, front: 0.1, amp: 0.6, start: 0.5 },

  bodyColor({ t, vy }, o) {
    o.setHex(YELLOW);
    // silvery white throat and lower snout
    o.lerp(tmpColor.setHex(WHITE), sm(t, 0.56, 0.66) * sm(-vy, -0.2, 0.25));
    // the black mask: a triangle from the nape down to the eye, running on along the top of the snout
    const edge = 0.15 + (t - 0.58) * 2.5;
    o.lerp(tmpColor.setHex(BLACK), sm(t, 0.56, 0.6) * sm(vy, Math.min(0.75, edge) - 0.05, Math.min(0.75, edge) + 0.05) * (t > 0.72 ? sm(vy, -0.05, 0.1) : 1));
  },

  fins({ top, bot, z, tz, tail, DX }) {
    const clear: FinShade = (_y, _z, u, ang, out) => { out.setHex(CLEAR).multiplyScalar(0.95 + 0.05 * Math.sin(ang * 40)); return 0.55 + 0.3 * (1 - u); };
    const tailFin = tail([[0.04, tz - 0.01], [0.1, -0.54], [0.13, -0.62], [0.06, -0.66], [0.0, -0.65], [-0.06, -0.66], [-0.13, -0.62], [-0.1, -0.54], [-0.04, tz - 0.01]], CLEAR, CLEAR, clear);
    const dr: P2 = [top(0.4) - 0.05, z(0.4)];
    const dorsal = place(fin(dr, [[top(0.62) - 0.01, z(0.62)], [top(0.58) + 0.14, z(0.58)], [top(0.45) + 0.17, z(0.43)], [top(0.25) + 0.15, z(0.2)], [top(0.1) + 0.07, z(0.06)], [top(0.08) - 0.01, z(0.1)]], YELLOW, CLEAR, 44, 0.85, finShade(z, null)), dr, DX);
    const ar: P2 = [bot(0.3) + 0.05, z(0.3)];
    const anal = place(fin(ar, [[bot(0.5) + 0.01, z(0.5)], [bot(0.44) - 0.08, z(0.42)], [bot(0.25) - 0.13, z(0.2)], [bot(0.1) - 0.07, z(0.06)], [bot(0.08) + 0.01, z(0.1)]], YELLOW, CLEAR, 40, 0.85, finShade(z, bot(0.12) - 0.07)), ar, -DX);
    const vr: P2 = [bot(0.55) + 0.03, z(0.55)];
    const ventrals = pelvicPair(vr, [[bot(0.6) + 0.01, z(0.6)], [bot(0.55) - 0.11, z(0.5)], [bot(0.47) - 0.12, z(0.44)], [bot(0.46) + 0.01, z(0.48)]], YELLOW, 0xfff4b0, 16);
    return [tailFin, dorsal, anal, ...ventrals];
  },
};
