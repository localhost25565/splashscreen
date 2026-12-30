// Fountain: a pond-style spray head, about 5 cm high: a weighted black base, a short riser and a chromed rose with a ring
// of nozzles. Its hose runs buried in the bed to the pump. Origin = under the base.
import type { BufferGeometry } from "three";
import { BLACK, CHARCOAL, GearMesher, STEEL, TAU, v3 } from "./kit";

/** how high the nozzles are */
export const HEAD = 0.5;

export function fountain(): BufferGeometry {
  const m = new GearMesher(), O = v3(0, 0, 0), Y = v3(0, 1, 0);
  m.plastic(0.3).lathe(O, Y, [[0, 0], [0.24, 0], [0.24, 0.05], [0.17, 0.1], [0.07, 0.12], [0, 0.12]], 36, CHARCOAL, 0.015);
  m.plastic(0.45).lathe(O, Y, [[0, 0.1], [0.05, 0.1], [0.05, 0.38], [0, 0.38]], 20, BLACK);
  m.metal(0.8).lathe(O, Y, [[0, 0.36], [0.06, 0.36], [0.12, 0.43], [0.115, 0.46], [0.06, 0.49], [0, 0.5]], 32, STEEL, 0.012);
  m.metal(0.8).lathe(O, Y, [[0, 0.49], [0.026, 0.49], [0.022, HEAD + 0.04], [0, HEAD + 0.04]], 12, STEEL, 0.004);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, out = v3(Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6).normalize();
    m.metal(0.7).lathe(v3(Math.cos(a) * 0.08, 0.465, Math.sin(a) * 0.08), out, [[0, 0], [0.018, 0], [0.014, 0.035], [0, 0.035]], 8, STEEL, 0.003);
  }
  return m.build();
}
