// The tank as an ecosystem: what the animals leave turns into plant food, plants take it up again and freshen the water
// and the air, and the better those match, the less the tank needs from the player (systems/environment.ts runs it).
//
// Plant food (`env.nutrients`, 0..100) is what droppings and leftovers become once they have broken down (nitrate, in
// life). One point of it comes from one point of dirt, and a point taken up is a point of cleanliness given back. So a
// tank with enough plants cleans itself; without plants it just builds up and the water gets dirty as it always did.
import { TANK_SIZES, tankSize } from "./tank";

export const ECO = {
  /** plant food in a tank that has never been measured (older saves, new tanks) */
  nutrients: 20,
  /** what a well planted tank takes up a second, with plenty of plant food in the water */
  uptake: 0.034,
  /** the plant food at which plants take up half as much as they could */
  half: 15,
  /** plants never make the water cleaner than this by themselves: the last bit takes a scrub */
  clearest: 97,
  /** the dust and film every tank gathers, animals or not (cleanliness a second) */
  dust: 0.012,
  /** droppings on the ground under water that rot away a second (1 is an average dropping): among roots, and for each
   *  point of `tidy` of the snails, shrimp and crabs that pick them over */
  rotByRoots: 0.005,
  rotByGrazers: 1.2,
  /** the Balance from which a tank starts to look after itself, and where it does so fully */
  selfFrom: 55,
  selfFull: 85,
  /** the Balance the player is congratulated on */
  balanced: 80,
} as const;

/** how many average plants make this size of tank well planted (about a third of what fits) */
export const plantsWanted = () => 0.5 + TANK_SIZES[tankSize()].maxItems * 0.32;

/** 0..1: how far a tank of this Balance looks after itself (dirt and hunger build up slower, also while away) */
export const selfCare = (balance: number | undefined) => Math.min(1, Math.max(0, ((balance ?? 0) - ECO.selfFrom) / (ECO.selfFull - ECO.selfFrom)));

/** how fast plants grow on this much plant food (1 on a fair amount; slow when there is hardly any) */
export const growthOn = (nutrients: number | undefined) => {
  const n = nutrients ?? ECO.nutrients;
  return 0.5 + (0.75 * n) / (n + ECO.half);
};

/** share of a small fish's hunger that the tiny life of a balanced tank takes care of (none for the big eaters) */
export const wildFood = (balance: number | undefined, bioload: number) => 0.45 * selfCare(balance) * Math.min(1, Math.max(0, 1.5 - bioload));

export type BalanceKey = "plants" | "cleanup" | "water" | "air" | "room";
export interface Balance {
  /** 0..100, smoothed */
  score: number;
  /** what it is made of, each 0..1 */
  parts: Record<BalanceKey, number>;
  /** what would help the weakest part, or null when all is well */
  tip: string | null;
}
const WEIGHT: Record<BalanceKey, number> = { plants: 3, cleanup: 2, water: 2, air: 2, room: 2 };

/** the parts as one number: half their average, half the weakest one, since an ecosystem fails at its weakest link */
export function balanceOf(parts: Record<BalanceKey, number>) {
  let sum = 0, all = 0, least = 1;
  for (const k of Object.keys(WEIGHT) as BalanceKey[]) {
    sum += parts[k] * WEIGHT[k];
    all += WEIGHT[k];
    least = Math.min(least, parts[k]);
  }
  return 100 * (0.5 * least + (0.5 * sum) / all);
}
export const balanceWord = (score: number) => (score >= ECO.balanced ? "In Balance" : score >= ECO.selfFrom ? "Getting There" : "Needs Your Care");
