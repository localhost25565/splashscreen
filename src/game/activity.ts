// What a pet is doing, in words: the follow card's title and sentence, and the line the field journal keeps for the
// things worth writing down. Everything is read off the pet's own behavior (Pet.doing), so the words are always true.
import type { Doing, Pet } from "#entities/pets";

interface Words {
  /** the card's heading */
  title: string;
  /** one sentence about it, given the pet's name */
  say: (n: string, p: Pet) => string;
  /** how much it is worth watching (the tour looks for these); most of the day is 0 */
  worth?: number;
  /** the field journal's line, for the moments worth keeping */
  log?: (n: string, p: Pet) => string;
}

const swims = (p: Pet) => p.swims;

const WORDS: Record<Doing, Words> = {
  // ---- any pet
  ridden: { title: "Swimming with You", say: (n) => `You are steering ${n}.` },
  ill: { title: "Feeling Unwell", say: (n) => `${n} is sick: fins held close, colors faded, moving as little as possible.`, worth: 1 },
  stalk: { title: "Hunting", say: (n) => `${n} has spotted something to eat: it creeps up, patters a toe and flicks out its tongue.`, worth: 5, log: (n) => `${n} went hunting.` },
  leap: { title: "Hopping", say: (n) => `${n} hops across the ground.`, worth: 3 },
  watch: { title: "Looking Around", say: (n) => `${n} sits up and watches for anything small that moves.`, worth: 1 },
  sleep: { title: "Asleep", say: (n, p) => (swims(p) ? `${n} is resting for the night, barely moving a fin.` : `${n} has settled down to sleep.`) },
  feed: { title: "Going for Food", say: (n) => `${n} has found something to eat and is heading straight for it.`, worth: 3 },
  beg: { title: "Waiting to Be Fed", say: (n) => `${n} is hungry and hangs near the surface, where food usually appears.`, worth: 2 },
  gasp: { title: "Gasping at the Surface", say: (n) => `There is too little oxygen in the water, so ${n} is breathing at the surface.`, worth: 3, log: (n) => `${n} went up to the surface, short of oxygen.` },
  wander: { title: "Exploring", say: (n, p) => (swims(p) ? `${n} is cruising around the tank, seeing what there is to see.` : `${n} is on the move across the ${p.def.kind === "frog" ? "ground" : "bottom"}.`) },
  // ---- fish
  flee: { title: "Startled", say: (n) => `Something gave ${n} a fright, and it is darting for safety.`, worth: 2 },
  fight: { title: "Chasing a Rival", say: (n) => `${n} is driving another fish out of its space.`, worth: 5, log: (n) => `${n} chased a tank mate away.` },
  tag: { title: "Playing Chase", say: (n) => `${n} is racing after a tank mate, just for fun.`, worth: 4 },
  guard: { title: "Guarding the Eggs", say: (n) => `${n} is keeping watch over a clutch and chases off anyone who comes close.`, worth: 5, log: (n) => `${n} stood guard over the eggs.` },
  spawn: { title: "Spawning", say: (n) => `${n} is with a mate, and there may be eggs soon.`, worth: 6, log: (n) => `${n} was seen spawning.` },
  eggs: { title: "Raiding a Nest", say: (n) => `${n} has smelled eggs and is after an easy meal.`, worth: 5, log: (n) => `${n} went looking for eggs to eat.` },
  curious: { title: "Following Along", say: (n) => `${n} has seen something interesting and is trailing after it.`, worth: 2 },
  notice: { title: "Looking Around", say: (n) => `Something caught ${n}'s eye.`, worth: 1 },
  algae: { title: "Grazing Algae", say: (n) => `${n} is picking the green film off the glass, one small bite at a time.`, worth: 3, log: (n) => `${n} grazed algae off the glass.` },
  bubbles: { title: "Playing in the Bubbles", say: (n) => `${n} is riding the stream of bubbles up toward the surface.`, worth: 4, log: (n) => `${n} played in the bubbler.` },
  leaves: { title: "Nibbling a Plant", say: (n) => `${n} hovers by a plant and takes bites out of its leaves.`, worth: 3, log: (n) => `${n} nibbled at a plant.` },
  school: { title: "Swimming with the School", say: (n) => `${n} matches every turn of the others, so the whole group moves as one.`, worth: 2 },
  flare: { title: "Flaring", say: (n) => `${n} has its gill covers out and its fins spread, trying to look as big as possible.`, worth: 6, log: (n) => `${n} flared at another fish.` },
  nest: { title: "Taking a Gulp of Air", say: (n) => `Bettas can breathe air: ${n} is at the surface for a gulp, blowing a few bubbles.`, worth: 3, log: (n) => `${n} blew bubbles at the surface.` },
  air: {
    title: "Up for Air", worth: 4,
    say: (n, p) => (p.def.id === "axolotl" ? `Axolotls have lungs as well as gills, so ${n} swims up now and then for a gulp of air.` : `Frogs have lungs, so ${n} kicks up to the surface for a breath and sinks back down.`),
    log: (n, p) => (p.def.id === "axolotl" ? `${n} swam up to the surface for a gulp of air.` : `${n} kicked up to the surface for a breath.`),
  },
  home: { title: "At Home in the Anemone", say: (n) => `${n} is wriggling among the tentacles, which sting other fish but not a clownfish.`, worth: 4, log: (n) => `${n} settled into the anemone.` },
  clean: { title: "Cleaning a Client", say: (n) => `${n} is picking parasites and dead skin off another fish, which holds still for it.`, worth: 5, log: (n) => `${n} cleaned another fish.` },
  perch: { title: "Perched", say: (n) => `${n} is propped up on its fins, looking about.`, worth: 2 },
  ledge: { title: "Under a Ledge", say: (n) => `${n} hangs at the mouth of a ledge with its belly to the rock, even when that is upside down.`, worth: 3, log: (n) => `${n} hung about under a rock ledge.` },
  pick: { title: "Picking at the Rock", say: (n) => `${n} is poking its snout into the crevices for tiny animals.`, worth: 4, log: (n) => `${n} picked food out of the rock.` },
  hold: { title: "Holding on", say: (n) => `${n} has its tail wrapped tight, so the current can't carry it off.`, worth: 3, log: (n) => `${n} hitched its tail and stayed put.` },
  court: { title: "Showing Off", say: (n) => `${n} swings round in front of a female with his fins spread wide.`, worth: 5, log: (n) => `${n} danced for a female.` },
  dart: { title: "A Burst of Speed", say: (n) => `${n} shot off for no reason at all.`, worth: 2 },
  heavy: { title: "Heavy with Fry", say: (n) => `${n} is close to giving birth: she swims slowly and keeps low, near cover.`, worth: 4, log: (n) => `${n} is close to giving birth.` },
  hide: { title: "Hiding in the Plants", say: (n) => `${n} is still tiny and stays under cover until big enough to join the others.`, worth: 2 },
  peck: { title: "Digging for Scraps", say: (n) => `${n} is mouthing the bottom for scraps and kicking up a cloud.`, worth: 4, log: (n) => `${n} dug through the bottom for scraps.` },
  sniff: { title: "Sniffing for Food", say: (n) => `Dwarf frogs find food by smell and touch, so ${n} noses slowly along the bottom.`, worth: 3 },
  rest: { title: "Taking a Rest", say: (n) => `${n} is lying still for a while, legs relaxed.`, worth: 1 },
  bask: { title: "Basking", say: (n) => `${n} has hauled out onto the platform to warm up and dry off.`, worth: 5, log: (n) => `${n} climbed out to bask.` },
  puff: { title: "Puffed Up", say: (n) => `A fright made ${n} gulp water and swell into a ball of spines.`, worth: 6, log: (n) => `${n} puffed up after a fright.` },
  // ---- crawlers
  graze: { title: "Grazing", say: (n) => `${n} has stopped to pick over the bottom, bit by bit.`, worth: 1 },
  browse: { title: "Picking Over a Plant", say: (n) => `${n} is working its way over the leaves, pulling off the thin film that grows there and eating it.`, worth: 3, log: (n) => `${n} grazed on a plant.` },
  scour: { title: "Picking Over the Decor", say: (n) => `${n} is going over the surface with its little claws, after algae and film.`, worth: 3, log: (n) => `${n} picked algae and film off the decor.` },
  comb: { title: "Fanning for Food", say: (n) => `${n} sits up where the water moves and catches drifting bits of food in its open fans.`, worth: 4, log: (n) => `${n} fished for drifting food with its fans.` },
  dig: { title: "Digging a Burrow", say: (n) => `${n} is down in the ground, scraping mud loose with its legs.`, worth: 5, log: (n) => `${n} worked on its burrow.` },
  haul: { title: "Carrying Mud Out", say: (n) => `${n} holds a lump of mud against its body and sets it down beside the burrow. One lump at a time.`, worth: 6, log: (n) => `${n} carried mud out of its burrow.` },
  den: { title: "In Its Burrow", say: (n) => `${n} rests in its burrow, where it stays damp and safe. Now and then it looks out.`, worth: 3, log: (n) => `${n} rested in its burrow.` },
  molt: { title: "Molting", say: (n) => `${n} has outgrown its shell. It splits across the back, and ${n} flicks out of it backward.`, worth: 6, log: (n) => `${n} molted and left its old shell behind.` },
  soft: { title: "In a New Shell", say: (n) => `${n} has just molted. Its new shell is still soft, so it keeps out of sight until that hardens.`, worth: 3 },
  shell: { title: "Eating a Shed Shell", say: (n) => `${n} is picking at an old shell for the minerals in it. That helps the next one grow hard.`, worth: 5, log: (n) => `${n} ate from a shed shell.` },
  climb: { title: "On the Glass", say: (n) => `${n} is climbing the glass, so you can see it from below.`, worth: 3, log: (n) => `${n} climbed the glass.` },
  deck: { title: "Out of the Water", say: (n) => `${n} is on its way over the basking platform.`, worth: 4, log: (n) => `${n} climbed out onto the platform.` },
  hop: { title: "Off the Ground", say: (n, p) => (p.def.kind === "snail" ? `${n} let go and is drifting back down to the bottom.` : `${n} let go of the bottom and is paddling through open water.`), worth: 4 },
  alarm: { title: "Alarmed", say: (n) => `Something startled ${n}.`, worth: 2 },
  jet: { title: "Jetting Away", say: (n) => `${n} shot off backward on a jet of water, arms trailing.`, worth: 6, log: (n) => `${n} jetted away from a fright.` },
  camo: { title: "Blending in", say: (n) => `${n} lies flat on the bottom, and its colors slowly fade to match.`, worth: 3, log: (n) => `${n} vanished against the bottom.` },
  tuck: { title: "Looking for a Bed", say: (n) => `${n} is on its way to a quiet spot to sleep.` },
  filter: { title: "Filtering the Water", say: (n) => `${n} gapes a little and strains tiny bits of food out of the water.`, worth: 1 },
  shut: { title: "Shut Tight", say: (n) => `${n} snapped its shell shut and will only open again slowly.`, worth: 2 },
  plow: { title: "Plowing Along", say: (n) => `${n} reaches out with its foot, anchors it and drags the shell after it.`, worth: 4, log: (n) => `${n} plowed a little way through the gravel.` },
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
