// Porcupine pufferfish (long-spine porcupinefish, Diodon holocanthus): a broad, blunt box of a fish with huge golden eyes,
// thick pale lips round a beak of fused teeth, and long ivory spines that lie back along the skin. Tan above with small
// black spots and dark brown blotches (a bar through the eye, one across the nape, one behind each pectoral fin, a saddle
// and one round the dorsal fin), white below. Its clear fins are small, and it has no pelvic fins. Frightened, it swells
// into a ball with every spine standing up (`swell`; when is up to entities/pets/species/porcupinePuffer.ts).
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { hash3, valueNoise } from "#models/critters/kit";
import { sample } from "#models/fish/kit";

const sm = MathUtils.smoothstep;
const _c = new Color();
const TAN = 0xb09a74, OLIVE = 0x8a7653, CREAM = 0xe2d8c2, WHITE = 0xf0ede6, BROWN = 0x3f2c1f, INK = 0x17120f;

const SHAPE: LifeDesign["shape"] = {
  t: [0, 0.05, 0.12, 0.2, 0.3, 0.42, 0.55, 0.66, 0.76, 0.84, 0.9, 0.945, 0.975, 0.992, 1],
  top: [0.044, 0.045, 0.06, 0.1, 0.147, 0.182, 0.198, 0.196, 0.181, 0.151, 0.124, 0.094, 0.064, 0.034, 0.004],
  bot: [-0.04, -0.042, -0.056, -0.096, -0.137, -0.162, -0.169, -0.163, -0.15, -0.129, -0.116, -0.102, -0.084, -0.06, -0.026],
  w: [0.016, 0.024, 0.044, 0.08, 0.121, 0.153, 0.168, 0.17, 0.164, 0.15, 0.131, 0.106, 0.079, 0.05, 0.01],
  ridge: -0.25,
};
/** how far round the body from the ridge of the back a point is */
const round = (t: number, x: number, y: number) => {
  const hi = sample(SHAPE.top, SHAPE.t, t), lo = sample(SHAPE.bot, SHAPE.t, t), w = sample(SHAPE.w, SHAPE.t, t), h = (hi - lo) / 2;
  return Math.atan2(Math.abs(x) / Math.max(0.004, w), (y - (hi + lo) / 2) / Math.max(0.004, h)) * ((h + w) / 2);
};

/** how deep in one of the brown blotches a point is (0 outside, 1 in the middle), t along the body and s round it from the back */
function blotch(t: number, s: number) {
  const e = (valueNoise(t * 21, s * 21, 3) - 0.5) * 0.026 + (valueNoise(t * 60, s * 60, 8) - 0.5) * 0.012;
  const oval = (t0: number, s0: number, rt: number, rs: number) => (1 - Math.hypot((t - t0) / rt, (s - s0) / rs)) * Math.min(rt, rs);
  return e + Math.max(
    // through the eye, from over the brow down to the cheek
    oval(0.8, 0.16, 0.036, 0.19),
    // across the nape
    oval(0.665, 0, 0.044, 0.17),
    // above and behind each pectoral fin
    oval(0.475, 0.185, 0.062, 0.045),
    // the saddle, and round the dorsal fin
    oval(0.4, 0, 0.062, 0.088),
    oval(0.2, 0, 0.066, 0.07),
  );
}

const clear: FinPaint = (_s, u, _y, _z, o) => {
  o.setHex(0xa08a4e).lerp(_c.setHex(0xd8cb92), sm(u, 0.05, 0.6));
  return 1.15 - 0.35 * u;
};

