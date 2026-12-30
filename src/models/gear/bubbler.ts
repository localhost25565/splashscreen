// Air Bubbler: a round air stone, 4 cm across, lying on the gravel, with a clear air line up and out over the back
// of the tank. Origin = under the stone.
import type { BufferGeometry } from "three";
import { CHARCOAL, GEAR, GearMesher, type Route, v3 } from "./kit";

const LINE = 0xcfe6e4;

/** `lineH`: how high the line rises in the tank; `route`: how it goes on from there (none: it ends there) */
export function bubbler(lineH = 4.4, route?: Route): BufferGeometry {
  const m = new GearMesher(), O = v3(0, 0, 0), Y = v3(0, 1, 0);
  m.of(GEAR.GRIT).lathe(O, Y, [[0, 0], [0.18, 0], [0.198, 0.02], [0.2, 0.11], [0.185, 0.135], [0.1, 0.145], [0, 0.147]], 36, 0x5f8196, 0.012);
  m.plastic(0.4).lathe(O, Y, [[0, -0.01], [0.13, -0.01], [0.13, 0.01], [0, 0.01]], 24, CHARCOAL);
  // the barb it is fed through, and the line pushed onto it
  const out = v3(0.18, 0, -0.2).normalize();
  m.plastic(0.4).lathe(v3(0.12, 0.07, -0.133), out, [[0, 0], [0.034, 0], [0.034, 0.04], [0.019, 0.045], [0.019, 0.1], [0, 0.1]], 12, 0x2f6f9a, 0.005);
  const rise = [v3(0.135, 0.07, -0.15), v3(0.158, 0.075, -0.176), v3(0.174, 0.1, -0.193), v3(0.18, 0.15, -0.2), v3(0.18, 0.26, -0.2)];
  const n = Math.max(2, Math.round(lineH / 0.4));
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    // (it hangs a little loose)
    rise.push(v3(0.18 + 0.018 * Math.sin(k * 7) * Math.sin(k * Math.PI), 0.26 + (lineH - 0.26) * k, -0.2 + 0.012 * Math.sin(k * 5) * Math.sin(k * Math.PI)));
  }
  const top = rise[rise.length - 1];
  m.clear(0.42).tube(rise, 0.026, 10, LINE);
  if (!route) return m.build();
  m.lead(top.clone(), route, 0.026, LINE, { clear: 0.42, sides: 10 });
  return m.build();
}
