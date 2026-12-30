// Betta (Betta splendens): one shared body, plus a tail type (bettaTails.ts) and a color pattern (bettaPatterns.ts) picked
// in the shop's betta designer. The body is a stout little spindle, broad across the head, with a flat brow, a mouth that
// opens upward for sipping air at the surface, and a fold of dark skin under each gill cover that it spreads when it flares.
import { bettaVariant, femaleLength, parseBetta } from "#config";
import type { LifeDesign } from "#models/fish/anatomy";
import { BETTA_FINS, femaleBettaFins } from "./bettaTails";
import { bettaPaint, femaleBettaPaint } from "./bettaPatterns";

const cache = new Map<string, LifeDesign>();

/**
 * The design for a betta look, e.g. "crowntail-koi" or "halfmoon-solid-red".
 * Koi, Marble and Butterfly bettas are one of a kind: `seed` (random per fish) picks their
 * patches or band shape. Solid bettas look the same for every fish of a color.
 */
export function bettaDesign(variant?: string, seed = 0): LifeDesign {
  const look = parseBetta(variant);
  // patterned fish (Koi, Marble, Butterfly) are one of a kind; Solid looks are shared
  if (look.pattern === "solid") seed = 0;
  const key = bettaVariant(look) + (seed ? "#" + seed : "");
  const hit = cache.get(key);
  if (hit) return hit;
  const female = look.sex === "f", patched = look.pattern === "marble" || look.pattern === "koi";
  const paint = female ? femaleBettaPaint(bettaPaint(look, seed)) : bettaPaint(look, seed);
  const { fins, ventral } = (female ? femaleBettaFins : BETTA_FINS[look.tail])(paint.fin, patched || look.pattern === "butterfly");
  const d: LifeDesign = {
    id: "betta",
    key: "betta:" + key,
    long: female ? femaleLength("betta") : 1,
    shape: {
      t: [0, 0.07, 0.18, 0.33, 0.48, 0.62, 0.74, 0.83, 0.9, 0.95, 0.982, 1],
      top: [0.078, 0.079, 0.092, 0.112, 0.128, 0.133, 0.128, 0.114, 0.093, 0.069, 0.047, 0.024],
      // a female is rounder in the belly
      bot: female ? [-0.078, -0.082, -0.106, -0.145, -0.176, -0.183, -0.165, -0.133, -0.099, -0.066, -0.037, -0.006] : [-0.078, -0.081, -0.1, -0.13, -0.15, -0.152, -0.142, -0.122, -0.094, -0.064, -0.036, -0.006],
      w: [0.011, 0.028, 0.048, 0.066, 0.077, 0.082, 0.083, 0.079, 0.069, 0.054, 0.038, 0.018],
      ridge: 0.2,
    },
    // marble and koi patches need a finer mesh to stay crisp
    res: patched ? [112, 52, 0.55] : [76, 36, 0.45],
    scales: { rows: 12, cols: 30, edge: 0.36, to: 0.86 },
    gleam: paint.gleam,
    gill: { t: 0.845, y: -0.018, back: 0.098, up: 0.098 },
    mouth: { t: 0.962, y: -0.006, lip: 0.014 },
    nostril: { t: 0.968, y: 0.038 },
    eye: { t: 0.908, y: 0.026, r: 0.032, iris: 0x8a7a52, rim: 0x14120e, pupil: 0.6, out: 0.4 },
    beard: 0x3a0f14,
    sheen: 0.25,
    web: 0.97,
    skin: (at, o) => paint.body(at, o),
    fins,
    pectoral: { t: 0.745, y: -0.03, len: female ? 0.19 : 0.2, width: 0.13, paint: (s, u, y, z, o) => { paint.fin(s, u * 0.5, y, z, o); return 0.45; }, off: 0.75, drop: 0.2 },
    // the ventral fins: two slim blades hanging under the throat
    pelvic: { t: 0.745, len: ventral, width: 0.055 + ventral * 0.09, paint: (s, u, y, z, o) => paint.fin(s, u, y, z, o), back: 0.95, splay: 0.16 },
  };
  // only shared looks are cached; one-of-a-kind (seeded) designs are cheap to recreate
  if (!seed) cache.set(key, d);
  return d;
}
