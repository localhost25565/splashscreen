import type { SpeciesDef } from "#config/species/types";

export const pompom: SpeciesDef = {
  lore: "A tiny crab that waves its fluffy claws like pom-poms. Peaceful with fast fish, but it may grab slow fry or very small shrimp.",
  needs: "Fast tank mates, and no baby shrimp or fry to snack on.",
  id: "pompom", kind: "shrimp", scientific: "Ptychognathus barbatus", name: "Freshwater Pom Pom Crab", price: 700,
  happyTank: "small",
  blurb: "Generally peaceful with fast fish, though may grab slow-moving fry or very small shrimp.",
  facts: ["Fluffy pom-pom claws.", "Peaceful with fast fish.", "May grab slow fry or very small shrimp."],
  speed: 0.5, turn: 4, size: 0.2, bioload: 0.25, hungerRate: 0.1, tempMin: 22, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [{ id: "pompom", name: "Pom Pom" }],
  stock: [2, 4],
  noBreed: "Its larvae need the sea to grow up: it doesn't breed in a freshwater tank.",
  crawl: { speed: 0.1, turn: 5, climb: 0.12, hop: 0, tidy: 0.0012, graze: 0.06, bask: true, sideways: true },
  predator: { chance: 0.25, shrimp: "small", fish: "fry" },
};
