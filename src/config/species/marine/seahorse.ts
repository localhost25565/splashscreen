// Seahorse: an upright fish with a horse's head, a curled grasping tail and a fluttering dorsal fin.
import type { SpeciesDef } from "#config/species/types";

export const seahorse: SpeciesDef = {
  id: "seahorse",
  kind: "fish",
  water: "salt",
  minTank: "small",
  happyTank: "medium",
  scientific: "Hippocampus kuda",
  name: "Seahorse",
  price: 2600,
  blurb: "Swims upright with a fluttering back fin and hitches its tail to coral to rest.",
  facts: ["Swims upright, steering with a fluttering fin.", "Hitches its tail to coral or plants.", "Slow: keep it away from fast, pushy fish."],
  speed: 0.22,
  turn: 1.6,
  size: 1.0,
  bioload: 0.5,
  hungerRate: 0.3,
  tempMin: 23,
  tempMax: 26,
  depth: [0.15, 0.75],
  schooling: false,
  curiosity: 0.6,
  finBeat: 14,
  rare: 0.7,
  lore: "A poor swimmer: it drifts upright, steered by a fast-fluttering back fin, and spends most of its day with its tail wrapped round coral or a plant.",
  needs: "Cool salt water (23–26 °C), coral or plants to hitch to, and calm, slow tank mates.",
  variants: [
    { id: "yellow", name: "Yellow", weight: 4 },
    { id: "black", name: "Black", weight: 3 },
    { id: "red", name: "Red", extra: 500, weight: 1 },
  ],
  stock: [1, 2],
  breeds: { when: "clean", max: 8, need: 2, style: "livebearer", carrier: "m", brood: [2, 4], gestation: 300, grows: 600, born: 0.2, chance: 0.2 },
  habitat({ corals, plants }) {
    return corals + plants > 0 ? { need: 1, note: null } : { need: 0.6, note: "Wants coral or plants to hitch its tail to." };
  },
};
