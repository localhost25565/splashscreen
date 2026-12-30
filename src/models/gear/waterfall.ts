// Waterfall: a spillway of stacked slate, about 7 cm high, with a flat lip the water pours off and the outlet of the
// pump's hose lying on top. The hose comes up out of the bed behind. The lip faces +z; origin = under the stack.
import { Box3, type BufferGeometry, Vector3 } from "three";
import { PEBBLE, pebbles, type PebblePaint, type PebbleSpec, STONE } from "#models/decor/stone";
import { BLACK, GearMesher, v3 } from "./kit";

/** where the water leaves the lip */
export const LIP = new Vector3(0, 0.66, 0.34);

const STACK: PebbleSpec[] = [
  { at: [0, 0.11, -0.04], half: [0.42, 0.14, 0.32], turn: [0.02, 0.2, 0.03] },
  { at: [-0.04, 0.3, -0.07], half: [0.36, 0.12, 0.28], turn: [-0.03, -0.25, -0.02] },
  { at: [0.03, 0.46, -0.05], half: [0.33, 0.1, 0.27], turn: [0.02, 0.15, 0.02] },
  { at: [0, 0.6, 0.04], half: [0.27, 0.06, 0.33], turn: [0.04, 0.02, 0] },
  { at: [-0.22, 0.68, -0.12], half: [0.13, 0.09, 0.15], turn: [0.1, 0.5, 0.15] },
  { at: [0.23, 0.67, -0.1], half: [0.12, 0.08, 0.14], turn: [-0.05, -0.6, -0.2] },
];
const slate = (dark: number, light: number): PebblePaint => ({ kind: STONE.PEBBLE, dark, light, look: PEBBLE.BANDED });
const SLATE = [slate(0x3b4146, 0x6c757b), slate(0x454a4a, 0x7b8280), slate(0x35393f, 0x5f676f), slate(0x41464a, 0x737b80), slate(0x4a4a44, 0x838378), slate(0x3a3f44, 0x6a7278)];

export const waterfallStones = (): BufferGeometry => pebbles(STACK, SLATE, 0.8);

export function waterfallPipe(): BufferGeometry {
  const m = new GearMesher();
  m.rubber().tube([v3(0, -0.08, -0.5), v3(0, 0.3, -0.45), v3(0, 0.66, -0.34), v3(0, 0.73, -0.16), v3(0, 0.695, 0.02)], 0.05, 10, BLACK);
  m.plastic(0.4).lathe(v3(0, 0.695, 0), v3(0, -0.2, 1), [[0, 0], [0.066, 0], [0.066, 0.07], [0.045, 0.07], [0.045, 0.02], [0, 0.02]], 18, BLACK);
  const g = m.build();
  // (the Decorate tool goes by the stones round it too)
  g.userData.body = new Box3(v3(-0.45, 0, -0.45), v3(0.45, 0.78, 0.38));
  return g;
}
