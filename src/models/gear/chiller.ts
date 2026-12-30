// Chiller: a drop-in chiller coil, 23 cm tall: titanium tube wound round and round, that carries the cold, under a black
// head with a lit display of the water's temperature. Its hoses run out over the rim in one foam sleeve. Suction cups hold
// it to the back glass. Origin = under the coil.
import type { BufferGeometry } from "three";
import { BLACK, CHARCOAL, GearMesher, PRINT, type Route, v3 } from "./kit";

const TITANIUM = 0xa39d96;

export function chiller(route?: Route): BufferGeometry {
  const m = new GearMesher(), O = v3(0, 0, 0), Y = v3(0, 1, 0), R = 0.135, W = 0.03, TOP = 1.62;
  m.metal(0.35).coil(O, R, W, 17, 0.06, TOP - 0.1, TITANIUM, 32, 8);
  // from the last turn at the bottom in to the straight pipe up the middle
  m.tube([v3(R, 0.06, 0), v3(R * 0.95, 0.045, -0.05), v3(R * 0.5, 0.04, -0.07), v3(0.02, 0.05, -0.03), v3(0, 0.11, 0), v3(0, 0.3, 0), v3(0, TOP + 0.05, 0)], W, 10, TITANIUM);
  m.tube([v3(R, TOP - 0.1, 0), v3(R * 0.97, TOP - 0.07, 0.035), v3(R * 0.8, TOP, 0.05), v3(R * 0.72, TOP + 0.05, 0.05)], W, 10, TITANIUM);
  // two plastic combs keep the turns apart
  for (const s of [-1, 1]) m.plastic(0.2).box(v3(s * 0.1, 0.05, -s * 0.09), 0.05, TOP - 0.02, 0.022, CHARCOAL, { ease: 0.008 });

  // ---- the head
  m.plastic(0.3).lathe(O, Y, [[0, TOP - 0.03], [0.17, TOP - 0.03], [0.178, TOP + 0.05], [0, TOP + 0.05]], 28, CHARCOAL);
  m.plastic(0.35).box(v3(0, TOP + 0.04, 0), 0.37, 0.5, 0.27, BLACK, { corner: 0.045, ease: 0.03, top: [0.94, 0.94] });
  m.plastic(0.8).box(v3(0, TOP + 0.22, 0.125), 0.27, 0.22, 0.032, 0x090b0d, { ease: 0.008, corner: 0.03 });
  m.card(v3(0, TOP + 0.33, 0.1425), v3(0.23, 0, 0), v3(0, 0.16, 0), PRINT.TEMP);
  for (const x of [-0.07, 0, 0.07]) m.plastic(0.2).lathe(v3(x, TOP + 0.14, 0.122), v3(0, 0, 1), [[0, 0], [0.022, 0], [0.022, 0.016], [0, 0.018]], 14, x ? 0x565e63 : 0x2f7fb8, 0.004);
  // cooling fins down both sides
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) m.plastic(0.2).box(v3(s * 0.178, TOP + 0.12 + i * 0.055, 0), 0.02, 0.02, 0.16, CHARCOAL, { ease: 0.006, corner: 0.008 });
  m.plastic(0.3).lathe(O, Y, [[0, TOP + 0.52], [0.09, TOP + 0.52], [0.085, TOP + 0.575], [0.066, TOP + 0.6], [0, TOP + 0.6]], 20, CHARCOAL);
  for (const y of [0.55, TOP + 0.32]) {
    m.plastic(0.3).box(v3(0, y - 0.03, -0.19), 0.1, 0.06, y > 1 ? 0.14 : 0.1, BLACK, { ease: 0.012 });
    m.cup(v3(0, y, -0.306), v3(0, 0, 1), 0.105, 0.09);
  }
  m.lead(v3(0, TOP + 0.58, 0), route, 0.045, BLACK, { sides: 10 });
  return m.build();
}
