// Auto Top-Off: a float switch on a magnet mount, clipped to the back glass at the water line, with the thin line that brings
// fresh water from its reservoir. When the level drops the float drops with it and the pump tops it off. Built at the water line
// (origin = the line itself, on the glass), so it sits right however tall the tank is.
import type { BufferGeometry } from "three";
import { BLACK, CHARCOAL, GEAR, GearMesher, type Route, v3 } from "./kit";

export function ato(route?: Route): BufferGeometry {
  const m = new GearMesher(), Y = v3(0, 1, 0), F = v3(0, 0, 1);
  // ---- the magnet block on the glass, a soft pad behind it
  m.rubber().box(v3(0, -0.06, -0.012), 0.27, 0.42, 0.03, 0x3a4145, { ease: 0.008, corner: 0.05 });
  m.plastic(0.42).box(v3(0, -0.07, 0.06), 0.3, 0.45, 0.115, CHARCOAL, { corner: 0.05, ease: 0.03 });
  m.of(GEAR.GLOW, 1).lathe(v3(-0.02, 0.31, 0.114), F, [[0, 0], [0.013, 0], [0.012, 0.008], [0, 0.01]], 12, 0x54e08a, 0.002);
  // ---- the arm, and the float on its stem in a clear guard that keeps snails off it
  m.plastic(0.4).box(v3(-0.05, 0.13, 0.17), 0.12, 0.05, 0.17, BLACK, { ease: 0.012 });
  const S = v3(-0.05, 0, 0.2);
  m.plastic(0.5).lathe(S, Y, [[0, -0.2], [0.016, -0.2], [0.016, 0.24], [0, 0.24]], 12, 0xd9dcda, 0.004);
  m.plastic(0.5).lathe(S, Y, [[0.017, -0.105], [0.052, -0.105], [0.056, -0.09], [0.056, 0.03], [0.052, 0.045], [0.017, 0.045]], 24, 0xe9e6dc, 0.008);
  for (const y of [-0.215, 0.115]) m.plastic(0.4).lathe(S, Y, [[0, y], [0.078, y], [0.078, y + 0.03], [0, y + 0.03]], 26, BLACK, 0.006);
  m.clear(0.1).lathe(S, Y, [[0.073, -0.19], [0.073, 0.12]], 26, 0xd6eeee);
  m.plastic(0.4).lathe(S, Y, [[0, 0.17], [0.034, 0.17], [0.034, 0.215], [0, 0.22]], 6, BLACK, 0.004); // the nut
  // ---- the fresh-water line, held in a clip, bent down to just over the water
  m.plastic(0.4).box(v3(0.1, 0.17, 0.13), 0.075, 0.06, 0.06, BLACK, { ease: 0.012 });
  m.plastic(0.3).lathe(v3(0.1, 0.2, 0.175), Y, [[0.024, -0.03], [0.036, -0.03], [0.036, 0.03], [0.024, 0.03]], 16, BLACK, 0.004);
  m.stop();
  m.clear(0.42).tube([v3(0.1, 0.08, 0.175), v3(0.1, 0.2, 0.175), v3(0.1, 0.3, 0.175)], 0.0215, 10, 0xb9dcea);
  m.lead(v3(0.1, 0.295, 0.175), route, 0.0215, 0xb9dcea, { clear: 0.42, plug: false, sides: 10 });
  m.lead(v3(-0.1, 0.36, 0.06), route, 0.016, BLACK);
  return m.build();
}
