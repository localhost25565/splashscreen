// The shape of a species: everything the game needs to know about one kind of pet, as plain data.
// Behavior that needs code (swim AI, crawling) lives in src/entities/pets; the 3D look in src/models.

import type { TankSize } from "#config/tank";
import type { WaterKind } from "#config/water";
import type { PearlDef } from "#config/pearls";

export type SpeciesId =
  | "betta" | "guppy" | "tetra" | "glow" | "barb" | "goldfish" | "kuhli" | "silver" | "dwarf" | "axolotl" | "musk" | "angel" | "arowana" | "asianArowana" | "blackArowana" | "piranha" | "bala" | "flowerhorn"
  | "cherry" | "amano" | "bamboo" | "vampire" | "ghost" | "crystal"
  | "pompom" | "panther" | "crayfish" | "vampireCrab" | "microCrab"
  | "nerite" | "mystery" | "ramshorn" | "mts" | "assassin" | "pond"
  | "clown" | "gramma" | "damsel" | "blenny" | "tang" | "butterfly" | "puffer" | "seahorse" | "lionfish" | "wrasse" | "lysmata" | "nardoa" | "patiria" | "mantis" | "enoplometopus" | "flounder" | "yellowTang" | "idol" | "japaneseAngel" | "mandarin" | "scarletHermit" | "octopus" | "akoya"
  | "swanMussel" | "triangleMussel" | "dartFrog";

/** fish swim; shrimp and snails crawl on the gravel and the glass (shrimp also hop-swim); frogs walk and hop on land */
export type PetKind = "fish" | "shrimp" | "snail" | "frog";

/** Which section of the Shop's stock it is in: `rare` is for unique and rare pets. */
export type StoreSection = "fish" | "invertebrates" | "rare" | "saltwater";

/** One look a species comes in. Shape & colors live in src/models. */
export interface Variant {
  id: string;
  name: string;
  /** extra cents on top of the species price */
  extra?: number;
  /** how often the store brings it (default 3; rarer looks use 1) */
  weight?: number;
}

/** How a shrimp or snail gets around. Speeds are world units per second on the surface. */
export interface CrawlDef {
  speed: number;
  /** how fast it turns round */
  turn: number;
  /** chance a new trip is a climb up the front / back glass */
  climb: number;
  /** chance a new trip is a short swim (shrimp) */
  hop: number;
  /** cleanliness it adds per second by grazing film and leftovers */
  tidy: number;
  /** hunger it gets back per second from grazing (so it never starves in a healthy tank) */
  graze: number;
  /** settles on plants, wood and stone: "pick" works over them with its claws, "fans" sits on wood or stone and holds its fans open */
  perch?: "pick" | "fans";
  /** climbs the end glass onto a Basking Platform's deck now and then to rest there (crabs, crayfish, mystery and nerite snails) */
  bask?: boolean;
  /** digs itself a burrow in damp ground (systems/burrows.ts) */
  digs?: boolean;
  /** walks sideways (crabs) */
  sideways?: boolean;
}

/**
 * Where a species leaves its eggs. plants: among the leaves · floaters: under floating plants · surface: a bubble nest
 * at the top · flat: a leaf, a stone or the glass, cleaned first · cave: inside hollow decor or under live rock ·
 * anemone: on rock at an anemone's foot · glass: on the glass under water · aboveWater: on the glass just above the
 * water line · gravel: a pit dug in the gravel · deck: a basking platform's deck (out of the water)
 */
export type EggSite = "plants" | "floaters" | "surface" | "flat" | "cave" | "anemone" | "glass" | "aboveWater" | "gravel" | "deck";

/** How a clutch of eggs looks: loose scattered eggs, a snail's packed clutch, single capsules, a bubble nest, a neat
 *  patch of eggs in rows, or a few big leathery turtle eggs. */
export type EggLook = "scatter" | "clutch" | "single" | "nest" | "patch" | "turtle";
/**
 * What an egg is like (scene/eggSkin.ts).
 *   fish     a clear ball: yolk, and a fish curled round it
 *   larva    clear jelly round a dark ball that grows into a larva (axolotls, frogs)
 *   snail    a clear capsule with a little snail in it
 *   chalk    a pink, chalky shell that thins before hatching (mystery snails)
 *   hard     a hard white dot, shut for good (nerites)
 *   leather  a turtle's white shell
 */
export type EggInside = "fish" | "larva" | "snail" | "chalk" | "hard" | "leather";

