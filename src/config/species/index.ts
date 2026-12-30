// The species registry: every pet the game knows, plus helpers that work for any species' looks.
//
// Adding a pet: write its data file (fish/, shrimp/, snails/, crabs/, bivalves/ or marine/), add its id to SpeciesId in types.ts and list it
// below. TypeScript then points at what else is missing (a model in src/models, and, if it behaves differently
// from its kind, a class in src/entities/pets/species). See "Adding a new pet" in wiki.md.
import { MathUtils } from "three";
import type { LookCodec, Sex, SpeciesDef, SpeciesId } from "./types";
import type { TankSize } from "#config/tank";
import type { WaterKind } from "#config/water";
import { BETTA_BANDS, BETTA_PATTERNS, BETTA_TAILS, bettaVariant, colorsFor, parseBetta, type BettaLook } from "./fish/betta";
import { GUPPY_COLORS, GUPPY_PATTERNS, GUPPY_SEXES, GUPPY_TAILS, guppyVariant, parseGuppy, type GuppyLook } from "./fish/guppy";
import { CRAYFISH_COLORS, CRAYFISH_PATTERNS } from "./crabs/crayfish";
import { AXOLOTL_COLORS, AXOLOTL_PATTERNS } from "./fish/axolotl";
import { pickWeighted } from "./util";
export { mixedTank, stressFrom } from "./interactions";

import { betta } from "./fish/betta";
import { guppy } from "./fish/guppy";
import { tetra } from "./fish/tetra";
import { glowTetra } from "./fish/glowTetra";
import { barb } from "./fish/tigerBarb";
import { axolotl } from "./fish/axolotl";
import { goldfish } from "./fish/goldfish";
import { kuhli } from "./fish/kuhli";
import { dwarf } from "./fish/dwarfFrog";
import { silver } from "./fish/silverDollar";
import { angel } from "./fish/angelfish";
import { arowana } from "./fish/arowana";
import { asianArowana } from "./fish/asianArowana";
import { blackArowana } from "./fish/blackArowana";
import { piranha } from "./fish/piranha";
import { bala } from "./fish/balaShark";
import { flowerhorn } from "./fish/flowerhorn";
import { muskTurtle } from "./fish/muskTurtle";
import { cherry } from "./shrimp/cherry";
import { amano } from "./shrimp/amano";
import { bamboo } from "./shrimp/bamboo";
import { vampire } from "./shrimp/vampire";
import { ghost } from "./shrimp/ghost";
import { crystal } from "./shrimp/crystal";
import { pompom } from "./crabs/pompom";
import { panther } from "./crabs/panther";
import { vampireCrab } from "./crabs/vampireCrab";
import { dartFrog } from "./frogs/dartFrog";
import { microCrab } from "./crabs/microCrab";
import { crayfish } from "./crabs/crayfish";
import { nerite } from "./snails/nerite";
import { mystery } from "./snails/mystery";
import { ramshorn } from "./snails/ramshorn";
import { mts } from "./snails/trumpet";
import { assassin } from "./snails/assassin";
import { pond } from "./snails/pond";
import { clown } from "./marine/clownfish";
import { gramma } from "./marine/royalGramma";
import { damsel } from "./marine/damselfish";
import { blenny } from "./marine/blenny";
import { tang } from "./marine/blueTang";
import { butterfly } from "./marine/butterflyfish";
import { puffer } from "./marine/porcupinePuffer";
import { seahorse } from "./marine/seahorse";
import { lionfish } from "./marine/lionfish";
import { wrasse } from "./marine/cleanerWrasse";
import { lysmata } from "./marine/cleanerShrimp";
import { nardoa } from "./marine/seaStar";
import { patiria } from "./marine/batStar";
import { mantis } from "./marine/mantisShrimp";
import { enoplometopus } from "./marine/reefLobster";
import { flounder } from "./marine/flounder";
import { yellowTang } from "./marine/yellowTang";
import { idol } from "./marine/moorishIdol";
import { japaneseAngel } from "./marine/japaneseAngel";
import { mandarin } from "./marine/mandarin";
import { scarletHermit } from "./marine/scarletHermit";
import { octopus } from "./marine/pygmyOctopus";
import { akoya } from "./marine/akoya";
import { swanMussel } from "./bivalves/swanMussel";
import { triangleMussel } from "./bivalves/triangleMussel";

