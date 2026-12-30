// Ocellaris clownfish (Amphiprion ocellaris): a stout, round-nosed orange fish with three white bands thinly edged in
// black: one curving round behind the eye, a middle one that bulges forward and runs up into the dip of the dorsal fin,
// and one round the tail root. Its fins are rounded paddles with a black band and a thin clear edge. Looks: orange,
// black (the Darwin form) and snowflake, whose ragged white bands spread and run together.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";

const sm = MathUtils.smoothstep;
const _c = new Color();
const WHITE = 0xf6f6f2, INK = 0x0d0b0a;

interface ClownLook { id: string; body: number; back: number; belly: number; face: number; fin: number; iris: number; snow: number }
const LOOKS: Record<string, ClownLook> = {
  orange: { id: "orange", body: 0xee650c, back: 0xd2500a, belly: 0xf4931f, face: 0xf4821a, fin: 0xf58c14, iris: 0xd8641a, snow: 0 },
  black: { id: "black", body: 0x17110f, back: 0x0e0b0b, belly: 0x2a1c15, face: 0x8a401a, fin: 0x15100f, iris: 0x8a4a22, snow: 0 },
  snowflake: { id: "snowflake", body: 0xee650c, back: 0xd2500a, belly: 0xf4931f, face: 0xf4821a, fin: 0xf58c14, iris: 0xd8641a, snow: 1 },
};

/** the bands' rear and front edges at height v (-1 belly .. 1 back) */
const EDGES: [(v: number) => number, (v: number) => number][] = [
  [(v) => 0.698 + 0.078 * v * v, (v) => 0.79 + 0.076 * v * v],
  [(v) => 0.372 - 0.014 * v, (v) => 0.468 + 0.105 * Math.exp(-(((v - 0.06) / 0.42) ** 2))],
  [() => -1, (v) => 0.088 + 0.02 * (1 - v * v)],
];
/** how far outside the nearest white band a point is (below 0: in it), body lengths */
function offBand(t: number, v: number, snow: number) {
  let d = 9;
  for (const [rear, front] of EDGES) {
    // (measured square to the slanting edge, so the black line keeps its width all along it)
    const e = (f: (v: number) => number) => 1 / Math.hypot(1, (f(v + 0.02) - f(v - 0.02)) / 0.0085);
    d = Math.min(d, Math.max((rear(v) - t) * e(rear), (t - front(v)) * e(front)));
  }
  d += (valueNoise(t * 46, v * 10, 3) - 0.5) * 0.006;
  if (snow) {
    // the white spreads in lobes, with small splashes ahead of its edge
    // (noise at a slant, two sizes of it together, so its grid never shows as steps in the edge)
    const q = v * 0.24, a = t * 0.8 + q * 0.6, b = q * 0.8 - t * 0.6;
    const lobe = valueNoise(t * 9 + 4, v * 2.6, 5), jag = 0.6 * valueNoise(a * 21, b * 21, 9) + 0.4 * valueNoise(b * 37, a * 37, 4);
    d -= Math.max(0, 0.16 * (lobe - 0.32) + 0.075 * (jag - 0.5)) * (1 - sm(t, 0.88, 0.95));
  }
  return d;
}
/** paints the bands over the skin or a fin: white, with a black line round it */
function band(d: number, line: number, o: Color, white = WHITE) {
  o.lerp(_c.setHex(INK), sm(d, -0.002, 0.003) * (1 - sm(d, line, line + 0.006)));
  o.lerp(_c.setHex(white), 1 - sm(d, -0.003, 0.002));
}

