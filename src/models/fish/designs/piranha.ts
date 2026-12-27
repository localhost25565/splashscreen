// Red Piranha (Pygocentrus nattereri): a deep, heavy-headed disc. A steep, blunt forehead, a short snout and a strong lower
// jaw that juts past the upper one, with the tips of its teeth showing between the lips; a steel-gray back over silver
// flanks that glitter with fine scales, a few soft dark spots, a red throat, belly and anal fin, and a red-tinged eye.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { spots } from "./finPaint";

const sm = MathUtils.smoothstep;
const _c = new Color();
const BACK = 0x39464c, SILVER = 0x96a4a8, RED = 0xc23414, ORANGE = 0xdf6a2a, DARK = 0x1c2226, FIN = 0x4a565a;

const dusky = (root: number, edge: number, from: number): FinPaint => (_s, u, _y, _z, o) => {
  const k = sm(u, from, from + 0.25);
  o.setHex(root).lerp(_c.setHex(edge), k);
  return 1.3 + 0.6 * k;
};

export const piranha: LifeDesign = {
  id: "piranha",
  shape: {
    t: [0, 0.06, 0.15, 0.28, 0.43, 0.56, 0.68, 0.79, 0.88, 0.94, 0.975, 0.991, 1],
    top: [0.058, 0.06, 0.096, 0.168, 0.232, 0.258, 0.258, 0.236, 0.194, 0.142, 0.092, 0.05, -0.016],
    bot: [-0.054, -0.06, -0.116, -0.204, -0.27, -0.296, -0.296, -0.272, -0.228, -0.18, -0.14, -0.108, -0.05],
    w: [0.01, 0.026, 0.045, 0.068, 0.085, 0.093, 0.097, 0.095, 0.084, 0.069, 0.053, 0.037, 0.01],
    ridge: 0.45,
  },
  res: [104, 56, 0.45],
  scales: { rows: 46, cols: 82, edge: 0.12, to: 0.79 },
  gleam: 0xe6f0ee,
  gill: { t: 0.8, y: -0.055, back: 0.118, up: 0.165 },
  mouth: { t: 0.925, y: -0.108, lip: -0.03 },
  jaw: { out: 0.034, wide: 0.007 },
  teeth: { n: 11, len: 0.017 },
  nostril: { t: 0.962, y: 0.046 },
  eye: { t: 0.872, y: 0.034, r: 0.039, iris: 0xb8402a, rim: 0x1c1512, pupil: 0.54, out: 0.3 },
  wave: { k: 3.4, front: 0.22, amp: 0.8 },
  shine: 0.45,
  sheen: 0.14,
  web: 0.94,
  skin(at, o) {
    const { t, v, y, z } = at;
    const back = sm(v, 0.0, 0.85);
    o.setHex(SILVER).lerp(_c.setHex(BACK), back * 0.92);
    // red from the throat along the belly to the anal fin, deepest under the gill covers
    const low = -v + 0.25 * sm(t, 0.62, 0.86) - 0.12 * (1 - sm(t, 0.2, 0.45));
    o.lerp(_c.setHex(ORANGE), sm(low, 0.0, 0.55) * 0.72);
    o.lerp(_c.setHex(RED), sm(low, 0.42, 0.95) * 0.85);
    // soft dark spots over the flank, as in a young adult
    const spot = spots(z, y, 13, 0.42, 0.55, 5) * sm(v, -0.35, 0.2) * (1 - sm(t, 0.74, 0.8));
    o.lerp(_c.setHex(DARK), spot * 0.42);
    // a brassy cheek; the top of the head and the snout nearly black
    o.lerp(_c.setHex(0xb08a4a), sm(t, 0.78, 0.84) * (1 - sm(t, 0.94, 0.99)) * (1 - sm(Math.abs(v + 0.02), 0.2, 0.55)) * 0.45);
    o.lerp(_c.setHex(0x2c3539), sm(t, 0.82, 0.94) * sm(v, 0.12, 0.6) * 0.8);
    o.lerp(_c.setHex(0x59646a), sm(t, 0.965, 1) * 0.55);
    at.gleam = sm(v, -0.55, 0) * (1 - sm(v, 0.7, 1)) * (1 - spot) * 0.7 * (1 - sm(t, 0.8, 0.9) * 0.6);
    return 0.72 - 0.4 * back - 0.35 * sm(low, 0.3, 0.8) - 0.3 * spot - 0.3 * sm(t, 0.95, 1);
  },
  fins: [
    { on: "tail", from: 1, to: -1, rays: 22, bow: 0.02, rows: 10, edge: [[0, 0.275, -0.735], [0.08, 0.25, -0.76], [0.28, 0.13, -0.705], [0.5, 0, -0.66], [0.72, -0.13, -0.705], [0.92, -0.25, -0.76], [1, -0.275, -0.735]], paint: dusky(FIN, 0x111416, 0.62) },
    { on: "top", from: 0.6, to: 0.36, rays: 17, spines: 0.1, bow: 0.14, sunk: 0.03, edge: [[0, 0.41, -0.05], [0.16, 0.432, -0.1], [0.42, 0.37, -0.165], [0.75, 0.29, -0.225], [1, 0.225, -0.24]], paint: dusky(FIN, DARK, 0.35) },
    { on: "bottom", from: 0.4, to: 0.1, rays: 30, spines: 0.06, bow: 0.13, rows: 10, sunk: 0.03, edge: [[0, -0.4, -0.13], [0.1, -0.41, -0.18], [0.3, -0.335, -0.26], [0.6, -0.235, -0.36], [1, -0.115, -0.45]], paint: dusky(0xb02c12, 0x16100f, 0.6) },
  ],
  adipose: { t: 0.22, h: 0.04, len: 0.065, color: 0x343e42 },
  pectoral: { t: 0.7, y: -0.17, len: 0.18, width: 0.12, paint: (_s, u, _y, _z, o) => { o.setHex(ORANGE).lerp(_c.setHex(0xe8b090), u * 0.7); return 0.9; }, off: 0.7, drop: 0.35 },
  pelvic: { t: 0.56, len: 0.105, width: 0.06, paint: dusky(RED, 0xd86a3c, 0.5), back: 0.7 },
};
