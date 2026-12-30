// Common musk turtle (Sternotherus odoratus), the stinkpot: a small, almost wholly aquatic turtle. It walks the
// bottom rather than swimming, rarely leaves the water, and goes months without hauling out. Swims like a fish as far
// as the game is concerned.
import type { SpeciesDef } from "#config/species/types";

export const muskTurtle: SpeciesDef = {
  id: "musk",
  minTank: "medium",
  kind: "fish",
  curiosity: 0.7,
  scientific: "Sternotherus odoratus",
  name: "Common Musk Turtle",
  price: 1800,
  blurb: "A small, bottom-walking turtle that almost never leaves the water. Give it a Basking Platform to haul out on.",
  speed: 0.4,
  turn: 2.2,
  size: 1.3,
  walks: true,
  bioload: 1.1,
  hungerRate: 0.18,
  tempMin: 20,
  tempMax: 28,
  depth: [0.0, 0.25],
  schooling: false,
  predator: { chance: 0.1, snails: true, shrimp: "small", fish: "fry" }, // a snail and shrimp eater
  lore: "A shy, curious little turtle (the stinkpot) that plods along the gravel and rests wedged in plants. It rarely leaves the water: a haul-out spot or a branch near the surface is nice for resting and UV, but many go months without fully coming out.",
  needs: "Mostly water (no small shrimp, snails or fry as tank mates: it eats them), with a small haul-out spot or branch near the surface (optional), plants to hide in, and no nippy tank mates.",
  variants: [{ id: "common", name: "Common" }],
  stock: [1, 2],
  breeds: { when: "clean", max: 4, need: 2, style: "eggs", eggs: { site: "deck", look: "turtle", color: 0xf2efe6, count: [2, 4], hatch: 600 }, brood: [1, 3], grows: 900, chance: 0.1, born: 0.22 },
  section: "rare",
  rare: 0.4,
  messy: 1.5,
  habitat({ plants }) {
    let need = 1, note: string | null = null;
    if (plants < 1) { need -= 0.2; note ??= "Likes plants and cover to hide in."; }
    return { need, note };
  },
};
