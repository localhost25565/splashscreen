import type { FoodType } from "#config";
// What a pet can see and do in the tank (implemented by game/tankLife.ts), and decor collision shapes.
import type { Box3, Vector3 } from "three";
import { TANK, type SpeciesId } from "#config";
import type { SubstrateDef } from "#scene/look";
import type { Pet } from "./pet";

export interface Obstacle {
  x: number;
  z: number;
  r: number;
  h: number;
  /** the ground it stands on: `h`, and the hollow's heights, are measured from there */
  base: number;
  /** the placed item it is part of */
  uid?: number;
  /** low enough for snails and shrimp to climb onto (they walk over it instead of round it) */
  walk?: boolean;
  /** part of a live rock: a pet that sits on the rock goes by its real shape instead (`standAt`) */
  rock?: boolean;
  /** a stone or wood: a land pet climbs over its real shape instead of going round */
  hard?: boolean;
  /** hollow decor: the room inside (world center, radius, height) and its doorway (direction, half-width, height) */
  hollow?: { x: number; z: number; r: number; h: number; dx: number; dz: number; w: number; dh: number };
  /** the upper part of this hollow decor (the pineapple's leaves): it stands on the roof, so a pet inside passes under it */
  over?: Obstacle;
}

/** In the doorway channel of a hollow obstacle: the strip running from the room's center out through its door. */
export function inDoorway(o: Obstacle, x: number, z: number, y: number, pr: number) {
  const h = o.hollow;
  if (!h) return false;
  const rx = x - h.x, rz = z - h.z;
  const along = rx * h.dx + rz * h.dz;
  const across = Math.abs(rx * h.dz - rz * h.dx);
  return along > -0.05 && across < h.w - pr * 0.6 && y < o.base + h.dh - pr * 0.4;
}

/** Inside the room of a hollow obstacle. */
export function inRoom(o: Obstacle, x: number, z: number, y: number) {
  const h = o.hollow;
  return !!h && (x - h.x) ** 2 + (z - h.z) ** 2 < h.r * h.r && y < o.base + h.h;
}

/** Under the upper part of a hollow obstacle: in the room below it, or in the doorway. */
export function isUnder(o: Obstacle, p: Vector3, pr: number) {
  return !!o.over && (inRoom(o.over, p.x, p.z, p.y) || inDoorway(o.over, p.x, p.z, p.y, pr));
}

/**
 * Collision with a hollow obstacle. In the doorway: free to pass between its sides and under its top. In the room: kept
 * inside its wall and under its roof. Returns false when p is outside, so the caller treats the obstacle as solid.
 * `from`: where p was before this move, so a fast one can't pass through the wall between two frames.
 */
export function hollowCollide(o: Obstacle, p: Vector3, pr: number, from = p): boolean {
  const h = o.hollow;
  if (!h) return false;
  if (inDoorway(o, p.x, p.z, p.y, pr)) return true;
  const room = inRoom(o, p.x, p.z, p.y) || inRoom(o, from.x, from.z, from.y);
  const rx = p.x - h.x, rz = p.z - h.z;
  const d = Math.hypot(rx, rz);
  const lim = Math.max(0.02, h.r - pr * 0.6);
  // brushing a side or the top of the doorway: held there (when that is the nearest way), not thrown through the wall
  const across = rx * h.dz - rz * h.dx;
  if (rx * h.dx + rz * h.dz > 0 && Math.abs(across) < h.w && h.w > pr * 0.6 && p.y < o.base + h.dh) {
    const side = Math.max(0, Math.abs(across) - h.w + pr * 0.6), over = Math.max(0, p.y - (o.base + h.dh - pr * 0.4));
    if (o.r - Math.hypot(p.x - o.x, p.z - o.z) < side + over) return true; // (at the front of the wall it is out already)
    if (!room || side + over < d - lim) {
      p.x -= Math.sign(across) * side * h.dz;
      p.z += Math.sign(across) * side * h.dx;
      p.y -= over;
      return true;
    }
  }
  if (!room) return false;
  if (d > lim) {
    p.x = h.x + (rx / d) * lim;
    p.z = h.z + (rz / d) * lim;
  }
  const roof = o.base + h.h - pr * 0.5;
  if (p.y > roof) p.y = roof;
  return true;
}

