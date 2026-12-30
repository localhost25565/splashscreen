// Freshwater angelfish (Pterophyllum scalare): a thin, tall disc of a fish with a pointed snout and a straight, steep
// forehead. The dorsal and anal fins rise from short, stepped spines to long swept-back tips, the tail trails a streamer
// from each corner, and the pelvic fins are long threads. Comes in the aquarium color morphs: silver (the wild look),
// zebra, gold, blue, koi and marble.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";

const sm = MathUtils.smoothstep;
const _c = new Color(), _d = new Color();
const BAR = 0x12140f;

interface AngelLook {
  body: number;
  back: number;
  belly: number;
  /** the gill cover and chest */
  cheek: number;
  /** fins: the stiff front rays, and the clear part behind them */
  spine: number;
  fin: number;
  /** bars: [middle (t), half-width, strength, how far they lean back toward the belly] */
  bars: [number, number, number, number][];
  /** rows of pale spots in the soft fins */
  spotted?: number;
  /** how much of the skin is silvery */
  gloss: number;
  /** a colored cap over the head */
  cap?: number;
  /** black blotches: how much of the body they cover (0..1) */
  blotch?: number;
  iris: number;
  thread: number;
}

const WILD: AngelLook["bars"] = [[0.862, 0.02, 0.9, 0.02], [0.69, 0.022, 0.75, 0.05], [0.575, 0.016, 0.22, 0.05], [0.45, 0.034, 1, 0.05], [0.27, 0.018, 0.2, 0.02], [0.035, 0.03, 0.85, 0]];
const ZEBRA: AngelLook["bars"] = [[0.87, 0.02, 0.9, 0.02], [0.745, 0.02, 0.85, 0.05], [0.625, 0.022, 0.92, 0.06], [0.5, 0.025, 0.95, 0.05], [0.37, 0.024, 0.95, 0.03], [0.23, 0.022, 0.9, 0.01], [0.05, 0.026, 0.9, 0]];

const LOOKS: Record<string, AngelLook> = {
  silver: { body: 0xc6d8dd, back: 0x787250, belly: 0xe6efee, cheek: 0x58cfd6, spine: 0x6b5f45, fin: 0xaab6b2, bars: WILD, spotted: 0.8, gloss: 0.72, iris: 0xd8481c, thread: 0xaed4e6 },
  zebra: { body: 0xc4d0d4, back: 0x76796c, belly: 0xe2eae8, cheek: 0x74b8dc, spine: 0x4a4a44, fin: 0xb2bec0, bars: ZEBRA, spotted: 0.9, gloss: 0.75, iris: 0xe0b060, thread: 0xb4d4e8 },
  gold: { body: 0xe6b45e, back: 0xd08a22, belly: 0xf4e4c0, cheek: 0xf0c878, spine: 0xe0a040, fin: 0xf0e2c0, bars: [], gloss: 0.6, iris: 0xe8c890, thread: 0xf6ead0 },
  blue: { body: 0x7eacd2, back: 0x4a6e96, belly: 0xb8d4e6, cheek: 0x7cc8ec, spine: 0x40607e, fin: 0x9cc0dc, bars: [[0.45, 0.034, 0.3, 0.05], [0.862, 0.02, 0.3, 0.02]], spotted: 0.35, gloss: 0.82, iris: 0xc8d4d8, thread: 0xc4e2f4 },
  koi: { body: 0xeeeae2, back: 0xe4dccc, belly: 0xf8f4ec, cheek: 0xf4e6d8, spine: 0xe2dccc, fin: 0xe4eae8, bars: [], gloss: 0.6, cap: 0xec6410, blotch: 0.42, iris: 0xe0c8a0, thread: 0xf4f6f4 },
  marble: { body: 0xd2d6d4, back: 0xa8a48e, belly: 0xe8ecea, cheek: 0xb8d0d4, spine: 0x3a3a36, fin: 0xc0c8c6, bars: [], spotted: 0.5, gloss: 0.7, blotch: 0.85, iris: 0xd8b070, thread: 0xdfe8ea },
};

/** soft, winding blotches that run on from the body into the fins */
function blotchAt(y: number, z: number, cover: number) {
  const n = valueNoise(z * 5.2 + 3, y * 4.2 + 7, 1.5) * 0.68 + valueNoise(z * 12, y * 9, 8.5) * 0.32;
  return sm(n, 0.62 - 0.2 * cover, 0.7 - 0.2 * cover);
}
function barAt(look: AngelLook, t: number, y: number) {
  let b = 0;
  for (const [c, w, k, lean] of look.bars) {
    // a little ragged along the edge, as the dark scales are
    const e = Math.abs(t - c - lean * 0.9 * y) + (valueNoise(t * 60, y * 40, 2) - 0.5) * 0.008;
    b = Math.max(b, (1 - sm(e, w * 0.75, w * 1.35)) * k);
  }
  return b;
}

