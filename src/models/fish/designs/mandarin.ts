// Mandarinfish (Synchiropus splendidus): a small, plump, scaleless dragonet with a broad, flat-backed head, bulging red eyes
// set on top of it and a little pointed mouth. Winding blue lines, edged darker, run over orange skin; the cheeks are
// yellow-green crossed by violet lines, and the blue throat is dotted with yellow. It props itself on two big, blue-edged
// fans (the pelvic fins) and hovers on clear blue pectorals. A male's first dorsal fin rises into a tall spine; a
// female's is low.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { sample } from "#models/fish/kit";
import { hash3, valueNoise } from "#models/critters/kit";
import { seedSex } from "#config";
import { spots } from "./finPaint";

const sm = MathUtils.smoothstep;
const _c = new Color(), _d = new Color();
const ORANGE = 0xd06a24, RUST = 0xa24a18, BLUE = 0x2790bc, INK = 0x0e1c4a, EDGE = 0x1c3cd8, YELLOW = 0xecd22a, OLIVE = 0x96a03a, VIOLET = 0x3226a8;

const SHAPE: LifeDesign["shape"] = {
  t: [0, 0.06, 0.16, 0.3, 0.45, 0.6, 0.72, 0.8, 0.86, 0.91, 0.955, 0.985, 1],
  top: [0.046, 0.048, 0.066, 0.098, 0.124, 0.141, 0.148, 0.152, 0.146, 0.112, 0.062, 0.031, 0.004],
  bot: [-0.046, -0.048, -0.066, -0.096, -0.118, -0.128, -0.127, -0.119, -0.107, -0.092, -0.071, -0.053, -0.032],
  w: [0.014, 0.03, 0.05, 0.08, 0.108, 0.127, 0.137, 0.138, 0.125, 0.093, 0.06, 0.038, 0.01],
  ridge: [0, 0, 0, -0.1, -0.2, -0.3, -0.4, -0.45, -0.45, -0.3, 0, 0, 0],
};

// ------------------------------------------------------------------ the winding lines
// They form the way they do in the living skin: every patch of pigment feeds itself and starves what lies a little farther
// off, until the skin is all bands of one width that fork and curl. Worked out once, on the flank laid out flat.
const NZ = 134, NS = 64, CELL = 1 / 128;
let maze: Float32Array | null = null;
function lines() {
  if (maze) return maze;
  let a = new Float32Array(NZ * NS), b = new Float32Array(NZ * NS);
  for (let i = 0; i < NZ; i++) {
    for (let j = 0; j < NS; j++) {
      // bands across the nape and the tail to start from, breaking up over the flank
      const t = i * CELL, across = Math.sin((t * 11.4 + 0.5 * valueNoise(t * 7, j * CELL * 7, 4)) * Math.PI * 2);
      a[i * NS + j] = across * (0.06 + 0.42 * sm(t, 0.58, 0.8) + 0.3 * (1 - sm(t, 0.1, 0.25))) + (hash3(i >> 1, j >> 1, 5) - 0.5) * 1.9;
    }
  }
  const R = 6, near = 3.05, far = 5.9, kernel: [number, number, number][] = [];
  let plus = 0, minus = 0;
  for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) { const d = Math.hypot(x, y); if (d <= near) plus++; else if (d <= far) minus++; }
  for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) { const d = Math.hypot(x, y); if (d <= near) kernel.push([x, y, 1 / plus]); else if (d <= far) kernel.push([x, y, -0.98 / minus]); }
  for (let step = 0; step < 14; step++) {
    for (let i = 0; i < NZ; i++) {
      for (let j = 0; j < NS; j++) {
        let s = 0.03; // (a little more orange than blue)
        for (const [x, y, k] of kernel) {
          // mirrored over the ridge of the back, so the lines cross it
          const p = MathUtils.clamp(i + x, 0, NZ - 1), q = Math.abs(j + y), qq = q >= NS ? 2 * NS - 2 - q : q;
          s += a[p * NS + qq] * k;
        }
        b[i * NS + j] = MathUtils.clamp(a[i * NS + j] * 0.35 + s * 2.6, -1, 1);
      }
    }
    [a, b] = [b, a];
  }
  // softened, so the dark edge between the two colors has some width
  for (let step = 0; step < 2; step++) {
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NS; j++) {
      let s = 0;
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) s += a[MathUtils.clamp(i + x, 0, NZ - 1) * NS + Math.min(NS - 1, Math.abs(j + y))];
      b[i * NS + j] = s / 9;
    }
    [a, b] = [b, a];
  }
  return (maze = a);
}
/** the maze at t along the body and `s` round it from the ridge of the back: above 0 orange, below 0 a blue line */
function mazeAt(t: number, s: number) {
  const m = lines(), x = MathUtils.clamp(t / CELL, 0, NZ - 1.001), y = MathUtils.clamp(s / CELL, 0, NS - 1.001), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  return MathUtils.lerp(MathUtils.lerp(m[i * NS + j], m[(i + 1) * NS + j], u), MathUtils.lerp(m[i * NS + j + 1], m[(i + 1) * NS + j + 1], u), v);
}
/** orange skin, a dark edge, then the blue of a line */
function winding(k: number, o: Color) {
  o.setHex(ORANGE).lerp(_c.setHex(RUST), 1 - sm(k, 0.2, 0.9));
  o.lerp(_c.setHex(INK), 1 - sm(k, -0.12, 0.3));
  o.lerp(_c.setHex(BLUE), 1 - sm(k, -0.72, -0.36));
  return o;
}

