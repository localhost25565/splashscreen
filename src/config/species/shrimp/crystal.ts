import type { SpeciesDef } from "#config/species/types";

export const crystal: SpeciesDef = {
  lore: "A prized banded shrimp: fussy about clean water, and breeds only when it is spotless.",
  needs: "Very clean water (above 75%) and a cool-to-mild tank.",
  id: "crystal", kind: "shrimp", scientific: "Caridina cantonensis", name: "Crystal Shrimp", price: 600,
  blurb: "A premium shrimp with bold white bands, in red or black.",
  facts: ["Striking white bands on red or black.", "Fussy: unhappy if the water gets dirty.", "Grazes the glass and gravel."],
  speed: 0.7, turn: 4, size: 0.27, bioload: 0.3, hungerRate: 0.12, tempMin: 21, tempMax: 25, depth: [0, 0], schooling: false,
  variants: [
    { id: "crystal", name: "Crystal Red", weight: 3 },
    { id: "black", name: "Crystal Black", extra: 200, weight: 2 },
  ],
  stock: [2, 4],
  breeds: { when: "clean", max: 10, need: 2, clean: 75, chance: 0.2, style: "berried", berry: 0xc8a050, gestation: 300, brood: [2, 4], grows: 360 },
  crawl: { speed: 0.12, turn: 5, climb: 0.2, hop: 0.1, tidy: 0.0016, graze: 0.07, perch: "pick" },
  habitat({ cleanliness }) {
    // fussy: the dirtier the water, the unhappier it gets
    let need = 1, note: string | null = null;
    if (cleanliness < 75) { need -= Math.min(0.6, (75 - cleanliness) * 0.015); note = "Fussy: needs very clean water."; }
    return { need, note };
  },
};
