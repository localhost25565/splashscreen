// What a keeper wants to know about each pet at a glance: how hard it is to keep, how it gets on with others, what it
// eats and how easy it is to buy in real life. Shown in the Care guide on a pet's profile. These are words only: the rules themselves are in the species files
// and interactions.ts, and what is written here has to agree with them.

import type { SpeciesId } from "./types";

/** how much a species asks of its keeper */
export type CareLevel = "Easy" | "Moderate" | "Hard" | "Expert";
/** how it treats its tank mates */
export type Temperament = "Peaceful" | "Semi-Aggressive" | "Aggressive";
/** what kind of eater it is in the wild */
export type DietKind = "Herbivore" | "Omnivore" | "Carnivore" | "Filter Feeder";

/**
 * How easy it is to buy one in real life. This is the real pet trade, not the game's Shop: what the store brings
 * in, and how often, is each species' `rare`, `stock` and `price`. A Hitchhiker comes along on plants by itself.
 */
export type Availability = "Widely Sold" | "Specialist Stores" | "Hard to Find" | "Restricted" | "Hitchhiker";

/** each one: the word, and a few more that say why (kept short: they go on a small tile) */
export interface CareFacts {
  difficulty: [CareLevel, string];
  temper: [Temperament, string];
  eats: [DietKind, string];
  trade: [Availability, string];
}

