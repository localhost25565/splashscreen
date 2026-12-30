// Neon tetra: a glowing little schooling fish.
import type { SpeciesDef } from "#config/species/types";

export const tetra: SpeciesDef = {
  id: "tetra",
  minTank: "small",
  kind: "fish",
  curiosity: 1.0,
  scientific: "Paracheirodon innesi",
  name: "Neon Tetra",
  price: 400,
  blurb: "Glowing stripe. Loves to school with friends!",
  speed: 0.75,
  turn: 4.6,
  size: 0.76,
  bioload: 0.4,
  hungerRate: 0.3,
  tempMin: 21,
  tempMax: 27,
  depth: [0.25, 0.75],
  schooling: true,
  lore: "Swims in a tight school and scatters when startled.",
  needs: "A school of 3 or more neon tetras.",
  variants: [{ id: "neon", name: "Neon" }],
  stock: [3, 6],
  breeds: { when: "clean", max: 12, need: 2, style: "eggs", eggs: { site: "plants", look: "scatter", color: 0xe8dcb0, count: [10, 16], hatch: 120 }, brood: [2, 4], grows: 420, chance: 0.2, clean: 75 },
  finBeat: 8,
  habitat({ count }) {
    let need = 1, note: string | null = null;
    if (count.tetra < 2) { need = 0.3; note = "Lonely! Neon tetras need a school of 3 or more."; }
    else if (count.tetra < 3) { need = 0.65; note = "Wants more tetra friends (3 or more)."; }
    return { need, note };
  },
};
