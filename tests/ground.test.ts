// The ground (scene/ground.ts): small gaps in what was laid close up, and glass that was left bare stays bare.
import { expect, test } from "bun:test";
import { TANK } from "#config";
import { setTankSize } from "#config/tank";
import { applyGround, BARE, bareGround, copyGround, floorHeight, glassFloor, groundTop, layerOrder, loadGround, MATERIALS, strata } from "#scene/ground";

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
      strata(...at(i, k), layerOrder(...at(i, k)), layers);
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

/** the front glass at x, as the glass shows it: what lies on top there, leaving out what is thinner than a grain */
function topAtGlass(x: number, cell: number) {
  const layers: [number, number][] = [], z = TANK.d / 2;
  strata(x, z, layerOrder(cell, z), layers);
  for (let l = layers.length - 1; l > 0; l--) if (layers[l][1] - layers[l - 1][1] > 0.004) return layers[l][0];
  return -1;
}
const SOIL = MATERIALS.indexOf("soil"), LAVA = MATERIALS.indexOf("volcanic");
type Stack = [number, number][];
for (const [name, stacks] of Object.entries<Stack[]>({
  "under the sand": [[[WHITE, 0.6]], [[SOIL, 0.2], [WHITE, 0.4]]],
  "between two layers of sand": [[[WHITE, 0.6]], [[WHITE, 0.3], [SOIL, 0.15], [WHITE, 0.15]]],
  "under it in different orders": [[[SOIL, 0.2], [WHITE, 0.3]], [[LAVA, 0.2], [WHITE, 0.3]], [[WHITE, 0.5]], [[LAVA, 0.1], [SOIL, 0.1], [WHITE, 0.2]]],
  "as a film left on it": [[[WHITE, 0.6]], [[WHITE, 0.6], [SOIL, 0.01]]],
}))
  test(`soil ${name} never shows on top, on the ground or behind the glass`, () => {
    laid(0, []);
    applyGround(copyGround().layers.map((layers, i) => {
      const lift = copyGround().lift[i], to = stacks[((i % NX) * 7 + Math.floor(i / NX)) % stacks.length].map(([m, t]) => ({ m, t }));
      return { i, from: { lift, layers }, to: { lift: lift + to.reduce((s, l) => s + l.t, 0), layers: to } };
    }), "to");
    for (let j = 0; j < 320; j++) {
      const x = ((j + 0.5) / 320 - 0.5) * TANK.w;
      expect(topAtGlass(x, x)).toBe(WHITE);
      expect(groundTop(x, 0.3).every(([m]) => m === WHITE)).toBe(true);
    }
  });
