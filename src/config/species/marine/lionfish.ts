// Red lionfish: a slow, striped hunter with fans of feathery pectoral fins and long venomous dorsal spines.
import type { SpeciesDef } from "#config/species/types";

export const lionfish: SpeciesDef = {
  id: "lionfish",
  kind: "fish",
  water: "salt",
  minTank: "medium",
  happyTank: "large",
  scientific: "Pterois volitans",
  name: "Red Lionfish",
  price: 3800,
  blurb: "Red-and-white stripes, fans of feathery fins and venomous spines. Swallows small fish whole.",
  facts: ["Fans of feathery pectoral fins.", "Venomous dorsal spines.", "Corners and swallows small fish and shrimp."],
  speed: 0.45,
  turn: 2,
  size: 1.8,
  bioload: 1.8,
  hungerRate: 0.25,
  tempMin: 23,
  tempMax: 28,
  depth: [0.15, 0.7],
  schooling: false,
  curiosity: 0.7,
  finBeat: 2.8,
  messy: 1.3,
  diet: "pellet",
  lore: "Drifts slowly with its fins spread wide, then herds a small fish into a corner with them and swallows it in one gulp.",
  needs: "Salt water (23–28 °C), a big tank, rock to hang under, treat pellets, and no fish or shrimp small enough to eat.",
  variants: [{ id: "red", name: "Red" }],
  stock: [1, 1],
  noBreed: "Releases its eggs into open water to drift as plankton: it doesn't breed in a home tank.",
  rare: 0.5,
  predator: { chance: 0.3, fish: "small", shrimp: "any" },
  habitat({ rock }) {
    return rock > 0 ? { need: 1, note: null } : { need: 0.75, note: "Wants rock to hang under." };
  },
};
