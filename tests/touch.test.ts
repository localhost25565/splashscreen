// Touch, water and sand (step 5 of wiki/v3-plan.md): the parts you only see never change a model for good, and Low has none
// of the heavy ones. What the game itself decides is the same on every setting.
import { describe, expect, test } from "bun:test";
import { BufferGeometry, Mesh, Quaternion, Vector3 } from "three";
import { TOUCH } from "#config/touch";
import { setTankSize, TANK } from "#config";
import "#scene/ground"; // (before the water, which it leads to)
import { rippleLook } from "#scene/waterSurface";
import { DECOR_MODELS, PLANT_MODELS } from "#models/items";
import { type Bar, LeafBend, straighten } from "#systems/leafBend";
import { restAt } from "#systems/resting";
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
