// Moorish idol (Zanclus cornutus): a very tall, thin disc with a tube of a snout, banded black, white and yellow. One broad
// black band covers the head behind the snout and the chest, another crosses the rear body into the dorsal and anal fins;
// the tail is black with a white rim. An orange saddle edged in black sits on the snout, small horns grow in front of the
// eyes, and the front of the dorsal fin runs out into a long white streamer.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";
import { sample } from "#models/fish/kit";
import { mark } from "./finPaint";

const sm = MathUtils.smoothstep;
const _c = new Color();
const WHITE = 0xf2f1ea, YELLOW = 0xf6d61c, BLACK = 0x0b0a0c, ORANGE = 0xf0921c;

// ---- the pattern, traced from photos; it runs on from the body into the fins
/** the front band, over the head and chest */
const front = mark([
  [0.468, 0.48], [0.487, 0.36], [0.496, 0.26], [0.494, 0.15], [0.48, 0.04], [0.462, -0.06], [0.452, -0.16], [0.444, -0.28], [0.424, -0.37], [0.35, -0.47], [0.6, -0.52], [0.8, -0.38],
  [0.788, -0.21], [0.779, -0.1], [0.76, -0.02], [0.737, 0.05], [0.714, 0.12], [0.703, 0.18], [0.712, 0.26], [0.65, 0.38], [0.56, 0.47],
]);
/** the rear one */
const rear = mark([
  [0.165, 0.452], [0.225, 0.448], [0.276, 0.425], [0.285, 0.34], [0.263, 0.25], [0.232, 0.15], [0.207, 0.05], [0.193, -0.05], [0.19, -0.15], [0.198, -0.25], [0.203, -0.33], [0.178, -0.42], [0.1, -0.535],
  [0.074, -0.48], [0.074, -0.4], [0.07, -0.3], [0.063, -0.18], [0.058, -0.08], [0.063, 0], [0.081, 0.08], [0.12, 0.17], [0.16, 0.25], [0.188, 0.32], [0.194, 0.39],
]);
const saddle = mark([[0.807, 0.1], [0.84, 0.1], [0.873, 0.075], [0.867, 0.03], [0.855, -0.014], [0.843, -0.034], [0.829, -0.018], [0.817, 0.028]]);
const lips = mark([[0.884, -0.08], [0.888, -0.012], [0.912, 0.0], [0.94, 0.012], [0.965, 0.03], [0.985, 0.07], [1.06, 0.06], [1.06, -0.1], [0.96, -0.12]]);
/** thin white lines on the black: over the eye, beside it, and down the gill cover */
const lines = [
  mark([[0.6, 0.322], [0.64, 0.282], [0.672, 0.234], [0.686, 0.212]], true), mark([[0.684, 0.19], [0.69, 0.165], [0.685, 0.14]], true),
  mark([[0.683, -0.055], [0.71, -0.11], [0.717, -0.165], [0.711, -0.2], [0.703, -0.228]], true),
];
/** behind the middle of the rear band */
const behind = (t: number, y: number) => t < 0.135 + 0.27 * Math.max(0, y);

/** the soft colors under the marks: white, clouding into yellow between the bands; yellow at the tail */
function ground(t: number, y: number, o: Color) {
  o.setHex(WHITE);
  // (how far back from the front band's rear edge)
  const off = sample([0.36, 0.424, 0.444, 0.462, 0.48, 0.494, 0.496, 0.487, 0.468], [-0.47, -0.37, -0.28, -0.06, 0.04, 0.15, 0.26, 0.36, 0.48], y) - t;
  return o.lerp(_c.setHex(YELLOW), behind(t, y) ? 1 - sm(y, 0.445, 0.46) : sm(off, 0.05, 0.125) * sm(y, -0.33, -0.14) * (1 - sm(y, 0.36, 0.44)) * 0.92);
}
function pattern(t: number, y: number, skin: boolean, out: [number, number]) {
  const r = rear(t, y), white = Math.min(...lines.map((l) => l(t, y))) - 0.0038;
  // (a black band, a white line and a thin black one along its rear edge)
  const back = behind(t, y) && y < 0.44, thin = back && skin ? Math.abs(r - 0.0135) - 0.0026 : 1;
  out[0] = Math.max(Math.min(front(t, y), r, thin, lips(t, y), Math.abs(saddle(t, y)) - 0.0042, t + 0.024), -white);
  out[1] = Math.min(white, back ? r - 0.0125 : 1, Math.max(t + 0.012, -0.04 - t)); // (and white, then black, at the root of the tail)
}

const banded: FinPaint = (s, u, y, z, o) => {
  ground(z + 0.5, y, o).multiplyScalar(0.94 + 0.09 * valueNoise(z * 16, y * 16, 6));
  // the rear edge of both fins: a thin dark line, then white
  const back = sm(s, 0.32, 0.44);
  o.lerp(_c.setHex(BLACK), back * sm(u, 0.9, 0.925) * (1 - sm(u, 0.945, 0.96))).lerp(_c.setHex(WHITE), back * sm(u, 0.945, 0.965));
  return 1.1;
};
const tail: FinPaint = (s, u, _y, _z, o) => {
  // black, with a white rim that is broadest in the middle
  o.setHex(BLACK);
  const k = 0.93 - 0.17 * Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 2));
  o.lerp(_c.setHex(0xdde4ea), sm(u, k, k + 0.035));
  return 1.1 - 0.2 * sm(u, 0.94, 1);
};

