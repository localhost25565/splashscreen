// Bluestreak cleaner wrasse (Labroides dimidiatus): a slim, cigar-shaped fish with a small pointed mouth. A black stripe runs
// from the snout through the eye to the end of the tail, widening all the way; above it the skin turns from tan to electric
// blue, below it from cream to pale blue. The square tail is black with a bright blue edge above and below.
import { Color, MathUtils } from "three";
import type { LifeDesign } from "#models/fish/anatomy";
import { sample } from "#models/fish/kit";
import { valueNoise } from "#models/critters/kit";

const sm = MathUtils.smoothstep;
const _c = new Color();
const BLUE = 0x2590f8, TAN = 0xc4b48c, CREAM = 0xf0eee2, SKY = 0x86c8f8, BLACK = 0x0a0b0f;

/** the stripe: its middle and half its width along the body (t) */
const KT = [0, 0.15, 0.35, 0.6, 0.8, 0.88, 1], MID = [0.004, 0.01, 0.022, 0.028, 0.02, 0.013, -0.004], HALF = [0.045, 0.041, 0.035, 0.026, 0.017, 0.012, 0.007];

export const cleanerWrasse: LifeDesign = {
  id: "wrasse",
  shape: {
    t: [0, 0.07, 0.18, 0.32, 0.48, 0.62, 0.74, 0.84, 0.91, 0.955, 0.985, 1],
    top: [0.056, 0.057, 0.071, 0.089, 0.101, 0.103, 0.094, 0.075, 0.055, 0.037, 0.02, 0.007],
    bot: [-0.055, -0.057, -0.075, -0.097, -0.109, -0.11, -0.1, -0.082, -0.063, -0.046, -0.031, -0.019],
    w: [0.01, 0.024, 0.038, 0.051, 0.06, 0.064, 0.061, 0.054, 0.043, 0.032, 0.021, 0.009],
    ridge: 0.25,
  },
  res: [130, 124, 0.7],
  scales: { rows: 24, cols: 58, edge: 0.12, to: 0.86 },
  gill: { t: 0.82, y: -0.012, back: 0.085, up: 0.08 },
  mouth: { t: 0.962, y: -0.018, lip: -0.007 },
  nostril: { t: 0.945, y: 0.022 },
  eye: { t: 0.874, y: 0.015, r: 0.0195, iris: 0x7a6440, rim: 0x14130f, pupil: 0.55, out: 0.32 },
  wave: { k: 3.6, front: 0.2, amp: 1 },
  shine: 0.3,
  sheen: 0.2,
  web: 0.6,

  skin({ t, v, y, z }, o) {
    const mid = sample(MID, KT, t), half = sample(HALF, KT, t);
    const blue = 1 - sm(t, 0.28, 0.62);
    let gloss: number;
    if (y > mid) {
      o.setHex(TAN).lerp(_c.setHex(BLUE), blue);
      // a dusky line along the ridge of the back
      o.lerp(_c.setHex(0x23241e), sm(v, 0.86, 0.97) * 0.7);
      gloss = 0.22 + 0.2 * blue;
    } else {
      o.setHex(CREAM).lerp(_c.setHex(SKY), blue * 0.9).lerp(_c.setHex(0xffffff), sm(-v, 0.5, 1) * 0.4);
      gloss = 0.4;
    }
    o.multiplyScalar(0.95 + 0.1 * valueNoise(z * 15, y * 15, 7));
    const b = 1 - sm(Math.abs(y - mid), half - 0.003, half + 0.003);
    o.lerp(_c.setHex(BLACK), b * 0.985);
    // the mark at the root of the pectoral fin
    o.lerp(_c.setHex(BLACK), (1 - sm(Math.hypot((t - 0.722) * 1.6, y + 0.044), 0.007, 0.012)) * 0.8);
    return MathUtils.lerp(gloss, 0.1, b);
  },

  fins: [
    {
      on: "tail", from: 1, to: -1, rays: 17, rows: 14, cols: 60, bow: 0.02, edge: [[0, 0.104, -0.7], [0.08, 0.108, -0.718], [0.3, 0.062, -0.73], [0.5, 0, -0.732], [0.7, -0.062, -0.73], [0.92, -0.108, -0.718], [1, -0.104, -0.7]],
      paint: (_s, u, y, _z, o) => {
        const half = MathUtils.lerp(0.045, 0.082, sm(u, 0, 0.9)), b = 1 - sm(Math.abs(y - 0.004), half - 0.003, half + 0.004);
        o.setHex(BLUE).lerp(_c.setHex(SKY), y < 0 ? 0.5 * (1 - u) : 0).lerp(_c.setHex(BLACK), b).lerp(_c.setHex(0x9ad0ff), sm(u, 0.955, 0.98) * 0.5);
        return 1.5;
      },
    },
    {
      on: "top", from: 0.71, to: 0.1, rays: 24, spines: 0.4, rows: 10, cols: 70, bow: 0.06, sunk: 0.016, edge: [[0, 0.125, 0.17], [0.1, 0.146, 0.115], [0.45, 0.148, -0.095], [0.82, 0.136, -0.345], [0.93, 0.112, -0.405], [1, 0.072, -0.4]],
      // clear with a dusky foot in front, then black with a blue edge
      paint: (s, u, _y, _z, o) => {
        const back = sm(s, 0.3, 0.62);
        o.setHex(0xb8b49c).lerp(_c.setHex(0x2a2a26), (1 - sm(u, 0.15, 0.5)) * 0.8).lerp(_c.setHex(BLACK), back * (1 - sm(u, 0.4, 0.55))).lerp(_c.setHex(BLUE), back * sm(u, 0.4, 0.6));
        return 0.7 + 0.8 * back;
      },
    },
    {
      on: "bottom", from: 0.44, to: 0.09, rays: 14, spines: 0.18, rows: 10, cols: 46, bow: 0.06, sunk: 0.016, edge: [[0, -0.13, -0.105], [0.18, -0.152, -0.17], [0.7, -0.146, -0.335], [0.91, -0.118, -0.415], [1, -0.072, -0.405]],
      paint: (_s, u, _y, _z, o) => { o.setHex(SKY).lerp(_c.setHex(BLACK), (1 - sm(Math.abs(u - 0.62), 0.1, 0.17)) * 0.9).lerp(_c.setHex(BLUE), sm(u, 0.76, 0.86)); return 1.3; },
    },
  ],
  pectoral: { t: 0.725, y: -0.006, len: 0.135, width: 0.1, paint: (_s, u, _y, _z, o) => { o.setHex(0xd0dce4).lerp(_c.setHex(0xf4fafc), u); return 0.45; }, off: 0.75, drop: 0.3 },
  pelvic: { t: 0.64, len: 0.085, width: 0.035, paint: (_s, _u, _y, _z, o) => { o.setHex(0xd8e8f2); return 0.8; }, back: 0.5, splay: 0.3 },
};
