// Black arowana (Rio Negro, South America): the silver arowana's close cousin in the same genus, with the same long,
// tapering body and fins, but blue-gray with a dark back and dark fins edged in yellow-orange. A little smaller.
import type { SpeciesDef } from "#config/species/types";

export const blackArowana: SpeciesDef = {
  id: "blackArowana",
  minTank: "large",
  kind: "fish",
  scientific: "Osteoglossum ferreirai",
  name: "Black Arowana",
  price: 5000,
  blurb: "The silver arowana's dark cousin from the Rio Negro: blue-gray, with dark fins edged in orange.",
  facts: ["Young ones are jet black with a yellow stripe", "Grows into a blue-gray adult with orange-edged fins", "Upturned mouth and two chin barbels, like the silver"],
  speed: 1.2,
  turn: 2.2,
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
    { id: "black", name: "Black", weight: 1 },
  ],
  stock: [1, 2],
  noBreed: "A mouthbrooder that only spawns in huge ponds: it doesn't breed in a home tank.",
  habitat({ crowd }) {
    let need = 1, note: string | null = null;
    if (crowd > 0.7) { need = Math.max(0.25, 1 - (crowd - 0.7) * 1.6); note = "Wants more room: arowanas need a roomy tank"; }
    return { need, note };
  },
};
