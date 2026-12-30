// Japanese blue bat star: a flat, webbed pentagon of a sea star, blue-gray with orange-red mottling, that grazes the
// film off rock and glass and, unlike the Nardoa, takes cooler water.
import type { SpeciesDef } from "#config/species/types";

export const patiria: SpeciesDef = {
  lore: "A flat, webbed little star of cool Japanese shores. It glides over rock and glass on its tube feet, grazing film and scavenging scraps, and it can turn its stomach out to digest what it finds. Its mottling runs from slate blue to bright orange.",
  needs: "Salt water (20–25 °C), live rock to graze, and clean, steady water.",
  id: "patiria", kind: "snail", water: "salt", scientific: "Patiria pectinifera", name: "Blue Bat Star", price: 1400,
  minTank: "medium",
  blurb: "A flat, five-pointed star, blue-gray with orange-red blotches. A hardy grazer and scavenger.",
  facts: ["Webbed, pentagon-shaped body.", "Grazes film and scavenges scraps.", "Colors run from slate blue to orange."],
  speed: 0.08, turn: 1.6, size: 0.6, bioload: 0.3, hungerRate: 0.07, tempMin: 20, tempMax: 25, depth: [0, 0], schooling: false,
  variants: [
    { id: "blue", name: "Blue", weight: 4 },
    { id: "slate", name: "Slate", weight: 2 },
    { id: "orange", name: "Orange", extra: 200, weight: 2 },
  ],
  stock: [1, 2],
  noBreed: "Sea stars spawn into open water: it doesn't breed in a tank.",
  rare: 0.6,
  crawl: { speed: 0.045, turn: 1.6, climb: 0.35, hop: 0, tidy: 0.005, graze: 0.06 },
  habitat({ rock, cleanliness }) {
    let need = 1, note: string | null = null;
    if (rock < 1) { need = 0.75; note = "Wants live rock to graze."; }
    if (cleanliness < 50) { need = Math.min(need, 0.55); note = "Dislikes dirty water."; }
    return { need, note };
  },
};
