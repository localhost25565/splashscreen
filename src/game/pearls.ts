// The Pearl Collection: pearls harvested from the oysters and mussels wait in the storage under the tank (shared by
// all tanks) until the player sells them. Selling pays what config/pearls.ts says each one is worth.
import { PEARLS_MAX, SPECIES, pearlValue, type PearlSave } from "#config";
import type { GameState } from "#save";

/** what one pearl in the collection sells for, cents */
export const pearlPrice = (p: PearlSave) => pearlValue(p, SPECIES[p.sp]?.pearls);

/**
 * Put a harvested pearl in the collection. Returns it, and the cents paid for the oldest pearl if the collection was
 * full and it had to be sold to make room (0 otherwise).
 */
export function collectPearl(state: GameState, p: Omit<PearlSave, "id" | "at">): { pearl: PearlSave; sold: number } {
  const list = (state.pearls ??= []);
  const pearl: PearlSave = { ...p, id: state.nextId++, at: Date.now() };
  let sold = 0;
  while (list.length >= PEARLS_MAX) sold += pearlPrice(list.shift()!);
  list.push(pearl);
  return { pearl, sold };
}

/** take pearls out of the collection (sold): returns the cents they fetch */
export function removePearls(state: GameState, ids: number[]): number {
  const list = state.pearls ?? [];
  const gone = new Set(ids);
  let cents = 0;
  state.pearls = list.filter((p) => {
    if (!gone.has(p.id)) return true;
    cents += pearlPrice(p);
    return false;
  });
  return cents;
}