/** the violet lines: [t, half-width] of those over the brow, and [height at the lips, height at the back] of those on the cheek */
const FACE: [number, number][] = [[0.835, 0.008], [0.878, 0.007], [0.918, 0.0065], [0.948, 0.006]];
const CHEEK: [number, number][] = [[-0.012, 0.03], [-0.03, -0.012], [-0.048, -0.058]];

// ------------------------------------------------------------------ fins
/** a blue edge, darker just inside it */
const hem = (u: number, o: Color, from = 0.88) => o.lerp(_c.setHex(INK), sm(u, from - 0.07, from) * 0.9).lerp(_c.setHex(EDGE), sm(u, from, from + 0.05));
/** the body's orange at the root, breaking up into long orange and yellow flecks on dark blue */
const sail: FinPaint = (s, u, y, z, o) => {
  const w = (valueNoise(z * 16, y * 16, 3) - 0.5) * 0.1, fleck = spots(s + w, u * 0.36 + w * 0.6, 10, 0.62, 0.96, 3);
  o.setHex(0x1a2766).lerp(_c.setHex(0xc85a1a), Math.max(sm(fleck, 0.1, 0.45), (1 - sm(u, 0.08, 0.3)) * 0.8)).lerp(_c.setHex(0xe8a838), sm(fleck, 0.6, 1) * 0.65);
  hem(u, o);
  return 1.05;
};
/** a tail and rays of glowing orange-red, dark blue between them */
const tail: FinPaint = (s, u, _y, _z, o) => {
  const ray = Math.abs(((s * 12 + 0.5) % 1) - 0.5) * 2;
  o.setHex(0xc4541c).lerp(_c.setHex(0xe08a50), u * 0.55).lerp(_c.setHex(0x451a52), sm(ray, 0.35, 0.75) * 0.75 * sm(u, 0.05, 0.3));
  hem(u, o, 0.86);
};
/** the big fans it stands on: orange to yellow, dotted with blue */
const fan: FinPaint = (s, u, _y, _z, o) => {
  o.setHex(0xc86a20).lerp(_c.setHex(0xbcb04a), sm(u, 0.1, 0.55) * 0.7);
  const dot = spots(s * 0.55, u, 7, 0.3, 0.92, 4);
  o.lerp(_c.setHex(INK), Math.min(1, dot * 1.6) * 0.8).lerp(_c.setHex(0x2a78e8), dot);
  hem(u, o, 0.86);
  return 1.05;
};

