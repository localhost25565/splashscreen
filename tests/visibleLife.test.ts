// Visible life (step 6 of wiki/v3-plan.md): torn fins that mend, bitten leaves that grow back, snails' trails. All of it is only
// what you see, so the rules (health, hunger, prices) must not notice it, and older saves must open as before.
import { describe, expect, test } from "bun:test";
import { FINS, LEAVES, TRAILS } from "#config/visibleLife";
import { floorHeight } from "#scene/ground";
import { trailLook } from "#scene/trailLook";
import { TANK } from "#config";
import { type Crawler, Trails } from "#systems/trails";
import { emptySave, MINUTE, vivaria, type World } from "./kit";

const guppy = { id: 1, species: "guppy", variant: "red", seed: 0.5, name: "Ruby", hunger: 90, happiness: 90, health: 100, x: 0, y: 2, z: 0 };
const sword = { id: "sword", uid: 100, x: 1, z: 0, rot: 0, size: 1 };
async function tank(w: World, fish: object = {}, plant: object = {}, name = "Phone") {
  const save: any = emptySave(w.clock.now, "medium");
  save.tanks[0].fish = [{ ...guppy, ...fish }];
  save.tanks[0].items = [{ ...sword, ...plant }];
  const d = w.device(name, save);
  await d.open(false);
  return d;
}

describe("fins", () => {
  vivaria("a bite tears them, never more than the most, and they grow back clear before they take on color", async (w) => {
    const d = await tank(w), f = d.game.fish[0], u = f.model.uniforms;
    expect([f.torn, f.regrown]).toEqual([0, 0]);
    f.tearFins(8);
    expect(f.torn).toBeCloseTo(FINS.bite + 8 * FINS.perHp, 6);
    for (let i = 0; i < 20; i++) f.tearFins(15);
    expect(f.torn).toBe(FINS.most);
    let last = f.torn;
    for (let t = 0; t < 1400 && f.regrown > 0; t += 20) {
      Object.assign(f, { hunger: 95, happiness: 95 });
      d.game.state.env.cleanliness = 95;
      d.play(20);
      expect(f.torn).toBeLessThanOrEqual(last);
      expect(f.regrown).toBeGreaterThanOrEqual(f.torn);
      expect(u.uTorn!.value).toBeCloseTo(f.torn, 3);
      last = f.torn;
    }
    expect([f.torn, f.regrown]).toEqual([0, 0]);
  });

  vivaria("illness nobody treats frays them, up to a limit; medicine mends them", async (w) => {
    const d = await tank(w, { sick: true, health: 40 }), f = d.game.fish[0];
    for (let i = 0; i < 20; i++) f.mendFins(60, true);
    expect(f.torn).toBeCloseTo(FINS.rotMost, 6);
    f.treated = 100;
    f.mendFins(60, true);
    expect(f.torn).toBeCloseTo(FINS.rotMost - 60 * FINS.heal * FINS.cure, 6);
    // hungry or in bad water they don't heal
    const was = f.torn;
    f.mendFins(60, false);
    expect(f.torn).toBe(was);
  });

  vivaria("how torn it is changes nothing but the look", async (w) => {
    const run = async (torn: number) => {
      const d = await tank(w, torn ? { torn, regrown: torn } : {}, {}, "Phone"), f = d.game.fish[0];
      d.play(30);
      const now = [f.health, f.hunger, f.happiness, f.pos.x, f.pos.y, f.pos.z, d.game.state.cents];
      await d.close();
      return now;
    };
    const w2 = await run(0.6), plain = await run(0);
    expect(w2.slice(0, 3).map((x) => +x.toFixed(3))).toEqual(plain.slice(0, 3).map((x) => +x.toFixed(3)));
  });

  vivaria("illness shows, and is gone with it", async (w) => {
    const d = await tank(w, { sick: true, health: 25 }), f = d.game.fish[0], ill = f.model.uniforms.uIll!;
    d.play(5);
    expect(ill.value).toBeGreaterThan(0.6);
    Object.assign(f, { sick: false, health: 100 });
    d.play(20);
    expect(ill.value).toBe(0);
  });

  vivaria("every kind of pet can show illness", async (w) => {
    const d = await tank(w), kinds = Object.keys(d.game.config.SPECIES), without: string[] = [];
    for (const species of kinds) {
      d.game.addPet({ name: species, species: species as any });
      const f = d.game.fish.at(-1)!;
      expect(f.def.id).toBe(species as any);
      if (!f.model.uniforms.uIll) without.push(species);
      f.tearFins(10); // (those without such fins just don't mind)
      f.updateMood(0.1);
    }
    expect(without).toEqual([]);
  });
});

