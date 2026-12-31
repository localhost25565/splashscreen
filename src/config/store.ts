// How the Shop's pets are stocked. Times are real minutes.
import { SPECIES, SPECIES_IDS, type SpeciesId, type StoreSection } from "./species";

/** The sections the pets for sale are picked from (store/stock.ts), and the Collection's headings. */
export const STORE_SECTIONS: { id: StoreSection; name: string }[] = [
  { id: "fish", name: "Fish" },
  { id: "invertebrates", name: "Invertebrates" },
  { id: "rare", name: "Rare & Unique" },
  { id: "saltwater", name: "Saltwater" },
];

/** The section a species is in. */
export const sectionOf = (id: SpeciesId): StoreSection => SPECIES[id].section ?? (SPECIES[id].water === "salt" ? "saltwater" : SPECIES[id].kind === "fish" ? "fish" : "invertebrates");

export const STORE = {
  /** tanks get a fresh batch of fish this often */
  restockMinutes: 8,
  /** chance each unsold fish was "sold" while the delivery was away (the rest stay, and the tank is topped up) */
  soldChance: 0.4,
  /** chance a tank is out of stock after a delivery (only when every fish sold)… */
  outOfStockChance: 0.2,
  /** …and how soon an empty / sold-out tank gets its next delivery */
  emptyRestockMinutes: 3,
  /** most species of one section for sale at once; a section with more shows them in turns */
  maxPerShelf: 8,
  /** how often the next species of a full section rotate in */
  rotateMinutes: 20,
  /** pets per tank [min, max], from each species' `stock` */
  stock: Object.fromEntries(SPECIES_IDS.map((id) => [id, SPECIES[id].stock])) as Record<SpeciesId, [number, number]>,
};

/** The Shop page's pet groups (menus/petShop.tsx): the racks of a real aquarium shop, by what the animals are and how they are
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
