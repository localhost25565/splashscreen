// Japanese angelfish (Centropyge interrupta): a stout, oval dwarf angel, red-orange on the head and chest and deep blue
// behind, with a violet-blue dot on every scale. The dorsal and anal fins are blue with a bright blue rim and wavy blue
// lines toward their rounded rear corners, the tail is yellow, and a blue spine points back from the lower corner of
// each cheek, as in all angelfish of the reef.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";
import { spiky } from "./finPaint";

const sm = MathUtils.smoothstep;
const _c = new Color(), _g = new Color();
const ORANGE = 0xf65a14, GOLD = 0xf9951a, BLUE = 0x2634d2, DEEP = 0x1a1e98, DOT = 0x4a5cff, RIM = 0x3c94ff, YELLOW = 0xfbb80e;

/** 1 in the orange part, 0 in the blue one: the orange reaches farther back along the back and the belly */
function warm(t: number, y: number, z: number) {
  const e = 0.52 - y * y * (y < 0 ? 2.4 : 1.1) + (valueNoise(z * 9, y * 9, 3) - 0.5) * 0.16;
  return sm(t, e - 0.24, e + 0.2);
}
const RAYS = 26;
/** blue, orange at its front; pale wavy lines between the rays toward the rear corner, a dark margin and a bright rim */
const sail: FinPaint = (s, u, y, z, o) => {
  o.setHex(BLUE).lerp(_c.setHex(DEEP), sm(u, 0.35, 0.8) * 0.75);
  o.lerp(_c.setHex(ORANGE), warm(z + 0.5, y, z) * (1 - 0.35 * sm(u, 0.5, 0.9)));
  const wave = 0.5 + 0.5 * Math.cos(Math.PI * 2 * (s * (RAYS - 1) + 0.22 * Math.sin(u * 13 + s * 9)));
  o.lerp(_c.setHex(RIM), sm(wave, 0.5, 0.85) * sm(s, 0.55, 0.82) * sm(u, 0.3, 0.6) * 0.6);
  o.lerp(_c.setHex(0x080a2c), sm(u, 0.85, 0.89) * 0.85).lerp(_c.setHex(RIM), sm(u, 0.925, 0.95));
  return 1.1;
};
const dots = (_s: number, u: number) => 1.1 * (1 - sm(u, 0.4, 0.75));
const tail: FinPaint = (_s, u, _y, _z, o) => {
  o.setHex(GOLD).lerp(_c.setHex(YELLOW), sm(u, 0.05, 0.4)).lerp(_c.setHex(0xffd23c), sm(u, 0.5, 1) * 0.6);
  return 1.08 - 0.3 * sm(u, 0.85, 1);
};

