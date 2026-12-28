// Flowerhorn: a big, bold, hump-headed cichlid hybrid. Territorial: it bullies tank mates.
import type { SpeciesDef } from "#config/species/types";

export const flowerhorn: SpeciesDef = {
  id: "flowerhorn",
  minTank: "medium",
  happyTank: "large",
  kind: "fish",
  scientific: "Cichlid hybrid",
  name: "Flowerhorn",
  price: 3000,
  blurb: "A bold, hump-headed cichlid with flower-like blotches. Bullies its tank mates.",
  facts: ["Big hump on the forehead.", "Flower-like black blotches on bright colors.", "Territorial: best kept alone."],
  speed: 1,
  turn: 2.2,
  size: 1.45,
  bioload: 1.8,
  hungerRate: 0.35,
  tempMin: 25,
  tempMax: 30,
  depth: [0.15, 0.75],
  schooling: false,
  curiosity: 1.2,
  nips: { rate: 0.08, dmg: 4, mood: 10 },
  finBeat: 4,
  rare: 0.3,
  section: "rare",
  lore: "A showy, strong-willed cichlid that follows your hand along the glass. It is very territorial: it chases and nips other fish, and two flowerhorns will fight.",
  needs: "A roomy tank (it is unhappy once the tank is over 65% full), warm water (25–30 °C) and no other flowerhorns. Best with few or no tank mates.",
  variants: [
    { id: "red", name: "Red Dragon", weight: 4 },
    { id: "golden", name: "Golden", extra: 500, weight: 3 },
    { id: "pearl", name: "Pearl", extra: 1200, weight: 1 },
  ],
  stock: [1, 2],
  breeds: { when: "clean", max: 4, need: 2, style: "eggs", eggs: { site: "flat", look: "patch", color: 0xe8b060, count: [20, 30], hatch: 150, guard: "both" }, brood: [1, 3], grows: 600, chance: 0.15 },
  habitat({ count, crowd }) {
    let need = 1, note: string | null = null;
    if (count.flowerhorn > 1) { need = 0.4; note = "Territorial: flowerhorns fight each other."; }
    if (crowd > 0.65) { need = Math.min(need, Math.max(0.25, 1 - (crowd - 0.65) * 1.7)); note = "Wants more room: flowerhorns need a roomy tank."; }
    return { need, note };
  },
};
