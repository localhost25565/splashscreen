// Four-stripe damselfish: a tough little black-and-white barred reef fish that defends its patch.
import type { SpeciesDef } from "#config/species/types";

export const damsel: SpeciesDef = {
  id: "damsel",
  kind: "fish",
  water: "salt",
  minTank: "small",
  happyTank: "medium",
  scientific: "Dascyllus melanurus",
  name: "Four-Stripe Damselfish",
  price: 700,
  blurb: "Hardy and bold, white with four black bars. Defends its corner of the reef.",
  facts: ["White with four black bars, the last across the tail.", "Hardy: a good first marine fish.", "Chases smaller fish off its patch."],
  speed: 1.2,
  turn: 4.2,
  size: 0.75,
  bioload: 0.5,
  hungerRate: 0.3,
  tempMin: 23,
  tempMax: 28,
  depth: [0.15, 0.7],
  schooling: false,
  curiosity: 1.1,
  finBeat: 7.5,
  lore: "Darts around a coral head it calls its own and chases smaller fish that come too near.",
  needs: "Salt water (23–28 °C), coral or rock to claim, and tank mates that can stand up for themselves.",
  variants: [{ id: "fourstripe", name: "Four-Stripe" }],
  stock: [2, 4],
  breeds: { when: "clean", max: 6, need: 2, style: "eggs", eggs: { site: "flat", look: "patch", tall: 1.7, color: 0xd89a8a, count: [16, 24], hatch: 150, guard: "male" }, brood: [1, 3], grows: 480, chance: 0.15 },
  nips: { rate: 0.04, dmg: 3, mood: 8 },
  habitat({ corals, rock, crowd }) {
    let need = 1, note: string | null = null;
    if (corals + rock < 1) { need = 0.75; note = "Wants coral or rock to claim as home."; }
    if (crowd > 0.85) { need = Math.min(need, 0.55); note = "Crowded: it fights for space."; }
    return { need, note };
  },
};
