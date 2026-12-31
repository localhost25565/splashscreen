// The Shop's pets: which are waiting in each of its tanks, deliveries at 12 AM and 12 PM
// on the in-game clock, and the lineup, which changes at 12 AM. What sells out is back with the next delivery.
// Every store fish is an individual (bettas get a random tail / pattern / color / band
// and their own pattern seed), so what you see is exactly what you buy.
import { SPECIES, STORE, STORE_SECTIONS, randomSeed, randomVariant, sectionOf, type SpeciesId } from "#config";
import type { GameState, StockFish, StoreTankSave } from "#save";
import { CYCLE, midnights, twelves } from "#systems/daynight";

const SPECIES_ORDER = Object.keys(SPECIES) as SpeciesId[];

function newFish(species: SpeciesId): StockFish {
  return { variant: randomVariant(species), seed: randomSeed() };
}

/** A delivery tops the tank up: each fish already there may have sold, the rest stay (same objects, so they don't pop). */
function delivery(species: SpeciesId, current: StockFish[]): StockFish[] {
  const kept = current.filter(() => Math.random() >= STORE.soldChance);
  const [lo, hi] = STORE.stock[species];
  // rare species: many deliveries bring none, or just the one when the tank would stand empty
  const rare = SPECIES[species].rare;
  if (rare !== undefined && Math.random() >= rare) return kept.length ? kept.slice(0, hi) : [newFish(species)];
  const n = lo + Math.floor(Math.random() * (hi - lo + 1));
  const out = kept.slice(0, hi);
  while (out.length < n) out.push(newFish(species));
  return out;
}

/** The clock has passed 12 since the last delivery. It stands still while the game is paused or closed, so being away for
 *  as long as half an in-game day brings one too. */
function due(t: StoreTankSave, time: number, now: number) {
  const away = (now - t.at) / 1000 - (time - t.time);
  return twelves(time) !== twelves(t.time) || away >= CYCLE / 2;
}

/** Make sure every species has a store tank and deliveries are up to date. Returns true if anything changed. */
export function refreshStock(state: GameState, now = Date.now(), hold?: SpeciesId): boolean {
  let changed = false;
  state.store ??= [];
  for (const sp of SPECIES_ORDER) {
    let t = state.store.find((x) => x.species === sp);
    if (!t) {
      t = { species: sp, fish: [], time: 0, at: 0 };
      state.store.push(t);
    }
    // `hold`: the player is looking at a fish in this tank, so the delivery waits a moment
    if (sp !== hold && due(t, state.time, now)) {
      t.fish = delivery(sp, t.fish);
      t.time = state.time;
      t.at = now;
      changed = true;
    }
  }
  state.store.sort((a, b) => SPECIES_ORDER.indexOf(a.species) - SPECIES_ORDER.indexOf(b.species));
  return changed;
}

// ------------------------------------------------------------ shelf lineup
// Not every species is for sale at once: each section shows at most STORE.maxPerShelf, a window that slides along a fixed
// shuffled order at 12 AM, so every species keeps coming back. It all follows from the in-game clock, so the
// lineup needs no saving and is the same after a reload.

/** small seeded random generator (mulberry32), so a lineup is the same for the same epoch */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled<T>(list: T[], seed: number): T[] {
  const out = list.slice(), r = seeded(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** the saltwater pets come in three sections: fish, invertebrates and the rarer ones */
function saltRow(id: SpeciesId) {
  const d = SPECIES[id];
  return d.kind !== "fish" ? 1 : d.rare !== undefined ? 2 : 0;
}

/** one section's species this rotation: a window of at most `max` that slides along a fixed shuffled cycle */
function shelfWindow(all: SpeciesId[], key: number, epoch: number) {
  const max = STORE.maxPerShelf;
  const cycle = shuffled(all, 7919 + key * 101);
  let window = cycle;
  if (cycle.length > max) {
    const start = (epoch * max) % cycle.length;
    window = Array.from({ length: max }, (_, k) => cycle[(start + k) % cycle.length]);
  }
  return window;
}

const FRESH = STORE_SECTIONS.filter((sec) => sec.id !== "saltwater");
const isSalt = (id: SpeciesId) => sectionOf(id) === "saltwater";

/** the species for sale on the in-game day of `time` */
export const shelfLineup = (time: number) => lineupOf(midnights(time));
/** ... and on the day after it */
export const nextLineup = (time: number) => lineupOf(midnights(time) + 1);

function lineupOf(epoch: number): SpeciesId[] {
  const fresh = FRESH.flatMap((sec, i) => shelfWindow(SPECIES_ORDER.filter((id) => sectionOf(id) === sec.id), i, epoch));
  const salt = [0, 1, 2].flatMap((row) => shelfWindow(SPECIES_ORDER.filter((id) => isSalt(id) && saltRow(id) === row), 10 + row, epoch));
  return [...fresh, ...salt];
}

/** Remove a bought fish. */
export function takeFromStock(state: GameState, species: SpeciesId, seed: number) {
  const t = state.store?.find((x) => x.species === species);
  if (!t) return;
  const i = t.fish.findIndex((f) => f.seed === seed);
  if (i >= 0) t.fish.splice(i, 1);
}