/** Every species, in store / menu order. */
export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  betta, guppy, tetra, glow: glowTetra, barb, goldfish, kuhli, dwarf, axolotl, musk: muskTurtle, silver, angel, arowana, blackArowana, asianArowana, piranha, bala, flowerhorn,
  // freshwater shrimp
  cherry, amano, bamboo, vampire, ghost, crystal,
  // snails
  nerite, mystery, ramshorn, mts, assassin, pond,
  // crabs and crayfish
  pompom, panther, crayfish, vampireCrab, microCrab, dartFrog,
  // freshwater mussels (they grow pearls)
  swanMussel, triangleMussel,
  // saltwater (their own store shelf)
  clown, gramma, damsel, blenny, mandarin, wrasse, lysmata, scarletHermit, seahorse, butterfly, japaneseAngel, tang, yellowTang, idol, nardoa, patiria, puffer, lionfish, flounder, mantis, enoplometopus, octopus, akoya,
};

export const SPECIES_IDS = Object.keys(SPECIES) as SpeciesId[];

/** The look codec for species with a fixed variant list. */
function listLook(sp: SpeciesDef): LookCodec {
  const find = (v: string | undefined) => sp.variants.find((x) => x.id === v) ?? sp.variants[0];
  return {
    normalize: (v) => find(v).id,
    name: (v) => find(v).name,
    random: () => pickWeighted(sp.variants.map((v) => [v.id, v.weight ?? 3] as [string, number])),
    facts: () => sp.facts ?? [sp.blurb],
    extra: (v) => sp.variants.find((x) => x.id === v)?.extra ?? 0,
  };
}
const LOOKS = Object.fromEntries(SPECIES_IDS.map((id) => [id, SPECIES[id].look ?? listLook(SPECIES[id])])) as Record<SpeciesId, LookCodec>;

/** a young dwarf frog is still a tadpole: its model-only look is the grown look plus this (never saved) */
export const TADPOLE = "~tadpole";
{
  const frog = LOOKS.dwarf;
  const grown = (v: string | undefined) => (v?.endsWith(TADPOLE) ? v.slice(0, -TADPOLE.length) : v);
  LOOKS.dwarf = {
    ...frog,
    normalize: (v) => frog.normalize(grown(v)) + (v?.endsWith(TADPOLE) ? TADPOLE : ""),
    young: (v) => frog.normalize(grown(v)) + TADPOLE,
  };
}

/** How a species' looks are read, named, priced and picked. */
export const lookOf = (species: SpeciesId) => LOOKS[species];

/** Normalize a saved variant id for a species. */
export const normalizeVariant = (species: SpeciesId, variant: string | undefined) => LOOKS[species].normalize(variant);

/** Display name of a pet's look, e.g. "Blue Butterfly Delta" or "Neon". */
export const variantName = (species: SpeciesId, variant: string | undefined) => LOOKS[species].name(variant);

/** Full name of a pet: "Blue Dream Cherry Shrimp", "Red Halfmoon Betta", or just "Neon Tetra". */
export function petTitle(species: SpeciesId, variant: string | undefined) {
  const sp = SPECIES[species];
  return sp.look || sp.variants.length > 1 ? `${variantName(species, variant)} ${sp.name}` : sp.name;
}

/** A few facts about one pet's look for the store card. */
export const lookFacts = (species: SpeciesId, variant: string) => LOOKS[species].facts(variant);

