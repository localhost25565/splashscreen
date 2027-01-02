// The Shop's pets: which are waiting in each of its tanks, deliveries at 12 AM and 12 PM
// on the in-game clock. Every species is always for sale; what sells out is back with the next delivery.
// Every store fish is an individual (bettas get a random tail / pattern / color / band
// and their own pattern seed), so what you see is exactly what you buy.
import { SPECIES, STORE, randomSeed, randomVariant, type SpeciesId } from "#config";
import type { GameState, StockFish, StoreTankSave } from "#save";
import { CYCLE, twelves } from "#systems/daynight";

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

/** Remove a bought fish. */
export function takeFromStock(state: GameState, species: SpeciesId, seed: number) {
  const t = state.store?.find((x) => x.species === species);
  if (!t) return;
  const i = t.fish.findIndex((f) => f.seed === seed);
  if (i >= 0) t.fish.splice(i, 1);
}
