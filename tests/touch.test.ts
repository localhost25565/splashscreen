// Touch, water and sand (step 5 of wiki/v3-plan.md): the parts you only see never change a model for good, and Low has none
// of the heavy ones. What the game itself decides is the same on every setting.
import { expect, test } from "bun:test";
import { BufferGeometry, Mesh, Vector3 } from "three";
import { TOUCH } from "#config/touch";
import { PLANT_MODELS } from "#models/items";
import { type Bar, LeafBend, straighten } from "#systems/leafBend";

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
