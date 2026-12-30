// Bicolor blenny: a little rock-perching fish, dark blue in front and orange behind, with a comical face.
import type { SpeciesDef } from "#config/species/types";

export const blenny: SpeciesDef = {
  id: "blenny",
  kind: "fish",
  water: "salt",
  minTank: "small",
  scientific: "Ecsenius bicolor",
  name: "Bicolor Blenny",
  price: 1100,
  blurb: "Perches on the rocks propped on its fins, peeking about. Grazes algae.",
  facts: ["Blue-black front, orange back half.", "Rests propped on its fins on rock.", "Grazes film algae."],
  speed: 0.7,
  turn: 4.5,
  size: 0.8,
  bioload: 0.45,
  hungerRate: 0.22,
  tempMin: 24,
  tempMax: 28,
  depth: [0, 0.4],
  schooling: false,
  curiosity: 1.3,
  finBeat: 6,
  lore: "A bottom fish with no swim bladder: it hops from perch to perch, props itself up on its fins and watches everything.",
  needs: "Salt water (24–28 °C) and live rock to perch on and graze.",
  variants: [{ id: "bicolor", name: "Bicolor" }],
  stock: [1, 3],
  breeds: { when: "clean", max: 4, need: 2, style: "eggs", eggs: { site: "cave", look: "patch", color: 0xe0c070, count: [16, 24], hatch: 150, guard: "male" }, brood: [1, 3], grows: 480, chance: 0.15 },
  habitat({ rock }) {
    return rock > 0 ? { need: 1, note: null } : { need: 0.65, note: "Wants live rock to perch on." };
  },
};