/** An egg-laying species' eggs. */
export interface EggDef {
  site: EggSite;
  look: EggLook;
  /** what an egg is like close up (default: a clear fish egg, or what the look says: see eggInside in models/eggs.ts) */
  inside?: EggInside;
  /** an egg's radius, in tank units (default: by look) */
  r?: number;
  /** how long an egg is, of its width, for eggs glued on by one end (clownfish: 2.1; default 1, round) */
  tall?: number;
  /** egg color: the yolk's, or the shell's of eggs you can't see into */
  color: number;
  /** eggs laid at once [min, max] */
  count: [number, number];
  /** seconds to hatch */
  hatch: number;
  /** which parent stays to guard the eggs (and the bubble nest): it hovers by them and chases other fish off */
  guard?: "both" | "male" | "female";
  /** they never hatch here (nerite eggs need brackish water): they just sit there until scrubbed off or worn away */
  dud?: boolean;
}

/** A species that multiplies in the tank. */
export interface BreedDef {
  /** snails boom in a dirty / overfed tank; everything else breeds when the tank is clean and happy */
  when: "dirty" | "clean";
  /** most of this species the tank will hold */
  max: number;
  /** adults needed before there are babies */
  need: number;
  /**
   * how the babies come (default "clone": a baby that looks like its one parent just appears, as shrimp and pest
   * snails do).
   * "livebearer": a pair; one carries the brood (`carrier`), swelling as it grows, then gives birth to live young whose
   * looks mix both parents (the look codec's `cross`). Guppies, and seahorses (the father carries them).
   * "eggs": a pair spawns, laying `eggs` somewhere in the tank; they hatch unless tank mates eat them first.
   * "berried": a pair mates and she carries her eggs under her tail (`berry` color) for `gestation` seconds, fanning
   * them, until tiny copies of the parents hatch. Shrimp and crayfish.
   */
  style?: "clone" | "livebearer" | "eggs" | "berried";
  /** berried: the color of the eggs she carries */
  berry?: number;
  /** who has to be there: a male and a female (default for livebearers and egg layers), any two grown ones (clownfish
   *  change sex to make a pair), or just one (nerites lay eggs on their own) */
  pair?: "pair" | "any" | "one";
  /** livebearers: which parent carries the brood (default the mother; seahorse fathers carry it in a pouch) */
  carrier?: Sex;
  /** livebearers: young in one brood [min, max]; egg layers: most young that hatch from one clutch */
  brood?: [number, number];
  /** livebearers (and berried females): seconds from mating to birth */
  gestation?: number;
  /** egg layers: their eggs */
  eggs?: EggDef;
  /** seconds a baby takes to grow up (default 180) */
  grows?: number;
  /** a newborn's size, of grown (default 0.22 for fish, 0.4 for crawlers) */
  born?: number;
  /** chance a ready pair breeds at each check (about every 25 s; default 0.3) */
  chance?: number;
  /** cleanliness the water needs (default 60) */
  clean?: number;
}

export type Sex = "m" | "f";

/** What a species can see of the tank when it judges whether it's happy there. */
export interface HabitatContext {
  /** living pets of each species */
  count: Record<SpeciesId, number>;
  /** grown males of each species (for species whose sex is known) */
  males: Record<SpeciesId, number>;
  /** this pet's sex, when known */
  me?: Sex;
  /** rooted plants in the tank */
  plants: number;
  /** how full the tank is (1 = at capacity) */
  crowd: number;
  /** water cleanliness 0..100 */
  cleanliness: number;
  /** corals and anemones in the tank (live reef pieces; see CatalogItem.reef) */
  corals: number;
  /** an anemone a clownfish can host in */
  anemones: number;
  /** pieces of live rock (caves and ledges to hide under) */
  rock: number;
  /** how much of the tank's floor is dry ground, stone or wood above the water, 0..1 */
  land: number;
  /** how much of it is under water, 0..1 */
  water: number;
  /** how damp the air above is, percent */
  humidity: number;
}

/** How well the tank suits a pet: `need` 0..1 (1 = all good) and why, if not. */
export interface HabitatResult {
  need: number;
  note: string | null;
}

/**
 * A species whose looks are built from parts (e.g. betta tail × pattern × color) instead of a fixed variant list.
 * Variant ids are strings the codec knows how to read back.
 */
export interface LookCodec {
  /** a valid variant id for a saved (maybe old or unknown) one */
  normalize(variant: string | undefined): string;
  /** display name of the look, e.g. "Blue Butterfly Delta" */
  name(variant: string | undefined): string;
  /** a random look for the store */
  random(): string;
  /** a few facts for the store card */
  facts(variant: string): string[];
  /** extra cents on top of the species price */
  extra(variant: string): number;
  /** species told apart by sex (livebearers): which one this look is */
  sex?(variant: string): Sex;
  /** the look while still young, if it differs (young guppies all look like small females until the males color up) */
  young?(variant: string): string;
  /** a baby's look from its mother's and father's (each part from one parent, now and then a new one), of either sex */
  cross?(mom: string, dad: string): string;
}

