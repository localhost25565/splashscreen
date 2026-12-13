// Nardoa sea star (Nardoa novaecaledoniae), after photos: a small central disc and five long, round, tapering arms
// covered in rows of rounded knobs (tubercles), banded rust-red and cream along each arm, the tips lifted a touch.
// It glides on its tube feet, so nothing on it moves but the whole star (the arms lie flat on the ground).
import type { BufferGeometry } from "three";
import { Color, MathUtils } from "three";
import { blob, combine, hash3, lerpColor, tube, type V3 } from "./kit";
import type { CritterParts } from "./index";

const sm = MathUtils.smoothstep;
const _c = new Color();

const LOOKS: Record<string, { a: number; b: number; under: number }> = {
  rust: { a: 0xb84a22, b: 0xf0d6aa, under: 0xe8c8a0 },
  variable: { a: 0xd8641e, b: 0x8a2a1c, under: 0xe8b890 },
};

/** Length 1 = arm tip to arm tip across; origin on the ground at the disc's centre. */
export function buildSeaStar(variant: string): CritterParts {
  const L = LOOKS[variant] ?? LOOKS.rust;
  const R = 0.5; // arm length from the centre
  const band = (d: number) => sm(Math.sin(d * 34), -0.3, 0.3);
  const parts: BufferGeometry[] = [];
  // the disc: a low dome, closed underneath (a squashed ellipsoid sunk just into the ground)
  parts.push(blob([0, 0.035, 0], [0.11, 0.05, 0.11], (x, y, _z, o) => lerpColor(L.a, L.under, sm(-y, -0.2, 0.4), o), [0, 0, 0], [14, 9]));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.2;
    const dx = Math.sin(a), dz = Math.cos(a);
    // the arm: from inside the disc out along the ground, the tip curling up a little
    const pts: V3[] = [0.02, 0.15, 0.3, 0.42, 0.5].map((d, i) => [dx * d * R * 2, 0.04 - 0.012 * i + (i === 4 ? 0.025 : 0), dz * d * R * 2]);
    const [arm, tip] = tube(pts, 0.065, 0.022, (_x, y, _z, o) => {
      const d = y + 0.5; // 0 at the root → 1 at the tip
      lerpColor(L.a, L.b, band(d) * 0.85, o);
    }, 9);
    parts.push(arm, tip);
    // knobs: a staggered row along the top of the arm, banded like the arm
    for (let i = 1; i < 9; i++) {
      const d = i / 9;
      const r = MathUtils.lerp(0.065, 0.024, d);
      const cx = dx * d * R * 0.98, cz = dz * d * R * 0.98, y = 0.04 - 0.012 * d * 4 + r * 0.75;
      for (const side of [i % 2 ? -1 : 1]) {
        const ox = dz * side * r * 0.3, oz = -dx * side * r * 0.3;
        const j = 0.8 + 0.4 * hash3(k, i, side);
        parts.push(blob([cx + ox, y, cz + oz], [r * 0.5 * j, r * 0.42 * j, r * 0.5 * j], lerpColor(L.a, L.b, band(d) * 0.85 + 0.1, _c).getHex(), [0, 0, 0], [6, 5]));
      }
    }
  }
  return { body: combine(parts), hip: [0, 0.05, 0] };
}