/** A crab's burrow (systems/burrows.ts). */
export interface Burrow {
  /** the middle of its mouth, and the ground there */
  x: number;
  z: number;
  y: number;
  /** which way the heap lies (0 = +Z) */
  turn: number;
  /** lumps of mud carried out so far (config/burrows.ts LUMPS: done) */
  dug: number;
  /** the crab that lives in it, or -1 */
  owner: number;
}

/** A basking platform's deck: it hangs from the end glass at x0 (z0 is the middle of its width), reaching out `len` toward the tank's middle (dir is +1 or -1 along x), its top at height y. */
export interface BaskDeck {
  x0: number;
  z0: number;
  dir: number;
  y: number;
  len: number;
  hw: number;
}

/** Something a seahorse can hold on to with its tail (models/grips.ts), in the tank: `uid` and `n` say which. */
export interface Hold {
  uid: number;
  n: number;
  at: Vector3;
  up: Vector3;
  r: number;
  /** the side its body stands on */
  out: Vector3;
}

/** A point on a plant, stone or wood where a shrimp clings (systems/pickSpots.ts): `uid` and `n` say which. */
export interface PickSpot {
  uid: number;
  n: number;
  /** on a plant (else on stone, wood or an ornament) */
  plant: boolean;
  /** where it is now, and the way out of the surface there */
  at: Vector3;
  out: Vector3;
}

/** Something small a frog hunts: it moves about, and may be gone again (`alive`). */
export interface Prey {
  pos: Vector3;
  /** what it fills the frog up by */
  food: number;
  alive(): boolean;
}

