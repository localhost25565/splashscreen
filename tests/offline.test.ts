// Time away: what a tank went through while the game was closed.
import { describe, expect } from "bun:test";
import { DAY, emptySave, HOUR, MINUTE, START, vivaria, type World } from "./kit";

const SECOND = 1000;
/** a tank with one guppy in it, closed; `more` changes its save */
async function away(w: World, ms: number, more: (save: any, tank: any) => void = () => {}) {
  const save: any = emptySave(START, "medium");
  save.tanks[0].fish = [{ id: 1, species: "guppy", variant: "red", seed: 0.5, name: "Ruby", hunger: 80, happiness: 80, health: 100, x: 0, y: 2, z: 0 }];
  more(save, save.tanks[0]);
  const d = w.device("Phone", save);
  await w.pass(ms);
  await d.open(false);
  return d.game;
}

describe("time away", () => {
  vivaria("under a minute changes nothing", async (w) => {
    const g = await away(w, 59 * SECOND);
    expect(g.messages).toEqual([]);
    expect(g.fish[0]).toMatchObject({ hunger: 80, health: 100, happiness: 80 });
    expect(g.state.env.cleanliness).toBe(95);
  });

  vivaria("ten minutes: a bit hungrier and dirtier, nobody is hurt", async (w) => {
    const g = await away(w, 10 * MINUTE);
    expect(g.messages[0]).toBe("Welcome back! You were away 10 min. The fish missed you!");
    expect(g.fish[0].hunger).toBeCloseTo(80 - 600 * 0.02, 5);
    expect(g.fish[0].health).toBe(100);
    expect(g.state.env.cleanliness).toBeCloseTo(95 - 600 * 0.008, 5);
    expect(g.state.env.temp).toBeCloseTo(24, 5); // (a third of the way to the room's 22 °C)
  });

  vivaria("twenty minutes are free of illness, one more second isn't", async (w) => {
    expect((await away(w, 20 * MINUTE)).fish[0].health).toBe(100);
    expect((await away(w, 1 * SECOND, (s, t) => (s.savedAt = t.savedAt = START))).fish[0].health).toBeLessThan(100);
  });

  vivaria("a year is no worse than an hour, and nobody dies", async (w) => {
    const weak = (s: any, t: any) => {
      t.savedAt = w.clock.now;
      Object.assign(t.env, { cleanliness: 5 });
      t.fish = [100, 60, 26, 25, 12, 1].map((health, i) => ({ ...t.fish[0], id: i + 1, name: `Pet ${i}`, health, hunger: 0 }));
    };
    const hour = await away(w, HOUR, weak), year = await away(w, 365 * DAY, weak);
    const health = (g: typeof hour) => g.fish.map((f) => f.health);
    expect(health(year)).toEqual(health(hour));
    expect(year.corpses).toHaveLength(0);
    // health stops at 25, and those already under it stay where they were
    expect(health(hour).slice(1)).toEqual([25, 25, 25, 12, 1]);
    expect(year.fish.every((f) => f.hunger === 0)).toBe(true);
    expect(year.state.env.cleanliness).toBe(5);
    expect(year.messages[0]).toContain("got sick while you were gone");
  });

  vivaria("doesn't count while the game was paused", async (w) => {
    const d = w.device("Phone", emptySave(START, "medium"));
    await d.open(false);
    d.game.addPet({ name: "Ruby" });
    d.game.setPaused(true);
    await d.close();
    await w.pass(5 * HOUR);
    await d.open(false);
    expect(d.game.messages).toEqual([]);
    expect(d.game.fish[0].hunger).toBe(80);
  });

  vivaria("a clock set back doesn't count as time away, or make time run backward", async (w) => {
    const g = await away(w, 0, (s, t) => (s.savedAt = t.savedAt = START + 3 * DAY));
    expect(g.messages).toEqual([]);
    expect(g.fish[0]).toMatchObject({ hunger: 80, health: 100 });
  });

  vivaria("each tank counts from when it was last on screen, without the paused time", async (w) => {
    const d = w.device("Phone", emptySave(START, "medium"));
    await d.open(false);
    d.game.addPet({ name: "Ruby" });
    d.game.addTank("Second", "medium");
    d.game.goToTank(1);
    await w.pass(10 * MINUTE);
    d.game.setPaused(true);
    await w.pass(2 * HOUR);
    d.game.setPaused(false);
    await w.pass(5 * MINUTE);
    d.game.goToTank(0);
    expect(d.said.at(-1)).toBe("Welcome back! You were away from Habitat 1 15 min. The fish missed you!");
    expect(d.game.fish[0].hunger).toBeCloseTo(80 - 900 * 0.02, 5);
  });

  vivaria("babies, broods, eggs, plants and salt water carry on", async (w) => {
    const g = await away(w, 2 * MINUTE, (s, t) => {
      t.fish = [
        { ...t.fish[0], id: 1, name: "Baby", grow: 0.3 },
        { ...t.fish[0], id: 2, name: "Mother", brood: { t: 0.1, sire: "red" } },
      ];
      t.items = [{ uid: 5, id: "fern", x: 1, z: 0, rot: 0, size: 0.5 }];
      Object.assign(t.env, { salt: 0.025, evap: 0.01, eggs: [{ s: "angel", m: "", d: "", x: 1, y: 1, z: 0, nx: 0, ny: 1, nz: 0, t: 0.1, n0: 5, n: 5, k: 1 }] });
    });
    const { breeds } = g.config.SPECIES.guppy, hatch = g.config.SPECIES.angel.breeds!.eggs!.hatch;
    expect(g.fish[0].grow).toBeCloseTo(Math.min(1, 0.3 + 120 / (breeds?.grows ?? 180)), 3);
    expect(g.state.fish[1].brood!.t).toBeCloseTo(0.1 + 120 / (breeds?.gestation ?? 240), 5);
    expect(g.state.items[0].size!).toBeGreaterThan(0.5);
    expect(g.state.env.evap!).toBeCloseTo(0.01 + 120 * 0.00008, 5);
    expect(g.state.env.eggs![0].t).toBeCloseTo(0.1 + 120 / hatch, 5);
  });
});

