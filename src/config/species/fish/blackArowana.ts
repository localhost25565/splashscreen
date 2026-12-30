// Black arowana (Rio Negro, South America): the silver arowana's close cousin in the same genus, with the same long,
// tapering body and fins, but deep charcoal with dark fins, a more even color and metallic highlights on the scales.
// A little smaller. Looks: Dark Charcoal, Blue Iridescent, Purple Iridescent and the lighter Silver-Grey; each fish is
// a little darker or lighter than the next (its seed, see arowanaDesign).
import type { SpeciesDef } from "#config/species/types";

export const blackArowana: SpeciesDef = {
  id: "blackArowana",
  minTank: "large",
  kind: "fish",
  scientific: "Osteoglossum ferreirai",
  name: "Black Arowana",
  price: 5000,
  blurb: "The silver arowana's dark cousin from the Rio Negro: deep charcoal, with dark fins and metallic highlights.",
  facts: ["Deep charcoal scales flash silver, blue or violet in the light.", "No two are quite the same shade.", "Upturned mouth and two chin barbels, like the silver."],
  speed: 1.3,
  turn: 1.6,
  size: 3.1,
  bioload: 2.2,
  hungerRate: 0.4,
  tempMin: 24,
  tempMax: 30,
  depth: [0.65, 1],
  schooling: false,
  curiosity: 0.55,
  finBeat: 3,
  rare: 0.2,
  section: "rare",
  lore: "From the dark, tea-colored blackwater of the Rio Negro. Rarer and shyer than the silver arowana, it cruises just under the surface watching for insects and small fish, and can leap clear of the water, so a lid helps.",
  needs: "Plenty of room, warm water (24–30 °C) and no small fish for tank mates. It likes a lid over the tank.",
  variants: [
    { id: "charcoal", name: "Dark Charcoal", weight: 6 },
    { id: "blue", name: "Blue Iridescent", extra: 1000, weight: 3 },
    { id: "purple", name: "Purple Iridescent", extra: 1500, weight: 2 },
    { id: "silverGrey", name: "Silver-Grey", weight: 4 },
  ],
  stock: [1, 2],
  noBreed: "A mouthbrooder that only spawns in huge ponds: it doesn't breed in a home tank.",
  habitat({ crowd }) {
    let need = 1, note: string | null = null;
    if (crowd > 0.7) { need = Math.max(0.25, 1 - (crowd - 0.7) * 1.6); note = "Wants more room: arowanas need a roomy tank."; }
    return { need, note };
  },
};
