// Money, hunger pace and pet names.
import { stockPrice, type SpeciesId } from "./species";

export const FISH_NAMES = [
  "Bubbles", "Noodle", "Pickle", "Ziggy", "Mango", "Pebble", "Sunny", "Waffles", "Biscuit", "Comet",
  "Mochi", "Taco", "Sprinkles", "Captain Fin", "Jellybean", "Doodle", "Splash", "Pip", "Nugget", "Blueberry",
  "Marble", "Gizmo", "Coco", "Turbo", "Peanut", "Squiggle", "Rocket", "Ripple", "Maple", "Zoom",
  "Wiggles", "Pudding", "Sushi", "Dumpling", "Bean", "Kiwi", "Olive", "Pretzel", "Muffin", "Cupcake",
  "Gumdrop", "Toffee", "Nacho", "Churro", "Bagel", "Popcorn", "Tofu", "Ramen", "Wasabi", "Pancake",
  "Cookie", "Jelly", "Truffle", "Butterscotch", "Marshmallow", "Lemon", "Peach", "Plum", "Cherry", "Fig",
  "Coral", "Reef", "Tide", "Wave", "Drift", "Lagoon", "Puddle", "Droplet", "Misty", "Seashell",
  "Starfish", "Kelp", "Pearl", "Sandy", "Shimmer", "Glimmer", "Sparkle", "Twinkle", "Glitter", "Gleam",
  "Flash", "Zippy", "Dash", "Scooter", "Zigzag", "Swoosh", "Flicker", "Bolt", "Jet", "Whirl",
  "Finn", "Finley", "Gill", "Scales", "Flipper", "Finnegan", "Sir Swims", "Lady Fin", "Admiral", "Skipper",
  "Bubba", "Blub", "Gulp", "Burble", "Gurgle", "Plop", "Bloop", "Spritz", "Fizz", "Pop",
  "Luna", "Nova", "Orbit", "Cosmo", "Stardust", "Pixel", "Widget", "Button", "Socks", "Mittens",
  "Ziggy Jr", "Goldie", "Rusty", "Ginger", "Pepper", "Basil", "Sage", "Clover", "Willow", "Hazel",
  "Professor", "Duke", "Duchess", "Baron", "Mr Wiggles", "Miss Bubbly", "Captain Pip", "Lil Splash", "Big Tuna", "Tiny Tim",
];

/** Real fish eat about once a day, so the game keeps hunger slow: a full pet lasts ~15-20 minutes and one pinch of flakes ~7. */
export const HUNGER_PACE = 0.3;

export const PAY = {
  feedFlake: 1, // per flake piece eaten while hungry (4 pieces per pinch, below the 6¢ a pinch costs)
  feedPellet: 20, // below the 25¢ a pellet costs, so feeding never turns a profit
  algae: 5,
  grazed: 1, // per algae spot a pet eats by itself (paid out quietly every 5¢); algae only regrows as the tank gets dirtier, so it can't be farmed
  waste: 10,
  shell: 20, // an empty snail shell scrubbed off the gravel
  duckweed: 8, // per full raft's worth of duckweed skimmed off (small, so growing it to skim isn't a money printer)
  checkinBase: 180, // the parents' allowance for a tank...
  checkinPerPet: 10, // ...plus this per healthy pet in it that you bought, weighted by the pet's bioload (see checkinWeight)...
  checkinMax: 800, // ...up to this (about a full Large Tank)
  sellShare: 0.8, // what the Pet Store pays for a pet in perfect shape, as a share of its store price (under 1, so buying and returning pets isn't free)
  sellBredShare: 0.5, // same, for pets bred in your own tank: a well-kept breeding pair earns about as much as the allowance
};

/**
 * What the Pet Store pays for one of your pets, in cents: a share of its store price (rare looks included), times its
 * health, times its mood (a miserable pet fetches half, a happy one the full amount), times how grown it is (so raising
 * the young pays better than selling them newborn). In steps of 5¢, at least 5¢.
 */
export function petSellPrice(p: { species: SpeciesId; variant: string; bred?: boolean; grow?: number; health: number; happiness: number }) {
  const part = (v: number) => Math.min(1, Math.max(0, v / 100));
  const best = stockPrice(p.species, p.variant) * (p.bred ? PAY.sellBredShare : PAY.sellShare);
  return Math.max(5, Math.round((best * part(p.health) * (0.5 + 0.5 * part(p.happiness)) * (p.grow ?? 1)) / 5) * 5);
}

/**
 * How much one bought pet adds to the allowance, in units of PAY.checkinPerPet: its bioload over 0.5, from 0.5 to 3.
 * A big fish counts for more than a snail, so stocking up on the cheapest pets isn't the best way to earn, and since
 * bioload is capped by the tank's capacity, the allowance grows with the tank.
 */
export const checkinWeight = (bioload: number) => Math.min(3, Math.max(0.5, bioload / 0.5));
