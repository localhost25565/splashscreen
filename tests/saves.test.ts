// The saved game: written, read back, older versions, damaged files.
import { describe, expect } from "bun:test";
import { DAY, emptySave, MINUTE, START, vivaria, type Device } from "./kit";
import { petsOf } from "./kit/trading";

/** what is on the disk, but for the time it was written (and "no gear was moved", which is written two ways) */
const disk = (d: Device) => JSON.parse(JSON.stringify(d.saved, (k, v) => (k === "savedAt" || (k === "gearPos" && !Object.keys(v).length) ? undefined : v)));

describe("a saved game", () => {
  vivaria("a new game starts with a Bowl, a few pets and $5.00, and is the same after closing", async (w) => {
    const d = w.device("Phone");
    await d.open(false);
    expect(d.game.state.cents).toBe(500);
    expect(d.game.state.tank).toBe("tiny");
    expect(d.game.fish.length).toBeGreaterThan(0);
    d.game.save();
    const before = disk(d);
    await d.close();
    await d.open(false);
    d.game.save();
    expect(disk(d)).toEqual(before);
    expect(d.saved.version).toBe(2);
  });

  vivaria("every kind of pet comes back exactly as it was saved", async (w) => {
    const d = w.device("Phone", emptySave(START, "large", 700));
    await d.open(false);
    const { SPECIES } = d.game.config, kinds = Object.values(SPECIES);
    kinds.forEach((s, i) => {
      if (i % 25 === 0) d.game.addTank(`Tank ${i / 25 + 1}`, "large");
      d.game.state.tanks.at(-1)!.fish.push({
        id: 100 + i, species: s.id, variant: s.variants[i % s.variants.length].id, seed: i / 100, name: `Pet ${i}`, since: START - i * DAY,
        hunger: 10 + (i % 90), happiness: 99 - (i % 90), health: 40 + (i % 60), x: (i % 5) - 2, y: 2, z: 0.5,
        ...(i % 3 ? {} : { bred: true }), ...(i % 4 ? {} : { grow: 0.5 }), ...(i % 7 ? {} : { sick: true }), ...(i % 5 ? {} : { rest: 60 }),
        ...(s.pearls ? { pearl: { t: 0.4, q: 0.7, ...pearl(d) } } : {}),
      });
    });
    d.game.save();
    const before = disk(d);
    expect(before.tanks.flatMap((t: any) => t.fish)).toHaveLength(kinds.length);
    await d.close();
    // opened, and every tank visited: the pets are built and packed again
    await d.open(false);
    expect(disk(d).tanks).toEqual(before.tanks);
    for (let i = 1; i < before.tanks.length; i++) d.game.goToTank(i);
    d.game.goToTank(0);
    const facts = (f: any) => [f.id, f.species, f.variant, f.seed, f.name, f.since, f.bred, f.sick, f.pearl?.c, f.pearl?.sh].join();
    expect(disk(d).tanks.map((t: any) => t.fish.map(facts))).toEqual(before.tanks.map((t: any) => t.fish.map(facts)));
  });

  vivaria("plants, stones, gear, storage and settings come back", async (w) => {
    const save: any = emptySave(START, "medium", 4321);
    Object.assign(save, { conditioner: 2, saltMix: 3, storage: { fern: 2, slate: 1 }, storedSizes: { fern: [0.6, 1.2] }, tools: [], paidDay: 4, journal: ["guppy:red"] });
    Object.assign(save.tanks[0], {
      gear: ["tankS", "tankM", "filter1", "heater"],
      items: [{ uid: 21, id: "fern", x: 1.2, z: -0.5, rot: 0.3, size: 0.8 }, { uid: 22, id: "slate", x: -2, z: 0.4, rot: 1, tx: 0.2, sink: 0.3 }],
    });
    Object.assign(save.tanks[0].env, { nutrients: 40, lightLevel: 2, waste: [1, 0.5], algae: [] });
    const d = w.device("Phone", save);
    await d.open(false);
    d.game.save();
    await d.close();
    const s = d.saved;
    expect(s).toMatchObject({ cents: 4321, conditioner: 2, saltMix: 3, storage: { fern: 2, slate: 1 }, storedSizes: { fern: [0.6, 1.2] }, paidDay: 4 });
    expect(s.tanks[0]).toMatchObject({ tank: "medium", gear: ["tankS", "tankM", "filter1", "heater"], items: save.tanks[0].items, env: { nutrients: 40, lightLevel: 2 } });
  });

  vivaria("closing without saving goes back to the last save, not further", async (w) => {
    const d = w.device("Phone", emptySave(START, "medium", 100));
    await d.open(false);
    d.game.addPet({ name: "Nemo" });
    d.game.state.cents = 9999;
    d.crash();
    await d.open(false);
    expect(d.game.state.cents).toBe(100);
    expect(petsOf(d)).toEqual(["Nemo"]);
  });

  vivaria("full storage keeps the last good save", async (w) => {
    const d = w.device("Phone", emptySave(START, "medium", 100));
    await d.open(false);
    d.game.addPet({ name: "Nemo" });
    const good = d.storage.getItem("vivaria.save.v1");
    d.storage.full = true;
    d.game.state.cents = 9999;
    d.game.save();
    expect(d.storage.getItem("vivaria.save.v1")).toBe(good);
    d.storage.full = false;
    await d.close();
    expect(d.saved.cents).toBe(9999);
  });

  vivaria("a backup file brings the whole game to another device", async (w) => {
    const a = w.device("Old phone", emptySave(START, "medium", 777)), b = w.device("New phone");
    await a.open(false);
    a.game.addPet({ name: "Nemo" });
    const file = a.game.saves.exportSave();
    await b.open(false);
    expect(b.game.saves.importSave("not a save")).toBe("That file isn't saved game data.");
    expect(b.game.saves.importSave('{"version":3}')).toBe("That file isn't saved game data.");
    expect(b.game.saves.importSave(file)).toBeNull();
    b.crash();
    await b.open(false);
    b.game.save();
    expect(disk(b)).toEqual(disk(a));
  });
});

