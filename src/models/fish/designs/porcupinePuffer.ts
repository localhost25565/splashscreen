// Porcupine pufferfish (Diodon holocanthus), after photos: a stout, round-headed, tan body with a white belly, big
// bulging eyes, a blunt beak of a mouth, dark brown spots over the back and flanks with a few darker saddles, and
// long spines folded back flat against the skin all over. Small, rounded, fluttering fins set far back.
// When frightened it gulps water and swells into a ball (see the PorcupinePuffer class).
import { MathUtils, Vector3 } from "three";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, sample, tmpColor } from "#models/fish/kit";
import { spike } from "./marineParts";

const sm = MathUtils.smoothstep;
const TAN = 0xc9b486;
const OLIVE = 0x8f7f55;
const BELLY = 0xf4f1e6;
const SPOT = 0x3c2a1a;

const PROFILE = {
  len: 1,
  t: [0, 0.1, 0.3, 0.55, 0.78, 0.92, 1],
  h: [0.06, 0.1, 0.22, 0.28, 0.28, 0.22, 0.11],
  w: [0.04, 0.07, 0.2, 0.25, 0.24, 0.18, 0.08],
  y: [0, 0, 0, 0, 0, -0.01, -0.03],
};

function hash(i: number, j: number) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** round dark spots on a jittered grid over the back and flanks (distances on the skin: angle × the body's half-width) */
function spots(t: number, a: number) {
  const gi = t / 0.07, gj = a / 0.28;
  let best = 9;
  for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
    const i = Math.floor(gi) + di, j = Math.floor(gj) + dj;
    const cx = i + 0.2 + 0.6 * hash(i, j), cy = j + 0.2 + 0.6 * hash(j, i + 5);
    best = Math.min(best, Math.hypot((gi - cx) * 0.07, (gj - cy) * 0.28 * 0.22));
  }
  // big enough, and soft enough at the rim, to paint round on the body's vertices
  return 1 - sm(best, 0.012, 0.021);
}

function finShade(): FinShade {
  const s: FinShade = (_y, _z, u, ang, out) => { out.setHex(0xd8c8a0).multiplyScalar(0.92 + 0.08 * Math.sin(ang * 30)); return 0.75 + 0.25 * (1 - u); };
  s.rings = 4;
  return s;
}

export const porcupinePuffer: FishDesign = {
  id: "puffer",
  palette: { body: [TAN, SPOT], fin: [0xd8c8a0, 0xf0e8d0] },
  profile: PROFILE,
  bodyRes: [100, 80, 0.4],
  eye: { r: 0.085, ring: 0x5a6430, t: 0.84, y: 0.42 },
  pectoral: { scale: 1.1, c0: 0xd8c8a0, c1: 0xf4ecd8 },
  wave: { k: 3, front: 0.05, amp: 0.45, start: 0.15 },

  bodyColor({ t, vy, x }, o) {
    o.setHex(TAN).lerp(tmpColor.setHex(OLIVE), sm(vy, 0.3, 0.95) * 0.5);
    // a few dark saddles over the back: behind the head, mid back and before the tail, and a bar under the eye
    const sad = Math.max(...[0.72, 0.48, 0.24].map((c) => 1 - sm(Math.abs(t - c), 0.04, 0.07)));
    o.lerp(tmpColor.setHex(OLIVE).multiplyScalar(0.6), sad * sm(vy, 0.35, 0.7) * 0.7);
    o.lerp(tmpColor.setHex(SPOT), (1 - sm(Math.abs(t - 0.82), 0.02, 0.04)) * sm(-vy, -0.1, 0.25) * (1 - sm(-vy, 0.55, 0.7)) * 0.75);
    const a = Math.atan2(vy, Math.sign(x || 1) * Math.sqrt(Math.max(0, 1 - vy * vy)));
    o.lerp(tmpColor.setHex(SPOT), spots(t, a + (x < 0 ? 3 : 0)) * (1 - sm(-vy, 0.15, 0.5)) * sm(t, 0.08, 0.18) * 0.9);
    o.lerp(tmpColor.setHex(BELLY), sm(-vy, 0.2, 0.55));
    // the beak: a pale, horny ring at the very front
    o.lerp(tmpColor.setHex(0xe8dcc0), sm(t, 0.975, 0.995));
  },
  // a blunt, rounded head: the snout pulled back a little so it ends in a broad beak
  sculpt(p, t) {
    p.z -= 0.02 * sm(t, 0.94, 1);
  },

  fins({ top, bot, z, tz, tail }) {
    const tailFin = tail([[0.05, tz - 0.01], [0.1, -0.56], [0.1, -0.64], [0.05, -0.68], [0.0, -0.69], [-0.05, -0.68], [-0.1, -0.64], [-0.1, -0.56], [-0.05, tz - 0.01]], 0xd8c8a0, 0xf0e8d0, finShade());
    const dr: P2 = [top(0.2) - 0.04, z(0.2)];
    const dorsal = place(fin(dr, [[top(0.3) - 0.01, z(0.3)], [top(0.25) + 0.08, z(0.22)], [top(0.15) + 0.09, z(0.12)], [top(0.1) + 0.02, z(0.07)], [top(0.1) - 0.02, z(0.1)]], 0xd8c8a0, 0xf0e8d0, 20, 0.85, finShade()), dr, 0.004);
    const ar: P2 = [bot(0.2) + 0.04, z(0.2)];
    const anal = place(fin(ar, [[bot(0.3) + 0.01, z(0.3)], [bot(0.25) - 0.08, z(0.22)], [bot(0.15) - 0.09, z(0.12)], [bot(0.1) - 0.02, z(0.07)], [bot(0.1) + 0.02, z(0.1)]], 0xd8c8a0, 0xf0e8d0, 20, 0.85, finShade()), ar, -0.004);
    // spines folded back flat: rings around the body, the base sunk into the skin, pointing back and a little out
    const spines = [];
    const half = PROFILE.len / 2;
    for (let i = 0; i < 9; i++) {
      const t = 0.2 + i * 0.075;
      const h = sample(PROFILE.h, PROFILE.t, t), w = sample(PROFILE.w, PROFILE.t, t), yc = sample(PROFILE.y, PROFILE.t, t);
      const n = 14;
      for (let k = 0; k < n; k++) {
        const a = ((k + (i % 2) * 0.5) / n) * Math.PI * 2;
        const c = Math.cos(a), s = Math.sin(a);
        if (t > 0.8 && s > 0.1 && Math.abs(c) > 0.55) continue; // keep the eyes clear
        const base = new Vector3(c * w * 0.97, yc + s * h * 0.97, -half + t * PROFILE.len);
        const out = new Vector3(c / w, s / h, 0).normalize();
        spines.push(spike(base, new Vector3(out.x * 0.28, out.y * 0.28, -1), 0.11, 0.011, s < -0.3 ? BELLY : 0xd8c8a0, 0xf6f0e0, 0.3, 4));
      }
    }
    return [tailFin, dorsal, anal, ...spines];
  },
};
