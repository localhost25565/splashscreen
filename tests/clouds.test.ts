// Clouds in the water: stirred-up dust (systems/silt.ts) and octopus ink (models/critters/ink.ts).
import { afterAll, expect, test } from "bun:test";
import { Vector3 } from "three";
import { setTankSize, TANK, tankSize } from "#config";
import { Ink } from "#models/critters/ink";
import { SiltSystem } from "#systems/silt";

const SAND = { id: "sand", a: 0xe6cf9f, b: 0xd8bd88 };
const was = tankSize();
afterAll(() => setTankSize(was));
const at = (m: { instanceMatrix: { array: ArrayLike<number> } }, i: number) => [12, 13, 14].map((k) => m.instanceMatrix.array[i * 16 + k]);

for (const size of ["tiny", "medium"] as const)
  test(`dust settles and is gone, and never leaves the ${size} tank`, () => {
    setTankSize(size);
    const silt = new SiltSystem();
    silt.emit(TANK.w / 2 - 0.1, 0.4, 0, 20, 0.4, 0.6, 1.5, SAND as never);
    expect(silt.n).toBeGreaterThan(20);
    for (let t = 0; t < 13; t += 1 / 30) {
      silt.update(1 / 30);
      for (let i = 0; i < silt.n; i++) {
        const [x, y, z] = at(silt.mesh, i);
        expect(Math.abs(x) <= TANK.w / 2 && Math.abs(z) <= TANK.d / 2 && Number.isFinite(y)).toBe(true);
      }
    }
    expect(silt.n).toBe(0);
    expect(silt.mesh.count).toBe(0);
  });

test("ink stays where it was squirted while the octopus leaves, a thread between them, and fades", () => {
  const ink = new Ink(), siphon = new Vector3(0, 1, 0);
  ink.update(0.1, siphon, 1);
  expect(ink.mesh.visible).toBe(false);
  ink.squirt(siphon, new Vector3(1, 0, 0));
  for (let t = 0; t < 1; t += 1 / 60) ink.update(1 / 60, siphon.setX(siphon.x - 1.5 / 60), 1);
  expect(ink.mesh.visible).toBe(true);
  const xs = Array.from({ length: ink.mesh.count }, (_, i) => at(ink.mesh, i)[0]).sort((a, b) => a - b);
  expect(xs[0]).toBeGreaterThan(siphon.x); // (it doesn't follow the animal)
  expect(xs[xs.length - 1]).toBeGreaterThan(0);
  expect(Math.max(...xs.slice(1).map((x, i) => x - xs[i]))).toBeLessThan(0.2); // (no gap in the thread)
  for (let t = 0; t < 15; t += 1 / 30) ink.update(1 / 30, siphon, 1);
  expect(ink.mesh.visible).toBe(false);
});
