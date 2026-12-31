// Touch, water and sand (step 5 of wiki/v3-plan.md): the parts you only see never change a model for good, and Low has none
// of the heavy ones. What the game itself decides is the same on every setting.
import { describe, expect, test } from "bun:test";
import { BufferGeometry, Matrix4, Mesh, Quaternion, Vector3 } from "three";
import { TOUCH } from "#config/touch";
import { setTankSize, TANK } from "#config";
import * as ground from "#scene/ground"; // (before the water, which it leads to)
import type { Material } from "#scene/ground";
import { rippleLook } from "#scene/waterSurface";
import { DECOR_MODELS, PLANT_MODELS } from "#models/items";
import { type Bar, LeafBend, straighten } from "#systems/leafBend";
import { bendParts, bendTips, bendToward, bendWood, limbsOf, MOST_BEND } from "#models/decor/bendWood";
import { holdBent } from "#systems/hardGround";
import { restAt } from "#systems/resting";
import { clearWay, PlayCamera } from "#controls/playCamera";
import { WaveField } from "#systems/waveField";
import { emptySave, START, vivaria } from "./kit";

test("Low has none of the heavier parts, High has all of them", () => {
  expect(Object.keys(TOUCH.low)).toEqual(Object.keys(TOUCH.high));
  expect(Object.values(TOUCH.low).every((v) => v === 0)).toBe(true);
  expect(Object.values(TOUCH.high).every((v) => v > 0)).toBe(true);
});

const places = (g: BufferGeometry) => Array.from(g.getAttribute("position").array);

test("leaves bend round what comes through, and are back exactly as they grew when it is gone", () => {
  for (const id of ["grass", "fern", "sword", "anubias", "hairgrass", "rotala", "bamboo", "caulerpa", "fittonia", "bromeliad"]) {
    const whole = PLANT_MODELS[id](), mesh = new Mesh(whole), bend = new LeafBend(), grown = places(whole), plants = [{ mesh, whole, uid: 1 }];
    whole.computeBoundingBox();
    const y = whole.boundingBox!.max.y * 0.6, bar: Bar = { a: new Vector3(), b: new Vector3(), r: 0.12, v: new Vector3(1.5, 0, 0) };
    bend.most = 500;
    let most = 0;
    for (let t = 0; t < 2; t += 1 / 60) {
      bar.a.set(-1.5 + t * 1.5, y, 0.02);
      bar.b.copy(bar.a).x -= 0.4;
      bend.update(1 / 60, t, plants, [bar]);
      most = Math.max(most, bend.moving);
    }
    expect([id, most > 0]).toEqual([id, true]);
    expect(places(whole)).toEqual(grown); // (the model other plants share is never touched)
    for (let t = 0; t < 40 && bend.moving; t += 1 / 60) bend.update(1 / 60, t, plants, []);
    expect([id, bend.moving]).toEqual([id, 0]);
    expect([id, places(mesh.geometry).every(Number.isFinite), places(mesh.geometry).join() === grown.join()]).toEqual([id, true, true]);
    straighten(mesh);
    expect(mesh.geometry).toBe(whole);
  }
});

