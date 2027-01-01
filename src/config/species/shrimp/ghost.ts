import type { SpeciesDef } from "#config/species/types";

export const ghost: SpeciesDef = {
  lore: "Clear scavenger that picks over the gravel and takes short swims.",
  needs: "Leftovers on the gravel.",
  id: "ghost", kind: "shrimp", scientific: "Palaemonetes paludosus", name: "Ghost Shrimp", price: 150,
  blurb: "Inexpensive see-through scavengers.",
  facts: ["Glass-clear: you can see its insides.", "Cleans up leftovers on the gravel."],
  speed: 0.7, turn: 4, size: 0.4, bioload: 0.3, hungerRate: 0.12, tempMin: 20, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [{ id: "ghost", name: "Ghost" }],
  stock: [4, 8],
  breeds: { when: "clean", max: 8, need: 2, chance: 0.15, style: "berried", berry: 0x9cc05a, gestation: 180, brood: [3, 6], grows: 300 },
  crawl: { speed: 0.16, turn: 5, climb: 0.12, hop: 0.16, tidy: 0.0018, graze: 0.07, perch: "pick" },
};
