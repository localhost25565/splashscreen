// Pacific cleaner shrimp: red-backed with a white stripe and long white feelers. Fish line up to be cleaned.
import type { SpeciesDef } from "#config/species/types";

export const lysmata: SpeciesDef = {
  lore: "Sets up a cleaning station: it waves its long white feelers and fish come by to have parasites picked off.",
  needs: "Salt water (24–28 °C) that stays steady: it is touchy about salinity swings.",
  id: "lysmata", kind: "shrimp", water: "salt", scientific: "Lysmata amboinensis", name: "Skunk Cleaner Shrimp", price: 1500,
  minTank: "small",
  blurb: "Picks parasites off fish that visit its station. Fish here stay healthier.",
  facts: ["Red back split by a white stripe.", "Cleans fish that come close.", "Long white feelers."],
  speed: 0.7, turn: 4, size: 0.6, bioload: 0.35, hungerRate: 0.12, tempMin: 24, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [{ id: "skunk", name: "Skunk" }],
  stock: [1, 3],
  noBreed: "Its larvae drift as plankton for months, and none survive in a home tank.",
  cleaner: true,
  rideable: true,
  crawl: { speed: 0.22, turn: 5, climb: 0.15, hop: 0.12, tidy: 0.0025, graze: 0.07 },
};
