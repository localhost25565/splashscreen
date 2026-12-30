// Guppy caudal (tail) fin shapes: Delta, Fan, Veil, Double Sword, Round and Lyre, with the dorsal and anal fins that go
// with them. Edges are the points the tips of the rays pass through (anatomy.ts).
import type { GuppyTail } from "#config";
import type { EdgePoint, FinPaint, RayFin } from "#models/fish/anatomy";

/** the upper half of a tail's edge, from its top corner to the middle, mirrored below */
const mirror = (upper: EdgePoint[]): EdgePoint[] => [...upper, ...upper.filter(([s]) => s < 0.5).map(([s, y, z]): EdgePoint => [1 - s, -y, z]).reverse()];

const TAILS: Record<GuppyTail, { edge: EdgePoint[]; /** how long the dorsal and anal fins trail */ trail: number; ripple: number }> = {
  // a broad triangle with a gently rounded rear edge
  delta: { edge: mirror([[0, 0.43, -1.0], [0.1, 0.4, -1.07], [0.28, 0.23, -1.14], [0.5, 0, -1.16]]), trail: 1, ripple: 0.05 },
  // wide and shallow, evenly rounded
  fan: { edge: mirror([[0, 0.5, -0.76], [0.12, 0.48, -0.87], [0.3, 0.27, -0.965], [0.5, 0, -0.99]]), trail: 1, ripple: 0.05 },
  // long and flowing, narrower than the delta
  veil: { edge: mirror([[0, 0.2, -1.1], [0.1, 0.205, -1.3], [0.28, 0.125, -1.49], [0.5, 0, -1.57]]), trail: 1.35, ripple: 0.09 },
  // a short fan whose upper and lower rays run out into two long points
  doublesword: { edge: mirror([[0, 0.215, -1.5], [0.05, 0.205, -1.26], [0.12, 0.18, -1.0], [0.24, 0.12, -0.86], [0.5, 0, -0.82]]), trail: 1.15, ripple: 0.04 },
  round: { edge: mirror([[0, 0.2, -0.65], [0.13, 0.25, -0.8], [0.3, 0.17, -0.935], [0.5, 0, -0.98]]), trail: 0.9, ripple: 0.05 },
  // the outer rays bow out and end in two long tips, with a deep bay between them
  lyre: { edge: mirror([[0, 0.29, -1.38], [0.06, 0.29, -1.2], [0.14, 0.25, -1.01], [0.28, 0.14, -0.87], [0.5, 0, -0.81]]), trail: 1.2, ripple: 0.04 },
};
const FEMALE = { edge: mirror([[0, 0.17, -0.66], [0.14, 0.2, -0.76], [0.32, 0.13, -0.855], [0.5, 0, -0.89]]), trail: 0.65, ripple: 0.03 };

/** the fins of a guppy: `tail` null for a female, short and rounded whatever her line. `fine` for detailed patterns */
export function guppyFins(tail: GuppyTail | null, paint: FinPaint, fine: boolean): RayFin[] {
  const { edge, trail: k, ripple } = tail ? TAILS[tail] : FEMALE;
  const top = 0.098, bot = -0.12;
  return [
    { on: "tail", from: 1, to: -1, rays: 28, rows: fine ? 58 : 13, cols: fine ? 104 : undefined, bow: 0.02, ripple, edge, paint },
    // the dorsal: a little flag, long and pointed behind in the males
    { on: "top", from: 0.49, to: 0.36, rays: 9, spines: 0.08, rows: fine ? 24 : 9, cols: fine ? 34 : undefined, bow: 0.12, ripple: 0.05, edge: [[0, top + 0.12 * k, -0.06 - 0.05 * k], [0.3, top + 0.16 * k, -0.08 - 0.16 * k], [0.7, top + 0.12 * k, -0.08 - 0.29 * k], [1, top + 0.045 * k, -0.1 - 0.28 * k]], paint },
    { on: "bottom", from: 0.45, to: 0.36, rays: 8, rows: 8, bow: 0.1, edge: [[0, bot - 0.075 * k, -0.08 - 0.05 * k], [0.4, bot - 0.085 * k, -0.1 - 0.12 * k], [1, bot - 0.01 * k, -0.12 - 0.13 * k]], paint },
  ];
}
