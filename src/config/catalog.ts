// The Shop's catalog: plants, decor, gear, food and care items, plus Tank Light settings.

import { maxItems, tankAtLeast, type TankSize } from "./tank";
import { tankWater, type WaterKind } from "./water";

export type ItemKind = "plant" | "decor" | "gear" | "food" | "care" | "tool";
/** "brine": baby brine shrimp, a fine live food only young pets eat */
export type FoodType = "flake" | "pellet" | "brine";

export interface CatalogItem {
  id: string;
  kind: ItemKind;
  name: string;
  /** scientific (Latin) name, for plants */
  scientific?: string;
  price: number; // cents
  blurb: string;
  /** plant oxygen production per second */
  o2?: number;
  /** how greedy a plant is for plant food, and so how much it cleans the water (1 when missing: fast growers more, slow ones
   *  and those that only reach the soil less) */
  feeds?: number;
  /** where a plant does well: under the water (the default), on land above it, either, or "shore": roots wet or dry,
   *  leaves above the water */
  habitat?: "water" | "land" | "both" | "shore";
  /** a land plant that dries out in air less humid than this (percent) */
  humid?: number;
  /** a full-grown plant puts out young ones beside it, while there is room */
  spreads?: boolean;
  /** footprint radius for fish avoidance */
  radius?: number;
  height?: number;
  /**
   * Tight collision shapes, in the model's own coordinates (x, z from the item's origin; r radius; h height above the gravel).
   * Pets are blocked by each circle below its height (so they swim over, under and around the model, not a big round blob).
   * `walk` shapes are low enough for snails and shrimp to crawl up onto: they climb over the top instead of being pushed round.
   */
  parts?: { x: number; z: number; r: number; h: number; walk?: boolean }[];
  /** only for crawling pets to stand on (leaves, moss): fish ignore it */
  soft?: boolean;
  /**
   * A hollow hideout pets can swim into. The room inside is a circle (center cx, cz from the item's origin before it is
   * turned, radius r, height h); the doorway faces local angle `door` (0 = toward the front glass) with half-width doorW
   * and height doorH.
   */
  hollow?: { cx: number; cz: number; r: number; h: number; door: number; doorW: number; doorH: number };
  /** a plant that floats on the water surface instead of rooting in the gravel */
  floating?: boolean;
  unique?: boolean;
  /** the smallest tank it fits in: only sold once the tank you're looking at is this size or bigger (default: the Bowl) */
  minTank?: TankSize;
  /**
   * Plants and decor: the smallest tank it sits comfortably in (default: minTank). In a smaller one it fits, but it
   * eats into the swimming room: it lowers the bioload the tank supports, as if the tank were more crowded.
   */
  happyTank?: TankSize;
  requires?: string;
  /** gear that has to be owned before this one can be bought (not a level of it) */
  needs?: string;
  /** a whole new tank: bought again for each one (up to MAX_TANKS), at a price that rises with the tanks already owned */
  extraTank?: boolean;
  food?: { type: FoodType; amount: number };
  /** fish care supplies (medicine doses) */
  care?: { type: "medicine" | "conditioner" | "salt"; amount: number };
  /**
   * The water it is for. Plants and reef pieces only live in it; gear only works in it (packed away otherwise, like
   * gear too big for the tank). Default: any water for decor, gear and supplies, fresh water for plants.
   */
  water?: WaterKind;
  /** a living reef piece (coral, anemone): it photosynthesizes under the Tank Light (o2 is what it makes in full light,
   *  a little without), and fish like seahorses and clownfish look for it */
  reef?: { anemone?: boolean };
  /** hardscape (stone and wood): other things rest on top of it, and it has its own room in a tank */
  hard?: boolean;
  /** live rock: bacteria in its pores clean the water, so the tank supports this much more bioload */
  bio?: number;
}

