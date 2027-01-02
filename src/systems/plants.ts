// Living plants: where each one can live (under the water or above it), how it grows, what happens to it in the wrong
// place, and how big a cutting it gives. A plant's growth is its `size`, its trouble its `ill` (ItemSave).
//
// Trouble builds only while its tank runs: nothing dies while the game is closed. It takes PLANT_DIES seconds to die,
// with warnings on the way, and wears off faster than it built up once the plant is somewhere it can live.
import { catalogById, TANK, waterFits, type CatalogItem } from "#config";
import type { ItemSave } from "#save";

/** a plant just bought, planted out of the storage, or grown from a cutting */
export const PLANT_YOUNG = 0.7;
/** what a cut plant is left as */
export const PLANT_CUT = 0.65;
/** how big a plant grows */
export const PLANT_FULL = 1.35;
/** seconds of play from young to full grown, in clean water and without the Tank Light */
const GROW_TIME = 1500;
export const GROW_RATE = (PLANT_FULL - PLANT_YOUNG) / GROW_TIME;
/** seconds in the wrong place before a plant dies, and when the player is warned */
export const PLANT_DIES = 900;
export const PLANT_WARNS = [20, 600];

export const isPlant = (it: ItemSave) => catalogById(it.id).kind === "plant";

/** why a plant can't live where its foot is (y), or null when it can */
export type Trouble = "dry" | "drowning" | "parched" | "salt" | "fresh";
export function troubleAt(c: CatalogItem, footY: number, size = 1, humidity = 100): Trouble | null {
  if (!waterFits(c)) return c.water === "salt" ? "fresh" : "salt";
  const depth = TANK.level - footY;
  const habitat = c.habitat ?? "water";
  if (c.floating) return depth < 0.15 ? "dry" : null;
  if (habitat === "water") return depth < 0.3 ? "dry" : null;
  if (habitat === "land") return depth > 0.12 ? "drowning" : c.humid && humidity < c.humid ? "parched" : null;
  if (habitat === "shore") return depth > size ? "drowning" : null; // (10 cm at full size: any deeper and the leaves are under)
  return null;
}

/** 0 healthy · 1 looking poorly · 2 wilting · 3 dead */
export const wiltOf = (it: ItemSave) => (it.dead ? 3 : (it.ill ?? 0) >= PLANT_WARNS[1] ? 2 : (it.ill ?? 0) >= PLANT_WARNS[0] ? 1 : 0);

/** what the player is told to do about it */
export const TROUBLE_TEXT: Record<Trouble, { is: string; fix: string }> = {
  dry: { is: "is drying out", fix: "Move it under the water, or raise the water." },
  drowning: { is: "is drowning", fix: "Move it higher, or lower the water." },
  parched: { is: "is wilting in dry air", fix: "Put the lid on, run a Mister or Fogger, or add water and more plants." },
  salt: { is: "can't take salt water", fix: "Store it, or change the water until it's fresh." },
  fresh: { is: "needs salt water", fix: "Store it, or add salt mix." },
};

/** where a kind of plant lives, for its Shop card */
export const habitatName = (c: CatalogItem) => (c.habitat === "land" ? "On Land" : c.habitat === "shore" ? "Leaves Above Water" : c.habitat === "both" ? "Water or Land" : "Under Water");

/** how many cuttings a plant of this size gives when it's cut back */
export const cuttingsOf = (size: number) => (size >= 1.3 ? 2 : size >= 1.05 ? 1 : 0);
/** ... and when it is only cut back to `to`: as much growth has to come off for each cutting as when it is cut all the way */
export const cuttingsFrom = (from: number, to: number) => Math.min(cuttingsOf(from), Math.floor((from - to) / CUTTING_GROWTH + 1e-6));
const CUTTING_GROWTH = (1.3 - PLANT_CUT) / 2;
/** the least a snip of the Scissors takes off */
export const SNIP_LEAST = 0.1;
/** grown enough for a cut to do anything */
export const canTrim = (it: ItemSave) => !it.dead && !it.up && isPlant(it) && !catalogById(it.id).floating && (it.size ?? 1) > PLANT_CUT + 0.1;