describe("leaves", () => {
  vivaria("bites add up on the nearest plant, grow back, and are cut off with a trim", async (w) => {
    const d = await tank(w), { items } = d.game.tank, it = d.game.state.items[0], at = d.game.fish[0].pos.clone().set(1, 1, 0.1);
    const mesh = () => (items as any).meshes.get(it.uid), healthy = mesh().material;
    items.chewNear(at.clone().set(-3, 1, 0), 0.8); // (too far off)
    expect(it.chewed).toBeUndefined();
    items.chewNear(at, 0.8);
    expect(it.chewed).toBeCloseTo(LEAVES.bite, 6);
    expect(mesh().material).not.toBe(healthy);
    expect(mesh().geometry.getAttribute("aRest")).toBeDefined();
    for (let i = 0; i < 100; i++) items.chewNear(at, 0.8);
    expect(it.chewed).toBe(1);
    const size = it.size;
    d.play(30);
    expect(it.chewed!).toBeCloseTo(1 - 30 * LEAVES.heal, 2);
    expect(it.size!).toBeGreaterThanOrEqual(size!); // (it grows as ever)
    it.chewed = LEAVES.heal * 3;
    d.play(10);
    expect(it.chewed).toBeUndefined();
    expect(mesh().material).toBe(healthy);
    it.chewed = 0.5;
    items.trim(it);
    expect(it.chewed).toBeUndefined();
  });

  vivaria("the scissors leave a plant as tall as where they cut it", async (w) => {
    const d = await tank(w, {}, { size: 1.3 }), { items } = d.game.tank, it = d.game.state.items[0], m = (items as any).meshes.get(it.uid);
    const spot = (share: number) => d.game.fish[0].pos.clone().set(it.x, m.position.y + m.geometry.boundingBox.max.y * m.scale.y * share, it.z);
    expect(items.cutSize(it, spot(0.8))).toBeCloseTo(1.3 * 0.8, 1);
    expect(items.cutSize(it, spot(1))).toBeCloseTo(1.2, 2); // (a snip at the very top still takes some)
    expect(items.cutSize(it, spot(0.1))).toBe(0.65); // (and one at the foot leaves it as small as a cut can)
    const to = items.cutSize(it, spot(0.7));
    expect(items.cutOff(it, to, 12).length).toBeGreaterThan(0);
    expect(items.trim(it, to)).toBe(1);
    expect(it.size).toBe(to);
  });
});

