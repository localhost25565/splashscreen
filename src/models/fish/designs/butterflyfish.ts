// Yellow longnose butterflyfish (Forcipiger flavissimus): a thin yellow disc drawn out into a long, narrow snout with a
// tiny mouth at its tip. A black mask runs from the nape down through the eye and out along the top of the snout; below it
// the head is silvery white. The dorsal and anal fins end in square corners, and a black false eye sits by the tail root,
// where a hunter would look for the head.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";
import { mark, spiky } from "./finPaint";

const sm = MathUtils.smoothstep;
const _c = new Color();
const YELLOW = 0xffd402, LEMON = 0xffe434, AMBER = 0xf8a604, BLACK = 0x0a0a0c, SILVER = 0xe8eaee, EDGE = 0x9ebcf0;

/** the mask and the pale lower head, traced from photos */
const mask = mark([
  [0.534, 0.32], [0.543, 0.22], [0.55, 0.12], [0.549, 0.03], [0.553, -0.045], [0.563, -0.074], [0.585, -0.048], [0.62, -0.031], [0.66, -0.022], [0.7, -0.019], [0.74, -0.022], [0.785, -0.032],
  [0.84, -0.0385], [0.9, -0.0405], [0.95, -0.04], [0.95, 0.0], [0.85, 0.03], [0.76, 0.06], [0.7, 0.13], [0.64, 0.25], [0.59, 0.34],
]);
const pale = mark([[0.556, -0.05], [0.537, -0.12], [0.507, -0.175], [0.48, -0.225], [0.455, -0.32], [0.75, -0.34], [1.12, -0.25], [1.14, 0.0], [1.0, 0.12], [0.75, 0.1], [0.6, 0.03]]);

const sail: FinPaint = (s, u, y, z, o) => {
  o.setHex(YELLOW).lerp(_c.setHex(AMBER), sm(u, 0.4, 0.9) * 0.3 * (1 - sm(s, 0.5, 0.8)));
  o.multiplyScalar(0.95 + 0.09 * valueNoise(z * 16, y * 16, 6));
  // the straight rear edge has a thin dark line and a pale blue rim
  const rear = sm(s, 0.74, 0.82);
  o.lerp(_c.setHex(0x2a2a30), rear * sm(u, 0.9, 0.93) * (1 - sm(u, 0.945, 0.96)) * 0.8).lerp(_c.setHex(EDGE), rear * sm(u, 0.945, 0.965));
  return 1.1 - 0.15 * sm(u, 0.9, 1);
};
const clear: FinPaint = (_s, u, _y, _z, o) => {
  o.setHex(0xb8c4d6).lerp(_c.setHex(0xe2ebf6), u);
  o.lerp(_c.setHex(YELLOW), 1 - sm(u, 0.4, 0.62));
  return 0.62 - 0.12 * u + 0.45 * (1 - sm(u, 0.4, 0.62));
};

