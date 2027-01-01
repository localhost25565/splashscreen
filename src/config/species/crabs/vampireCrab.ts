import type { SpeciesDef } from "#config/species/types";

export const vampireCrab: SpeciesDef = {
  lore: "A small land crab with glowing yellow eyes. It walks the shore, climbs stones and wood, and dips into the shallows to wet its gills.",
  needs: "Dry land and water, humid air (put the lid on) and a few hiding places.",
  id: "vampireCrab", kind: "shrimp", scientific: "Geosesarma dennerle", name: "Vampire Crab", price: 900,
  minTank: "small", happyTank: "small",
  blurb: "A purple land crab with yellow eyes, for a tank with a shore.",
  facts: ["Needs land and water: it drowns with nowhere to climb out.", "Likes humid air. Keep the lid on, or run a Mister.", "Digs a burrow in bare soil or sand above the water, one lump at a time.", "Females carry their young under them until they're tiny crabs."],
  speed: 0.4, turn: 4, size: 0.25, bioload: 0.25, hungerRate: 0.08, tempMin: 22, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [{ id: "violet", name: "Violet" }],
  stock: [2, 4],
  land: true,
  climate: { humidity: 65, pool: true },
  crawl: { speed: 0.11, turn: 5, climb: 0, hop: 0, tidy: 0.001, graze: 0.06, bask: true, sideways: true, digs: true },
  predator: { chance: 0.12, shrimp: "baby" },
  breeds: { when: "clean", max: 8, need: 2, style: "berried", berry: 0xd9a24a, gestation: 420, brood: [2, 4], grows: 600, born: 0.25, chance: 0.15, clean: 70 },
  habitat({ land, water, humidity, plants }) {
    if (land < 0.008) return { need: 0.3, note: "Drowning: it needs dry land to climb out on." };
    if (water < 0.03) return { need: 0.4, note: "Drying out: it needs water to dip into." };
    if (humidity < 75) return { need: 0.6, note: "The air is too dry: it likes it humid." };
    if (land < 0.2) return { need: 0.8, note: "Wants more dry land." };
    if (!plants) return { need: 0.85, note: "Wants plants to hide among." };
    return { need: 1, note: null };
  },
};
