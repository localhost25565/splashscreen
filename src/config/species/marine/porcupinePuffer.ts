// Porcupine pufferfish (long-spine porcupinefish): a big-eyed, spotted puffer covered in spines that inflates into a ball.
import type { SpeciesDef } from "#config/species/types";

export const puffer: SpeciesDef = {
  id: "puffer",
  kind: "fish",
  water: "salt",
  minTank: "medium",
  happyTank: "large",
  scientific: "Diodon holocanthus",
  name: "Porcupine Pufferfish",
  price: 3000,
  blurb: "Big eyes, a beak of a mouth and fold-down spines. Puffs up into a spiky ball when scared.",
  facts: ["Inflates into a spiky ball when frightened.", "Crunches shrimp, snails and crabs.", "Friendly: learns who feeds it."],
  speed: 0.55,
  turn: 2.4,
  size: 1.5,
  bioload: 1.6,
  hungerRate: 0.32,
  tempMin: 24,
  tempMax: 28,
  depth: [0.1, 0.7],
  schooling: false,
  curiosity: 1.5,
  finBeat: 5,
  messy: 1.5,
  diet: "pellet",
  lore: "Hovers and steers with little fluttering fins, watching you with big eyes. Its beak crunches shellfish, so shrimp, snails and crabs aren't safe. Scared, it gulps water and swells into a ball of spines.",
  needs: "Salt water (24–28 °C), a big tank, treat pellets, and no shrimp, snails or crabs it could eat.",
  variants: [{ id: "spotted", name: "Spotted" }],
  stock: [1, 1],
  noBreed: "Spawns into open water, where the eggs drift off as plankton: it doesn't breed in a home tank.",
  rare: 0.6,
  predator: { chance: 0.35, snails: true, shrimp: "any" },
  habitat({ crowd }) {
    return crowd > 0.8 ? { need: 0.6, note: "Wants more room: the tank is crowded." } : { need: 1, note: null };
  },
};