/** Tank Light brightness levels: label and strength (1 = the original light) */
export const LIGHT_LEVELS = [
  { name: "Low", power: 0.6 },
  { name: "Medium", power: 1 },
  { name: "High", power: 1.4 },
] as const;
/** RGB presets for the Lv 2 light (any color can be picked too) */
export const LIGHT_COLORS = [0xeaf6ff, 0xfff1c9, 0xff9a62, 0xff5a7a, 0xc07bff, 0x6aa8ff, 0x4de3d0, 0x6fe07a];
export const LIGHT_WHITE = 0xeaf6ff;
/** the dim blue glow of Lv 3's moonlight mode */
export const LIGHT_MOON = 0x7aa0ff;
/** moonlight brightness levels: label and how bright it glows next to the full light (Soft = the original glow) */
export const MOON_LEVELS = [
  { name: "Faint", power: 0.15 },
  { name: "Soft", power: 0.3 },
  { name: "Bright", power: 0.5 },
] as const;

export const CATALOG: CatalogItem[] = [
  { id: "grass", kind: "plant", feeds: 1.4, spreads: true, name: "Vallisneria", scientific: "Vallisneria spiralis", price: 300, blurb: "Tall swaying ribbons. +O₂", o2: 0.16, radius: 0.45, height: 3.2, minTank: "small", happyTank: "small" },
  { id: "fern", kind: "plant", feeds: 0.7, habitat: "both", name: "Java Fern", scientific: "Leptochilus pteropus", price: 400, blurb: "Long wavy leaves from a creeping stem. +O₂", o2: 0.2, radius: 0.45, height: 2.2, minTank: "small", happyTank: "small" },
  { id: "sword", kind: "plant", habitat: "both", name: "Sword Plant", scientific: "Echinodorus bleheri", price: 500, blurb: "Big broad leaves. ++O₂", o2: 0.26, radius: 0.55, height: 1.5, parts: [{ x: 0, z: 0, r: 0.2, h: 1.1 }], minTank: "small", happyTank: "medium" },
  { id: "moss", kind: "plant", feeds: 0.8, habitat: "both", spreads: true, name: "Java Moss Carpet", scientific: "Taxiphyllum barbieri", price: 350, blurb: "A soft green mat for the floor. +O₂", o2: 0.12, radius: 0.6, height: 0.2, parts: [{ x: 0, z: 0, r: 0.62, h: 0.19, walk: true }], soft: true },
  { id: "anubias", kind: "plant", feeds: 0.6, habitat: "both", name: "Anubias", scientific: "Anubias barteri", price: 450, blurb: "Thick, dark, rounded leaves. +O₂", o2: 0.18, radius: 0.45, height: 1.1, parts: [{ x: 0, z: 0, r: 0.52, h: 0.4, walk: true }], soft: true },
  { id: "bamboo", kind: "plant", feeds: 1.2, habitat: "shore", name: "Lucky Bamboo", scientific: "Dracaena sanderiana", price: 450, blurb: "Stiff jointed canes with leafy tops and red roots. Keep its leaves above the water. +O₂", o2: 0.14, radius: 0.4, height: 2.45, parts: [{ x: 0, z: -0.04, r: 0.11, h: 2.45 }, { x: 0.19, z: 0.09, r: 0.1, h: 1.85 }, { x: -0.14, z: 0.13, r: 0.1, h: 1.3 }], minTank: "small", happyTank: "small" },
  { id: "duckweed", kind: "plant", feeds: 1.8, name: "Duckweed", scientific: "Lemna minor", price: 250, blurb: "Tiny leaves floating on the surface. +O₂", o2: 0.1, radius: 0.5, height: 0.05, floating: true },
  { id: "hairgrass", kind: "plant", habitat: "both", spreads: true, name: "Dwarf Hairgrass", scientific: "Eleocharis acicularis", price: 350, blurb: "A tuft of fine grass that creeps into a lawn, under water or on wet land. +O₂", o2: 0.1, radius: 0.35, height: 0.6, soft: true },
  { id: "rotala", kind: "plant", feeds: 1.5, habitat: "both", name: "Rotala", scientific: "Rotala rotundifolia", price: 400, blurb: "Slim stems with small round leaves, rosy at the tips. Cut the stems and plant the cuttings. +O₂", o2: 0.2, radius: 0.4, height: 1.6 },
  { id: "fittonia", kind: "plant", feeds: 0.6, habitat: "land", humid: 55, name: "Nerve Plant", scientific: "Fittonia albivenis", price: 450, blurb: "A low land plant with a net of pink veins. Keep it above the water. +O₂", o2: 0.14, radius: 0.45, height: 0.7 },
  { id: "cushionmoss", kind: "plant", feeds: 0.4, habitat: "land", humid: 55, spreads: true, name: "Cushion Moss", scientific: "Leucobryum glaucum", price: 300, blurb: "A plump, pale green mound for land and stone. Keep it above the water. +O₂", o2: 0.08, radius: 0.4, height: 0.3, soft: true, parts: [{ x: 0, z: 0, r: 0.38, h: 0.26, walk: true }] },
  { id: "bromeliad", kind: "plant", feeds: 0.6, habitat: "land", spreads: true, name: "Bromeliad", scientific: "Neoregelia", price: 600, blurb: "A rosette of glossy leaves round a cup that holds water, red at the heart. A grown one puts out pups. Keep it above the water. +O₂", o2: 0.14, radius: 0.55, height: 0.8 },
  { id: "slate", kind: "decor", hard: true, name: "Slate Stone", price: 350, blurb: "A big gray stone with mossy ledges.", radius: 0.6, height: 0.8, parts: [{ x: 0, z: 0, r: 0.5, h: 0.7, walk: true }] },
  { id: "slatesmall", kind: "decor", hard: true, name: "Small Slate Stone", price: 150, blurb: "A gray stone to build with.", radius: 0.35, height: 0.45, parts: [{ x: 0, z: 0, r: 0.3, h: 0.4, walk: true }] },
  { id: "dragon", kind: "decor", hard: true, name: "Dragon Stone", price: 450, blurb: "A big brown stone, pitted and ridged.", radius: 0.6, height: 0.8, parts: [{ x: 0, z: 0, r: 0.5, h: 0.7, walk: true }] },
  { id: "dragonsmall", kind: "decor", hard: true, name: "Small Dragon Stone", price: 200, blurb: "A brown pitted stone to build with.", radius: 0.35, height: 0.45, parts: [{ x: 0, z: 0, r: 0.3, h: 0.4, walk: true }] },
  { id: "branch", kind: "decor", hard: true, name: "Spider Wood", price: 600, blurb: "A forking branch of driftwood that reaches up and out.", radius: 0.85, height: 1.35, parts: [{ x: -0.5, z: 0, r: 0.16, h: 0.4, walk: true }, { x: -0.05, z: 0, r: 0.14, h: 0.75 }, { x: 0.45, z: 0, r: 0.12, h: 1.1 }] },
  { id: "rocks", kind: "decor", hard: true, name: "Pebble Rocks", price: 200, blurb: "A cozy rock pile.", radius: 0.55, height: 0.6, parts: [{ x: -0.02, z: -0.06, r: 0.37, h: 0.5, walk: true }, { x: 0.52, z: 0.06, r: 0.27, h: 0.36, walk: true }, { x: -0.5, z: 0.16, r: 0.23, h: 0.3, walk: true }, { x: 0.14, z: 0.3, r: 0.18, h: 0.24, walk: true }, { x: 0.32, z: -0.4, r: 0.21, h: 0.3, walk: true }, { x: -0.35, z: -0.34, r: 0.18, h: 0.26, walk: true }, { x: 0.35, z: 0, r: 0.16, h: 0.53, walk: true }] },
  { id: "whiterocks", kind: "decor", hard: true, name: "White Pebbles", price: 250, blurb: "Smooth white stones, bright against dark gravel.", radius: 0.55, height: 0.6, parts: [{ x: -0.02, z: -0.06, r: 0.37, h: 0.5, walk: true }, { x: 0.52, z: 0.06, r: 0.27, h: 0.36, walk: true }, { x: -0.5, z: 0.16, r: 0.23, h: 0.3, walk: true }, { x: 0.14, z: 0.3, r: 0.18, h: 0.24, walk: true }, { x: 0.32, z: -0.4, r: 0.21, h: 0.3, walk: true }, { x: -0.35, z: -0.34, r: 0.18, h: 0.26, walk: true }, { x: 0.35, z: 0, r: 0.16, h: 0.53, walk: true }] },
  { id: "glowrocks", kind: "decor", hard: true, name: "Glow Pebbles", price: 600, blurb: "Pale stones that soak up the light and glow green in the dark.", radius: 0.55, height: 0.6, parts: [{ x: -0.02, z: -0.06, r: 0.37, h: 0.5, walk: true }, { x: 0.52, z: 0.06, r: 0.27, h: 0.36, walk: true }, { x: -0.5, z: 0.16, r: 0.23, h: 0.3, walk: true }, { x: 0.14, z: 0.3, r: 0.18, h: 0.24, walk: true }, { x: 0.32, z: -0.4, r: 0.21, h: 0.3, walk: true }, { x: -0.35, z: -0.34, r: 0.18, h: 0.26, walk: true }, { x: 0.35, z: 0, r: 0.16, h: 0.53, walk: true }] },
  { id: "arch", kind: "decor", name: "Stone Arch", price: 700, blurb: "Fish love to swim through it!", radius: 0.3, height: 1.35, parts: [{ x: -0.78, z: 0.03, r: 0.3, h: 0.2, walk: true }, { x: 0.77, z: 0.02, r: 0.33, h: 0.22, walk: true }, { x: -0.76, z: 0, r: 0.24, h: 1.2 }, { x: 0.76, z: 0, r: 0.27, h: 1.25 }], happyTank: "small" },
  { id: "castle", kind: "decor", name: "Castle", price: 1000, blurb: "A little stone castle with a slate spire, battlements and an oak door.", radius: 0.7, height: 1.7, parts: [{ x: 0.05, z: -0.05, r: 0.27, h: 0.95 }, { x: -0.38, z: 0.03, r: 0.21, h: 1.6 }, { x: 0.47, z: 0.04, r: 0.18, h: 0.85 }, { x: 0.2, z: -0.16, r: 0.11, h: 1.4 }], happyTank: "small" },
  { id: "wood", kind: "decor", hard: true, name: "Driftwood", price: 500, blurb: "A gnarled root of bogwood, worn into furrows.", radius: 0.6, height: 1.2, parts: [{ x: -0.55, z: 0.03, r: 0.17, h: 0.22, walk: true }, { x: -0.22, z: 0, r: 0.15, h: 0.36, walk: true }, { x: 0.08, z: -0.05, r: 0.12, h: 0.46, walk: true }, { x: 0.36, z: 0.02, r: 0.09, h: 0.7 }, { x: 0.57, z: 0.09, r: 0.07, h: 1.05 }, { x: -0.6, z: -0.07, r: 0.08, h: 0.95 }, { x: 0.18, z: 0.27, r: 0.09, h: 0.47, walk: true }, { x: 0.48, z: 0.35, r: 0.08, h: 0.36, walk: true }], happyTank: "small" },
  { id: "chest", kind: "decor", name: "Treasure Chest", price: 800, blurb: "Gold coins and a gem inside!", radius: 0.55, height: 0.85, parts: [{ x: -0.21, z: 0.1, r: 0.27, h: 0.36, walk: true }, { x: 0.21, z: 0.1, r: 0.27, h: 0.36, walk: true }, { x: -0.28, z: -0.17, r: 0.19, h: 0.8 }, { x: 0, z: -0.17, r: 0.19, h: 0.8 }, { x: 0.28, z: -0.17, r: 0.19, h: 0.8 }] },
  { id: "wreck", kind: "decor", name: "Shipwreck", price: 1200, blurb: "A sunken ship with a ragged sail.", radius: 1.0, height: 1.5, parts: [{ x: -0.82, z: -0.24, r: 0.31, h: 0.46, walk: true }, { x: -0.36, z: -0.1, r: 0.33, h: 0.42, walk: true }, { x: 0.12, z: 0.03, r: 0.28, h: 0.44 }, { x: 0.58, z: 0.18, r: 0.31, h: 0.46, walk: true }, { x: 0.94, z: 0.31, r: 0.18, h: 0.6 }, { x: -0.3, z: -0.06, r: 0.12, h: 1.45 }], minTank: "small", happyTank: "medium" },
  { id: "pot", kind: "decor", name: "Clay Pot", price: 400, blurb: "A cozy hideout on its side. Small pets can swim inside.", radius: 0.5, height: 0.9, hollow: { cx: 0, cz: 0.08, r: 0.27, h: 0.64, door: 0, doorW: 0.22, doorH: 0.62 }, parts: [{ x: 0, z: 0, r: 0.42, h: 0.88 }] },
  { id: "statue", kind: "decor", name: "Sunken Statue", price: 900, blurb: "An ancient stone head, mossy at the base.", radius: 0.5, height: 1.5, parts: [{ x: 0, z: 0, r: 0.45, h: 0.19, walk: true }, { x: 0, z: 0, r: 0.35, h: 1.1 }, { x: 0, z: 0, r: 0.2, h: 1.46 }], happyTank: "small" },
  { id: "basking", kind: "decor", name: "Basking Platform", price: 700, blurb: "A turf ramp that hangs on the left or right glass from suction cups: a long deck and a short ramp down into the water. Turtles walk up it to rest mostly out of the water.", radius: 1.5, height: 0.5, minTank: "medium" },
  { id: "breeder", kind: "decor", name: "Breeder Box", price: 600, blurb: "A clear slotted box that hangs inside the tank on an end glass. Move a pregnant fish or her fry in from their pet card: nothing outside can eat them. Holds 3 grown fish and any number of fry; grown fry let themselves out.", radius: 0.6, height: 0.8, minTank: "small" },
  { id: "pirate", kind: "decor", name: "Pirate Ship", price: 1500, blurb: "A little sheep-headed pirate ship with a skull-and-crossbones sail.", radius: 1.0, height: 2.05, parts: [{ x: -0.65, z: -0.27, r: 0.31, h: 0.62, walk: true }, { x: -0.19, z: -0.08, r: 0.31, h: 0.42, walk: true }, { x: 0.27, z: 0.11, r: 0.31, h: 0.42, walk: true }, { x: 0.62, z: 0.26, r: 0.24, h: 0.5, walk: true }, { x: 0.88, z: 0.37, r: 0.19, h: 0.86 }, { x: 0.05, z: 0.03, r: 0.13, h: 2 }, { x: -0.54, z: -0.23, r: 0.1, h: 1.62 }], minTank: "small", happyTank: "medium" },
  { id: "pineapple", kind: "decor", name: "Pineapple House", price: 1100, blurb: "A hollow pineapple hut. Small pets can swim in through the door.", radius: 0.62, height: 1.85, hollow: { cx: 0, cz: 0, r: 0.44, h: 1.15, door: 0, doorW: 0.17, doorH: 0.52 }, parts: [{ x: 0, z: 0, r: 0.54, h: 1.3 }, { x: 0, z: 0, r: 0.3, h: 1.8 }], happyTank: "small" },
  { id: "seiryu", kind: "decor", hard: true, name: "Black Seiryu Stone", price: 600, blurb: "Craggy dark rock with white veins.", radius: 0.6, height: 1.35, parts: [{ x: 0.05, z: -0.03, r: 0.35, h: 1.3 }, { x: -0.46, z: 0.13, r: 0.27, h: 0.86 }, { x: 0.46, z: 0.1, r: 0.28, h: 0.5, walk: true }, { x: 0.15, z: 0.45, r: 0.2, h: 0.26, walk: true }, { x: -0.33, z: 0.46, r: 0.1, h: 0.12, walk: true }], happyTank: "small" },
  // ---- the reef: salt water only
  { id: "caulerpa", kind: "plant", feeds: 1.8, spreads: true, name: "Caulerpa", scientific: "Caulerpa prolifera", price: 500, blurb: "A saltwater macroalga: bright green blades on creeping runners. Soaks up waste. +O₂", o2: 0.18, radius: 0.5, height: 1.2, water: "salt" },
  { id: "liverock", kind: "decor", hard: true, name: "Live Rock", price: 900, blurb: "Porous reef rock full of helpful bacteria: it cleans the water, so the tank holds more fish. Caves and ledges to hide under.", radius: 0.7, height: 1.0, water: "salt", bio: 1.2, parts: [{ x: -0.28, z: -0.05, r: 0.42, h: 0.95 }, { x: 0.38, z: 0, r: 0.38, h: 0.78, walk: true }, { x: -0.6, z: 0.3, r: 0.2, h: 0.24, walk: true }], happyTank: "small" },
  { id: "anemone", kind: "decor", name: "Bubble-Tip Anemone", scientific: "Entacmaea quadricolor", price: 1800, blurb: "Soft swaying tentacles with bubble tips. A clownfish's home: it nestles in and is never stung. Needs the Tank Light. +O₂", o2: 0.08, radius: 0.5, height: 0.6, water: "salt", reef: { anemone: true }, soft: true, parts: [{ x: 0, z: 0, r: 0.45, h: 0.5, walk: true }] },
  { id: "mushroom", kind: "decor", name: "Mushroom Coral", scientific: "Discosoma sp.", price: 1200, blurb: "Velvety discs with wavy rims on short stalks, an easy first coral. Needs the Tank Light. +O₂", o2: 0.1, radius: 0.5, height: 0.35, water: "salt", reef: {}, soft: true, parts: [{ x: 0, z: 0, r: 0.42, h: 0.3, walk: true }] },
  { id: "staghorn", kind: "decor", name: "Staghorn Coral", scientific: "Acropora cervicornis", price: 2200, blurb: "Branching stony coral with pale growing tips. Seahorses hitch their tails to it. Needs the Tank Light. ++O₂", o2: 0.16, radius: 0.6, height: 1.4, water: "salt", reef: {}, parts: [{ x: 0, z: 0, r: 0.28, h: 1.1 }, { x: 0.35, z: 0.2, r: 0.2, h: 0.95 }, { x: -0.35, z: 0.05, r: 0.2, h: 0.85 }], happyTank: "small" },
  { id: "bubbler", kind: "gear", name: "Air Bubbler", price: 800, blurb: "Pumps bubbles. Big O₂ boost.", unique: true },
  { id: "pump", kind: "gear", name: "Water Pump", price: 600, blurb: "A little pump that sits in the pool and drives a waterfall or a fountain. Switch it in Habitat → Equipment.", unique: true },
  { id: "waterfall", kind: "gear", name: "Waterfall", price: 900, blurb: "A slate spillway. Water pours off it and runs down your land into the pool: put it on ground or stone above the water. +O₂", unique: true, needs: "pump" },
  { id: "fountain", kind: "gear", name: "Fountain", price: 700, blurb: "A spray head that throws thin arcs of water, in shallows or on land. +O₂", unique: true, needs: "pump" },
  { id: "mister", kind: "gear", name: "Mister", price: 1000, blurb: "Brass nozzles at the top that spray a fine mist in short bursts. Makes the air more humid for moss, frogs and other land life. Works in any tank with land, dry ones and the Bowl too; in a full one it only wets the surface. Uses its own fresh water, so level and salt stay put.", unique: true },
  { id: "fogger", kind: "gear", name: "Fogger", price: 1200, blurb: "A hose that pours cool fog low over land and water. Makes the air more humid, and more so together with the Mister. Works in any tank with land, dry ones and the Bowl too; in a full one it drifts over the surface, for looks. Uses its own fresh water, so level and salt stay put.", unique: true },
  { id: "heater", kind: "gear", name: "Heater", price: 1000, blurb: "Warms water toward your target temp.", unique: true },
  { id: "chiller", kind: "gear", name: "Chiller", price: 1200, blurb: "Cools water toward your target temp.", unique: true, minTank: "small" },
  { id: "light", kind: "gear", name: "Tank Light Lv 1", price: 900, blurb: "LED bar with 3 brightness levels: plants make more O₂, and the tank glows at night.", unique: true },
  { id: "light2", kind: "gear", name: "Tank Light Lv 2", price: 1500, blurb: "Adds RGB: pick any color for your tank, make the beam narrow or wide, and on a tank, move where it shines from.", unique: true, requires: "light" },
  { id: "light3", kind: "gear", name: "Tank Light Lv 3", price: 2500, blurb: "Auto mode: turns itself on and off with day and night (shine by day or by night), with an optional moonlight glow.", unique: true, requires: "light2" },
  { id: "feeder", kind: "gear", name: "Auto Feeder Lv 1", price: 1500, blurb: "Feeds on a timer you set: a pinch for every 3 hungry fish, and you pick the food: flakes or pellets. Uses your stock.", unique: true, minTank: "small" },
  { id: "feeder2", kind: "gear", name: "Auto Feeder Lv 2", price: 2000, blurb: "Adds portion control: choose how many pinches it drops each time.", unique: true, requires: "feeder", minTank: "small" },
  { id: "feeder3", kind: "gear", name: "Auto Feeder Lv 3", price: 3000, blurb: "Adds a hunger sensor: when a fish begs at the top of the tank, it dispenses food right away.", unique: true, requires: "feeder2", minTank: "small" },
  { id: "lid", kind: "gear", name: "Tank Lid", price: 600, blurb: "Keeps snails from climbing out and holds the heat and damp in. Tap the top of the tank to put it on or take it off. Off lets you look in from the side and top.", unique: true, minTank: "small" },
  { id: "tankS", kind: "gear", name: "Small Tank · 15 gal", price: 2500, blurb: "Moves the Bowl you're looking at into a proper 15 gallon tank: 15 pets, 8 plants and decor, and room for schooling fish, a lid and the bigger gear. Your pets and gear come along.", unique: true },
  { id: "tankM", kind: "gear", name: "Medium Tank · 40 gal", price: 7500, blurb: "A 40 gallon tank: 30 pets, 16 plants and decor, and room for turtles, axolotls and angelfish. Your pets and gear come along. Needs the Small Tank.", unique: true, requires: "tankS" },
  { id: "tankL", kind: "gear", name: "Large Tank · 125 gal", price: 25000, blurb: "A six-foot, 125 gallon show tank: 50 pets, 28 plants and decor, and the only home big enough for the arowanas. Your pets and gear come along. Needs the Medium Tank.", unique: true, requires: "tankM" },
  { id: "filter1", kind: "gear", name: "Filter Lv 1", price: 400, blurb: "Keeps the water cleaner and makes room for more fish.", unique: true },
  { id: "filter2", kind: "gear", name: "Filter Lv 2", price: 1000, blurb: "Cleaner water, room for more fish.", unique: true, requires: "filter1", minTank: "small" },
  { id: "filter3", kind: "gear", name: "Filter Lv 3", price: 2000, blurb: "Best filter. Even more room.", unique: true, requires: "filter2", minTank: "medium" },
  { id: "hydrometer", kind: "gear", name: "Hydrometer", price: 500, blurb: "A swing-arm salinity meter: adds a Salinity gauge to Habitat → Water, so you can see how salty the water is.", unique: true },
  { id: "refractometer", kind: "gear", name: "Refractometer", price: 1500, blurb: "Reads salinity exactly, in specific gravity and parts per thousand, and shows the reef target.", unique: true, requires: "hydrometer" },
  { id: "ato", kind: "gear", name: "Auto Top-Off", price: 2500, blurb: "A float sensor at the water line and a reservoir of fresh water: tops off what evaporates, so the salinity stays steady. Salt water only.", unique: true, water: "salt", minTank: "small" },
  { id: "skimmer", kind: "gear", name: "Protein Skimmer", price: 3000, blurb: "Foams waste out of salt water before it rots: cleaner water, more oxygen and room for more fish. Salt water only.", unique: true, water: "salt", minTank: "small" },
  { id: "tankExtra", kind: "gear", name: "Extra Habitat", price: 1000, blurb: "A new, empty 5 gallon Bowl with its own pets, gear and look, ready to grow with the tank upgrades. It has no substrate or water yet: add them with Landscape. Switch habitats from Habitat → My Habitats.", extraTank: true },
  { id: "net", kind: "tool", name: "Aquarium Net", price: 250, blurb: "Scoops duckweed off the surface and takes out pets that died. Pick Net under Actions → Tools, sweep it through them, then lift it out of the water to empty it. Works in all your habitats.", unique: true },
  { id: "scissors", kind: "tool", name: "Aquascaping Scissors", price: 400, blurb: "Long curved scissors that cut a plant back at the height you tap. Cuttings of a grown one go to Storage, ready to plant. Pick Scissors under Actions → Tools. Works in all your habitats.", unique: true },
  { id: "flakes", kind: "food", name: "Flakes ×25", price: 150, blurb: "Floats, then drifts down slowly.", food: { type: "flake", amount: 25 } },
  { id: "pellets", kind: "food", name: "Pellets ×10", price: 250, blurb: "Sinks fast. Extra filling + happy!", food: { type: "pellet", amount: 10 } },
  { id: "brine", kind: "food", name: "Baby Brine Shrimp ×10", price: 300, blurb: "Tiny live food for fry, shrimplets and tadpoles: babies that eat it grow twice as fast for a while. Grown pets ignore it, and what nobody eats sours the water fast.", food: { type: "brine", amount: 10 } },
  { id: "medicine", kind: "care", name: "Fish Medicine ×2", price: 400, blurb: "Cures a sick fish. Treat from Habitat → Inhabitants.", care: { type: "medicine", amount: 2 } },
  { id: "conditioner", kind: "care", name: "Water Conditioner ×3", price: 300, blurb: "A quick fix for dirty water: +20% clean and slower dirt for 3 minutes. Use it in Habitat → Water.", care: { type: "conditioner", amount: 3 } },
  { id: "saltmix", kind: "care", name: "Reef Salt Mix ×6", price: 600, blurb: "Sea salt for a saltwater tank: each dose raises the salinity by 0.004. Six doses turn fresh water into a reef (SG 1.024). Use it in Habitat → Water.", care: { type: "salt", amount: 6 } },
];

