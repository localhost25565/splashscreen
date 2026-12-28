// Red reef lobster: a small, clawed lobster of Indo-Pacific reefs. Shy by day, it hides under live rock and comes out
// at dusk to hunt snails, shrimp and slow fish with its big pincers.
import type { SpeciesDef } from "#config/species/types";

export const enoplometopus: SpeciesDef = {
  lore: "A small clawed lobster of Indo-Pacific reefs, red with cream speckles and a pair of big pincers. It sulks under live rock by day, then prowls the sand at dusk, snapping up snails, shrimp and slow fish.",
  needs: "Salt water (22–27 °C) and live rock to hide under. Keep snails, shrimp and slow fish away, and give it a tank of its own: it fights other lobsters.",
  id: "enoplometopus", kind: "shrimp", water: "salt", scientific: "Enoplometopus occidentalis", name: "Red Reef Lobster", price: 2800,
  minTank: "medium",
  blurb: "A red, cream-speckled clawed lobster. Hides under live rock, then hunts snails, shrimp and slow fish.",
  facts: ["Big pincers on both arms.", "Hunts snails, shrimp and slow fish.", "Fights other lobsters."],
  speed: 0.7, turn: 3.5, size: 0.8, bioload: 0.55, hungerRate: 0.1, tempMin: 22, tempMax: 27, depth: [0, 0], schooling: false,
  variants: [
    { id: "red", name: "Red", weight: 5 },
    { id: "orange", name: "Orange", weight: 3 },
    { id: "blue", name: "Blue", extra: 400, weight: 1 },
  ],
  stock: [1, 1],
  noBreed: "Its larvae drift as plankton: it doesn't breed in a home tank.",
  rare: 0.5,
  rideable: true,
  crawl: { speed: 0.16, turn: 3.5, climb: 0, hop: 0.08, tidy: 0.0008, graze: 0.05 },
  predator: { chance: 0.4, snails: true, shrimp: "any", fish: "slow", verb: "snapped up" },
  habitat({ rock, count }) {
    let need = 1, note: string | null = null;
    if (rock < 1) { need = 0.7; note = "Wants live rock to hide under."; }
    if (count.enoplometopus > 1) { need = Math.min(need, 0.45); note = "Fights the other lobster."; }
    return { need, note };
  },
};