describe("saves", () => {
  vivaria("torn fins and bitten leaves are kept, and nothing is written for whole ones", async (w) => {
    const d = await tank(w, { torn: 0.4, regrown: 0.5 }, { chewed: 0.3 });
    d.game.save();
    expect(d.saved.tanks[0].fish[0]).toMatchObject({ torn: 0.4, regrown: 0.5 });
    expect(d.saved.tanks[0].items[0]).toMatchObject({ chewed: 0.3 });
    await d.close();
    await d.open(false);
    expect([d.game.fish[0].torn, d.game.fish[0].regrown, d.game.state.items[0].chewed]).toEqual([0.4, 0.5, 0.3]);
    const whole = await tank(w, {}, {}, "Laptop");
    whole.game.save();
    for (const k of ["torn", "regrown"]) expect(whole.saved.tanks[0].fish[0]).not.toHaveProperty(k);
    expect(whole.saved.tanks[0].items[0].chewed).toBeUndefined();
  });

  vivaria("nonsense in a save is put right", async (w) => {
    const d = await tank(w, { torn: 7, regrown: -2 }, { chewed: "lots" }), f = d.game.fish[0];
    expect([f.torn, f.regrown, d.game.state.items[0].chewed]).toEqual([1, 1, undefined]);
  });

  vivaria("both grow back while you are away, but a sick fish's fins stay as they were", async (w) => {
    const d = await tank(w, { torn: 0.8, regrown: 0.8 }, { chewed: 0.9 }), sick = await tank(w, { torn: 0.5, regrown: 0.5, sick: true, health: 40 }, {}, "Laptop");
    await d.close();
    await sick.close();
    await w.pass(10 * MINUTE);
    await d.open(false);
    await sick.open(false);
    const f = d.game.fish[0];
    expect(f.torn).toBeCloseTo(0.8 - 600 * FINS.heal, 1);
    expect(f.regrown).toBeCloseTo(0.8 - 600 * FINS.color, 1);
    expect(d.game.state.items[0].chewed!).toBeCloseTo(0.9 - 600 * LEAVES.heal, 1);
    expect(sick.game.fish[0].torn).toBeCloseTo(0.5, 2);
  });
});

describe("trails", () => {
  const snail = (x: number, surface = "floor"): Crawler => ({ id: 1, surface, length: 0.5, pos: surface === "floor" ? { x, y: floorHeight(x, 0.3), z: 0.3 } : { x, y: 1.5, z: TANK.d / 2 } });
  const crawl = (t: Trails, surface: string) => {
    for (let i = 0; i <= 100; i++) t.update(1 / 60, [snail(-1 + i / 50, surface)], "sand");
    t.update(0.5, [], "sand");
  };
  const marks = (map: { image: unknown } | null, flat: number) => Array.from((map!.image as { data: Uint8Array }).data).filter((v) => v !== flat).length;

  test("Low has none, and then nothing is made or kept", () => {
    expect(TRAILS.low.fine).toBe(0);
    const t = new Trails();
    t.use(TRAILS.low.fine, TRAILS.low.lasts);
    crawl(t, "floor");
    crawl(t, "front");
    expect([trailLook.on.value, trailLook.ground.value]).toEqual([0, null]);
  });

  test("High: a furrow in the sand, grazed film on the glass, and both fade away for good", () => {
    const t = new Trails();
    t.use(TRAILS.high.fine, TRAILS.high.lasts);
    t.update(1, [snail(0)], "sand");
    expect(trailLook.ground.value).toBeNull(); // (one that sits still leaves nothing)
    crawl(t, "floor");
    expect(marks(trailLook.ground.value, 128)).toBeGreaterThan(100);
    expect(marks(trailLook.glass.value, 0)).toBe(0);
    crawl(t, "front");
    expect(marks(trailLook.glass.value, 0)).toBeGreaterThan(100);
    for (let i = 0; i < TRAILS.high.lasts + 3; i++) t.update(1, [], "sand");
    expect([marks(trailLook.ground.value, 128), marks(trailLook.glass.value, 0)]).toEqual([0, 0]);
    t.reset();
    expect([trailLook.on.value, trailLook.glass.value]).toEqual([0, null]);
  });

  test("a snail put down somewhere else draws no line across the tank", () => {
    const t = new Trails();
    t.use(TRAILS.high.fine, TRAILS.high.lasts);
    for (const x of [-3, 3, -3]) t.update(0.1, [snail(x, "front")], "sand");
    expect(trailLook.glass.value).toBeNull();
    t.reset();
  });
});
