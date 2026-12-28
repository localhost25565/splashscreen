// Japanese angelfish: a rare dwarf angel from the seas off southern Japan, orange in front and deep blue-violet behind,
// sprinkled with electric-blue spots. It picks at algae on the rock and keeps close to cover.
import type { SpeciesDef } from "#config/species/types";

export const japaneseAngel: SpeciesDef = {
  id: "japaneseAngel",
  kind: "fish",
  water: "salt",
  minTank: "medium",
  scientific: "Centropyge interrupta",
  name: "Japanese Angelfish",
  price: 4800,
  blurb: "A rare dwarf angel: bright orange in front, deep blue-violet behind with electric-blue spots.",
  facts: ["Orange front, blue-violet back.", "Picks at algae on the rock.", "Rare: comes from deep reefs off Japan."],
  speed: 0.8,
  turn: 3,
  size: 0.95,
  bioload: 0.7,
  hungerRate: 0.3,
  tempMin: 21,
  tempMax: 26,
  depth: [0.1, 0.6],
  schooling: false,
  curiosity: 0.8,
  finBeat: 4.6,
  lore: "Hops from rock to rock picking at algae, never straying far from a cave to dart into. It comes from cooler, deeper reefs than most and is seldom collected.",
  needs: "Cooler salt water (21–26 °C), live rock to graze and hide in, and no other dwarf angel.",
  variants: [{ id: "interrupta", name: "Japanese" }],
  stock: [1, 1],
  noBreed: "Spawns into open water at dusk, where the eggs drift off as plankton: it doesn't breed in a home tank.",
  rare: 0.35,
  habitat({ rock, count }) {
    let need = 1, note: string | null = null;
    if (rock < 1) { need = 0.65; note = "Wants live rock to graze and hide in."; }
    if (count.japaneseAngel > 1) { need = Math.min(need, 0.55); note = "Squabbles with the other angelfish."; }
    return { need, note };
  },
};
