// How high the water stands in the tank on screen (TANK.level): the player sets it from full to dry with the Landscape
// tool. Water finds its level, so it shows wherever the ground is below it, and a dug hollow stays dry until the level
// reaches it.
//
// Saved in the tank's env as the share of a full tank, a plain number (missing = full): an older copy of the game, cloud
// saves and friends' visits all keep those (see scene/ground.ts).
//
// The pets live in the water, so it is never drained below what the deepest of them needs over the lowest ground: no
// animal is left dry, and none dies of it.
import { TANK, bowlRadius } from "#config";
import { floorHeight } from "./ground";

/** the part of a pet that says how much water it needs */
export interface Swimmer {
  model: { up: number; down: number; radius: number };
}
/** how deep the water has to be for a pet to live in it */
export const draft = (m: Swimmer["model"]) => Math.max(0.4, m.up + m.down + 0.12);

/** the deepest spot: the lowest ground (y) wide enough for the biggest pet, where the water stays longest */
const deep = { x: 0, z: 0, y: 0 };
export const deepSpot = (): Readonly<typeof deep> => deep;

function findDeep(r: number) {
  deep.y = Infinity;
  const hw = Math.max(0, TANK.w / 2 - r - 0.1), hd = Math.max(0, TANK.d / 2 - r - 0.1);
  // (inner spots first, so a flat bed's pool is near the middle)
  for (let k = 0; k <= 12; k++)
    for (let i = 0; i <= 24; i++) {
      const x = (i / 12 - 1) * hw, z = (k / 6 - 1) * hd;
      if (TANK.round && Math.hypot(x, z) > bowlRadius(TANK.sand) - r - 0.1) continue;
      const y = Math.max(floorHeight(x, z), floorHeight(x - r, z), floorHeight(x + r, z), floorHeight(x, z - r), floorHeight(x, z + r));
      if (y + 0.02 * Math.hypot(x, z) < deep.y + 0.02 * Math.hypot(deep.x, deep.z)) Object.assign(deep, { x, z, y });
    }
}

/** the lowest the water can be set with these pets in it (0: it can run dry) */
export function waterNeed(pets: readonly Swimmer[]) {
  findDeep(Math.min(0.6, Math.max(0.1, ...pets.map((p) => p.model.radius))));
  if (!pets.length) return 0;
  return Math.min(TANK.h, deep.y + Math.max(...pets.map((p) => draft(p.model))));
}

/** set TANK.level from the tank's env and what its pets need; true when it moved */
export function fillWater(env: object, pets: readonly Swimmer[]) {
  const share = (env as { level?: number }).level ?? 1;
  const level = Math.min(TANK.h, Math.max(waterNeed(pets), Math.max(0, share) * TANK.h));
  const moved = Math.abs(level - TANK.level) > 0.004;
  if (moved) TANK.level = level;
  return moved;
}

/** there is at least `d` of water over the ground at (x, z) */
export const wet = (x: number, z: number, d: number) => TANK.level - floorHeight(x, z) >= d - 0.005;

/** move a point that has run aground back toward the pool, to the first spot with `d` of water; true when it had to */
export function keepWet(p: { x: number; z: number }, d: number) {
  if (wet(p.x, p.z, d)) return false;
  for (let k = 0.05; k < 1; k += 0.05) {
    const x = p.x + (deep.x - p.x) * k, z = p.z + (deep.z - p.z) * k;
    if (!wet(x, z, d)) continue;
    p.x = x;
    p.z = z;
    return true;
  }
  p.x = deep.x;
  p.z = deep.z;
  return true;
}
