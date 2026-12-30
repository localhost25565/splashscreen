// Blue tang (Paracanthurus hepatus): a flat, oval surgeonfish in royal blue with the black "painter's palette": a band
// from the eye along the back to the tail and a second one below it, joined behind the pectoral fin round an oval window
// of blue. A yellow wedge starts at the point of the small spine on the tail root and fills the tail between its black
// edges; the low dorsal and anal fins are blue with a black rim, and the pectoral fins are tipped with yellow.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";
import { mark } from "./finPaint";

const sm = MathUtils.smoothstep;
const _c = new Color();
const BLUE = 0x1c52ea, SKY = 0x3f86f6, DEEP = 0x1a36c8, BLACK = 0x07080f, YELLOW = 0xf8d410;

/** the black palette and the blue window in it, traced from photos */
const palette = mark([
  [-0.1, 0.12], [0.04, 0.12], [0.14, 0.17], [0.25, 0.215], [0.38, 0.225], [0.5, 0.21], [0.6, 0.207], [0.7, 0.197], [0.76, 0.168], [0.81, 0.128], [0.85, 0.098], [0.885, 0.07], [0.882, 0.02],
  [0.85, 0.006], [0.812, 0.03], [0.785, 0.07], [0.757, 0.103], [0.72, 0.123], [0.68, 0.128], [0.652, 0.12], [0.636, 0.095], [0.628, 0.05], [0.602, 0.005], [0.56, -0.026], [0.5, -0.043], [0.42, -0.05], [0.2, -0.053], [0.04, -0.052], [-0.1, -0.055],
]);
const pane = mark([[0.3, 0.042], [0.322, 0.078], [0.38, 0.105], [0.47, 0.122], [0.56, 0.128], [0.61, 0.118], [0.612, 0.09], [0.597, 0.05], [0.57, 0.02], [0.52, 0.006], [0.44, 0.0], [0.36, 0.006], [0.315, 0.02]]);
/** how far outside the black a spot is, and outside the yellow wedge on the tail */
const black = (t: number, y: number) => Math.max(palette(t, y), -pane(t, y));
const wedge = (t: number, y: number) => (Math.abs(y - 0.004) - (t > -0.03 ? (0.078 - t) * 0.5 : 0.054 + (-0.03 - t) * 0.27)) * 0.9;

/** blue fins with a black rim */
const rimmed: FinPaint = (_s, u, y, z, o) => {
  o.setHex(BLUE).lerp(_c.setHex(SKY), 0.35 * sm(u, 0.1, 0.5) * (1 - sm(u, 0.5, 0.8)));
  o.multiplyScalar(0.92 + 0.14 * valueNoise(z * 18, y * 18, 5));
  o.lerp(_c.setHex(BLACK), sm(u, 0.76, 0.86));
  return 1.08;
};
/** yellow between two black edges that widen toward the tips */
const tail: FinPaint = (s, u, _y, _z, o) => {
  o.setHex(BLACK);
  return 1.08 - 0.4 * sm(u, 0.93, 1) * (1 - sm(Math.abs(s - 0.5) * 2, 0.6, 0.7));
};

