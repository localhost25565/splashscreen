import type { SpeciesDef } from "#config/species/types";

export const microCrab: SpeciesDef = {
  lore: "A crab no bigger than a fingernail that never leaves the water. It clings among plants and roots on spidery legs, picking up crumbs.",
  needs: "Fresh water, plants to hide in, and no fish big enough to eat it.",
  id: "microCrab", kind: "shrimp", scientific: "Limnopilos naiyanetri", name: "Thai Micro Crab", price: 350,
  blurb: "A tiny, shy, fully aquatic crab from Thailand.",
  facts: ["About 1 cm across the shell.", "Lives only in the water.", "Peaceful: safe with shrimp, but bigger fish eat it."],
  speed: 0.3, turn: 4, size: 0.14, bioload: 0.1, hungerRate: 0.08, tempMin: 22, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [{ id: "tan", name: "Sandy" }],
  stock: [3, 6],
  noBreed: "Its tiny larvae hardly ever survive in a home tank.",
  crawl: { speed: 0.045, turn: 3, climb: 0, hop: 0, tidy: 0.0008, graze: 0.07 },
  habitat({ plants }) {
    return plants < 2 ? { need: plants ? 0.85 : 0.65, note: "Shy: wants plants to cling among." } : { need: 1, note: null };
  },
};
