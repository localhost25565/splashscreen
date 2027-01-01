import type { SpeciesDef } from "#config/species/types";

export const amano: SpeciesDef = {
  lore: "Scrubs algae off the glass and plants.",
  needs: "Algae to eat and cover to hide in.",
  id: "amano", kind: "shrimp", scientific: "Caridina multidentata", name: "Amano Shrimp", price: 400,
  happyTank: "small",
  blurb: "The workhorse algae eater. Clear body with speckles.",
  facts: ["Slightly bigger than cherry shrimp.", "Scrubs algae off the glass.", "Doesn't breed in fresh water."],
  speed: 0.7, turn: 4, size: 0.43, bioload: 0.4, hungerRate: 0.12, tempMin: 22, tempMax: 27, depth: [0, 0], schooling: false,
  variants: [{ id: "amano", name: "Amano" }],
  stock: [2, 4],
  noBreed: "Its larvae need brackish water to grow up: it doesn't breed in a freshwater tank.",
  crawl: { speed: 0.2, turn: 5, climb: 0.3, hop: 0.07, tidy: 0.003, graze: 0.07, perch: "pick" },
};
