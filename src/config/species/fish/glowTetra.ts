// Glow tetra: a fluorescent, schooling tetra that comes in six glowing colors.
import type { SpeciesDef } from "#config/species/types";

/** The six glow colors: `color` is the main body hex, used by the model. */
export const GLOW_COLORS = [
  { id: "red", name: "Red", color: 0xff2a3a, weight: 3 },
  { id: "blue", name: "Blue", color: 0x2a6bff, weight: 3 },
  { id: "green", name: "Green", color: 0x30ff55, weight: 3 },
  { id: "orange", name: "Orange", color: 0xff8a1c, weight: 3 },
  { id: "purple", name: "Purple", color: 0x9b3dff, weight: 3 },
  { id: "pink", name: "Pink", color: 0xff5db8, weight: 3 },
] as const;

export const glowTetra: SpeciesDef = {
  id: "glow",
  minTank: "small",
  kind: "fish",
  curiosity: 1.0,
  scientific: "Gymnocorymbus ternetzi",
  name: "Glow Tetra",
  price: 600,
  blurb: "A glowing tetra in a bright neon color. Loves to school!",
  speed: 0.8,
  turn: 4.4,
  size: 1.14,
  bioload: 0.5,
  hungerRate: 0.3,
  tempMin: 21,
  tempMax: 27,
  depth: [0.25, 0.75],
  schooling: true,
  lore: "A peaceful, bright tetra that schools close and shines most under a tank light.",
  needs: "A school of 3 or more glow tetras. Any mix of colors schools together.",
  variants: GLOW_COLORS.map((c) => ({ id: c.id, name: c.name, weight: c.weight })),
  stock: [3, 6],
  breeds: { when: "clean", max: 12, need: 2, style: "eggs", eggs: { site: "plants", look: "scatter", color: 0xe0d8b8, count: [10, 16], hatch: 120 }, brood: [2, 4], grows: 420, chance: 0.25 },
  finBeat: 8,
  habitat({ count }) {
    const n = count.glow;
    let need = 1, note: string | null = null;
    if (n < 2) { need = 0.3; note = "Lonely! Glow tetras need a school of 3 or more."; }
    else if (n < 3) { need = 0.65; note = "Wants more glow tetra friends (3 or more)."; }
    return { need, note };
  },
};
