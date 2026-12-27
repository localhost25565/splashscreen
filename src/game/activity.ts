// What a pet is doing, in words: the follow card's title and sentence, and the line the field journal keeps for the
// things worth writing down. Everything is read off the pet's own behavior (Pet.doing), so the words are always true.
import type { Doing, Pet } from "#entities/pets";

interface Words {
  /** the card's heading */
  title: string;
  /** one sentence about it, given the pet's name */
  say: (n: string, p: Pet) => string;
  /** how much it is worth watching (the auto tour looks for these); most of the day is 0 */
  worth?: number;
  /** the field journal's line, for the moments worth keeping */
  log?: (n: string, p: Pet) => string;
}

const swims = (p: Pet) => p.swims;

const WORDS: Record<Doing, Words> = {
  // ---- any pet
  ridden: { title: "Swimming with you", say: (n) => `You are steering ${n}.` },
  ill: { title: "Feeling unwell", say: (n) => `${n} is sick: fins held close, colors faded, moving as little as possible.`, worth: 1 },
  sleep: { title: "Asleep", say: (n, p) => (swims(p) ? `${n} is resting for the night, barely moving a fin.` : `${n} has settled down to sleep.`) },
  feed: { title: "Going for food", say: (n) => `${n} has found something to eat and is heading straight for it.`, worth: 3 },
  beg: { title: "Waiting to be fed", say: (n) => `${n} is hungry and hangs near the surface, where food usually appears.`, worth: 2 },
  gasp: { title: "Gasping at the surface", say: (n) => `There is too little oxygen in the water, so ${n} is breathing at the surface.`, worth: 3, log: (n) => `${n} went up to the surface, short of oxygen.` },
  wander: { title: "Exploring", say: (n, p) => (swims(p) ? `${n} is cruising around the tank, seeing what there is to see.` : `${n} is on the move across the bottom.`) },
  // ---- fish
  flee: { title: "Startled", say: (n) => `Something gave ${n} a fright, and it is darting for safety.`, worth: 2 },
  fight: { title: "Chasing a rival", say: (n) => `${n} is driving another fish out of its space.`, worth: 5, log: (n) => `${n} chased a tank mate away.` },
  tag: { title: "Playing chase", say: (n) => `${n} is racing after a tank mate, just for fun.`, worth: 4 },
  guard: { title: "Guarding the eggs", say: (n) => `${n} is keeping watch over a clutch and chases off anyone who comes close.`, worth: 5, log: (n) => `${n} stood guard over the eggs.` },
  spawn: { title: "Spawning", say: (n) => `${n} is with a mate, and there may be eggs soon.`, worth: 6, log: (n) => `${n} was seen spawning.` },
  eggs: { title: "Raiding a nest", say: (n) => `${n} has smelled eggs and is after an easy meal.`, worth: 5, log: (n) => `${n} went looking for eggs to eat.` },
  curious: { title: "Following along", say: (n) => `${n} has seen something interesting and is trailing after it.`, worth: 2 },
  notice: { title: "Looking around", say: (n) => `Something caught ${n}'s eye.`, worth: 1 },
  algae: { title: "Grazing algae", say: (n) => `${n} is picking the green film off the glass, one small bite at a time.`, worth: 3, log: (n) => `${n} grazed algae off the glass.` },
  bubbles: { title: "Playing in the bubbles", say: (n) => `${n} is riding the stream of bubbles up toward the surface.`, worth: 4, log: (n) => `${n} played in the bubbler.` },
  leaves: { title: "Nibbling a plant", say: (n) => `${n} hovers by a plant and takes bites out of its leaves.`, worth: 3, log: (n) => `${n} nibbled at a plant.` },
  school: { title: "Swimming with the school", say: (n) => `${n} matches every turn of the others, so the whole group moves as one.`, worth: 2 },
  flare: { title: "Flaring", say: (n) => `${n} has its gill covers out and its fins spread, trying to look as big as possible.`, worth: 6, log: (n) => `${n} flared at another fish.` },
  nest: { title: "Taking a gulp of air", say: (n) => `Bettas can breathe air: ${n} is at the surface for a gulp, blowing a few bubbles.`, worth: 3, log: (n) => `${n} blew bubbles at the surface.` },
  air: {
    title: "Up for air", worth: 4,
    say: (n, p) => (p.def.id === "axolotl" ? `Axolotls have lungs as well as gills, so ${n} swims up now and then for a gulp of air.` : `Frogs have lungs, so ${n} kicks up to the surface for a breath and sinks back down.`),
    log: (n, p) => (p.def.id === "axolotl" ? `${n} swam up to the surface for a gulp of air.` : `${n} kicked up to the surface for a breath.`),
  },
  home: { title: "At home in the anemone", say: (n) => `${n} is wriggling among the tentacles, which sting other fish but not a clownfish.`, worth: 4, log: (n) => `${n} settled into the anemone.` },
  clean: { title: "Cleaning a client", say: (n) => `${n} is picking parasites and dead skin off another fish, which holds still for it.`, worth: 5, log: (n) => `${n} cleaned another fish.` },
  perch: { title: "Perched", say: (n) => `${n} is propped up on its fins, looking about.`, worth: 2 },
  ledge: { title: "Under a ledge", say: (n) => `${n} hangs at the mouth of a ledge with its belly to the rock, even when that is upside down.`, worth: 3, log: (n) => `${n} hung about under a rock ledge.` },
  pick: { title: "Picking at the rock", say: (n) => `${n} is poking its snout into the crevices for tiny animals.`, worth: 4, log: (n) => `${n} picked food out of the rock.` },
  hold: { title: "Holding on", say: (n) => `${n} has its tail wrapped tight, so the current can't carry it off.`, worth: 3, log: (n) => `${n} hitched its tail and stayed put.` },
  court: { title: "Showing off", say: (n) => `${n} swings round in front of a female with his fins spread wide.`, worth: 5, log: (n) => `${n} danced for a female.` },
  dart: { title: "A burst of speed", say: (n) => `${n} shot off for no reason at all.`, worth: 2 },
  heavy: { title: "Heavy with fry", say: (n) => `${n} is close to giving birth: she swims slowly and keeps low, near cover.`, worth: 4, log: (n) => `${n} is close to giving birth.` },
  hide: { title: "Hiding in the plants", say: (n) => `${n} is still tiny and stays under cover until big enough to join the others.`, worth: 2 },
  peck: { title: "Digging for scraps", say: (n) => `${n} is mouthing the bottom for scraps and kicking up a cloud.`, worth: 4, log: (n) => `${n} dug through the bottom for scraps.` },
  sniff: { title: "Sniffing for food", say: (n) => `Dwarf frogs find food by smell and touch, so ${n} noses slowly along the bottom.`, worth: 3 },
  rest: { title: "Taking a rest", say: (n) => `${n} is lying still for a while, legs relaxed.`, worth: 1 },
  bask: { title: "Basking", say: (n) => `${n} has hauled out onto the platform to warm up and dry off.`, worth: 5, log: (n) => `${n} climbed out to bask.` },
  puff: { title: "Puffed up", say: (n) => `A fright made ${n} gulp water and swell into a ball of spines.`, worth: 6, log: (n) => `${n} puffed up after a fright.` },
  // ---- crawlers
  graze: { title: "Grazing", say: (n) => `${n} has stopped to pick over the bottom, bit by bit.`, worth: 1 },
  climb: { title: "On the glass", say: (n) => `${n} is climbing the glass, so you can see it from below.`, worth: 3, log: (n) => `${n} climbed the glass.` },
  deck: { title: "Out of the water", say: (n) => `${n} is on its way over the basking platform.`, worth: 4, log: (n) => `${n} climbed out onto the platform.` },
  hop: { title: "Off the ground", say: (n, p) => (p.def.kind === "snail" ? `${n} let go and is drifting back down to the bottom.` : `${n} let go of the bottom and is paddling through open water.`), worth: 4 },
  alarm: { title: "Alarmed", say: (n) => `Something startled ${n}.`, worth: 2 },
  jet: { title: "Jetting away", say: (n) => `${n} shot off backward on a jet of water, arms trailing.`, worth: 6, log: (n) => `${n} jetted away from a fright.` },
  camo: { title: "Blending in", say: (n) => `${n} lies flat on the bottom, and its colors slowly fade to match.`, worth: 3, log: (n) => `${n} vanished against the bottom.` },
  tuck: { title: "Looking for a bed", say: (n) => `${n} is on its way to a quiet spot to sleep.` },
  filter: { title: "Filtering the water", say: (n) => `${n} gapes a little and strains tiny bits of food out of the water.`, worth: 1 },
  shut: { title: "Shut tight", say: (n) => `${n} snapped its shell shut and will only open again slowly.`, worth: 2 },
  plow: { title: "Plowing along", say: (n) => `${n} reaches out with its foot, anchors it and drags the shell after it.`, worth: 4, log: (n) => `${n} plowed a little way through the gravel.` },
};

/** the card's heading and sentence for what `p` was found doing */
export function activity(p: Pet, d: Doing): { title: string; text: string } {
  const w = WORDS[d];
  return { title: w.title, text: w.say(p.name, p) };
}
/** how much `d` is worth watching, 0 (everyday) to 6 */
export const worthWatching = (d: Doing) => WORDS[d].worth ?? 0;
/** the field journal's line, or null for something too ordinary to note */
export const journalLine = (p: Pet, d: Doing): string | null => WORDS[d].log?.(p.name, p) ?? null;
