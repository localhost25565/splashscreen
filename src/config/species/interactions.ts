// Mixed-tank rules: which species bully, hunt or unsettle which. One table drives three things:
//  - the stress a pet feels (and the note on its info card) while an aggressor shares its tank (see mixedTank, used by
//    speciesNeeds in game/tankLife.ts, so every species takes part without its own code);
//  - who a fin-nipper picks on (`nips` on a species, see Fish.nip);
//  - the text players read on the cards (what each species lists under needs / lore matches these rules).
// The actual hunting (crabs, turtle, axolotl, goldfish, betta eating shrimp and fry) is the `predator` data on the species,
// see tryPredation in game/tankLife.ts. These rules only say how nervous the others are about it.
import type { SpeciesDef, SpeciesId } from "./types";

/** a rule: while any of `by` is in the tank, every pet `hits` returns a value for is stressed by that much (need points, 0..1) */
interface MixRule {
  by: SpeciesId[];
  /** stress on a victim (0 = not bothered) */
  hits: (victim: SpeciesDef, count: Record<SpeciesId, number>) => number;
  /** what the victim's card says */
  note: (victim: SpeciesDef) => string;
}

const LONG_FINNED = new Set<SpeciesId>(["betta", "guppy", "goldfish"]);
/** the arowanas (silver, black and Asian): big, armored surface fish that bullies leave alone */
const AROWANAS = new Set<SpeciesId>(["arowana", "blackArowana", "asianArowana"]);
const isFish = (d: SpeciesDef) => d.kind === "fish";
const slowFish = (d: SpeciesDef) => isFish(d) && d.speed <= 0.6;
const isStar = (d: SpeciesDef) => d.id === "nardoa" || d.id === "patiria";
/** shrimp small enough to be a snack (the crabs and crayfish are shrimp by kind but hunters themselves) */
const smallShrimp = (d: SpeciesDef) => d.kind === "shrimp" && !d.predator && d.size <= 0.45;

