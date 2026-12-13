// Salt water: how salty a tank is, and which pets, plants and gear belong in which water.
//
// Salinity is measured as specific gravity (SG), as reef keepers do: fresh water is 1.000, sea water about 1.025.
// A tank keeps two numbers (GameState.env):
//  - `salt`: the SG above 1.000 the water would have at its full level (what the salt mix put in)
//  - `evap`: the share of the water that has evaporated since the last top-off
// Water evaporates but salt stays behind, so the SG creeps up as the level drops: 1 + salt / (1 - evap). Topping off
// with fresh water puts the level back (evap 0). A fresh water change swaps half the water out and halves the salt.
// A tank's water kind (fresh, brackish or salt) follows from its SG: there is no separate switch to flip, a tank turns
// salty as the salt mix goes in. Only salty water is tracked for evaporation (fresh water evaporates too, but nothing
// changes for the pets, so the game doesn't make a chore of it).

export type WaterKind = "fresh" | "brackish" | "salt";

/** the SG range each kind of pet is happy in */
export const SG_RANGE: Record<WaterKind, [number, number]> = {
  fresh: [1.0, 1.003],
  brackish: [1.005, 1.015],
  salt: [1.02, 1.026],
};
/** what a reef keeper aims for */
export const SG_TARGET = 1.024;
/** one dose of salt mix raises the SG this much (at the full water level): six doses make fresh water a reef */
export const SALT_DOSE = 0.004;
/** most salt a tank can hold (a far over-salted tank, SG 1.040) */
export const SALT_MAX = 0.04;
/** most of the water that can evaporate before the level stops dropping (the lid and glass keep some in) */
export const EVAP_MAX = 0.12;
/** a share of the water evaporates each second: an open tank, at 24 °C (a lid halves it; warm water speeds it up) */
export const EVAP_RATE = 0.00008;
/** SG off its range by this much and the pet is as unhappy as it gets */
export const SG_SPAN = 0.004;

/** the SG of water with `salt` in it, `evap` of it gone */
export const sgOf = (salt: number, evap: number) => 1 + Math.max(0, salt) / (1 - Math.min(EVAP_MAX, Math.max(0, evap)));

/** which kind of water an SG is */
export function waterKind(sg: number): WaterKind {
  if (sg >= 1.017) return "salt";
  if (sg > 1.004) return "brackish";
  return "fresh";
}

/** salinity in parts per thousand (sea water ~35 ppt) */
export const pptOf = (sg: number) => Math.max(0, (sg - 1) * 1340);

/** "1.024", the way a hydrometer reads */
export const sgText = (sg: number) => sg.toFixed(3);

/** 0..1: how well an SG suits a pet that wants `range` (1 inside it, falling to 0 SG_SPAN outside) */
export function salinityScore(sg: number, range: readonly [number, number]) {
  if (sg >= range[0] && sg <= range[1]) return 1;
  const off = sg < range[0] ? range[0] - sg : sg - range[1];
  return Math.max(0, 1 - off / SG_SPAN);
}

/** the water each kind lives in, for cards and messages */
export const WATER_NAMES: Record<WaterKind, string> = { fresh: "fresh water", brackish: "brackish water", salt: "salt water" };
/** "a saltwater tank" */
export const WATER_TANK: Record<WaterKind, string> = { fresh: "a freshwater tank", brackish: "a brackish tank", salt: "a saltwater tank" };

let active: WaterKind = "fresh";
/** the water in the tank on screen (game/tank.ts keeps it up to date as the salinity changes) */
export const tankWater = () => active;
export function setTankWater(k: WaterKind) {
  active = k;
}
