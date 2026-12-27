// Glow Tetra: a fluorescent black skirt tetra (Gymnocorymbus ternetzi). Short and very deep-bodied, with a small upturned
// mouth, a big eye, a tall dorsal fin, a little fatty fin behind it and the long "skirt" of an anal fin. The flesh itself
// is colored, brightest where the body is thin and light passes through, over a pale silvery belly.
import { Color, MathUtils } from "three";
import { GLOW_COLORS } from "#config";
import type { FinPaint, LifeDesign } from "#models/fish/anatomy";

const sm = MathUtils.smoothstep;
const cache = new Map<string, LifeDesign>();
const _c = new Color();
const _hsl = { h: 0, s: 0, l: 0 };

/** The design for one glow tetra color (a variant id like "blue"). Unknown ids fall back to the first color. */
export function glowTetraDesign(variant?: string): LifeDesign {
  const look = GLOW_COLORS.find((c) => c.id === variant) ?? GLOW_COLORS[0];
  const hit = cache.get(look.id);
  if (hit) return hit;
  const base = look.color;
  new Color(base).getHSL(_hsl);
  const bright = new Color().setHSL(_hsl.h, 1, 0.7).getHex(), deep = new Color().setHSL(_hsl.h, 0.95, 0.3).getHex();
  const pale = new Color().setHSL(_hsl.h, 0.75, 0.86).getHex(), clear = new Color().setHSL(_hsl.h, 0.9, 0.8).getHex();
  const fin: FinPaint = (s, u, _y, _z, o) => {
    o.setHex(base).lerp(_c.setHex(clear), sm(u, 0.15, 1) * 0.7).lerp(_c.setHex(deep), (1 - sm(s, 0, 0.2)) * 0.25);
  };
  const d: LifeDesign = {
    id: "glow",
    key: "glow:" + look.id,
    glow: 1,
    shape: {
      t: [0, 0.07, 0.18, 0.33, 0.48, 0.6, 0.71, 0.81, 0.89, 0.95, 0.985, 1],
      top: [0.058, 0.06, 0.094, 0.162, 0.224, 0.24, 0.215, 0.168, 0.124, 0.082, 0.05, 0.022],
      bot: [-0.052, -0.056, -0.118, -0.206, -0.258, -0.268, -0.252, -0.212, -0.156, -0.1, -0.058, -0.02],
      w: [0.007, 0.02, 0.036, 0.053, 0.068, 0.077, 0.08, 0.076, 0.063, 0.045, 0.028, 0.012],
      ridge: 0.55,
    },
    res: [72, 40, 0.4],
    scales: { rows: 15, cols: 32, edge: 0.2, to: 0.84 },
    gill: { t: 0.82, y: -0.03, back: 0.098, up: 0.135 },
    mouth: { t: 0.968, y: -0.012, lip: 0.012 },
    nostril: { t: 0.952, y: 0.058 },
    eye: { t: 0.884, y: 0.034, r: 0.056, iris: 0xd8dcc8, rim: 0x24281f, pupil: 0.6, out: 0.34 },
    shine: 0.25,
    sheen: 0.12,
    web: 0.72,
    skin({ t, v, z }, o) {
      o.setHex(base);
      // the thin rear and the edges of the body let the light through; the belly is pale over the gut
      o.lerp(_c.setHex(bright), 0.5 * (1 - sm(t, 0.15, 0.6)) + 0.18 * sm(Math.abs(v), 0.4, 0.9));
      const gut = sm(t, 0.52, 0.64) * (1 - sm(t, 0.84, 0.92)) * sm(-v, -0.05, 0.5);
      o.lerp(_c.setHex(pale), gut * 0.62);
      o.lerp(_c.setHex(deep), sm(v, 0.35, 0.95) * 0.5);
      // the head: the brain and the gills show darker through it
      o.lerp(_c.setHex(deep), sm(t, 0.86, 0.94) * sm(v, 0.2, 0.7) * 0.4);
      o.lerp(_c.setHex(pale), sm(t, 0.78, 0.86) * (1 - sm(t, 0.93, 0.98)) * sm(-v, -0.3, 0.2) * 0.35);
      // the backbone, faintly, as in every clear-fleshed tetra
      o.lerp(_c.setHex(deep), (1 - sm(Math.abs(v - 0.08), 0.02, 0.09)) * (1 - sm(t, 0.5, 0.62)) * 0.3 * (0.75 + 0.25 * Math.sin(z * 180)));
      return 0.2 + 0.5 * gut;
    },
    fins: [
      { on: "tail", from: 1, to: -1, rays: 20, bow: 0.02, edge: [[0, 0.27, -0.79], [0.1, 0.235, -0.79], [0.28, 0.125, -0.715], [0.5, 0, -0.635], [0.72, -0.125, -0.715], [0.9, -0.235, -0.79], [1, -0.27, -0.79]], paint: fin },
      { on: "top", from: 0.59, to: 0.44, rays: 12, spines: 0.1, bow: 0.14, edge: [[0, 0.47, -0.04], [0.14, 0.485, -0.08], [0.4, 0.43, -0.13], [0.75, 0.32, -0.16], [1, 0.255, -0.15]], paint: fin },
      { on: "bottom", from: 0.46, to: 0.09, rays: 34, spines: 0.06, bow: 0.12, rows: 10, edge: [[0, -0.44, -0.09], [0.09, -0.475, -0.13], [0.25, -0.41, -0.21], [0.5, -0.31, -0.32], [0.78, -0.21, -0.43], [1, -0.13, -0.49]], paint: fin },
    ],
    adipose: { t: 0.2, h: 0.034, len: 0.055, color: base },
    pectoral: { t: 0.715, y: -0.115, len: 0.17, width: 0.1, paint: fin, off: 0.7, drop: 0.35 },
    pelvic: { t: 0.57, len: 0.135, width: 0.06, paint: fin, back: 0.7 },
  };
  cache.set(look.id, d);
  return d;
}
