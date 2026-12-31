// Axolotl: a rare, cool-water salamander that never leaves its larval look. Fully aquatic, and only eats pellets.
// Looks: a color morph (the pigment it has) × a pattern (how that pigment is spread), variant id "wild-speckled".
import type { LookCodec, SpeciesDef } from "#config/species/types";
import { pickOne, pickWeighted } from "#config/species/util";

/** Color morphs: the underlying pigment. `extra` is cents on top of the price. */
export const AXOLOTL_COLORS = [
  { id: "wild", name: "Wild Type", weight: 4, extra: 0, fact: "Wild Type: dark brown, olive or greenish with speckles." },
  { id: "leucistic", name: "Leucistic", weight: 4, extra: 0, fact: "Leucistic: pale pink-white body with dark eyes." },
  { id: "albino", name: "Albino", weight: 2, extra: 500, fact: "Albino: white body with pink eyes." },
  { id: "golden", name: "Golden Albino", weight: 2, extra: 500, fact: "Golden Albino: golden yellow body with pink eyes." },
  { id: "melanoid", name: "Melanoid", weight: 2, extra: 500, fact: "Melanoid: very dark, almost black, with no shine." },
  { id: "copper", name: "Copper", weight: 1, extra: 1500, fact: "Copper: light copper-brown, with red eyes." },
  { id: "gfp", name: "GFP", weight: 1, extra: 1000, fact: "GFP: glows green under blue light or moonlight." },
] as const;
/** Patterns: how the pigment is spread over the body. */
export const AXOLOTL_PATTERNS = [
  { id: "solid", name: "Solid", weight: 4, extra: 0, fact: "mostly one even color" },
  { id: "speckled", name: "Speckled", weight: 4, extra: 0, fact: "small dots scattered over the body" },
  { id: "mottled", name: "Mottled", weight: 3, extra: 0, fact: "irregular light and dark patches" },
  { id: "freckled", name: "Freckled", weight: 3, extra: 0, fact: "small dark freckles, mostly on the head and back" },
  { id: "marbled", name: "Marbled", weight: 2, extra: 0, fact: "soft swirls of different shades" },
  { id: "piebald", name: "Piebald", weight: 1, extra: 800, fact: "bold dark patches on a pale body" },
  { id: "reticulated", name: "Reticulated", weight: 1, extra: 300, fact: "a net of dark lines over the back" },
  { id: "banded", name: "Banded", weight: 1, extra: 300, fact: "dark bands across the back and tail" },
] as const;
export type AxolotlColor = (typeof AXOLOTL_COLORS)[number]["id"];
export type AxolotlPattern = (typeof AXOLOTL_PATTERNS)[number]["id"];

/** the pattern a look saved before patterns existed had (its old look, as near as it goes) */
const OLD_PATTERN: Record<string, AxolotlPattern> = { wild: "speckled", copper: "speckled" };

export function parseAxolotl(v: string | undefined) {
  const [c, p] = (v ?? "").split("-");
  const color = AXOLOTL_COLORS.find((x) => x.id === c) ?? AXOLOTL_COLORS[0];
  const pattern = AXOLOTL_PATTERNS.find((x) => x.id === p) ?? AXOLOTL_PATTERNS.find((x) => x.id === (OLD_PATTERN[color.id] ?? "solid"))!;
  return { color, pattern };
}
const axolotlVariant = (c: string, p: string) => `${c}-${p}`;
/** now and then a baby shows a part neither parent has */
const NEW_PART = 0.1;

const look: LookCodec = {
  normalize: (v) => {
    const { color, pattern } = parseAxolotl(v);
    return axolotlVariant(color.id, pattern.id);
  },
  // "Wild Type Speckled", "Leucistic Freckled"; a solid one goes by its morph alone ("Melanoid")
  name: (v) => {
    const { color, pattern } = parseAxolotl(v);
    return pattern.id === "solid" ? color.name : `${color.name} ${pattern.name}`;
  },
  random: () => axolotlVariant(pickWeighted(AXOLOTL_COLORS.map((c) => [c.id, c.weight] as [string, number])), pickWeighted(AXOLOTL_PATTERNS.map((p) => [p.id, p.weight] as [string, number]))),
  facts: (v) => {
    const { color, pattern } = parseAxolotl(v);
    return [color.fact, `${pattern.name}: ${pattern.fact}.`, "Loves cool water, and only eats pellets."];
  },
  extra: (v) => {
    const { color, pattern } = parseAxolotl(v);
    return color.extra + pattern.extra;
  },
  cross: (mom, dad) => {
    const a = parseAxolotl(mom), b = parseAxolotl(dad);
    const part = <T extends { id: string }>(x: T, y: T, all: readonly T[]) => (Math.random() < NEW_PART ? pickOne(all) : Math.random() < 0.5 ? x : y).id;
    return axolotlVariant(part(a.color, b.color, AXOLOTL_COLORS), part(a.pattern, b.pattern, AXOLOTL_PATTERNS));
  },
};

export const axolotl: SpeciesDef = {
  id: "axolotl",
  minTank: "medium",
  kind: "fish",
  curiosity: 0.9,
  scientific: "Ambystoma mexicanum",
  name: "Axolotl",
  price: 3500,
  blurb: "A smiling walking fish with feathery gills. Rare in the store, loves cool water, and only eats pellets.",
  speed: 0.45,
  turn: 2,
  size: 1.6,
  walks: true,
  bioload: 1.4,
  hungerRate: 0.2,
  tempMin: 14,
  tempMax: 21,
  depth: [0.0, 0.3],
  schooling: false,
  predator: { chance: 0.12, shrimp: "small", fish: "fry" }, // gulps down small shrimp and fry
  lore: "A gentle, slow salamander that keeps its feathery gills for life. It strolls the bottom, glides, and gulps air now and then. Eats small shrimp and fry.",
  needs: "Cool water (14-21°C: a chiller helps), pellets only, and no fin-nipping tank mates.",
  facts: ["7 color morphs, from Wild Type to GFP.", "8 patterns, from Solid to Banded.", "Loves cool water, and only eats pellets."],
  variants: AXOLOTL_COLORS.flatMap((c) => AXOLOTL_PATTERNS.map((p) => ({ id: axolotlVariant(c.id, p.id), name: `${c.name} ${p.name}`, extra: c.extra + p.extra, weight: c.weight * p.weight }))),
  look,
  stock: [1, 1],
  breeds: { when: "clean", max: 4, need: 2, style: "eggs", eggs: { site: "plants", look: "scatter", inside: "larva", r: 0.04, color: 0xcdbf98, count: [10, 16], hatch: 200 }, brood: [1, 3], grows: 600, chance: 0.15, born: 0.25 },
  section: "rare",
  /** only pellets: flakes don't interest it */
  diet: "pellet",
  /** only about 1 delivery in 4 brings more than one */
  rare: 0.25,
  messy: 1.3,
  habitat({ plants }) {
    let need = 1, note: string | null = null;
    if (plants < 1) { need -= 0.15; note ??= "Likes plants to hide in."; }
    return { need, note };
  },
};
