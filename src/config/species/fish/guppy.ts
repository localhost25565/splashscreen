// Fancy guppy: species data and the guppy designer (caudal fin shape + color pattern + color).
// Variant ids look like "delta-solid-red" or "lyre-cobra-blue"; a female's end in "-f" ("delta-solid-red-f").
// Females are bigger and plainer, with a short tail: they carry the tail, pattern and color of their line faintly,
// and pass them on to their fry (see cross below).
import type { LookCodec, Sex, SpeciesDef } from "#config/species/types";
import { pickOne, pickWeighted } from "#config/species/util";

export type GuppyTail = "delta" | "fan" | "veil" | "doublesword" | "round" | "lyre";
export type GuppyPattern = "solid" | "cobra" | "grass" | "mosaic" | "tuxedo" | "halfblack";
export type GuppyColor = "red" | "blue" | "yellow" | "green" | "purple" | "black" | "orange" | "multi";

export const GUPPY_TAILS: { id: GuppyTail; name: string; note: string }[] = [
  { id: "delta", name: "Delta", note: "Broad triangular tail" },
  { id: "fan", name: "Fan", note: "Wide, fan-shaped tail" },
  { id: "veil", name: "Veil", note: "Long, flowing tail" },
  { id: "doublesword", name: "Double Sword", note: "Two elongated tail extensions" },
  { id: "round", name: "Round", note: "Rounded, circular tail" },
  { id: "lyre", name: "Lyre", note: "Two curved extensions like a lyre" },
];
export const GUPPY_PATTERNS: { id: GuppyPattern; name: string; note: string; seeded: boolean }[] = [
  { id: "solid", name: "Solid", note: "Predominantly one color", seeded: false },
  { id: "cobra", name: "Cobra", note: "Reticulated, snakeskin-like chain markings, unique to each fish", seeded: true },
  { id: "grass", name: "Grass", note: "Small, fine spots on the tail, unique to each fish", seeded: true },
  { id: "mosaic", name: "Mosaic", note: "Large irregular patches and markings, unique to each fish", seeded: true },
  { id: "tuxedo", name: "Tuxedo", note: "Dark coloration covering much of the rear body", seeded: false },
  { id: "halfblack", name: "Half-Black", note: "Dark rear half contrasting with the front", seeded: false },
];
export interface GuppyColorDef {
  id: GuppyColor;
  name: string;
  /** fin color near the body */
  hex: number;
  /** fin color toward the edge */
  edge: number;
  /** short name used in the fish's title */
  short?: string;
  /** colors drawn in the swatch */
  swatch?: number[];
}
export const GUPPY_COLORS: GuppyColorDef[] = [
  { id: "red", name: "Red", hex: 0xd8241a, edge: 0xee4a30 },
  { id: "blue", name: "Blue", hex: 0x2a5fd8, edge: 0x7ab8ff },
  { id: "yellow", name: "Yellow / Gold", short: "Gold", hex: 0xf2b822, edge: 0xfff0a0 },
  { id: "green", name: "Green", hex: 0x2fa860, edge: 0x9be8a0 },
  { id: "purple", name: "Purple", hex: 0x7a3cc0, edge: 0xc59cf0 },
  { id: "black", name: "Black", hex: 0x1c1c24, edge: 0x5a5a6c },
  { id: "orange", name: "Orange", hex: 0xf27a1e, edge: 0xffc080 },
  { id: "multi", name: "Multicolored", short: "Multicolor", hex: 0xe0409a, edge: 0x2ab0e8, swatch: [0xe0409a, 0xff9a2a, 0x2ab0e8] },
];

export interface GuppyLook {
  tail: GuppyTail;
  pattern: GuppyPattern;
  color: GuppyColor;
  /** missing = male (every guppy saved before breeding is one) */
  sex?: Sex;
  /** the look of a young guppy of this line (models only, never saved): plain like a female, big-eyed, short-finned */
  young?: boolean;
}
export const GUPPY_SEXES: { id: Sex; name: string }[] = [
  { id: "m", name: "Male" },
  { id: "f", name: "Female" },
];
export const guppyVariant = (l: GuppyLook) => `${l.tail}-${l.pattern}-${l.color}${l.young ? "-y" : l.sex === "f" ? "-f" : ""}`;

/** Parse a guppy variant id (unknown or old ids, like the pre-designer "sunset", fall back to a Red Delta). */
export function parseGuppy(variant: string | undefined): GuppyLook {
  const [t, p, c, x] = (variant ?? "").split("-");
  return {
    tail: GUPPY_TAILS.some((v) => v.id === t) ? (t as GuppyTail) : "delta",
    pattern: GUPPY_PATTERNS.some((v) => v.id === p) ? (p as GuppyPattern) : "solid",
    color: GUPPY_COLORS.some((v) => v.id === c) ? (c as GuppyColor) : "red",
    sex: x === "f" || x === "y" ? "f" : "m",
    ...(x === "y" ? { young: true } : {}),
  };
}