export const moorishIdol: LifeDesign = {
  id: "idol",
  shape: {
    t: [0, 0.04, 0.09, 0.16, 0.24, 0.33, 0.42, 0.51, 0.56, 0.61, 0.66, 0.7, 0.735, 0.765, 0.8, 0.84, 0.9, 0.95, 0.982, 1],
    top: [0.058, 0.066, 0.135, 0.225, 0.3, 0.346, 0.37, 0.376, 0.352, 0.312, 0.268, 0.226, 0.184, 0.122, 0.073, 0.059, 0.055, 0.052, 0.039, 0.012],
    bot: [-0.07, -0.078, -0.15, -0.24, -0.318, -0.365, -0.388, -0.39, -0.381, -0.358, -0.325, -0.29, -0.254, -0.21, -0.135, -0.084, -0.055, -0.045, -0.033, -0.002],
    w: [0.005, 0.015, 0.026, 0.038, 0.05, 0.059, 0.064, 0.067, 0.067, 0.065, 0.061, 0.057, 0.052, 0.046, 0.037, 0.03, 0.024, 0.019, 0.012, 0.002],
    ridge: 0.95,
  },
  res: [230, 104, 0.88],
  scales: { rows: 110, cols: 120, edge: 0.06, to: 0.74, fins: 0.55 },
  gill: { t: 0.7, y: -0.05, back: 0.125, up: 0.19, slit: 0.3 },
  mouth: { t: 0.956, y: 0.0, lip: 0.008 },
  nostril: { t: 0.744, y: 0.12 },
  eye: { t: 0.655, y: 0.165, r: 0.031, iris: 0x34241a, rim: 0x0c0b0d, pupil: 0.58, out: 0.32 },
  wave: { k: 2.3, front: 0.08, amp: 0.5, start: 0.45 },
  sheen: 0.05,
  web: 0.95,

  marks: { colors: [BLACK, 0xf4f4f0], at: (t, y, _u, on, out) => { if (on !== "tail") pattern(t, y, on === "skin", out); else out[1] = Math.max(t + 0.012, -0.024 - t); } },

  skin({ t, y, z }, o) {
    ground(t, y, o);
    o.lerp(_c.setHex(ORANGE), 1 - sm(saddle(t, y), -0.004, 0.004));
    // the snout's upper lip is gray
    o.lerp(_c.setHex(0xaab2ba), sm(t, 0.9, 0.95) * 0.55);
    o.multiplyScalar(0.95 + 0.07 * valueNoise(z * 15, y * 15, 2));
    return front(t, y) < 0 || rear(t, y) < 0 ? 0.05 : 0.14;
  },

  fins: [
    { on: "tail", from: 1, to: -1, rays: 18, rows: 24, cols: 50, bow: 0.02, paint: tail, edge: [[0, 0.188, -0.722], [0.05, 0.172, -0.705], [0.2, 0.108, -0.662], [0.5, 0, -0.638], [0.8, -0.108, -0.662], [0.95, -0.176, -0.705], [1, -0.19, -0.72]] },
    {
      // the third spine carries the streamer; behind it the edge drops in a deep curve to the tail
      on: "top", from: 0.53, to: 0.04, rays: 42, spines: 0.14, rows: 28, cols: 250, bow: 0.1, sunk: 0.03, ripple: 0.02, paint: banded,
      edge: [[0, 0.388, 0.022], [0.03, 0.42, -0.03], [0.06, 0.458, -0.13], [0.09, 0.48, -0.28], [0.12, 0.486, -0.43], [0.145, 0.482, -0.56], [0.165, 0.468, -0.5], [0.19, 0.459, -0.425], [0.23, 0.452, -0.375], [0.3, 0.432, -0.345], [0.4, 0.39, -0.335], [0.52, 0.33, -0.35], [0.68, 0.245, -0.392], [0.85, 0.15, -0.442], [1, 0.07, -0.478]],
    },
    {
      on: "bottom", from: 0.44, to: 0.035, rays: 34, spines: 0.08, rows: 24, cols: 110, bow: 0.1, sunk: 0.03, ripple: 0.02, paint: banded,
      edge: [[0, -0.41, -0.09], [0.1, -0.436, -0.17], [0.25, -0.468, -0.27], [0.38, -0.505, -0.36], [0.46, -0.528, -0.41], [0.52, -0.512, -0.428], [0.6, -0.445, -0.431], [0.74, -0.33, -0.445], [0.88, -0.2, -0.472], [1, -0.082, -0.488]],
    },
  ],
  streamer: { path: [[0.448, -0.13], [0.471, -0.26], [0.479, -0.4], [0.479, -0.51], [0.471, -0.62], [0.441, -0.75], [0.394, -0.88], [0.332, -1.0], [0.262, -1.1]], r: 0.0105, color: 0xffffff, tip: 0xffffff },
  pectoral: {
    t: 0.53, y: -0.03, len: 0.24, width: 0.13, off: 0.4, drop: -0.7, rays: 17, cols: 28, rows: 12,
    paint: (s, u, _y, _z, o) => { o.setHex(0xb8c0c8).lerp(_c.setHex(0xe4ecf2), u).lerp(_c.setHex(BLACK), (1 - sm(s, 0.03, 0.1)) * 0.85).lerp(_c.setHex(ORANGE), (1 - sm(u, 0.05, 0.14)) * 0.8); return 0.85; },
  },
  pelvic: { t: 0.53, len: 0.25, width: 0.06, paint: (_s, _u, _y, _z, o) => { o.setHex(BLACK); return 1.05; }, back: 0.3, splay: 0.15 },
  spurs: [{ t: 0.726, y: 0.168, len: 0.032, h: 0.018, turn: 1.95, out: 0.45, color: 0x1a1816, tip: 0x0c0b0b }],
};