describe("playing offline", () => {
  vivaria("goes on without a server, and everything is sent once it is back", async (w) => {
    const ann = await w.player("Ann", ["Nemo"], 500), bob = await w.player("Bob");
    await w.befriend(ann, bob);
    ann.setOnline(false);
    await w.pass(HOUR);
    ann.game.addPet({ name: "Dory" });
    ann.game.state.cents += 250;
    ann.tap();
    await ann.reload();
    expect(ann.game.mp.online).toBe(false);
    expect(ann.game.state.cents).toBe(750);
    const seen = async () => (await w.finish(bob.game.mp.player(ann.game.mp.profile!.id))).tanks[0].fish.map((f) => f.name).sort();
    expect(await seen()).toEqual(["Nemo"]);
    ann.setOnline(true);
    await w.pass(4 * MINUTE);
    expect(await seen()).toEqual(["Dory", "Nemo"]);
    expect(JSON.parse((await w.ask("select data from saves s join players p on p.id = s.player_id where p.name = 'Ann'"))[0].data).cents).toBe(750);
  });

  vivaria("a name picked offline is registered later; one that got taken is asked for again", async (w) => {
    const a = w.device("Phone"), b = w.device("Tablet");
    for (const d of [a, b]) {
      d.setOnline(false);
      await d.open();
      d.game.mp.queueName("Ann");
      await d.reload();
    }
    expect(a.game.mp.name).toBe("Ann");
    a.setOnline(true);
    await w.pass(MINUTE);
    expect(a.game.mp.profile?.name).toBe("Ann");
    b.setOnline(true);
    await w.pass(MINUTE);
    expect(b.game.mp.profile).toBeNull();
    expect(b.game.mp.nameIssue).toBe('"Ann": That name is taken. Pick another name.');
  });
});
