// Food and care as they are sold, for their pictures in the Shop: a clear tub of flakes, a jar of pellets, a glass jar of
// live baby brine shrimp, an amber medicine bottle and a bottle of water conditioner. Built with the gear's kit. About 1 tall;
// the origin is on the ground under the middle, the label (gearSkin.ts, PRINT) faces +Z.
import { type BufferGeometry, Color, Vector3 } from "three";
import { rng } from "#models/geo";
import { GEAR, GearMesher, PRINT, TAU, v3 } from "./kit";

const O = v3(0, 0, 0), Y = v3(0, 1, 0), WHITE = 0xe9ebe6;
const FLAKES = [0xb5432a, 0xd08a2c, 0x72863a, 0x9c3a24, 0xdcae52];
const PELLETS = [0x8a4526, 0x6e3419, 0x9c5a30, 0x7a3c22];

/** a printed label wrapped round the front of a round body: `wall` is its radius at a height */
function label(m: GearMesher, which: number, y0: number, y1: number, arc: number, wall: (y: number) => number) {
  m.of(GEAR.PRINT, which).sheet({ rows: 1, cols: 48, thick: 0.004, paint: 0xffffff, back: WHITE, skin: (u, v) => [v, u], at: (u, v, o) => {
    const a = (v - 0.5) * arc, y = y0 + (y1 - y0) * u, w = wall(y) + 0.004;
    return o.set(Math.sin(a) * w, y, Math.cos(a) * w);
  } });
}

/** a screw or snap cap standing at height y, with `n` grip ribs round its skirt */
function cap(m: GearMesher, y: number, r: number, h: number, n: number, hue: number, gloss = 0.45) {
  m.plastic(gloss).lathe(v3(0, y, 0), Y, [[0, 0], [r, 0], [r, h], [r - 0.03, h], [r - 0.045, h - 0.012], [0, h - 0.012]], 72, hue, 0.012);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r;
    m.beam([v3(x, y + 0.02, z), v3(x, y + h - 0.025, z)], 0.02, 0.013, v3(Math.sin(a), 0, Math.cos(a)), hue, 0.35);
  }
}

/** one torn flake at `at`, facing `n`, a little cupped */
function flake(m: GearMesher, at: Vector3, n: Vector3, r: number, turn: number, hue: Color) {
  const x = new Vector3().crossVectors(n, Math.abs(n.y) > 0.8 ? v3(1, 0, 0) : Y).normalize(), y = new Vector3().crossVectors(n, x), N = 9;
  m.plastic(0.1);
  // (drawn from both sides: some of it is seen from behind through the plastic)
  for (const s of [1, -1]) {
    const face = n.clone().multiplyScalar(s), mid = m.vert(at.clone(), hue, 0, 0, face), ring: number[] = [];
    for (let k = 0; k < N; k++) {
      const a = turn + (k / N) * TAU, w = r * (0.78 + 0.3 * Math.sin(turn * 7 + k * 2.4));
      ring.push(m.vert(at.clone().addScaledVector(x, Math.cos(a) * w).addScaledVector(y, Math.sin(a) * w).addScaledVector(n, r * 0.16 * Math.sin(a * 2 + turn * 3)), hue, 0, 0, face));
    }
    for (let k = 0; k < N; k++) s > 0 ? m.tri(mid, ring[k], ring[(k + 1) % N]) : m.tri(mid, ring[(k + 1) % N], ring[k]);
  }
}

/** clear walls with a thick floor, open at the top (the cap closes it) */
function clearBody(m: GearMesher, profile: [number, number][], cover: number, hue: number) {
  m.clear(cover).lathe(O, Y, profile, 72, hue, 0.02);
}