/** A random look for a store pet (rarer looks turn up less often). */
export const randomVariant = (species: SpeciesId) => LOOKS[species].random();

/** How a pet looks while it is still young (the grown look for most species) */
export const youngLook = (species: SpeciesId, variant: string): string => LOOKS[species].young?.(variant) ?? variant;

/** how grown (Pet.grow) a pet must be to show its grown look */
export const GROWN_LOOK = 0.7;

/** The look a pet shows at `grow` (1 = grown up). */
export const lookAtAge = (species: SpeciesId, variant: string, grow = 1): string => (grow < GROWN_LOOK ? youngLook(species, variant) : variant);

/** 0..1 how much of a fry a fish still is at `grow`: see-through and colorless at first, the colors coming in as it grows */
export const fryShade = (species: SpeciesId, grow = 1): number => (SPECIES[species].kind === "fish" ? MathUtils.clamp((0.75 - grow) / 0.45, 0, 1) : 0);

/** How a species breeds, in a line for its Collection page (or why it doesn't). */
export function breedText(species: SpeciesId): string {
  const sp = SPECIES[species];
  const b = sp.breeds;
  if (!b) return sp.noBreed ?? "Doesn't breed in a home tank.";
  if (b.when === "dirty") return "Multiplies in a dirty or overfed tank.";
  if (b.style === "berried") return "A male and a female: she carries her eggs under her tail until the babies hatch.";
  if (b.style === "livebearer") return b.carrier === "m" ? "Pairs up; the father carries the young in a pouch and gives birth." : "A male and a female: she gives birth to live young.";
  if (b.style !== "eggs" || !b.eggs) return "Breeds on its own in a clean, happy tank.";
  const e = b.eggs;
  if (e.dud) return "Lays little white eggs that never hatch in fresh water.";
  const who = b.pair === "any" ? "Any two pair up (one turns female) and lay" : "A male and a female lay";
  const where: Record<string, string> = {
    plants: "eggs among the plants, then leave them", floaters: "eggs under floating plants, then leave them",
    surface: "eggs under the male's bubble nest", flat: "a patch of eggs on a leaf or stone", cave: "eggs inside a cave",
    anemone: "eggs on the rock by their anemone", glass: "eggs on the glass", aboveWater: "a pink clutch on the glass above the water",
    gravel: "eggs in a pit in the gravel", deck: "eggs on dry land (a Basking Platform)",
  };
  const guard = e.guard === "both" ? ", and both guard them" : e.guard === "male" ? ", and the male guards them" : e.guard === "female" ? ", and the female guards them" : "";
  return `${who} ${where[e.site]}${guard}.`;
}

/** "4 min", "2½ min" */
const mins = (secs: number) => `${Math.floor(secs / 60) || ""}${secs % 60 >= 30 ? "½" : ""} min`;

/** What to expect and how to help when a species breeds, for a pet's profile: how long, how many, and keeping the young
 *  alive. Empty for species that don't breed. */
