// Silver arowana (South America): a long, tapering surface hunter with an upturned mouth and chin barbels.
// The green, golden and red arowanas are a different species from Asia: see asianArowana.ts.
import type { SpeciesDef } from "#config/species/types";

export const arowana: SpeciesDef = {
  id: "arowana",
  minTank: "large",
  kind: "fish",
  scientific: "Osteoglossum bicirrhosum",
  name: "Silver Arowana",
  price: 3500,
  blurb: "A long, silver surface cruiser from the Amazon, with big scales and chin barbels.",
  facts: ["Upturned mouth for snatching things at the surface", "Two barbels on the chin feel for prey", "Big, mirror-like scales"],
  speed: 1.2,
  turn: 2.2,
  size: 3.3,
  bioload: 2.4,
  hungerRate: 0.4,
  tempMin: 24,
  tempMax: 30,
  depth: [0.65, 1],
  schooling: false,
  curiosity: 0.6,
  finBeat: 3,
  rare: 0.3,
  section: "rare",
  lore: "A big, shy predator from the flooded forests of the Amazon that patrols just under the surface, watching for insects and small fish. Anything that fits in its mouth is food, and it can leap clear of the water, so a lid helps.",
  needs: "Plenty of room, warm water (24–30 °C) and no small fish for tank mates. It likes a lid over the tank.",
  variants: [
    { id: "silver", name: "Silver", weight: 1 },
  ],
  stock: [1, 2],
  noBreed: "A mouthbrooder that only spawns in huge ponds: it doesn't breed in a home tank.",
  habitat({ crowd }) {
    let need = 1, note: string | null = null;
    if (crowd > 0.7) { need = Math.max(0.25, 1 - (crowd - 0.7) * 1.6); note = "Wants more room: arowanas need a roomy tank"; }
    return { need, note };
  },
};
