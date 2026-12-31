// Which of your pets are for sale on the Market. A listed pet stays in its tank, seen but locked: it can't get sick, die, be
// eaten, breed or leave, because the server holds the copy a buyer gets. The lock is a step in the save's `mpDone`
// (`list:<listing>:<pet>:<species>`, see net/market.ts), so it goes wherever the save goes.
interface Ref { id: number; species: string }

const key = (p: Ref) => `${p.id}:${p.species}`;

/** the pets locked for a sale, by `steps` (the save's `mpDone`) */
export function listedPets(steps: string[] | undefined): { has(p: Ref): boolean; size: number } {
  const set = new Set<string>();
  for (const k of steps ?? []) if (k.startsWith("list:")) set.add(k.split(":").slice(2).join(":"));
  return { has: (p) => set.has(key(p)), size: set.size };
}