describe("decor settles where it is put down", () => {
  const PIECES = ["slate", "slatesmall", "seiryu", "wood", "branch", "castle", "statue", "wreck", "rocks"], NONE = () => -10;

  test("on flat ground every piece stands exactly as it always did", () => {
    for (const id of PIECES) for (const turn of [0, 1.3]) {
      const r = restAt(DECOR_MODELS[id](0), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn), 0.4, -0.2, () => 0.35, NONE);
      expect([id, r.y, r.tip.w]).toEqual([id, 0.35 - 0.05, 1]);
    }
  });

  test("on a slope it lies along it, the same way every time, and not too far over", () => {
    for (const id of PIECES) {
      const rest = () => restAt(DECOR_MODELS[id](0), new Quaternion(), 0, 0, (x) => 0.4 + x * 0.25, NONE), r = rest(), up = new Vector3(0, 1, 0).applyQuaternion(r.tip);
      // (uphill is +x. Spider wood is rooted in the ground: it stays up)
      expect([id, id === "branch" ? up.y > 0.98 : up.x < -0.05, up.y > 0.93]).toEqual([id, true, true]);
      expect(rest()).toEqual(r);
    }
  });

  test("on a stone's edge it leans, with nothing of it deep inside the stone", () => {
    const g = DECOR_MODELS.wood(0), step = (x: number) => (x < 0 ? 0.9 : -10), r = restAt(g, new Quaternion(), 0, 0, () => 0.35, step), pos = g.getAttribute("position"), v = new Vector3();
    expect(new Vector3(0, 1, 0).applyQuaternion(r.tip).x).toBeGreaterThan(0.15);
    let deepest = 0;
    for (let i = 0; i < pos.count; i++) if (v.fromBufferAttribute(pos, i).applyQuaternion(r.tip).x < -0.1 && pos.getY(i) > 0.05) deepest = Math.max(deepest, 0.9 - (v.y + r.y));
    expect(deepest).toBeLessThan(0.13);
  });

  vivaria("a new piece lies as it came to rest after closing too; one from an older save stands as it stood", async (w) => {
    const save: any = emptySave(START, "medium");
    save.tanks[0].items = [{ uid: 21, id: "castle", x: 2, z: 0.4, rot: 0 }];
    const d = w.device("Phone", save);
    await d.open(false);
    const { ground, state } = d.game;
    for (let i = 0; i < 14; i++) ground.sculpt(1.2, 0.2, 1, "raise", 0.04, "sand", 99, "medium", "sand");
    ground.saveGround(state.env);
    d.game.tank.items.settle();
    const old = state.items[0], put = d.game.tank.items.add("slate"), where = () => d.game.state.items.map((it: any) => [it.id, it.lie, it.x, it.z, d.game.tank.items.posOf(it)!.y.toFixed(1)]);
    expect([old.lie, put.lie]).toEqual([undefined, true]);
    d.game.save();
    const before = where();
    await d.reload();
    expect(where()).toEqual(before);
  });
});

describe("ripples on the water", () => {
  const field = (size: "tiny" | "medium" | "large") => {
    setTankSize(size);
    const f = new WaveField();
    f.use(TOUCH.high.waves);
    return f;
  };
  const run = (f: WaveField, seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) f.update(1 / 60);
  };

  test("run through each other and add up", () => {
    const one = field("medium"), two = field("medium"), both = field("medium");
    one.splash(-0.5, 0, 0.4, 0.3);
    two.splash(0.5, 0.2, 0.4, 0.3);
    both.splash(-0.5, 0, 0.4, 0.3);
    both.splash(0.5, 0.2, 0.4, 0.3);
    for (const f of [one, two, both]) run(f, 0.5);
    let high = 0;
    for (let x = -2; x <= 2; x += 0.1) for (let z = -1; z <= 1; z += 0.1) {
      expect(both.heightAt(x, z)).toBeCloseTo(one.heightAt(x, z) + two.heightAt(x, z), 4);
      high = Math.max(high, Math.abs(both.heightAt(x, z)));
    }
    expect(high).toBeGreaterThan(0.001);
  });

  test("stay in the tank, never blow up however much splashes, and die away to nothing", () => {
    for (const size of ["tiny", "medium", "large"] as const) {
      const f = field(size);
      for (let i = 0; i < 90; i++) {
        f.splash(((i * 7) % 11) / 11 * TANK.w - TANK.w / 2, ((i * 5) % 7) / 7 * TANK.d - TANK.d / 2, 1, 1);
        run(f, 0.05);
      }
      run(f, 1);
      const after = Math.abs(f.heightAt(0, 0));
      expect(after).toBeLessThan(0.03);
      expect(f.heightAt(TANK.w, 0)).toBe(0);
      run(f, 15);
      expect([f.heightAt(0, 0), rippleLook.on.value]).toEqual([0, 0]);
    }
  });

  test("go round what stands out of the water", () => {
    const f = field("medium");
    f.solid = () => (x, z) => Math.hypot(x - 0.6, z) < 0.3;
    f.splash(0, 0, 0.6, 0.6);
    run(f, 0.45);
    expect(f.heightAt(0.6, 0)).toBe(0);
    expect(Math.abs(f.heightAt(-0.75, 0)) + Math.abs(f.heightAt(-0.85, 0))).toBeGreaterThan(0);
  });
});

