// Pet names in messages, and names for new pets.
import { FISH_NAMES } from "../config";

/** "Nemo", "Nemo and Dory", "Nemo, Dory and Bubbles" */
export function nameList(names: string[]): string {
  return names.length === 1 ? names[0] : names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

/** a name none of `pets` has yet (once every name is taken, "Fishy" and a number) */
export function unusedName(pets: readonly { name: string }[]): string {
  const used = new Set(pets.map((f) => f.name));
  const free = FISH_NAMES.filter((n) => !used.has(n));
  return free.length ? free[Math.floor(Math.random() * free.length)] : "Fishy " + (pets.length + 1);
}
