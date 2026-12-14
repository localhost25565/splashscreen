// Mandarinfish (Synchiropus splendidus), after photos: a small, scaleless, round-bodied dragonet with a broad head and
// big eyes set high, colored in wavy orange lines on bright blue with green-teal patches, each orange line edged
// darker. Big fan-shaped pelvic fins it props itself on, clear pectorals it hovers with, a rounded blue-and-orange
// tail, and long low second dorsal and anal fins. A male's first dorsal fin is a tall spiny sail; a female's is low.
import { MathUtils } from "three";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, tmpColor } from "#models/fish/kit";
import { valueNoise } from "#models/critters/kit";
import { seedSex } from "#config";

const sm = MathUtils.smoothstep;
const BLUE = 0x1d5fd2;
const TEAL = 0x1fb2a2;
const ORANGE = 0xf2701c;
const LINE = 0x0e2a6e;
const EDGE = 0x46d4ff;

/** the maze of wavy orange lines: 1 on a line, 0 between */
function lines(y: number, z: number, x: number) {
  const s = Math.sin(z * 30 + y * 16 + 8 * valueNoise(z * 6, y * 6, x * 6, 7) + 2.5 * valueNoise(z * 15, y * 15, x * 15, 9));
  return s;
}
function paintSkin(y: number, z: number, x: number, o: typeof tmpColor) {
  o.setHex(BLUE).lerp(tmpColor.setHex(TEAL), sm(valueNoise(z * 4 + 2, y * 4, x * 4, 3), 0.5, 0.75) * 0.7);
  const s = lines(y, z, x);
  o.lerp(tmpColor.setHex(LINE), (1 - sm(Math.abs(s - 0.42), 0.04, 0.16)) * 0.6);
  o.lerp(tmpColor.setHex(ORANGE), sm(s, 0.48, 0.66));
  return o;
}

function finShade(): FinShade {
  const s: FinShade = (y, z, u, ang, out) => {
    paintSkin(y, z, 0, out).lerp(tmpColor.setHex(BLUE), sm(u, 0.4, 0.8) * 0.3);
    out.lerp(tmpColor.setHex(ORANGE), (0.5 + 0.5 * Math.sin(ang * 18)) * sm(u, 0.2, 0.5) * 0.35);
    out.lerp(tmpColor.setHex(EDGE), sm(u, 0.82, 0.95));
  };
  s.rings = 10;
  return s;
}

function design(male: boolean): FishDesign {
  return {
    id: "mandarin",
    key: male ? "mandarin-m" : "mandarin-f",
    palette: { body: [BLUE, ORANGE], fin: [BLUE, EDGE] },
    profile: {
      len: 1,
      t: [0, 0.1, 0.3, 0.5, 0.7, 0.82, 0.92, 1],
      // a stout tube with a broad, flat-topped head
      h: [0.04, 0.06, 0.11, 0.14, 0.16, 0.155, 0.12, 0.05],
      w: [0.025, 0.035, 0.08, 0.11, 0.13, 0.135, 0.11, 0.04],
      y: [0, 0, 0, 0, 0, 0.01, 0, -0.02],
    },
    bodyRes: [130, 64, 0.4],
    eye: { r: 0.06, ring: 0xf2701c, t: 0.83, y: 0.62 },
    pectoral: { scale: 0.85, c0: 0x9fd8ff, c1: 0xe8f8ff },
    wave: { k: 3.2, front: 0.2, amp: 0.5 },

    bodyColor({ x, y, z }, o) {
      paintSkin(y, z, x, o);
    },

    fins({ top, bot, z, tz, tail, DX }) {
      const shade = finShade();
      const tailFin = tail([[0.05, tz - 0.01], [0.12, -0.58], [0.14, -0.68], [0.06, -0.74], [0.0, -0.75], [-0.06, -0.74], [-0.14, -0.68], [-0.12, -0.58], [-0.05, tz - 0.01]], BLUE, EDGE, shade);
      // first dorsal: a tall spiny sail in a male, low in a female
      const d1: P2 = [top(0.58) - 0.03, z(0.58)];
      const hi = male ? 0.3 : 0.1;
      const first = place(fin(d1, [[top(0.67) - 0.01, z(0.67)], [top(0.64) + hi, z(0.62)], [top(0.58) + hi * 0.8, z(0.54)], [top(0.53) + hi * 0.3, z(0.5)], [top(0.51) - 0.01, z(0.52)]], BLUE, EDGE, 24, 0.85, shade), d1, DX);
      const d2: P2 = [top(0.3) - 0.03, z(0.3)];
      const second = place(fin(d2, [[top(0.48) - 0.01, z(0.48)], [top(0.45) + 0.08, z(0.44)], [top(0.2) + 0.1, z(0.16)], [top(0.08) + 0.05, z(0.04)], [top(0.08) - 0.01, z(0.1)]], BLUE, EDGE, 32, 0.85, shade), d2, DX);
      const ar: P2 = [bot(0.3) + 0.03, z(0.3)];
      const anal = place(fin(ar, [[bot(0.46) + 0.01, z(0.46)], [bot(0.42) - 0.07, z(0.4)], [bot(0.18) - 0.08, z(0.14)], [bot(0.08) - 0.04, z(0.04)], [bot(0.08) + 0.01, z(0.1)]], BLUE, EDGE, 32, 0.85, shade), ar, -DX);
      // the big fan-shaped pelvic fins, splayed out below the chest to prop it up
      const pelvic = [1, -1].map((s) => {
        const vr: P2 = [bot(0.74) + 0.03, z(0.74)];
        const g = fin(vr, [[bot(0.78) + 0.01, z(0.78)], [bot(0.74) - 0.1, z(0.7)], [bot(0.66) - 0.13, z(0.6)], [bot(0.58) - 0.08, z(0.54)], [bot(0.6) + 0.01, z(0.62)]], ORANGE, EDGE, 24, 0.85, shade);
        return place(g, vr, s * 0.07, 0, s * 0.6);
      });
      return [tailFin, first, second, anal, ...pelvic];
    },
  };
}

const MALE = design(true);
const FEMALE = design(false);

/** a mandarin's design: a male (from its seed) has the tall first dorsal fin */
export const mandarinDesign = (seed = 0) => (seedSex(seed) === "m" ? MALE : FEMALE);