const pearl = (d: Device) => {
  const { PEARL_COLORS, PEARL_SHAPES } = d.game.config as any;
  const first = (x: any) => (Array.isArray(x) ? x[0]?.id ?? x[0] : Object.keys(x)[0]);
  return { c: first(PEARL_COLORS), sh: first(PEARL_SHAPES) };
};

describe("an older saved game", () => {
  /** a save as the first version of the game wrote it: one tank, everything flat */
  const v1 = {
    version: 1, cents: 1250, medicine: 2, nextId: 14, time: 900, savedAt: START - MINUTE / 2, food: { flake: 7, pellet: 1 }, stats: { earned: 3000, fed: 20, scrubbed: 5 },
    fish: [{ id: 11, species: "tetra", variant: "classic", name: "Flash", hunger: 70, happiness: 80, health: 90, x: 0, y: 2, z: 0 }, { id: 12, species: "guppy", variant: "red", name: "Ruby", hunger: 60, happiness: 70, health: 100, x: 1, y: 2, z: 0 }],
    items: [{ uid: 13, id: "fern", x: 1, z: 0, rot: 0 }], gear: ["heater"],
    env: { cleanliness: 80, oxygen: 85, temp: 25, targetTemp: 25, bubblerOn: true, heaterOn: true, chillerOn: true, lightOn: true, waste: [] },
    look: { background: "classic", substrate: "sand", owned: ["bg:classic", "sub:sand"] },
  };

  vivaria("from version 1 opens with its pets, money and tank", async (w) => {
    const d = w.device("Phone", v1);
    await d.open(false);
    d.game.save();
    const s = d.saved;
    expect(s).toMatchObject({ version: 2, cents: 1250, medicine: 2, active: 0, food: { flake: 7, pellet: 1, brine: 0 }, stats: { earned: 3000 } });
    expect(petsOf(d)).toEqual(["Flash", "Ruby"]);
    expect(s.tanks).toHaveLength(1);
    expect(s.tanks[0]).toMatchObject({ name: "Habitat 1", tank: "medium" });
    expect(s.tanks[0].gear).toEqual(expect.arrayContaining(["heater", "tankS", "tankM", "filter1"]));
  });

  vivaria("kept under the game's first name is still found", async (w) => {
    const d = w.device("Phone");
    d.storage.setItem("fishtank.save.v1", JSON.stringify(v1));
    await d.open(false);
    expect(d.game.state.cents).toBe(1250);
    d.game.save();
    expect(d.saved.cents).toBe(1250);
  });

  vivaria("gets the stones and plants of the old automatic scenery once, not twice", async (w) => {
    const d = w.device("Phone", v1);
    await d.open(false);
    const stock = { ...d.game.state.storage };
    expect(Object.keys(stock).length).toBeGreaterThan(3);
    await d.reload();
    await d.reload();
    expect(d.game.state.storage).toEqual(stock);
  });

  vivaria("opened by an older copy of the game doesn't lose the newer pieces for good", async (w) => {
    const save: any = emptySave(START, "medium");
    save.tanks[0].items = [{ uid: 21, id: "slate", x: 1, z: 0.5, rot: 0, tx: 0.2618 }, { uid: 22, id: "rotala", x: -1, z: 0, rot: 0 }];
    save.storage = { dragon: 3 };
    const d = w.device("Phone", save);
    await d.open(false);
    d.game.save();
    await d.close();
    // (such a copy drops the pieces and stock it doesn't know, and keeps every number and look)
    const s = d.saved;
    s.tanks[0].items = [];
    delete s.storage;
    d.storage.setItem("vivaria.save.v1", JSON.stringify(s));
    await d.open(false);
    d.game.save();
    expect(d.saved.tanks[0].items.map((i: any) => i.id).sort()).toEqual(["rotala", "slate"]);
    expect(d.saved.storage).toEqual({ dragon: 3 });
  });
});

