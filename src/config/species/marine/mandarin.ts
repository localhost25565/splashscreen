// Mandarinfish: a small dragonet painted in wavy orange lines on bright blue. It hops about the rock on its big
// pelvic fins, picking tiny copepods off it all day, so it needs plenty of live rock to feed from.
import type { SpeciesDef } from "#config/species/types";

export const mandarin: SpeciesDef = {
  id: "mandarin",
  kind: "fish",
  water: "salt",
  minTank: "medium",
  scientific: "Synchiropus splendidus",
  name: "Mandarinfish",
  price: 2400,
  blurb: "Wavy orange lines on electric blue. Hops about the rock on its fins, picking at tiny critters.",
  facts: ["Painted in wavy orange and blue.", "Hops about on its big pelvic fins.", "Males raise a tall spiny fin."],
  speed: 0.5,
  turn: 3.2,
  size: 0.7,
  bioload: 0.35,
  hungerRate: 0.28,
  tempMin: 24,
  tempMax: 27,
  depth: [0, 0.35],
  schooling: false,
  curiosity: 0.5,
  finBeat: 8,
  lore: "Hovers and hops from rock to rock on its big pelvic fins, its clear pectorals a blur, pecking at the copepods that live in the rock. Slow and peaceful: fast, greedy fish leave it hungry.",
  needs: "Salt water (24–27 °C), plenty of live rock full of tiny copepods to pick at, and calm tank mates.",
  variants: [{ id: "mandarin", name: "Mandarin" }],
  stock: [1, 2],
  noBreed: "Pairs rise at dusk to spawn, and the eggs drift off as plankton: it doesn't breed in a home tank.",
  rare: 0.7,
  habitat({ rock }) {
    return rock >= 2 ? { need: 1, note: null } : { need: rock > 0 ? 0.75 : 0.5, note: "Wants plenty of live rock to pick copepods from." };
  },
};