export function clownDesign(variant?: string): LifeDesign {
  const L = LOOKS[variant ?? "orange"] ?? LOOKS.orange, dark = L.id === "black", line = L.snow ? 0.015 : 0.01;
  /** a black band along the edge, then a thin clear one; `bands`: the body's white bands run on into it */
  const paddle = (bands: number, solid = 1): FinPaint => (s, u, y, z, o) => {
    o.setHex(L.fin).lerp(_c.setHex(L.body), (1 - sm(u, 0, 0.3)) * 0.6).lerp(_c.setHex(0xffb040), dark ? 0 : 0.3 * sm(u, 0.3, 0.8));
    if (bands) {
      // the middle band climbs the dorsal fin where it dips; the white round the tail root ends just past the root of the fin
      band(bands === 1 ? offBand(z + 0.5, 1, L.snow * (1 - u * 0.5)) : (u - 0.3 + 0.07 * (2 * s - 1) ** 2) * 0.26, line, o, 0xdde3e6);
    }
    const ink = sm(u, 0.8, 0.86), rim = sm(u, 0.945, 0.975);
    o.lerp(_c.setHex(INK), ink).lerp(_c.setHex(0xdce8f0), rim * 0.8);
    return solid * (1 - 0.65 * rim);
  };
  return {
    id: "clown",
    key: `clown-${L.id}`,
    shape: {
      t: [0, 0.06, 0.15, 0.28, 0.42, 0.56, 0.68, 0.78, 0.86, 0.92, 0.965, 0.988, 1],
      top: [0.08, 0.083, 0.116, 0.175, 0.216, 0.234, 0.228, 0.203, 0.168, 0.128, 0.084, 0.049, 0.006],
      bot: [-0.08, -0.084, -0.117, -0.18, -0.216, -0.226, -0.216, -0.188, -0.154, -0.122, -0.088, -0.061, -0.024],
      w: [0.012, 0.034, 0.055, 0.079, 0.096, 0.107, 0.112, 0.11, 0.101, 0.086, 0.062, 0.04, 0.012],
      ridge: 0.3,
    },
    res: [210, 92, 0.78],
    scales: { rows: 36, cols: 64, edge: 0.09, to: 0.8 },
    gill: { t: 0.795, y: -0.035, back: 0.108, up: 0.15 },
    mouth: { t: 0.957, y: -0.026, lip: -0.015 },
    nostril: { t: 0.945, y: 0.045 },
    eye: { t: 0.862, y: 0.056, r: 0.037, iris: L.iris, rim: dark ? 0x120d0b : 0x8a3a10, pupil: 0.56, out: 0.26 },
    // a short, quick, waddling beat
    wave: { k: 3, front: 0.3, amp: 1.1 },
    sheen: 0.06,
    web: 0.94,

    skin({ t, v, y, z }, o) {
      o.setHex(L.body).lerp(_c.setHex(L.back), sm(v, 0.3, 1) * 0.75).lerp(_c.setHex(L.belly), sm(-v, 0.2, 0.85) * 0.8);
      o.lerp(_c.setHex(L.face), sm(t, dark ? 0.9 : 0.8, dark ? 0.97 : 0.88) * (dark ? 0.75 : 0.85));
      o.multiplyScalar(0.95 + 0.1 * valueNoise(z * 13, y * 13, 2));
      const d = offBand(t, v, L.snow);
      band(d, line, o);
      return d < 0 ? 0.2 : dark ? 0.06 : 0.1;
    },

    fins: [
      { on: "tail", from: 1, to: -1, rays: 17, rows: 26, cols: 40, bow: 0.02, edge: [[0, 0.112, -0.6], [0.13, 0.14, -0.655], [0.3, 0.1, -0.708], [0.5, 0, -0.725], [0.7, -0.1, -0.708], [0.87, -0.14, -0.655], [1, -0.112, -0.6]], paint: paddle(2) },
      // a low spiny part, a dip over the middle band, then a taller, rounder soft part
      {
        on: "top", from: 0.735, to: 0.12, rays: 26, spines: 0.44, rows: 26, cols: 130, bow: 0.1, sunk: 0.03, paint: paddle(1),
        edge: [[0, 0.268, 0.165], [0.1, 0.32, 0.1], [0.24, 0.334, 0.022], [0.38, 0.31, -0.058], [0.49, 0.282, -0.12], [0.6, 0.318, -0.205], [0.73, 0.33, -0.3], [0.86, 0.275, -0.395], [0.95, 0.19, -0.43], [1, 0.13, -0.41]],
      },
      {
        on: "bottom", from: 0.38, to: 0.12, rays: 14, spines: 0.14, rows: 24, cols: 32, bow: 0.12, sunk: 0.03, paint: paddle(0),
        edge: [[0, -0.265, -0.165], [0.16, -0.312, -0.21], [0.4, -0.326, -0.29], [0.65, -0.29, -0.372], [0.86, -0.205, -0.42], [1, -0.13, -0.405]],
      },
    ],
    pectoral: { t: 0.67, y: -0.05, len: 0.255, width: 0.25, paint: paddle(0, 1.75), off: 0.7, drop: 0.2, rays: 15, cols: 30, rows: 22 },
    pelvic: { t: 0.625, len: 0.205, width: 0.13, paint: paddle(0), back: 0.75, splay: 0.35, rows: 22, cols: 16 },
  };
}
