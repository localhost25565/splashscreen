// Black Seiryu Stone: a group of dark limestone crags, set as an aquascaper would: one tall stone leaning a little, a
// second leaning along with it, and small ones at their feet. Rain has eaten deep folds with sharp crests between them down
// every side; white calcite runs through it in veins (drawn per pixel: scene/stoneSkin.ts).
import { type BufferGeometry, Vector3 } from "three";
import { valueNoise } from "#models/critters/kit";
import { ball, blend, carve, smooth, v3 } from "#models/reef/kit";
import { STONE, StoneMesher } from "./stone";

const DARK = 0x24282d;
const PALE = 0x737b83;

/** where a crag stands, half its width, height and depth, how it leans (to the side, forward) and turns, its number, and how far its veins are moved */
interface Crag {
  at: [number, number];
  half: [number, number, number];
  lean: [number, number];
  turn: number;
  seed: number;
  cell: number;
  veins?: number;
}
const CRAGS: Crag[] = [
  { at: [-0.04, -0.05], half: [0.36, 1.32, 0.3], lean: [0.16, 0.04], turn: 0.3, seed: 3, cell: 0.034 },
  { at: [-0.54, 0.1], half: [0.26, 0.88, 0.25], lean: [0.26, 0.1], turn: -0.5, seed: 11, cell: 0.033 },
  { at: [0.5, 0.08], half: [0.3, 0.52, 0.25], lean: [-0.2, 0.05], turn: 0.7, seed: 23, cell: 0.033 },
  { at: [0.14, 0.43], half: [0.21, 0.27, 0.17], lean: [0.1, 0.2], turn: 0.2, seed: 31, cell: 0.03, veins: 0.3 },
  { at: [-0.33, 0.46], half: [0.12, 0.13, 0.1], lean: [0.1, 0], turn: 1, seed: 48, cell: 0.026, veins: 0.5 },
];

function crag(m: StoneMesher, o: Crag) {
  const [w, h, d] = o.half, cs = Math.cos(o.turn), sn = Math.sin(o.turn), big = Math.min(1, w / 0.3);
  // flat breaks: the block it once was
  const breaks = [0.4, 1.9, 3.1, 4.4, 5.6].map((a, i) => {
    const t = a + valueNoise(i * 3.7, o.seed, 1) * 0.9, up = 0.12 + 0.35 * valueNoise(i * 2.3, o.seed, 5);
    return { n: new Vector3(Math.cos(t), up, Math.sin(t)).normalize(), at: 0.74 + 0.18 * valueNoise(i * 1.9, o.seed, 9) };
  });
  /** the way into its own space: straightened up, 0 at the bed, 1 across */
  const own = (x: number, y: number, z: number, out: Vector3) => {
    const a = x - o.at[0] - y * o.lean[0], c = z - o.at[1] - y * o.lean[1];
    return out.set(a * cs + c * sn, y, c * cs - a * sn);
  };
  const p = new Vector3();
  const whole = (x: number, y: number, z: number) => {
    own(x, y, z, p);
    let k = ball(p.x, p.y, p.z, 0, h * 0.2, 0, w * 1.12, h * 0.8, d * 1.12);
    for (const b of breaks) k = Math.max(k, p.x * b.n.x + (p.y - h * 0.2) * b.n.y * (w / h) * 1.6 + p.z * b.n.z - b.at * (w * Math.abs(b.n.x) + d * Math.abs(b.n.z)));
    return Math.max(k, -0.09 - y);
  };
  const folded = (x: number, y: number, z: number) => {
    const k = whole(x, y, z);
    if (Math.abs(k) > 0.22) return k;
    own(x, y, z, p);
    // the folds run up the stone, bending and forking: sharp crests, round gullies
    const bend = (valueNoise(p.x * 2.1, p.y * 2.4, p.z * 2.1, o.seed + 5) - 0.5) * 0.35, q = 1 / big ** 0.6;
    const f = Math.abs(valueNoise((p.x + bend) * 5.4 * q, p.y * 1.5 * q, (p.z - bend) * 5.4 * q, o.seed) - 0.5) * 2;
    const g = Math.abs(valueNoise((p.x - bend) * 11 * q, p.y * 4.4 * q, (p.z + bend) * 11 * q, o.seed + 1) - 0.5) * 2;
    const bite = Math.max(0, valueNoise(p.x * 7, p.y * 6, p.z * 7, o.seed + 2) - 0.58);
    const fold = smooth(0.02, 0.75, f) * 0.15 + smooth(0.02, 0.8, g) * 0.05 + bite * 0.2 - 0.05;
    const foot = big * (0.3 + 0.7 * smooth(0, 0.28 * Math.min(1, h / 0.5), y)); // (the foot stays whole, or it wears into crumbs and holes)
    const core = ball(p.x, p.y, p.z, 0, h * 0.2, 0, w * 0.62, h * 0.7, d * 0.62); // (no fold goes right through)
    return Math.max(Math.min(k + fold * foot, core), -0.09 - y);
  };
  const lx = Math.max(0, o.lean[0] * h), hx = Math.min(0, o.lean[0] * h), lz = Math.max(0, o.lean[1] * h), hz = Math.min(0, o.lean[1] * h), r = Math.max(w, d) * 1.2 + 0.08;
  const s = carve(folded, whole, v3(o.at[0] - r + hx, -0.14, o.at[1] - r + hz), v3(o.at[0] + r + lx, h + 0.1, o.at[1] + r + lz), o.cell);
  // how deep in a fold each spot is: how much of the whole block has been eaten away there
  s.at.forEach((v, i) => (s.open[i] = smooth(0.2, 0.0, Math.max(0, -whole(v.x, v.y, v.z)) / big) * (0.45 + 0.55 * smooth(0, 0.3, v.y))));
  m.solid(s, STONE.CRAG, (v, n, open, out) => blend(DARK, PALE, 0.12 + open * 0.55 + n.y * 0.2 + (valueNoise(v.x * 3, v.y * 3, v.z * 3, o.seed) - 0.5) * 0.5, 1, out), o.veins);
}

export function blackSeiryu(): BufferGeometry {
  const m = new StoneMesher();
  for (const c of CRAGS) crag(m, c);
  return m.build();
}
