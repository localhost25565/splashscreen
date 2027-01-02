// How the Shop's pets are stocked. Deliveries come at 12 AM and 12 PM in-game (store/stock.ts).
import { SPECIES, SPECIES_IDS, type SpeciesId } from "./species";

export const STORE = {
  /** chance each unsold fish was "sold" while the delivery was away (the rest stay, and the tank is topped up) */
  soldChance: 0.4,
  /** pets per tank [min, max], from each species' `stock` */
  stock: Object.fromEntries(SPECIES_IDS.map((id) => [id, SPECIES[id].stock])) as Record<SpeciesId, [number, number]>,
};

// How the Shop and the Collection sort the animals: as science does, by what they descend from. A branch of the animal
// kingdom (the Shop's aisles), its classes (the filters over a list), and the groups a class is listed in.

/** the branches, and what a player finds there */
export const BRANCHES = [
  { id: "vertebrates", name: "Vertebrates", say: "Fish, Amphibians & Reptiles" },
  { id: "arthropods", name: "Arthropods", say: "Shrimp, Crabs & Insects" },
  { id: "mollusks", name: "Mollusks", say: "Snails, Mussels & Octopuses" },
  { id: "echinoderms", name: "Echinoderms", say: "Sea Stars" },
] as const;
export type BranchId = (typeof BRANCHES)[number]["id"];

/** the classes of each branch, by their everyday names where they have one */
export const CLASSES = [
  { id: "fish", of: "vertebrates", name: "Fish" }, // (Actinopterygii)
  { id: "amphibians", of: "vertebrates", name: "Amphibians" },
  { id: "reptiles", of: "vertebrates", name: "Reptiles" },
  { id: "crustaceans", of: "arthropods", name: "Crustaceans" },
  { id: "insects", of: "arthropods", name: "Insects" },
  { id: "springtails", of: "arthropods", name: "Springtails" }, // (Collembola: six legs, but not insects)
  { id: "gastropods", of: "mollusks", name: "Snails" },
  { id: "bivalves", of: "mollusks", name: "Bivalves" },
  { id: "cephalopods", of: "mollusks", name: "Cephalopods" },
  { id: "seaStars", of: "echinoderms", name: "Sea Stars" },
] as const satisfies readonly { id: string; of: BranchId; name: string }[];
export type ClassId = (typeof CLASSES)[number]["id"];

/** the groups of each class, in the order they are listed (fish: fresh water first) */
export const GROUPS = [
  { id: "starter", of: "fish", name: "Bettas, Guppies & Goldfish" },
  { id: "schooling", of: "fish", name: "Tetras, Barbs & Silver Dollars" },
  { id: "sharks", of: "fish", name: "Sharks & Loaches" },
  { id: "cichlids", of: "fish", name: "Cichlids" },
  { id: "arowanas", of: "fish", name: "Arowanas & Piranhas" },
  { id: "clowns", of: "fish", name: "Clownfish & Damsels" },
  { id: "reefFish", of: "fish", name: "Small Reef Fish" },
  { id: "tangs", of: "fish", name: "Tangs & Moorish Idols" },
  { id: "angels", of: "fish", name: "Angelfish & Butterflyfish" },
  { id: "oddballs", of: "fish", name: "Seahorses & Oddballs" },
  { id: "amphibians", of: "amphibians", name: "Amphibians" },
  { id: "turtles", of: "reptiles", name: "Turtles" },
  { id: "shrimp", of: "crustaceans", name: "Shrimp" },
  { id: "crabs", of: "crustaceans", name: "Crabs, Crayfish & Lobsters" },
  { id: "isopods", of: "crustaceans", name: "Isopods" },
  { id: "ants", of: "insects", name: "Ants" },
  { id: "springtails", of: "springtails", name: "Springtails" },
  { id: "snails", of: "gastropods", name: "Snails" },
  { id: "bivalves", of: "bivalves", name: "Mussels & Oysters" },
  { id: "octopuses", of: "cephalopods", name: "Octopuses" },
  { id: "stars", of: "seaStars", name: "Sea Stars" },
] as const satisfies readonly { id: string; of: ClassId; name: string }[];
export type GroupId = (typeof GROUPS)[number]["id"];

/** the group each species is in (a new species doesn't compile until it has one) */
export const GROUP_OF: Record<SpeciesId, GroupId> = {
  betta: "starter", guppy: "starter", goldfish: "starter",
  tetra: "schooling", glow: "schooling", barb: "schooling", silver: "schooling",
  bala: "sharks", kuhli: "sharks",
  angel: "cichlids", flowerhorn: "cichlids",
  arowana: "arowanas", asianArowana: "arowanas", blackArowana: "arowanas", piranha: "arowanas",
  clown: "clowns", damsel: "clowns",
  gramma: "reefFish", blenny: "reefFish", wrasse: "reefFish", mandarin: "reefFish",
  tang: "tangs", yellowTang: "tangs", idol: "tangs",
  japaneseAngel: "angels", butterfly: "angels",
  seahorse: "oddballs", lionfish: "oddballs", puffer: "oddballs", flounder: "oddballs",
  axolotl: "amphibians", dwarf: "amphibians", dartFrog: "amphibians",
  musk: "turtles",
  cherry: "shrimp", amano: "shrimp", bamboo: "shrimp", vampire: "shrimp", ghost: "shrimp", crystal: "shrimp", lysmata: "shrimp", mantis: "shrimp",
  pompom: "crabs", panther: "crabs", crayfish: "crabs", vampireCrab: "crabs", microCrab: "crabs", enoplometopus: "crabs", scarletHermit: "crabs",
  nerite: "snails", mystery: "snails", ramshorn: "snails", mts: "snails", assassin: "snails", pond: "snails",
  swanMussel: "bivalves", triangleMussel: "bivalves", akoya: "bivalves",
  octopus: "octopuses",
  nardoa: "stars", patiria: "stars",
};

export const classOf = (group: GroupId): ClassId => GROUPS.find((g) => g.id === group)!.of;
export const branchOf = (group: GroupId): BranchId => CLASSES.find((c) => c.id === classOf(group))!.of;

/** The classes of a branch that have something to show, and how many of each: the filters over its list */
export function classCounts(branch: BranchId, groups: readonly GroupId[]): { id: ClassId; name: string; n: number }[] {
  return CLASSES.filter((c) => c.of === branch).map(({ id, name }) => ({ id, name, n: groups.filter((g) => classOf(g) === id).length })).filter((c) => c.n);
}

/** What stands over the parts of a list that has these groups in it: the classes, or the groups where all are of one class */
export function headings(groups: readonly GroupId[]): { id: string; name: string; has(group: GroupId): boolean }[] {
  const classes = CLASSES.filter((c) => groups.some((g) => classOf(g) === c.id));
  if (classes.length > 1) return classes.map(({ id, name }) => ({ id, name, has: (g) => classOf(g) === id }));
  return GROUPS.filter((g) => groups.includes(g.id)).map(({ id, name }) => ({ id, name, has: (g) => g === id }));
}