export const japaneseAngel: LifeDesign = {
  id: "japaneseAngel",
  shape: {
    t: [0, 0.05, 0.1, 0.17, 0.25, 0.34, 0.43, 0.53, 0.62, 0.7, 0.76, 0.81, 0.86, 0.91, 0.95, 0.985, 1],
    top: [0.064, 0.07, 0.115, 0.17, 0.21, 0.234, 0.248, 0.255, 0.25, 0.23, 0.197, 0.156, 0.112, 0.066, 0.027, -0.007, -0.028],
    bot: [-0.066, -0.074, -0.12, -0.168, -0.204, -0.229, -0.243, -0.25, -0.25, -0.24, -0.222, -0.2, -0.174, -0.141, -0.105, -0.066, -0.042],
    w: [0.006, 0.025, 0.041, 0.057, 0.071, 0.083, 0.091, 0.096, 0.098, 0.096, 0.091, 0.083, 0.072, 0.057, 0.04, 0.02, 0.004],
    ridge: 0.6,
  },
  res: [120, 72, 0.7],
  scales: { rows: 50, cols: 72, edge: 0.07, head: true, fins: 0.6 },
  gleam: DOT,
  gleamFar: 0.13,
  gill: { t: 0.81, y: -0.03, back: 0.112, up: 0.155, slit: 0.7 },
  mouth: { t: 0.976, y: -0.044, lip: -0.035 },
  nostril: { t: 0.905, y: 0.035 },
  eye: { t: 0.853, y: 0.0, r: 0.034, iris: 0xd8581c, rim: 0x2c3ce0, pupil: 0.58, out: 0.3 },
  wave: { k: 2.6, front: 0.12, amp: 0.65 },
  sheen: 0.1,
  web: 0.95,

  skin(at, o) {
    const { t, v, y, z } = at, k = warm(t, y, z);
    o.setHex(BLUE).lerp(_c.setHex(DEEP), sm(v, 0.3, 1) * 0.55);
    // the face and the belly are more golden, the tail root orange like the fin behind it
    const face = _c.setHex(ORANGE).lerp(_g.setHex(GOLD), Math.max(sm(t, 0.86, 0.96), sm(-v, 0.35, 0.9)) * 0.75);
    o.lerp(face, k);
    const root = 1 - sm(t + (valueNoise(z * 16, y * 16, 5) - 0.5) * 0.04, 0.02, 0.13);
    o.lerp(_c.setHex(ORANGE).lerp(_g.setHex(GOLD), 1 - sm(t, 0, 0.07)), root);
    o.multiplyScalar(0.94 + 0.12 * valueNoise(z * 14, y * 14, 4));
    // a dot on every scale: fewer round the mouth and on the throat, none on the lips
    at.gleam = (1.65 - 0.4 * k) * (0.72 + 0.5 * valueNoise(z * 26, y * 26, 6)) * (1 - sm(t, 0.93, 0.98)) * (1 - 0.8 * sm(-v, 0.62, 0.9) * k) * (1 - 0.7 * root);
    return 0.14;
  },

  fins: [
    { on: "tail", from: 1, to: -1, rays: 17, rows: 14, cols: 40, bow: 0.03, paint: tail, edge: [[0, 0.128, -0.715], [0.08, 0.14, -0.758], [0.2, 0.115, -0.788], [0.5, 0, -0.806], [0.8, -0.115, -0.788], [0.92, -0.14, -0.758], [1, -0.128, -0.715]] },
    {
      on: "top", from: 0.7, to: 0.045, rays: RAYS, gleam: dots, spines: 0.5, rows: 24, cols: 150, bow: 0.1, sunk: 0.03, paint: sail,
      edge: spiky([[0, 0.252, 0.182], [0.08, 0.284, 0.118], [0.2, 0.3, 0.03], [0.35, 0.306, -0.075], [0.5, 0.306, -0.185], [0.65, 0.302, -0.31], [0.76, 0.285, -0.425], [0.84, 0.248, -0.525], [0.9, 0.195, -0.575], [0.95, 0.135, -0.565], [1, 0.07, -0.492]], 14, 0.5, 0.008),
    },
    {
      on: "bottom", from: 0.47, to: 0.045, rays: RAYS, gleam: dots, spines: 0.14, rows: 24, cols: 130, bow: 0.1, sunk: 0.03, paint: sail,
      edge: [[0, -0.268, -0.05], [0.12, -0.285, -0.13], [0.32, -0.3, -0.265], [0.52, -0.3, -0.39], [0.68, -0.282, -0.49], [0.8, -0.24, -0.555], [0.88, -0.19, -0.572], [0.95, -0.13, -0.548], [1, -0.072, -0.495]],
    },
  ],
  pectoral: { t: 0.675, y: -0.1, len: 0.21, width: 0.17, paint: (_s, u, _y, _z, o) => { o.setHex(ORANGE).lerp(_c.setHex(YELLOW), sm(u, 0.1, 0.8)); return 1.35 - 0.4 * u; }, off: 0.55, drop: 0.05, rays: 15, cols: 26 },
  pelvic: { t: 0.635, len: 0.24, width: 0.085, rows: 12, cols: 20, paint: (s, u, _y, _z, o) => { o.setHex(ORANGE).lerp(_c.setHex(GOLD), u * 0.7).lerp(_c.setHex(RIM), Math.max(1 - sm(s, 0.07, 0.14), sm(u, 0.93, 0.97))); return 1.1; }, back: 0.45, splay: 0.25 },
  spurs: [{ t: 0.79, y: -0.15, len: 0.075, h: 0.0125, turn: -0.12, out: 0.12, color: 0x4a86ff, tip: 0x9cc8ff }],
};
