// Pebble Rocks: a little heap of river pebbles, 2 to 8 cm long, worn round by the water: gray, brown and olive stones, some
// speckled like granite, some banded, some with a vein of quartz. White Pebbles are the same heap in milky quartz, Glow
// Pebbles in cast glow-in-the-dark stones (drawn with glowMat, see scene/materials.ts).
import type { BufferGeometry } from "three";
import { PEBBLE, pebbles, type PebblePaint, type PebbleSpec, STONE } from "./stone";

/** the heap: each stone rests on the bed or on the ones below it (heights worked out so that they touch) */
const HEAP: PebbleSpec[] = [
  { at: [-0.02, 0.239, -0.06], half: [0.36, 0.25, 0.29], turn: [0.08, 0.3, 0.1] },
  { at: [0.521, 0.173, 0.063], half: [0.26, 0.18, 0.22], turn: [0.1, -0.5, -0.12] },
  { at: [-0.503, 0.147, 0.162], half: [0.22, 0.155, 0.18], turn: [-0.1, 0.7, 0.1] },
  { at: [0.135, 0.122, 0.291], half: [0.19, 0.12, 0.14], turn: [0.1, 0.2, 0.05] },
  { at: [0.32, 0.148, -0.4], half: [0.21, 0.155, 0.17], turn: [0, 0.4, 0.15] },
  { at: [-0.351, 0.132, -0.345], half: [0.19, 0.135, 0.15], turn: [0.1, -0.4, -0.1] },
  { at: [-0.151, 0.107, 0.308], half: [0.135, 0.095, 0.11], turn: [0, 1.1, 0.1] },
  { at: [0.35, 0.42, 0], half: [0.16, 0.1, 0.125], turn: [0.15, 0.5, -0.3] },
  { at: [-0.6, 0.099, -0.1], half: [0.115, 0.075, 0.095], turn: [0.1, -0.6, 0.45] },
  { at: [0.396, 0.091, 0.322], half: [0.105, 0.068, 0.082], turn: [0, 0.8, 0] },
  { at: [-0.672, 0.088, 0.381], half: [0.095, 0.062, 0.078], turn: [0, 0.3, 0.1] },
  { at: [-0.004, 0.082, 0.455], half: [0.082, 0.053, 0.068], turn: [0, -0.5, 0] },
];

const pebble = (dark: number, light: number, look: number): PebblePaint => ({ kind: STONE.PEBBLE, dark, light, look });
const RIVER = [
  pebble(0x4a5258, 0x8d979c, PEBBLE.VEINED),
  pebble(0x7a6350, 0xbfa88c, PEBBLE.SPECKLED),
  pebble(0x434a50, 0x6d767c, PEBBLE.BANDED),
  pebble(0x6b4636, 0xa8806a, PEBBLE.PLAIN),
  pebble(0x595a45, 0x99987c, PEBBLE.SPECKLED),
  pebble(0x56504a, 0x9a9087, PEBBLE.PLAIN),
  pebble(0x8a7d6a, 0xd2c4ab, PEBBLE.PLAIN),
  pebble(0x5d666b, 0xa3adb1, PEBBLE.SPECKLED),
  pebble(0x41474c, 0x667076, PEBBLE.VEINED),
  pebble(0x6f5a45, 0xb0967a, PEBBLE.BANDED),
  pebble(0x646b6a, 0xa6aeac, PEBBLE.PLAIN),
  pebble(0x4f4238, 0x8a7666, PEBBLE.PLAIN),
];
/** the heap in one stuff: a few shades of it in turn */
const all = (kind: number, shades: [number, number][]): PebblePaint[] => HEAP.map((_, i) => ({ kind, dark: shades[i % shades.length][0], light: shades[i % shades.length][1] }));

export const pebbleRocks = (): BufferGeometry => pebbles(HEAP, RIVER, 0.8);
export const whitePebbles = (): BufferGeometry => pebbles(HEAP, all(STONE.QUARTZ, [[0xc9c5bd, 0xf6f4ef], [0xd0c9bc, 0xfaf6ec], [0xc2c2c0, 0xeeefee], [0xd3cbbb, 0xf7efdf], [0xc6c4c0, 0xf5f4f2]]), 0.8);
export const glowPebbles = (): BufferGeometry => pebbles(HEAP, all(STONE.GLOW, [[0x8fc7a0, 0xd3f5da], [0x9acfa8, 0xdcf8e0], [0x88c29b, 0xcbf0d3], [0xa2d4ac, 0xe3f9e4]]), 0.55);
