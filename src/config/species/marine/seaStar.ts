// Nardoa sea star: a slow, five-armed star, rusty orange with paler knobs and pink arm tips, that grazes film off the
// rock.
import type { SpeciesDef } from "#config/species/types";

export const nardoa: SpeciesDef = {
  lore: "Glides on hundreds of tiny tube feet, grazing the film off rock and glass. It needs very stable water.",
  needs: "Salt water (24–27 °C), live rock to graze, and a tank that's settled in: it hates swings.",
  id: "nardoa", kind: "snail", water: "salt", scientific: "Nardoa novaecaledoniae", name: "Nardoa Sea Star", price: 2200,
  minTank: "medium",
  blurb: "A knobbly five-armed star, rusty orange with pale bumps and pink tips. Reef-safe grazer.",
  facts: ["Five knobbly, pink-tipped arms.", "Grazes film off rock and glass.", "Sensitive to water changes."],
  speed: 0.08, turn: 1.6, size: 0.7, bioload: 0.4, hungerRate: 0.08, tempMin: 24, tempMax: 27, depth: [0, 0], schooling: false,
  variants: [
    { id: "rust", name: "Rust", weight: 4 },
    { id: "variable", name: "Variable", extra: 300, weight: 2 },
  ],
  stock: [1, 2],
  noBreed: "Sea stars spawn into open water (and now and then split in two): it doesn't breed in a tank.",
  rare: 0.7,
  crawl: { speed: 0.04, turn: 1.6, climb: 0.35, hop: 0, tidy: 0.004, graze: 0.06 },
  habitat({ rock, cleanliness }) {
    let need = 1, note: string | null = null;
    if (rock < 1) { need = 0.7; note = "Wants live rock to graze."; }
    if (cleanliness < 60) { need = Math.min(need, 0.5); note = "Sensitive: the water is dirty."; }
    return { need, note };
  },
};
