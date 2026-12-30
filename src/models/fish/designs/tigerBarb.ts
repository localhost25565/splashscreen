// Tiger Barb (Puntigrus tetrazona): a short, deep golden body with four black bars (through the eye, before the dorsal fin,
// above the anal fin and at the tail root), large scales with dusky edges, a red snout, a black dorsal edged in red, and
// red on the pelvic fins and the outer rays of the tail.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";

const sm = MathUtils.smoothstep;
const _c = new Color();
const GOLD = 0xdca544, BACK = 0x8a6a34, BELLY = 0xf0e2bc, BAR = 0x10120f, RED = 0xd0301a, CLEAR = 0xe6cba2;
/** [middle (t), half-width, how far down the flank it runs (v), lean] */
const BARS: [number, number, number, number][] = [[0.875, 0.026, -0.62, 0.1], [0.68, 0.035, -0.78, 0.06], [0.315, 0.034, -0.95, -0.03], [0.035, 0.034, -1.2, 0]];

/** black at the root, red at the edge */
const dipped = (to: number): FinPaint => (_s, u, _y, _z, o) => {
  const k = sm(u, to, to + 0.16);
  o.setHex(BAR).lerp(_c.setHex(RED), k);
  return 2.4 - k * 0.9;
};

export const tigerBarb: LifeDesign = {
  id: "barb",
  shape: {
    t: [0, 0.07, 0.18, 0.33, 0.48, 0.59, 0.7, 0.8, 0.88, 0.94, 0.98, 1],
    top: [0.074, 0.074, 0.1, 0.17, 0.236, 0.256, 0.234, 0.188, 0.138, 0.092, 0.052, 0.016],
    bot: [-0.068, -0.07, -0.106, -0.184, -0.236, -0.252, -0.242, -0.208, -0.16, -0.116, -0.076, -0.042],
    w: [0.01, 0.026, 0.044, 0.064, 0.08, 0.088, 0.09, 0.084, 0.07, 0.052, 0.034, 0.014],
    ridge: 0.5,
  },
  res: [104, 40, 0.75],
  scales: { rows: 10, cols: 21, edge: 0.42, to: 0.83 },
  gill: { t: 0.805, y: -0.03, back: 0.102, up: 0.142 },
  mouth: { t: 0.968, y: -0.04, lip: -0.02 },
  nostril: { t: 0.945, y: 0.034 },
  eye: { t: 0.875, y: 0.03, r: 0.05, iris: 0xc89a48, rim: 0x1c1812, pupil: 0.56, out: 0.34 },
  shine: 0.35,
  sheen: 0.15,
  web: 0.42,
  skin({ t, v, z }, o) {
    o.setHex(GOLD).lerp(_c.setHex(BACK), sm(v, 0.35, 0.95) * 0.75).lerp(_c.setHex(BELLY), sm(-v, 0.15, 0.8) * 0.85);
    let gloss = 0.5 + 0.2 * sm(-v, -0.2, 0.5) - 0.25 * sm(v, 0.5, 1);
    // a copper blush along the back edge of each bar's gap, a green-gold glint over the belly
    o.lerp(_c.setHex(0xc4722c), sm(v, -0.1, 0.5) * (1 - sm(v, 0.6, 1)) * 0.25);
    // the snout is red, deepest over the lips
    const red = sm(t, 0.915, 0.965) * (1 - sm(-v, 0.35, 0.9) * 0.6);
    o.lerp(_c.setHex(RED), red * 0.72);
    gloss *= 1 - red * 0.5;
    let b = 0;
    for (const [c, w, low, lean] of BARS) {
      const e = Math.abs(t - c - lean * (v - 0.2) * 0.2) + (valueNoise(t * 50, v * 9, 3) - 0.5) * 0.012;
      // the bars narrow as they come down the flank
      const k = 1 - 0.45 * sm(-v, 0.1, 1);
      b = Math.max(b, (1 - sm(e, w * k * 0.82, w * k * 1.25)) * sm(v, low, low + 0.35));
    }
    o.lerp(_c.setHex(BAR), b * 0.96);
    gloss = MathUtils.lerp(gloss, 0.12, b);
    // a dusky ridge along the top
    o.multiplyScalar(1 - 0.25 * sm(v, 0.85, 1) * (0.8 + 0.2 * Math.sin(z * 90)));
    return gloss;
  },
  fins: [
    {
      on: "tail", from: 1, to: -1, rays: 20, bow: 0.02,
      edge: [[0, 0.275, -0.8], [0.1, 0.235, -0.8], [0.28, 0.125, -0.715], [0.5, 0, -0.63], [0.72, -0.125, -0.715], [0.9, -0.235, -0.8], [1, -0.275, -0.8]],
      paint: (s, u, _y, _z, o) => {
        const out = sm(Math.abs(s - 0.5) * 2, 0.35, 0.85);
        o.setHex(CLEAR).lerp(_c.setHex(RED), out * 0.92 * (0.55 + 0.45 * sm(u, 0.05, 0.4)));
        o.lerp(_c.setHex(BAR), (1 - sm(u, 0.02, 0.12)) * 0.6);
        return 1 + out * 1.6;
      },
    },
    { on: "top", from: 0.6, to: 0.37, rays: 13, spines: 0.22, bow: 0.12, sunk: 0.025, edge: [[0, 0.45, -0.03], [0.18, 0.47, -0.08], [0.45, 0.4, -0.15], [0.8, 0.28, -0.215], [1, 0.215, -0.215]], paint: dipped(0.58) },
    { on: "bottom", from: 0.325, to: 0.17, rays: 9, spines: 0.18, bow: 0.12, sunk: 0.025, edge: [[0, -0.365, -0.27], [0.2, -0.375, -0.31], [0.6, -0.27, -0.375], [1, -0.17, -0.4]], paint: dipped(0.26) },
  ],
  pectoral: { t: 0.7, y: -0.125, len: 0.175, width: 0.105, paint: (_s, u, _y, _z, o) => void o.setHex(CLEAR).lerp(_c.setHex(0xe8b48a), 0.4 * u), off: 0.7, drop: 0.35 },
  pelvic: { t: 0.55, len: 0.17, width: 0.085, paint: (_s, u, _y, _z, o) => { o.setHex(RED).lerp(_c.setHex(0xe05a34), u * 0.6); return 2.6; }, back: 0.75, splay: 0.4 },
};