/** The tank as a pet sees it, rebuilt by the game each frame. */
export interface PetWorld {
  temp: number;
  oxygen: number;
  dt: number;
  time: number;
  obstacles: Obstacle[];
  floorAt(x: number, z: number): number;
  /** like floorAt, with the live rock's real shape: what a pet that sits on it stands on */
  standAt(x: number, z: number): number;
  /** what a pet that lives on land walks on: the ground, and the real tops of the stones and wood */
  landAt(x: number, z: number): number;
  /** a springtail or an ant within `maxD` of p that it could catch (one of the nearest), or null */
  prey(p: Vector3, maxD: number): Prey | null;
  /** eat it; false if it got away */
  catchPrey(prey: Prey): boolean;
  /** a fairly level spot on top of the nearest live rock (picked at random), or false when there is none */
  perch(p: Vector3, out: Vector3): boolean;
  /** nearest food position within range, or null */
  /** nearest food this pet eats (`young`: baby brine shrimp too, first) */
  nearestFood(p: Vector3, out: Vector3, diet?: FoodType, young?: boolean): boolean;
  schoolCenter(species: SpeciesId, out: Vector3): number;
  /** after dark fish rest by plants */
  night: boolean;
  /** the pet the player is swimming as in Play mode (others get curious about it) */
  player: Pet | null;
  /** nearest grown algae spot within range (position written to out) */
  nearestAlgae(p: Vector3, out: Vector3): boolean;
  /** nibble algae near p; true if a spot was eaten */
  nibbleAlgae(p: Vector3): boolean;
  /** position of a running bubbler, or false */
  bubblerSpot(out: Vector3): boolean;
  /** nearest plant to rest in */
  nearestPlant(p: Vector3, out: Vector3): boolean;
  /** top of the nearest basking platform's slab (a turtle rests there) and, with `path`, the stairs up to it, or false when there is none */
  baskingSpot(p: Vector3, out: Vector3, path?: Vector3[]): boolean;
  /** the nearest basking platform's deck, or false when there is none */
  baskingDeck(p: Vector3, out: BaskDeck): boolean;
  /** nearest reef piece of a kind: the top of an anemone or coral, or the foot of a live rock's ledge */
  nearestReef(p: Vector3, out: Vector3, what: "anemone" | "coral" | "rock"): boolean;
  /**
   * A stem to hold on to with its tail: one of the free ones on a coral or plant, `near` p or anywhere in the tank, or false
   * when there is none. `again`: the one already in `out`, where it is now (false once it is gone).
   */
  holdOn(p: Vector3, out: Hold, how: "any" | "near" | "again"): boolean;
  /** nearest floating plant: writes a spot just under it */
  nearestFloater(p: Vector3, out: Vector3): boolean;
  /** every pet in the tank (for flocking, chasing, territory) */
  fish: readonly Pet[];
  /** a little burst of bubbles */
  puff(x: number, y: number, z: number): void;
  /** a pet stirs up the sand as it settles in or leaves (flounder): a soft cloud, `r` how far it spreads */
  stirSand(x: number, z: number, r: number, amount: number): void;
  /** what the bottom looks like (scene/look.ts), for a pet that matches it */
  floorLook(): SubstrateDef;
  /** a pet pecks the gravel (goldfish): kicks up sand, leaves waste, may dig up a plant */
  digGravel(f: Pet): void;
  /** a pet takes a bite of a plant (silver dollar, goldfish): leaf bits, a little waste, may uproot it */
  nibblePlant(f: Pet, floating: boolean): void;
  /** nearest food lying on the gravel within reach (for crawlers) */
  nearestSettled(p: Vector3, out: Vector3): boolean;
  /** nearest algae spot on the front (+1) or back (-1) glass, or false when there is none */
  algaeNear(p: Vector3, out: Vector3, wall: 1 | -1): boolean;
  /** nibble algae within r of p; true if some was eaten */
  graze(p: Vector3, r: number): boolean;
  /** a random point under water on a plant (`on` "plants"), on stone, wood or an ornament ("hard") or on either; false if there is none */
  pickSpot(out: PickSpot, on: "plants" | "hard" | "any"): boolean;
  /** the point on item `uid` nearest to p; false when there is none within reach of it */
  pickSpotBy(uid: number, p: Vector3, out: PickSpot): boolean;
  /** the next point to shuffle to from `s`, `reach` away at most and mostly the way it faces; false when there is none */
  pickStep(s: PickSpot, facing: Vector3, reach: number, out: PickSpot): boolean;
  /** where that point is now (leaves sway, pieces get moved); false once it is gone or out of the water */
  pickAgain(s: PickSpot): boolean;
  /** nearest grown tuft of hair algae: writes where it is, and gives the item it grows on (0: there is none) */
  hairNear(p: Vector3, out: Vector3): number;
  /** pull up a tuft of hair algae within r of p; true if there was one */
  eatHair(p: Vector3, r: number): boolean;
  /** nearest droppings or rotting food on the bottom: what a shrimp picks over */
  scrapsNear(p: Vector3, out: Vector3): boolean;
  /** the crab's own burrow; with `claim`, one it takes over or begins, if there is a good place */
  burrow(f: Pet, claim?: boolean): Burrow | null;
  /** where its next lump of mud goes, and putting it down there */
  lumpSpot(b: Burrow, out: Vector3): void;
  dumpLump(b: Burrow): void;
  /** the pet has crept out of its old shell, which stays lying where it is */
  shedShell(f: Pet): void;
  /** nearest shed shell on the bottom */
  moltNear(p: Vector3, out: Vector3): boolean;
  /** a bite of a shed shell within r of p; false when there is none */
  eatMolt(p: Vector3, r: number): boolean;
  /** nearest clutch of eggs worth eating (not the pet's own: `parent` is its id): writes a spot just off them */
  nearestEggs(p: Vector3, out: Vector3, maxD: number, parent: number): boolean;
  /** the inside of the tank's Breeder Box (world space), or false when there is none */
  breederBox(out: Box3): boolean;
  /** a pet snaps at eggs close to it: true if it found one (hard among dense plants) and ate it */
  eatEgg(f: Pet): boolean;
}
