// Pebble Rocks: a cozy pile of three gray stones and one sandy pebble. White Pebbles and Glow Pebbles are the same
// pile in white marble and in glow-in-the-dark green (the Glow Pebbles use glowMat, see scene/materials.ts).
import type { BufferGeometry } from "three";
import { merge } from "#models/geo";
import { rock } from "./kit";

export function pebbleRocks(): BufferGeometry {
  return merge([
    rock(3, 0.42, 1.2, 0.8, 1).translate(0, 0.18, 0),
    rock(5, 0.3, 1.1, 0.9, 1.2).translate(0.5, 0.12, 0.15),
    rock(9, 0.22, 1, 0.8, 1).translate(-0.42, 0.08, 0.25),
    rock(13, 0.16, 1, 0.9, 1, 0x8a7d70, 0xd4c7b5).translate(0.15, 0.05, 0.45),
  ]);
}

/** the same pile, recolored: [base, light] per stone */
function pile(c: [number, number][]): BufferGeometry {
  return merge([
    rock(3, 0.42, 1.2, 0.8, 1, ...c[0]).translate(0, 0.18, 0),
    rock(5, 0.3, 1.1, 0.9, 1.2, ...c[1]).translate(0.5, 0.12, 0.15),
    rock(9, 0.22, 1, 0.8, 1, ...c[2]).translate(-0.42, 0.08, 0.25),
    rock(13, 0.16, 1, 0.9, 1, ...c[3]).translate(0.15, 0.05, 0.45),
  ]);
}

export const whitePebbles = () => pile([[0xcfcbc4, 0xfbfaf7], [0xd6d2ca, 0xffffff], [0xc6c2ba, 0xf4f2ee], [0xdcd6cb, 0xfffdf8]]);

export const glowPebbles = () => pile([[0x6fb88a, 0xcff7d8], [0x7ac494, 0xd9fbe0], [0x68b083, 0xc4f2cf], [0x86cf9d, 0xe4fde8]]);
