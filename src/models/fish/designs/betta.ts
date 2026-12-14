// Betta (Betta splendens): one shared body, plus a tail type (bettaTails.ts)
// and a color pattern (bettaPatterns.ts) picked in the shop's betta designer.
import { bettaVariant, parseBetta } from "#config";
import { BETTA_FINS, femaleBettaFins } from "./bettaTails";
import { bettaPaint, femaleBettaPaint } from "./bettaPatterns";
import type { FishDesign } from "#models/fish/kit";

const cache = new Map<string, FishDesign>();

/**
 * The design for a betta look, e.g. "crowntail-koi" or "halfmoon-solid-red".
 * Koi, Marble and Butterfly bettas are one of a kind: `seed` (random per fish) picks their
 * patches or band shape. Solid bettas look the same for every fish of a color.
 */
export function bettaDesign(variant?: string, seed = 0): FishDesign {
  const look = parseBetta(variant);
  // patterned fish (Koi, Marble, Butterfly) are one of a kind; Solid looks are shared
  if (look.pattern === "solid") seed = 0;
  const key = bettaVariant(look) + (seed ? "#" + seed : "");
  const hit = cache.get(key);
  if (hit) return hit;
  const female = look.sex === "f";
  const paint = female ? femaleBettaPaint(bettaPaint(look, seed)) : bettaPaint(look, seed);
  const fins = female ? femaleBettaFins : BETTA_FINS[look.tail];
  const d: FishDesign = {
    id: "betta",
    key: "betta:" + key,
    palette: { body: [paint.main, paint.main], fin: [paint.main, paint.main] },
    profile: {
      len: female ? 0.94 : 1,
      t: [0, 0.14, 0.38, 0.62, 0.84, 0.95, 1],
      // a female is a touch shorter and rounder in the belly
      h: female ? [0.06, 0.088, 0.16, 0.18, 0.14, 0.082, 0.025] : [0.06, 0.085, 0.15, 0.165, 0.13, 0.08, 0.025],
      w: female ? [0.03, 0.047, 0.092, 0.104, 0.085, 0.05, 0.02] : [0.03, 0.045, 0.085, 0.095, 0.08, 0.05, 0.02],
      y: [0, 0, -0.01, -0.012, 0, 0.01, 0.02],
    },
    // marble & koi patches need a finer body mesh to stay crisp
    // (a female's small egg spot needs a few more rings to stay round)
    bodyRes: look.pattern === "marble" || look.pattern === "koi" ? [110, 52, 0.4] : female ? [60, 30, 0.4] : [30, 20],
    eye: { r: 0.04 },
    pectoral: { scale: female || look.tail === "plakat" ? 1.15 : 1.05, shade: paint.fin },
    bodyColor: (spot, o) => paint.body(spot, o),
    fins: (k) => fins(k, paint.fin),
  };
  // only shared looks are cached; one-of-a-kind (seeded) designs are cheap to recreate
  if (!seed) cache.set(key, d);
  return d;
}

/** default look (registry entry) */
export const betta = bettaDesign();