/** the most tanks a player can own */
export const MAX_TANKS = 4;
/** what an Extra Habitat costs (cents): the same every time; it arrives as a Bowl, and growing it is the real expense */
export function extraTankPrice(_owned: number): number {
  return 1000;
}

export const catalogById = (id: string) => CATALOG.find((c) => c.id === id)!;

/** stones and wood take up a tank's room apart from plants and ornaments: an aquascape needs many of them */
const HARD_ROOM = 4;
const isHard = (id: string) => !!CATALOG.find((c) => c.id === id)?.hard;
/** how much of one kind of room a tank has, and how much of it is taken */
export function roomFor(items: readonly { id: string }[], hard = false) {
  return { used: items.filter((i) => isHard(i.id) === hard).length, max: maxItems() * (hard ? HARD_ROOM : 1) };
}
/** no room left in the tank on screen for one more of this */
export function tankFull(id: string, items: readonly { id: string }[]) {
  const r = roomFor(items, isHard(id));
  return r.used >= r.max;
}

/** the smallest tank an item is sold for (the Bowl when it has no limit) */
export const itemMinTank = (c: CatalogItem): TankSize => c.minTank ?? "tiny";
/** the smallest tank a plant or decor piece sits comfortably in */
export const itemHappyTank = (c: CatalogItem): TankSize => c.happyTank ?? itemMinTank(c);
/**
 * Owned gear only works in a tank it suits: gear bought for a bigger tank (or owned from before the Bowl had limits)
 * stays packed away while the tank you're looking at is too small for it, and is set up again once it grows.
 */
export const gearFits = (id: string) => tankAtLeast(itemMinTank(catalogById(id))) && waterFits(catalogById(id));
/** the water an item is for (plants: fresh unless it says otherwise; anything else: any water) */
export const itemWater = (c: CatalogItem): WaterKind | null => c.water ?? (c.kind === "plant" ? "fresh" : null);
/** an item suits the water in the tank on screen */
export const waterFits = (c: CatalogItem) => {
  const w = itemWater(c);
  return !w || w === tankWater();
};
