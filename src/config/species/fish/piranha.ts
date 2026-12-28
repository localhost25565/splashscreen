// Red piranha (red-bellied): a deep-bodied, silver shoaling predator with a red belly and an underbite.
import type { SpeciesDef } from "#config/species/types";

export const piranha: SpeciesDef = {
  id: "piranha",
  minTank: "medium",
  happyTank: "large",
  kind: "fish",
  curiosity: 0.9,
  scientific: "Pygocentrus nattereri",
  name: "Red Piranha",
  price: 2200,
  blurb: "A silver shoaler with a red belly and a jaw full of teeth. Nips at tank mates.",
  facts: ["Red belly and throat on a speckled silver body.", "Shoals: bolder in a group of 4 or more.", "Nips at fish, shrimp and snails."],
  speed: 1.5,
  turn: 2.6,
  size: 1.4,
  bioload: 1.4,
  hungerRate: 0.4,
  tempMin: 24,
  tempMax: 28,
  depth: [0.2, 0.7],
  schooling: true,
  nips: { rate: 0.1, dmg: 4, mood: 10 },
  finBeat: 5,
  rare: 0.35,
  section: "rare",
  lore: "A sleek, strong-jawed shoaler that cruises the middle of the tank in a pack, snapping at anything small or slow. Alone it turns shy and jumpy.",
  needs: "A school of 4 or more piranhas, warm water (24–28 °C) and plenty of room. Keep it away from small, slow or long-finned tank mates.",
  variants: [{ id: "red", name: "Red-Bellied" }],
  stock: [2, 4],
  breeds: { when: "clean", max: 6, need: 2, style: "eggs", eggs: { site: "gravel", look: "patch", color: 0xe6a646, count: [20, 30], hatch: 150, guard: "male" }, brood: [2, 4], grows: 600, chance: 0.12 },
  habitat({ count, crowd }) {
    let need = 1, note: string | null = null;
    if (count.piranha < 2) { need = 0.35; note = "Lonely and jumpy! Piranhas need a school of 4 or more."; }
    else if (count.piranha < 4) { need = 0.7; note = "Wants more piranha friends (4 or more)."; }
    if (crowd > 0.8) { need = Math.min(need, Math.max(0.3, 1 - (crowd - 0.8) * 1.3)); note = "Wants more room: the tank is crowded."; }
    return { need, note };
  },
};
