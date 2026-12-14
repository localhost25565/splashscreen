// Breeder Box: a small clear box that hangs inside the tank on an end glass, at the water line, like the hang-on
// breeder boxes sold for fry. Slotted sides let the tank's water flow through; nothing bigger than a fry's food gets in
// or out. A pregnant fish or a batch of fry lives in it safe from the tank mates outside.
// The model's origin is on the glass at the water line: +x runs out into the tank, z along the glass (as the Basking
// Platform). The right-hand glass turns it half a turn.
import { BoxGeometry, type BufferGeometry, CylinderGeometry } from "three";
import { merge, solid } from "#models/geo";

const L = 0.85; // out from the glass
const W = 1.1; // along the glass
const H = 0.8; // how deep it hangs below the water line
const RIM = 0.08; // how far its rim stands above the water
const X0 = 0.06; // its back wall, just off the glass

/** the box's inside in model coordinates (x out from the glass, y up from the water line, z along the glass) */
export function breederLayout() {
  return { x0: X0 + 0.05, x1: X0 + L - 0.05, y0: -H + 0.06, y1: -0.05, halfW: W / 2 - 0.06 };
}

const FRAME = 0xd2e4ec, SLAT = 0xe8f4f8, FLOOR = 0xd9e9ef;

export function breederBox(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const cx = X0 + L / 2;
  // the floor, a little V toward the middle so dropped fry and waste gather there
  parts.push(solid(new BoxGeometry(L, 0.03, W).translate(cx, -H, 0), FLOOR));
  // corner posts
  for (const x of [X0, X0 + L]) for (const z of [-W / 2, W / 2]) parts.push(solid(new CylinderGeometry(0.025, 0.025, H + RIM, 8).translate(x, (RIM - H) / 2, z), FRAME));
  // the rim around the top, and a band at the bottom
  for (const y of [RIM - 0.02, -H + 0.04]) {
    const t = y > 0 ? 0.045 : 0.03;
    parts.push(solid(new BoxGeometry(L + 0.05, t, 0.04).translate(cx, y, -W / 2), FRAME));
    parts.push(solid(new BoxGeometry(L + 0.05, t, 0.04).translate(cx, y, W / 2), FRAME));
    parts.push(solid(new BoxGeometry(0.04, t, W + 0.05).translate(X0, y, 0), FRAME));
    parts.push(solid(new BoxGeometry(0.04, t, W + 0.05).translate(X0 + L, y, 0), FRAME));
  }
  // the slotted walls: thin upright slats with gaps for the water
  const slats = (len: number, at: (u: number) => [number, number], across: boolean) => {
    const n = Math.round(len / 0.07);
    for (let i = 1; i < n; i++) {
      const [a, b] = at((i / n - 0.5) * len);
      const g = new BoxGeometry(across ? 0.026 : 0.012, H + RIM - 0.08, across ? 0.012 : 0.026);
      parts.push(solid(g.translate(a, (RIM - H) / 2, b), SLAT));
    }
  };
  slats(L, (u) => [cx + u, -W / 2], true);
  slats(L, (u) => [cx + u, W / 2], true);
  slats(W, (u) => [X0 + L, u], false);
  slats(W, (u) => [X0, u], false);
  // two hooks over the glass that it hangs from
  for (const z of [-W / 3, W / 3]) {
    parts.push(solid(new BoxGeometry(0.2, 0.03, 0.06).translate(X0 - 0.06, RIM + 0.02, z), FRAME));
    parts.push(solid(new BoxGeometry(0.03, 0.18, 0.06).translate(X0 - 0.15, RIM - 0.06, z), FRAME));
  }
  return merge(parts);
}
