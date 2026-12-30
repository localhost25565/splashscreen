// Four-stripe damselfish (Dascyllus melanurus): a short, deep, almost round white body crossed by three black bars that lean
// back toward the top (through the eye, down from the front of the dorsal fin to the long black pelvic fins, and over the
// rear into the anal fin), with a fourth across the tail. The fins have a thread of electric blue along the edge, and the
// lips and snout are pale.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";

const sm = MathUtils.smoothstep;
const _c = new Color();
const WHITE = 0xe9ebe6, BLACK = 0x0b0c0f, BLUE = 0x58b8f4;
/** [middle (t), half-width] of the bars at the middle of the flank */
const BARS: [number, number][] = [[0.862, 0.06], [0.585, 0.09], [0.205, 0.088]];
/** 0..1 how black a spot is; `y` its height (the bars lean back as they climb) */
function barAt(t: number, y: number) {
  let b = 0;
  BARS.forEach(([c, w], i) => {
    // the eye bar narrows over the nape and under the chin
    const k = i ? w : w * (1 - 2.4 * y * y - 0.35 * Math.max(0, -y));
    const e = Math.abs(t - (c - 0.17 * y)) + (valueNoise(t * 60, y * 46, i + 2) - 0.5) * 0.012;
    b = Math.max(b, 1 - sm(e, k - 0.006, k + 0.006));
  });
  return b;
}

/** a thread of blue along a fin's edge */
const edged = (u: number, o: Color) => o.lerp(_c.setHex(BLUE), sm(u, 0.945, 0.97) * 0.85);

const dorsal: FinPaint = (s, u, y, z, o) => {
  o.setHex(WHITE).lerp(_c.setHex(BLACK), barAt(z + 0.5, y));
  edged(u, o);
  // the last rays are clear
  const clear = sm(s, 0.875, 0.915);
  o.lerp(_c.setHex(0x9aa4ac), clear * 0.8);
  return 1 - 0.62 * clear;
};
const black: FinPaint = (_s, u, _y, _z, o) => {
  o.setHex(BLACK).lerp(_c.setHex(0x1c2430), u * 0.5);
  edged(u, o);
};

export const damselfish: LifeDesign = {
  id: "damsel",
  shape: {
    t: [0, 0.06, 0.13, 0.22, 0.35, 0.5, 0.62, 0.73, 0.82, 0.89, 0.945, 0.98, 1],
    top: [0.07, 0.074, 0.106, 0.182, 0.256, 0.287, 0.286, 0.262, 0.218, 0.163, 0.103, 0.055, 0.008],
    bot: [-0.07, -0.076, -0.116, -0.2, -0.266, -0.292, -0.287, -0.258, -0.214, -0.165, -0.114, -0.077, -0.036],
    w: [0.01, 0.03, 0.048, 0.068, 0.086, 0.097, 0.102, 0.102, 0.096, 0.081, 0.058, 0.036, 0.01],
    ridge: 0.5,
  },
  res: [180, 72, 0.78],
  scales: { rows: 24, cols: 40, edge: 0.13, to: 0.84 },
  gill: { t: 0.795, y: -0.025, back: 0.108, up: 0.16 },
  mouth: { t: 0.958, y: -0.039, lip: -0.026 },
  nostril: { t: 0.94, y: 0.042 },
  eye: { t: 0.862, y: 0.046, r: 0.047, iris: 0x4e4238, rim: 0x0c0c0e, pupil: 0.58, out: 0.34 },
  wave: { k: 3, front: 0.25, amp: 1 },
  shine: 0.2,
  sheen: 0.12,
  web: 0.92,

  skin({ t, v, y, z }, o) {
    o.setHex(WHITE).lerp(_c.setHex(0xb9beb4), sm(v, 0.45, 1) * 0.55).lerp(_c.setHex(0xf8f8f4), sm(-v, 0.1, 0.7) * 0.8);
    o.multiplyScalar(0.94 + 0.1 * valueNoise(z * 16, y * 16, 6));
    // the snout and lips are a cool, pale gray-blue
    o.lerp(_c.setHex(0xb4ccd6), sm(t, 0.93, 0.965) * 0.6);
    const b = barAt(t, y);
    o.lerp(_c.setHex(BLACK), b * 0.985);
    return MathUtils.lerp(0.42, 0.08, b) * (1 - 0.5 * sm(t, 0.93, 0.97));
  },

  fins: [
    {
      on: "tail", from: 1, to: -1, rays: 19, rows: 24, cols: 48, bow: 0.02, edge: [[0, 0.17, -0.74], [0.1, 0.185, -0.785], [0.3, 0.1, -0.765], [0.5, 0, -0.74], [0.7, -0.1, -0.765], [0.9, -0.185, -0.785], [1, -0.17, -0.74]],
      // the fourth bar: a black lobe set in the white fin
      paint: (s, u, _y, _z, o) => {
        const across = Math.abs(s - 0.5) * 2, b = sm(u, 0.3 + 0.12 * across, 0.36 + 0.12 * across) * (1 - sm(across, 0.86, 0.92)) * (1 - sm(u, 0.9, 0.925));
        o.setHex(WHITE).lerp(_c.setHex(BLUE), Math.max(sm(u, 0.88, 0.94), sm(across, 0.86, 0.96)) * 0.75).lerp(_c.setHex(BLACK), b);
      },
    },
    {
      on: "top", from: 0.665, to: 0.11, rays: 26, spines: 0.52, rows: 22, cols: 110, bow: 0.08, sunk: 0.035, paint: dorsal,
      edge: [[0, 0.352, 0.115], [0.07, 0.418, 0.075], [0.2, 0.436, 0.0], [0.42, 0.418, -0.105], [0.64, 0.398, -0.22], [0.79, 0.392, -0.33], [0.85, 0.335, -0.352], [0.93, 0.22, -0.375], [1, 0.135, -0.38]],
    },
    {
      on: "bottom", from: 0.36, to: 0.11, rays: 15, spines: 0.16, rows: 16, cols: 34, bow: 0.1, sunk: 0.035,
      edge: [[0, -0.36, -0.17], [0.18, -0.415, -0.215], [0.5, -0.41, -0.295], [0.74, -0.36, -0.36], [0.9, -0.24, -0.395], [1, -0.135, -0.385]],
      // white along its front, like the flank above it
      paint: (s, u, y, z, o) => { black(s, u, y, z, o); o.lerp(_c.setHex(WHITE), (1 - sm(s, 0.1, 0.2)) * (1 - sm(u, 0.85, 0.95)) * 0.9); },
    },
  ],
  pectoral: { t: 0.66, y: -0.03, len: 0.24, width: 0.15, paint: (_s, u, _y, _z, o) => { o.setHex(0x20242c).lerp(_c.setHex(0x5a6a7c), u); return 0.8; }, off: 0.6, drop: 0.35, rays: 14 },
  pelvic: { t: 0.6, len: 0.29, width: 0.095, paint: black, back: 0.7, splay: 0.3 },
};
