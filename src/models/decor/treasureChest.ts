// Treasure Chest: a small sea chest of oak boards, bound in wrought iron, with a barrel lid of staves propped open on a heap
// of struck gold coins and a cut ruby. About 9 cm wide, like the ones sold for tanks.
import { type BufferGeometry, Matrix4, Vector3 } from "three";
import { valueNoise } from "#models/critters/kit";
import { rng } from "#models/geo";
import { blend, v3 } from "#models/reef/kit";
import { CRAFT, CraftMesher, type Paint } from "./craft";

const W = 0.42, D = 0.235; // half its width and depth
const LOW = -0.02, TOP = 0.35, WALL = 0.03;
const HIGH = 0.165; // how far the lid bulges
const OPEN = 1.2; // how far the lid is swung back

const OAK = 0x8a5a33, OAK_DARK = 0x57371f, INSIDE = 0x563824, IRON = 0x33322f, BRASS = 0x9a7434, GOLD = 0xd9a02c;

export function treasureChest(): BufferGeometry {
  const m = new CraftMesher(), r = rng(41);
  // darker and greener toward the gravel
  const oak: Paint = (_u, _v, p, o) => blend(0x3c3a20, OAK, 0.25 + p.y * 3.2, 1, o);

  // ---- the box: three boards to a side, on a plinth
  const h = TOP - LOW, along = v3(2 * W, 0, 0), up = v3(0, h, 0), deep = v3(0, 0, -2 * D + 2 * WALL);
  m.board(v3(-W, LOW, D - WALL / 2), along, up, WALL, 3, CRAFT.WOOD, oak, 0.1, INSIDE);
  m.board(v3(W, LOW, -D + WALL / 2), along.clone().negate(), up, WALL, 3, CRAFT.WOOD, oak, 0.35, INSIDE);
  m.board(v3(W - WALL / 2, LOW, D - WALL), deep, up, WALL, 3, CRAFT.WOOD, oak, 0.6, INSIDE);
  m.board(v3(-W + WALL / 2, LOW, -D + WALL), deep.clone().negate(), up, WALL, 3, CRAFT.WOOD, oak, 0.8, INSIDE);
  m.board(v3(-W, 0, -D), v3(0, 0, 2 * D), along, WALL, 3, CRAFT.WOOD, OAK_DARK, 0.2);
  const Y = v3(0, 1, 0);
  for (const s of [-1, 1]) {
    m.of(CRAFT.WOOD, 0, 0.3 + s * 0.2).beam([v3(-W - 0.028, 0.065, s * (D + 0.008)), v3(W + 0.028, 0.065, s * (D + 0.008))], 0.04, 0.09, Y, oak, 0.3);
    m.of(CRAFT.WOOD, 0, 0.7 + s * 0.2).beam([v3(s * (W + 0.008), 0.065, -D), v3(s * (W + 0.008), 0.065, D)], 0.04, 0.09, Y, oak, 0.3);
  }

  // ---- ironwork on the box
  const strap = (a: Vector3, b: Vector3, out: Vector3, wide: number, nails: number) => {
    m.of(CRAFT.IRON, 0, r()).beam([a, b], wide, 0.014, out, IRON, 0.3);
    for (let i = 0; i < nails; i++) m.stud(a.clone().lerp(b, (i + 0.5) / nails).addScaledVector(out, 0.007), out, 0.0095, 0x4a4742, 6);
  };
  const F = v3(0, 0, 1), B = v3(0, 0, -1);
  for (const x of [-0.24, 0.24]) {
    strap(v3(x, 0.105, D + 0.005), v3(x, TOP, D + 0.005), F, 0.05, 3);
    strap(v3(x, 0.105, -D - 0.005), v3(x, TOP, -D - 0.005), B, 0.05, 3);
  }
  for (const s of [-1, 1]) {
    const X = v3(s, 0, 0);
    for (const e of [-1, 1]) {
      strap(v3(s * (W - 0.018), 0.105, e * (D + 0.004)), v3(s * (W - 0.018), TOP, e * (D + 0.004)), v3(0, 0, e), 0.044, 4);
      strap(v3(s * (W + 0.004), 0.105, e * (D - 0.018)), v3(s * (W + 0.004), TOP, e * (D - 0.018)), X, 0.044, 4);
    }
    // a drop handle on each end
    m.of(CRAFT.IRON, 0, 0.4);
    for (const z of [-0.075, 0.075]) m.ball(v3(s * (W + 0.014), 0.255, z), v3(0.016, 0.022, 0.018), 8, 6, IRON);
    m.tube(Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * Math.PI;
      return v3(s * (W + 0.024 + 0.012 * Math.sin(a)), 0.25 - 0.075 * Math.sin(a), -0.075 * Math.cos(a));
    }), 0.0095, 7, IRON);
  }
  // the lock: a brass plate with a keyhole
  m.of(CRAFT.IRON, 0, 0.6).beam([v3(0, 0.2, D + 0.006), v3(0, 0.335, D + 0.006)], 0.115, 0.016, F, BRASS, 0.3);
  m.stud(v3(0, 0.285, D + 0.013), F, 0.016, 0x0b0a09, 9);
  m.beam([v3(0, 0.235, D + 0.0145), v3(0, 0.28, D + 0.0145)], 0.012, 0.004, F, 0x0b0a09);
  for (const x of [-0.044, 0.044]) for (const y of [0.217, 0.318]) m.stud(v3(x, y, D + 0.014), F, 0.008, BRASS, 6);

  // ---- the lid: staves over a barrel, swung back on its hinges
  const arc = (t: number, lift: number, x: number, o: Vector3) => o.set(x, Math.sin(t * Math.PI) * (HIGH + lift), Math.cos(t * Math.PI) * (D + lift));
  const girth = Math.PI * ((HIGH + D) / 2);
  m.moved(new Matrix4().makeTranslation(0, TOP + 0.012, -D).multiply(new Matrix4().makeRotationX(-OPEN)).multiply(new Matrix4().makeTranslation(0, 0, D)), () => {
    const lid: Paint = (_u, v, _p, o) => blend(OAK_DARK, OAK, 0.75 + 0.5 * (valueNoise(v * 9, 1, 2, 5) - 0.5), 1, o);
    m.of(CRAFT.WOOD, girth / 9, 0.45).sheet({ rows: 2, cols: 27, thick: 0.026, paint: lid, back: INSIDE, at: (u, v, o) => arc(v, -0.013, W * (1 - 2 * u), o), skin: (u, v) => [u * 2 * W, v * girth * 0.9999] });
    for (const s of [-1, 1]) {
      m.of(CRAFT.WOOD, 0.085, 0.2 + s * 0.1).sheet({
        rows: 20, cols: 2, thick: 0.026, paint: lid, back: lid,
        at: (u, v, o) => o.set(s * (W - 0.013), Math.max(0.002, Math.sin(u * Math.PI)) * (HIGH - 0.02) * v, -s * Math.cos(u * Math.PI) * (D - 0.02)),
        skin: (u, v) => [-Math.cos(u * Math.PI) * D, v * Math.sin(u * Math.PI) * HIGH],
      });
      // its rim along the front and the back
      m.of(CRAFT.WOOD, 0, 0.5 + s * 0.1).beam([v3(-W, 0.014, s * (D - 0.012)), v3(W, 0.014, s * (D - 0.012))], 0.034, 0.03, Y, lid, 0.25);
    }
    const bands: [number, number][] = [[-0.24, 0.05], [0.24, 0.05], [-W + 0.02, 0.046], [W - 0.02, 0.046]];
    for (const [x, wide] of bands) {
      m.of(CRAFT.IRON, 0, x + 1).beam(Array.from({ length: 25 }, (_, i) => arc(i / 24, 0.006, x, new Vector3())), wide, 0.013, (t) => v3(0, Math.sin(t * Math.PI) / HIGH, Math.cos(t * Math.PI) / D).normalize(), IRON, 0.3);
      for (let i = 0; i < 6; i++) {
        const t = (i + 0.5) / 6;
        m.stud(arc(t, 0.0125, x, new Vector3()), v3(0, Math.sin(t * Math.PI) / HIGH, Math.cos(t * Math.PI) / D), 0.0095, 0x4a4742, 6);
      }
    }
    // the hasp hangs from the middle of the lid's front edge
    m.of(CRAFT.IRON, 0, 0.9).beam([arc(0.12, 0.008, 0, new Vector3()), v3(0, 0.02, D + 0.01), v3(0, -0.05, D + 0.012)], 0.05, 0.012, (t) => (t < 0.4 ? v3(0, 0.45, 0.9) : F), BRASS, 0.3);
  });

  // ---- the hoard: a mound of coins lying every way, the top ones whole, the rest a glint between them
  const heap = (x: number, z: number) => 0.3 + 0.105 * Math.exp(-((x + 0.04) ** 2 / 0.07 + (z + 0.02) ** 2 / 0.03)) + 0.03 * (valueNoise(x * 7, 1.5, z * 7, 9) - 0.5);
  m.of(CRAFT.GOLD, 0, 0.5).sheet({ rows: 16, cols: 10, thick: 0.02, paint: 0x7a5312, at: (u, v, o) => {
    const x = (W - WALL) * (2 * v - 1), z = (D - WALL) * (2 * u - 1);
    return o.set(x, heap(x, z) - 0.02, z);
  } });
  const lie = (x: number, z: number) => v3(heap(x - 0.02, z) - heap(x + 0.02, z), 0.04, heap(x, z - 0.02) - heap(x, z + 0.02)).normalize();
  const coins: [number, number][] = [];
  for (let i = 0; i < 900 && coins.length < 118; i++) {
    const x = (r() * 2 - 1) * (W - 0.065), z = (r() * 2 - 1) * (D - 0.06);
    // (only as close to each other as coins that overlap by half)
    if (coins.some(([a, b]) => Math.hypot(a - x, b - z) < 0.038)) continue;
    coins.push([x, z]);
    const tip = 0.75 * r() * r(), a = r() * 6.28;
    m.coin(v3(x, heap(x, z) - 0.006 + 0.012 * r(), z), lie(x, z).add(v3(Math.cos(a) * tip, 0, Math.sin(a) * tip)), 0.034 + 0.006 * r(), 0.007, blend_(r()), r());
  }
  // a few have rolled out
  for (const [x, z, tip] of [[0.3, 0.37, 0], [0.235, 0.405, 0.25], [-0.13, 0.36, 0.1], [-0.42, 0.33, 0], [0.5, 0.27, 0.15]] as const) m.coin(v3(x, 0.062 + tip * 0.05, z), v3(tip, 1, tip * 0.6), 0.038, 0.007, GOLD, x + 1);
  m.gem(v3(0.05, heap(0.05, 0.05) + 0.034, 0.05), v3(0.35, 1, 0.55), 0.05, 0xc01030, 0.3);
  m.gem(v3(-0.2, heap(-0.2, 0.09) + 0.02, 0.09), v3(-0.5, 1, 0.5), 0.027, 0x0f8a4a, 0.7);
  return m.build();
}

/** gold from pale to deep */
function blend_(t: number): number {
  return t < 0.3 ? 0xe8b944 : t < 0.7 ? GOLD : 0xbf8420;
}
