// Peacock flounder: a flatfish that lies on the sand on its blind side, both eyes on top, its colors fading to match
// the bottom. It glides low with its whole body rippling, and snaps up small fish and shrimp that wander close.
import type { SpeciesDef } from "#config/species/types";

export const flounder: SpeciesDef = {
  id: "flounder",
  kind: "fish",
  water: "salt",
  minTank: "medium",
  happyTank: "large",
  scientific: "Bothus lunatus",
  name: "Peacock Flounder",
  price: 3600,
  blurb: "A flat fish covered in bright blue rings that lies on the sand with both eyes on top and fades to match it.",
  facts: ["Both eyes on one side of its head.", "Fades to match the sand in seconds.", "Males raise a long fin like a flag."],
  speed: 0.5,
  turn: 2.2,
  size: 1.5,
  bioload: 1.4,
  hungerRate: 0.2,
  tempMin: 23,
  tempMax: 28,
  depth: [0, 0.12],
  schooling: false,
  curiosity: 0.3,
  finBeat: 3,
  messy: 1.2,
  diet: "pellet",
  lore: "Lies flat on the sand for long spells, its two swiveling eyes on top, fading to the color of the bottom until it all but disappears. Then it glides off low over the sand, rippling its fringe of fins, and snaps up small fish and shrimp that come too close.",
  needs: "Salt water (23–28 °C), a big tank with open sand to lie on, treat pellets, and no fish or shrimp small enough to eat.",
  variants: [{ id: "peacock", name: "Peacock" }],
  stock: [1, 1],
  noBreed: "Its eggs drift as plankton, and the young swim upright until one eye moves over the head: it doesn't breed in a home tank.",
  rare: 0.5,
  predator: { chance: 0.25, fish: "small", shrimp: "any", verb: "snapped up" },
  habitat({ count }) {
    return count.flounder > 1 ? { need: 0.8, note: "Wants the sand to itself." } : { need: 1, note: null };
  },
};
