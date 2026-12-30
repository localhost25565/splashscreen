// Gear the player has turned off from the Decorate tool: it is out of the tank and does nothing, but stays owned.
//
// Saved in the tank's env as one plain number, a bit for each piece: an older copy of the game, cloud saves and friends'
// visits all keep those (see scene/ground.ts).

/** the pieces that can be turned off, by the name of their model. Their place in this list is saved: only add to the end */
export const GEAR_NAMES = {
  filter: "Filter", heater: "Heater", chiller: "Chiller", bubbler: "Air Bubbler", pump: "Water Pump",
  waterfall: "Waterfall", fountain: "Fountain", feeder: "Auto Feeder", skimmer: "Skimmer", ato: "Auto Top-Off",
  mister: "Mister", fogger: "Fogger",
} as const;
export type GearKey = keyof typeof GEAR_NAMES;
export const GEAR_KEYS = Object.keys(GEAR_NAMES) as GearKey[];

/** the bit for a piece of gear, whatever its level ("filter2" is the filter); 0 for what can't be turned off */
const bit = (gear: string) => {
  const i = GEAR_KEYS.indexOf(gear.replace(/\d$/, "") as GearKey);
  return i < 0 ? 0 : 1 << i;
};
export const isAway = (env: object, gear: string) => (((env as { away?: number }).away ?? 0) & bit(gear)) !== 0;
export function setAway(env: object, gear: string, away: boolean) {
  const e = env as { away?: number }, n = away ? (e.away ?? 0) | bit(gear) : (e.away ?? 0) & ~bit(gear);
  if (n) e.away = n;
  else delete e.away;
}
