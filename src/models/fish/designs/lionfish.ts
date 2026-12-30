// Red lionfish (Pterois volitans): a deep-bodied, bony-headed scorpionfish striped in dark red-brown and thin white lines,
// which run in pairs down the body and fan out from the eye over the head. Thirteen long banded spines stand along its
// back, joined only near their feet; its pectoral fins are wide wings of free, feathered rays; banded tassels stand over
// the eyes and leafy flaps hang round the mouth. The soft fins behind are clear, with rows of dark dots on their rays.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign, Plume } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";
import { sample } from "#models/fish/kit";
import { mark, spots } from "./finPaint";

const sm = MathUtils.smoothstep;
const _c = new Color();
const MAROON = 0x5e271c, RUST = 0xa45640, PINK = 0xdfb8a2, WHITE = 0xf0e4d8, DARK = 0x2e120e;
type V3 = [number, number, number];

const SHAPE: LifeDesign["shape"] = {
  t: [0, 0.05, 0.12, 0.22, 0.35, 0.48, 0.6, 0.7, 0.78, 0.85, 0.91, 0.95, 0.98, 0.993, 1],
  top: [0.062, 0.064, 0.082, 0.125, 0.178, 0.215, 0.23, 0.22, 0.194, 0.162, 0.12, 0.086, 0.056, 0.036, 0.008],
  bot: [-0.06, -0.062, -0.077, -0.106, -0.138, -0.158, -0.163, -0.157, -0.144, -0.124, -0.1, -0.08, -0.06, -0.042, -0.016],
  w: [0.012, 0.022, 0.035, 0.057, 0.083, 0.103, 0.115, 0.12, 0.119, 0.109, 0.09, 0.07, 0.049, 0.032, 0.008],
  ridge: [0.3, 0.3, 0.3, 0.3, 0.35, 0.4, 0.4, 0.3, 0.1, -0.1, -0.1, 0, 0, 0, 0],
};

// ---- the white lines: pairs down the body, single ones fanning out from the eye
const PAIRS = [0.045, 0.14, 0.235, 0.335, 0.435, 0.535, 0.63];
const FACE = [
  [[0.79, 0.2], [0.772, 0.13], [0.745, 0.05], [0.728, -0.03], [0.715, -0.16]], [[0.762, 0.21], [0.745, 0.13], [0.716, 0.04], [0.7, -0.04], [0.688, -0.165]],
  [[0.822, 0.075], [0.797, 0.02], [0.774, -0.05], [0.762, -0.14]], [[0.845, 0.06], [0.826, 0], [0.806, -0.06], [0.796, -0.13]], [[0.862, 0.065], [0.866, 0.02], [0.856, -0.04], [0.84, -0.11]],
  [[0.882, 0.078], [0.902, 0.035], [0.908, -0.01], [0.9, -0.09]], [[0.892, 0.1], [0.925, 0.06], [0.945, 0.02], [0.95, -0.02]],
  [[0.812, 0.18], [0.822, 0.15], [0.824, 0.125]], [[0.838, 0.17], [0.842, 0.145]], [[0.868, 0.15], [0.86, 0.13]], [[0.915, 0.12], [0.905, 0.1]], [[0.948, 0.09], [0.955, 0.06], [0.968, 0.03]],
  // on the lower jaw
  [[0.925, -0.052], [0.93, -0.075], [0.925, -0.1]], [[0.955, -0.035], [0.962, -0.06], [0.955, -0.09]], [[0.985, -0.02], [0.988, -0.045], [0.98, -0.075]],
].map((p) => mark(p as [number, number][], true));
/** the middle of band `c` at height y: the bands bow forward a little and wander */
const bow = (c: number, y: number) => c + 0.02 * Math.cos(y * 9) - 0.06 * y + (valueNoise(y * 14, c * 31, 3) - 0.5) * 0.016;

/** bands of red-brown and white along a ray, `n` of them */
const banding = (u: number, n: number, s: number, o: Color) => {
  const k = Math.sin((u * n + s * 1.7) * Math.PI * 2);
  return o.setHex(WHITE).lerp(_c.setHex(RUST), sm(k, -0.55, -0.25)).lerp(_c.setHex(MAROON), sm(k, -0.2, 0.15));
};

/** clear, with rows of dark dots on the rays */
const dotted = (rays: number, rows: number): FinPaint => (s, u, _y, _z, o) => {
  const across = Math.abs(((s * (rays - 1) + 0.5) % 1) - 0.5), row = (u * rows + 0.25 * Math.sin(s * 9)) % 1;
  const dot = (1 - sm(Math.hypot(across * 0.9, (row - 0.5) * 0.8), 0.2, 0.34)) * sm(u, 0.1, 0.2);
  o.setHex(0xd9c2ae).lerp(_c.setHex(RUST), (1 - sm(u, 0.05, 0.3)) * 0.8).lerp(_c.setHex(DARK), dot * 0.9);
  return 0.85 + 1.1 * dot + 0.5 * (1 - sm(u, 0, 0.25));
};

