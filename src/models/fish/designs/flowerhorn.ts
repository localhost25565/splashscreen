// Flowerhorn: a man-made cichlid, deep and solid, with a big soft hump on its forehead (the "kok"), a row of flower-like
// black blotches along the flank, each scale around them flecked with blue-green pearl, thick lips, and broad fins whose
// dorsal and anal run back into soft points past a round tail. Looks: Red Dragon, Golden, Pearl.
import { Color, MathUtils } from "three";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";
import { valueNoise } from "#models/critters/kit";

const sm = MathUtils.smoothstep;
const _c = new Color();
const BLACK = 0x12100f;
const PEARL = 0x5fd8d2;

interface FlowerLook {
  id: string;
  body: number;
  back: number;
  belly: number;
  hump: number;
  /** the chest, throat and cheeks */
  chest: number;
  blotch: number;
  fin0: number;
  fin1: number;
  /** how much blue-green pearl covers it */
  spangle: number;
  pearl: number;
  eye: number;
}
const LOOKS: Record<string, FlowerLook> = {
  red: { id: "red", body: 0xb8684a, back: 0x8a4a36, belly: 0xe07a58, hump: 0xd84a30, chest: 0xd8321c, blotch: BLACK, fin0: 0xa8402c, fin1: 0xd88060, spangle: 0.85, pearl: PEARL, eye: 0xd83a20 },
  golden: { id: "golden", body: 0xe0a83a, back: 0xc08428, belly: 0xf4d88c, hump: 0xec9a34, chest: 0xf0a838, blotch: 0x3a2410, fin0: 0xd89a2c, fin1: 0xf0d084, spangle: 0.55, pearl: 0xfff0b8, eye: 0xd8702a },
  pearl: { id: "pearl", body: 0xc8c4c2, back: 0x9c9896, belly: 0xece8e4, hump: 0xe08a86, chest: 0xe0a49c, blotch: 0x231e20, fin0: 0xa8a8ac, fin1: 0xd8d8dc, spangle: 1, pearl: 0xa8e4f0, eye: 0xc84a3a },
};

/** the flower row: [t, height, radius] */
const FLOWERS: [number, number, number][] = [[0.66, 0.02, 0.036], [0.55, 0.012, 0.05], [0.42, 0.004, 0.058], [0.3, 0.0, 0.048], [0.19, 0.002, 0.036], [0.075, 0.006, 0.036]];

