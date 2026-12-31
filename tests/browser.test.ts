// The whole real game in a real browser: only the few things that main.ts wires together and the other tests can't start.
import { describe, expect, test } from "bun:test";
import { emptySave, START, vivaria } from "./kit";
import { BrowserGame, CHROME } from "./kit/browser";
import { catchUp, petsOf } from "./kit/trading";

if (!CHROME) test.skip("the browser tests need Chrome or Edge on this computer (or its path in BUN_CHROME_PATH)", () => {});
else describe("the real page", () => {
  const save = () => {
    const s: any = emptySave(START, "medium", 1000);
    s.tanks[0].fish = ["guppy", "tetra", "nerite"].map((species, i) => ({ id: i + 1, species, variant: "", seed: i / 10, name: `Pet ${i}`, hunger: 80, happiness: 80, health: 100, x: i - 1, y: 2, z: 0 }));
    return s;
  };

  vivaria("opens a saved game, draws it, plays, saves, and opens it again", async (w) => {
    const g = await BrowserGame.open(w, "Page", { "vivaria.save.v1": save(), "vivaria.player": { skipped: true } }, true);
    expect(await g.ask("game.state.cents")).toBe(1000);
    expect(await g.ask("__test.picture()")).toBeGreaterThan(200); // (a blank or broken picture has only a few colors)
    await g.play(9); // (it saves by itself every 8 seconds)
    const s = await g.saved();
    expect(s.tanks[0].fish.map((f: any) => f.name)).toEqual(["Pet 0", "Pet 1", "Pet 2"]);
    expect(s.time).toBeGreaterThan(7);
    await g.reload();
    expect(await g.ask("game.fish.map((f) => f.name)")).toEqual(["Pet 0", "Pet 1", "Pet 2"]);
    expect(await g.ask("game.state.time")).toBeGreaterThanOrEqual(s.time);
  });

  vivaria("sells, buys and receives pets", async (w) => {
    const ann = await w.player("Ann", ["Nemo", "Dory"], 500), bob = await w.player("Bob", [], 700);
    await w.befriend(ann, bob);
    // Bob goes on in the browser
    await bob.close();
    const g = await BrowserGame.open(w, "Bob", Object.fromEntries(bob.storage.map));
    const nemo = ann.game.ref(ann.game.pet("Nemo")), bobs = { id: JSON.parse(bob.storage.getItem("vivaria.player")!).profile.id, name: "Bob" };
    expect(await w.finish(ann.game.mp.send(bobs, nemo, undefined, 300))).toBeNull();
    await g.play(1);
    expect(await g.until("game.mp.refreshOffers().then(() => game.mp.accept(game.mp.incoming[0]))")).toBeNull();
    await g.play(1);
    expect(await g.ask("game.fish.map((f) => f.name)")).toEqual(["Nemo"]);
    expect((await g.saved()).cents).toBe(400);
    // and gives one back
    expect(await g.until(`(() => { const f = game.fish[0]; return game.mp.send({ id: ${JSON.stringify(ann.game.mp.profile!.id)}, name: "Ann" }, { id: f.id, species: f.def.id, name: f.name, seed: f.seed }); })()`)).toBeNull();
    expect(await g.ask("game.fish.length")).toBe(0);
    expect((await g.saved()).mpOut).toHaveLength(1);
    await catchUp(w);
    expect(await w.finish(ann.game.mp.accept(ann.game.mp.incoming[0]))).toBeNull();
    expect(petsOf(ann)).toEqual(["Dory", "Nemo"]);
    expect(ann.saved.cents).toBe(800);
  });

  vivaria("the same start gives the same saved game", async (w) => {
    const left: string[] = [];
    for (let i = 0; i < 2; i++) {
      w.clock.now = START;
      const g = await BrowserGame.open(w, "Page", { "vivaria.save.v1": save(), "vivaria.player": { skipped: true } });
      await g.play(12);
      left.push(JSON.stringify(await g.saved()));
      await g.close();
    }
    expect(left[1]).toBe(left[0]);
  });
});
