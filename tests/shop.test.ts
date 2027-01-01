// The Shop's pets (store/stock.ts): deliveries at 12 AM and 12 PM on the in-game clock, and a lineup for each day.
import { expect } from "bun:test";
import { START, emptySave, vivaria } from "./kit";
import { SPECIES_IDS } from "#config";
import { sanitizeSave, type GameState } from "#save";
import { nextLineup, refreshStock, shelfLineup, takeFromStock } from "#store/stock";
import { GAME_HOUR, clockInfo, nextTwelve } from "#systems/daynight";

const NOON = 6 * GAME_HOUR, MIDNIGHT = 18 * GAME_HOUR;

function shop() {
  const state = { ...emptySave(START, "medium") } as unknown as GameState;
  const tank = (id: string) => state.store!.find((t) => t.species === id)!;
  /** the Shop is looked at when the in-game clock says `time`, `idle` real seconds of standing still since the start */
  const look = (time: number, idle = 0, hold?: "betta") => refreshStock(Object.assign(state, { time }), START + (time + idle) * 1000, hold);
  const buyAll = () => { for (const t of state.store!) for (const f of [...t.fish]) takeFromStock(state, t.species, f.seed); };
  const empty = () => state.store!.filter((t) => !t.fish.length).length;
  return { state, tank, look, buyAll, empty };
}

vivaria("what sells out in the Shop is back at 12 AM and 12 PM", async () => {
  const { state, tank, look, buyAll, empty } = shop();
  look(0);
  expect(state.store!.map((t) => t.species).sort()).toEqual([...SPECIES_IDS].sort());
  expect(empty()).toBe(0);
  for (const twelve of [NOON, MIDNIGHT, NOON + 24 * GAME_HOUR, MIDNIGHT + 24 * GAME_HOUR]) {
    expect(clockInfo(twelve).text).toBe(nextTwelve(twelve - 1).replace(" ", ":00 "));
    buyAll();
    look(twelve - 1);
    expect(empty()).toBe(SPECIES_IDS.length);
    look(twelve);
    expect(empty()).toBe(0);
  }
  // nothing changes in a tank that is being looked at, until the look is over
  const later = NOON + 48 * GAME_HOUR, before = [...tank("betta").fish];
  look(later, 0, "betta");
  expect(tank("betta").fish).toEqual(before);
  expect(tank("betta").time).toBeLessThan(later);
  look(later + 1);
  expect(tank("betta").time).toBe(later + 1);
});

vivaria("coming back to the Shop after 10 minutes brings a delivery, though the clock stood still", async () => {
  const { look, buyAll, empty } = shop();
  look(0);
  buyAll();
  look(60, 9 * 60);
  expect(empty()).toBe(SPECIES_IDS.length);
  look(60, 10 * 60);
  expect(empty()).toBe(0);
});

vivaria("the Shop's lineup lasts from 12 AM to 12 AM", async () => {
  const day = shelfLineup(MIDNIGHT);
  expect(shelfLineup(MIDNIGHT + 12 * GAME_HOUR)).toEqual(day);
  expect(shelfLineup(MIDNIGHT + 24 * GAME_HOUR - 1)).toEqual(day);
  expect(shelfLineup(MIDNIGHT - 1)).not.toEqual(day);
  expect(nextLineup(MIDNIGHT - 1)).toEqual(day);
  // every species has its turn
  expect(new Set(Array.from({ length: 12 }, (_, i) => shelfLineup(i * 24 * GAME_HOUR)).flat()).size).toBe(SPECIES_IDS.length);
});

vivaria("sold out stays sold out in the saved game", async () => {
  const { state, look, buyAll } = shop();
  look(0);
  buyAll();
  const back: GameState = sanitizeSave(JSON.parse(JSON.stringify(state)));
  expect(back.store).toHaveLength(SPECIES_IDS.length);
  refreshStock(back, START + 1000);
  expect(back.store!.every((t) => !t.fish.length)).toBe(true);
});
