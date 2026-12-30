// Swan mussel: a big, thin-shelled freshwater mussel of European ponds and slow rivers. A long oval shell, olive to
// brown with darker growth bands, bluish mother of pearl inside. It digs in with its foot, front end down, and holds
// its back end up out of the gravel, two siphons open: a fringed one drawing water in, a smooth one breathing it out.
// Now and then it ploughs slowly along, leaving a furrow. It makes small, mostly odd-shaped pearls.
import type { SpeciesDef } from "#config/species/types";

export const swanMussel: SpeciesDef = {
  lore: "Digs into the gravel front end first and holds its back end up, two siphons open: a fringed one drawing water in, a smooth one breathing it out. Now and then it ploughs slowly along on its foot, leaving a furrow. It clams up at a knock on the glass. Its pearls are small and mostly odd shapes, in white, cream and soft peach.",
  needs: "Cool, clean water (14–24 °C) and gravel to dig into. It shuts up tight when the glass is knocked.",
  id: "swanMussel", kind: "snail", scientific: "Anodonta cygnea", name: "Swan Mussel", price: 1400,
  minTank: "small",
  blurb: "A big pond mussel that filters the water clean and now and then grows a little pearl.",
  facts: ["Grows small, odd-shaped pearls.", "Filters the water clean.", "Ploughs slowly through the gravel."],
  speed: 0.012, turn: 0.5, size: 1, bioload: 0.6, hungerRate: 0.08, tempMin: 14, tempMax: 24, depth: [0, 0], schooling: false,
  variants: [
    { id: "olive", name: "Olive", weight: 4 },
    { id: "amber", name: "Amber", extra: 150, weight: 2 },
  ],
  stock: [1, 2],
  noBreed: "Its larvae spend weeks clinging to a fish's gills before they drop off as tiny mussels: it doesn't breed in a home tank.",
  crawl: { speed: 0.012, turn: 0.5, climb: 0, hop: 0, tidy: 0.006, graze: 0.05 },
  pearls: {
    grows: 1800, mm: [3.5, 7], base: 400,
    colors: [["white", 4], ["cream", 4], ["peach", 3], ["pink", 1], ["lavender", 0.4]],
    shapes: [["baroque", 5], ["rice", 3], ["oval", 2], ["button", 2], ["nearRound", 1], ["round", 0.3]],
  },
  habitat({ cleanliness }) {
    return cleanliness < 50 ? { need: 0.5, note: "Filters the water: it's too dirty." } : { need: 1, note: null };
  },
};
