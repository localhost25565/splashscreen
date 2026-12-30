// Bala Shark (Balantiocheilos melanopterus): a slim, big-eyed silver minnow shaped like a small shark, with large
// mirror-like scales edged in olive, a tall pointed dorsal and a deeply forked tail. Every fin but the pectorals is
// yellowish and broadly edged in black.
import { Color, MathUtils } from "three";
import type { LifeDesign } from "#models/fish/anatomy";
import { banded } from "./finPaint";

const sm = MathUtils.smoothstep;
const _c = new Color();
const SILVER = 0xc2cac8, BACK = 0x6a6c4e, BELLY = 0xf0f3ef, YELLOW = 0xc8b684, PALE = 0xd8d2b4, BLACK = 0x101214;

export const balaShark: LifeDesign = {
  id: "bala",
  shape: {
    t: [0, 0.07, 0.18, 0.33, 0.48, 0.6, 0.72, 0.82, 0.9, 0.955, 0.985, 1],
    top: [0.058, 0.057, 0.072, 0.104, 0.132, 0.14, 0.128, 0.106, 0.08, 0.055, 0.034, 0.01],
    bot: [-0.05, -0.05, -0.068, -0.104, -0.13, -0.138, -0.132, -0.114, -0.09, -0.068, -0.05, -0.03],
    w: [0.009, 0.022, 0.036, 0.052, 0.063, 0.067, 0.066, 0.06, 0.049, 0.036, 0.024, 0.011],
    ridge: 0.45,
  },
  res: [84, 40, 0.5],
  scales: { rows: 13, cols: 34, edge: 0.42, to: 0.8 },
  gill: { t: 0.835, y: -0.012, back: 0.088, up: 0.094 },
  mouth: { t: 0.958, y: -0.052, lip: -0.02 },
  nostril: { t: 0.948, y: 0.022 },
  eye: { t: 0.886, y: 0.018, r: 0.036, iris: 0xe0cf9a, rim: 0x2c2a20, pupil: 0.5, out: 0.3 },
  wave: { k: 3.4, front: 0.2, amp: 0.8 },
  shine: 0.9,
  sheen: 0.18,
  web: 0.66,
  skin({ t, v }, o) {
    o.setHex(SILVER).lerp(_c.setHex(BELLY), sm(-v, 0.05, 0.75) * 0.9);
    const back = sm(v, 0.25, 0.9);
    o.lerp(_c.setHex(BACK), back * 0.85);
    // a faint gold wash along the upper flank and over the cheek
    o.lerp(_c.setHex(0xc9b27a), sm(v, -0.15, 0.3) * (1 - sm(v, 0.45, 0.85)) * 0.35);
    o.lerp(_c.setHex(0xd2bf8c), sm(t, 0.8, 0.88) * (1 - sm(t, 0.93, 0.99)) * (1 - sm(v, 0.1, 0.5)) * 0.35);
    o.lerp(_c.setHex(0x5c5c46), sm(t, 0.9, 0.98) * sm(v, 0.1, 0.7) * 0.6);
    // the scales darken where the back meets the flank
    o.multiplyScalar(1 - 0.1 * sm(v, 0.1, 0.4) * (1 - sm(t, 0.8, 0.86)));
    return 0.9 - 0.45 * back - 0.25 * sm(t, 0.95, 1);
  },
  fins: [
    { on: "tail", from: 1, to: -1, rays: 22, bow: 0.03, rows: 11, edge: [[0, 0.33, -0.86], [0.07, 0.285, -0.835], [0.24, 0.15, -0.73], [0.42, 0.045, -0.635], [0.5, 0, -0.615], [0.58, -0.045, -0.635], [0.76, -0.15, -0.73], [0.93, -0.285, -0.835], [1, -0.33, -0.86]], paint: banded(YELLOW, PALE, BLACK, 0.6) },
    { on: "top", from: 0.62, to: 0.45, rays: 12, spines: 0.14, bow: 0.1, sunk: 0.025, edge: [[0, 0.405, -0.02], [0.1, 0.4, -0.06], [0.35, 0.29, -0.1], [0.7, 0.195, -0.12], [1, 0.155, -0.125]], paint: banded(YELLOW, PALE, BLACK, 0.55) },
    { on: "bottom", from: 0.29, to: 0.17, rays: 9, spines: 0.14, bow: 0.1, edge: [[0, -0.265, -0.33], [0.15, -0.265, -0.355], [0.5, -0.175, -0.375], [1, -0.105, -0.39]], paint: banded(YELLOW, PALE, BLACK, 0.5) },
  ],
  pectoral: { t: 0.75, y: -0.085, len: 0.18, width: 0.085, paint: (_s, u, _y, _z, o) => void o.setHex(0xcfc9ae).lerp(_c.setHex(0xe4e4d6), u), off: 0.6, drop: 0.3 },
  pelvic: { t: 0.5, len: 0.155, width: 0.08, paint: banded(YELLOW, PALE, BLACK, 0.5), back: 0.7, splay: 0.4 },
};
