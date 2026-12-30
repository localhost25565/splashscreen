// Mister: brass spray nozzles on a run of black 6 mm tube, held high on the back glass by suction cups, as on a real
// misting kit; its line leaves over the rim to a pump and a bottle of fresh water nobody sees. The Bowl has one nozzle,
// clipped over its lip. Origin = the middle of the tube.
import { type BufferGeometry, Vector3 } from "three";
import { BLACK, CHARCOAL, facing, GearMesher, type Route, v3 } from "./kit";

const BRASS = 0xb08d4a, TUBE = 0.03;

/** where each nozzle's spray leaves it, and which way: `n` of them, `gap` apart along the tube */
export const nozzles = (n: number, gap: number) =>
  Array.from({ length: n }, (_, i) => {
    const x = (i - (n - 1) / 2) * gap, dir = v3(-0.12 * Math.sign(x), -0.42, 0.9).normalize();
    return { at: v3(x, -0.02, 0.06).addScaledVector(dir, 0.2), dir };
  });

/** a clip bent over the Bowl's rolled lip, which is `lip` behind the origin */
export function lipClip(m: GearMesher, x: number, lip = 0.17) {
  const line = [v3(x, -0.16, 0.02 - 0.06), v3(x, 0.08, -0.05), v3(x, 0.16, -0.09), v3(x, 0.185, -lip), v3(x, 0.15, -lip - 0.1), v3(x, 0.04, -lip - 0.14), v3(x, -0.1, -lip - 0.13)];
  m.plastic(0.4).beam(line, 0.12, 0.028, v3(1, 0, 0), BLACK, 0.3);
}

export function mister(n = 2, gap = 1.5, round = false, route?: Route): BufferGeometry {
  const m = new GearMesher(), X = v3(1, 0, 0), F = v3(0, 0, 1), end = ((n - 1) * gap) / 2;
  if (end) m.rubber().tube([v3(-end, 0, 0), v3(-end / 3, -0.012, 0), v3(end / 3, -0.012, 0), v3(end, 0, 0)], TUBE, 10, BLACK);
  nozzles(n, gap).forEach(({ at, dir }, i) => {
    const x = (i - (n - 1) / 2) * gap, c = v3(x, 0, 0);
    // ---- the push-fit tee, a collar at each end where the tube goes in
    m.plastic(0.4).lathe(v3(x - 0.11, 0, 0), X, [[0, 0], [0.046, 0], [0.046, 0.045], [0.054, 0.05], [0.054, 0.17], [0.046, 0.175], [0.046, 0.22], [0, 0.22]], 20, CHARCOAL, 0.007);
    // ---- its neck, bent down and forward, and the brass nozzle: a knurled collar, a hexagon, a dark ceramic tip
    const neck = at.clone().addScaledVector(dir, -0.13);
    m.plastic(0.4).tube([c.clone().add(v3(0, 0, 0.02)), v3(x, 0.004, 0.06), neck.clone().addScaledVector(dir, -0.02), neck.clone().addScaledVector(dir, 0.03)], 0.034, 12, BLACK);
    m.moved(facing(neck, dir), () => {
      const O = v3(0, 0, 0), Y = v3(0, 1, 0);
      m.metal(0.6).lathe(O, Y, [[0, 0], [0.046, 0], [0.046, 0.04], [0, 0.04]], 6, BRASS, 0.005);
      m.metal(0.7).lathe(O, Y, [[0, 0.038], [0.042, 0.038], [0.042, 0.088], [0.03, 0.105], [0.016, 0.112], [0, 0.112]], 24, BRASS, 0.006);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        m.metal(0.4).box(v3(Math.cos(a) * 0.042, 0.044, Math.sin(a) * 0.042), 0.006, 0.038, 0.006, BRASS, { ease: 0.002, corner: 0.002 });
      }
      m.plastic(0.2).lathe(O, Y, [[0, 0.108], [0.013, 0.108], [0.011, 0.122], [0, 0.122]], 12, 0x2a2624, 0.002);
    });
    // ---- what holds it: a suction cup on the back glass, or the clip over the Bowl's lip
    if (round) lipClip(m, x);
    else {
      m.cup(v3(x, 0, -0.166), F, 0.1, 0.1);
      m.plastic(0.35).box(v3(x, -0.035, -0.055), 0.07, 0.07, 0.05, BLACK, { ease: 0.01 });
    }
  });
  // ---- the line in, at the right end: an elbow turns it up and over the rim
  if (round) {
    m.lead(v3(0.1, 0, 0), route, TUBE, BLACK);
  } else {
    m.plastic(0.4).lathe(v3(-end - 0.16, 0, 0), X, [[0, 0], [0.04, 0], [0.04, 0.06], [0, 0.06]], 14, BLACK, 0.008); // (the plug at the far end)
    const up = new Vector3(end + 0.17, 0.05, 0);
    m.plastic(0.4).tube([v3(end + 0.1, 0, 0), v3(end + 0.145, 0.002, 0), v3(end + 0.168, 0.02, 0), up, up.clone().add(v3(0, 0.03, 0))], 0.042, 12, CHARCOAL);
    m.lead(up, route, TUBE, BLACK);
  }
  return m.build();
}
