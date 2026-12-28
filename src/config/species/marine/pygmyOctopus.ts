// Atlantic pygmy octopus: a small, rusty red octopus of shallow Atlantic and Gulf waters. Shy by day, it hides in a
// den (an empty shell, a gap under rock); at night it comes out to crawl the sand and the glass, hunting crabs, snails
// and shrimp. It changes color in a blink, squirts ink when frightened, and slips out of any gap in the lid.
import type { SpeciesDef } from "#config/species/types";

export const octopus: SpeciesDef = {
  lore: "Spends the day tucked in its den, faded to the color of the rock. After dark it comes out to crawl the sand and the glass on its eight arms, feeling about for crabs, snails and shrimp. Frighten it and it flushes dark, squirts a cloud of ink and jets away. It is clever and curious, and it will squeeze out through any gap in an open tank.",
  needs: "Salt water (22–26 °C), live rock for a den, a lid (it escapes), very clean water, and a tank of its own: it eats crabs, snails and shrimp, and big hunting fish and mantis shrimp frighten it.",
  id: "octopus", kind: "shrimp", water: "salt", scientific: "Octopus joubini", name: "Atlantic Pygmy Octopus", price: 4200,
  minTank: "medium",
  blurb: "A tiny red octopus that hides in its den by day and comes out at night to hunt. Changes color in a blink.",
  facts: ["Changes color and skin texture in a blink.", "Hides by day, hunts crabs and snails at night.", "Squirts ink and jets away when scared."],
  speed: 1.1, turn: 3.5, size: 0.75, bioload: 0.7, hungerRate: 0.1, tempMin: 22, tempMax: 26, depth: [0, 0], schooling: false,
  variants: [{ id: "atlantic", name: "Atlantic" }],
  stock: [1, 1],
  noBreed: "A female lays one clutch of eggs in her den and guards them until they hatch, then dies, and the pair only lives a year: it doesn't breed in a home tank.",
  rare: 0.4,
  rideable: true,
  // it crawls the sand and climbs the glass on its arms, and jets off now and then
  crawl: { speed: 0.22, turn: 3.5, climb: 0.25, hop: 0.12, tidy: 0.0005, graze: 0.04 },
  predator: { chance: 0.35, snails: true, shrimp: "any", verb: "grabbed" },
  habitat({ rock, count, cleanliness }) {
    let need = 1, note: string | null = null;
    if (rock < 1) { need = 0.65; note = "Wants live rock for a den."; }
    if (cleanliness < 60) { need = Math.min(need, 0.55); note = "Sensitive: the water is dirty."; }
    if (count.octopus > 1) { need = Math.min(need, 0.45); note = "Fights the other octopus."; }
    return { need, note };
  },
};
