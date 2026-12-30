// Yellow tang: a lemon-yellow surgeonfish with tall sail-like fins and a white scalpel spine at the tail base. It
// swims laps and grazes algae, and won't share its tank peacefully with another yellow tang.
import type { SpeciesDef } from "#config/species/types";

export const yellowTang: SpeciesDef = {
  id: "yellowTang",
  kind: "fish",
  water: "salt",
  minTank: "medium",
  happyTank: "large",
  scientific: "Zebrasoma flavescens",
  name: "Yellow Tang",
  price: 2800,
  blurb: "Bright lemon yellow with tall, sail-like fins. Swims laps and grazes algae all day.",
  facts: ["Lemon yellow, with a white spine by its tail.", "Grazes algae and Caulerpa.", "Fights other yellow tangs."],
  speed: 1.15,
  turn: 2.6,
  size: 1.2,
  bioload: 1.1,
  hungerRate: 0.3,
  tempMin: 24,
  tempMax: 28,
  depth: [0.25, 0.85],
  schooling: false,
  curiosity: 1,
  finBeat: 4.2,
  lore: "Swims laps of the tank with its fins raised like sails, rowing with its pectoral fins and picking at algae as it goes. A scalpel-sharp spine on each side of its tail keeps rivals in line.",
  needs: "Salt water (24–28 °C), a large tank, rock to dive into, algae or Caulerpa to graze, and no other yellow tang.",
  variants: [{ id: "yellow", name: "Yellow" }],
  stock: [1, 2],
  noBreed: "Spawns into open water, where the eggs drift off as plankton: it doesn't breed in a home tank.",
  rare: 0.9,
  habitat({ plants, rock, crowd, count }) {
    let need = 1, note: string | null = null;
    if (plants < 1) { need = 0.75; note = "Wants Caulerpa or algae to graze."; }
    if (rock < 1) { need = Math.min(need, 0.75); note = "Wants rock to dart into when frightened."; }
    if (crowd > 0.75) { need = Math.min(need, 0.5); note = "Wants open water to swim laps."; }
    if (count.yellowTang > 1) { need = Math.min(need, 0.5); note = "Fights the other yellow tang."; }
    return { need, note };
  },
};
