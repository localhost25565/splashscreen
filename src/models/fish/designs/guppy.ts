// Fancy Guppy (Poecilia reticulata): one shared slim body, plus a caudal fin shape
// (guppyTails.ts) and a color pattern (guppyPatterns.ts). Every store guppy is a random look.
import { GUPPY_PATTERNS, guppyVariant, parseGuppy } from "#config";
import { GUPPY_FINS, femaleFins } from "./guppyTails";
import { femaleGuppyPaint, guppyPaint } from "./guppyPatterns";
import type { FishDesign } from "#models/fish/kit";

const cache = new Map<string, FishDesign>();

/**
 * The design for a guppy look, e.g. "lyre-cobra-blue" or "delta-solid-red".
 * Cobra, Grass and Mosaic guppies are one of a kind: `seed` (random per fish) picks their markings.
 */
export function guppyDesign(variant?: string, seed = 0): FishDesign {
  const look = parseGuppy(variant);
  if (!GUPPY_PATTERNS.find((p) => p.id === look.pattern)!.seeded) seed = 0;
  const key = guppyVariant(look) + (seed ? "#" + seed : "");
  const hit = cache.get(key);
  if (hit) return hit;
  const female = look.sex === "f";
  // a young guppy (fry and juveniles, either sex): plain like a female, slim, with big eyes and a short tail
  const young = !!look.young;
  const paint = female ? femaleGuppyPaint(look, seed) : guppyPaint(look, seed);
  const fins = female ? femaleFins : GUPPY_FINS[look.tail];
  const detailed = look.pattern === "cobra" || look.pattern === "mosaic" || look.pattern === "grass";
  const d: FishDesign = {
    id: "guppy",
    key: "guppy:" + key,
    palette: { body: [0xc8d6dc, 0x9fc6e0], fin: [paint.main, paint.main] },
    // females are longer and much deeper-bellied than the slim males
    profile: young
      ? {
          len: 0.98,
          t: [0, 0.16, 0.42, 0.64, 0.84, 0.95, 1],
          h: [0.05, 0.068, 0.12, 0.148, 0.135, 0.09, 0.03],
          w: [0.025, 0.04, 0.072, 0.088, 0.085, 0.055, 0.022],
          y: [0.01, 0, -0.012, -0.016, -0.004, 0.01, 0.02],
        }
      : female
      ? {
          len: 1.08,
          t: [0, 0.16, 0.42, 0.62, 0.84, 0.95, 1],
          h: [0.055, 0.08, 0.15, 0.175, 0.13, 0.08, 0.028],
          w: [0.028, 0.046, 0.09, 0.1, 0.082, 0.048, 0.021],
          y: [0.01, 0, -0.022, -0.026, -0.008, 0.01, 0.02],
        }
      : {
          len: 0.95,
          t: [0, 0.16, 0.42, 0.66, 0.85, 0.95, 1],
          h: [0.05, 0.07, 0.12, 0.15, 0.12, 0.075, 0.025],
          w: [0.025, 0.04, 0.07, 0.085, 0.075, 0.045, 0.02],
          y: [0.01, 0, -0.01, -0.02, -0.005, 0.01, 0.02],
        },
    // patterned bodies need a finer mesh to stay crisp
    bodyRes: detailed ? [64, 28] : [30, 20],
    eye: { r: young ? 0.056 : female ? 0.045 : 0.04 },
    pectoral: { scale: 0.7, c0: paint.pec[0], c1: paint.pec[1] },
    bodyColor: (spot, o) => paint.body(spot, o),
    fins: (k) => fins(k, paint.fin, detailed ? 150 : 80),
  };
  if (!seed) cache.set(key, d);
  return d;
}

/** default look (registry entry) */
export const guppy = guppyDesign();
