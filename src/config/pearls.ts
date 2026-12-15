// Pearls: what the pearl oyster and the freshwater mussels grow, and what each pearl is worth.
//
// A grown, healthy shellfish starts a pearl by itself (in life a grain or a scrap of tissue gets inside its mantle, and
// it coats the irritant in layer after layer of nacre). The pearl's color and shape are settled when it starts (so the
// one glinting in the open shell is the one you get), it takes the species' `grows` seconds in a well-kept tank, and
// how well the tank was kept the whole time sets its luster. Left in after it's ready it keeps growing a little bigger.
// Harvested pearls go into the Pearl Collection (in the storage under the tank, shared by all tanks) to keep or sell.
import { MathUtils } from "three";
import type { SpeciesId } from "./species/types";

export type PearlColor = "white" | "cream" | "rose" | "silver" | "gold" | "blue" | "pink" | "peach" | "lavender" | "purple";
export type PearlShape = "round" | "nearRound" | "oval" | "drop" | "button" | "baroque" | "rice";

/** How a species grows its pearls (SpeciesDef.pearls). */
export interface PearlDef {
  /** seconds a pearl takes to be ready in a well-kept tank (it grows slower in a poor one, not at all while sick) */
  grows: number;
  /** a ready pearl's size range, mm (one left in longer grows up to PEARL_OVERGROW bigger) */
  mm: [number, number];
  /** colors it makes, with how often */
  colors: [PearlColor, number][];
  /** shapes it makes, with how often (good care tips it toward round ones) */
  shapes: [PearlShape, number][];
  /** cents an average 7 mm, soft-luster, oval white pearl of this kind fetches */
  base: number;
}

/** A pearl in the collection. */
export interface PearlSave {
  id: number;
  /** the species that grew it */
  sp: SpeciesId;
  c: PearlColor;
  sh: PearlShape;
  /** diameter (its longest), mm */
  mm: number;
  /** luster 0..1: how well the tank was kept while it grew */
  q: number;
  /** the name of the pet that grew it */
  from: string;
  /** epoch ms it was harvested */
  at: number;
}

/** A pearl growing inside a shellfish (FishSave.pearl): `t` 0..1 ready (on to 1 + PEARL_OVERGROW), `q` its luster so far. */
export interface PearlGrowth {
  t: number;
  q: number;
  c: PearlColor;
  sh: PearlShape;
}

/** a ready pearl left in keeps growing, up to this much past ready (and that much bigger, a fifth of it) */
export const PEARL_OVERGROW = 0.5;
/** seconds a shellfish rests after a harvest before it starts its next pearl */
export const PEARL_REST = 240;
/** how many pearls the collection keeps (the oldest are sold for the player past this) */
export const PEARLS_MAX = 200;

export const PEARL_COLORS: Record<PearlColor, { name: string; hex: number; /** the sheen over it */ glow: number; value: number }> = {
  white: { name: "White", hex: 0xf3efe6, glow: 0xffe9f2, value: 1 },
  cream: { name: "Cream", hex: 0xeee0c0, glow: 0xfff3dc, value: 0.85 },
  rose: { name: "Rosé", hex: 0xf5e0e0, glow: 0xffc8dc, value: 1.3 },
  silver: { name: "Silver", hex: 0xdde2e8, glow: 0xe8f0ff, value: 1.15 },
  gold: { name: "Golden", hex: 0xe6c477, glow: 0xfff0b0, value: 2.6 },
  blue: { name: "Blue", hex: 0xa8b9cc, glow: 0xd8e8ff, value: 3 },
  pink: { name: "Pink", hex: 0xf0c5c8, glow: 0xffdce4, value: 1.2 },
  peach: { name: "Peach", hex: 0xf2cfae, glow: 0xffe6cc, value: 1.2 },
  lavender: { name: "Lavender", hex: 0xd8c8e4, glow: 0xf0e0ff, value: 1.6 },
  purple: { name: "Purple", hex: 0xb79fd0, glow: 0xe6d4ff, value: 2.2 },
};

export const PEARL_SHAPES: Record<PearlShape, { name: string; value: number }> = {
  round: { name: "Round", value: 2 },
  nearRound: { name: "Near-round", value: 1.45 },
  oval: { name: "Oval", value: 1 },
  drop: { name: "Drop", value: 1.15 },
  button: { name: "Button", value: 0.8 },
  baroque: { name: "Baroque", value: 0.75 },
  rice: { name: "Rice", value: 0.45 },
};

/** the luster grades, best first: the least `q` each needs, its name and what it does to the price */
export const PEARL_LUSTER = [
  { min: 0.85, name: "Brilliant", value: 2 },
  { min: 0.65, name: "Bright", value: 1.4 },
  { min: 0.4, name: "Soft", value: 1 },
  { min: 0, name: "Dull", value: 0.55 },
] as const;

export const lusterOf = (q: number) => PEARL_LUSTER.find((l) => q >= l.min) ?? PEARL_LUSTER[PEARL_LUSTER.length - 1];

function weighted<T>(list: [T, number][]): T {
  const total = list.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * total;
  for (const [v, w] of list) if ((r -= w) <= 0) return v;
  return list[list.length - 1][0];
}

/** a new pearl starting inside a shellfish: its color, and its shape (rounder the better kept the tank is, 0..1) */
export function startPearl(def: PearlDef, care: number): PearlGrowth {
  const round = 0.5 + 1.5 * MathUtils.clamp(care, 0, 1);
  const shapes = def.shapes.map(([s, w]) => [s, s === "round" || s === "nearRound" ? w * round : w] as [PearlShape, number]);
  return { t: 0, q: MathUtils.clamp(care, 0.3, 0.9), c: weighted(def.colors), sh: weighted(shapes) };
}

/** the size a pearl comes out at: the species' range, bigger for a bigger pet (`k` its size spread, ~0.85..1.15) and for one left in longer */
export function pearlMm(def: PearlDef, g: PearlGrowth, k: number): number {
  const over = MathUtils.clamp(g.t - 1, 0, PEARL_OVERGROW) / PEARL_OVERGROW;
  const mm = MathUtils.lerp(def.mm[0], def.mm[1], MathUtils.clamp((k - 0.85) / 0.3 * 0.7 + Math.random() * 0.3, 0, 1)) * (1 + 0.2 * over);
  return Math.round(mm * 10) / 10;
}

/** what a pearl sells for, in cents */
export function pearlValue(p: PearlSave, def: PearlDef | undefined): number {
  const base = def?.base ?? 300;
  const size = (p.mm / 7) ** 2;
  const v = base * size * PEARL_SHAPES[p.sh].value * lusterOf(p.q).value * PEARL_COLORS[p.c].value;
  return Math.max(25, Math.round(v / 5) * 5);
}

/** "Rosé Round Pearl" */
export const pearlTitle = (p: Pick<PearlSave, "c" | "sh">) => `${PEARL_COLORS[p.c].name} ${PEARL_SHAPES[p.sh].name} Pearl`;

/** "7.4 mm · Brilliant luster" */
export const pearlFacts = (p: PearlSave) => `${p.mm.toFixed(1)} mm · ${lusterOf(p.q).name} luster`;

export const isPearlColor = (v: unknown): v is PearlColor => typeof v === "string" && Object.prototype.hasOwnProperty.call(PEARL_COLORS, v);
export const isPearlShape = (v: unknown): v is PearlShape => typeof v === "string" && Object.prototype.hasOwnProperty.call(PEARL_SHAPES, v);
