// Pets and the water, run in equal steps of 1/60 s: the real rules of the game, without drawing anything.
import { describe, expect } from "bun:test";
import { emptySave, START, vivaria, type World } from "./kit";

const CYCLE = 1200; // (seconds in one in-game day)
async function tank(w: World, pets: string[], more: (save: any, tank: any) => void = () => {}, name = "Phone") {
  const save: any = emptySave(w.clock.now, "medium", 1000);
  more(save, save.tanks[0]);
  const d = w.device(name, save);
  await d.open(false);
  for (const [i, species] of pets.entries()) d.game.addPet({ name: `Pet ${i}`, species: species as any, seed: i / 10 });
  return d;
}

describe("life in the tank", () => {
  vivaria("shrimp settle on plants, wood and stone, and eat the hair algae there", async (w) => {
    const d = await tank(w, ["cherry", "amano", "ghost", "crystal", "bamboo", "nerite"], (_s, t) => {
      t.items = [
        { uid: 1, id: "wood", x: -2, z: 0, rot: 0.4 },
        { uid: 2, id: "anubias", x: 1.5, z: -0.5, rot: 0 },
        { uid: 3, id: "moss", x: 0, z: 0.8, rot: 0 },
      ];
    });
    const { game } = d, { TANK } = game.config;
    const on = new Map<string, number>(), did = new Set<string>();
    let ate = 0, jump = 0;
    // (the kit leaves out which way surfaces face: here they all face up)
    const wood = game.tank.items.hardPieces();
    for (const p of wood) { const n = p.geo.getAttribute("normal"); for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }
    game.tank.cleaning.setGround(wood);
    const { world } = game.life, eat = world.eatHair;
    world.eatHair = (p: any, r: number) => { const got = eat(p, r); if (got) ate++; return got; };
    const was = new Map<number, any>();
    for (let i = 0; i < 20 * 60 * 6; i++) {
      if (i % 2400 === 0) game.tank.cleaning.growAlgae(20);
      d.play(1 / 20);
      game.state.env.cleanliness = 80;
      game.state.time = 400; // (always daytime)
      for (const f of game.fish as any[]) {
        f.hunger = 90;
        const p = f.pos;
        const off = f.mode === "on" || f.mode === "swim", last = was.get(f.id);
        if (off && last?.off) jump = Math.max(jump, p.distanceTo(last.p));
        was.set(f.id, { p: p.clone(), off });
        if (f.mode !== "on") continue;
        on.set(f.def.id, (on.get(f.def.id) ?? 0) + 1 / 20);
        did.add(f.doing);
        expect(p.y).toBeLessThan(TANK.level);
        expect(Math.abs(p.x)).toBeLessThan(TANK.w / 2);
        expect(Math.abs(p.z)).toBeLessThan(TANK.d / 2);
      }
    }
    if (process.env.VIVARIA_SHOW) console.log(on, did, { ate, jump });
    for (const id of ["cherry", "amano", "ghost", "crystal", "bamboo"]) expect(on.get(id) ?? 0).toBeGreaterThan(20);
    expect(on.has("nerite")).toBe(false);
    for (const what of ["browse", "scour", "comb"]) expect(did.has(what)).toBe(true);
    expect(ate).toBeGreaterThan(0);
    expect(jump).toBeLessThan(0.15); // (nobody is thrown out of the wood as it lets go)
    // everything is taken out of the tank: they let go
    game.state.items.length = 0;
    game.tank.items.rebuild();
    game.tank.items.refreshObstacles();
    d.play(20);
    expect((game.fish as any[]).every((f) => f.mode !== "on")).toBe(true);
  });

  vivaria("a cared-for tank gets through a day, and is paid once at midnight", async (w) => {
    const d = await tank(w, ["guppy", "guppy", "tetra", "tetra", "nerite", "cherry"], (s, t) => (t.gear = ["tankS", "tankM", "filter1", "heater"]));
    let midnight = 0;
    for (let i = 0; i < 20; i++) {
      const before = d.game.state.cents;
      d.play(CYCLE / 20);
      if (d.said.some((m) => m.startsWith("Midnight payout")) && !midnight) midnight = d.game.state.cents - before;
      for (const f of d.game.fish) f.hunger = Math.max(f.hunger, 70);
      d.game.state.env.cleanliness = Math.max(d.game.state.env.cleanliness, 80);
    }
    expect(d.said.filter((m) => m.startsWith("Midnight payout"))).toHaveLength(1);
    expect(midnight).toBeGreaterThan(0);
    expect(d.game.corpses).toHaveLength(0);
    expect(d.game.fish.length).toBeGreaterThanOrEqual(6);
  });

  vivaria("the readings and the pets stay within bounds", async (w) => {
    const d = await tank(w, ["guppy", "goldfish", "betta", "cherry", "nerite", "musk", "axolotl"]);
    const { TANK } = d.game.config;
    for (let i = 0; i < 30; i++) {
      d.play(5);
      const { env } = d.game.state;
      for (const k of ["cleanliness", "oxygen"] as const) expect(env[k]).toBeWithin(0, 100.001);
      for (const f of d.game.fish) {
        for (const k of ["hunger", "health", "happiness"] as const) expect(f[k]).toBeWithin(0, 100.001);
        expect(Math.abs(f.pos.x)).toBeLessThan(TANK.w / 2 + 1);
        expect(Math.abs(f.pos.z)).toBeLessThan(TANK.d / 2 + 1);
        expect(f.pos.y).toBeWithin(-1, TANK.h + 1);
      }
    }
  });

  vivaria("neglect: they go hungry, get sick, and then die", async (w) => {
    const d = await tank(w, ["guppy", "guppy"]);
    d.play(60);
    const [f] = d.game.fish;
    expect(f.hunger).toBeLessThan(80);
    for (const p of d.game.fish) Object.assign(p, { hunger: 0, health: 2 });
    d.game.state.env.cleanliness = 5;
    let sick = false;
    for (let i = 0; i < 60 && d.game.fish.length; i++) {
      d.play(10);
      sick ||= d.game.fish.some((p) => p.sick);
      for (const p of d.game.fish) p.hunger = 0;
      d.game.state.env.cleanliness = 5;
    }
    expect(sick).toBe(true);
    expect(d.game.fish).toHaveLength(0);
    expect(d.game.corpses).toHaveLength(2);
    // the dead stay dead after a reload, and don't come back through the save
    d.game.save();
    await d.close();
    await d.open(false);
    expect([d.game.fish.length, d.game.corpses.length]).toEqual([0, 2]);
  });

  vivaria("a paused game stands still", async (w) => {
    const d = await tank(w, ["guppy"]);
    d.game.setPaused(true);
    const before = JSON.stringify(d.saved.tanks[0].fish);
    d.play(30);
    d.game.save();
    expect(JSON.stringify(d.saved.tanks[0].fish)).toBe(before);
    expect(d.game.state.time).toBe(0);
  });

  vivaria("the same start gives the same tank, to the last digit", async (w) => {
    const kinds = ["guppy", "betta", "cherry", "mystery", "goldfish"];
    // (two devices with the same name draw the same random numbers)
    const [a, b] = [await tank(w, kinds), await tank(w, kinds)];
    const left = [a, b].map((d) => {
      w.clock.now = START;
      d.play(120);
      d.game.save();
      return JSON.stringify([d.saved, d.game.fish.map((f) => f.pos.toArray()), d.said]);
    });
    expect(left[1]).toBe(left[0]);
    expect(a.game.fish[0].pos.toArray()).not.toEqual([0, 2, 0]);
  });
});
