// Bicolor blenny (Ecsenius bicolor): a long, soft, scaleless little fish, slate-blue in front and orange behind. The face is
// blunt and steep, with a wide, low mouth, eyes set high near the front in a thin gold ring, and two pairs of fine threads
// (cirri) standing over the nostrils. One long, low dorsal fin runs the length of the back; the pelvic fins are two thin
// props under the throat.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";

const sm = MathUtils.smoothstep;
const _c = new Color();
const SLATE = 0x343c66, BACK = 0x23264a, FACE = 0x6f83b2, ORANGE = 0xf0860e, AMBER = 0xf8b040;
/** 1 where the blue front is, 0 in the orange rear: the two meet along a slightly ragged line */
const front = (t: number, y: number) => sm(t + (valueNoise(t * 38, y * 38, 2) - 0.5) * 0.018, 0.388, 0.44);

/** the body's colors, clearer toward the edge */
const veil: FinPaint = (_s, u, y, z, o) => {
  const f = front(z + 0.5 + u * 0.03, y);
  o.setHex(AMBER).lerp(_c.setHex(ORANGE), 1 - u).lerp(_c.setHex(SLATE).lerp(new Color(0x7888c0), u * 0.5), f);
  o.lerp(_c.setHex(f > 0.5 ? 0x9ab4e8 : 0xffd890), sm(u, 0.9, 0.97) * 0.6);
  return 1.1 - 0.35 * u;
};

export const blenny: LifeDesign = {
  id: "blenny",
  shape: {
    t: [0, 0.06, 0.16, 0.3, 0.45, 0.6, 0.72, 0.82, 0.89, 0.935, 0.97, 0.99, 1],
    // the forehead drops almost straight down to the lips
    top: [0.05, 0.052, 0.065, 0.083, 0.097, 0.106, 0.112, 0.118, 0.117, 0.104, 0.074, 0.038, -0.022],
    bot: [-0.049, -0.051, -0.068, -0.09, -0.105, -0.113, -0.116, -0.116, -0.113, -0.107, -0.097, -0.085, -0.058],
    w: [0.01, 0.022, 0.036, 0.052, 0.065, 0.074, 0.081, 0.086, 0.086, 0.08, 0.067, 0.049, 0.014],
    ridge: [0.2, 0.2, 0.2, 0.2, 0.15, 0.1, 0, -0.1, -0.2, -0.3, -0.3, -0.2, 0],
  },
  res: [130, 52, 0.6],
  // (no scales: rows too fine to see, so the skin only has its grain)
  scales: { rows: 64, cols: 300, edge: 0.02, to: 0.6 },
  gill: { t: 0.8, y: -0.02, back: 0.095, up: 0.095 },
  mouth: { t: 0.928, y: -0.066, lip: -0.046 },
  nostril: { t: 0.958, y: 0.03 },
  eye: { t: 0.908, y: 0.066, r: 0.034, iris: 0x8a5a34, rim: 0x1c1c34, pupil: 0.54, out: 0.4 },
  wave: { k: 4, front: 0.15, amp: 1.2, start: 0.25 },
  sheen: 0.05,
  web: 0.55,

  skin({ t, v, y, z }, o) {
    o.setHex(ORANGE).lerp(_c.setHex(0xd8680c), sm(v, 0.3, 1) * 0.5).lerp(_c.setHex(0xf8a83a), sm(-v, 0.2, 0.9) * 0.5);
    const f = front(t, y);
    _c.setHex(SLATE).lerp(new Color(BACK), sm(v, 0.1, 0.95) * 0.7).lerp(new Color(0x5a6696), sm(-v, 0.25, 0.95) * 0.6);
    o.lerp(_c, f);
    o.multiplyScalar(0.9 + 0.22 * valueNoise(z * 17, y * 17, 5));
    // paler lips and cheeks, with a soft mottle
    const face = sm(t, 0.93, 0.985) * sm(-y, -0.01, 0.045) + 0.3 * sm(t, 0.8, 0.9) * sm(-v, 0.2, 0.8) * valueNoise(z * 24, y * 24, 8);
    o.lerp(_c.setHex(FACE), Math.min(0.75, face));
    return 0.1;
  },

  fins: [
    { on: "tail", from: 1, to: -1, rays: 14, rows: 9, cols: 28, bow: 0.02, edge: [[0, 0.078, -0.615], [0.14, 0.084, -0.655], [0.5, 0, -0.678], [0.86, -0.084, -0.655], [1, -0.078, -0.615]], paint: veil },
    {
      on: "top", from: 0.82, to: 0.02, rays: 30, spines: 0.42, rows: 12, cols: 110, bow: 0.08, sunk: 0.02, paint: veil,
      edge: [[0, 0.178, 0.275], [0.08, 0.202, 0.225], [0.25, 0.2, 0.095], [0.41, 0.166, -0.045], [0.52, 0.184, -0.15], [0.72, 0.172, -0.315], [0.9, 0.14, -0.47], [1, 0.078, -0.515]],
    },
    {
      on: "bottom", from: 0.5, to: 0.04, rays: 20, rows: 10, cols: 70, bow: 0.08, sunk: 0.02, paint: veil,
      edge: [[0, -0.142, -0.035], [0.12, -0.166, -0.09], [0.55, -0.152, -0.29], [0.88, -0.116, -0.455], [1, -0.072, -0.495]],
    },
  ],
  pectoral: { t: 0.745, y: -0.05, len: 0.2, width: 0.2, paint: (_s, u, _y, _z, o) => { o.setHex(0x55628e).lerp(_c.setHex(0xa8b8dc), u); return 0.85; }, off: 0.75, drop: 0.35, rays: 13 },
  pelvic: { t: 0.825, len: 0.15, width: 0.016, rays: 3, paint: (_s, u, _y, _z, o) => { o.setHex(SLATE).lerp(_c.setHex(0x98a8d8), u); return 1.8; }, back: 1.15, splay: 0.25 },
  threads: [
    { path: [[0.03, 0.082, 0.432], [0.032, 0.122, 0.434], [0.036, 0.158, 0.424], [0.04, 0.188, 0.404]], r: 0.0034, color: SLATE, tip: 0xa8c4ec },
    { path: [[0.024, 0.07, 0.448], [0.024, 0.104, 0.455], [0.024, 0.13, 0.452]], r: 0.0028, color: SLATE, tip: 0x6f83b2 },
  ],
};