export function breedTips(species: SpeciesId): { icon: "clock" | "sprout" | "plant" | "heart" | "brine" | "clean"; text: string }[] {
  const sp = SPECIES[species], b = sp.breeds;
  if (!b) return [];
  if (b.eggs?.dud) return [{ icon: "clean", text: "The eggs wear away in time, or scrub them off with the Clean tool." }];
  const grown = `Babies grow up in ${mins(b.grows ?? 180)}.`;
  if (b.when === "dirty") return [
    { icon: "sprout", text: grown },
    { icon: "clean", text: "Too many? Clean the tank and feed less, or keep an assassin snail." },
  ];
  const out: ReturnType<typeof breedTips> = [];
  const [lo, hi] = b.brood ?? [2, 4];
  const young = `${lo}–${hi} babies`;
  if (b.eggs) out.push({ icon: "clock", text: `Eggs hatch after ${mins(b.eggs.hatch)}: ${young} at most.` });
  else if (b.gestation) out.push({ icon: "clock", text: `${b.style === "berried" ? "Eggs carried" : "Young carried"} for ${mins(b.gestation)}, then ${young}.` });
  out.push({ icon: "sprout", text: grown });
  const site = b.eggs?.site;
  if (site === "plants" || site === "floaters") out.push({ icon: "plant", text: `Tank mates eat the eggs: ${site === "floaters" ? "floating plants and other plants" : "plants"} hide them.` });
  else if (b.eggs?.guard) out.push({ icon: "heart", text: "Tank mates may eat the eggs: fewer of them makes guarding easier." });
  else if (b.style === "livebearer") out.push({ icon: "plant", text: "Grown fish eat newborns: plants give them somewhere to hide." });
  else if (b.style === "berried") out.push({ icon: "plant", text: "Moss and plants give the babies somewhere to hide." });
  if (sp.kind === "fish" && species !== "musk") out.push({ icon: "heart", text: "A Breeder Box keeps the fry safe from tank mates." });
  out.push({ icon: "brine", text: "Baby Brine Shrimp makes the young grow twice as fast for a while." });
  return out;
}

/** species that need a male and a female to breed */
export const pairsBySex = (species: SpeciesId) => {
  const b = SPECIES[species].breeds;
  return !!b && (b.style === "livebearer" || b.style === "eggs" || b.style === "berried") && (b.pair ?? "pair") === "pair";
};

/** A sex from a pet's seed, for species that look the same either way (half and half; not tied to its size) */
export function seedSex(seed: number): Sex {
  const h = Math.sin(seed * 78.233 + 12.9898) * 23421.631;
  return h - Math.floor(h) < 0.5 ? "f" : "m";
}

/**
 * A pet's sex, for species that pair up to breed (null for the rest). Species that look different (guppies,
 * bettas) keep it in the look; for the rest it comes from the pet's seed, so pets saved before breeding have one too.
 */
export function sexOf(species: SpeciesId, variant: string, seed = 0): Sex | null {
  const look = LOOKS[species].sex;
  if (look) return look(variant);
  return pairsBySex(species) ? seedSex(seed) : null;
}

/** A baby's look from its parents': mixed part by part where the species' looks are built from parts, else one parent's */
export const crossLooks = (species: SpeciesId, mom: string, dad: string): string =>
  LOOKS[species].cross?.(mom, dad) ?? normalizeVariant(species, Math.random() < 0.5 ? mom : dad);

/** the water a species lives in */
export const petWater = (species: SpeciesId): WaterKind => SPECIES[species].water ?? "fresh";

/** the smallest tank a species can live in (the Shop sells it only for one this size or bigger) */
export const petMinTank = (species: SpeciesId): TankSize => SPECIES[species].minTank ?? "tiny";
/** the smallest tank a species is happy in */
export const petHappyTank = (species: SpeciesId): TankSize => SPECIES[species].happyTank ?? petMinTank(species);

/** Store price of one pet: species price plus a little extra for rare looks. */
export const stockPrice = (species: SpeciesId, variant: string) => SPECIES[species].price + LOOKS[species].extra(variant);

/** One pickable part of a pet's look (debug spawner): e.g. a betta's tail, pattern or color. */
export interface LookPart {
  key: string;
  label: string;
  value: string;
  options: { id: string; name: string }[];
}

/** species whose look is "color-pattern" (crayfish, axolotls): each part picked on its own */
const SPLIT_LOOKS: Partial<Record<SpeciesId, { colorLabel: string; colors: readonly { id: string; name: string }[]; patterns: readonly { id: string; name: string }[] }>> = {
  crayfish: { colorLabel: "Color", colors: CRAYFISH_COLORS, patterns: CRAYFISH_PATTERNS },
  axolotl: { colorLabel: "Color Morph", colors: AXOLOTL_COLORS, patterns: AXOLOTL_PATTERNS },
};

