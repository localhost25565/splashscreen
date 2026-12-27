// Fancy Guppy (Poecilia reticulata): a slim body with a flat head, a small mouth that opens upward and large scales that
// show as a fine net, plus a tail fin shape (guppyTails.ts) and a color pattern (guppyPatterns.ts). Every store guppy is a
// random look. Females are half as long again, deep in the belly and plain.
import { GUPPY_PATTERNS, femaleLength, guppyVariant, parseGuppy } from "#config";
import type { LifeDesign } from "#models/fish/anatomy";
import { guppyFins } from "./guppyTails";
import { femaleGuppyPaint, guppyPaint } from "./guppyPatterns";

const cache = new Map<string, LifeDesign>();

/**
 * The design for a guppy look, e.g. "lyre-cobra-blue" or "delta-solid-red".
 * Cobra, Grass and Mosaic guppies are one of a kind: `seed` (random per fish) picks their markings.
 */
export function guppyDesign(variant?: string, seed = 0): LifeDesign {
  const look = parseGuppy(variant);
  if (!GUPPY_PATTERNS.find((p) => p.id === look.pattern)!.seeded) seed = 0;
  const key = guppyVariant(look) + (seed ? "#" + seed : "");
  const hit = cache.get(key);
  if (hit) return hit;
  const female = look.sex === "f";
  // a young guppy (fry and juveniles, either sex): plain like a female, slim, with big eyes and a short tail
  const young = !!look.young, plain = female || young;
  const paint = plain ? femaleGuppyPaint(look, seed) : guppyPaint(look, seed);
  const detailed = look.pattern === "cobra" || look.pattern === "mosaic" || look.pattern === "grass";
  const d: LifeDesign = {
    id: "guppy",
    key: "guppy:" + key,
    long: female ? femaleLength("guppy") : 1,
    shape: {
      t: [0, 0.07, 0.18, 0.33, 0.48, 0.61, 0.73, 0.83, 0.9, 0.95, 0.982, 1],
      // nearly flat on top from the dorsal fin to the lips
      top: plain ? [0.066, 0.067, 0.076, 0.096, 0.112, 0.118, 0.112, 0.098, 0.082, 0.065, 0.049, 0.032] : [0.06, 0.061, 0.069, 0.086, 0.098, 0.102, 0.098, 0.087, 0.074, 0.06, 0.046, 0.031],
      bot: young
        ? [-0.056, -0.059, -0.077, -0.107, -0.132, -0.142, -0.138, -0.118, -0.089, -0.056, -0.027, 0.003]
        : female
          ? [-0.062, -0.067, -0.096, -0.148, -0.192, -0.208, -0.188, -0.142, -0.096, -0.056, -0.026, 0.004]
          : [-0.052, -0.055, -0.069, -0.096, -0.12, -0.133, -0.128, -0.106, -0.078, -0.048, -0.022, 0.004],
      w: young ? [0.01, 0.024, 0.04, 0.057, 0.069, 0.077, 0.083, 0.083, 0.075, 0.057, 0.04, 0.018] : female ? [0.01, 0.027, 0.046, 0.068, 0.086, 0.094, 0.09, 0.08, 0.068, 0.052, 0.037, 0.018] : [0.01, 0.025, 0.041, 0.056, 0.067, 0.073, 0.074, 0.07, 0.061, 0.048, 0.035, 0.017],
      ridge: 0.05,
    },
    res: detailed ? [96, 44, 0.55] : [72, 34, 0.45],
    scales: { rows: 9, cols: 27, edge: plain ? 0.5 : 0.34, to: 0.88 },
    gleam: 0x66c8dc,
    gill: { t: 0.835, y: -0.014, back: 0.086, up: 0.08 },
    mouth: { t: 0.968, y: 0.008, lip: 0.02 },
    nostril: { t: 0.968, y: 0.046 },
    eye: { t: 0.9, y: 0.022, r: young ? 0.05 : female ? 0.036 : 0.042, iris: 0xc9c49c, rim: 0x1e1f1a, pupil: 0.58, out: 0.32 },
    shine: 0.25,
    sheen: 0.35,
    web: 0.95,
    skin: (at, o) => paint.body(at, o),
    fins: guppyFins(plain ? null : look.tail, paint.fin, detailed && !plain),
    pectoral: { t: 0.725, y: -0.02, len: 0.15, width: 0.1, paint: (_s, u, _y, _z, o) => { o.setHex(paint.pec[0]).lerp(o.clone().setHex(paint.pec[1]), u * 0.4); return 0.35; }, off: 0.75, drop: 0.25 },
    pelvic: { t: 0.6, len: 0.1, width: 0.045, paint: (_s, _u, _y, _z, o) => { o.setHex(paint.pec[0]); return 0.45; }, back: 0.6 },
  };
  if (!seed) cache.set(key, d);
  return d;
}
