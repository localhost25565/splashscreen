// Moorish idol (Zanclus cornutus), after photos: a very tall, flat disc with a long tube snout, banded in bold
// vertical stripes: a pale head with an orange saddle over the snout and a black tip, a black band through the eye,
// a white band fading to yellow, a broad black band across the rear body and on into the dorsal and anal fins, then a
// yellow tail base edged with a thin white line, and a black tail with a white rim. The dorsal fin rises into a tall
// sail whose front ray trails a long white streamer, curving back past the tail; small horns above the eyes.
import { MathUtils, Vector3 } from "three";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, tmpColor, pelvicPair } from "#models/fish/kit";
import { tube } from "#models/critters/kit";
import { plain, spike } from "./marineParts";

const sm = MathUtils.smoothstep;
const WHITE = 0xf4f2e8;
const YELLOW = 0xf6d22e;
const BLACK = 0x101012;
const ORANGE = 0xf08a24;

/** the banded color at a point along the body (t 0 tail → 1 snout) and height (vy -1 belly → 1 back) */
function bands(t: number, vy: number, o: typeof tmpColor) {
  const tt = t + 0.04 * vy; // the bands slant back a little toward the top
  const e = 0.012;
  // white head, white-to-yellow mid band, yellow tail base
  o.setHex(WHITE);
  o.lerp(tmpColor.setHex(YELLOW), sm(tt, 0.62, 0.5) * sm(vy, -0.6, 0.3) * 0.9 + (1 - sm(tt, 0.18, 0.2)));
  // the black band through the eye, and the broad one over the rear body
  const black = Math.max(sm(tt, 0.64 - e, 0.64 + e) * (1 - sm(tt, 0.775 - e, 0.775 + e)), sm(tt, 0.215 - e, 0.215 + e) * (1 - sm(tt, 0.445 - e, 0.445 + e)));
  o.lerp(tmpColor.setHex(BLACK), black);
  // a thin white line between the rear black band and the yellow tail base
  o.lerp(tmpColor.setHex(WHITE), (1 - sm(Math.abs(tt - 0.19), 0.006, 0.014)) * 0.9);
  // the tail base darkens into the black tail
  o.lerp(tmpColor.setHex(BLACK), 1 - sm(t, 0.03, 0.08));
  return o;
}

/** fins that carry the body's bands, with a pale rim */
function banded(zOf0: number): FinShade {
  const s: FinShade = (y, z, u, ang, out) => {
    bands(z - zOf0, Math.sign(y) * 0.5, out).multiplyScalar(0.94 + 0.06 * Math.sin(ang * 40));
    out.lerp(tmpColor.setHex(WHITE), sm(u, 0.86, 0.97) * 0.7);
  };
  s.rings = 14;
  return s;
}

export const moorishIdol: FishDesign = {
  id: "idol",
  palette: { body: [WHITE, BLACK], fin: [YELLOW, WHITE] },
  profile: {
    len: 1,
    t: [0, 0.08, 0.25, 0.45, 0.62, 0.74, 0.84, 0.92, 1],
    // a very tall disc, then a long tube snout
    h: [0.04, 0.07, 0.28, 0.4, 0.38, 0.27, 0.11, 0.045, 0.03],
    w: [0.012, 0.02, 0.04, 0.05, 0.048, 0.04, 0.026, 0.018, 0.014],
    y: [0, 0, 0, 0, 0, -0.01, -0.04, -0.05, -0.05],
  },
  bodyRes: [140, 72, 0.6],
  eye: { r: 0.042, t: 0.72, y: 0.22 },
  pectoral: { scale: 0.9, c0: 0xf4ecd0, c1: 0xffffff },
  wave: { k: 2.4, front: 0.1, amp: 0.6, start: 0.5 },

  bodyColor({ t, vy }, o) {
    bands(t, vy, o);
    // the orange saddle over the snout and its black tip
    o.lerp(tmpColor.setHex(ORANGE), sm(t, 0.8, 0.84) * (1 - sm(t, 0.92, 0.95)) * sm(vy, -0.1, 0.4));
    o.lerp(tmpColor.setHex(BLACK), sm(t, 0.95, 0.975));
  },

  fins({ top, bot, z, tz, tail, DX }) {
    const z0 = z(0); // a fin point's z back to t (len 1)
    const tailShade: FinShade = (_y, _z, u, ang, out) => {
      out.setHex(BLACK).lerp(tmpColor.setHex(0x2a2a2a), 0.5 + 0.5 * Math.sin(ang * 40));
      out.lerp(tmpColor.setHex(WHITE), sm(u, 0.82, 0.94));
    };
    tailShade.rings = 8;
    const tailFin = tail([[0.04, tz - 0.01], [0.11, -0.55], [0.17, -0.66], [0.1, -0.645], [0.0, -0.63], [-0.1, -0.645], [-0.17, -0.66], [-0.11, -0.55], [-0.04, tz - 0.01]], BLACK, WHITE, tailShade);
    // the tall dorsal sail; its peak carries on as the long streamer
    const dr: P2 = [top(0.5) - 0.05, z(0.5)];
    const apex: P2 = [top(0.58) + 0.42, z(0.5)];
    const dorsal = place(fin(dr, [[top(0.68) - 0.01, z(0.68)], [top(0.64) + 0.22, z(0.6)], apex, [top(0.5) + 0.3, z(0.42)], [top(0.35) + 0.14, z(0.3)], [top(0.18) + 0.07, z(0.16)], [top(0.14) - 0.01, z(0.18)]], WHITE, BLACK, 56, 0.85, banded(z0)), dr, DX);
    const streamer = tube([[0, apex[0] - 0.03, apex[1] + 0.01], [0, top(0.5) + 0.48, z(0.38)], [0, top(0.4) + 0.5, z(0.22)], [0, top(0.3) + 0.47, z(0.05)], [0, top(0.2) + 0.42, z(-0.1)]], 0.011, 0.004, WHITE, 6).map(plain);
    const ar: P2 = [bot(0.45) + 0.05, z(0.45)];
    const anal = place(fin(ar, [[bot(0.58) + 0.01, z(0.58)], [bot(0.52) - 0.22, z(0.46)], [bot(0.42) - 0.3, z(0.36)], [bot(0.3) - 0.16, z(0.24)], [bot(0.16) - 0.06, z(0.14)], [bot(0.13) + 0.01, z(0.16)]], WHITE, BLACK, 48, 0.85, banded(z0)), ar, -DX);
    const vr: P2 = [bot(0.66) + 0.03, z(0.66)];
    const ventrals = pelvicPair(vr, [[bot(0.68) + 0.01, z(0.68)], [bot(0.63) - 0.12, z(0.57)], [bot(0.57) - 0.12, z(0.52)], [bot(0.56) + 0.01, z(0.56)]], BLACK, 0x2a2a2a, 16);
    // two small horns in front of the eyes
    const horns = [1, -1].map((s) => spike(new Vector3(s * 0.02, top(0.76) - 0.012, z(0.76)), new Vector3(s * 0.4, 1, 0.5), 0.045, 0.012, 0x3a3a3a, BLACK, 0.4));
    return [tailFin, dorsal, ...streamer, anal, ...ventrals, ...horns];
  },
};
