// Nardoa sea star (Nardoa novaecaledoniae), after photos: a small central disc and five long, round, tapering arms,
// rusty orange, covered in rounded knobs (tubercles) of a paler yellow-orange that are biggest on the disc and shrink
// toward the arm tips, the tips lifted a touch and blushed pink. It glides on its tube feet, so nothing on it moves but
// the whole star (the arms lie flat on the ground).
import type { BufferGeometry } from "three";
import { CatmullRomCurve3, Color, MathUtils, Vector3 } from "three";
import { blob, combine, hash3, lerpColor, tube, type V3 } from "./kit";
import type { CritterParts } from "./index";

const sm = MathUtils.smoothstep;
const _c = new Color();
const _p = new Vector3();

/** base: the arms and disc · knob: the tubercles · tip: the arm tips · under: the underside */
const LOOKS: Record<string, { base: number; knob: number; tip: number; under: number }> = {
  rust: { base: 0xb84a22, knob: 0xf0b060, tip: 0xf08c8c, under: 0xe8c8a0 },
  variable: { base: 0x8a2a1c, knob: 0xd8641e, tip: 0xd87a70, under: 0xe8b890 },
};

/** Length 1 = arm tip to arm tip across; origin on the ground at the disc's center. */
export function buildSeaStar(variant: string): CritterParts {
  const L = LOOKS[variant] ?? LOOKS.rust;
  const R = 0.5; // arm length from the center
  const R0 = 0.065, R1 = 0.022; // arm radius at the root and the tip
  const parts: BufferGeometry[] = [];
  // the disc: a low dome, closed underneath (a squashed ellipsoid sunk just into the ground)
  parts.push(blob([0, 0.035, 0], [0.11, 0.05, 0.11], (_x, y, _z, o) => lerpColor(L.base, L.under, sm(-y, -0.2, 0.4), o), [0, 0, 0], [14, 9]));
  // a few big knobs on the disc
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.2 + Math.PI / 5;
    parts.push(blob([Math.sin(a) * 0.05, 0.078, Math.cos(a) * 0.05], [0.026, 0.018, 0.026], L.knob, [0, 0, 0], [7, 5]));
  }
  parts.push(blob([0, 0.084, 0], [0.024, 0.016, 0.024], L.knob, [0, 0, 0], [7, 5]));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.2;
    const dx = Math.sin(a), dz = Math.cos(a);
    // the arm: from inside the disc out along the ground, the tip curling up a little
    const pts: V3[] = [0.02, 0.15, 0.3, 0.42, 0.5].map((d, i) => [dx * d * R * 2, 0.04 - 0.012 * i + (i === 4 ? 0.025 : 0), dz * d * R * 2]);
    const [arm, tip] = tube(pts, R0, R1, (_x, y, _z, o) => lerpColor(L.base, L.tip, sm(y + 0.5, 0.8, 1), o), 9);
    parts.push(arm, tip);
    // knobs: a staggered double row along the top of the arm, sitting proud of it, shrinking toward the tip
    const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)));
    for (let i = 1; i < 10; i++) {
      const u = i / 10.5;
      curve.getPointAt(u, _p);
      const ar = MathUtils.lerp(R0, R1, u); // the arm's radius here
      const r = MathUtils.lerp(0.024, 0.01, u) * (0.85 + 0.3 * hash3(k, i, 7));
      const side = i % 2 ? -1 : 1;
      const off = ar * 0.42 * side;
      const kh = r * 0.7;
      // sunk by a little under half its height into the arm's surface, so it never floats
      parts.push(blob([_p.x + dz * off, _p.y + ar * 0.9 - kh * 0.35, _p.z - dx * off], [r, kh, r], lerpColor(L.knob, L.tip, sm(u, 0.75, 1) * 0.6, _c).getHex(), [0, 0, 0], [6, 5]));
    }
  }
  return { body: combine(parts), hip: [0, 0.05, 0] };
}
