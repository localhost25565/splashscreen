// Royal gramma: a small fish, violet at the front and yellow at the back, that hovers by rocky caves.
import type { SpeciesDef } from "#config/species/types";

export const gramma: SpeciesDef = {
  id: "gramma",
  kind: "fish",
  water: "salt",
  minTank: "small",
  scientific: "Gramma loreto",
  name: "Royal Gramma",
  price: 1400,
  blurb: "Half violet, half gold. Hangs by its cave, often upside down under a ledge.",
  facts: ["Violet front fading into a gold back half.", "Hides in live rock caves.", "Peaceful, but guards its cave."],
  speed: 0.6,
  turn: 3.6,
  size: 0.75,
  bioload: 0.45,
  hungerRate: 0.26,
  tempMin: 24,
  tempMax: 28,
  depth: [0.05, 0.45],
  schooling: false,
  curiosity: 0.7,
  finBeat: 6,
  lore: "Keeps close to the rocks, hovering at the mouth of a cave and slipping inside when something big swims by.",
  needs: "Salt water (24–28 °C) and live rock with caves and ledges to hide under.",
  variants: [{ id: "royal", name: "Royal" }],
  stock: [1, 3],
  breeds: { when: "clean", max: 6, need: 2, style: "eggs", eggs: { site: "cave", look: "patch", color: 0xe8d0a0, count: [16, 24], hatch: 150, guard: "male" }, brood: [1, 3], grows: 480, chance: 0.15 },
  habitat({ rock }) {
    return rock > 0 ? { need: 1, note: null } : { need: 0.6, note: "Wants live rock caves to hide in." };
  },
};
