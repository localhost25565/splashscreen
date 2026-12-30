import type { SpeciesDef } from "#config/species/types";

export const assassin: SpeciesDef = {
  lore: "Striped hunter that eats pest snails (ramshorn, trumpet, pond).",
  needs: "Pest snails to hunt.",
  id: "assassin", kind: "snail", scientific: "Anentome helena", name: "Assassin Snail", price: 450,
  blurb: "A striped hunter that eats other snails.",
  facts: ["Eats pest snails (ramshorn, trumpet, pond).", "Leaves your nerites and mysteries alone."],
  speed: 0.1, turn: 2.5, size: 0.3, bioload: 0.3, hungerRate: 0.1, tempMin: 22, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [{ id: "assassin", name: "Assassin" }],
  stock: [2, 4],
  breeds: { when: "clean", max: 6, need: 2, style: "eggs", eggs: { site: "glass", look: "single", color: 0xeadcb8, count: [1, 3], hatch: 300 }, brood: [1, 2], grows: 360, born: 0.35, chance: 0.15 },
  crawl: { speed: 0.066, turn: 2.5, climb: 0.15, hop: 0, tidy: 0.0006, graze: 0.06 },
  hunts: true,
};
