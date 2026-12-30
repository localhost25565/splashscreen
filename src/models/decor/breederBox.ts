// Breeder Box: a small clear acrylic box that hangs inside the tank on an end glass, at the water line, like the
// breeder boxes sold for fry. Slots cut in its walls let the tank's water flow through; nothing bigger than a fry's food gets in
// or out. A pregnant fish or a batch of fry lives in it safe from the tank mates outside.
// The model's origin is on the glass at the water line: +x runs out into the tank, z along the glass (as the Basking
// Platform). The right-hand glass turns it half a turn.
import type { BufferGeometry, Vector3 } from "three";
import { ACRYLIC, BLACK, GearMesher, v3 } from "#models/gear/kit";

const L = 0.85; // out from the glass
const W = 1.1; // along the glass
const H = 0.8; // how deep it hangs below the water line
const RIM = 0.08; // how far its rim stands above the water
const X0 = 0.06; // its back wall, just off the glass
const THICK = 0.026;
/** the end glass, from the origin */
const GLASS = -0.062;

/** the box's inside in model coordinates (x out from the glass, y up from the water line, z along the glass) */
export function breederLayout() {
  return { x0: X0 + 0.05, x1: X0 + L - 0.05, y0: -H + 0.06, y1: -0.05, halfW: W / 2 - 0.06 };
}

/** where the slots are cut across a sheet `len` long: the lines between bar and slot, starting and ending with a bar */
function lines(len: number, end: number) {
  const SLOT = 0.02, n = Math.round((len - 2 * end) / 0.062), out = [0];
  for (let i = 0; i < n; i++) {
    const c = end + ((i + 0.5) / n) * (len - 2 * end);
    out.push(c - SLOT / 2, c + SLOT / 2);
  }
  out.push(len);
  return out;
}

export function breederBox(): BufferGeometry {
  const m = new GearMesher(), Y = v3(0, 1, 0), X1 = X0 + L, tall = H + RIM;

  /** a sheet from `p`: `long` by `high`, `rows` the lines across it that its slots start and stop at (slots in every other gap) */
  const slotted = (p: Vector3, long: Vector3, high: Vector3, rows: number[]) => {
    const len = long.length(), hi = high.length(), cols = lines(len, 0.07), n = cols.length - 1, k = rows.length - 1;
    m.clear(0.07, 0.36).sheet({
      rows: n, cols: k, thick: THICK, paint: ACRYLIC,
      at: (u, v, o) => o.copy(p).addScaledVector(long, cols[Math.round(u * n)] / len).addScaledVector(high, rows[Math.round(v * k)] / hi),
      keep: (u, v) => !(Math.floor(u * n) % 2 && Math.floor(v * k) % 2),
    });
  };
  // ---- the four walls (fronts outward) and the floor, slotted low down where the water comes in
  const up = v3(0, tall, 0), side = [0, 0.1, 0.36, 0.44, 0.7, tall];
  slotted(v3(X0, -H, W / 2 - THICK / 2), v3(L, 0, 0), up, side);
  slotted(v3(X1, -H, -W / 2 + THICK / 2), v3(-L, 0, 0), up, side);
  slotted(v3(X1 - THICK / 2, -H, W / 2), v3(0, 0, -W), up, side);
  slotted(v3(X0 + THICK / 2, -H, -W / 2), v3(0, 0, W), up, side);
  slotted(v3(X0 + THICK, -H + THICK / 2, -W / 2 + THICK), v3(0, 0, W - 2 * THICK), v3(L - 2 * THICK, 0, 0), [0, 0.08, 0.36, 0.44, 0.72, L - 2 * THICK]);

  // ---- glued seams down the corners, a stouter rim round the top
  m.clear(0.34);
  for (const x of [X0 + 0.012, X1 - 0.012]) for (const z of [-W / 2 + 0.012, W / 2 - 0.012]) m.rod(v3(x, -H, z), v3(x, RIM - 0.01, z), 0.014, 8, 0xd2ecec);
  for (const z of [-W / 2, W / 2]) m.beam([v3(X0 - 0.02, RIM, z), v3(X1 + 0.02, RIM, z)], 0.05, 0.03, Y, 0xd2ecec, 0.25);
  for (const x of [X0, X1]) m.beam([v3(x, RIM, -W / 2 + 0.025), v3(x, RIM, W / 2 - 0.025)], 0.05, 0.03, Y, 0xd2ecec, 0.25);

  // ---- hung from two suction cups on hooks, a soft bumper lower down keeping it level
  for (const z of [-0.3, 0.3]) {
    m.cup(v3(GLASS, -0.13, z), v3(1, 0, 0), 0.105, 0.075);
    m.plastic(0.4).box(v3(0.028, -0.17, z), 0.03, 0.29, 0.09, BLACK, { ease: 0.01 });
    m.box(v3(0.062, 0.095, z), 0.1, 0.025, 0.09, BLACK, { ease: 0.01 });
    m.box(v3(0.104, 0.035, z), 0.02, 0.08, 0.09, BLACK, { ease: 0.008 });
    m.rubber().lathe(v3(GLASS, -H + 0.12, z), v3(1, 0, 0), [[0, 0], [0.04, 0], [0.036, 0.125], [0, 0.125]], 14, 0x3a4145, 0.01);
  }
  return m.build();
}
