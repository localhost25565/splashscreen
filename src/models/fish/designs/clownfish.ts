// Ocellaris clownfish, after photos: a stout, round-nosed orange fish with three white bands thinly edged in black
// (one curving behind the eye, a middle one with a forward bulge, a narrow one across the tail root), rounded fins
// with thin black rims, and a notched dorsal. Comes in orange, black (Darwin) and snowflake (merged white blotches).
import { MathUtils } from "three";
import type { Color } from "three";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, tmpColor, pelvicPair } from "#models/fish/kit";

const sm = MathUtils.smoothstep;
const WHITE = 0xfbfaf4;
const RIM = 0x15100c;

interface ClownLook { id: string; body: number; face: number; fin: number; snow: number }
const LOOKS: Record<string, ClownLook> = {
  orange: { id: "orange", body: 0xf2650e, face: 0xf47a1c, fin: 0xf37a18, snow: 0 },
  black: { id: "black", body: 0x1c1512, face: 0xe0601a, fin: 0x241a14, snow: 0 },
  snowflake: { id: "snowflake", body: 0xf2650e, face: 0xf47a1c, fin: 0xf37a18, snow: 1 },
};

/** wobbly blotch noise for the snowflake's merged bands */
const wob = (vy: number, t: number) => Math.sin(vy * 7 + t * 23) * 0.5 + Math.sin(vy * 13 - t * 11 + 1.7) * 0.5;

/** how white a body spot is (0..1) and how close to a band's edge (for the black rim) */
function bands(t: number, vy: number, snow: number): [number, number] {
  // [center, half-width]: behind the eye (curving back toward the throat), mid body (bulging forward), tail root
  const c = [0.765 + 0.03 * (vy * vy) - 0.02 * vy, 0.47 + 0.08 * (1 - Math.abs(vy)), 0.09];
  const hw = [0.045, 0.05, 0.022].map((w) => w * (1 + snow * (1.2 + 0.9 * wob(vy, t))));
  let white = 0, rim = 0;
  // edges a little wider than the body's ring spacing (bodyRes), so they paint as clean curves, not stair steps
  for (let i = 0; i < 3; i++) {
    const d = Math.abs(t - c[i]) - hw[i];
    white = Math.max(white, 1 - sm(d, -0.008, 0.002));
    rim = Math.max(rim, 1 - sm(Math.abs(d - 0.01), 0.004, 0.011));
  }
  return [white, rim];
}

function finShade(look: ClownLook, white = false): FinShade {
  const s: FinShade = (_y, _z, u, ang, out: Color) => {
    out.setHex(look.fin);
    if (white) out.lerp(tmpColor.setHex(WHITE), 0.85 * (1 - sm(u, 0.3, 0.5)));
    out.multiplyScalar(0.95 + 0.05 * Math.sin(ang * 34));
    out.lerp(tmpColor.setHex(RIM), sm(u, 0.8, 0.93));
  };
  s.rings = 8;
  return s;
}

export function clownDesign(variant?: string): FishDesign {
  const look = LOOKS[variant ?? "orange"] ?? LOOKS.orange;
  return {
    id: "clown",
    key: `clown-${look.id}`,
    palette: { body: [look.body, WHITE], fin: [look.fin, RIM] },
    profile: {
      len: 1,
      t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
      h: [0.065, 0.11, 0.2, 0.245, 0.215, 0.15, 0.06],
      w: [0.03, 0.05, 0.095, 0.115, 0.105, 0.08, 0.035],
      y: [0, 0, 0, 0, 0, -0.01, -0.02],
    },
    bodyRes: [120, 52, 0.6],
    eye: { r: 0.058, ring: 0xe8a040 },
    pectoral: { scale: 0.8, c0: look.fin, c1: look.id === "black" ? 0xe0601a : 0xf4902a },
    // a short, quick, waddling beat
    wave: { k: 3, front: 0.3, amp: 1.1 },

    bodyColor({ t, vy }, o) {
      o.setHex(look.body);
      o.lerp(tmpColor.setHex(look.face), sm(t, 0.82, 0.92));
      o.multiplyScalar(0.92 + 0.08 * sm(-vy, -0.6, 0.6)); // a touch deeper on the back
      const [w, r] = bands(t, vy, look.snow);
      o.lerp(tmpColor.setHex(RIM), r * 0.9);
      o.lerp(tmpColor.setHex(WHITE), w);
    },

    fins({ top, bot, z, tz, tail, DX }) {
      const tailFin = tail([[0.05, tz - 0.01], [0.13, -0.56], [0.17, -0.66], [0.12, -0.73], [0.0, -0.75], [-0.12, -0.73], [-0.17, -0.66], [-0.13, -0.56], [-0.05, tz - 0.01]], look.fin, RIM, finShade(look));
      // spiny dorsal (low, notched) running into a taller, rounded soft dorsal
      const dr: P2 = [top(0.5) - 0.04, z(0.5)];
      const dorsal = place(fin(dr, [[top(0.74) - 0.01, z(0.74)], [top(0.68) + 0.08, z(0.68)], [top(0.6) + 0.06, z(0.6)], [top(0.54) + 0.04, z(0.53)], [top(0.44) + 0.12, z(0.42)], [top(0.3) + 0.13, z(0.28)], [top(0.2) + 0.04, z(0.18)], [top(0.2) - 0.01, z(0.22)]], look.fin, RIM, 40, 0.85, finShade(look)), dr, DX);
      const ar: P2 = [bot(0.36) + 0.04, z(0.36)];
      const anal = place(fin(ar, [[bot(0.48) + 0.01, z(0.48)], [bot(0.4) - 0.1, z(0.38)], [bot(0.28) - 0.12, z(0.26)], [bot(0.2) - 0.03, z(0.19)], [bot(0.22) + 0.01, z(0.24)]], look.fin, RIM, 24, 0.85, finShade(look)), ar, -DX);
      const vr: P2 = [bot(0.64) + 0.03, z(0.64)];
      const ventrals = pelvicPair(vr, [[bot(0.7) + 0.01, z(0.7)], [bot(0.64) - 0.09, z(0.6)], [bot(0.56) - 0.11, z(0.52)], [bot(0.54) + 0.01, z(0.56)]], look.fin, RIM, 16, 0.85, finShade(look));
      return [tailFin, dorsal, anal, ...ventrals];
    },
  };
}
