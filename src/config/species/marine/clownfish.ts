// Ocellaris clownfish: a small orange reef fish with three white bands edged in black. It lives in an anemone.
import type { SpeciesDef } from "#config/species/types";

export const clown: SpeciesDef = {
  id: "clown",
  kind: "fish",
  water: "salt",
  minTank: "small",
  scientific: "Amphiprion ocellaris",
  name: "Ocellaris Clownfish",
  price: 1600,
  blurb: "Orange with three white bands. Nestles into an anemone and never gets stung.",
  facts: ["Bright orange, three white bands edged in black.", "Hosts in a bubble-tip anemone.", "Waddles as it swims."],
  speed: 0.65,
  turn: 3.4,
  size: 0.85,
  bioload: 0.6,
  hungerRate: 0.28,
  tempMin: 24,
  tempMax: 28,
  depth: [0.15, 0.6],
  schooling: false,
  curiosity: 1.2,
  finBeat: 6.5,
  lore: "Stays close to home: it wriggles into its anemone, whose sting it is coated against, and darts out to grab food.",
  needs: "Salt water (24–28 °C) and, to be really happy, a bubble-tip anemone to host in.",
  variants: [
    { id: "orange", name: "Orange", weight: 6 },
    { id: "black", name: "Black", extra: 400, weight: 2 },
    { id: "snowflake", name: "Snowflake", extra: 900, weight: 1 },
  ],
  stock: [2, 4],
  breeds: { when: "clean", max: 4, need: 2, style: "eggs", pair: "any", eggs: { site: "anemone", look: "patch", tall: 2.1, color: 0xf08a3a, count: [24, 36], hatch: 150, guard: "both" }, brood: [2, 4], grows: 480, chance: 0.2 },
  habitat({ anemones, rock }) {
    if (anemones > 0) return { need: 1, note: null };
    return { need: rock > 0 ? 0.8 : 0.7, note: "Wants an anemone to host in." };
  },
};
