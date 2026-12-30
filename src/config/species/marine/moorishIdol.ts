// Moorish idol: a tall disc banded black, white and yellow, with a long snout and a white streamer trailing from its
// dorsal fin. It picks at sponges and algae on the rock, and is fussy: it needs a big, settled reef tank.
import type { SpeciesDef } from "#config/species/types";

export const idol: SpeciesDef = {
  id: "idol",
  kind: "fish",
  water: "salt",
  minTank: "medium",
  happyTank: "large",
  scientific: "Zanclus cornutus",
  name: "Moorish Idol",
  price: 4500,
  blurb: "Bold black, white and yellow bands, a long snout and a white streamer trailing from its dorsal fin.",
  facts: ["A long white streamer on its dorsal fin.", "Picks at sponges and algae on the rock.", "Fussy: wants a big, settled reef."],
  speed: 0.9,
  turn: 2.2,
  size: 1.3,
  bioload: 1.1,
  hungerRate: 0.32,
  tempMin: 24,
  tempMax: 28,
  depth: [0.2, 0.8],
  schooling: false,
  curiosity: 0.6,
  finBeat: 3.6,
  lore: "Glides about the reef with its streamer trailing behind, poking its long snout into the rock for sponges and algae. Beautiful but fussy: it frets in a small, new or dirty tank.",
  needs: "Salt water (24–28 °C), a large, clean tank with plenty of live rock to pick at, and room to swim.",
  variants: [{ id: "idol", name: "Moorish Idol" }],
  stock: [1, 1],
  noBreed: "Its young drift in open water for months: it doesn't breed in a home tank.",
  rare: 0.4,
  habitat({ rock, crowd, cleanliness }) {
    let need = 1, note: string | null = null;
    if (rock < 2) { need = 0.7; note = "Wants plenty of live rock to pick at."; }
    if (cleanliness < 70) { need = Math.min(need, 0.6); note = "Frets in water that isn't spotless."; }
    if (crowd > 0.75) { need = Math.min(need, 0.5); note = "Wants room to swim."; }
    return { need, note };
  },
};
