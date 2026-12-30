// Akoya pearl oyster: the small saltwater oyster of Japanese and Chinese pearl farms. A flattish, rounded shell with a
// long straight hinge drawn out into two little "ears", brown and green outside with pale rays and scaly growth
// frills, and mother of pearl inside. It hangs on the rock by a tuft of threads (its byssus), lies on its right valve
// and opens a little to filter the water, its fringed mantle edge showing; a shadow or a knock and it snaps shut.
import type { SpeciesDef } from "#config/species/types";

export const akoya: SpeciesDef = {
  lore: "Anchors itself to the rock with a tuft of threads and lies still, its shell open a crack to filter the water, a fringe of mantle showing at the edge. A knock or a shadow and it snaps shut. Kept well, it slowly coats a grain inside it in layer on layer of nacre: a pearl.",
  needs: "Salt water (20–27 °C), live rock to anchor to, and clean, calm water: it shuts up tight when the glass is knocked.",
  id: "akoya", kind: "snail", water: "salt", scientific: "Pinctada fucata", name: "Akoya Pearl Oyster", price: 3200,
  minTank: "small",
  blurb: "The classic pearl oyster. Keep its water clean and it grows a round, glowing pearl you can harvest.",
  facts: ["Grows round, lustrous pearls.", "Filters the water clean.", "Snaps shut when the glass is knocked."],
  speed: 0, turn: 0, size: 0.75, bioload: 0.45, hungerRate: 0.08, tempMin: 20, tempMax: 27, depth: [0, 0], schooling: false,
  variants: [
    { id: "brown", name: "Brown", weight: 4 },
    { id: "green", name: "Green-Rayed", extra: 200, weight: 2 },
  ],
  stock: [1, 3],
  rare: 0.75,
  noBreed: "Pearl oysters spawn into open water, and their larvae drift for weeks before they settle: they don't breed in a home tank.",
  // it stays where it anchors; filtering the water clears it a little
  crawl: { speed: 0, turn: 0, climb: 0, hop: 0, tidy: 0.005, graze: 0.05 },
  pearls: {
    grows: 2700, mm: [6, 8.5], base: 500,
    colors: [["white", 5], ["cream", 3], ["rose", 3], ["silver", 2], ["gold", 0.5], ["blue", 0.4]],
    shapes: [["round", 5], ["nearRound", 3], ["button", 2], ["drop", 1], ["baroque", 2]],
  },
  habitat({ rock, cleanliness }) {
    let need = 1, note: string | null = null;
    if (rock < 1) { need = 0.75; note = "Wants live rock to anchor to."; }
    if (cleanliness < 55) { need = Math.min(need, 0.5); note = "Filters the water: it's too dirty."; }
    return { need, note };
  },
};
