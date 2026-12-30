// Dyeing poison dart frog: a small frog of the South American forest floor. It lives on land (entities/pets/species/dartFrog.ts),
// is about by day, and hunts the springtails of the cleanup crew and the workers of an ant colony. Bred in captivity it is not poisonous: wild ones get
// their poison from the ants and mites they eat.
import type { SpeciesDef } from "#config/species/types";

export const dartFrog: SpeciesDef = {
  id: "dartFrog",
  kind: "frog",
  scientific: "Dendrobates tinctorius",
  name: "Poison Dart Frog",
  price: 2500,
  blurb: "A jewel-bright frog that walks the forest floor by day, hunting springtails and ants.",
  facts: ["Hunts springtails and ants: add a culture first and let it grow.", "Needs warm, humid air: a lid, a Mister or a Fogger, and a heater in a cool room.", "A poor swimmer: it needs mostly dry land.", "Bred in captivity, it isn't poisonous."],
  speed: 0.3,
  turn: 4,
  size: 0.5,
  bioload: 0.5,
  hungerRate: 0.08,
  tempMin: 22,
  tempMax: 27,
  depth: [0, 0],
  schooling: false,
  lore: "A bold little daytime hunter. It walks and hops about the floor, climbs stones and wood, taps a toe when it spots something and snaps it up with a flick of its tongue.",
  needs: "Dry land, warm and very humid air, and springtails or ants to hunt.",
  variants: [
    { id: "azureus", name: "Azure" },
    { id: "citronella", name: "Citronella", extra: 500 },
    { id: "cobalt", name: "Cobalt", extra: 300 },
  ],
  minTank: "small",
  happyTank: "small",
  stock: [1, 3],
  section: "rare",
  land: true,
  climate: { humidity: 70, warmth: true },
  prey: "insects",
  noBreed: "Dart frogs lay eggs on land and carry each tadpole to its own pool: they don't breed here yet.",
  habitat({ land, humidity, plants }) {
    if (land < 0.008) return { need: 0.3, note: "Drowning: it needs dry land." };
    if (humidity < 70) return { need: 0.4, note: "The air is far too dry: it likes it very humid." };
    if (humidity < 80) return { need: 0.75, note: "Wants damper air." };
    if (land < 0.3) return { need: 0.7, note: "Wants more dry land: it's a poor swimmer." };
    if (!plants) return { need: 0.8, note: "Wants plants to hide among." };
    return { need: 1, note: null };
  },
};
