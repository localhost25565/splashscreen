// Plants close to the glass (systems/pressed.ts): the foot can stand right at it, and the leaves bend along it.
import { afterAll, expect, test } from "bun:test";
import { Matrix4, Quaternion, Vector3 } from "three";
import { bowlRadius, CATALOG, keepInTank, setTankSize, TANK, tankSize } from "#config";
import { plantGeometry } from "#models/items";
import { alongGlass, firmParts, pressed } from "#systems/pressed";

const was = tankSize();
afterAll(() => setTankSize(was));
const UP = new Vector3(0, 1, 0);
const stand = (x: number, z: number, turn = 0) => new Matrix4().compose(new Vector3(x, 0.3, z), new Quaternion().setFromAxisAngle(UP, turn), new Vector3(1, 1, 1));

test("in the middle of the tank a plant keeps its model", () => {
  setTankSize("medium");
  expect(pressed(plantGeometry("rotala"), stand(0, 0))).toBeNull();
});

for (const { id } of CATALOG.filter((c) => c.kind === "plant" && !c.floating))
  test(`${id} against the glass stays inside it, all over`, () => {
    const g = plantGeometry(id), v = new Vector3(), was = Float32Array.from(g.getAttribute("position").array);
    for (const size of ["medium", "tiny"] as const) for (const turn of [0, 1, 2.5, 4]) {
      setTankSize(size);
      // in a corner, as near as its stems can go
      const box = { x: 0, z: 0 };
      for (const p of firmParts(g)) {
        v.copy(p).applyAxisAngle(UP, turn);
        box.x = Math.max(box.x, v.x);
        box.z = Math.max(box.z, v.z);
      }
      const at = TANK.round ? keepInTank({ x: 1, z: 1 }, 0.3, 0.3) : { x: TANK.w / 2 - box.x - 0.04, z: TANK.d / 2 - box.z - 0.04 };
      const m = stand(at.x, at.z, turn), out = pressed(g, m);
      const pos = (out ?? g).getAttribute("position");
      let past = -Infinity;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos as never, i).applyMatrix4(m);
        past = Math.max(past, TANK.round ? (v.y > TANK.h + TANK.head ? -1 : Math.hypot(v.x, v.z) - bowlRadius(v.y)) : Math.max(Math.abs(v.x) - TANK.w / 2, Math.abs(v.z) - TANK.d / 2));
      }
      expect(past).toBeLessThan(0);
    }
    expect(Float32Array.from(g.getAttribute("position").array)).toEqual(was); // (every plant of its kind shares the model)
  });

test("a leaf turns up the glass, under the surface, and keeps its length", () => {
  setTankSize("medium");
  const length = (l: Vector3[]) => l.slice(1).reduce((s, p, i) => s + p.distanceTo(l[i]), 0);
  const x = TANK.w / 2 - 0.3, out = Array.from({ length: 10 }, (_, i) => new Vector3(x + i * 0.1, 1 + i * 0.05, 0));
  const up = alongGlass(out)!;
  expect(up[9].y).toBeGreaterThan(out[9].y + 0.3);
  expect(length(up) / length(out)).toBeWithin(0.9, 1.05);
  const high = alongGlass(out.map((p) => p.clone().setY(p.y + TANK.level - 1.5)))!;
  expect(Math.max(...high.map((p) => p.y))).toBeLessThan(TANK.level);
  expect(length(high) / length(out)).toBeWithin(0.85, 1.05);
});
