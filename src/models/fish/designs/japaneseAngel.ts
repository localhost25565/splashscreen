// Japanese angelfish (Centropyge interrupta), after photos: a small, oval dwarf angel whose head and front body are
// bright orange, giving way behind the pectoral fin to deep blue-violet sprinkled with small electric-blue spots; the
// long soft dorsal and anal fins are blue-violet with bright blue edges and trail back in rounded lobes, and the
// rounded tail is orange-yellow.
import { MathUtils } from "three";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, tmpColor, pelvicPair } from "#models/fish/kit";
import { valueNoise } from "#models/critters/kit";

const sm = MathUtils.smoothstep;
const ORANGE = 0xf2841c;
const GOLD = 0xf6b22c;
const VIOLET = 0x2c2c88;
const DEEP = 0x1c1a5e;
const SPOT = 0x56c4ff;
const EDGE = 0x46d0ff;

/** how orange (vs blue) the body is: the orange reaches further back along the top */
const front = (t: number, vy: number) => sm(t + 0.1 * vy, 0.4, 0.58);

function violetFin(zOf0: number): FinShade {
  const s: FinShade = (y, z, u, ang, out) => {
    out.setHex(VIOLET).lerp(tmpColor.setHex(DEEP), sm(u, 0.2, 0.7) * 0.5);
    out.lerp(tmpColor.setHex(SPOT), (0.5 + 0.5 * Math.sin(ang * 34)) * sm(u, 0.3, 0.6) * 0.25);
    // the fin's front, over the orange head, is orange too
    out.lerp(tmpColor.setHex(ORANGE), front(z - zOf0, Math.sign(y)) * (1 - sm(u, 0.5, 0.8)));
    out.lerp(tmpColor.setHex(EDGE), sm(u, 0.8, 0.93));
  };
  s.rings = 10;
  return s;
}

export const japaneseAngel: FishDesign = {
  id: "japaneseAngel",
  palette: { body: [ORANGE, VIOLET], fin: [VIOLET, EDGE] },
  profile: {
    len: 1,
    t: [0, 0.1, 0.3, 0.5, 0.7, 0.85, 0.95, 1],
    h: [0.05, 0.1, 0.26, 0.31, 0.28, 0.19, 0.09, 0.04],
    w: [0.018, 0.03, 0.06, 0.07, 0.065, 0.05, 0.03, 0.014],
    y: [0, 0, 0, 0, 0, -0.01, -0.02, -0.02],
  },
  bodyRes: [110, 96, 0.4],
  eye: { r: 0.05, ring: 0x3050c0, t: 0.84, y: 0.3 },
  pectoral: { scale: 0.9, c0: GOLD, c1: 0xffe2a0 },
  wave: { k: 2.8, front: 0.15, amp: 0.75 },

  bodyColor({ t, vy, x, y, z }, o) {
    o.setHex(VIOLET).lerp(tmpColor.setHex(DEEP), sm(vy, 0.2, 1) * 0.4);
    // small electric-blue spots over the blue part (the peaks of smooth noise, so each is a soft round dot)
    o.lerp(tmpColor.setHex(SPOT), sm(valueNoise(x * 36, y * 36, z * 36, 5), 0.77, 0.86) * 0.85);
    o.lerp(tmpColor.setHex(ORANGE), front(t, vy));
    o.lerp(tmpColor.setHex(GOLD), front(t, vy) * sm(-vy, 0.2, 0.9) * 0.4);
    // the orange tail color spills onto the tail base
    o.lerp(tmpColor.setHex(GOLD), 1 - sm(t, 0.04, 0.1));
  },

  fins({ top, bot, z, tz, tail, DX }) {
    const z0 = z(0);
    const tailShade: FinShade = (_y, _z, u, ang, out) => {
      out.setHex(GOLD).multiplyScalar(0.93 + 0.07 * Math.sin(ang * 40));
      out.lerp(tmpColor.setHex(0xffd870), sm(u, 0.8, 1) * 0.5);
    };
    tailShade.rings = 6;
    const tailFin = tail([[0.05, tz - 0.01], [0.11, -0.6], [0.12, -0.68], [0.05, -0.72], [0.0, -0.725], [-0.05, -0.72], [-0.12, -0.68], [-0.11, -0.6], [-0.05, tz - 0.01]], GOLD, 0xffd870, tailShade);
    const dr: P2 = [top(0.4) - 0.05, z(0.4)];
    const dorsal = place(fin(dr, [[top(0.74) - 0.01, z(0.74)], [top(0.7) + 0.06, z(0.68)], [top(0.45) + 0.09, z(0.42)], [top(0.2) + 0.12, z(0.12)], [top(0.08) + 0.06, z(-0.03)], [top(0.08) - 0.01, z(0.1)]], VIOLET, EDGE, 48, 0.85, violetFin(z0)), dr, DX);
    const ar: P2 = [bot(0.35) + 0.05, z(0.35)];
    const anal = place(fin(ar, [[bot(0.52) + 0.01, z(0.52)], [bot(0.46) - 0.08, z(0.43)], [bot(0.2) - 0.12, z(0.12)], [bot(0.08) - 0.06, z(-0.03)], [bot(0.08) + 0.01, z(0.1)]], VIOLET, EDGE, 40, 0.85, violetFin(z0)), ar, -DX);
    const vr: P2 = [bot(0.68) + 0.03, z(0.68)];
    const ventrals = pelvicPair(vr, [[bot(0.72) + 0.01, z(0.72)], [bot(0.67) - 0.1, z(0.6)], [bot(0.6) - 0.1, z(0.55)], [bot(0.58) + 0.01, z(0.6)]], ORANGE, EDGE, 16);
    return [tailFin, dorsal, anal, ...ventrals];
  },
};
