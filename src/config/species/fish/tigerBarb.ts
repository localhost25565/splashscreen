// Tiger barb: a fast, stripy, nippy little shoaler.
import type { SpeciesDef } from "#config/species/types";

export const barb: SpeciesDef = {
  id: "barb",
  minTank: "small",
  happyTank: "medium",
  kind: "fish",
  curiosity: 1.2,
  scientific: "Puntigrus tetrazona",
  name: "Tiger Barb",
  price: 600,
  blurb: "Bold black stripes on gold. Zippy, and a bit of a fin nipper.",
  speed: 1.05,
  turn: 4.4,
  size: 1.14,
  bioload: 0.6,
  hungerRate: 0.33,
  tempMin: 22,
  tempMax: 27,
  depth: [0.2, 0.75],
  schooling: true,
  nips: { rate: 0.12, dmg: 3, mood: 9 },
  lore: "Energetic shoaler that darts about in a stripy gang. Kept alone or in a small group it nips the fins of slower fish.",
  needs: "A school of 5 or more tiger barbs. Keep them away from long-finned, slow fish.",
  variants: [{ id: "classic", name: "Striped" }],
  stock: [3, 6],
  breeds: { when: "clean", max: 10, need: 2, style: "eggs", eggs: { site: "plants", look: "scatter", color: 0xe6c890, count: [12, 18], hatch: 120 }, brood: [2, 5], grows: 420 },
  finBeat: 7,
  habitat({ count }) {
    let need = 1, note: string | null = null;
    if (count.barb < 3) { need = 0.35; note = "Lonely and nippy! Tiger barbs need a school of 5 or more."; }
    else if (count.barb < 5) { need = 0.7; note = "Wants more barb friends (5 or more)."; }
    return { need, note };
  },
};
