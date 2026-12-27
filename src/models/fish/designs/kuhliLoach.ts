// Kuhli Loach (Pangio kuhlii): an eel-like little fish, a little flattened from side to side, with ten to fifteen dark
// brown bands that reach down to the salmon-pink belly. The head is small with a tiny eye under clear skin, a mouth on its
// underside and four pairs of barbels; the fins are small, the dorsal set far back. Its scales are too small to see.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";

const sm = MathUtils.smoothstep;
const _c = new Color();
const FLANK = 0xe2a86a, BACK = 0xc88848, BELLY = 0xf0c8b0, BAND = 0x3a241a;
const BANDS = 13;
const clear: FinPaint = (_s, u, _y, _z, o) => void o.setHex(0xd8b08a).lerp(_c.setHex(0xf0dcc6), u);

export const kuhliLoach: LifeDesign = {
  id: "kuhli",
  shape: {
    t: [0, 0.05, 0.14, 0.3, 0.5, 0.7, 0.84, 0.91, 0.955, 0.98, 0.993, 1],
    top: [0.03, 0.031, 0.036, 0.041, 0.044, 0.044, 0.04, 0.034, 0.026, 0.018, 0.01, 0.0],
    bot: [-0.03, -0.031, -0.038, -0.046, -0.05, -0.051, -0.046, -0.04, -0.034, -0.028, -0.022, -0.014],
    w: [0.006, 0.013, 0.023, 0.032, 0.036, 0.037, 0.034, 0.03, 0.024, 0.017, 0.011, 0.005],
    ridge: 0.1,
  },
  res: [190, 26, 0.9],
  scales: { rows: 30, cols: 190, edge: 0.05, to: 0.9 },
  gill: { t: 0.912, y: -0.008, back: 0.03, up: 0.026 },
  mouth: { t: 0.984, y: -0.02, lip: -0.012 },
  nostril: { t: 0.978, y: 0.006 },
  eye: { t: 0.95, y: 0.011, r: 0.0075, iris: 0x5a4a34, rim: 0x3a241a, pupil: 0.72, out: 0.35 },
  // eel-like: a long S-wave runs the whole body, head to tail
  wave: { k: 9, front: 0.55, amp: 3.8, start: 0.85 },
  shine: 0.1,
  sheen: 0.1,
  web: 0.3,
  skin({ t, v, z, y }, o) {
    o.setHex(FLANK).lerp(_c.setHex(BACK), sm(v, 0.3, 0.95) * 0.7).lerp(_c.setHex(BELLY), sm(-v, 0.25, 0.75) * 0.95);
    // the bands: uneven in width and spacing, broad over the back, tapering out on the flank
    const at = t * BANDS + 0.35 * (valueNoise(t * BANDS * 0.7, 3, 1) - 0.5) + (valueNoise(z * 60, y * 40, 6) - 0.5) * 0.16;
    const i = Math.floor(at), half = 0.2 + 0.075 * valueNoise(i * 1.7, 9, 2), low = -0.15 - 0.5 * valueNoise(i * 2.3, 4, 5);
    const e = Math.abs(at - i - 0.5), k = half * (0.45 + 0.55 * sm(v, low, low + 0.75));
    let b = (1 - sm(e, k * 0.86, k * 1.12)) * sm(v, low - 0.1, low + 0.22) * (1 - sm(t, 0.86, 0.9));
    // a saddle of paler skin inside the wide ones, as in most of them
    b *= 1 - 0.3 * (1 - sm(e, 0.02, half * 0.5)) * sm(v, 0.55, 0.95);
    // the head: a dark mask through the eye, a pale collar behind it, a paler snout
    const mask = Math.max(sm(t, 0.915, 0.93) * (1 - sm(t, 0.972, 0.985)) * sm(v, -0.25, 0.2), (1 - sm(Math.abs(t - 0.885), 0.012, 0.02)) * sm(v, -0.3, 0.1));
    b = Math.max(b, mask * 0.92);
    o.lerp(_c.setHex(BAND), b * 0.93);
    return 0.16 * (1 - b);
  },
  fins: [
    { on: "tail", from: 1, to: -1, rays: 15, bow: 0.02, rows: 7, edge: [[0, 0.042, -0.555], [0.15, 0.04, -0.578], [0.5, 0, -0.588], [0.85, -0.04, -0.578], [1, -0.042, -0.555]], paint: (s, u, y, z, o) => { clear(s, u, y, z, o); o.lerp(_c.setHex(BAND), 0.75 * (1 - sm(Math.abs(u - 0.18), 0.1, 0.22))); return 1.5; } },
    { on: "top", from: 0.36, to: 0.29, rays: 8, sunk: 0.008, rows: 5, edge: [[0, 0.078, -0.19], [0.3, 0.082, -0.212], [0.8, 0.062, -0.24], [1, 0.05, -0.235]], paint: clear },
    { on: "bottom", from: 0.215, to: 0.155, rays: 7, sunk: 0.008, rows: 5, edge: [[0, -0.076, -0.325], [0.35, -0.078, -0.345], [1, -0.05, -0.37]], paint: clear },
  ],
  pectoral: { t: 0.87, y: -0.026, len: 0.055, width: 0.03, paint: clear, off: 0.75, drop: 0.25 },
  pelvic: { t: 0.44, len: 0.035, width: 0.018, paint: clear, back: 0.55 },
  threads: [
    { path: [[0.004, -0.008, 0.497], [0.008, -0.013, 0.516], [0.013, -0.028, 0.528], [0.016, -0.042, 0.527]], r: 0.0021, color: 0xd8a070, tip: 0xf0d4b8 },
    { path: [[0.008, -0.013, 0.49], [0.016, -0.018, 0.506], [0.024, -0.033, 0.515], [0.028, -0.046, 0.512]], r: 0.0021, color: 0xd8a070, tip: 0xf0d4b8 },
    { path: [[0.01, -0.021, 0.48], [0.019, -0.029, 0.487], [0.027, -0.043, 0.489], [0.03, -0.054, 0.482]], r: 0.002, color: 0xd8a070, tip: 0xf0d4b8 },
    { path: [[0.003, 0.003, 0.489], [0.006, 0.013, 0.503], [0.01, 0.018, 0.517]], r: 0.0016, color: 0xd8a070, tip: 0xf0d4b8 },
  ],
};
