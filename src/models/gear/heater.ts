// Heater: a submersible aquarium heater, 23 cm long: a glass tube with a heating coil wound on a ceramic core, its
// thermostat above it, and a sealed black cap with a dial that sets the temperature. Two suction cups hold it to the back
// glass. The Bowl has a small one, that stands on a rubber foot. Origin = the bottom of the tube.
import type { BufferGeometry } from "three";
import { BLACK, GEAR, GearMesher, PRINT, type Route, TAU, v3 } from "./kit";

export function heater(route?: Route, small = false): BufferGeometry {
  const m = new GearMesher(), O = v3(0, 0, 0), Y = v3(0, 1, 0), R = 0.13, H = small ? 1.0 : 1.96, k = (H - 0.3) / 1.66;

  // ---- inside the glass: the ceramic core, the coil round it, the thermostat's frame over them
  const core0 = 0.17, core1 = 0.17 + 0.98 * k;
  m.plastic(0.1).lathe(O, Y, [[0, core0], [0.05, core0], [0.05, core1], [0, core1]], 14, 0xd8d2c4);
  m.of(GEAR.GLOW, 0.16).coil(O, 0.058, 0.0085, Math.round(24 * k), core0 + 0.05, core1 - 0.05, 0xb4542a, 18, 5);
  for (const y of [core0 - 0.015, core1 - 0.01]) m.plastic(0.1).lathe(O, Y, [[0, y], [0.105, y], [0.105, y + 0.03], [0, y + 0.03]], 18, 0xe6e2d6, 0.006);
  const t0 = core1 + 0.06, t1 = H - 0.1;
  m.plastic(0.3).box(v3(0, t0, -0.015), 0.15, t1 - t0, 0.018, 0x4a5a34, { ease: 0.004, corner: 0.006 });
  m.metal(0.6).beam([v3(-0.035, t0 + 0.05, 0.012), v3(-0.035, t1 - 0.03, 0.03)], 0.03, 0.008, v3(0, 0, 1), 0xb08a50);
  m.metal(0.6).beam([v3(-0.035, t0 + 0.12, 0.045), v3(-0.035, t1 - 0.02, 0.034)], 0.024, 0.008, v3(0, 0, 1), 0xa8adb0);
  m.plastic(0.2).box(v3(0.035, t0 + 0.05, 0.005), 0.05, 0.09, 0.05, 0xe2ddd0, { ease: 0.008 });
  // the light that shows it is heating
  m.of(GEAR.GLOW, 1.2).ball(v3(0.035, t1 - 0.08, 0.035), v3(0.02, 0.032, 0.02), 10, 8, 0xff5a24);
  for (const s of [-1, 1]) {
    const wire = s < 0 ? 0x9b2f22 : 0x2a2d30;
    m.rubber().tube([v3(s * 0.06, core1, 0.02), v3(s * 0.075, core1 + 0.08, 0.02), v3(s * 0.07, (t0 + t1) / 2, 0.025), v3(s * 0.05, H + 0.02, 0)], 0.008, 6, wire);
  }

  // ---- the glass, and its scale printed in white
  const tube: [number, number][] = [[0, 0]];
  for (let i = 1; i <= 7; i++) tube.push([R * Math.sin((i / 7) * (Math.PI / 2)), 0.1 * (1 - Math.cos((i / 7) * (Math.PI / 2)))]);
  m.clear(0.09).lathe(O, Y, [...tube, [R, H + 0.03]], 32, 0xd4ecea);
  const p0 = small ? 0.22 : 0.62, p1 = H - 0.06;
  m.of(GEAR.PRINT, PRINT.HEATER).sheet({ rows: 1, cols: 10, thick: 0.001, paint: 0xffffff, skin: (u, v) => [v, u], at: (u, v, o) => o.set(Math.sin((0.5 - v) * 1.6) * -(R + 0.002), p0 + (p1 - p0) * u, Math.cos((v - 0.5) * 1.6) * (R + 0.002)), back: 0xffffff });

  // ---- the cap: a rubber seal, the ribbed dial, and the gland the cord comes out of
  m.rubber().lathe(O, Y, [[0, H - 0.03], [R + 0.012, H - 0.03], [R + 0.018, H + 0.03], [R + 0.012, H + 0.05], [0, H + 0.05]], 32, BLACK);
  m.plastic(0.35).lathe(O, Y, [[0, H + 0.045], [0.146, H + 0.045], [0.15, H + 0.17], [0.14, H + 0.19], [0, H + 0.19]], 32, BLACK);
  m.plastic(0.5).lathe(O, Y, [[0, H + 0.185], [0.128, H + 0.185], [0.124, H + 0.27], [0.09, H + 0.285], [0, H + 0.285]], 32, 0xb8431f);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU, c = Math.cos(a), s = Math.sin(a);
    m.beam([v3(c * 0.127, H + 0.193, s * 0.127), v3(c * 0.123, H + 0.265, s * 0.123)], 0.013, 0.012, v3(c, 0, s), 0xb8431f, 0.3);
  }
  m.plastic(0.2).box(v3(0, H + 0.075, 0.147), 0.018, 0.09, 0.012, 0xe8e6de, { ease: 0.004, corner: 0.005 }); // the mark the dial is read at
  m.rubber().lathe(O, Y, [[0, H + 0.27], [0.05, H + 0.27], [0.046, H + 0.3], [0.03, H + 0.36], [0, H + 0.36]], 16, BLACK);

  if (small) m.rubber().lathe(O, Y, [[0, -0.04], [0.2, -0.04], [0.21, -0.02], [0.15, 0.03], [0.142, 0.1], [0.128, 0.1], [0, 0.02]], 28, BLACK);
  else for (const y of [0.42, 1.52]) {
    // a clip round the tube, on a suction cup
    m.plastic(0.3).tube(Array.from({ length: 21 }, (_, i) => {
      const a = -Math.PI / 2 + 0.45 + (i / 20) * (TAU - 0.9);
      return v3(Math.cos(a) * (R + 0.012), y, Math.sin(a) * (R + 0.012));
    }), 0.018, 8, BLACK, { squash: 2 });
    m.box(v3(0, y - 0.035, -0.17), 0.13, 0.07, 0.05, BLACK, { ease: 0.012 });
    m.cup(v3(0, y, -0.306), v3(0, 0, 1), 0.105, 0.13);
  }
  m.lead(v3(0, H + 0.34, 0), route, 0.024, BLACK);
  return m.build();
}