function design(male: boolean): LifeDesign {
  return {
    id: "mandarin",
    key: male ? "mandarin-m" : "mandarin-f",
    shape: SHAPE,
    res: [196, 88, 0.8],
    // (no scales: rows too fine to see, so the skin only has its grain)
    scales: { rows: 80, cols: 320, edge: 0.02, to: 0.6 },
    gill: { t: 0.775, y: -0.03, back: 0.07, up: 0.07 },
    mouth: { t: 0.962, y: -0.034, lip: -0.024 },
    jaw: { out: 0.006, wide: 0.003 },
    eye: { t: 0.868, y: 0.108, r: 0.038, iris: 0xc8441c, rim: 0x201438, pupil: 0.52, out: 0.5 },
    wave: { k: 3.2, front: 0.2, amp: 0.5 },
    sheen: 0.05,
    web: 0.9,

    skin({ t, v, x, y, z }, o) {
      const a = Math.acos(MathUtils.clamp(v, -1, 1)), h = (sample(SHAPE.top, SHAPE.t, t) - sample(SHAPE.bot, SHAPE.t, t)) / 2, r = (h + sample(SHAPE.w, SHAPE.t, t)) / 2;
      winding(mazeAt(t, a * r), o);
      // the belly pales to a plain blue-green
      o.lerp(_c.setHex(0x3f8fae), sm(-v, 0.72, 0.95) * 0.85);
      // the throat behind the cheek: deep blue, dotted with yellow
      const throat = (1 - sm(Math.hypot((t - 0.765) / 0.075, (y + 0.04) / 0.07), 0.75, 1.05));
      if (throat > 0) {
        _d.setHex(0x1a3ccc).lerp(_c.setHex(YELLOW), spots(z, y, 34, 0.42, 0.85, 7));
        o.lerp(_d, throat);
      }
      // the face: yellow-green cheeks and an olive brow, crossed by violet lines
      const face = sm(t, 0.815, 0.835 + 0.02 * sm(v, 0, 1));
      if (face > 0) {
        const up = sm(y, 0.03, 0.07);
        _d.setHex(OLIVE).lerp(_c.setHex(0xa8702c), up * 0.6).lerp(_c.setHex(0x58b0a4), Math.max(sm(t, 0.93, 0.985), sm(-y, 0.045, 0.09)) * 0.75);
        // bands over the brow between the eyes; lines from the lips back across the cheek
        let line = 0;
        for (const [c, w] of FACE) line = Math.max(line, (1 - sm(Math.abs(t - c - 2.2 * x * x), w * 0.6, w)) * up);
        for (const [y0, y1] of CHEEK) line = Math.max(line, (1 - sm(Math.abs(y - MathUtils.lerp(y1, y0, sm(t, 0.82, 0.97))), 0.0035, 0.0065)) * (1 - sm(t, 0.96, 0.975)) * (1 - up));
        _d.lerp(_c.setHex(VIOLET), line * 0.92);
        o.lerp(_d, face);
      }
      o.multiplyScalar(0.93 + 0.14 * valueNoise(z * 20, y * 20, x * 20, 6));
      return 0.12;
    },

    fins: [
      { on: "tail", from: 1, to: -1, rays: 13, rows: 18, cols: 96, bow: 0.02, edge: [[0, 0.108, -0.645], [0.14, 0.142, -0.72], [0.32, 0.098, -0.772], [0.5, 0, -0.788], [0.68, -0.098, -0.772], [0.86, -0.142, -0.72], [1, -0.108, -0.645]], paint: tail },
      male
        // the male's first spine is drawn out into a long point
        ? { on: "top", from: 0.655, to: 0.5, rays: 5, spines: 1, rows: 18, cols: 40, bow: 0.12, sunk: 0.022, edge: [[0, 0.44, -0.005], [0.08, 0.35, 0.012], [0.2, 0.292, 0.01], [0.45, 0.266, -0.022], [0.75, 0.218, -0.058], [1, 0.155, -0.06]], paint: sail }
        : { on: "top", from: 0.655, to: 0.5, rays: 5, spines: 1, rows: 14, cols: 40, bow: 0.1, sunk: 0.022, edge: [[0, 0.225, 0.095], [0.2, 0.238, 0.06], [0.55, 0.222, 0.005], [0.8, 0.19, -0.03], [1, 0.15, -0.045]], paint: sail },
      { on: "top", from: 0.46, to: 0.09, rays: 9, rows: 18, cols: 70, bow: 0.1, sunk: 0.02, edge: [[0, 0.2, -0.085], [0.18, 0.242, -0.15], [0.5, 0.25, -0.285], [0.75, 0.24, -0.41], [0.9, 0.19, -0.485], [1, 0.1, -0.475]], paint: sail },
      { on: "bottom", from: 0.42, to: 0.09, rays: 8, rows: 18, cols: 64, bow: 0.1, sunk: 0.02, edge: [[0, -0.17, -0.115], [0.2, -0.212, -0.185], [0.55, -0.222, -0.32], [0.8, -0.205, -0.44], [0.92, -0.155, -0.485], [1, -0.085, -0.47]], paint: sail },
    ],
    pectoral: { t: 0.655, y: -0.02, len: 0.25, width: 0.24, paint: (_s, u, _y, _z, o) => { o.setHex(0x2a90d8).lerp(_c.setHex(0x3a58f0), u); return 0.9; }, off: 0.95, drop: 0.25, rays: 17 },
    pelvic: { t: 0.745, len: 0.25, width: 0.24, paint: fan, back: 0.85, splay: -0.55, rays: 8, cols: 44, rows: 26 },
  };
}

let MALE: LifeDesign | null = null, FEMALE: LifeDesign | null = null;

/** a mandarin's design: a male (from its seed) has the tall first dorsal fin */
export const mandarinDesign = (seed = 0): LifeDesign => (seedSex(seed) === "m" ? (MALE ??= design(true)) : (FEMALE ??= design(false)));
