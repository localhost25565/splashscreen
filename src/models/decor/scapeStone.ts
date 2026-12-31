// The plain stones and wood an aquascaper builds with: slate and dragon stone in two sizes, and spider wood. Slate and wood
// are cut and painted by models/scape/hardscape.ts, dragon stone by dragonStone.ts; a few shapes of each, so two bought
// together aren't twins.
import { Vector3, type BufferGeometry } from "three";
import { boulder, driftRoot, SLATE, type StoneLook } from "#models/scape/hardscape";
import { limbsOf } from "./bendWood";
import { dragonStone } from "./dragonStone";

/** how many shapes of each there are */
export const SHAPES = 3;

const stone = (look: StoneLook, size: number, seed: number) => (shape: number): BufferGeometry => boulder(seed + shape * 7, look).scale(size, size * 0.9, size);

export const slate = stone(SLATE, 1, 3);
export const slateSmall = stone(SLATE, 0.58, 5);
export const dragon = (shape: number) => dragonStone(shape, 1, 11 + shape * 7);
export const dragonSmall = (shape: number) => dragonStone(shape + 1, 0.58, 13 + shape * 7);

export function branch(shape: number): BufferGeometry {
  const g = driftRoot(21 + shape * 4, 1.5, 1.25).geo, limbs = limbsOf(g);
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const x = -(b.min.x + b.max.x) / 2, z = -(b.min.z + b.max.z) / 2; // (turned about its middle)
  for (const l of limbs) l.line = l.line.map((p) => new Vector3(p.x + x, p.y, p.z + z));
  return g.translate(x, 0, z);
}