export const butterflyfish: LifeDesign = {
  id: "butterfly",
  shape: {
    t: [0, 0.04, 0.09, 0.16, 0.25, 0.35, 0.45, 0.54, 0.59, 0.635, 0.68, 0.72, 0.76, 0.81, 0.87, 0.93, 0.98, 1],
    top: [0.05, 0.056, 0.115, 0.188, 0.238, 0.259, 0.264, 0.25, 0.196, 0.12, 0.07, 0.03, -0.006, -0.026, -0.034, -0.037, -0.037, -0.041],
    bot: [-0.046, -0.052, -0.112, -0.185, -0.235, -0.25, -0.245, -0.227, -0.211, -0.194, -0.177, -0.159, -0.138, -0.108, -0.085, -0.07, -0.058, -0.05],
    w: [0.005, 0.016, 0.028, 0.043, 0.056, 0.064, 0.067, 0.066, 0.062, 0.056, 0.048, 0.039, 0.031, 0.022, 0.0155, 0.0125, 0.009, 0.002],
    ridge: 0.95,
  },
  res: [170, 84, 0.8],
  scales: { rows: 58, cols: 84, edge: 0.09, to: 0.6, fins: 0.62 },
  gill: { t: 0.655, y: -0.062, back: 0.103, up: 0.12, slit: 0.1 },
  mouth: { t: 0.966, y: -0.047, lip: -0.0455, gape: 0.24 },
  nostril: { t: 0.738, y: 0.003 },
  eye: { t: 0.7, y: -0.006, r: 0.03, iris: 0x4a3826, rim: 0x101012, pupil: 0.6, out: 0.16 },
  wave: { k: 2.3, front: 0.08, amp: 0.5, start: 0.45 },
  sheen: 0.08,
  web: 0.95,

  marks: {
    colors: [BLACK, SILVER],
    at(t, y, u, on, out) {
      if (on === "skin") { out[0] = mask(t, y); out[1] = pale(t, y); }
      // the false eye
      else if (on === "bottom") out[0] = (Math.hypot((t - 0.014) / 0.02, (y + 0.082) / 0.038) - 1) * 0.024;
    },
  },

  skin({ t, v, y, z }, o) {
    o.setHex(YELLOW).lerp(_c.setHex(LEMON), sm(-v, 0.1, 0.8) * 0.8).lerp(_c.setHex(AMBER), sm(v, 0.5, 1) * 0.22);
    o.multiplyScalar(1.08 + 0.1 * valueNoise(z * 15, y * 15, 2));
    // the chest pales toward the white of the head
    o.lerp(_c.setHex(0xfff4c0), sm(t, 0.38, 0.52) * sm(-y, 0.1, 0.2) * 0.6);
    return pale(t, y) < 0 && mask(t, y) > 0 ? 0.45 : 0.1;
  },

  fins: [
    { on: "tail", from: 1, to: -1, rays: 17, rows: 10, cols: 34, bow: 0.02, paint: clear, edge: [[0, 0.152, -0.706], [0.06, 0.136, -0.682], [0.22, 0.072, -0.628], [0.5, 0, -0.612], [0.78, -0.072, -0.628], [0.94, -0.134, -0.68], [1, -0.146, -0.7]] },
    {
      on: "top", from: 0.535, to: 0.035, rays: 36, spines: 0.56, rows: 18, cols: 130, bow: 0.06, sunk: 0.03, ripple: 0.02, paint: sail,
      edge: spiky([[0, 0.275, 0.012], [0.06, 0.298, -0.035], [0.15, 0.314, -0.095], [0.3, 0.323, -0.18], [0.45, 0.328, -0.27], [0.56, 0.33, -0.335], [0.66, 0.33, -0.41], [0.75, 0.329, -0.488], [0.79, 0.318, -0.505], [0.84, 0.27, -0.494], [0.9, 0.195, -0.476], [0.96, 0.115, -0.464], [1, 0.062, -0.47]], 12, 0.56, 0.007),
    },
    {
      on: "bottom", from: 0.37, to: 0.035, rays: 24, spines: 0.16, rows: 18, cols: 80, bow: 0.06, sunk: 0.03, ripple: 0.02, paint: sail,
      edge: [[0, -0.272, -0.185], [0.12, -0.28, -0.25], [0.3, -0.29, -0.35], [0.5, -0.295, -0.445], [0.65, -0.292, -0.52], [0.72, -0.278, -0.556], [0.78, -0.238, -0.557], [0.87, -0.165, -0.533], [0.95, -0.095, -0.503], [1, -0.05, -0.484]],
    },
  ],
  pectoral: { t: 0.535, y: -0.085, len: 0.235, width: 0.13, paint: (s, u, _y, _z, o) => { o.setHex(0xd8d4b4).lerp(_c.setHex(0xeef2f4), u).lerp(_c.setHex(0x40403c), (1 - sm(s, 0.03, 0.1)) * 0.7); return 0.75; }, off: 0.45, drop: -0.35, rays: 15, cols: 26 },
  pelvic: { t: 0.49, len: 0.24, width: 0.055, paint: (_s, u, _y, _z, o) => { o.setHex(YELLOW).lerp(_c.setHex(LEMON), u); return 1.05; }, back: 0.32, splay: 0.15 },
};
