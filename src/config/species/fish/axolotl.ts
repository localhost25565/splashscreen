// Axolotl: a rare, cool-water salamander that never leaves its larval look. Fully aquatic, and only eats pellets.
import type { SpeciesDef } from "#config/species/types";

export const AXOLOTL_COLORS = [
  { id: "wild", name: "Wild Type", weight: 3 },
  { id: "leucistic", name: "Leucistic", weight: 3 },
  { id: "golden", name: "Golden Albino", weight: 2 },
  { id: "melanoid", name: "Melanoid", weight: 2 },
  { id: "copper", name: "Copper", weight: 1 },
] as const;

export const axolotl: SpeciesDef = {
  id: "axolotl",
  minTank: "medium",
  kind: "fish",
  curiosity: 0.9,
  scientific: "Ambystoma mexicanum",
  name: "Axolotl",
  price: 3500,
  blurb: "A smiling walking fish with feathery gills. Rare in the store, loves cool water, and only eats pellets.",
  speed: 0.45,
  turn: 2,
  size: 1.6,
  bioload: 1.4,
  hungerRate: 0.2,
  tempMin: 14,
  tempMax: 21,
  depth: [0.0, 0.3],
  schooling: false,
  predator: { chance: 0.12, shrimp: "small", fish: "fry" }, // gulps down small shrimp and fry
  lore: "A gentle, slow salamander that keeps its feathery gills for life. It strolls the bottom, glides, and gulps air now and then. Eats small shrimp and fry.",
  needs: "Cool water (14-21°C: a chiller helps), pellets only, and no fin-nipping tank mates.",
  variants: AXOLOTL_COLORS.map((c) => ({ id: c.id, name: c.name, weight: c.weight, extra: c.id === "copper" ? 1500 : c.id === "golden" || c.id === "melanoid" ? 500 : 0 })),
  stock: [1, 1],
  breeds: { when: "clean", max: 4, need: 2, style: "eggs", eggs: { site: "plants", look: "scatter", color: 0xcdbf98, count: [10, 16], hatch: 200 }, brood: [1, 3], grows: 600, chance: 0.15, born: 0.25 },
  section: "rare",
  /** only pellets: flakes don't interest it */
  diet: "pellet",
  /** only about 1 delivery in 4 brings one */
  rare: 0.25,
  messy: 1.3,
  habitat({ plants }) {
    let need = 1, note: string | null = null;
    if (plants < 1) { need -= 0.15; note ??= "Likes plants to hide in"; }
    return { need, note };
  },
};
