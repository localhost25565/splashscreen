// Fancy Goldfish (Carassius auratus): an orange fantail. An egg-shaped body almost as wide as it is deep, big metallic
// scales, a small blunt mouth, a tall sail of a dorsal fin with a stiff front spine, two anal fins side by side and a
// double tail whose halves join along the top and spread apart below.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";

const sm = MathUtils.smoothstep;
const _c = new Color();
const ORANGE = 0xe8661a, BACK = 0xc8440e, GOLD = 0xf4a23a, BELLY = 0xfbe0b0;

/** orange at the root, running out to a pale, clear edge */
const veil: FinPaint = (_s, u, _y, _z, o) => {
  o.setHex(ORANGE).lerp(_c.setHex(0xf6b878), sm(u, 0.15, 0.8)).lerp(_c.setHex(0xfbe6cc), sm(u, 0.6, 1) * 0.7);
  return 1.08 - 0.3 * u;
};

export const fancyGoldfish: LifeDesign = {
  id: "goldfish",
  shape: {
    t: [0, 0.06, 0.15, 0.28, 0.42, 0.56, 0.68, 0.78, 0.87, 0.935, 0.978, 1],
    top: [0.098, 0.1, 0.142, 0.232, 0.302, 0.318, 0.286, 0.232, 0.168, 0.11, 0.06, 0.018],
    bot: [-0.066, -0.076, -0.142, -0.262, -0.342, -0.366, -0.342, -0.286, -0.21, -0.142, -0.086, -0.044],
    w: [0.014, 0.04, 0.084, 0.148, 0.194, 0.212, 0.2, 0.174, 0.136, 0.096, 0.06, 0.026],
    ridge: 0.3,
  },
  res: [84, 48, 0.45],
  scales: { rows: 13, cols: 25, edge: 0.26, to: 0.79 },
  gleam: 0xffd890,
  gill: { t: 0.79, y: -0.05, back: 0.115, up: 0.165 },
  mouth: { t: 0.968, y: -0.036, lip: -0.014 },
  nostril: { t: 0.945, y: 0.046 },
  eye: { t: 0.862, y: 0.044, r: 0.045, iris: 0xe8c070, rim: 0x3a2412, pupil: 0.52, out: 0.42 },
  wave: { k: 3.2, front: 0.15, amp: 0.9 },
  shine: 0.3,
  sheen: 0.06,
  web: 0.9,
  skin(at, o) {
    const { t, v, y, z } = at;
    o.setHex(ORANGE).lerp(_c.setHex(BACK), sm(v, 0.35, 0.95) * 0.75).lerp(_c.setHex(GOLD), sm(-v, -0.35, 0.4) * 0.7).lerp(_c.setHex(BELLY), sm(-v, 0.35, 0.92) * 0.85);
    // soft, uneven depth of color, as in any living goldfish
    o.lerp(_c.setHex(BACK), sm(valueNoise(z * 7, y * 7, 4), 0.5, 0.8) * 0.22 * sm(v, -0.5, 0.2));
    // the cheeks and lips are paler, the lips pinkish
    o.lerp(_c.setHex(GOLD), sm(t, 0.74, 0.86) * (1 - sm(v, 0.1, 0.6)) * 0.45);
    o.lerp(_c.setHex(0xf0a070), sm(t, 0.965, 0.99) * 0.55);
    at.gleam = sm(v, -0.6, 0.2) * (1 - sm(v, 0.75, 1)) * 0.4;
    return 0.68 - 0.25 * sm(v, 0.5, 1) - 0.3 * sm(t, 0.94, 0.98);
  },
  fins: [
    {
      on: "tail", from: 1, to: -1, rays: 24, rows: 14, bow: 0.03, ripple: 0.05, twin: 0.62, paint: veil,
      edge: [[0, 0.34, -0.86], [0.08, 0.36, -0.98], [0.2, 0.27, -1.03], [0.34, 0.12, -0.95], [0.45, 0.01, -0.86], [0.56, -0.12, -0.9], [0.72, -0.31, -1.0], [0.88, -0.45, -0.98], [1, -0.46, -0.82]],
    },
    { on: "top", from: 0.63, to: 0.27, rays: 19, spines: 0.09, rows: 12, bow: 0.12, sunk: 0.035, ripple: 0.04, edge: [[0, 0.6, 0.0], [0.1, 0.655, -0.06], [0.28, 0.61, -0.16], [0.52, 0.5, -0.26], [0.78, 0.39, -0.35], [1, 0.27, -0.375]], paint: veil },
    { on: "bottom", from: 0.21, to: 0.11, rays: 8, rows: 9, sunk: 0.03, bow: 0.12, twin: 0.24, edge: [[0, -0.33, -0.4], [0.2, -0.36, -0.46], [0.6, -0.29, -0.55], [1, -0.17, -0.55]], paint: veil },
  ],
  pectoral: { t: 0.69, y: -0.2, len: 0.21, width: 0.14, paint: veil, off: 0.75, drop: 0.35 },
  pelvic: { t: 0.53, len: 0.21, width: 0.12, paint: veil, back: 0.65, splay: 0.4 },
};
