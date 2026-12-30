// Blue tang: a royal-blue surgeonfish with a black "palette" mark and a yellow tail. Needs room to swim.
import type { SpeciesDef } from "#config/species/types";

export const tang: SpeciesDef = {
  id: "tang",
  kind: "fish",
  water: "salt",
  minTank: "medium",
  happyTank: "large",
  scientific: "Paracanthurus hepatus",
  name: "Blue Tang",
  price: 3200,
  blurb: "Royal blue with a black palette mark and a yellow tail. An active swimmer that grazes algae.",
  facts: ["Royal blue, black palette mark, yellow tail.", "Needs a long tank to swim laps.", "Grazes algae and Caulerpa."],
  speed: 1.25,
  turn: 2.6,
  size: 1.35,
  bioload: 1.2,
  hungerRate: 0.3,
  tempMin: 24,
  tempMax: 28,
  depth: [0.25, 0.85],
  schooling: false,
  curiosity: 1,
  finBeat: 4.2,
  lore: "Swims laps of the tank, rowing with its pectoral fins, and picks at algae and macroalgae as it goes. Shy at first, and hides in the rock when frightened.",
  needs: "Salt water (24–28 °C), a large tank, rock to dive into, and algae or Caulerpa to graze.",
  variants: [{ id: "blue", name: "Blue" }],
  stock: [1, 2],
  noBreed: "Spawns into open water, where the eggs drift off as plankton: it doesn't breed in a home tank.",
  rare: 0.8,
  habitat({ plants, rock, crowd }) {
    let need = 1, note: string | null = null;
    if (plants < 1) { need = 0.75; note = "Wants Caulerpa or algae to graze."; }
    if (rock < 1) { need = Math.min(need, 0.75); note = "Wants rock to dart into when frightened."; }
    if (crowd > 0.75) { need = Math.min(need, 0.5); note = "Wants open water to swim laps."; }
    return { need, note };
  },
};