describe("ground too steep to stay slides", () => {
  const NONE = () => -Infinity, heap = (size: "tiny" | "medium" | "large", material: Material) => {
    setTankSize(size);
    ground.loadGround({});
    for (let i = 0; i < 40; i++) ground.sculpt(0, 0, 0.8, "raise", 0.05, material, 999, size, "gravel");
  };
  const steepest = () => {
    let most = 0;
    for (let x = -1.2; x <= 1.2; x += 0.1) for (let z = -1.2; z <= 1.2; z += 0.1) most = Math.max(most, Math.hypot(ground.floorHeight(x + 0.15, z) - ground.floorHeight(x - 0.15, z), ground.floorHeight(x, z + 0.15) - ground.floorHeight(x, z - 0.15)) / 0.3);
    return most;
  };
  const held = (size: "tiny" | "medium" | "large") => {
    const env = {};
    ground.saveGround(env);
    return ground.bedExtra(env, size, "gravel");
  };

  test("until it lies at its natural slope, soil steeper than sand, with none made or lost", () => {
    for (const size of ["tiny", "medium", "large"] as const) {
      heap(size, "sand");
      const top = ground.floorHeight(0, 0), before = held(size);
      ground.slideAll(size, "gravel", NONE);
      const sand = ground.floorHeight(0, 0);
      expect(sand).toBeLessThan(top - 0.1);
      expect(steepest()).toBeLessThan(1);
      expect(held(size).sand).toBeCloseTo(before.sand, 0);
      expect(ground.slideAll(size, "gravel", NONE)).toBeNull(); // (and then it lies still)
      heap(size, "soil");
      ground.slideAll(size, "gravel", NONE);
      expect(ground.floorHeight(0, 0)).toBeGreaterThan(sand + 0.05);
    }
  });

  test("a tank with no bed is bare glass, and stays so when it grows", () => {
    const env = {}, most = (size: "tiny" | "small") => {
      setTankSize(size);
      ground.loadGround(env);
      let top = -Infinity;
      for (let x = -0.5; x <= 0.5; x += 0.05) for (let z = -0.5; z <= 0.5; z += 0.05) top = Math.max(top, ground.floorHeight(x * TANK.w, z * TANK.d));
      return top - ground.minGround();
    };
    ground.bareGround(env, "tiny");
    expect(most("tiny")).toBeCloseTo(0, 5);
    ground.regrowGround(env, "tiny", "small");
    expect(most("small")).toBeCloseTo(0, 5);
  });

  test("into the same shape however many steps a frame it takes", () => {
    const shapes = [1, 4, 1500].map((n) => {
      heap("medium", "sand");
      while (ground.slide(n, "medium", "gravel", NONE));
      return [...ground.copyGround().lift];
    });
    expect(shapes[1]).toEqual(shapes[0]);
    expect(shapes[2]).toEqual(shapes[0]);
  });

  test("but not behind a stone, and not where nobody touched it", () => {
    heap("medium", "sand");
    ground.slideAll("medium", "gravel", NONE);
    const free = ground.floorHeight(0.9, 0);
    heap("medium", "sand");
    ground.slideAll("medium", "gravel", (x) => (Math.abs(x - 0.6) < 0.25 ? 3 : -Infinity));
    expect(ground.floorHeight(1.2, 0)).toBeLessThan(free);
    // (a steep bank from an older save stays)
    heap("medium", "sand");
    const env = {};
    ground.saveGround(env);
    ground.loadGround(env);
    expect(ground.slideAll("medium", "gravel", NONE)).toBeNull();
    ground.sculpt(-3.5, 0, 0.4, "raise", 0.02, "sand", 999, "medium", "gravel");
    const top = ground.floorHeight(0, 0);
    ground.slideAll("medium", "gravel", NONE);
    expect(ground.floorHeight(0, 0)).toBe(top);
  });
});

