import type { SpeciesDef } from "#config/species/types";

export const panther: SpeciesDef = {
  lore: "A bold, spotted crab and a real hunter. It eats snails, shrimp and slow or bottom-dwelling fish.",
  needs: "A tank of its own, or fast mid-water fish. Keep it away from snails, shrimp and bottom dwellers.",
  id: "panther", kind: "shrimp", scientific: "Parathelphusa pantherina", name: "Panther Crab", price: 1400,
  minTank: "small",
  happyTank: "medium",
  blurb: "Semi-aggressive; will eat snails, shrimp, and slow or bottom-dwelling fish.",
  facts: ["Semi-aggressive hunter.", "Eats snails, shrimp and slow or bottom-dwelling fish.", "Big and controllable."],
  speed: 0.5, turn: 3.5, size: 0.42, bioload: 0.6, hungerRate: 0.1, tempMin: 22, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [{ id: "panther", name: "Panther" }],
  stock: [1, 3],
  noBreed: "Its larvae need brackish water to grow up: it doesn't breed in a freshwater tank.",
  rare: 0.7,
  rideable: true,
  crawl: { speed: 0.22, turn: 4, climb: 0.08, hop: 0, tidy: 0.001, graze: 0.06, bask: true, sideways: true },
  predator: { chance: 0.5, snails: true, shrimp: "any", fish: "slow" },
};
