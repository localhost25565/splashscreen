// Water Pump: a small submersible pump, 9 cm long, on four rubber feet: a black housing with a slotted intake and an
// outlet on top, its cord leaving the tank up the back glass. Its hose to the waterfall or fountain runs buried in the
// bed, as aquascapers hide it. Origin = under the pump.
import { Box3, type BufferGeometry } from "three";
import { BLACK, CHARCOAL, GearMesher, type Route, v3 } from "./kit";

/** `bare`: the pump alone, without its hose and cord (while it is being moved) */
export function waterPump(route?: Route, bare = false): BufferGeometry {
  const m = new GearMesher(), Y = v3(0, 1, 0), F = v3(0, 0, 1);
  for (const x of [-0.24, 0.24]) for (const z of [-0.14, 0.14]) m.rubber().lathe(v3(x, 0, z), Y, [[0, 0], [0.045, 0], [0.035, 0.05], [0, 0.05]], 14, BLACK);
  m.plastic(0.4).box(v3(0, 0.045, 0), 0.66, 0.36, 0.44, CHARCOAL, { corner: 0.12, ease: 0.04 });
  // the round face of the impeller housing, and the intake's slots
  m.plastic(0.55).lathe(v3(0.13, 0.22, 0.215), F, [[0, 0], [0.16, 0], [0.155, 0.04], [0.06, 0.055], [0, 0.055]], 32, BLACK);
  for (let i = 0; i < 5; i++) m.plastic(0.2).box(v3(-0.26 + i * 0.05, 0.1, 0.222), 0.022, 0.24, 0.016, BLACK, { ease: 0.004, corner: 0.006 });
  // the outlet
  m.plastic(0.4).lathe(v3(0.13, 0.4, 0), Y, [[0, 0], [0.085, 0], [0.085, 0.05], [0.062, 0.06], [0.062, 0.14], [0, 0.14]], 20, BLACK);
  // its hose going down into the bed behind, and the cord
  if (!bare) {
    m.rubber().tube([v3(0.13, 0.52, 0), v3(0.14, 0.62, -0.06), v3(0.16, 0.56, -0.24), v3(0.18, 0.2, -0.32), v3(0.18, -0.08, -0.34)], 0.055, 10, BLACK);
    m.lead(v3(-0.3, 0.28, -0.1), route, 0.022, BLACK);
  }
  const g = m.build();
  // (the Decorate tool goes by the pump and the hose behind it, not the cord: any nearer the back glass and the hose
  // would poke through the backdrop)
  g.userData.body = new Box3(v3(-0.33, 0, -0.4), v3(0.33, 0.56, 0.28));
  return g;
}