export const CARE: Record<SpeciesId, CareFacts> = {
  // freshwater fish, and the frog, axolotl and turtle
  betta: { difficulty: ["Easy", "Hardy, even in a small tank."], temper: ["Aggressive", "Chases fish and fights rivals."], eats: ["Carnivore", "Insects and larvae."], trade: ["Widely Sold", "In almost every pet store."] },
  guppy: { difficulty: ["Easy", "Hardy, but breeds fast."], temper: ["Peaceful", "Playful with everyone."], eats: ["Omnivore", "Algae and tiny insects."], trade: ["Widely Sold", "In almost every pet store."] },
  tetra: { difficulty: ["Easy", "Hardy once it has a school."], temper: ["Peaceful", "Keep 3 or more together."], eats: ["Omnivore", "Tiny insects and algae."], trade: ["Widely Sold", "In almost every pet store."] },
  glow: { difficulty: ["Easy", "Hardy once it has a school."], temper: ["Peaceful", "Keep 3 or more together."], eats: ["Omnivore", "Tiny insects and algae."], trade: ["Widely Sold", "In the US, but banned in the EU."] },
  barb: { difficulty: ["Easy", "Hardy, best in a big school."], temper: ["Semi-Aggressive", "Nips slow, long-finned fish."], eats: ["Omnivore", "Insects, worms and algae."], trade: ["Widely Sold", "In almost every pet store."] },
  goldfish: { difficulty: ["Moderate", "Messy: needs lots of room."], temper: ["Peaceful", "But eats small shrimp and fry."], eats: ["Omnivore", "Plants, insects and leftovers."], trade: ["Widely Sold", "In almost every pet store."] },
  kuhli: { difficulty: ["Moderate", "Shy: needs cover and company."], temper: ["Peaceful", "Keep 3 or more together."], eats: ["Omnivore", "Worms, larvae and leftovers."], trade: ["Widely Sold", "In most fish stores."] },
  dwarf: { difficulty: ["Moderate", "Nearsighted: slow to find food."], temper: ["Peaceful", "Keep 2 or more together."], eats: ["Carnivore", "Worms and larvae."], trade: ["Widely Sold", "In most fish stores."] },
  axolotl: { difficulty: ["Moderate", "Needs cool water all year."], temper: ["Peaceful", "But eats small shrimp and fry."], eats: ["Carnivore", "Worms, shrimp and fry."], trade: ["Specialist Stores", "Captive-bred, banned in some states."] },
  musk: { difficulty: ["Moderate", "Hardy, but lives for decades."], temper: ["Semi-Aggressive", "Shy, but eats snails and shrimp."], eats: ["Omnivore", "Snails, insects and some plants."], trade: ["Specialist Stores", "Captive-bred, from reptile stores."] },
  silver: { difficulty: ["Moderate", "Hardy, but needs a big tank."], temper: ["Peaceful", "Keep 3 or more together."], eats: ["Herbivore", "Leaves: it nibbles your plants."], trade: ["Widely Sold", "In most fish stores."] },
  angel: { difficulty: ["Moderate", "Needs height and warm water."], temper: ["Semi-Aggressive", "Calm, but eats tiny fish."], eats: ["Omnivore", "Small prey and some greens."], trade: ["Widely Sold", "In most fish stores."] },
  arowana: { difficulty: ["Hard", "Grows huge, and it jumps."], temper: ["Semi-Aggressive", "Shy, but hunts small fish."], eats: ["Carnivore", "Insects and small fish."], trade: ["Specialist Stores", "Sold young, by big-fish sellers."] },
  blackArowana: { difficulty: ["Hard", "Grows huge, and it jumps."], temper: ["Semi-Aggressive", "Shy, but hunts small fish."], eats: ["Carnivore", "Insects and small fish."], trade: ["Hard to Find", "Few come in, and they cost a lot."] },
  asianArowana: { difficulty: ["Hard", "Grows huge, and it jumps."], temper: ["Semi-Aggressive", "Hunts small fish."], eats: ["Carnivore", "Insects and small fish."], trade: ["Restricted", "Needs permits, banned in the US."] },
  piranha: { difficulty: ["Hard", "Needs a pack and a big tank."], temper: ["Aggressive", "Hunts small and slow fish."], eats: ["Omnivore", "Fish, insects and some plants."], trade: ["Specialist Stores", "Banned in many US states."] },
  bala: { difficulty: ["Moderate", "Hardy, but needs a big tank."], temper: ["Peaceful", "Jumpy, and may eat tiny fish."], eats: ["Omnivore", "Insects, larvae and algae."], trade: ["Widely Sold", "In most fish stores."] },
  flowerhorn: { difficulty: ["Moderate", "Hardy, but needs lots of room."], temper: ["Aggressive", "Bullies its tank mates."], eats: ["Omnivore", "Meaty foods and some greens."], trade: ["Specialist Stores", "A hybrid, from cichlid breeders."] },

  // freshwater shrimp
  cherry: { difficulty: ["Easy", "Hardy: a good first shrimp."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Omnivore", "Algae, film and leftovers."], trade: ["Widely Sold", "In most fish stores."] },
  amano: { difficulty: ["Easy", "Hardy, with algae to eat."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Omnivore", "Algae and leftovers."], trade: ["Widely Sold", "In most fish stores."] },
  bamboo: { difficulty: ["Moderate", "Needs food drifting by."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Filter Feeder", "Fine bits caught in its fans."], trade: ["Specialist Stores", "Wild-caught, comes in now and then."] },
  vampire: { difficulty: ["Moderate", "Needs food drifting by."], temper: ["Peaceful", "A gentle giant."], eats: ["Filter Feeder", "Fine bits caught in its fans."], trade: ["Specialist Stores", "Wild-caught in West Africa."] },
  ghost: { difficulty: ["Easy", "Hardy, lives on leftovers."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Omnivore", "Leftovers and algae."], trade: ["Widely Sold", "Often sold as food for big fish."] },
  crystal: { difficulty: ["Hard", "Needs spotless, mild water."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Omnivore", "Algae, film and leftovers."], trade: ["Specialist Stores", "From shrimp breeders."] },

  // snails
  nerite: { difficulty: ["Easy", "Hardy, and never overruns a tank."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Herbivore", "Algae off the glass and decor."], trade: ["Widely Sold", "In most fish stores."] },
  mystery: { difficulty: ["Easy", "Hardy, with room to roam."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Omnivore", "Algae and leftovers."], trade: ["Widely Sold", "In most fish stores."] },
  ramshorn: { difficulty: ["Easy", "Hardy, but multiplies if overfed."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Omnivore", "Algae, old leaves and leftovers."], trade: ["Widely Sold", "Or arrives free on new plants."] },
  mts: { difficulty: ["Easy", "Hardy, but multiplies if overfed."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Omnivore", "Algae and leftovers in the gravel."], trade: ["Widely Sold", "Or arrives free on new plants."] },
  assassin: { difficulty: ["Easy", "Hardy, with snails to hunt."], temper: ["Semi-Aggressive", "Hunts pest snails only."], eats: ["Carnivore", "Pest snails."], trade: ["Widely Sold", "In most fish stores."] },
  pond: { difficulty: ["Easy", "Hardy, but multiplies if overfed."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Omnivore", "Algae and waste."], trade: ["Hitchhiker", "Seldom sold: rides in on plants."] },

  // crabs and crayfish
  pompom: { difficulty: ["Moderate", "Tiny: needs the right company."], temper: ["Semi-Aggressive", "Grabs fry and tiny shrimp."], eats: ["Omnivore", "Fine bits, leftovers and fry."], trade: ["Specialist Stores", "Mostly online, often sold out."] },
  vampireCrab: { difficulty: ["Moderate", "Needs a shore: land, water and damp air."], temper: ["Semi-Aggressive", "Males squabble; may catch baby shrimp."], eats: ["Omnivore", "Fine bits, leftovers and small creatures."], trade: ["Specialist Stores", "Popular for paludariums."] },
  dartFrog: { difficulty: ["Moderate", "Needs warm, very humid air and live food."], temper: ["Peaceful", "Harmless to tank mates."], eats: ["Carnivore", "Hunts the springtails and ants in the tank."], trade: ["Specialist Stores", "Captive-bred, from frog breeders."] },
  microCrab: { difficulty: ["Moderate", "Tiny and shy: needs a calm, planted tank."], temper: ["Peaceful", "Bothers nobody."], eats: ["Omnivore", "Fine crumbs and film."], trade: ["Specialist Stores", "Turns up now and then."] },
  panther: { difficulty: ["Moderate", "Hardy, but best kept alone."], temper: ["Aggressive", "Hunts snails, shrimp and slow fish."], eats: ["Omnivore", "Snails, shrimp, fish and plants."], trade: ["Specialist Stores", "Sold online, endangered in the wild."] },
  crayfish: { difficulty: ["Easy", "Hardy, with a place to hide."], temper: ["Semi-Aggressive", "May nip slow, long-finned fish."], eats: ["Omnivore", "Leftovers, plants and small prey."], trade: ["Specialist Stores", "From shrimp and crayfish sellers."] },

  // freshwater mussels
  swanMussel: { difficulty: ["Hard", "Needs cool, clean, calm water."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Filter Feeder", "Fine bits sieved from the water."], trade: ["Specialist Stores", "Sold for ponds, mostly in Europe."] },
  triangleMussel: { difficulty: ["Hard", "Needs warm, clean, calm water."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Filter Feeder", "Fine bits sieved from the water."], trade: ["Hard to Find", "Lives on pearl farms, not in stores."] },

  // saltwater
  clown: { difficulty: ["Easy", "A good first saltwater fish."], temper: ["Peaceful", "Stays close to its anemone."], eats: ["Omnivore", "Plankton and algae."], trade: ["Widely Sold", "Captive-bred, in most reef stores."] },
  gramma: { difficulty: ["Easy", "Hardy, with a cave to hide in."], temper: ["Peaceful", "Keeps to its cave."], eats: ["Carnivore", "Plankton and tiny shrimp."], trade: ["Widely Sold", "In most reef stores."] },
  damsel: { difficulty: ["Easy", "One of the hardiest reef fish."], temper: ["Semi-Aggressive", "Chases smaller fish off its patch."], eats: ["Omnivore", "Plankton and algae."], trade: ["Widely Sold", "In most reef stores."] },
  blenny: { difficulty: ["Easy", "Hardy, with rock to perch on."], temper: ["Peaceful", "Watches everything go by."], eats: ["Herbivore", "Algae off the rock."], trade: ["Widely Sold", "In most reef stores."] },
  mandarin: { difficulty: ["Expert", "Goes hungry without live rock."], temper: ["Peaceful", "Too slow for pushy fish."], eats: ["Carnivore", "Copepods living in the rock."], trade: ["Widely Sold", "In most reef stores."] },
  wrasse: { difficulty: ["Hard", "Goes hungry without fish to clean."], temper: ["Peaceful", "Even hunters let it in."], eats: ["Carnivore", "Parasites and dead skin off fish."], trade: ["Widely Sold", "But best left on the reef."] },
  lysmata: { difficulty: ["Moderate", "Touchy about salt swings."], temper: ["Peaceful", "Cleans the other fish."], eats: ["Omnivore", "Parasites and leftovers."], trade: ["Widely Sold", "In most reef stores."] },
  scarletHermit: { difficulty: ["Easy", "Hardy, with algae to graze."], temper: ["Peaceful", "Fine with fish and other crabs."], eats: ["Omnivore", "Algae and leftovers."], trade: ["Widely Sold", "In most reef stores."] },
  seahorse: { difficulty: ["Hard", "A slow eater and a poor swimmer."], temper: ["Peaceful", "Needs calm, slow company."], eats: ["Carnivore", "Tiny shrimp."], trade: ["Specialist Stores", "Captive-bred, in controlled trade."] },
  butterfly: { difficulty: ["Moderate", "Needs a big tank and live rock."], temper: ["Peaceful", "But too quick for seahorses."], eats: ["Carnivore", "Worms and tiny shrimp in the rock."], trade: ["Specialist Stores", "Wild-caught, often sold out."] },
  japaneseAngel: { difficulty: ["Hard", "Needs cooler water and live rock."], temper: ["Semi-Aggressive", "Won't share with a dwarf angel."], eats: ["Omnivore", "Algae and tiny life in the rock."], trade: ["Hard to Find", "Prized, and very expensive."] },
  tang: { difficulty: ["Moderate", "Shy, and needs a big tank."], temper: ["Semi-Aggressive", "Pushy at mealtimes."], eats: ["Omnivore", "Algae and plankton."], trade: ["Widely Sold", "In most reef stores."] },
  yellowTang: { difficulty: ["Moderate", "Needs a big tank and algae."], temper: ["Semi-Aggressive", "Chases other tangs."], eats: ["Herbivore", "Algae and Caulerpa."], trade: ["Specialist Stores", "Scarcer since Hawaii's fishing ban."] },
  idol: { difficulty: ["Expert", "Frets in a small or dirty tank."], temper: ["Peaceful", "Glides about on its own."], eats: ["Omnivore", "Sponges and algae."], trade: ["Specialist Stores", "Wild-caught, and few survive."] },
  nardoa: { difficulty: ["Hard", "Hates any swing in its water."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Omnivore", "Film off the rock and glass."], trade: ["Hard to Find", "Seldom seen in the trade."] },
  patiria: { difficulty: ["Moderate", "Needs cooler, steady water."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Omnivore", "Film, algae and scraps."], trade: ["Hard to Find", "Hardly ever in the trade."] },
  puffer: { difficulty: ["Hard", "Grows big and needs a big tank."], temper: ["Semi-Aggressive", "Crunches shrimp, snails and crabs."], eats: ["Carnivore", "Shellfish."], trade: ["Widely Sold", "In most reef stores."] },
  lionfish: { difficulty: ["Moderate", "Venomous, and needs a big tank."], temper: ["Semi-Aggressive", "Swallows small fish and shrimp."], eats: ["Carnivore", "Small fish and shrimp."], trade: ["Widely Sold", "In most reef stores."] },
  flounder: { difficulty: ["Hard", "Needs a big tank with open sand."], temper: ["Semi-Aggressive", "Snaps up small fish and shrimp."], eats: ["Carnivore", "Small fish and shrimp."], trade: ["Specialist Stores", "Comes in now and then."] },
  mantis: { difficulty: ["Hard", "Needs a tank of its own."], temper: ["Aggressive", "Smashes snails and shrimp."], eats: ["Carnivore", "Snails, shrimp and slow fish."], trade: ["Specialist Stores", "Comes in now and then."] },
  enoplometopus: { difficulty: ["Moderate", "Needs a tank of its own."], temper: ["Aggressive", "Hunts snails, shrimp and slow fish."], eats: ["Carnivore", "Snails, shrimp and slow fish."], trade: ["Specialist Stores", "Comes in now and then."] },
  octopus: { difficulty: ["Expert", "Escapes, and needs very clean water."], temper: ["Aggressive", "Hunts crabs, snails and shrimp."], eats: ["Carnivore", "Crabs, snails and shrimp."], trade: ["Hard to Find", "Rarely in stock, often mislabeled."] },
  akoya: { difficulty: ["Hard", "Needs clean, calm, steady water."], temper: ["Peaceful", "Harmless to everyone."], eats: ["Filter Feeder", "Fine bits sieved from the water."], trade: ["Hard to Find", "Lives on pearl farms, not in stores."] },
};