/** how often the store brings a female (fancy guppies are sold mostly as males, for their tails) */
const FEMALE_SHARE = 0.3;
/** chance each part of a baby's look comes out new instead of from a parent */
const NEW_PART = 0.06;

/** A random guppy look for the store (rarer patterns turn up less often). */
export function randomGuppyVariant(): string {
  const tail = pickOne(GUPPY_TAILS).id;
  const pattern = pickWeighted<GuppyPattern>([["solid", 35], ["tuxedo", 15], ["halfblack", 15], ["grass", 15], ["cobra", 12], ["mosaic", 8]]);
  const color = pickOne(GUPPY_COLORS).id;
  return guppyVariant({ tail, pattern, color, sex: Math.random() < FEMALE_SHARE ? "f" : "m" });
}

/** A fry's look: tail, pattern and color each from mom or dad (now and then a new one turns up), either sex. */
export function crossGuppy(mom: string, dad: string): string {
  const a = parseGuppy(mom), b = parseGuppy(dad);
  const part = <T,>(x: T, y: T, all: readonly { id: T }[]): T => (Math.random() < NEW_PART ? pickOne(all).id : Math.random() < 0.5 ? x : y);
  return guppyVariant({
    tail: part(a.tail, b.tail, GUPPY_TAILS),
    pattern: part(a.pattern, b.pattern, GUPPY_PATTERNS),
    color: part(a.color, b.color, GUPPY_COLORS),
    sex: Math.random() < 0.5 ? "f" : "m",
  });
}

const guppyLook: LookCodec = {
  normalize: (v) => guppyVariant(parseGuppy(v)),
  name(variant) {
    const g = parseGuppy(variant);
    const tail = GUPPY_TAILS.find((x) => x.id === g.tail)!.name;
    const cd = GUPPY_COLORS.find((x) => x.id === g.color)!;
    const col = cd.short ?? cd.name;
    const name = g.pattern === "solid" ? `${col} ${tail}` : `${col} ${GUPPY_PATTERNS.find((x) => x.id === g.pattern)!.name} ${tail}`;
    return g.sex === "f" ? `Female ${name}` : name;
  },
  random: randomGuppyVariant,
  facts(variant) {
    const l = parseGuppy(variant);
    const t = GUPPY_TAILS.find((x) => x.id === l.tail)!;
    const p = GUPPY_PATTERNS.find((x) => x.id === l.pattern)!;
    if (l.sex === "f") return ["Female: bigger and plainer, with a short tail.", `From a ${t.name} ${p.name} line: her fry can take after it.`];
    return [`${t.name} tail: ${t.note}.`, `${p.name}: ${p.note}.`];
  },
  extra(variant) {
    const g = parseGuppy(variant);
    let p = 0;
    if (g.pattern === "cobra" || g.pattern === "mosaic") p += 150;
    if (g.tail === "doublesword" || g.tail === "lyre") p += 100;
    if (g.color === "multi") p += 100;
    // females are plain to look at: they cost less, whatever line they come from
    return g.sex === "f" ? Math.round(p * 0.3) - 250 : p;
  },
  sex: (v) => parseGuppy(v).sex ?? "m",
  young: (v) => guppyVariant({ ...parseGuppy(v), young: true }),
  cross: crossGuppy,
};

export const guppy: SpeciesDef = {
  id: "guppy",
  kind: "fish",
  curiosity: 1.2,
  scientific: "Poecilia reticulata",
  name: "Fancy Guppy",
  price: 600,
  blurb: "Tiny & zippy with a big painted tail.",
  speed: 0.7,
  turn: 4,
  size: 0.75,
  bioload: 0.6,
  hungerRate: 0.33,
  tempMin: 22,
  tempMax: 28,
  depth: [0.35, 0.9],
  schooling: false,
  lore: "Playful and zippy: darts about, and the males court the females all day. A female with a male gives birth to live fry every few weeks; the fry hide in plants.",
  needs: "Plants for cover (and for fry to hide in), and a betta-free tank.",
  variants: [{ id: "delta-solid-red", name: "Red Delta" }],
  look: guppyLook,
  stock: [2, 5],
  finBeat: 8,
  // livebearers: a female and a male in a clean, happy tank; she carries the brood about four minutes, then drops a few fry
  breeds: { when: "clean", max: 14, need: 2, style: "livebearer", brood: [2, 4], gestation: 240, grows: 420 },
  habitat({ plants }) {
    let need = 1, note: string | null = null;
    if (plants < 1) { need -= 0.3; note = "Wants plants for cover."; }
    return { need, note };
  },
};
