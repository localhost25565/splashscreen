// The isopods of the cleanup crew (systems/crew.ts): what becomes of colors kept together.
import { expect } from "bun:test";
import { emptySave, vivaria, type World } from "./kit";
import { CREW_IDS } from "#config/crew";

/** a drained tank, all land, with these isopods in it */
async function bank(w: World, orange: number, blue: number, pied: number) {
  const save: any = emptySave(w.clock.now, "medium");
  const n: Partial<Record<string, number>> = { isopod: orange, isopodBlue: blue, isopodPied: pied };
  Object.assign(save.tanks[0].env, { level: 0, crew: CREW_IDS.map((id) => n[id] ?? 0) });
  const d = w.device("Phone", save);
  await d.open(false);
  const { tank: { crew }, state } = d.game, news: string[] = [];
  return {
    news, state,
    /** their life alone, a second at a time */
    hours(h: number, humidity = 90) { for (let i = 0; i < h * 3600; i++) news.push(...crew.live(1, humidity)); },
    isopods: () => (["isopod", "isopodBlue", "isopodPied"] as const).map((id) => crew.count(id)),
  };
}

vivaria("isopod colors kept together turn blue over hours, and none is lost", async (w) => {
  const b = await bank(w, 15, 0, 15);
  b.hours(0.25);
  expect(b.isopods()[0]).toBeGreaterThan(12); // (slowly)
  expect(b.isopods()[1]).toBeGreaterThan(0);
  expect(b.news).toHaveLength(1);
  b.hours(3);
  const [orange, blue, pied] = b.isopods();
  expect(blue).toBeGreaterThan(orange + pied);
  b.hours(12);
  expect(b.isopods()[0]).toBe(3);
  expect(b.isopods()[2]).toBe(3);
  expect(b.isopods()[1]).toBeWithin(23, 26); // (as many as before, together)
  expect(b.news).toHaveLength(1); // (told once)
});

vivaria("an isopod color on its own stays pure, and a small one still grows", async (w) => {
  const b = await bank(w, 6, 0, 0);
  b.hours(3);
  expect(b.isopods()[0]).toBeGreaterThan(6);
  expect(b.isopods().slice(1)).toEqual([0, 0]);
  expect(b.news).toEqual([]);
});

vivaria("isopods in trouble don't breed, so they don't mix", async (w) => {
  const b = await bank(w, 10, 0, 10);
  b.hours(0.1, 20);
  expect(b.isopods()[1]).toBe(0);
  expect(b.state.env.mixed).toBeUndefined();
});
