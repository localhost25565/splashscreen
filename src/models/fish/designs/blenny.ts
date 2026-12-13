// Bicolor blenny, after photos: a long, soft, rounded little fish with a blunt, steep face, big eyes set high, a
// tiny fringed cirrus over each eye, dark slate-blue in front and orange behind, a long low dorsal and a rounded tail.
import { MathUtils, Vector3 } from "three";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, sample, tmpColor } from "#models/fish/kit";
import { spike } from "./marineParts";

const sm = MathUtils.smoothstep;
const NAVY = 0x283157;
const ORANGE = 0xf08a1c;
const PALE = 0xe9e2d4;
const split = (t: number) => sm(t, 0.46, 0.56);

const PROFILE = {
  len: 1,
  t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
  h: [0.045, 0.065, 0.1, 0.115, 0.12, 0.11, 0.07],
  w: [0.025, 0.04, 0.07, 0.085, 0.09, 0.08, 0.05],
  y: [0, 0, 0, 0, 0, 0.005, -0.01],
};

function finShade(zOf: (t: number) => number): FinShade {
  const s: FinShade = (_y, z, u, ang, out) => {
    out.setHex(ORANGE).lerp(tmpColor.setHex(NAVY), split(z - zOf(0)));
    out.multiplyScalar(0.92 + 0.08 * Math.sin(ang * 36));
    out.lerp(tmpColor.setHex(0xfff4dc), sm(u, 0.85, 1) * 0.25);
  };
  s.rings = 8;
  return s;
}

export const blenny: FishDesign = {
  id: "blenny",
  palette: { body: [NAVY, ORANGE], fin: [ORANGE, 0xffd090] },
  profile: PROFILE,
  bodyRes: [60, 24],
  eye: { r: 0.05, ring: 0xd8c070, t: 0.89, y: 0.55 },
  pectoral: { scale: 0.85, c0: 0x8a6a50, c1: 0xe8c8a0 },
  wave: { k: 4, front: 0.15, amp: 1.2, start: 0.25 },

  bodyColor({ t, vy }, o) {
    o.setHex(ORANGE).lerp(tmpColor.setHex(NAVY), split(t));
    // a paler throat and lips
    o.lerp(tmpColor.setHex(PALE), sm(-vy, 0.45, 0.95) * sm(t, 0.82, 0.92) * 0.55);
  },
  // a blunt, steep face: the top of the snout pushed back so the head ends in a rounded wall, the mouth low
  sculpt(p, t, ring) {
    p.z -= 0.035 * sm(t, 0.9, 1) * sm(ring, -0.2, 0.8);
  },

  fins({ top, bot, z, tz, tail, DX }) {
    const tailFin = tail([[0.04, tz - 0.01], [0.09, -0.55], [0.1, -0.64], [0.05, -0.69], [0.0, -0.7], [-0.05, -0.69], [-0.1, -0.64], [-0.09, -0.55], [-0.04, tz - 0.01]], ORANGE, 0xffd090);
    const dr: P2 = [top(0.45) - 0.03, z(0.45)];
    const dorsal = place(fin(dr, [[top(0.82) - 0.01, z(0.82)], [top(0.78) + 0.05, z(0.78)], [top(0.6) + 0.05, z(0.6)], [top(0.35) + 0.06, z(0.33)], [top(0.12) + 0.05, z(0.1)], [top(0.08) - 0.01, z(0.12)]], ORANGE, NAVY, 48, 0.85, finShade(z)), dr, DX);
    const ar: P2 = [bot(0.35) + 0.03, z(0.35)];
    const anal = place(fin(ar, [[bot(0.6) + 0.01, z(0.6)], [bot(0.55) - 0.05, z(0.54)], [bot(0.25) - 0.05, z(0.2)], [bot(0.1) - 0.01, z(0.1)], [bot(0.14) + 0.01, z(0.16)]], ORANGE, NAVY, 36, 0.85, finShade(z)), ar, -DX);
    // two tiny fringed cirri over the eyes
    const half = PROFILE.len / 2, et = 0.9;
    const ez = -half + et * PROFILE.len - 0.035 * 0.5;
    const hh = sample(PROFILE.h, PROFILE.t, et), ww = sample(PROFILE.w, PROFILE.t, et);
    const cirri = [1, -1].flatMap((side) => [0, 1].map((k) => spike(new Vector3(side * ww * 0.45, hh * 0.86, ez - 0.01 + k * 0.012), new Vector3(side * 0.3, 1, 0.15 - k * 0.3), 0.045, 0.006, NAVY, 0xd0d4e0, 0.35, 4)));
    return [tailFin, dorsal, anal, ...cirri];
  },
};
