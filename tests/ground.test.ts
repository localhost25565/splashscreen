// The ground (scene/ground.ts): small gaps in what was laid close up, and glass that was left bare stays bare.
import { expect, test } from "bun:test";
import { TANK } from "#config";
import { setTankSize } from "#config/tank";
import { applyGround, BARE, bareGround, copyGround, floorHeight, glassFloor, groundTop, loadGround, MATERIALS, strata } from "#scene/ground";

const NX = 33, NZ = 13, WHITE = MATERIALS.indexOf("white");
const at = (i: number, k: number) => [(i / (NX - 1) - 0.5) * TANK.w, (k / (NZ - 1) - 0.5) * TANK.d] as const;
const bare = (x: number, z: number) => floorHeight(x, z) < glassFloor() + BARE;

/** white sand `deep` all over, but for these grid points */
function laid(deep: number, gaps: [number, number][]) {
  setTankSize("medium");
  const env = {};
  bareGround(env, "medium");
  loadGround(env);
  applyGround(copyGround().layers.flatMap((layers, i) => {
    if (gaps.some(([a, k]) => k * NX + a === i)) return [];
    const lift = copyGround().lift[i];
    return [{ i, from: { lift, layers }, to: { lift: lift + deep, layers: [{ m: WHITE, t: deep }] } }];
  }), "to");
}
/** how many of the spots round grid point (i, k) show the glass */
function holes(i: number, k: number) {
  const [x, z] = at(i, k);
  let n = 0;
  for (let a = -1.5; a <= 1.5; a += 0.1) for (let b = -1.5; b <= 1.5; b += 0.1) if (bare(x + (a * TANK.w) / (NX - 1), z + (b * TANK.d) / (NZ - 1))) n++;
  return n;
}

for (const [name, gaps] of Object.entries<[number, number][]>({
  "one bare point": [[16, 6]],
  "a gap one point wide": [[14, 6], [15, 6], [16, 6], [17, 6], [18, 6]],
  "one bare cell": [[16, 6], [17, 6], [16, 7], [17, 7]],
  "a gap at the front glass": [[16, 12], [17, 12]],
}))
  test(`${name} in the sand is no hole, and is covered with that sand`, () => {
    laid(0.6, gaps);
    for (const [i, k] of gaps) {
      expect(holes(i, k)).toBe(0);
      expect(groundTop(...at(i, k)).every(([m, w]) => m === WHITE || w < 1e-6)).toBe(true);
      const layers: [number, number][] = [];
      strata(...at(i, k), [], layers);
      expect(layers[0][1] - glassFloor()).toBeLessThan(0.02); // (hardly any of the starting bed under it)
    }
  });

test("glass left bare stays bare", () => {
  laid(0.6, Array.from({ length: 16 }, (_, n): [number, number] => [14 + (n % 4), 5 + Math.floor(n / 4)]));
  for (const [i, k] of [[14, 5], [15, 6], [16, 7]] as const) expect(bare(...at(i, k))).toBe(true);
  bareGround({}, "medium");
  laid(0, []);
  expect(bare(0, 0)).toBe(true);
  expect(bare(TANK.w / 2, TANK.d / 2)).toBe(true);
});
