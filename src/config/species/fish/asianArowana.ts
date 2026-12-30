// Asian arowana (Southeast Asia): the "dragon fish". A different species and genus from the silver arowana: a deeper
// body, five rows of very large scales, shorter fins set far back and a big rounded tail. Comes in Green, Red Tail
// Golden, Highback Golden, Crossback Golden and the rare Super Red (the id "golden" is the Crossback, from before there
// were other golds).
import type { SpeciesDef } from "#config/species/types";

export const asianArowana: SpeciesDef = {
  id: "asianArowana",
  minTank: "large",
  kind: "fish",
  scientific: "Scleropages formosus",
  name: "Asian Arowana",
  price: 4500,
  blurb: "The dragon fish: a deep-bodied surface cruiser with huge, metallic-rimmed scales and chin barbels.",
  facts: ["Five rows of big scales, each rimmed with color.", "Two chin barbels, held forward like whiskers.", "Fathers carry the eggs and fry in their mouths."],
  speed: 1.25,
  turn: 1.6,
  size: 3,
  bioload: 2.4,
  hungerRate: 0.4,
  tempMin: 24,
  tempMax: 30,
  depth: [0.65, 1],
  schooling: false,
  curiosity: 0.5,
  finBeat: 3,
  rare: 0.2,
  section: "rare",
  lore: "From the blackwater rivers and swamps of Southeast Asia, prized for centuries as a lucky dragon. It glides just under the surface, snatching insects and small fish, and can leap clear of the water, so a lid helps.",
  needs: "Plenty of room, warm water (24–30 °C) and no small fish for tank mates. It likes a lid over the tank.",
  variants: [
    { id: "green", name: "Green", weight: 6 },
    { id: "rtg", name: "Red Tail Golden", extra: 1000, weight: 4 },
    { id: "highback", name: "Highback Golden", extra: 1500, weight: 3 },
    { id: "golden", name: "Crossback Golden", extra: 2500, weight: 2 },
    { id: "red", name: "Super Red", extra: 3000, weight: 1 },
  ],
  stock: [1, 2],
  noBreed: "A mouthbrooder that only spawns in big farm ponds: it doesn't breed in a home tank.",
  habitat({ crowd }) {
    let need = 1, note: string | null = null;
    if (crowd > 0.7) { need = Math.max(0.25, 1 - (crowd - 0.7) * 1.6); note = "Wants more room: arowanas need a roomy tank."; }
    return { need, note };
  },
};
