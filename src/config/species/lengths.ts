// How big each pet is in real life: what the models are scaled to, who fits the Breeder Box, and the pet profile's
// Size tile. wiki/real-sizes.md lists them all.

import type { Sex, SpeciesId } from "./types";
import { sizeFromSeed } from "./util";

/**
 * A typical grown adult's length in a home aquarium, in cm: nose to tail for fish, shrimp and crayfish (without
 * the feelers), the shell for snails, mussels, the oyster and the turtle, the carapace's width for crabs, arm tip to arm tip for the sea
 * stars and the octopus, claws and all for the reef lobster and the hermit crab (with its snail shell). Each pet is 0.85×–1.15× of this, by its seed (the same spread its model gets).
 */
const ADULT_CM: Record<SpeciesId, number> = {
  betta: 6.5, guppy: 3.5, tetra: 3.5, glow: 5.5, barb: 6, goldfish: 15, kuhli: 9, silver: 15, dwarf: 6, axolotl: 23,
  musk: 11, angel: 15, arowana: 60, asianArowana: 50, blackArowana: 55, piranha: 30, bala: 30, flowerhorn: 30,
  cherry: 3, amano: 5, bamboo: 7, vampire: 13, ghost: 4, crystal: 3,
  pompom: 2, panther: 5, crayfish: 4, vampireCrab: 1.6, microCrab: 1, dartFrog: 4.5,
  nerite: 2.5, mystery: 5, ramshorn: 2.5, mts: 2.5, assassin: 2.5, pond: 2,
  clown: 8, gramma: 7.5, damsel: 8, blenny: 10, tang: 25, butterfly: 18, puffer: 30, seahorse: 15, lionfish: 30,
  wrasse: 10, lysmata: 5, nardoa: 15, patiria: 10, mantis: 10, enoplometopus: 15, flounder: 30,
  yellowTang: 18, idol: 20, japaneseAngel: 15, mandarin: 6, scarletHermit: 3, octopus: 12,
  akoya: 7.5, swanMussel: 12, triangleMussel: 15,
};

/** a typical adult's length in world units (1 = 10 cm): what the models are scaled to */
export const adultLength = (species: SpeciesId) => ADULT_CM[species] / 10;

/** females that grow bigger than the males (guppy females are half as long again), or stay smaller (short-finned bettas) */
const FEMALE_X: Partial<Record<SpeciesId, number>> = { guppy: 1.5, betta: 0.8 };
/** a female's length compared with a male's */
export const femaleLength = (species: SpeciesId) => FEMALE_X[species] ?? 1;

/** this pet's length when fully grown, cm */
export function grownCm(species: SpeciesId, seed: number, sex: Sex | null): number {
  return ADULT_CM[species] * sizeFromSeed(seed) * (sex === "f" ? femaleLength(species) : 1);
}

/** the biggest a pet of this kind gets (the top of the seed spread, a female where they're bigger), cm */
export function biggestCm(species: SpeciesId): number {
  return ADULT_CM[species] * 1.15 * Math.max(1, femaleLength(species));
}

/** "3.4 cm", "15 cm", "1.2 m" */
export function cmText(cm: number): string {
  return cm >= 100 ? `${(cm / 100).toFixed(1)} m` : cm < 10 ? `${cm.toFixed(1)} cm` : `${Math.round(cm)} cm`;
}
