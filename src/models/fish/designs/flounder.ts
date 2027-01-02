// Peacock flounder (Bothus lunatus): a flatfish that lies on its blind right side. This describes it as any fish, standing
// up: an oval, hardly thicker than a plate, with a fringe of fin rays all the way round from its snout to the narrow root
// of its tail. Both eyes stand on raised turrets on its left side, the lower one ahead of the upper (farther apart in
// males). That side is sandy brown, mottled light and dark, and strewn with bright blue rings, most of them broken into
// petals or a C, with blue dots between them and two or three dark smudges along the middle; the other side is plain white.
// A male's left pectoral fin is a long thin banner. rigs/flounder.ts lays it flat and makes it move.
import { Color, MathUtils } from "three";
import type { EdgePoint, FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";
import { sample } from "#models/fish/kit";
import { rng } from "#models/geo";

const sm = MathUtils.smoothstep;
const _c = new Color();
const SAND = 0xa98f69, DARK = 0x66523a, LIGHT = 0xcfbd98, SMUDGE = 0x453524, BLUE = 0x55a8ee, WHITE = 0xece7de;

const SHAPE = {
  t: [0, 0.04, 0.1, 0.2, 0.35, 0.5, 0.63, 0.75, 0.85, 0.92, 0.965, 0.99, 1],
  top: [0.05, 0.054, 0.1, 0.178, 0.245, 0.276, 0.28, 0.258, 0.21, 0.155, 0.105, 0.056, 0.012],
  bot: [-0.05, -0.054, -0.1, -0.178, -0.244, -0.272, -0.272, -0.243, -0.187, -0.128, -0.078, -0.038, -0.006],
  w: [0.01, 0.015, 0.022, 0.034, 0.045, 0.051, 0.054, 0.053, 0.048, 0.04, 0.029, 0.017, 0.004],
  ridge: 0,
};
const top = (t: number) => sample(SHAPE.top, SHAPE.t, t), bot = (t: number) => sample(SHAPE.bot, SHAPE.t, t);
/** how far the eyed side stands out at (t, y) */
const rise = (t: number, y: number) => {
  const v = MathUtils.clamp((y - (top(t) + bot(t)) / 2) / ((top(t) - bot(t)) / 2), -1, 1);
  return sample(SHAPE.w, SHAPE.t, t) * Math.pow(Math.sqrt(1 - v * v), 0.92);
};

interface Ring { t: number; y: number; r: number; /** petals it is broken into (0: whole), and which way they are turned */ n: number; a: number; c: boolean }
interface Dot { t: number; y: number; r: number }

/** blue rings and dots scattered without touching, clear of the eyes */
function scatter(seed: number, eyes: { t: number; y: number }[]) {
  const rand = rng(seed * 7919 + 17), rings: Ring[] = [], dots: Dot[] = [];
  const free = (t: number, y: number, r: number, gap: number) =>
    rings.every((o) => Math.hypot(o.t - t, o.y - y) > o.r + r + gap) && dots.every((o) => Math.hypot(o.t - t, o.y - y) > o.r + r + gap) && eyes.every((e) => Math.hypot(e.t - t, e.y - y) > 0.05 + r);
  const inside = (t: number, y: number, r: number) => y + r < top(t) * 0.93 && y - r > bot(t) * 0.93;
  for (let i = 0; i < 900 && rings.length < 52; i++) {
    const t = 0.09 + rand() * 0.76, y = (rand() * 2 - 1) * 0.27, r = 0.013 + rand() * rand() * 0.02;
    if (!inside(t, y, r) || !free(t, y, r, 0.013)) continue;
    const k = rand();
    rings.push({ t, y, r, n: k < 0.3 ? 0 : 3 + Math.floor(rand() * 3), a: rand() * 6.28, c: k > 0.8 });
  }
  for (let i = 0; i < 1500 && dots.length < 150; i++) {
    // (they crowd on the head)
    const t = 0.05 + Math.pow(rand(), 0.7) * 0.91, y = (rand() * 2 - 1) * 0.27, r = 0.0032 + rand() * 0.0035;
    if (inside(t, y, r) && free(t, y, r, 0.007)) dots.push({ t, y, r });
  }
  return { rings, dots };
}

/** a fringe fin's edge, standing off the outline: `wide` at its broadest, leaning back */
function fringe(on: "top" | "bottom", from: number, to: number, wide: number): EdgePoint[] {
  const f = on === "top" ? top : bot, out: EdgePoint[] = [], N = 18, sign = on === "top" ? 1 : -1;
  for (let i = 0; i <= N; i++) {
    const s = i / N, t = MathUtils.lerp(from, to, s), slope = (f(t + 0.01) - f(t - 0.01)) / 0.02;
    const a = Math.atan2(sign, -slope * sign) + sign * 0.42; // square to the outline, then swept back
    const w = wide * (0.1 + 0.9 * sm(s, -0.02, 0.3)) * (1 - 0.74 * sm(s, 0.66, 1));
    out.push([s, f(t) + Math.sin(a) * w, t - 0.5 + Math.cos(a) * w]);
  }
  return out;
}

/** the mottled skin of the eyed side, which runs on into the fins */
function mottle(t: number, y: number, seed: number, o: Color) {
  // (each layer turned its own way and warped by the last, so no square cells show)
  const big = valueNoise(t * 8 + y * 4 + seed, y * 8 - t * 4, 1), a = t * 0.8 - y * 0.6 + big * 0.05, b = y * 0.8 + t * 0.6 - big * 0.04;
  const mid = valueNoise(a * 24, b * 24 + seed, 4) * 0.65 + valueNoise(b * 47 + 5, a * 47, 9) * 0.35, small = valueNoise(t * 50 + b * 40, y * 50 - a * 40, 7 + seed);
  o.setHex(SAND).lerp(_c.setHex(DARK), Math.min(0.85, sm(big, 0.45, 0.8) * 0.55 + sm(mid, 0.5, 0.8) * 0.5)).lerp(_c.setHex(LIGHT), sm(1 - mid, 0.55, 0.85) * 0.55);
  // fine dark net and flecks
  o.lerp(_c.setHex(DARK), sm(small, 0.55, 0.8) * 0.5);
  return o;
}

export function flounderDesign(male: boolean, look: number): LifeDesign {
  const eyes = male ? [{ t: 0.835, y: 0.118 }, { t: 0.89, y: -0.052 }] : [{ t: 0.845, y: 0.092 }, { t: 0.892, y: -0.036 }];
  const { rings, dots } = scatter(look + (male ? 1 : 101), eyes);
  const veil: FinPaint = (s, u, y, z, o) => {
    mottle(z + 0.5, y, look, o);
    // bars across the fringe, a dark line inside its edge, white tips
    const bar = sm(Math.sin(s * 88 + 3 * valueNoise(s * 20, 1, look)), 0.35, 0.9);
    o.lerp(_c.setHex(DARK), bar * 0.45 * sm(u, 0.15, 0.4)).lerp(_c.setHex(SMUDGE), sm(u, 0.72, 0.84) * (1 - sm(u, 0.86, 0.92)) * 0.45).lerp(_c.setHex(0xe6ddc8), sm(u, 0.89, 0.95) * 0.85);
    return 1.15 - 0.2 * u;
  };
  /** the banner: `s` 0 its longest ray */
  const banner = (s: number): [number, number, number][] => {
    const len = male ? 0.52 * (1 - 0.62 * s) : 0.19 * (1 - 0.35 * s), y0 = MathUtils.lerp(0.05, 0.005, s), y1 = MathUtils.lerp(0.075, male ? -0.035 : -0.02, s);
    return [0, 0.33, 0.66, 1].map((u) => {
      const t = 0.665 - len * u, y = MathUtils.lerp(y0, y1, u);
      return [rise(t, y) + 0.004 + 0.012 * Math.sqrt(u), y, t - 0.5];
    });
  };
  const n = male ? 10 : 9;
  return {
    id: "flounder",
    key: `flounder-${male ? "m" : "f"}${look}`,
    shape: SHAPE,
    res: [230, 176, 0.86],
    scales: { rows: 128, cols: 132, edge: 0.1, to: 0.76, fins: 0.15 },
    gill: { t: 0.735, y: -0.015, back: 0.05, up: 0.1, slit: 0.45 },
    mouth: { t: 0.947, y: -0.034, lip: 0.004, gape: 0.34 },
    jaw: { out: 0.01, wide: 0.002 },
    eye: { t: 0.85, y: 0.1, r: 0.029, iris: 0xa88746, rim: 0xb0956c, pupil: 0.62, out: 0.7 },
    flat: {
      eyes: [{ ...eyes[0], to: [0.84, 0.46, 0.2] }, { ...eyes[1], to: [0.84, -0.42, 0.32] }],
      under: 0.38,
      // a turret under each eye, a bony ridge between them
      relief: (t, y) => eyes.reduce((h, e) => h + 0.03 * (1 - sm(Math.hypot(t - e.t, y - e.y), 0.026, 0.062)), 0) + 0.006 * Math.exp(-(((t - 0.88) / 0.05) ** 2 + ((y - 0.03) / 0.03) ** 2)),
    },
    wave: { k: 3, front: 0.1, amp: 0 },
    sheen: 0.05,
    web: 0.8,

    marks: {
      colors: [BLUE, 0x3a2c1f],
      at(t, y, u, on, out, x) {
        if (on === "skin") {
          if (x < 0.001) return;
          let d = 1;
          for (const o of rings) {
            const dt = t - o.t, dy = y - o.y, far = Math.hypot(dt, dy);
            if (far > o.r + 0.02) continue;
            const a = Math.atan2(dy, dt) + o.a;
            // whole, broken into petals, or open on one side
            const line = o.c ? MathUtils.lerp(0.0042, -0.006, sm(Math.cos(a), 0.35, 0.75)) : o.n ? MathUtils.lerp(-0.0045, 0.0052, sm(Math.cos(a * o.n), -0.75, 0.1)) : 0.0038;
            d = Math.min(d, Math.abs(far - o.r * (1 + 0.08 * Math.sin(a * 3))) - line);
          }
          for (const o of dots) d = Math.min(d, Math.hypot(t - o.t, y - o.y) - o.r);
          out[0] = d;
        } else if (on !== "tail") {
          // a row of blue dots along the fringe
          const k = (t / 0.047) % 1;
          out[0] = Math.hypot((k - 0.5) * 0.047, (u - 0.42 - 0.12 * Math.sin(Math.floor(t / 0.047) * 2.4)) * 0.1) - 0.0055;
        }
      },
    },

    skin({ t, x, y }, o) {
      if (x < 0) {
        // the blind side
        o.setHex(WHITE).lerp(_c.setHex(0xe2cfc6), sm(t, 0.7, 0.95) * 0.5);
        return 0.12;
      }
      mottle(t, y, look, o);
      // dark smudges along the side line
      for (const [mt, my, r] of [[0.5, 0.01, 0.055], [0.29, 0.004, 0.042], [0.68, -0.02, 0.03]]) {
        const d = Math.hypot(t - mt, y - my) + (valueNoise(t * 40, y * 40, 3) - 0.5) * 0.035;
        o.lerp(_c.setHex(SMUDGE), (1 - sm(d, r * 0.45, r)) * 0.8);
      }
      // each ring sits on a darker patch with a pale halo
      for (const r of rings) {
        const d = Math.hypot(t - r.t, y - r.y);
        if (d > r.r + 0.02) continue;
        o.lerp(_c.setHex(0x5b5548), (1 - sm(d, r.r * 0.6, r.r + 0.009)) * 0.45).lerp(_c.setHex(LIGHT), sm(d, r.r + 0.005, r.r + 0.01) * (1 - sm(d, r.r + 0.011, r.r + 0.02)) * 0.4);
      }
      // the rim fades out into the white below; bluish lips
      o.lerp(_c.setHex(LIGHT), (1 - sm(x, 0.002, 0.009)) * 0.4).lerp(_c.setHex(0x5f86a8), sm(t, 0.965, 0.99) * 0.45);
      return 0.06;
    },

    fins: [
      { on: "tail", from: 1, to: -1, rays: 17, rows: 14, cols: 60, bow: 0.02, ripple: 0, fringe: 0.1, edge: [[0, 0.1, -0.63], [0.14, 0.12, -0.69], [0.32, 0.075, -0.722], [0.5, 0, -0.73], [0.68, -0.075, -0.722], [0.86, -0.12, -0.69], [1, -0.1, -0.63]], paint: veil },
      { on: "top", from: 0.955, to: 0.045, rays: 92, rows: 9, cols: 276, bow: 0.05, ripple: 0, sunk: 0.02, fringe: 0.13, edge: fringe("top", 0.955, 0.045, 0.108), paint: veil },
      { on: "bottom", from: 0.74, to: 0.045, rays: 70, rows: 9, cols: 210, bow: 0.05, ripple: 0, sunk: 0.02, fringe: 0.13, edge: fringe("bottom", 0.74, 0.045, 0.104), paint: veil },
    ],
    plumes: [{
      wing: true,
      lay: [0, -1, 0],
      rays: Array.from({ length: n }, (_, i) => ({ path: banner(i / (n - 1)), r: 0.0034, web: 0.9 })),
      paint(_s, u, part, o) {
        const bar = sm(Math.sin(u * (male ? 52 : 24)), -0.1, 0.35);
        o.setHex(LIGHT).lerp(_c.setHex(SMUDGE), bar * 0.75);
        return part === "ray" ? undefined : 1.1;
      },
      // raised like a flag
      fold: { axis: [0, 1, 0], angle: -1.2 },
    }],
  };
}