describe("the shape of the ground", () => {
  /** a hill, as the Landscape tool raises it */
  const hill = (d: Device) => {
    const { ground, state, save } = d.game;
    for (let i = 0; i < 12; i++) ground.sculpt(-1, 0.3, 0.9, "raise", 0.04, "gravel", 99, "medium", "sand");
    ground.saveGround(state.env);
    save();
    return ground.floorHeight(-1, 0.3);
  };

  vivaria("is still there after closing, next to plants of every kind, and brings no plants with it", async (w) => {
    const save: any = emptySave(START, "medium"), ids = ["hairgrass", "rotala", "fittonia", "cushionmoss", "bromeliad", "grass"];
    save.tanks[0].items = ids.map((id, i) => ({ uid: 20 + i, id, x: i - 3, z: 0, rot: 0 }));
    const d = w.device("Phone", save);
    await d.open(false);
    const flat = d.game.ground.floorHeight(-1, 0.3), high = hill(d);
    expect(high).toBeGreaterThan(flat + 0.3);
    await d.reload();
    expect(d.game.ground.floorHeight(-1, 0.3)).toBeCloseTo(high, 1);
    expect(d.game.state.items.map((i: any) => i.id)).toEqual(ids);
  });

  vivaria("isn't mixed up with the plants an earlier version kept under the same names", async (w) => {
    const save: any = emptySave(START, "medium");
    // (a rotala as that version wrote it: number 1, at x -1, z 0)
    save.tanks[0].env.g22 = 1 + 16 * (1960 + 4096 * 2000);
    const d = w.device("Phone", save);
    await d.open(false);
    expect(d.game.state.items.map((i: any) => [i.uid, i.id, i.x, i.z])).toEqual([[22, "rotala", -1, 0]]);
    const high = hill(d);
    await d.reload();
    expect(d.game.ground.floorHeight(-1, 0.3)).toBeCloseTo(high, 1);
    expect(d.game.state.items).toHaveLength(1);
  });

  vivaria("heaped against the bowl's glass slides like the rest and stands up in no spikes", async (w) => {
    const d = w.device("Phone", emptySave(START, "tiny"));
    await d.open(false);
    const { ground, state, save } = d.game;
    // (round the edge, where the grid's outermost points lie behind the glass)
    const edge = (r: number) => Array.from({ length: 72 }, (_, i) => ground.floorHeight(Math.sin((i / 72) * Math.PI * 2) * r, Math.cos((i / 72) * Math.PI * 2) * r));
    const steepest = (r: number) => Math.max(...edge(r).map((h, i, all) => Math.abs(h - all[(i + 1) % 72]))) / ((r * Math.PI * 2) / 72);
    const flat = Math.max(...edge(1.65));
    for (const a of [0, 1.1, 2.6, 4]) for (let i = 0; i < 15; i++) ground.sculpt(Math.sin(a) * 1.4, Math.cos(a) * 1.4, 0.45, "raise", 0.05, "white", 99, "tiny", "sand");
    ground.slideAll("tiny", "sand", () => -Infinity);
    expect(Math.max(...edge(1.65))).toBeGreaterThan(flat + 0.2);
    const now = steepest(1.65);
    expect(now).toBeLessThan(1.2);
    ground.saveGround(state.env);
    save();
    await d.reload();
    expect(d.game.ground.floorHeight(0, 1.65)).toBeCloseTo(ground.floorHeight(0, 1.65), 1);
  });
});

