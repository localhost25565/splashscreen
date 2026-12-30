// Neon tetra (Paracheirodon innesi): a slim little fish with a blunt snout and a big eye. A blue-green stripe that shines
// scale by scale runs from the eye to just short of the tail; under it the rear half is deep red and the belly silver.
// The back is a clear olive with dark-edged scales, and all the fins are clear as glass.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";

const sm = MathUtils.smoothstep;
const _c = new Color();
const BACK = 0x4a5240, SIDE = 0x8f9a86, BELLY = 0xdde2d6, STRIPE = 0x0e9cea, STRIPE_HI = 0x46e4ec, RED = 0xd8160e, HEAD = 0xaab4a2;

const clear: FinPaint = (_s, u, _y, _z, o) => {
  o.setHex(0xb9c2b4).lerp(_c.setHex(0xdfe6de), u);
};

export const neonTetra: LifeDesign = {
  id: "tetra",
  shape: {
    t: [0, 0.08, 0.2, 0.35, 0.5, 0.62, 0.74, 0.84, 0.92, 0.96, 0.985, 1],
    top: [0.05, 0.053, 0.076, 0.107, 0.132, 0.137, 0.127, 0.105, 0.075, 0.054, 0.035, 0.012],
    bot: [-0.044, -0.048, -0.08, -0.116, -0.138, -0.143, -0.132, -0.108, -0.079, -0.06, -0.043, -0.022],
    w: [0.007, 0.021, 0.038, 0.054, 0.065, 0.07, 0.071, 0.066, 0.052, 0.04, 0.027, 0.012],
    ridge: 0.4,
  },
  res: [72, 36, 0.4],
  scales: { rows: 13, cols: 33, edge: 0.45, to: 0.88 },
  gill: { t: 0.845, y: -0.022, back: 0.088, up: 0.108 },
  mouth: { t: 0.968, y: -0.026, lip: -0.008 },
  nostril: { t: 0.958, y: 0.03 },
  eye: { t: 0.888, y: 0.012, r: 0.046, iris: 0x9fd6d8, rim: 0x1c2626, pupil: 0.64 },
  shine: 0.55,
  sheen: 0.45,
  web: 0.16,

  skin({ t, v, z }, o) {
    // dusky back, silver belly
    o.setHex(SIDE).lerp(_c.setHex(BACK), sm(v, 0.35, 0.75)).lerp(_c.setHex(BELLY), sm(-v, 0.05, 0.6));
    o.lerp(_c.setHex(HEAD), sm(t, 0.8, 0.9) * (1 - sm(v, 0.5, 0.8)) * 0.6);
    let gloss = 0.15 + 0.55 * sm(-v, -0.1, 0.5);
    // the red starts under the dorsal fin, slants down and back along the belly, and takes the whole tail root
    const from = 0.56 - 0.2 * sm(-v, 0.1, 1);
    const red = sm(from - t, 0, 0.09) * sm(0.32 + 0.5 * sm(0.24 - t, 0, 0.2) - v, 0, 0.16);
    o.lerp(_c.setHex(RED), red * 0.97);
    gloss *= 1 - red * 0.8;
    // the stripe: widest behind the gill, tapering out just before the small fatty fin
    const mid = 0.36 + 0.06 * Math.sin(t * 3), half = 0.27 * sm(t, 0.15, 0.4) * (1 - 0.35 * sm(t, 0.8, 0.96));
    const stripe = sm(half - Math.abs(v - mid), -0.05, 0.07) * sm(t, 0.13, 0.22) * (1 - sm(t, 0.965, 0.99));
    _c.setHex(STRIPE).lerp(_hi, 0.35 + 0.65 * Math.max(0, Math.sin(z * 9 + 1)) * 0.5);
    o.lerp(_c, stripe);
    gloss = MathUtils.lerp(gloss, 0.92, stripe);
    // a dark line rides above it, and the top of the head is dusky
    o.multiplyScalar(1 - 0.35 * sm(0.1 - Math.abs(v - mid - half - 0.1), 0, 0.1) * sm(t, 0.15, 0.3));
    o.lerp(_c.setHex(0x3c4238), sm(t, 0.86, 0.95) * sm(v, 0.35, 0.8) * 0.8);
    return gloss;
  },

  fins: [
    {
      on: "tail", from: 1, to: -1, rays: 20, bow: 0.02, rows: 9,
      edge: [[0, 0.2, -0.775], [0.12, 0.165, -0.765], [0.3, 0.085, -0.7], [0.5, 0, -0.635], [0.7, -0.085, -0.7], [0.88, -0.165, -0.765], [1, -0.2, -0.775]],
      paint: (s, u, y, z, o) => {
        clear(s, u, y, z, o);
        o.lerp(_c.setHex(0xd05a42), (1 - sm(u, 0.05, 0.5)) * 0.8);
      },
    },
    { on: "top", from: 0.555, to: 0.435, rays: 11, spines: 0.12, edge: [[0, 0.285, -0.075], [0.15, 0.29, -0.11], [0.5, 0.235, -0.15], [1, 0.165, -0.165]], paint: clear, bow: 0.14 },
    { on: "bottom", from: 0.42, to: 0.16, rays: 20, spines: 0.08, edge: [[0, -0.215, -0.17], [0.12, -0.222, -0.2], [0.35, -0.175, -0.265], [0.7, -0.128, -0.345], [1, -0.1, -0.4]], paint: clear, bow: 0.12 },
  ],
  adipose: { t: 0.2, h: 0.024, len: 0.045, color: 0xb4bda8 },
  pectoral: { t: 0.735, y: -0.062, len: 0.14, width: 0.085, paint: clear, off: 0.75, drop: 0.3 },
  pelvic: { t: 0.545, len: 0.115, width: 0.05, paint: clear, back: 0.75 },
};
const _hi = new Color(STRIPE_HI);