export const porcupinePuffer: LifeDesign = {
  id: "puffer",
  shape: SHAPE,
  res: [250, 190, 0.8],
  // (no scales: rows too fine to see, so the skin only has its grain)
  scales: { rows: 220, cols: 900, edge: 0.02, to: 0.6 },
  gill: { t: 0.645, y: -0.02, back: 0.014, up: 0.032, slit: 0.7 },
  mouth: { t: 0.97, y: -0.02, lip: -0.026 },
  nostril: { t: 0.93, y: 0.05 },
  eye: { t: 0.8, y: 0.076, r: 0.056, iris: 0xc39a4c, rim: 0x8a7448, pupil: 0.52, out: 0.4 },
  wave: { k: 2, front: 0.1, amp: 0.5, start: -0.1 },
  sheen: 0.04,
  web: 0.62,

  marks: {
    colors: [INK, 0xe9e2cf],
    at(t, y, _u, on, out, x) {
      if (on !== "skin") return;
      // small round black spots over the back and flanks, none on the belly
      const s = round(t, x, y), per = 17, a = t * per, b = s * per, i = Math.floor(a), j = Math.floor(b);
      let d = 1;
      for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) {
        const h = (k: number) => hash3(i + m, j + n, k), r = 0.0052 + 0.0046 * h(7);
        const at0 = (i + m + 0.22 + 0.56 * h(1)) / per, as = (j + n + 0.22 + 0.56 * h(2)) / per;
        if (h(4) > 0.9 || as > 0.27 - 0.05 * h(5) || at0 > 0.95) continue;
        d = Math.min(d, Math.hypot(t - at0, s - as) - r);
      }
      out[0] = d;
      // the beak: a pale strip between the lips
      out[1] = Math.max(Math.abs(y + 0.0255) - 0.0095, 0.984 - t);
    },
  },

  skin({ t, v, x, y, z }, o) {
    const s = round(t, x, y);
    o.setHex(OLIVE).lerp(_c.setHex(TAN), sm(s, 0.02, 0.15) * 0.75 + 0.25 * valueNoise(z * 9, y * 9, x * 9 + 2));
    o.lerp(_c.setHex(CREAM), sm(s, 0.14, 0.27) * 0.8).lerp(_c.setHex(WHITE), sm(-v, 0.25, 0.7));
    // the dark blotches, a little paler toward their rims
    const b = blotch(t, s);
    o.lerp(_c.setHex(BROWN), sm(b, -0.004, 0.008) * (0.78 + 0.18 * sm(b, 0.005, 0.03)));
    // thick pale lips
    o.lerp(_c.setHex(0xdccab0), sm(t, 0.95, 0.985) * (1 - sm(Math.abs(y + 0.026), 0.02, 0.045)) * 0.85);
    o.multiplyScalar(0.92 + 0.16 * valueNoise(z * 26, y * 26, x * 26 + 5));
    return 0.08;
  },

  fins: [
    { on: "tail", from: 1, to: -1, rays: 10, rows: 10, cols: 30, bow: 0.02, edge: [[0, 0.07, -0.59], [0.12, 0.09, -0.635], [0.3, 0.062, -0.668], [0.5, 0, -0.677], [0.7, -0.062, -0.668], [0.88, -0.09, -0.635], [1, -0.07, -0.59]], paint: clear },
    { on: "top", from: 0.25, to: 0.13, rays: 13, rows: 10, cols: 34, bow: 0.12, sunk: 0.03, edge: [[0, 0.175, -0.29], [0.2, 0.226, -0.33], [0.5, 0.236, -0.39], [0.8, 0.19, -0.44], [1, 0.105, -0.43]], paint: clear },
    { on: "bottom", from: 0.23, to: 0.12, rays: 13, rows: 10, cols: 34, bow: 0.12, sunk: 0.03, edge: [[0, -0.16, -0.31], [0.2, -0.206, -0.35], [0.5, -0.216, -0.405], [0.8, -0.175, -0.45], [1, -0.095, -0.44]], paint: clear },
  ],
  pectoral: { t: 0.575, y: -0.02, len: 0.165, width: 0.21, fan: 0.5, paint: (_s, u, _y, _z, o) => { clear(0, u, 0, 0, o); return 1.5 - 0.3 * u; }, off: 0.75, drop: 0.1, rays: 21, cols: 44, rows: 12 },
  // short tentacles at the nostrils
  threads: [{ path: [[0.058, 0.056, 0.424], [0.063, 0.068, 0.432], [0.066, 0.079, 0.437], [0.067, 0.088, 0.437]], r: 0.0075, color: 0x9a7c50, tip: 0xc9b083 }],
  spines: {
    gap: 0.064,
    r: 0.0056,
    tip: 0xf6eed8,
    // longest over the forehead and nape, shorter on the flanks, stubs under the chin; none on the face and the tail root
    len: (t, v) => (t > 0.915 || t < 0.17 || (t > 0.725 && v < 0.62 && v > -0.35) || (t > 0.55 && t < 0.62 && Math.abs(v + 0.1) < 0.3) ? 0 : MathUtils.lerp(0.075, 0.135, sm(v, -0.4, 0.8)) * MathUtils.lerp(0.8, 1.1, sm(t, 0.3, 0.8)) * (v < -0.5 ? 0.75 : 1)),
  },
  swell: { from: 0.11, to: 0.92, y: -0.05, r: 0.41 },
};