describe("driftwood is bent to shape", () => {
  const WOODS = [() => DECOR_MODELS.wood(0), () => DECOR_MODELS.branch(0), () => DECOR_MODELS.branch(1), () => DECOR_MODELS.branch(2)];

  test("its branches cover the whole model, and unbent it is just as it was", () => {
    for (const make of WOODS) {
      const g = make(), n = g.getAttribute("position").count;
      expect(limbsOf(g).reduce((s, l) => s + l.sides * l.line.length + 1, 0)).toBe(n);
      const same = bendWood(g, []).getAttribute("position").array, was = g.getAttribute("position").array;
      expect(Math.max(...was.map((v, i) => Math.abs(v - same[i])))).toBeLessThan(1e-5);
    }
  });

  test("a pulled branch goes where it is pulled, no further than wood would, and doesn't tear", () => {
    for (const make of WOODS) {
      const g = make(), tips = bendTips(g, []);
      expect(tips).toHaveLength(4);
      tips.forEach((tip, k) => {
        const l = limbsOf(g).filter((x) => x.bends !== undefined)[k], root = l.line[Math.round(l.bends! * (l.line.length - 1))], arm = tip.clone().sub(root);
        const to = arm.clone().applyAxisAngle(new Vector3(0.3, 0, 1).cross(arm).normalize(), 0.35).add(root), bend = bendToward(g, [], k, to), now = bendTips(g, bend);
        expect(now[k].distanceTo(to)).toBeLessThan(tip.distanceTo(to) * 0.3);
        const far = bendToward(g, bend, k, tip.clone().add(new Vector3(-9, -9, 0)));
        expect(Math.hypot(far[k * 3], far[k * 3 + 1], far[k * 3 + 2])).toBeLessThan(MOST_BEND + 0.001);
        // (no edge of the mesh gets much longer than it was)
        const a = g.getAttribute("position"), b = bendWood(g, far).getAttribute("position"), idx = g.index!, u = new Vector3(), v = new Vector3();
        let most = 0;
        for (let i = 0; i < idx.count; i += 3) most = Math.max(most, u.fromBufferAttribute(b, idx.getX(i)).distanceTo(v.fromBufferAttribute(b, idx.getX(i + 1))) - u.fromBufferAttribute(a, idx.getX(i)).distanceTo(v.fromBufferAttribute(a, idx.getX(i + 1))));
        expect(most).toBeLessThan(0.05);
      });
    }
  });

  test("the posts pets swim round go with it", () => {
    const g = DECOR_MODELS.wood(0), part = [{ x: 0.57, z: 0.09, r: 0.07, h: 1.05 }, { x: -0.55, z: 0.03, r: 0.17, h: 0.22 }], bend = bendToward(g, [], 0, new Vector3(1, 0.5, 0.1)), now = bendParts(g, bend, part);
    expect([now[0].x > 0.65, now[0].h < 1]).toEqual([true, true]);
    expect(now[1].x).toBeCloseTo(-0.55, 5);
  });

  test("hair algae on a branch goes with it, and is not wiped off", () => {
    const g = DECOR_MODELS.wood(0), bend = bendToward(g, [], 0, new Vector3(1.2, 0.5, 0.2)), stands = new Matrix4();
    const l = limbsOf(g).find((x) => x.bends !== undefined)!, i = l.from + l.sides * (l.line.length - 2);
    const hold = { piece: { key: "item1", geo: g, matrix: stands }, at: new Vector3().fromBufferAttribute(g.getAttribute("position") as any, i), out: new Vector3(0, 1, 0) };
    const now = holdBent(hold, { key: "item1", geo: bendWood(g, bend), matrix: stands })!;
    expect(now.at.distanceTo(hold.at)).toBeGreaterThan(0.2);
    expect(now.at.distanceTo(bendTips(g, bend)[0])).toBeLessThan(0.2);
  });

  vivaria("and keeps its shape after closing; a damaged bend does no harm", async (w) => {
    const save: any = emptySave(START, "medium");
    save.tanks[0].items = [{ uid: 21, id: "wood", x: 0, z: 0, rot: 0, bend: [0.3, 0, 0.5] }, { uid: 22, id: "branch", x: 2, z: 0, rot: 0, bend: [99, "x", null, -99] }, { uid: 23, id: "slate", x: -2, z: 0, rot: 0, bend: "no" }];
    const d = w.device("Phone", save);
    await d.open(false);
    await d.reload();
    expect(d.game.state.items.map((i: any) => i.bend)).toEqual([[0.3, 0, 0.5], [0.8, -0.8], undefined]);
    d.play(1);
  });
});