const RULES: MixRule[] = [
  // bettas: territorial, they go after almost anything that swims close, and take small shrimp
  {
    by: ["betta"],
    hits: (d) => (d.id === "betta" ? 0 : d.id === "guppy" ? 0.35 : isFish(d) ? 0.2 : smallShrimp(d) ? 0.25 : 0),
    note: (d) => (d.id === "guppy" ? "Nervous: a betta keeps chasing it." : d.kind === "shrimp" ? "Stressed: a betta hunts small shrimp." : "Nervous: a betta nips at it."),
  },
  // tiger barbs: fin nippers. Slow and long-finned fish suffer most, gills and shells are targets too; a small gang is nastier
  {
    by: ["barb"],
    hits: (d, c) => {
      if (!isFish(d) || d.id === "barb") return 0;
      const gang = c.barb < 5 ? 1.2 : 0.85; // a school of five keeps busy with each other
      if (d.id === "axolotl") return 0.4 * gang;
      return (LONG_FINNED.has(d.id) || slowFish(d) ? 0.35 : 0.15) * gang;
    },
    note: (d) => (d.id === "axolotl" ? "Stressed: tiger barbs nip its gills." : d.id === "musk" ? "Stressed: tiger barbs nip at it." : LONG_FINNED.has(d.id) || slowFish(d) ? "Stressed: tiger barbs nip its fins." : "Nervous: tiger barbs dart at it."),
  },
  // big mouths: goldfish, axolotls and musk turtles all eat small shrimp
  { by: ["goldfish"], hits: (d) => (smallShrimp(d) ? 0.15 : 0), note: () => "Nervous: a goldfish snaps up small shrimp." },
  { by: ["axolotl"], hits: (d) => (smallShrimp(d) ? 0.15 : 0), note: () => "Nervous: an axolotl eats small shrimp." },
  { by: ["musk"], hits: (d) => (smallShrimp(d) ? 0.15 : d.kind === "snail" && d.size <= 0.35 ? 0.1 : 0), note: (d) => (d.kind === "snail" ? "Nervous: the musk turtle eats small snails." : "Nervous: the musk turtle eats small shrimp.") },
  // big mouths in the open water: angelfish snap up tiny fish, and an arowana takes anything small enough
  { by: ["angel"], hits: (d) => (isFish(d) && d.size <= 0.95 && d.id !== "betta" ? 0.25 : smallShrimp(d) ? 0.1 : 0), note: (d) => (d.kind === "shrimp" ? "Nervous: an angelfish may snap up small shrimp." : "Nervous: an angelfish eats tiny fish.") },
  { by: ["arowana", "blackArowana", "asianArowana"], hits: (d) => (isFish(d) && !AROWANAS.has(d.id) && d.size <= 1.2 ? 0.35 : smallShrimp(d) ? 0.15 : 0), note: (d) => (d.kind === "shrimp" ? "Nervous: an arowana snaps at shrimp that swim up." : "Stressed: an arowana hunts small fish.") },
  // bala sharks are peaceful, but tiny fish fit in their mouths
  { by: ["bala"], hits: (d) => (isFish(d) && d.size <= 0.8 && d.id !== "bala" ? 0.15 : 0), note: () => "Nervous: bala sharks may eat tiny fish." },
  // flowerhorns: territorial bullies; they chase anything that shares the tank
  {
    by: ["flowerhorn"],
    hits: (d) => (d.id === "flowerhorn" || AROWANAS.has(d.id) || d.id === "piranha" ? 0 : isFish(d) ? (slowFish(d) || LONG_FINNED.has(d.id) ? 0.35 : 0.25) : 0.1),
    note: (d) => (isFish(d) ? "Stressed: a flowerhorn bullies it." : "Nervous: a flowerhorn snaps at it."),
  },
  // red piranhas: a hungry pack goes after anything it can catch; small, slow and long-finned fish suffer most
  {
    by: ["piranha"],
    hits: (d, c) => {
      if (d.id === "piranha" || AROWANAS.has(d.id)) return 0;
      const pack = c.piranha < 4 ? 1.15 : 1;
      if (isFish(d)) return (LONG_FINNED.has(d.id) || slowFish(d) || d.size <= 1.0 ? 0.35 : 0.2) * pack;
      return (d.kind === "shrimp" || d.kind === "snail" ? 0.15 : 0.1) * pack;
    },
    note: (d) => (isFish(d) ? "Stressed: red piranhas hunt it." : "Nervous: red piranhas snap at it."),
  },
  // crabs and crayfish
  {
    by: ["panther"],
    hits: (d) => (d.predator || d.pearls ? 0 : d.kind === "snail" || d.kind === "shrimp" || slowFish(d) || (isFish(d) && d.depth[1] <= 0.4) ? 0.3 : 0),
    note: () => "Stressed: a panther crab hunts it.",
  },
  // saltwater: four-stripe damsels chase smaller, gentler reef fish off their patch
  {
    by: ["damsel"],
    hits: (d) => (["clown", "gramma", "blenny", "seahorse", "wrasse", "mandarin"].includes(d.id) ? 0.25 : isFish(d) && d.id !== "damsel" && d.size <= 0.9 ? 0.15 : 0),
    note: () => "Nervous: a four-stripe damsel chases it off its patch.",
  },
  // a lionfish corners and swallows small fish and shrimp; a porcupine puffer crunches shrimp, snails and crabs
  {
    by: ["lionfish"],
    hits: (d) => (d.id === "lionfish" ? 0 : isFish(d) && d.size <= 1.0 ? 0.35 : d.kind === "shrimp" && !d.predator ? 0.25 : 0),
    note: (d) => (d.kind === "shrimp" ? "Stressed: a lionfish hunts shrimp." : "Stressed: a lionfish hunts small fish."),
  },
  // a peacock flounder lies in wait on the sand and snaps up small fish and shrimp that come close
  {
    by: ["flounder"],
    hits: (d) => (d.id === "flounder" ? 0 : isFish(d) && d.size <= 0.8 ? 0.3 : d.kind === "shrimp" && !d.predator ? 0.25 : 0),
    note: (d) => (d.kind === "shrimp" ? "Stressed: a peacock flounder hunts shrimp." : "Stressed: a peacock flounder lies in wait for it."),
  },
  // a mantis shrimp punches open snails and shrimp and grabs slow fish (the sea star it leaves alone)
  {
    by: ["mantis"],
    hits: (d) => (d.predator ? 0 : (d.kind === "snail" && !isStar(d)) || d.kind === "shrimp" ? 0.3 : slowFish(d) || (isFish(d) && d.depth[1] <= 0.4) ? 0.25 : 0),
    note: (d) => (isFish(d) ? "Stressed: a mantis shrimp lurks below." : "Stressed: a mantis shrimp hunts it."),
  },
  // a reef lobster snaps up snails and shrimp and grabs slow fish, like the mantis shrimp (the sea star it leaves alone)
  {
    by: ["enoplometopus"],
    hits: (d) => (d.predator ? 0 : (d.kind === "snail" && !isStar(d)) || d.kind === "shrimp" ? 0.3 : slowFish(d) || (isFish(d) && d.depth[1] <= 0.4) ? 0.25 : 0),
    note: (d) => (isFish(d) ? "Stressed: a reef lobster lurks below." : "Stressed: a reef lobster hunts it."),
  },
  // an octopus hunts snails and shrimp at night (the sea star it leaves alone)
  {
    by: ["octopus"],
    hits: (d) => (d.predator ? 0 : (d.kind === "snail" && !isStar(d)) || d.kind === "shrimp" ? 0.3 : 0),
    note: () => "Stressed: an octopus hunts it at night.",
  },
  // ...and is hunted itself: lionfish, pufferfish and mantis shrimp all eat small octopuses
  { by: ["lionfish", "puffer", "mantis", "enoplometopus"], hits: (d) => (d.id === "octopus" ? 0.35 : 0), note: () => "Frightened: a hunter that eats octopuses shares its tank." },
  { by: ["puffer"], hits: (d) => ((d.kind === "shrimp" && !d.predator) || (d.kind === "snail" && !isStar(d)) ? 0.3 : 0), note: () => "Stressed: a porcupine puffer crunches shellfish." },
  // a yellow tang chases other tangs
  { by: ["yellowTang"], hits: (d) => (d.id === "tang" ? 0.2 : 0), note: () => "Nervous: a yellow tang chases other tangs." },
  // seahorses and mandarins are slow, gentle feeders: fast, boisterous fish outcompete and unsettle them
  {
    by: ["tang", "yellowTang", "damsel", "puffer", "lionfish", "butterfly", "barb", "bala", "piranha", "flowerhorn", "arowana", "blackArowana", "asianArowana"],
    hits: (d) => (d.id === "seahorse" || d.id === "mandarin" ? 0.2 : 0),
    note: () => "Nervous: fast, pushy tank mates take its food.",
  },
  { by: ["pompom"], hits: (d) => (smallShrimp(d) ? 0.2 : 0), note: () => "Stressed: a pom pom crab hunts small shrimp." },
  {
    by: ["crayfish"],
    hits: (d) => (smallShrimp(d) ? 0.12 : slowFish(d) && LONG_FINNED.has(d.id) ? 0.1 : 0),
    note: (d) => (d.kind === "shrimp" ? "Nervous: a crayfish may take baby shrimp." : "Nervous: a crayfish nips slow long-finned fish."),
  },
];

/** how much the species `by` stresses `victim` (0 when it doesn't), for choosing who a nipper goes after */
export function stressFrom(by: SpeciesId, victim: SpeciesDef, count: Record<SpeciesId, number>): number {
  let s = 0;
  for (const r of RULES) if (r.by.includes(by)) s += r.hits(victim, count);
  return s;
}

/** the stress on `victim` from the species sharing its tank: need points to take off (at most 0.6) and why */
export function mixedTank(victim: SpeciesDef, count: Record<SpeciesId, number>): { penalty: number; note: string | null } {
  let penalty = 0, worst = 0, note: string | null = null;
  for (const r of RULES) {
    if (!r.by.some((id) => count[id] > 0 && id !== victim.id)) continue;
    const h = r.hits(victim, count);
    if (h <= 0) continue;
    penalty += h;
    if (h > worst) { worst = h; note = r.note(victim); }
  }
  return { penalty: Math.min(0.6, penalty), note };
}