export function flowerhornDesign(variant?: string): LifeDesign {
  const L = LOOKS[variant ?? "red"] ?? LOOKS.red;
  /** rows of pale flecks between the rays, over the fin's own color */
  const fin: FinPaint = (s, u, y, z, o) => {
    o.setHex(L.fin0).lerp(_c.setHex(L.fin1), sm(u, 0.1, 1));
    const row = Math.sin(u * 30 + s * 9) * Math.sin(s * 75);
    o.lerp(_c.setHex(L.pearl), sm(row, 0.25, 0.7) * 0.55 * L.spangle * (1 - sm(u, 0.8, 1)) * sm(u, 0.05, 0.2));
    o.lerp(_c.setHex(BLACK), sm(valueNoise(z * 11, y * 11, 2), 0.66, 0.85) * 0.35 * (1 - u));
    return 1.4;
  };
  return {
    id: "flowerhorn",
    key: `flowerhorn-${L.id}`,
    shape: {
      t: [0, 0.06, 0.15, 0.28, 0.42, 0.55, 0.65, 0.74, 0.82, 0.885, 0.935, 0.975, 1],
      // the brow drops almost straight down in front of the hump
      top: [0.084, 0.086, 0.114, 0.176, 0.23, 0.262, 0.288, 0.326, 0.344, 0.306, 0.2, 0.09, 0.022],
      bot: [-0.08, -0.084, -0.12, -0.19, -0.238, -0.256, -0.254, -0.24, -0.21, -0.172, -0.132, -0.092, -0.052],
      w: [0.014, 0.036, 0.062, 0.088, 0.104, 0.112, 0.116, 0.115, 0.106, 0.092, 0.076, 0.056, 0.026],
      ridge: [0.4, 0.4, 0.4, 0.4, 0.35, 0.2, 0, -0.35, -0.6, -0.65, -0.4, 0, 0],
    },
    res: [120, 56, 0.6],
    scales: { rows: 18, cols: 31, edge: 0.34, to: 0.77 },
    gleam: L.pearl,
    gill: { t: 0.795, y: -0.055, back: 0.12, up: 0.15 },
    mouth: { t: 0.945, y: -0.056, lip: -0.018 },
    jaw: { out: 0.012, wide: 0.004 },
    nostril: { t: 0.952, y: 0.05 },
    eye: { t: 0.852, y: 0.034, r: 0.033, iris: L.eye, rim: 0x1c1510, pupil: 0.52, out: 0.3 },
    wave: { k: 3.0, front: 0.22, amp: 0.8 },
    shine: 0.35,
    sheen: 0.12,
    web: 0.95,

    skin(at, o) {
      const { t, v, y, z } = at;
      o.setHex(L.body).lerp(_c.setHex(L.back), sm(v, 0.25, 0.95) * 0.85).lerp(_c.setHex(L.belly), sm(-v, 0.25, 0.9) * 0.85);
      // the front half burns brightest: chest, throat and cheeks
      const chest = sm(t, 0.52, 0.74) * sm(-v, -0.35, 0.25);
      o.lerp(_c.setHex(L.chest), chest * 0.8);
      const hump = sm(t, 0.62, 0.78) * sm(v, 0.3, 0.72);
      o.lerp(_c.setHex(L.hump), hump * 0.72);
      // the flowers: ragged black blotches, edged with pearl
      let dark = 0, near = 0;
      const wob = (valueNoise(z * 34, y * 34, 3) - 0.5) * 0.022;
      for (const [ct, cy, r] of FLOWERS) {
        const d = Math.hypot((t - ct) * 0.92, y - cy) + wob;
        dark = Math.max(dark, 1 - sm(d, r * 0.62, r * 0.98));
        near = Math.max(near, 1 - sm(d, r * 1.1, r * 2.4));
      }
      // a scatter of smaller marks above the row
      dark = Math.max(dark, sm(valueNoise(z * 17 + 7, y * 20, 8), 0.7, 0.8) * sm(y, 0.04, 0.09) * (1 - sm(t, 0.62, 0.74)) * 0.8);
      o.lerp(_c.setHex(L.blotch), dark * 0.93);
      // thick pale lips
      o.lerp(_c.setHex(L.belly), sm(t, 0.965, 0.99) * 0.4);
      at.gleam = L.spangle * Math.max(near * 0.95, 0.55 * sm(valueNoise(z * 13, y * 13, 6), 0.35, 0.6)) * (1 - hump * 0.85) * (1 - sm(-v, 0.45, 0.9)) * (1 - 0.35 * dark) * (1 - sm(t, 0.86, 0.96));
      return 0.32 * (1 - dark * 0.7) * (1 - hump * 0.7);
    },

    fins: [
      { on: "tail", from: 1, to: -1, rays: 24, rows: 18, cols: 60, bow: 0.02, ripple: 0.03, edge: [[0, 0.2, -0.69], [0.12, 0.23, -0.78], [0.3, 0.155, -0.865], [0.5, 0, -0.9], [0.7, -0.155, -0.865], [0.88, -0.23, -0.78], [1, -0.2, -0.69]], paint: fin },
      {
        on: "top", from: 0.655, to: 0.1, rays: 30, spines: 0.58, rows: 16, cols: 96, bow: 0.1, sunk: 0.035, paint: fin,
        edge: [[0, 0.36, 0.1], [0.12, 0.415, 0.02], [0.35, 0.42, -0.13], [0.56, 0.4, -0.29], [0.7, 0.4, -0.45], [0.8, 0.37, -0.63], [0.88, 0.29, -0.66], [1, 0.16, -0.53]],
      },
      {
        on: "bottom", from: 0.4, to: 0.1, rays: 18, spines: 0.32, rows: 14, cols: 60, bow: 0.12, sunk: 0.035, paint: fin,
        edge: [[0, -0.31, -0.13], [0.2, -0.37, -0.22], [0.42, -0.41, -0.36], [0.62, -0.4, -0.55], [0.78, -0.3, -0.61], [1, -0.15, -0.52]],
      },
    ],
    pectoral: { t: 0.7, y: -0.09, len: 0.22, width: 0.16, paint: (_s, u, _y, _z, o) => { o.setHex(L.fin0).lerp(_c.setHex(L.fin1), 0.4 + 0.6 * u); return 0.6; }, off: 0.7, drop: 0.3 },
    pelvic: { t: 0.615, len: 0.24, width: 0.085, paint: fin, back: 0.6, splay: 0.35 },
  };
}
