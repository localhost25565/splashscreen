// Yellow longnose butterflyfish: a bright yellow disc with a black-and-white mask, a long pointed snout and an eye spot.
import type { SpeciesDef } from "#config/species/types";

export const butterfly: SpeciesDef = {
  id: "butterfly",
  kind: "fish",
  water: "salt",
  minTank: "medium",
  happyTank: "large",
  scientific: "Forcipiger flavissimus",
  name: "Yellow Longnose Butterflyfish",
  price: 2800,
  blurb: "Bright yellow with a long tweezer snout for picking food out of the rock.",
  facts: ["Long tweezer snout.", "Fake eye spot by its tail to fool hunters.", "Picks food out of rock crevices."],
  speed: 0.8,
  turn: 3,
  size: 1.2,
  bioload: 0.9,
  hungerRate: 0.28,
  tempMin: 24,
  tempMax: 28,
  depth: [0.2, 0.75],
  schooling: false,
  curiosity: 0.9,
  finBeat: 4.5,
  lore: "Glides around the rock picking at crevices with its long snout. A dark spot near its tail makes hunters strike the wrong end.",
  needs: "Salt water (24–28 °C) and live rock to pick through.",
  variants: [{ id: "yellow", name: "Yellow" }],
  stock: [1, 2],
  noBreed: "Spawns into open water, where the eggs drift off as plankton: it doesn't breed in a home tank.",
  rare: 0.8,
  habitat({ rock }) {
    return rock > 0 ? { need: 1, note: null } : { need: 0.7, note: "Wants live rock to pick through." };
  },
};