export function flakeTub(): BufferGeometry {
  const m = new GearMesher(), r = rng(31), R = 0.4, IN = R - 0.022, TOP = 0.66, c = new Color();
  // the food: a dark core so the light doesn't shine through, flakes pressed flat against the wall and heaped on top
  m.of(GEAR.SPONGE).lathe(O, Y, [[0, 0.035], [IN - 0.03, 0.035], [IN - 0.025, TOP - 0.04], [0, TOP - 0.01]], 48, 0x8a4a24, 0.02);
  for (let i = 0; i < 1000; i++) {
    const a = r() * TAU, wall = i < 780, d = wall ? IN - 0.004 - 0.02 * r() : Math.sqrt(r()) * (IN - 0.05);
    const y = wall ? 0.05 + (TOP - 0.06) * r() : TOP - 0.02 + 0.03 * r();
    const n = wall ? v3(Math.sin(a) + (r() - 0.5) * 0.5, (r() - 0.4) * 0.6, Math.cos(a) + (r() - 0.5) * 0.5) : v3(r() - 0.5, 1.1, r() - 0.5);
    c.setHex(FLAKES[Math.floor(r() * FLAKES.length)]).multiplyScalar(0.8 + 0.35 * r());
    flake(m, v3(Math.sin(a) * d, y, Math.cos(a) * d), n.normalize(), 0.022 + 0.026 * r(), r() * 6, c);
  }
  clearBody(m, [[0, 0.02], [0.33, 0.02], [0.345, 0], [0.375, 0], [R, 0.03], [R, 0.83]], 0.07, 0xdfeaea);
  label(m, PRINT.FLAKES, 0.12, 0.52, 3.5, () => R);
  cap(m, 0.8, 0.425, 0.17, 60, 0xd2452c);
  return m.build();
}

export function pelletJar(): BufferGeometry {
  const m = new GearMesher(), r = rng(12), R = 0.43, IN = R - 0.022, TOP = 0.54, c = new Color();
  m.of(GEAR.SPONGE).lathe(O, Y, [[0, 0.035], [IN - 0.04, 0.035], [IN - 0.035, TOP - 0.03], [0, TOP - 0.01]], 48, 0x5c2c16, 0.02);
  const drop = (at: Vector3, s: number) => {
    c.setHex(PELLETS[Math.floor(r() * PELLETS.length)]).multiplyScalar(0.85 + 0.35 * r());
    m.plastic(0.12).ball(at, s, 9, 6, c.getHex());
  };
  // packed against the wall in uneven rows, and loose on top
  for (let row = 0; row < 16; row++) for (let k = 0; k < 74; k++) {
    const a = ((k + (row % 2) * 0.5 + (r() - 0.5) * 0.5) / 74) * TAU, s = 0.0165 + 0.005 * r(), d = IN - s - 0.012 * r();
    drop(v3(Math.sin(a) * d, 0.05 + row * 0.031 + (r() - 0.5) * 0.012, Math.cos(a) * d), s);
  }
  for (let i = 0; i < 300; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * (IN - 0.02);
    drop(v3(Math.sin(a) * d, TOP - 0.02 + 0.02 * r() + 0.03 * (1 - d / IN), Math.cos(a) * d), 0.018 + 0.005 * r());
  }
  clearBody(m, [[0, 0.02], [0.36, 0.02], [0.375, 0], [0.4, 0], [R, 0.04], [R, 0.64], [0.4, 0.69], [0.4, 0.75]], 0.07, 0xdfeaea);
  label(m, PRINT.PELLETS, 0.11, 0.44, 3.5, () => R);
  cap(m, 0.7, 0.425, 0.18, 60, 0x1f5f94);
  return m.build();
}

