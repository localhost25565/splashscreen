// How the Shop's pets are stocked. Deliveries come at 12 AM and 12 PM in-game (store/stock.ts).
import { SPECIES, SPECIES_IDS, type SpeciesId } from "./species";

export const STORE = {
  /** chance each unsold fish was "sold" while the delivery was away (the rest stay, and the tank is topped up) */
  soldChance: 0.4,
  /** pets per tank [min, max], from each species' `stock` */
  stock: Object.fromEntries(SPECIES_IDS.map((id) => [id, SPECIES[id].stock])) as Record<SpeciesId, [number, number]>,
};

/** The Collection's pet groups, which the Shop's aisles are made of (PET_AISLES): the racks of a real aquarium shop, by what the animals are and how they are
 *  kept, fresh water first. In the order they are listed. */
export const AISLES = [
  { id: "starter", water: "fresh", name: "Bettas, Guppies & Goldfish" },
  { id: "schooling", water: "fresh", name: "Tetras, Barbs & Silver Dollars" },
  { id: "sharks", water: "fresh", name: "Sharks & Loaches" },
  { id: "cichlids", water: "fresh", name: "Cichlids" },
  { id: "arowanas", water: "fresh", name: "Arowanas & Piranhas" },
  { id: "shrimp", water: "fresh", name: "Shrimp" },
  { id: "crabs", water: "fresh", name: "Crabs & Crayfish" },
  { id: "snails", water: "fresh", name: "Snails & Mussels" },
  { id: "herps", water: "fresh", name: "Turtles & Amphibians" },
  { id: "clowns", water: "salt", name: "Clownfish & Damsels" },
  { id: "reefFish", water: "salt", name: "Small Reef Fish" },
  { id: "tangs", water: "salt", name: "Tangs & Moorish Idols" },
  { id: "angels", water: "salt", name: "Angelfish & Butterflyfish" },
  { id: "oddballs", water: "salt", name: "Seahorses & Oddballs" },
  { id: "crustaceans", water: "salt", name: "Shrimp, Crabs & Lobsters" },
  { id: "stars", water: "salt", name: "Sea Stars, Oysters & Octopuses" },
] as const;
export type AisleId = (typeof AISLES)[number]["id"];

/** the group each species is in (a new species doesn't compile until it has one) */
export const AISLE_OF: Record<SpeciesId, AisleId> = {
  betta: "starter", guppy: "starter", goldfish: "starter",
  tetra: "schooling", glow: "schooling", barb: "schooling", silver: "schooling",
  bala: "sharks", kuhli: "sharks",
  angel: "cichlids", flowerhorn: "cichlids",
  arowana: "arowanas", asianArowana: "arowanas", blackArowana: "arowanas", piranha: "arowanas",
  cherry: "shrimp", amano: "shrimp", bamboo: "shrimp", vampire: "shrimp", ghost: "shrimp", crystal: "shrimp",
  pompom: "crabs", panther: "crabs", crayfish: "crabs", vampireCrab: "crabs", microCrab: "crabs",
  nerite: "snails", mystery: "snails", ramshorn: "snails", mts: "snails", assassin: "snails", pond: "snails", swanMussel: "snails", triangleMussel: "snails",
  musk: "herps", axolotl: "herps", dwarf: "herps", dartFrog: "herps",
  clown: "clowns", damsel: "clowns",
  gramma: "reefFish", blenny: "reefFish", wrasse: "reefFish", mandarin: "reefFish",
  tang: "tangs", yellowTang: "tangs", idol: "tangs",
  japaneseAngel: "angels", butterfly: "angels",
  seahorse: "oddballs", lionfish: "oddballs", puffer: "oddballs", flounder: "oddballs",
  lysmata: "crustaceans", mantis: "crustaceans", enoplometopus: "crustaceans", scarletHermit: "crustaceans",
  nardoa: "stars", patiria: "stars", akoya: "stars", octopus: "stars",
};

/** The Shop's pet aisles (menus/shop.tsx), fresh water first, each made of one or more of the groups above */
export const PET_AISLES = [
  { id: "fish", water: "fresh", name: "Fish", of: ["starter", "schooling", "sharks", "cichlids", "arowanas"] },
  { id: "shrimp", water: "fresh", name: "Shrimp", of: ["shrimp"] },
  { id: "crabs", water: "fresh", name: "Crabs & Crayfish", of: ["crabs"] },
  { id: "snails", water: "fresh", name: "Snails & Mussels", of: ["snails"] },
  { id: "herps", water: "fresh", name: "Turtles & Amphibians", of: ["herps"] },
  { id: "saltFish", water: "salt", name: "Reef Fish", of: ["clowns", "reefFish", "tangs", "angels", "oddballs"] },
  { id: "saltCrabs", water: "salt", name: "Shrimp, Crabs & Lobsters", of: ["crustaceans"] },
  { id: "stars", water: "salt", name: "Sea Stars, Oysters & Octopuses", of: ["stars"] },
] as const satisfies readonly { id: string; water: "fresh" | "salt"; name: string; of: readonly AisleId[] }[];
export type PetAisleId = (typeof PET_AISLES)[number]["id"];
