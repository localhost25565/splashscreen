// Triangle sail mussel: the freshwater mussel of Chinese pearl farms. A long shell with a tall, thin "sail" rising
// from its hinge behind, dark brown to green-black outside with fine growth lines, white mother of pearl inside with a
// pink and peach blush. Like any mussel it digs in front end down with its siphons up, and ploughs slowly along now and
// then. It makes big pearls in white, pink, peach and lavender.
import type { SpeciesDef } from "#config/species/types";

export const triangleMussel: SpeciesDef = {
  lore: "The mussel of freshwater pearl farms. It digs in front end down with the tall sail of its shell standing up, siphons open, and ploughs slowly along now and then. It clams up at a knock on the glass. Kept well, it grows big pearls in white, pink, peach and lavender.",
  needs: "Warm, clean water (18–28 °C), room to dig, and calm: it shuts up tight when the glass is knocked.",
  id: "triangleMussel", kind: "snail", scientific: "Hyriopsis cumingii", name: "Triangle Sail Mussel", price: 2200,
  minTank: "medium",
  blurb: "The pearl farmer's mussel: a tall-sailed shell that grows big pink, peach and lavender pearls.",
  facts: ["Grows big pastel pearls.", "Filters the water clean.", "A tall sail on its shell."],
  speed: 0.01, turn: 0.4, size: 1.2, bioload: 0.8, hungerRate: 0.08, tempMin: 18, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [
    { id: "brown", name: "Brown", weight: 4 },
    { id: "jade", name: "Jade", extra: 200, weight: 2 },
  ],
  stock: [1, 2],
  rare: 0.8,
  noBreed: "Its larvae spend weeks clinging to a fish's gills before they drop off as tiny mussels: it doesn't breed in a home tank.",
  crawl: { speed: 0.01, turn: 0.4, climb: 0, hop: 0, tidy: 0.007, graze: 0.05 },
  pearls: {
    grows: 2100, mm: [6, 11], base: 300,
    colors: [["white", 4], ["pink", 3], ["peach", 3], ["lavender", 2], ["purple", 0.5]],
    shapes: [["oval", 4], ["nearRound", 3], ["button", 2], ["baroque", 3], ["round", 1], ["rice", 1]],
  },
  habitat({ cleanliness }) {
    return cleanliness < 50 ? { need: 0.5, note: "Filters the water: it's too dirty." } : { need: 1, note: null };
  },
};
