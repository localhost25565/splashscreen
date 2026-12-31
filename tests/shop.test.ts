// The Shop's pets (store/stock.ts): always some of every species, at any time.
import { expect } from "bun:test";
import { START, emptySave, vivaria } from "./kit";
import { SPECIES_IDS } from "#config";
import type { GameState } from "#save";
import { refreshStock, takeFromStock } from "#store/stock";

const MIN = 60_000;

vivaria("the Shop is never out of a pet", async () => {
  // (a save from when they could sell out: an empty tank whose next delivery is a while off)
  const state = { ...emptySave(START, "medium"), store: [{ species: "axolotl", fish: [], restockAt: START + 3 * MIN }] } as unknown as GameState;
  const empty = () => state.store!.filter((t) => !t.fish.length).map((t) => t.species);
  refreshStock(state, START, "axolotl");
  expect(state.store!.map((t) => t.species).sort()).toEqual([...SPECIES_IDS].sort());
  expect(empty()).toEqual([]);
  // delivery after delivery
  for (let i = 1; i <= 200; i++) {
    refreshStock(state, START + i * 8 * MIN);
    expect(empty()).toEqual([]);
  }
  // somebody buys them all, and goes on buying
  for (const t of state.store!) {
    for (let i = 0; i < 20; i++) {
      const bought = t.fish[0];
      takeFromStock(state, t.species, bought.seed, START);
      expect(t.fish.length).toBeGreaterThan(0);
      expect(t.fish).not.toContain(bought);
    }
  }
});
