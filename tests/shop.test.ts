// The Shop's pets (store/stock.ts): deliveries at 12 AM and 12 PM on the in-game clock, and how the animals are sorted.
import { expect } from "bun:test";
import { START, emptySave, vivaria } from "./kit";
import { BRANCHES, CLASSES, GROUPS, GROUP_OF, SPECIES_IDS, branchOf, classCounts, classOf, headings } from "#config";
import { COLONY_IDS } from "#config/colonies";
import { CREW_IDS } from "#config/crew";
import { defaultState, journalEntry, noteJournal, sanitizeSave, type GameState } from "#save";
import { refreshStock, takeFromStock } from "#store/stock";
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

vivaria("the animals are sorted as science does, each in one branch and class", async () => {
  const all = SPECIES_IDS.map((id) => GROUP_OF[id]), counts = BRANCHES.flatMap((b) => classCounts(b.id, all));
  expect(counts.reduce((n, c) => n + c.n, 0)).toBe(SPECIES_IDS.length);
  for (const c of CLASSES) expect(GROUPS.some((g) => g.of === c.id)).toBe(true);
  expect([classOf(GROUP_OF.axolotl), classOf(GROUP_OF.musk), classOf("isopods"), branchOf(GROUP_OF.octopus), branchOf(GROUP_OF.nardoa)]).toEqual(["amphibians", "reptiles", "crustaceans", "mollusks", "echinoderms"]);
  // a list of several classes is headed by them, one of a single class by its groups
  expect(headings(["shrimp", "ants", "isopods"]).map((h) => h.name)).toEqual(["Crustaceans", "Insects"]);
  expect(headings(["isopods", "shrimp"]).map((h) => h.name)).toEqual(["Shrimp", "Isopods"]);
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

vivaria("ants and the cleanup crew are written into the Collection, and stay there", async () => {
  const state = defaultState();
  noteJournal(state);
  Object.assign(state.env, { antKind: 1, crew: CREW_IDS.map((id) => (id === "isopod" || id === "isopodPied" || id === "springtailBlue" ? 5 : 0)) });
  expect(noteJournal(state).sort()).toEqual(["harvester", "isopod", "springtailBlue"]);
  expect(noteJournal(state)).toEqual([]);
  // another color of isopod is another look, not news; what died out stays written in, in the saved game too
  Object.assign(state.env, { antKind: 0, crew: CREW_IDS.map((id) => (id === "isopodBlue" ? 3 : 0)) });
  expect(noteJournal(state)).toEqual([]);
  const back = sanitizeSave(JSON.parse(JSON.stringify(state))).journal!;
  expect(back.filter((k: string) => (COLONY_IDS as string[]).includes(journalEntry(k)!.species)).sort()).toEqual(["harvester:harvester", "isopod:isopod", "isopod:isopodBlue", "isopod:isopodPied", "springtailBlue:springtailBlue"]);
  expect([journalEntry("isopod:pink"), journalEntry("garden:harvester")]).toEqual([null, null]);
});
