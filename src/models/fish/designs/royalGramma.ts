// Royal gramma (Gramma loreto): a small, long-bodied basslet, violet in front and gold behind. The two meet in rows of gold
// dots, one on each scale, that grow and run together toward the tail. A dark gold line runs back from the big violet eye,
// a black spot sits high at the front of the dorsal fin, and the violet pelvic fins are long, slender points.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";

const sm = MathUtils.smoothstep;
const _c = new Color();
const VIOLET = 0x8a24d2, MAGENTA = 0xb02aa8, GOLD = 0xf8a60a, DEEP = 0x4a1496, LINE = 0x7a4210;

/** violet in front, a magenta blush, then gold */
function hue(t: number, o: Color) {
  return o.setHex(VIOLET).lerp(_c.setHex(MAGENTA), 1 - sm(t, 0.44, 0.7)).lerp(_c.setHex(GOLD), 1 - sm(t, 0.33, 0.43));
}
/** how close a point is to a line from a to b: 1 on it, 0 past half-width w */
function stroke(t: number, y: number, a: [number, number], b: [number, number], w: number) {
  const dx = b[0] - a[0], dy = b[1] - a[1], k = MathUtils.clamp(((t - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
  return 1 - sm(Math.hypot(t - a[0] - dx * k, y - a[1] - dy * k), w * 0.55, w);
}

const dorsal: FinPaint = (s, u, y, z, o) => {
  hue(z + 0.5 + 0.03, o);
  const back = 1 - sm(z + 0.5, 0.3, 0.45);
  o.lerp(_c.setHex(0xffe07a), back * u * 0.7);
  // a thin gold line just inside the violet edge of the spiny part
  o.lerp(_c.setHex(0xe8b020), (1 - sm(Math.abs(u - 0.86), 0.025, 0.06)) * sm(s, 0.2, 0.32) * (1 - back) * 0.85);
  // the black spot
  const spot = 1 - sm(Math.hypot((z - 0.062) * 1.05, y - 0.232), 0.025, 0.033);
  o.lerp(_c.setHex(0x0a0610), spot);
  return 1 + spot - 0.35 * back * sm(u, 0.6, 1);
};
const anal: FinPaint = (s, u, _y, z, o) => {
  hue(z + 0.46, o).lerp(_c.setHex(0xffe07a), u * 0.6);
  o.lerp(_c.setHex(VIOLET), sm(u, 0.88, 0.95) * (1 - sm(s, 0.5, 0.8)) * 0.8);
  return 1 - 0.3 * u;
};

export const royalGramma: LifeDesign = {
  id: "gramma",
  shape: {
    t: [0, 0.06, 0.16, 0.3, 0.45, 0.6, 0.72, 0.82, 0.9, 0.95, 0.985, 1],
    top: [0.078, 0.078, 0.092, 0.118, 0.141, 0.154, 0.149, 0.129, 0.099, 0.069, 0.035, 0.006],
    bot: [-0.074, -0.075, -0.09, -0.115, -0.136, -0.146, -0.141, -0.124, -0.102, -0.08, -0.057, -0.03],
    w: [0.01, 0.028, 0.044, 0.062, 0.075, 0.083, 0.086, 0.082, 0.071, 0.054, 0.033, 0.009],
    ridge: 0.3,
  },
  res: [140, 52, 0.7],
  scales: { rows: 21, cols: 46, edge: 0.13, to: 0.84 },
  gleam: 0xffb81e,
  gill: { t: 0.8, y: -0.025, back: 0.105, up: 0.115 },
  mouth: { t: 0.918, y: -0.05, lip: -0.014 },
  jaw: { out: 0.008 },
  nostril: { t: 0.955, y: 0.032 },
  eye: { t: 0.887, y: 0.032, r: 0.045, iris: 0x5a50d0, rim: 0x3a1470, pupil: 0.52, out: 0.34 },
  sheen: 0.12,
  web: 0.62,

  skin(at, o) {
    const { t, v, y, z } = at;
    hue(t, o);
    o.lerp(_c.setHex(DEEP), sm(v, 0.45, 1) * sm(t, 0.42, 0.6) * 0.45).lerp(_c.setHex(0xb068e8), sm(-v, 0.3, 0.9) * sm(t, 0.42, 0.6) * 0.5);
    o.multiplyScalar(0.94 + 0.12 * valueNoise(z * 14, y * 14, 4));
    // gold dots, one to a scale, thickening into the gold half
    at.gleam = (1 - sm(t, 0.4, 0.62)) * sm(t, 0.33, 0.4) * (0.75 + 0.25 * sm(-v, -0.7, 0.1));
    // the lines behind the eye, and orange lips
    const lines = Math.max(stroke(t, y, [0.855, 0.058], [0.738, 0.112], 0.0085), stroke(t, y, [0.838, 0.012], [0.778, 0.028], 0.007), stroke(t, y, [0.985, 0.012], [0.93, 0.03], 0.008));
    o.lerp(_c.setHex(LINE), lines * 0.92);
    o.lerp(_c.setHex(0xd8661c), sm(t, 0.965, 0.995) * 0.55);
    return 0.16;
  },

  fins: [
    {
      on: "tail", from: 1, to: -1, rays: 19, rows: 12, cols: 40, bow: 0.02, edge: [[0, 0.112, -0.715], [0.12, 0.138, -0.765], [0.3, 0.086, -0.768], [0.5, 0, -0.748], [0.7, -0.086, -0.768], [0.88, -0.138, -0.765], [1, -0.112, -0.715]],
      paint: (_s, u, _y, _z, o) => { o.setHex(GOLD).lerp(_c.setHex(0xffe68a), sm(u, 0.1, 0.8)); return 1.05 - 0.45 * sm(u, 0.35, 1); },
    },
    {
      on: "top", from: 0.69, to: 0.15, rays: 26, spines: 0.58, rows: 20, cols: 90, bow: 0.08, sunk: 0.025, paint: dorsal,
      edge: [[0, 0.2, 0.15], [0.09, 0.255, 0.098], [0.2, 0.274, 0.03], [0.4, 0.236, -0.085], [0.58, 0.22, -0.185], [0.74, 0.232, -0.295], [0.86, 0.236, -0.395], [0.94, 0.19, -0.425], [1, 0.115, -0.395]],
    },
    {
      on: "bottom", from: 0.42, to: 0.16, rays: 13, spines: 0.24, rows: 12, cols: 30, bow: 0.1, sunk: 0.025, paint: anal,
      edge: [[0, -0.175, -0.115], [0.25, -0.208, -0.2], [0.55, -0.212, -0.31], [0.82, -0.198, -0.41], [0.93, -0.155, -0.425], [1, -0.105, -0.395]],
    },
  ],
  pectoral: { t: 0.695, y: -0.03, len: 0.18, width: 0.12, paint: (_s, u, _y, _z, o) => { o.setHex(0xb888d8).lerp(_c.setHex(0xe8d0f0), u); return 0.6; }, off: 0.7, drop: 0.3 },
  pelvic: { t: 0.63, len: 0.33, width: 0.05, paint: (_s, u, _y, _z, o) => { o.setHex(VIOLET).lerp(_c.setHex(0x5a4af0), u * 0.8); return 1.5; }, back: 0.6, splay: 0.3 },
};