// ---------------------------------------------------------------- the spines of the back
const spines: Plume = {
  lay: [0, 0, -1],
  rays: [0.17, 0.29, 0.38, 0.42, 0.43, 0.42, 0.41, 0.39, 0.36, 0.32, 0.27, 0.21, 0.24].map((len, i) => {
    const s = i / 12, t = 0.79 - 0.4 * s, a = -0.12 + 1.02 * Math.pow(s, 0.9), y = sample(SHAPE.top, SHAPE.t, t) - 0.025, z = t - 0.5;
    const p = (u: number): V3 => { const b = a + 0.16 * u; return [0.006 * Math.sin(i * 2.3) * u, y + Math.cos(b) * len * u, z - Math.sin(b) * len * u]; };
    return { path: [p(0), p(0.35), p(0.7), p(1)], r: 0.0075, web: 0.34 + 0.1 * s, feather: (u: number): [number, number] => [0.004 + 0.02 * Math.pow(Math.sin(Math.PI * MathUtils.clamp((u - 0.62) / 0.38, 0, 1)), 0.7), 0] };
  }),
  paint(s, u, part, o) {
    banding(u, 4.5, s, o);
    if (part === "ray") return;
    if (part === "web") o.lerp(_c.setHex(RUST), 0.55);
    return part === "web" ? 1.5 : 1.7;
  },
  fold: { axis: [1, 0, 0], angle: -0.85 },
};

// ---------------------------------------------------------------- the wings
const REACH = [0.5, 0.62, 0.7, 0.74, 0.75, 0.72, 0.65, 0.56, 0.48, 0.42, 0.37, 0.33, 0.29, 0.24];
const WEB = [0.3, 0.3, 0.32, 0.35, 0.4, 0.48, 0.6, 0.72, 0.82, 0.88, 0.9, 0.92, 0.92, 0.92];
const wings: Plume = {
  mirror: true,
  wing: true,
  lay: [0, -1, 0],
  rays: REACH.map((len, i) => {
    const s = i / (REACH.length - 1), el = MathUtils.lerp(1.12, -1.15, s), az = 0.86;
    const p = (u: number): V3 => {
      // each ray sweeps back a little more toward its tip
      const a = az - 0.3 * u, e = el - 0.12 * u;
      return [0.098 + Math.sin(a) * Math.cos(e * 0.8) * len * u, MathUtils.lerp(0.035, -0.085, s) + Math.sin(e) * len * u, MathUtils.lerp(0.14, 0.115, s) - Math.cos(a) * Math.cos(e) * len * u];
    };
    const wide = 0.021 * (1 - sm(s, 0.45, 0.75));
    return { path: [p(0), p(0.33), p(0.66), p(1)], r: 0.0058, web: WEB[i], feather: wide > 0.001 ? (u: number): [number, number] => { const w = wide * sm(u, 0.2, 0.7) * Math.sqrt(Math.max(0, 1 - sm(u, 0.9, 1))); return [w, w]; } : undefined };
  }),
  paint(s, u, part, o) {
    banding(u, 6.5, s * 0.6, o);
    if (part === "ray") return;
    if (part === "feather") { o.lerp(_c.setHex(PINK), 0.15); return 1.35; }
    // dark round spots on the skin near the root
    const dot = spots(s * 0.9, u * 0.8, 9, 0.36, 0.85, 4) * (1 - sm(u, 0.5, 0.75));
    o.lerp(_c.setHex(RUST), 0.5).lerp(_c.setHex(DARK), Math.max(dot, 0.55 * (1 - sm(u, 0.02, 0.2))));
    return 1.25;
  },
  fold: { axis: [0, 1, 0], angle: 0.64 },
};

// ---------------------------------------------------------------- tassels over the eyes, flaps round the mouth
const leaf = (path: V3[], r: number, wide: number, bands: number): Plume => ({
  mirror: true,
  lay: [0, 0, 1],
  rays: [{ path, r, feather: (u) => { const w = wide * Math.pow(Math.sin(Math.PI * MathUtils.clamp(u * 0.96 + 0.04, 0, 1)), 0.6); return [w, w]; } }],
  paint(_s, u, _part, o) { banding(u, bands, 0.1, o); return 1.6; },
});