export const blueTang: LifeDesign = {
  id: "tang",
  shape: {
    t: [0, 0.05, 0.11, 0.2, 0.3, 0.42, 0.54, 0.64, 0.71, 0.77, 0.82, 0.865, 0.91, 0.95, 0.98, 0.993, 1],
    top: [0.058, 0.066, 0.118, 0.176, 0.206, 0.221, 0.231, 0.235, 0.228, 0.205, 0.172, 0.132, 0.082, 0.022, -0.032, -0.062, -0.088],
    bot: [-0.05, -0.06, -0.125, -0.198, -0.248, -0.283, -0.302, -0.305, -0.297, -0.28, -0.258, -0.23, -0.196, -0.16, -0.13, -0.116, -0.1],
    w: [0.005, 0.02, 0.034, 0.05, 0.063, 0.074, 0.081, 0.084, 0.083, 0.079, 0.073, 0.065, 0.054, 0.04, 0.026, 0.016, 0.004],
    ridge: 0.7,
  },
  res: [170, 96, 0.75],
  scales: { rows: 100, cols: 150, edge: 0.07, to: 0.86 },
  gleam: 0x8c7a22,
  gill: { t: 0.85, y: -0.03, back: 0.13, up: 0.14, slit: -0.05 },
  mouth: { t: 0.972, y: -0.112, lip: -0.094 },
  nostril: { t: 0.905, y: 0.045 },
  eye: { t: 0.842, y: 0.05, r: 0.042, iris: 0x1a1c1c, rim: 0x0a0c12, pupil: 0.52, out: 0.3 },
  wave: { k: 2.5, front: 0.12, amp: 0.6 },
  sheen: 0.16,
  web: 0.95,

  marks: {
    colors: [BLACK, YELLOW],
    at(t, y, u, on, out) {
      const k = black(t, y), w = wedge(t, y);
      // the black of the back runs a little way up the dorsal fin; the wedge cuts into it from the tail
      if (on === "skin") { out[0] = Math.max(k, -w); out[1] = w; }
      else if (on === "top") out[0] = Math.max(k - 0.004, (u - 0.24) * 0.1);
      else if (on === "tail") out[1] = w;
    },
  },

  skin(at, o) {
    const { t, v, y, z } = at;
    o.setHex(BLUE).lerp(_c.setHex(SKY), sm(-v, -0.2, 0.75) * 0.6).lerp(_c.setHex(DEEP), sm(v, 0.6, 1) * 0.35);
    o.multiplyScalar(0.93 + 0.13 * valueNoise(z * 17, y * 17, 3));
    // fine gold freckles on the cheek in front of the eye
    at.gleam = 1.7 * sm(t, 0.84, 0.88) * (1 - sm(t, 0.955, 0.985)) * sm(y, -0.12, -0.06) * (1 - sm(y, 0.03, 0.075));
    // dusky lips
    o.lerp(_c.setHex(0x182058), sm(t, 0.984, 0.996) * 0.6);
    return black(t, y) < 0 ? 0.05 : 0.16;
  },

  fins: [
    { on: "tail", from: 1, to: -1, rays: 18, rows: 20, cols: 70, bow: 0.02, edge: [[0, 0.15, -0.815], [0.05, 0.142, -0.812], [0.2, 0.092, -0.782], [0.5, 0, -0.768], [0.8, -0.088, -0.782], [0.95, -0.136, -0.81], [1, -0.142, -0.812]], paint: tail },
    {
      on: "top", from: 0.72, to: 0.045, rays: 28, spines: 0.32, rows: 16, cols: 90, bow: 0.12, sunk: 0.025, paint: rimmed,
      edge: [[0, 0.246, 0.205], [0.07, 0.275, 0.15], [0.2, 0.294, 0.06], [0.4, 0.29, -0.09], [0.6, 0.262, -0.235], [0.76, 0.218, -0.35], [0.9, 0.155, -0.465], [0.97, 0.11, -0.518], [1, 0.078, -0.5]],
    },
    {
      on: "bottom", from: 0.5, to: 0.04, rays: 25, spines: 0.12, rows: 14, cols: 70, bow: 0.12, sunk: 0.025, paint: rimmed,
      edge: [[0, -0.312, -0.005], [0.1, -0.336, -0.075], [0.3, -0.335, -0.2], [0.55, -0.285, -0.33], [0.78, -0.21, -0.45], [0.93, -0.13, -0.53], [1, -0.075, -0.505]],
    },
  ],
  pectoral: {
    t: 0.735, y: -0.095, len: 0.22, width: 0.16, off: 0.5, drop: -0.15, rays: 15, rows: 14, cols: 30,
    paint: (s, u, _y, _z, o) => {
      // blue at the root, the upper rays yellow toward the tip, the rest dusky and clear
      o.setHex(DEEP).lerp(_c.setHex(0x4a78e0), 0.5 * u);
      const tip = (1 - sm(s, 0.42, 0.62)) * sm(u, 0.22, 0.4);
      o.lerp(_c.setHex(YELLOW), tip);
      o.lerp(_c.setHex(BLACK), (1 - sm(s, 0.02, 0.07)) * 0.7);
      return 1 + 0.75 * tip + 0.5 * (1 - u);
    },
  },
  pelvic: { t: 0.68, len: 0.16, width: 0.055, paint: (s, u, _y, _z, o) => { o.setHex(BLUE).lerp(_c.setHex(BLACK), Math.max(sm(u, 0.7, 0.9), 1 - sm(s, 0.1, 0.25))); return 1.05; }, back: 0.4, splay: 0.2, rows: 12, cols: 14 },
  spurs: [{ t: 0.052, y: 0.002, len: 0.05, h: 0.01, lens: true, color: 0xfae468, tip: 0xf0e0a0 }],
};
