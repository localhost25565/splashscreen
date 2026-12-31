// The two full tanks every test uses, always the same. They are written as saved games, but only ever into the pretend
// storage guard.js sets up. (Nothing here imports the game: it reads the save as soon as it loads.)

export type TankId = "40" | "125";
export type Gfx = "low" | "high";

/** [species, look, how many] */
type Group = [species: string, look: string | string[], n: number];
type Spot = [id: string, x: number, z: number, turn: number];

const FULL: Record<TankId, { size: string; w: number; h: number; d: number; gear: string[]; pets: Group[]; items: Spot[] }> = {
  // 30 pets, 16 plants and decor
  "40": {
    size: "medium", w: 9.1, h: 3.6, d: 4.6,
    gear: ["tankS", "tankM", "filter1", "filter2", "filter3", "heater", "bubbler", "lid", "light", "light2", "light3"],
    pets: [
      ["tetra", "neon", 8], ["glow", ["red", "blue", "green", "orange", "purple"], 5], ["guppy", ["delta-solid-red", "delta-solid-blue"], 4], ["angel", ["silver", "zebra", "koi"], 3],
      ["kuhli", "banded", 3], ["cherry", "", 3], ["nerite", "", 2], ["musk", "common", 1], ["betta", "halfmoon-solid-red", 1],
    ],
    items: [
      ["grass", -3.6, -1.3, 0.3], ["grass", -2.2, -1.5, 1.9], ["grass", 3.7, -1.3, 4.1], ["sword", -0.9, -1.2, 0.8], ["sword", 2.4, -1.1, 2.6],
      ["fern", 1.0, -1.4, 5.0], ["fern", -3.7, 0.2, 3.2], ["anubias", -1.9, 0.5, 0.4], ["anubias", 2.9, 0.5, 2.2], ["rotala", 3.8, 0.3, 1.1],
      ["moss", 0.4, 1.3, 0.0], ["hairgrass", -2.9, 1.3, 0.7], ["wood", 0.4, -0.1, 0.35], ["rocks", 1.9, 1.3, 1.2], ["dragon", -1.1, 1.3, 2.4], ["castle", 3.4, 1.4, -0.3],
    ],
  },
  // 50 pets, 28 plants and decor
  "125": {
    size: "large", w: 18.3, h: 5.6, d: 4.6,
    gear: ["tankS", "tankM", "tankL", "filter1", "filter2", "filter3", "heater", "bubbler", "lid", "light", "light2", "light3"],
    pets: [
      ["tetra", "neon", 10], ["glow", ["red", "blue", "green", "orange", "purple", "pink"], 6], ["guppy", ["delta-solid-red", "delta-solid-blue"], 2], ["angel", ["silver", "zebra", "koi"], 3],
      ["bala", "classic", 5], ["silver", "classic", 5], ["arowana", "", 1], ["asianArowana", "", 1], ["flowerhorn", "", 1],
      ["kuhli", "banded", 4], ["cherry", "", 6], ["nerite", "", 3], ["mystery", "", 2], ["musk", "common", 1],
    ],
    items: [
      ["grass", -8.0, -1.3, 0.3], ["grass", -6.6, -1.5, 1.9], ["grass", -1.2, -1.5, 3.3], ["grass", 0.3, -1.4, 5.2], ["grass", 6.8, -1.5, 4.1], ["grass", 8.1, -1.2, 2.7],
      ["sword", -5.1, -1.2, 0.8], ["sword", -2.7, -1.1, 2.6], ["sword", 2.2, -1.2, 4.4], ["sword", 5.3, -1.1, 1.5], ["fern", -7.9, 0.4, 5.0], ["fern", 3.7, -1.4, 3.2], ["fern", 8.0, 0.5, 0.9],
      ["anubias", -6.3, 0.6, 0.4], ["anubias", 1.3, 0.3, 2.2], ["anubias", 6.5, 0.4, 3.7], ["rotala", -4.0, -0.2, 1.1], ["rotala", 4.6, 0.2, 2.9], ["moss", -4.6, 1.4, 0.0], ["hairgrass", 2.6, 1.4, 0.7],
      ["duckweed", -3.0, 0.8, 0.0], ["wood", -1.0, 0.2, 0.35], ["branch", 3.2, 0.0, 2.0], ["rocks", -7.0, 1.4, 1.2], ["seiryu", -2.6, 1.0, 0.5], ["dragon", 5.2, 1.4, 2.4], ["castle", 7.6, 1.5, -0.3], ["wreck", 0.4, 1.3, 0.25],
    ],
  },
};
const NAMES = ["Alba", "Bean", "Coral", "Dot", "Echo", "Fig", "Gill", "Hazel", "Iris", "Juno"];

export function countOf(id: TankId) {
  const t = FULL[id];
  return { pets: t.pets.reduce((n, [, , k]) => n + k, 0), items: t.items.length };
}
export const tankName = (id: TankId) => {
  const c = countOf(id);
  return `Full ${id} gal tank (${c.pets} pets, ${c.items} plants and decor)`;
};

/** the tank as a saved game, on a bright morning with the light on */
export function fullTank(id: TankId): string {
  const t = FULL[id], now = Date.now();
  let n = 0;
  const fish = t.pets.flatMap(([species, look, k]) =>
    Array.from({ length: k }, (_, i) => {
      n++;
      // (spread out evenly, by a sequence that never clumps)
      const at = (g: number) => (n * g) % 1;
      return {
        id: n, species, variant: Array.isArray(look) ? look[i % look.length] : look, seed: 1000 + n * 37, name: `${NAMES[n % NAMES.length]} ${n}`,
        hunger: 85, happiness: 90, health: 100, since: now,
        x: (at(0.7549) - 0.5) * (t.w - 1.6), y: 0.8 + at(0.5698) * (t.h - 1.5), z: (at(0.6181) - 0.5) * (t.d - 1.4),
      };
    }));
  const items = t.items.map(([item, x, z, rot], i) => ({ uid: 200 + i, id: item, x, z, rot, size: 1 }));
  return JSON.stringify({
    version: 2, active: 0, cents: 100000, medicine: 1, nextId: 1000, time: 100, savedAt: now, food: { flake: 25, pellet: 3, brine: 0 },
    stats: { earned: 0, fed: 0, scrubbed: 0 }, look: { owned: ["bg:classic", "sub:gravel", "scape:given"] }, paidDay: 0,
    tanks: [{
      name: `Full ${id} gal`, tank: t.size, fish, items, gear: t.gear, gearV: 2, savedAt: now, since: now, look: { background: "classic", substrate: "gravel", frame: "framed", scape: "open" },
      env: {
        cleanliness: 85, oxygen: 90, temp: 25.5, targetTemp: 25.5, bubblerOn: true, filterOn: true, heaterOn: true, chillerOn: true, lidOn: true, feederOn: false,
        lightOn: true, lightLevel: 1, lightAuto: false, waste: [-2, 1, 1.5, 0.6, 3, 1.2], conditionerT: 0, nutrients: 50,
      },
    }],
  });
}