/**
 * The parts a look is built from, for a picker: bettas, guppies, crayfish and axolotls by part, every other species as one list
 * of its variants (none if it has only one look). Options can depend on other parts (a betta's colors on its pattern).
 */
export function lookParts(species: SpeciesId, variant: string): LookPart[] {
  const opts = (xs: readonly { id: string; name: string }[]) => xs.map((x) => ({ id: x.id, name: x.name }));
  if (species === "betta") {
    const l = parseBetta(variant);
    const parts: LookPart[] = [
      { key: "sex", label: "Sex", value: l.sex ?? "m", options: opts(GUPPY_SEXES) },
      { key: "tail", label: "Tail", value: l.tail, options: opts(BETTA_TAILS) },
      { key: "pattern", label: "Pattern", value: l.pattern, options: opts(BETTA_PATTERNS) },
    ];
    const colors = colorsFor(l.pattern);
    if (colors.length) parts.push({ key: "color", label: "Color", value: l.color, options: opts(colors) });
    if (l.pattern === "butterfly") parts.push({ key: "band", label: "Fin Band", value: l.band ?? "white", options: opts(BETTA_BANDS) });
    return parts;
  }
  if (species === "guppy") {
    const l = parseGuppy(variant);
    return [
      { key: "sex", label: "Sex", value: l.sex ?? "m", options: opts(GUPPY_SEXES) },
      { key: "tail", label: "Tail", value: l.tail, options: opts(GUPPY_TAILS) },
      { key: "pattern", label: "Pattern", value: l.pattern, options: opts(GUPPY_PATTERNS) },
      { key: "color", label: "Color", value: l.color, options: opts(GUPPY_COLORS) },
    ];
  }
  const split = SPLIT_LOOKS[species];
  if (split) {
    const [c, p] = normalizeVariant(species, variant).split("-");
    return [
      { key: "color", label: split.colorLabel, value: c, options: opts(split.colors) },
      { key: "pattern", label: "Pattern", value: p, options: opts(split.patterns) },
    ];
  }
  const vs = SPECIES[species].variants;
  return vs.length > 1 ? [{ key: "look", label: "Look", value: normalizeVariant(species, variant), options: opts(vs) }] : [];
}

/** The variant with one part changed (other parts kept where they still fit). */
export function withLookPart(species: SpeciesId, variant: string, key: string, id: string): string {
  return normalizeVariant(species, rawWithPart(species, variant, key, id));
}
function rawWithPart(species: SpeciesId, variant: string, key: string, id: string): string {
  if (species === "betta") return bettaVariant({ ...parseBetta(variant), [key]: id } as BettaLook);
  if (species === "guppy") return guppyVariant({ ...parseGuppy(variant), [key]: id } as GuppyLook);
  if (SPLIT_LOOKS[species]) {
    const [c, p] = normalizeVariant(species, variant).split("-");
    return key === "color" ? `${id}-${p}` : `${c}-${id}`;
  }
  return normalizeVariant(species, id);
}

export type * from "./types";
export { pickWeighted, pickOne, randomSeed, BASE_FISH_SCALE, sizeFromSeed } from "./util";
export { adultLength, femaleLength, grownCm, biggestCm, cmText } from "./lengths";
export { CARE, type CareFacts, type CareLevel, type Temperament, type DietKind, type Availability } from "./care";
export * from "./fish/betta";
export * from "./fish/guppy";
export { DWARF_COLORS, DWARF_PATTERNS } from "./fish/dwarfFrog";
export { GLOW_COLORS } from "./fish/glowTetra";
export { CRAYFISH_COLORS, CRAYFISH_PATTERNS } from "./crabs/crayfish";
export { AXOLOTL_COLORS, AXOLOTL_PATTERNS, parseAxolotl, type AxolotlColor, type AxolotlPattern } from "./fish/axolotl";