describe("a damaged or edited saved game", () => {
  for (const [what, text] of [["cut off", '{"version":2,"tanks":[{'], ["not a save", '"hello"'], ["from the future", '{"version":9}'], ["without tanks", '{"version":2,"tanks":[]}'], ["empty", ""]])
    vivaria(`that is ${what} starts a new game instead of crashing`, async (w) => {
      const d = w.device("Phone", text);
      await d.open(false);
      expect(d.game.state.cents).toBe(500);
      d.play(1);
    });

  vivaria("with wrong values in it is put right", async (w) => {
    const save: any = emptySave(START, "medium");
    Object.assign(save, { cents: -50, medicine: "lots", nextId: null, active: 7, savedAt: START + 5 * DAY, mpDone: [1, "sent:x", { a: 1 }], food: { flake: 1e99, pellet: -3, brine: "x" } });
    save.tanks[0].fish = [
      { id: 1, species: "unicorn", name: "No" }, "a fish", null, { species: "__proto__" }, { species: "constructor" },
      { id: 2, species: "guppy", variant: "no such look", name: "<b>Bold</b> and far too long a name", hunger: 900, health: -5, happiness: null, x: 1e6, since: START + DAY },
    ];
    save.tanks[0].items = [{ uid: 1, id: "nothing" }, { uid: 2, id: "fern", size: 99, x: "left" }];
    save.tanks[0].gear = ["heater", "heater", "laser", 5];
    save.tanks[0].env = { ...save.tanks[0].env, lightLevel: 1.5, feederHours: 900, eggs: [{ s: "nobody" }], waste: ["a", 1, 2] };
    const d = w.device("Phone", save);
    await d.open(false);
    const { state } = d.game;
    expect(state).toMatchObject({ active: 0, cents: 0, medicine: 1, food: { flake: 9999, pellet: 0, brine: 0 }, mpDone: ["sent:x"], savedAt: START });
    expect(state.gear.filter((g) => !g.startsWith("tank"))).toEqual(["heater"]);
    expect(state.items).toHaveLength(1);
    expect(state.items[0]).toMatchObject({ id: "fern", size: 1.6, x: 0 });
    expect(state.fish).toHaveLength(1);
    expect(state.fish[0]).toMatchObject({ species: "guppy", hunger: 100, health: 0, happiness: 70, x: 50, since: START });
    expect(state.fish[0].name.length).toBeLessThanOrEqual(16);
    expect(state.env).toMatchObject({ lightLevel: 2, feederHours: 8, eggs: [], waste: [1, 2] });
    d.play(1);
  });

  vivaria("keeps the newest 1000 of the gift and sale steps", async (w) => {
    const save: any = emptySave(START, "medium");
    save.mpDone = Array.from({ length: 1500 }, (_, i) => `sent:${i}`);
    const d = w.device("Phone", save);
    await d.open(false);
    expect(d.game.state.mpDone).toHaveLength(1000);
    expect(d.game.state.mpDone!.at(-1)).toBe("sent:1499");
  });
});