export function brineJar(): BufferGeometry {
  const m = new GearMesher(), r = rng(5), R = 0.36, IN = R - 0.03, TOP = 0.66, c = new Color();
  // live nauplii: a salmon cloud in salt water, thickest where they crowd to the light near the top
  const p = v3(0, 0, 0);
  for (let i = 0; i < 1700; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * (IN - 0.02), up = i % 3 ? r() ** 0.55 : r();
    p.set(Math.sin(a) * d, 0.07 + (TOP - 0.09) * up, Math.cos(a) * d);
    const s = 0.0034 + 0.0026 * r(), t = r() * TAU, l = s * 2.1;
    c.setHex(0xe8703c).multiplyScalar(0.8 + 0.5 * r());
    m.plastic(0.2).beam([v3(p.x - Math.cos(t) * l, p.y - s * (r() - 0.5) * 3, p.z - Math.sin(t) * l), v3(p.x + Math.cos(t) * l, p.y, p.z + Math.sin(t) * l)], s * 1.5, s * 1.5, Y, c.getHex(), 0.4);
  }
  m.clear(0.2).lathe(O, Y, [[0, 0.05], [IN, 0.05], [IN, TOP], [0, TOP]], 64, 0xf0b08c, 0.012); // the water
  clearBody(m, [[0, 0.03], [0.28, 0.03], [0.3, 0], [0.33, 0], [R, 0.04], [R, 0.68], [0.345, 0.73], [0.3, 0.77], [0.3, 0.84]], 0.06, 0xd5e6e4);
  label(m, PRINT.BRINE, 0.14, 0.38, 2.5, () => R);
  // a gold metal lid
  m.metal(0.55).lathe(v3(0, 0.79, 0), Y, [[0, 0], [0.332, 0], [0.34, 0.012], [0.33, 0.026], [0.33, 0.12], [0.31, 0.135], [0.27, 0.135], [0.26, 0.125], [0, 0.125]], 72, 0xc79a4a, 0.008);
  return m.build();
}

export function medicineBottle(): BufferGeometry {
  const m = new GearMesher(), R = 0.3;
  // what is in it, then the amber glass round it
  m.clear(0.55).lathe(O, Y, [[0, 0.04], [R - 0.03, 0.04], [R - 0.03, 0.5], [0, 0.5]], 64, 0x5a2408, 0.02);
  clearBody(m, [[0, 0.025], [0.24, 0.025], [0.255, 0], [0.275, 0], [R, 0.03], [R, 0.54], [0.285, 0.6], [0.24, 0.655], [0.17, 0.685], [0.14, 0.7], [0.14, 0.76]], 0.62, 0x9c4a12);
  label(m, PRINT.MEDICINE, 0.09, 0.48, 4.2, () => R);
  // the dropper: a ribbed white collar, a rubber bulb
  cap(m, 0.7, 0.18, 0.13, 36, WHITE, 0.4);
  m.rubber().lathe(v3(0, 0.81, 0), Y, [[0, 0], [0.115, 0], [0.118, 0.03], [0.1, 0.05], [0.098, 0.08], [0.105, 0.13], [0.102, 0.18], [0.085, 0.215], [0.05, 0.236], [0, 0.243]], 40, 0x2a2e31, 0.012);
  return m.build();
}

export function conditionerBottle(): BufferGeometry {
  const m = new GearMesher(), R = 0.29;
  const wall: [number, number][] = [[0, 0.02], [0.23, 0.02], [0.245, 0], [0.265, 0], [R, 0.035], [R, 0.6], [0.283, 0.655], [0.25, 0.71], [0.19, 0.75], [0.14, 0.77], [0.135, 0.83]];
  m.clear(0.45).lathe(O, Y, [[0, 0.03], [R - 0.022, 0.035], [R - 0.022, 0.62], [0, 0.62]], 64, 0x1676b8, 0.02);
  clearBody(m, wall, 0.3, 0x58ace0);
  label(m, PRINT.CONDITIONER, 0.1, 0.56, 4.2, () => R);
  // a tall cap that is also the measuring cup, a step round its foot
  cap(m, 0.77, 0.185, 0.06, 40, WHITE, 0.4);
  m.plastic(0.5).lathe(v3(0, 0.82, 0), Y, [[0, 0], [0.165, 0], [0.15, 0.19], [0.135, 0.2], [0, 0.2]], 56, WHITE, 0.014);
  return m.build();
}

/** the pack an item of food or care is sold in (reef salt has its bucket: saltBucket.ts) */
export const CARE_PACKS: Record<string, () => BufferGeometry> = { flakes: flakeTub, pellets: pelletJar, brine: brineJar, medicine: medicineBottle, conditioner: conditionerBottle };