describe("the camera in Play mode", () => {
  const pet = (x: number, y: number, z: number) => ({ pos: new Vector3(x, y, z), room: 0.4, model: { total: 0.4, length: 0.3 } });
  const stone = { x: 0, z: 0, r: 0.4, h: 1, base: 0.35 };
  const follow = (f: ReturnType<typeof pet>, yaw: number, things: (typeof stone)[], seconds = 2, fps = 60, spin = 0) => {
    const c = new PlayCamera(), pos = new Vector3(), look = new Vector3();
    c.obstacles = () => things;
    c.aim(f, yaw, 0, 0, pos, look);
    for (let i = 0; i < seconds * fps; i++) c.aim(f, yaw + (spin * i) / fps, 0, 1 / fps, pos, look);
    return { pos, look };
  };
  const fresh = () => {
    setTankSize("medium");
    ground.loadGround({});
  };

  test("a stone never stays between it and the pet, from any side", () => {
    fresh();
    for (let a = 0; a < 6.28; a += 0.35) for (const y of [0.6, 1, 1.5]) {
      const f = pet(Math.sin(a) * 0.62, y, Math.cos(a) * 0.62), { pos } = follow(f, a, [stone]); // (swimming away from it: the camera is over the stone)
      expect(clearWay(f.pos, pos, [stone], 0.02)).toBe(1);
      expect(Math.hypot(pos.x, pos.z) > 0.4 || pos.y > 1.35).toBe(true);
      expect(pos.distanceTo(f.pos)).toBeGreaterThan(0.15);
    }
  });

  test("against the glass it stays in the water with the pet before it", () => {
    fresh();
    for (const [x, z, yaw] of [[4.4, 0, -Math.PI / 2], [-4.4, 0, Math.PI / 2], [0, 2.15, Math.PI], [0, -2.15, 0], [4.4, 2.1, -2.4]]) {
      const f = pet(x, 1.5, z), { pos, look } = follow(f, yaw, []);
      expect([Math.abs(pos.x) < TANK.w / 2, Math.abs(pos.z) < TANK.d / 2, pos.y < TANK.level]).toEqual([true, true, true]);
      expect(look.clone().sub(pos).angleTo(f.pos.clone().sub(pos))).toBeLessThan(0.45); // (well within the picture)
    }
  });

  test("looks the same at 30 and 120 frames a second, and into a turn", () => {
    fresh();
    const f = pet(1, 1.5, 0), slow = follow(f, 0, [stone], 1, 30, 1), fast = follow(f, 0, [stone], 1, 120, 1);
    expect(slow.pos.distanceTo(fast.pos)).toBeLessThan(0.06);
    const still = follow(f, 1, [], 1, 60);
    expect(Math.atan2(fast.look.x - 1, fast.look.z)).toBeGreaterThan(Math.atan2(still.look.x - 1, still.look.z));
  });
});
