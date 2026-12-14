// Red lionfish (Pterois volitans), after photos: a long body banded in many maroon-red and cream stripes, slanting on
// the head; huge, feathery, fan-shaped pectoral fins held spread like wings, banded too, with free ray tips; a tall
// crown of separate venomous dorsal spines with frilly webbing; clear soft dorsal, anal and tail fins dotted with
// dark spots; and small leafy tentacles over the eyes.
import { MathUtils, Vector3 } from "three";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, fringe, place, sample, tmpColor, pelvicPair } from "#models/fish/kit";
import { spike } from "./marineParts";

const sm = MathUtils.smoothstep;
const CREAM = 0xf6e8d6;
const RED = 0x7e1e12;
const CLEAR = 0xf2ece6;

const PROFILE = {
  len: 1,
  t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
  h: [0.05, 0.08, 0.15, 0.19, 0.185, 0.13, 0.055],
  w: [0.025, 0.04, 0.075, 0.095, 0.09, 0.068, 0.03],
  y: [0, 0, 0, 0, 0, -0.01, -0.025],
};

/** red stripes along the body: wide and narrow alternating, slanting forward toward the head */
function stripe(t: number, vy: number) {
  const s = t * 26 + vy * (t > 0.75 ? 2.5 : 0.8);
  const k = Math.abs(Math.sin(s * Math.PI * 0.5)) ;
  const wide = Math.floor(s) % 2 === 0;
  return sm(k, wide ? 0.55 : 0.8, wide ? 0.7 : 0.92);
}

/** banded rays for the fans and spines: concentric stripes out from the root */
function banded(rays: number, alpha = 0.85): FinShade {
  const s: FinShade = (_y, _z, u, ang, out) => {
    out.setHex(CREAM).lerp(tmpColor.setHex(RED), sm(Math.sin(u * 22), -0.1, 0.4) * 0.9);
    const ray = Math.abs(Math.sin(ang * rays));
    out.lerp(tmpColor.setHex(0xffffff), (1 - sm(ray, 0.0, 0.2)) * 0.25);
    // the web between the rays is thinner and clearer than the rays themselves
    return alpha * (0.55 + 0.45 * sm(ray, 0.4, 0.9)) * (1 - 0.4 * sm(u, 0.85, 1));
  };
  s.rings = 9;
  return s;
}

function spotted(): FinShade {
  const s: FinShade = (y, z, u, _a, out) => {
    out.setHex(CLEAR);
    const d = Math.abs(Math.sin(y * 70) * Math.sin(z * 64 + y * 9));
    out.lerp(tmpColor.setHex(0x3a1a12), sm(d, 0.82, 0.92));
    return 0.6 + 0.3 * (1 - u);
  };
  s.rings = 10;
  return s;
}

export const lionfish: FishDesign = {
  id: "lionfish",
  palette: { body: [CREAM, RED], fin: [CREAM, RED] },
  profile: PROFILE,
  bodyRes: [170, 40, 0.5],
  eye: { r: 0.05, ring: 0x9a3020, t: 0.86, y: 0.42 },
  pectoral: { scale: 0.45, c0: CREAM, c1: CLEAR },
  // a slow, gliding swimmer: the tail does little and the body stays fairly straight
  wave: { k: 2.4, front: 0.08, amp: 0.55, start: 0.2 },

  bodyColor({ t, vy }, o) {
    o.setHex(CREAM).lerp(tmpColor.setHex(RED), stripe(t, vy) * (0.95 - 0.35 * sm(-vy, 0.4, 0.95)));
    o.multiplyScalar(0.92 + 0.08 * sm(-vy, -0.4, 0.6));
  },

  fins({ top, bot, z, tz, tail, DX }) {
    const tailFin = tail([[0.05, tz - 0.01], [0.1, -0.55], [0.13, -0.66], [0.07, -0.72], [0.0, -0.73], [-0.07, -0.72], [-0.13, -0.66], [-0.1, -0.55], [-0.05, tz - 0.01]], CLEAR, CLEAR, spotted());
    // the crown: tall separate spines joined low down by frilly webbing
    const dr: P2 = [top(0.6) - 0.04, z(0.6)];
    const crown: P2[] = [[top(0.86) - 0.01, z(0.86)], [top(0.82) + 0.34, z(0.8)], [top(0.68) + 0.48, z(0.6)], [top(0.5) + 0.4, z(0.42)], [top(0.38) + 0.14, z(0.36)], [top(0.36) - 0.01, z(0.38)]];
    const spines = place(fin(dr, fringe(dr, crown, 12, 0.6), CREAM, RED, 64, 0.85, banded(0, 1)), dr, DX);
    const sr: P2 = [top(0.25) - 0.04, z(0.25)];
    const soft = place(fin(sr, [[top(0.38) - 0.01, z(0.38)], [top(0.34) + 0.12, z(0.33)], [top(0.2) + 0.14, z(0.18)], [top(0.08) + 0.06, z(0.06)], [top(0.07) - 0.01, z(0.1)]], CLEAR, CLEAR, 30, 0.85, spotted()), sr, DX);
    const ar: P2 = [bot(0.25) + 0.04, z(0.25)];
    const anal = place(fin(ar, [[bot(0.4) + 0.01, z(0.4)], [bot(0.34) - 0.12, z(0.32)], [bot(0.2) - 0.14, z(0.18)], [bot(0.08) - 0.05, z(0.07)], [bot(0.08) + 0.01, z(0.1)]], CLEAR, CLEAR, 30, 0.85, spotted()), ar, -DX);
    // the fans: big feathery pectorals spread out and down like wings, with free ray tips
    const pt = 0.66, w = sample(PROFILE.w, PROFILE.t, pt);
    const fanOutline: P2[] = [[0.03, 0.03], [0.05, -0.12], [0.02, -0.36], [-0.12, -0.56], [-0.32, -0.6], [-0.48, -0.44], [-0.52, -0.2], [-0.4, -0.02], [-0.06, 0.03]];
    const fans = [1, -1].map((side) => {
      const r: P2 = [0, 0];
      const g = fin(r, fringe(r, fanOutline, 13, 0.32), CREAM, RED, 64, 0.85, banded(13, 0.9));
      g.rotateX(-0.25);
      g.rotateZ(side * 0.75);
      g.translate(side * w * 0.7, bot(pt) * 0.35, z(pt));
      return g;
    });
    // pelvic fins: small banded fans under the chest
    const vr: P2 = [bot(0.62) + 0.03, z(0.62)];
    const ventrals = pelvicPair(vr, [[bot(0.68) + 0.01, z(0.68)], [bot(0.62) - 0.16, z(0.56)], [bot(0.5) - 0.2, z(0.44)], [bot(0.48) + 0.01, z(0.5)]], RED, CREAM, 20, 0.85, banded(6));
    // small leafy tentacles over the eyes, and a pair on the chin
    const half = PROFILE.len / 2, et = 0.86, hh = sample(PROFILE.h, PROFILE.t, et), ww = sample(PROFILE.w, PROFILE.t, et);
    const ez = -half + et * PROFILE.len;
    const tent = [1, -1].flatMap((side) => [
      spike(new Vector3(side * ww * 0.5, hh * 0.82, ez), new Vector3(side * 0.2, 1, 0.25), 0.09, 0.01, RED, CREAM, 0.3, 5),
      spike(new Vector3(side * 0.012, -0.05, half - 0.03), new Vector3(side * 0.2, -1, 0.2), 0.045, 0.007, CREAM, RED, 0.3, 4),
    ]);
    return [tailFin, spines, soft, anal, ...fans, ...ventrals, ...tent];
  },
};
