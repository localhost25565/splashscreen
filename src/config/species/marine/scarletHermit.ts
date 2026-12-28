// Scarlet reef hermit crab: a small red hermit with yellow eyestalks that lives in an empty snail shell. One of the
// gentlest cleanup crew: it trundles over the sand, rock and glass picking at algae and leftovers.
import type { SpeciesDef } from "#config/species/types";

export const scarletHermit: SpeciesDef = {
  lore: "Trundles about in a borrowed snail shell, picking at algae and leftovers with its bright red claws, and climbs the rock and glass to graze.",
  needs: "Salt water (23–28 °C) and a little algae to graze. Peaceful with fish and other crabs.",
  id: "scarletHermit", kind: "shrimp", water: "salt", scientific: "Paguristes cadenati", name: "Scarlet Reef Hermit Crab", price: 600,
  minTank: "small",
  blurb: "A bright red hermit crab with yellow eyestalks that carries a snail shell and grazes algae.",
  facts: ["Lives in an empty snail shell.", "Grazes algae and leftovers.", "Bright red legs, yellow eyestalks."],
  speed: 0.4, turn: 3.5, size: 0.32, bioload: 0.2, hungerRate: 0.09, tempMin: 23, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [{ id: "scarlet", name: "Scarlet" }],
  stock: [2, 4],
  noBreed: "Its larvae drift as plankton: it doesn't breed in a home tank.",
  crawl: { speed: 0.11, turn: 3.5, climb: 0.25, hop: 0, tidy: 0.0025, graze: 0.08 },
};
