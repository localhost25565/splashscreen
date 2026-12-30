// Freshwater angelfish: a tall, triangular, silver cichlid with black bars and long trailing fins.
import type { SpeciesDef } from "#config/species/types";

export const angel: SpeciesDef = {
  id: "angel",
  minTank: "medium",
  kind: "fish",
  scientific: "Pterophyllum scalare",
  name: "Freshwater Angelfish",
  price: 1800,
  blurb: "A graceful, sail-finned cichlid with black bars. It glides, never darts.",
  facts: ["Tall, kite-shaped body with long trailing fins.", "Likes tall plants to glide between.", "Small fish can end up as snacks."],
  speed: 0.7,
  turn: 2.2,
  size: 1.4,
  bioload: 1.3,
  hungerRate: 0.3,
  tempMin: 24,
  tempMax: 29,
  depth: [0.3, 0.85],
  schooling: false,
  curiosity: 0.8,
  finBeat: 3.2,
  rare: 0.5,
  section: "rare",
  lore: "A calm, stately cichlid that glides slowly between tall plants. Peaceful with its own size, but tiny fish such as tetras fit in its mouth.",
  needs: "Warm water (24–29 °C), some tall plants to glide between, and no tiny fish for tank mates.",
  variants: [
    { id: "silver", name: "Silver", weight: 5 },
    { id: "zebra", name: "Zebra", extra: 200, weight: 3 },
    { id: "gold", name: "Gold", extra: 300, weight: 3 },
    { id: "blue", name: "Blue", extra: 500, weight: 2 },
    { id: "koi", name: "Koi", extra: 800, weight: 1 },
    { id: "marble", name: "Marble", extra: 400, weight: 2 },
  ],
  stock: [1, 3],
  breeds: { when: "clean", max: 6, need: 2, style: "eggs", eggs: { site: "flat", look: "patch", color: 0xd9b46a, count: [24, 36], hatch: 150, guard: "both" }, brood: [2, 4], grows: 600 },
  habitat({ plants, crowd }) {
    let need = 1, note: string | null = null;
    if (plants < 2) { need = 0.65; note = "Wants tall plants to glide between (2 or more)."; }
    if (crowd > 0.8) { need = Math.min(need, Math.max(0.3, 1 - (crowd - 0.8) * 1.3)); note = "Wants more room: the tank is crowded."; }
    return { need, note };
  },
};