export interface SpeciesDef {
  id: SpeciesId;
  kind: PetKind;
  name: string;
  /** scientific (Latin) name */
  scientific: string;
  price: number; // cents
  blurb: string;
  speed: number; // cruising speed (units / s)
  turn: number; // steering responsiveness
  /**
   * How big it counts as in the rules (who can eat whom, waste). It is not how long it is: that is ADULT_CM (lengths.ts).
   */
  size: number;
  bioload: number; // how much "population" this fish counts as
  hungerRate: number; // hunger points lost per second
  tempMin: number;
  tempMax: number;
  depth: [number, number]; // preferred swim band, 0 = floor, 1 = surface
  schooling: boolean;
  /** how this species behaves (shown on info cards) */
  lore: string;
  /** what it needs to be happy */
  needs: string;
  /** fixed looks (for species without a `look` codec, and the fallback names for those with one) */
  variants: Variant[];
  /** looks built from parts (bettas, guppies); species without one use `variants` */
  look?: LookCodec;
  /** the smallest tank it can live in: the Shop only sells it for a tank this size or bigger (default: the Bowl) */
  minTank?: TankSize;
  /**
   * the smallest tank it is happy in, as keepers advise for an adult (default: minTank). In a smaller one it is
   * cramped: unhappy, more so the more sizes it is short of.
   */
  happyTank?: TankSize;
  /** how many the store tank holds after a delivery [min, max] */
  stock: [number, number];
  /** the section it is in (default: fish for kind "fish", invertebrates for shrimp and snails) */
  section?: StoreSection;
  /** the water it lives in (default: fresh): it is only sold for a tank of that water, and suffers in any other */
  water?: WaterKind;
  /** picks parasites and dead skin off other fish: fish that come close are a little healthier and happier
   *  (a cleaner shrimp's station, a cleaner wrasse's visits; see cleanStations in game/tankLife.ts) */
  cleaner?: boolean;
  /** shrimp & snails only */
  crawl?: CrawlDef;
  /** a crawler that lives on land and goes in and out of the water (the vampire crab): it needs both, and damp air */
  land?: true;
  /** a land pet: the driest air (percent) it can bear; `pool`: it needs water to dip into too; `warmth`: cold or heat
   *  (outside tempMin..tempMax by a degree) wears it down */
  climate?: { humidity: number; pool?: true; warmth?: true };
  /** it only eats what it hunts itself, springtails and ants, never food from the Shop */
  prey?: "insects";
  /** a swimmer that would rather walk along the bottom (the axolotl, the musk turtle) */
  walks?: boolean;
  breeds?: BreedDef;
  /** a species that doesn't breed in a home tank: why (shown in the Collection) */
  noBreed?: string;
  /** an assassin snail: hunts pest snails */
  hunts?: boolean;
  /** a crab or crayfish that preys on tank mates now and then (checked every so often; see tryPredation in game/tankLife.ts) */
  predator?: {
    /** chance per check that it goes hunting (when not full up) */
    chance: number;
    /** eats snails (not other predators) */
    snails?: boolean;
    /** shrimp it eats: "baby" = still growing, "small" = growing or a tiny species, "any" = every shrimp */
    shrimp?: "baby" | "small" | "any";
    /** fish: "fry" eats growing ones, "slow" eats slow or bottom-dwelling ones, "small" swallows any that fit its
     *  mouth (a lionfish), "nip" only hurts slow long-finned ones */
    fish?: "fry" | "slow" | "small" | "nip";
    /** what the toast says it did to its catch (default "caught"; a mantis shrimp "smashed" it) */
    verb?: string;
  };
  /** a fin nipper: now and then it picks a fish it stresses (see interactions.ts) and chases it, biting once */
  nips?: {
    /** chance per second, while calm and off cooldown, that it picks a victim in reach (a gang under 5 is nastier) */
    rate: number;
    /** health and happiness a bite costs (a betta's costs 7 and 12) */
    dmg: number;
    mood: number;
  };
  /** how readily it follows the player's fish out of curiosity (fish only; default 1) */
  curiosity?: number;
  /** extra lines for the store card (default: the blurb) */
  facts?: string[];
  /** base tail-beat rate of the swim animation (default 4.5; small zippy fish beat faster) */
  finBeat?: number;
  /** how much more waste it leaves after eating (default 1) */
  messy?: number;
  /** fish only: the only food it will eat (default: any) */
  diet?: "flake" | "pellet";
  /** a shellfish that grows pearls (the pearl oyster, freshwater mussels): how (see config/pearls.ts) */
  pearls?: PearlDef;
  /** chance (0..1) that a store delivery brings more than the one an empty tank always gets (default: always) */
  rare?: number;
  /** what this species wants from the tank (plants, friends, space…); no function = always content */
  habitat?(t: HabitatContext): HabitatResult;
}
