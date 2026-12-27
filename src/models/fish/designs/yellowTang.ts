// Yellow tang (Zebrasoma flavescens): a thin, tall disc of a surgeonfish, lemon yellow all over, with a steep forehead
// running down into a long, low, pointed snout and a small mouth. Its dorsal and anal fins stand up like sails, and a
// white spine as sharp as a scalpel lies folded in a groove on each side of the tail root.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";

const sm = MathUtils.smoothstep;
const _c = new Color();
const YELLOW = 0xffdb02, LEMON = 0xffe838, AMBER = 0xfdb806, OCHRE = 0xb88a10;

/** yellow to the edge, deeper toward the front and along the rays, a little clear at the rim */
const sail: FinPaint = (s, u, y, z, o) => {
  o.setHex(YELLOW).lerp(_c.setHex(AMBER), (1 - sm(s, 0.15, 0.75)) * sm(u, 0.05, 0.4) * 0.55);
  o.lerp(_c.setHex(LEMON), sm(u, 0.35, 1) * sm(s, 0.3, 0.8) * 0.5);
  o.multiplyScalar(1 + 0.08 * valueNoise(z * 16, y * 16, 6));
  return 1.05 - 0.22 * sm(u, 0.88, 1);
};
const soft = (solid: number): FinPaint => (_s, u, _y, _z, o) => {
  o.setHex(YELLOW).lerp(_c.setHex(LEMON), 0.25 + 0.6 * u);
  return solid * (1 - 0.35 * u);
};

export const yellowTang: LifeDesign = {
  id: "yellowTang",
  shape: {
    t: [0, 0.045, 0.1, 0.2, 0.3, 0.42, 0.55, 0.66, 0.73, 0.79, 0.84, 0.875, 0.9, 0.93, 0.965, 0.988, 1],
    top: [0.052, 0.054, 0.12, 0.222, 0.276, 0.298, 0.304, 0.298, 0.274, 0.205, 0.142, 0.075, -0.012, -0.05, -0.08, -0.098, -0.119],
    bot: [-0.054, -0.057, -0.112, -0.222, -0.284, -0.309, -0.319, -0.312, -0.286, -0.246, -0.204, -0.184, -0.175, -0.168, -0.159, -0.148, -0.133],
    w: [0.005, 0.018, 0.028, 0.045, 0.057, 0.067, 0.073, 0.075, 0.073, 0.067, 0.058, 0.048, 0.039, 0.031, 0.023, 0.016, 0.004],
    ridge: 0.85,
  },
  res: [170, 100, 0.72],
  scales: { rows: 92, cols: 130, edge: 0.07, to: 0.86 },
  gill: { t: 0.815, y: 0.0, back: 0.13, up: 0.148, slit: 0.1 },
  mouth: { t: 0.968, y: -0.131, lip: -0.126 },
  nostril: { t: 0.838, y: 0.066 },
  eye: { t: 0.785, y: 0.086, r: 0.039, iris: 0xe9c224, rim: 0xa88410, pupil: 0.54, out: 0.34 },
  // it rows with its pectoral fins; the body stays stiff and the tail only sweeps
  wave: { k: 2.4, front: 0.1, amp: 0.55 },
  sheen: 0.05,
  web: 0.94,

  skin({ t, v, y, z }, o) {
    o.setHex(YELLOW).lerp(_c.setHex(LEMON), sm(-v, 0.1, 0.85) * 0.75);
    o.lerp(_c.setHex(AMBER), sm(v, 0.55, 1) * sm(t, 0.15, 0.4) * 0.3);
    o.multiplyScalar(1.1 + 0.1 * valueNoise(z * 15, y * 15, 2));
    // the face is paler
    o.lerp(_c.setHex(0xfaf0b0), sm(t, 0.7, 0.8) * sm(-y, -0.03, 0.1) * 0.3);
    // the groove round the folded spine
    const groove = Math.hypot((t - 0.036) / 0.04, (y + 0.001) / 0.014);
    o.lerp(_c.setHex(OCHRE), (1 - sm(groove, 0.8, 1.25)) * 0.55);
    // darker lips
    o.lerp(_c.setHex(0xd89a20), sm(t, 0.98, 0.997) * 0.5);
    return 0.1;
  },

  fins: [
    { on: "tail", from: 1, to: -1, rays: 18, rows: 12, cols: 40, bow: 0.02, edge: [[0, 0.158, -0.7], [0.06, 0.153, -0.707], [0.25, 0.083, -0.69], [0.5, 0, -0.682], [0.75, -0.083, -0.69], [0.94, -0.153, -0.707], [1, -0.158, -0.7]], paint: soft(1.05) },
    {
      on: "top", from: 0.7, to: 0.05, rays: 30, spines: 0.16, rows: 16, cols: 80, bow: 0.12, sunk: 0.03, paint: sail,
      edge: [[0, 0.318, 0.192], [0.08, 0.352, 0.12], [0.2, 0.378, 0.02], [0.38, 0.398, -0.1], [0.55, 0.408, -0.2], [0.68, 0.402, -0.278], [0.78, 0.36, -0.338], [0.87, 0.275, -0.392], [0.94, 0.18, -0.445], [1, 0.088, -0.478]],
    },
    {
      on: "bottom", from: 0.47, to: 0.045, rays: 24, spines: 0.12, rows: 14, cols: 64, bow: 0.12, sunk: 0.03, paint: sail,
      edge: [[0, -0.33, -0.04], [0.12, -0.354, -0.11], [0.3, -0.375, -0.2], [0.5, -0.376, -0.3], [0.66, -0.345, -0.385], [0.8, -0.275, -0.45], [0.91, -0.18, -0.488], [1, -0.088, -0.49]],
    },
  ],
  pectoral: { t: 0.668, y: -0.115, len: 0.255, width: 0.17, paint: soft(1.2), off: 0.45, drop: -0.45, rays: 15 },
  pelvic: { t: 0.635, len: 0.15, width: 0.06, paint: soft(1.05), back: 0.45, splay: 0.2 },
  spurs: [{ t: 0.036, y: -0.001, len: 0.062, h: 0.013, lens: true, color: 0xfbfbf8, tip: 0xeef2f6 }],
};
