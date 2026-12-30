// Bluestreak cleaner wrasse: a slim fish with a black stripe nose to tail, on blue. Visits other fish to clean them.
import type { SpeciesDef } from "#config/species/types";

export const wrasse: SpeciesDef = {
  id: "wrasse",
  kind: "fish",
  water: "salt",
  minTank: "small",
  happyTank: "medium",
  scientific: "Labroides dimidiatus",
  name: "Bluestreak Cleaner Wrasse",
  price: 1800,
  blurb: "Slim, with a black stripe nose to tail. Dances up to other fish and picks them clean.",
  facts: ["Black stripe nose to tail, bluer toward the back.", "Visits every fish to clean it.", "Needs plenty of fish to clean."],
  speed: 1.0,
  turn: 4.5,
  size: 0.85,
  bioload: 0.4,
  hungerRate: 0.34,
  tempMin: 24,
  tempMax: 28,
  depth: [0.1, 0.8],
  schooling: false,
  curiosity: 1.2,
  finBeat: 7,
  cleaner: true,
  rare: 0.7,
  lore: "Bobs and dances to show it's a cleaner, then swims up to fish and picks parasites off their skin, gills and fins. Even hunters let it in.",
  needs: "Salt water (24–28 °C) and plenty of fish to clean (it goes hungry without them).",
  variants: [{ id: "bluestreak", name: "Bluestreak" }],
  stock: [1, 1],
  noBreed: "Spawns into open water, where the eggs drift off as plankton: it doesn't breed in a home tank.",
  habitat({ count }) {
    let fish = 0;
    for (const [id, n] of Object.entries(count)) if (id !== "wrasse" && id !== "lysmata" && id !== "nardoa" && id !== "patiria") fish += n;
    return fish >= 3 ? { need: 1, note: null } : { need: 0.65, note: "Wants more fish to clean (3 or more)." };
  },
};
