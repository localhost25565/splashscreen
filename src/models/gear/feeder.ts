// Auto feeder: a battery feeder clamped to the back rim, about 8 cm wide. The clear drum holds the flakes; when the timer
// turns it, a pinch falls through the slot underneath into the water. A gray display and three buttons set the time; Lv 3 has a
// sensor eye that watches the water. Origin = bottom center of the box.
import { type BufferGeometry, Color, Vector3 } from "three";
import { rng } from "#models/geo";
import { BLACK, CHARCOAL, GEAR, GearMesher, PRINT, STEEL, TAU, v3 } from "./kit";

const SHELL = 0xd5d8d5, BLUE = 0x2b6a94;
const FLAKES = [0xb5532a, 0xc98a2f, 0x7a8a35, 0x9c3f24, 0xd2a34c];

export function feeder(level: 1 | 2 | 3 = 1): BufferGeometry {
  const m = new GearMesher(), r = rng(23), F = v3(0, 0, 1), X = v3(1, 0, 0);
  // ---- the clamp: an arm back over the rim, a leg down outside, a thumb screw
  m.plastic(0.3).box(v3(-0.16, 0.065, -0.4), 0.26, 0.05, 0.72, CHARCOAL, { ease: 0.014 });
  m.box(v3(-0.16, -0.26, -0.735), 0.26, 0.37, 0.05, CHARCOAL, { ease: 0.014 });
  m.metal(0.3).lathe(v3(-0.16, -0.16, -0.9), F, [[0, 0], [0.026, 0], [0.026, 0.19], [0, 0.19]], 14, STEEL, 0.004);
  m.plastic(0.4).lathe(v3(-0.16, -0.16, -0.97), F, [[0, 0], [0.07, 0], [0.075, 0.05], [0.05, 0.075], [0, 0.075]], 9, BLACK, 0.012);

  // ---- the case: display, buttons, battery door behind
  m.plastic(0.45).box(v3(-0.19, 0.1, 0.02), 0.36, 0.64, 0.46, SHELL, { corner: 0.07, ease: 0.045 });
  m.plastic(0.75).box(v3(-0.19, 0.4, 0.25), 0.28, 0.25, 0.03, 0x15191c, { corner: 0.03, ease: 0.01 });
  m.card(v3(-0.19, 0.525, 0.2665), v3(0.22, 0, 0), v3(0, 0.15, 0), PRINT.CLOCK);
  for (const x of [-0.28, -0.19, -0.1]) m.plastic(0.4).lathe(v3(x, 0.3, 0.244), F, [[0, 0], [0.03, 0], [0.028, 0.018], [0, 0.022]], 18, x === -0.19 ? BLUE : 0x7d868a, 0.006);
  m.of(GEAR.GLOW, 1).lathe(v3(-0.29, 0.2, 0.246), F, [[0, 0], [0.011, 0], [0.01, 0.008], [0, 0.01]], 12, 0x54e08a, 0.002);
  if (level > 1) m.plastic(0.5).lathe(v3(-0.13, 0.19, 0.24), F, [[0, 0], [0.042, 0], [0.038, 0.035], [0, 0.038]], 20, BLUE, 0.006); // the portion dial
  if (level > 2) {
    m.plastic(0.4).lathe(v3(-0.19, 0.12, 0.17), v3(0, -0.75, 0.65), [[0, 0], [0.07, 0], [0.066, 0.05], [0, 0.05]], 22, BLACK);
    m.plastic(1).ball(v3(-0.19, 0.082, 0.203), 0.042, 18, 12, 0x0e1a26);
  }
  m.plastic(0.4).box(v3(-0.19, 0.22, -0.214), 0.24, 0.34, 0.014, 0xc4c8c5, { ease: 0.005, corner: 0.02 });

  // ---- the drum: food in the bottom of it, a dark end with the slot it falls from
  const C = v3(0, 0.38, 0.03), R = 0.265;
  m.plastic(0.45).lathe(v3(-0.03, C.y, C.z), X, [[0, 0], [0.12, 0], [0.12, 0.05], [R + 0.012, 0.055], [R + 0.012, 0.1], [0, 0.1]], 40, BLUE, 0.01);
  m.lathe(v3(0.35, C.y, C.z), X, [[0, 0], [R + 0.012, 0], [R + 0.012, 0.045], [R - 0.04, 0.06], [0.07, 0.06], [0.06, 0.075], [0, 0.075]], 40, BLUE, 0.01);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    m.beam([v3(0.35, C.y + Math.sin(a) * (R + 0.012), C.z + Math.cos(a) * (R + 0.012)), v3(0.392, C.y + Math.sin(a) * (R + 0.012), C.z + Math.cos(a) * (R + 0.012))], 0.02, 0.014, v3(0, Math.sin(a), Math.cos(a)), BLUE, 0.35);
  }
  m.clear(0.1).lathe(v3(0.065, C.y, C.z), X, [[R, 0], [R, 0.29]], 44, 0xd6e8ea);
  // (a heap that has slid a little as the drum turned)
  const top = (x: number, z: number) => C.y - 0.05 + z * 0.35 + 0.012 * Math.sin(x * 40 + z * 23);
  m.of(GEAR.SPONGE).sheet({ rows: 6, cols: 12, thick: 0.004, paint: 0x8a4a24, at: (u, v, o) => {
    const x = 0.075 + 0.27 * u, z = (v - 0.5) * 2 * (R - 0.02) * 0.985;
    return o.set(x, Math.max(top(x, z), C.y - Math.sqrt(Math.max(0, (R - 0.01) ** 2 - z * z))), C.z + z);
  } });
  m.of(GEAR.SPONGE).sheet({ rows: 1, cols: 18, thick: 0.004, paint: 0x9a5528, at: (u, v, o) => {
    const a = -Math.PI * (0.04 + 0.9 * v) - 0.02;
    return o.set(0.35 - 0.28 * u, C.y + Math.sin(a) * (R - 0.007), C.z + Math.cos(a) * (R - 0.007));
  } });
  const n = new Vector3(), at = new Vector3(), col = new Color();
  for (let i = 0; i < 230; i++) {
    // flakes on the heap and against the clear wall
    const x = 0.08 + 0.26 * r(), wall = i > 90;
    if (wall) {
      const a = -Math.PI * (0.02 + 0.92 * r());
      n.set(0, Math.sin(a), Math.cos(a));
      at.set(x, C.y, C.z).addScaledVector(n, R - 0.004);
    } else {
      const z = (r() - 0.5) * 1.7 * (R - 0.03);
      at.set(x, top(x, z) + 0.006, C.z + z);
      n.set(r() - 0.5, 1.2, r() - 0.6).normalize();
    }
    col.setHex(FLAKES[Math.floor(r() * 5)]);
    flake(m, at, n, 0.016 + 0.014 * r(), r() * 6, col.getHex());
  }
  // the chute under it
  m.plastic(0.35).box(v3(0.2, 0.06, C.z), 0.2, 0.08, 0.2, BLACK, { ease: 0.012, top: [1.2, 1.3] });
  m.plastic(0).box(v3(0.2, 0.052, C.z), 0.15, 0.012, 0.13, 0x050607, { ease: 0.004 });
  return m.build();
}

/** one torn flake lying on a surface that faces `n` */
function flake(m: GearMesher, at: Vector3, n: Vector3, r: number, turn: number, hex: number) {
  const x = new Vector3().crossVectors(n, Math.abs(n.x) > 0.8 ? v3(0, 1, 0) : v3(1, 0, 0)).normalize(), y = new Vector3().crossVectors(n, x), c = new Color(hex), ring: number[] = [];
  m.plastic(0.1);
  for (let k = 0; k < 5; k++) {
    const a = turn + (k / 5) * TAU, w = r * (0.75 + 0.35 * Math.sin(turn * 7 + k * 2.4));
    ring.push(m.vert(at.clone().addScaledVector(x, Math.cos(a) * w).addScaledVector(y, Math.sin(a) * w), c, 0, 0, n));
  }
  for (let k = 1; k < 4; k++) m.tri(ring[0], ring[k], ring[k + 1]);
}