export function angelDesign(variant?: string): LifeDesign {
  const id = variant && LOOKS[variant] ? variant : "silver", look = LOOKS[id];

  /** a tall fin: dusky stiff rays in front, then clear skin crossed by rows of pale spots, with the body's bars running up into it */
  const sail: FinPaint = (s, u, y, z, o) => {
    const t = z + 0.5;
    o.setHex(look.fin).lerp(_c.setHex(look.spine), (1 - sm(s, 0.3, 0.62)) * 0.75);
    let solid = 1;
    if (look.spotted) {
      const row = Math.sin(u * 46 + s * 5), dark = sm(s, 0.42, 0.6) * look.spotted;
      o.lerp(_c.setHex(look.spine).multiplyScalar(0.75), dark * 0.6 * sm(-row, -0.3, 0.4));
      o.lerp(_c.setHex(0xe8f0ec), dark * 0.45 * sm(row, 0.4, 0.9));
    }
    o.lerp(_c.setHex(look.body), (1 - sm(u, 0, 0.16)) * 0.7);
    if (look.bars.length) {
      const b = barAt(look, t + 0.32 * (Math.abs(y) - 0.38) * (y > 0 ? 1 : 0.8), 0) * (1 - sm(u, 0.72, 1)) * sm(t, 0.02, 0.1);
      o.lerp(_c.setHex(BAR), b * 0.92);
      solid = 1 + b * 0.8;
    }
    if (look.blotch) {
      const b = blotchAt(y, z, look.blotch) * (1 - 0.5 * sm(u, 0.6, 1));
      o.lerp(_c.setHex(BAR), b * 0.88);
      solid = 1 + b * 0.7;
    }
    if (look.cap) o.lerp(_c.setHex(look.cap), (1 - sm(s, 0.05, 0.25)) * (y > 0 ? 0.6 : 0));
    return solid;
  };
  const tail: FinPaint = (s, u, _y, _z, o) => {
    o.setHex(look.fin);
    const row = Math.sin(u * 30 + Math.sin(s * 9) * 0.8), rim = Math.abs(s - 0.5) * 2;
    if (look.spotted) o.lerp(_c.setHex(look.spine), look.spotted * 0.55 * sm(-row, -0.2, 0.5) * sm(u, 0.12, 0.3)).lerp(_c.setHex(0xe8f0ec), look.spotted * 0.35 * sm(row, 0.4, 0.9));
    o.lerp(_c.setHex(look.spine), sm(rim, 0.82, 0.98) * 0.55);
    o.lerp(_c.setHex(look.body), (1 - sm(u, 0, 0.15)) * 0.8);
    if (look.blotch) o.lerp(_c.setHex(BAR), blotchAt(_y * 1.4 + 3, _z, look.blotch * 0.7) * 0.8);
  };
  const clear: FinPaint = (_s, u, _y, _z, o) => {
    o.setHex(look.fin).lerp(_c.setHex(0xeef4f2), 0.3 + 0.4 * u);
  };

  return {
    id: "angel",
    key: `angel-${id}`,
    shape: {
      t: [0, 0.06, 0.15, 0.28, 0.43, 0.56, 0.68, 0.78, 0.86, 0.925, 0.97, 1],
      top: [0.088, 0.094, 0.15, 0.27, 0.366, 0.39, 0.342, 0.262, 0.187, 0.115, 0.06, 0.018],
      bot: [-0.088, -0.095, -0.16, -0.29, -0.385, -0.402, -0.356, -0.28, -0.2, -0.13, -0.075, -0.034],
      w: [0.008, 0.024, 0.042, 0.062, 0.077, 0.084, 0.085, 0.08, 0.069, 0.05, 0.031, 0.012],
      ridge: 0.75,
    },
    res: [104, 44, 0.75],
    scales: { rows: 27, cols: 40, edge: 0.3, to: 0.8 },
    gill: { t: 0.8, y: -0.06, back: 0.125, up: 0.17 },
    mouth: { t: 0.962, y: -0.03, lip: -0.008 },
    nostril: { t: 0.94, y: 0.05 },
    eye: { t: 0.855, y: 0.052, r: 0.05, iris: look.iris, rim: 0x2a2a24, pupil: 0.56, out: 0.42 },
    wave: { k: 2.4, front: 0.25, amp: 0.55 },
    shine: id === "silver" || id === "zebra" ? 0.5 : 0.25,
    sheen: 0.25,
    web: 0.6,

    skin({ t, v, y, z }, o) {
      o.setHex(look.body).lerp(_c.setHex(look.belly), sm(-v, 0.25, 0.9) * 0.8);
      // an olive back, freckled with brown down to the midline
      const back = sm(v, 0.3, 0.95);
      o.lerp(_c.setHex(look.back), back * 0.85);
      const freck = sm(valueNoise(z * 34, y * 34, 4), 0.56, 0.74) * sm(v, -0.05, 0.55);
      o.lerp(_c.setHex(look.back).multiplyScalar(0.7), freck * 0.4);
      let gloss = look.gloss * (1 - back * 0.6) * (1 - freck * 0.4);
      // a scatter of blue-green on the cheek, throat and chest
      const cheek = sm(t, 0.58, 0.8) * sm(-v, -0.35, 0.3) * (0.35 + 0.65 * sm(valueNoise(z * 40, y * 40, 9), 0.35, 0.7));
      o.lerp(_c.setHex(look.cheek), cheek * 0.75);
      // the lips and snout are plain skin
      const snout = sm(t, 0.93, 0.985);
      o.lerp(_c.setHex(look.back).lerp(_d.setHex(look.belly), 0.45), snout * 0.6);
      gloss *= 1 - snout * 0.7;
      if (look.cap) {
        const cap = sm(t + (valueNoise(z * 9, y * 9, 5) - 0.5) * 0.16, 0.66, 0.74) * sm(v, -0.45, 0.05);
        o.lerp(_c.setHex(look.cap), cap * 0.95);
        gloss *= 1 - cap * 0.6;
      }
      if (look.blotch) {
        const b = blotchAt(y, z, look.blotch) * (1 - sm(-v, 0.55, 0.95) * 0.7) * (look.cap ? 1 - sm(t, 0.6, 0.72) : 1);
        o.lerp(_c.setHex(BAR), b * 0.95);
        gloss *= 1 - b * 0.85;
      }
      const bar = barAt(look, t, y) * (1 - 0.5 * sm(-v, 0.75, 1));
      o.lerp(_c.setHex(BAR), bar * 0.94);
      gloss *= 1 - bar * 0.9;
      return gloss;
    },

    fins: [
      {
        on: "tail", from: 1, to: -1, rays: 18, bow: 0.03, rows: 10, ripple: 0.03, paint: tail,
        edge: [[0, 0.33, -1.03], [0.05, 0.25, -0.9], [0.14, 0.18, -0.845], [0.32, 0.09, -0.82], [0.5, 0, -0.81], [0.68, -0.09, -0.82], [0.86, -0.18, -0.845], [0.95, -0.25, -0.9], [1, -0.33, -1.03]],
      },
      {
        // short stepped spines, then the long soft rays that make the sail
        on: "top", from: 0.63, to: 0.1, rays: 32, spines: 0.36, rows: 15, bow: 0.12, sunk: 0.03, paint: sail,
        edge: [[0, 0.44, 0.06], [0.1, 0.475, 0], [0.22, 0.54, -0.085], [0.34, 0.66, -0.2], [0.44, 0.86, -0.4], [0.5, 1, -0.62], [0.56, 0.82, -0.56], [0.66, 0.58, -0.5], [0.8, 0.4, -0.51], [1, 0.2, -0.515]],
      },
      {
        on: "bottom", from: 0.55, to: 0.1, rays: 34, spines: 0.2, rows: 15, bow: 0.12, sunk: 0.03, paint: sail,
        edge: [[0, -0.455, -0.03], [0.1, -0.52, -0.09], [0.22, -0.68, -0.18], [0.33, -0.92, -0.35], [0.4, -1.08, -0.55], [0.47, -0.88, -0.51], [0.6, -0.6, -0.465], [0.78, -0.4, -0.49], [1, -0.2, -0.505]],
      },
    ],
    pectoral: { t: 0.665, y: -0.075, len: 0.27, width: 0.19, paint: clear, off: 0.55, drop: 0.25 },
    threads: [
      { path: [[0.02, -0.32, 0.2], [0.035, -0.47, 0.17], [0.05, -0.72, 0.08], [0.055, -0.98, -0.06], [0.04, -1.16, -0.2]], r: 0.0125, color: look.thread, tip: 0xf2f6f6 },
      { path: [[0.02, -0.32, 0.185], [0.04, -0.46, 0.145], [0.062, -0.64, 0.05], [0.066, -0.82, -0.08]], r: 0.009, color: look.thread, tip: 0xf2f6f6 },
      { path: [[0.02, -0.32, 0.17], [0.042, -0.42, 0.125], [0.06, -0.54, 0.05]], r: 0.007, color: look.thread, tip: 0xf2f6f6 },
    ],
  };
}
