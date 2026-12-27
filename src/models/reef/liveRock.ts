// Live Rock: a piece of old reef, as reef keepers buy it: craggy limestone, bored through by worms and sponges, with a cave
// under its ledge (open to the front, where shy fish shelter) and a hole right through its shoulder. Crusts of pink and
// purple coralline algae and a green film grow over it (drawn per pixel, with its pores: scene/reefSkin.ts).
import type { BufferGeometry } from "three";
import { valueNoise } from "#models/critters/kit";
import { rng } from "#models/geo";
import { ball, blend, carve, cut, join, REEF, ReefMesher, v3 } from "./kit";

const STONE = 0xc2b192;
const SHADE = 0x8f7f69;

/** rough stone: big lumps, knobs, and pits eaten into it. `d` is the distance to the smooth shape. */
export function craggy(d: number, x: number, y: number, z: number, seed: number, k = 1): number {
  if (Math.abs(d) > 0.2) return d; // (nowhere near the skin: no need for the detail)
  const lump = valueNoise(x * 3.1, y * 3.1, z * 3.1, seed) - 0.5, knob = valueNoise(x * 7.7, y * 7.7, z * 7.7, seed + 1) - 0.5, pit = valueNoise(x * 11.5, y * 10, z * 11.5, seed + 2);
  // (the knobs stand up in ridges with sharp gullies between them)
  return d - (lump * 0.2 + (0.16 - Math.abs(knob) * 0.62) * 0.3 - Math.max(0, pit - 0.55) * 0.3) * k;
}

export function liveRock(): BufferGeometry {
  // dents and bored holes, strewn over it
  const r = rng(12), bored: [number, number, number, number][] = [];
  const body = (x: number, y: number, z: number) => {
    let d = ball(x, y, z, -0.36, 0.42, -0.08, 0.38, 0.46, 0.4); // the tall shoulder at the left
    d = join(d, ball(x, y, z, 0.45, 0.2, 0.0, 0.32, 0.34, 0.38), 0.1); // the low one at the right
    d = join(d, ball(x, y, z, 0.12, 0.66, 0.0, 0.52, 0.15, 0.36), 0.1); // the ledge across them
    d = join(d, ball(x, y, z, 0.08, 0.2, -0.34, 0.4, 0.32, 0.14), 0.1); // the back of the cave
    d = join(d, ball(x, y, z, -0.6, 0.08, 0.3, 0.2, 0.2, 0.18), 0.1); // a foot in front
    d = join(d, ball(x, y, z, -0.24, 0.86, -0.08, 0.16, 0.13, 0.16), 0.12); // and a knob on top
    d = cut(d, ball(x, y, z, 0.1, 0.22, 0.2, 0.2, 0.26, 0.38), 0.05); // the cave
    d = cut(d, ball(x, y, z, -0.42, 0.5, 0, 0.085, 0.1, 0.7), 0.05); // the hole through the shoulder
    return d;
  };
  for (let i = 0; i < 400 && bored.length < 34; i++) {
    const x = (r() - 0.5) * 1.8, y = r() * 1, z = (r() - 0.5) * 1.1;
    if (Math.abs(body(x, y, z)) < 0.03) bored.push([x, y, z, 0.035 + r() ** 2 * 0.075]);
  }
  const whole = (x: number, y: number, z: number) => {
    let d = body(x, y, z);
    if (Math.abs(d) < 0.25) for (let i = 0; i < bored.length; i++) {
      const o = bored[i], a = x - o[0], b = y - o[1], c = z - o[2], q = a * a + b * b + c * c;
      if (q < 0.03) d = cut(d, Math.sqrt(q) - o[3], 0.03);
    }
    return Math.max(d, -0.09 - y); // flat underneath, down in the sand
  };
  const m = new ReefMesher();
  m.solid(carve((x, y, z) => Math.max(craggy(whole(x, y, z), x, y, z, 7), -0.09 - y), whole, v3(-1.1, -0.15, -0.75), v3(1.05, 1.2, 0.75), 0.036), REEF.ROCK, (p, n, open, o) =>
    blend(SHADE, STONE, 0.5 + n.y * 0.5, 0.7 + 0.5 * valueNoise(p.x * 5, p.y * 5, p.z * 5, 3), o));
  return m.build();
}
