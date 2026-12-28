// Peacock mantis shrimp: a bright green smasher with leopard-spotted shoulders, orange legs and feeler paddles, and
// swiveling eyes. It digs in under live rock and punches open snails and shrimp (and grabs slow fish) now and then.
import type { SpeciesDef } from "#config/species/types";

export const mantis: SpeciesDef = {
  lore: "Watches everything with eyes that swivel on their own, then smashes open snails and shrimp with a punch as fast as a bullet. Its clubs can crack the glass!",
  needs: "Salt water (24–28 °C), live rock to dig in under, and a tank of its own: it eats snails and shrimp, grabs slow fish and fights other mantis shrimp.",
  id: "mantis", kind: "shrimp", water: "salt", scientific: "Odontodactylus scyllarus", name: "Peacock Mantis Shrimp", price: 3500,
  minTank: "medium",
  blurb: "A rainbow-bright smasher with swiveling eyes. Punches open snails and shrimp, and grabs slow fish.",
  facts: ["Punches as fast as a bullet.", "Eats snails, shrimp and slow fish.", "Eyes swivel on their own."],
  speed: 0.9, turn: 4, size: 1.1, bioload: 0.6, hungerRate: 0.11, tempMin: 24, tempMax: 28, depth: [0, 0], schooling: false,
  variants: [{ id: "peacock", name: "Peacock" }],
  stock: [1, 1],
  noBreed: "Its larvae drift as plankton for months: it doesn't breed in a home tank.",
  rare: 0.5,
  rideable: true,
  // it doesn't climb glass: it walks the sand and makes short swims, paddling hard with its swimmerets
  crawl: { speed: 0.2, turn: 4, climb: 0, hop: 0.14, tidy: 0.0008, graze: 0.05 },
  predator: { chance: 0.45, snails: true, shrimp: "any", fish: "slow", verb: "smashed" },
  habitat({ rock, count }) {
    let need = 1, note: string | null = null;
    if (rock < 1) { need = 0.7; note = "Wants live rock to dig in under."; }
    if (count.mantis > 1) { need = Math.min(need, 0.45); note = "Fights the other mantis shrimp."; }
    return { need, note };
  },
};