export const lionfish: LifeDesign = {
  id: "lionfish",
  shape: SHAPE,
  res: [230, 116, 0.85],
  scales: { rows: 92, cols: 118, edge: 0.1, to: 0.76, fins: 0.12 },
  gill: { t: 0.735, y: -0.02, back: 0.07, up: 0.12 },
  mouth: { t: 0.905, y: -0.05, lip: 0.012 },
  jaw: { out: 0.012, wide: 0.006 },
  nostril: { t: 0.955, y: 0.052 },
  eye: { t: 0.852, y: 0.1, r: 0.035, iris: 0x7a3426, rim: 0x3a1610, pupil: 0.5, out: 0.4 },
  wave: { k: 2.6, front: 0.12, amp: 0.55, start: 0.1 },
  sheen: 0.04,
  web: 0.5,

  marks: {
    colors: [WHITE, 0x3a1510],
    at(t, y, _u, on, out) {
      if (on !== "skin") return;
      let d = 1;
      if (t < 0.72) for (const c of PAIRS) for (const e of [-0.0135, 0.0135]) d = Math.min(d, Math.abs(t - bow(c, y) - e) - 0.0034 - 0.002 * sm(-y, 0.02, 0.13));
      if (t > 0.66) for (const f of FACE) d = Math.min(d, f(t, y) - 0.003);
      out[0] = d;
      // a dark spot over the root of the wing
      out[1] = Math.hypot((t - 0.665) / 1, (y - 0.062) / 1.1) - 0.017;
    },
  },

  skin({ t, v, y, z, x }, o) {
    // wide dark bands, a lighter one inside each pair of white lines, all paler toward the belly
    let near = 1;
    for (const c of PAIRS) near = Math.min(near, Math.abs(t - bow(c, y)));
    // (on the head the bands between the lines are uneven)
    const wide = t < 0.67 ? sm(near, 0.012, 0.02) : 0.35 + 0.6 * sm(valueNoise(t * 24 - y * 5, y * 7, 5), 0.3, 0.6);
    o.setHex(RUST).lerp(_c.setHex(MAROON), wide * 0.85);
    // a faint pale stripe down the middle of the wide bands
    if (t < 0.67) o.lerp(_c.setHex(PINK), 0.45 * sm(near, 0.044, 0.05));
    // the throat, the lips and the snout are paler and mottled
    const face = sm(t, 0.9, 0.97) * 0.55 + sm(t, 0.7, 0.85) * sm(-y, 0.04, 0.12) * 0.55;
    o.lerp(_c.setHex(PINK), Math.min(0.8, face) * sm(valueNoise(z * 34, y * 34, x * 34 + 8), 0.2, 0.62));
    o.lerp(_c.setHex(PINK), sm(-v, 0.35, 0.95) * 0.6).lerp(_c.setHex(DARK), sm(v, 0.5, 1) * 0.25);
    // pale flecks along the side line
    const line = MathUtils.lerp(0.055, 0.13, sm(t, 0.1, 0.55));
    o.lerp(_c.setHex(WHITE), (1 - sm(Math.abs(y - line), 0.003, 0.007)) * sm(Math.sin(z * 210), 0.1, 0.6) * (1 - sm(t, 0.62, 0.68)) * 0.8);
    o.multiplyScalar(0.86 + 0.28 * valueNoise(z * 22, y * 22, x * 22 + 3));
    return 0.1;
  },

  fins: [
    { on: "tail", from: 1, to: -1, rays: 14, rows: 40, cols: 78, bow: 0.02, paint: dotted(14, 9), edge: [[0, 0.115, -0.68], [0.12, 0.155, -0.74], [0.3, 0.1, -0.8], [0.5, 0, -0.82], [0.7, -0.1, -0.8], [0.88, -0.155, -0.74], [1, -0.115, -0.68]] },
    { on: "top", from: 0.37, to: 0.1, rays: 12, rows: 34, cols: 66, bow: 0.1, sunk: 0.025, paint: dotted(12, 7), edge: [[0, 0.33, -0.25], [0.16, 0.4, -0.335], [0.42, 0.385, -0.46], [0.72, 0.25, -0.56], [0.9, 0.14, -0.555], [1, 0.09, -0.5]] },
    { on: "bottom", from: 0.31, to: 0.09, rays: 10, rows: 34, cols: 56, bow: 0.1, sunk: 0.025, paint: dotted(10, 7), edge: [[0, -0.25, -0.25], [0.16, -0.345, -0.335], [0.42, -0.355, -0.46], [0.72, -0.24, -0.56], [0.9, -0.135, -0.555], [1, -0.085, -0.5]] },
  ],
  pelvic: {
    t: 0.61, len: 0.36, width: 0.17, back: 0.72, splay: -0.3, rays: 6, cols: 36, rows: 26,
    paint: (s, u, _y, _z, o) => {
      o.setHex(MAROON).lerp(_c.setHex(DARK), sm(u, 0.2, 1) * 0.6).lerp(_c.setHex(WHITE), spots(s * 0.5, u, 8, 0.24, 0.8, 6) * 0.85);
      return 1.7;
    },
  },
  plumes: [
    spines,
    wings,
    leaf([[0.056, 0.142, 0.35], [0.066, 0.2, 0.358], [0.076, 0.25, 0.345], [0.082, 0.29, 0.32]], 0.0045, 0.013, 3.5),
    leaf([[0.07, -0.05, 0.43], [0.08, -0.085, 0.436], [0.086, -0.115, 0.43]], 0.004, 0.013, 1.4),
    leaf([[0.095, -0.07, 0.37], [0.107, -0.1, 0.366], [0.113, -0.128, 0.355]], 0.004, 0.012, 1.3),
    leaf([[0.04, 0.06, 0.462], [0.046, 0.085, 0.47], [0.05, 0.104, 0.47]], 0.003, 0.007, 1),
  ],
};
