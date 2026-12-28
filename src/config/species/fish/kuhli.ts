// Kuhli loach: a shy, eel-like bottom dweller.
import type { SpeciesDef } from "#config/species/types";

export const kuhli: SpeciesDef = {
  id: "kuhli",
  minTank: "small",
  happyTank: "medium",
  kind: "fish",
  curiosity: 0.7,
  scientific: "Pangio kuhlii",
  name: "Kuhli Loach",
  price: 700,
  blurb: "Shy striped eel-like bottom dweller. Likes friends.",
  speed: 0.6,
  turn: 3.4,
  size: 1.53,
  bioload: 0.5,
  hungerRate: 0.3,
  tempMin: 24,
  tempMax: 30,
  depth: [0.0, 0.2],
  schooling: false,
  lore: "Slinky night owl that wriggles along the bottom and slips between plants and decor.",
  needs: "Plants to hide in, and 3 or more kuhli loaches for company.",
  variants: [{ id: "banded", name: "Banded" }],
  stock: [2, 5],
  breeds: { when: "clean", max: 10, need: 2, style: "eggs", eggs: { site: "floaters", look: "scatter", color: 0x8fbf5a, count: [8, 12], hatch: 150 }, brood: [1, 3], grows: 480, chance: 0.12 },
  habitat({ count, plants }) {
    let need = 1, note: string | null = null;
    if (count.kuhli < 3) { need -= 0.4; note = "Shy and lonely: wants other kuhli loaches."; }
    if (plants < 1) { need -= 0.25; note ??= "Wants plants to hide in."; }
    return { need, note };
  },
};
