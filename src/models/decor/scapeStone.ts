// The plain stones and wood an aquascaper builds with: slate and dragon stone in two sizes, and spider wood. Cut and
// painted by models/scape/hardscape.ts; a few shapes of each, so two bought together aren't twins.
import { type BufferGeometry } from "three";
import { boulder, driftRoot, DRAGON, SLATE, type StoneLook } from "#models/scape/hardscape";

/** how many shapes of each there are */
export const SHAPES = 3;

const stone = (look: StoneLook, size: number, seed: number) => (shape: number): BufferGeometry => boulder(seed + shape * 7, look).scale(size, size * 0.9, size);

export const slate = stone(SLATE, 1, 3);
export const slateSmall = stone(SLATE, 0.58, 5);
export const dragon = stone(DRAGON, 1, 11);
export const dragonSmall = stone(DRAGON, 0.58, 13);

export function branch(shape: number): BufferGeometry {
  const g = driftRoot(21 + shape * 4, 1.5, 1.25).geo;
  g.computeBoundingBox();
  const b = g.boundingBox!;
  return g.translate(-(b.min.x + b.max.x) / 2, 0, -(b.min.z + b.max.z) / 2); // (turned about its middle)
}
