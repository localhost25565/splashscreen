// Silver Dollar (Metynnis argenteus): a tall, thin disc, mirror-bright, with hundreds of tiny scales. The back is
// olive-gray, the eye large, the mouth small and blunt; a long fatty fin follows the dorsal, and the tail and the long
// anal fin are edged in red.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { spots } from "./finPaint";

const sm = MathUtils.smoothstep;
const _c = new Color();
const SILVER = 0xd2dbde, BACK = 0x6c7668, BELLY = 0xeef2f1, CLEAR = 0xc4ccca, RED = 0xc4402c;
/** clear, dusky rays, red along the edge as strongly as `k` */
const edged = (k: number, from = 0.62): FinPaint => (_s, u, _y, _z, o) => {
  o.setHex(CLEAR).lerp(_c.setHex(0x8a918c), 0.35 * (1 - u));
  const e = sm(u, from, from + 0.22) * k;
  o.lerp(_c.setHex(RED), e * 0.85).lerp(_c.setHex(0x2a2420), sm(u, 0.93, 0.99) * k * 0.6);
  return 1 + e;
};

export const silverDollar: LifeDesign = {
  id: "silver",
  shape: {
    t: [0, 0.06, 0.14, 0.27, 0.42, 0.56, 0.68, 0.79, 0.88, 0.945, 0.982, 1],
    top: [0.062, 0.066, 0.122, 0.236, 0.326, 0.354, 0.328, 0.26, 0.18, 0.112, 0.066, 0.026],
    bot: [-0.062, -0.07, -0.15, -0.282, -0.366, -0.39, -0.364, -0.298, -0.212, -0.136, -0.082, -0.046],
    w: [0.007, 0.02, 0.034, 0.052, 0.066, 0.073, 0.075, 0.072, 0.062, 0.046, 0.03, 0.013],
    ridge: 0.7,
  },
  res: [84, 48, 0.55],
  scales: { rows: 44, cols: 74, edge: 0.13, to: 0.82 },
  gill: { t: 0.815, y: -0.045, back: 0.108, up: 0.16 },
  mouth: { t: 0.97, y: -0.026, lip: -0.008 },
  nostril: { t: 0.945, y: 0.064 },
  eye: { t: 0.872, y: 0.035, r: 0.056, iris: 0xd4d2be, rim: 0x3a3c34, pupil: 0.52, out: 0.3 },
  wave: { k: 3.2, front: 0.15, amp: 0.8 },
  shine: 1,
  sheen: 0.22,
  web: 0.42,
  skin({ t, v, y, z }, o) {
    o.setHex(SILVER).lerp(_c.setHex(BELLY), sm(-v, 0.1, 0.8) * 0.8);
    const back = sm(v, 0.42, 0.96);
    o.lerp(_c.setHex(BACK), back * 0.82);
    // faint, soft gray spots over the upper flank, and a small dark one behind the gill cover
    const spot = spots(z, y, 15, 0.4, 0.5, 3) * sm(v, -0.35, 0.25) * (1 - sm(t, 0.72, 0.8));
    o.lerp(_c.setHex(0x7e8a88), spot * 0.3);
    o.lerp(_c.setHex(0x3c4440), (1 - sm(Math.hypot((t - 0.69) * 1.1, y - 0.055), 0.012, 0.026)) * 0.6);
    // an orange flush on the gill cover and the throat
    o.lerp(_c.setHex(0xd88a5a), sm(t, 0.7, 0.8) * (1 - sm(t, 0.86, 0.92)) * sm(-v, 0.05, 0.5) * 0.28);
    o.lerp(_c.setHex(0x59625a), sm(t, 0.88, 0.97) * sm(v, 0.2, 0.7) * 0.55);
    return 0.96 - 0.5 * back - 0.2 * sm(t, 0.93, 0.99) - spot * 0.15;
  },
  fins: [
    { on: "tail", from: 1, to: -1, rays: 24, bow: 0.02, rows: 10, edge: [[0, 0.32, -0.8], [0.08, 0.285, -0.805], [0.28, 0.15, -0.735], [0.5, 0, -0.675], [0.72, -0.15, -0.735], [0.92, -0.285, -0.805], [1, -0.32, -0.8]], paint: edged(0.75, 0.74) },
    { on: "top", from: 0.6, to: 0.4, rays: 17, spines: 0.1, bow: 0.13, sunk: 0.03, edge: [[0, 0.555, -0.03], [0.14, 0.565, -0.075], [0.4, 0.49, -0.135], [0.75, 0.4, -0.19], [1, 0.335, -0.195]], paint: edged(0.12, 0.8) },
    { on: "bottom", from: 0.44, to: 0.09, rays: 36, spines: 0.06, bow: 0.14, rows: 10, sunk: 0.03, edge: [[0, -0.535, -0.11], [0.08, -0.555, -0.155], [0.25, -0.47, -0.235], [0.5, -0.345, -0.335], [0.78, -0.225, -0.43], [1, -0.145, -0.485]], paint: edged(1, 0.5) },
  ],
  adipose: { t: 0.29, h: 0.04, len: 0.12, color: 0xaab2ac },
  pectoral: { t: 0.705, y: -0.165, len: 0.2, width: 0.12, paint: edged(0), off: 0.6, drop: 0.4 },
  pelvic: { t: 0.545, len: 0.1, width: 0.05, paint: edged(0.4), back: 0.7 },
};
