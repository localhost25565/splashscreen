// localStorage persistence of the whole game state.
//
// The game can have several tanks. In memory, GameState is flat: the active tank's fields (fish, items, gear, env, …)
// sit beside the player's own (money, food, stats, …), so every system works on "the tank" as before. The other tanks
// wait in `tanks`. On disk (version 2) the tank fields live only inside `tanks`; writeState packs the active tank in.
import { COLONIES, coloniesIn, isColony, type KindId } from "#config/colonies";
import type { EggSave } from "#systems/eggs";
import { isPhoto } from "./ui/photo";
import { rng } from "#models/geo";
import { MATERIALS, type Material } from "#scene/ground";
import { BAG_LITERS } from "#scene/look";
import { CATALOG, EVAP_MAX, PEARLS_MAX, PEARL_OVERGROW, isPearlColor, isPearlShape, type PearlGrowth, type PearlSave, FISH_NAMES, MAX_TANKS, SALT_MAX, SPECIES, SPECIES_IDS, TANK_SIZES, normalizeVariant, sgOf, waterKind, type SpeciesId, type TankSize } from "./config";

export interface FishSave {
  id: number;
  species: SpeciesId;
  variant: string;
  /** random pattern seed (koi patches). Older saves don't have one and fall back to the id. */
  seed?: number;
  /** babies: 0.2..1 of full size (missing = grown up; livebearer fry start smallest) */
  grow?: number;
  /** a pregnant livebearer (guppy): `t` 0..1 of the way to the fry, `sire` the father's look */
  brood?: { t: number; sire: string };
  /** seconds a livebearer mother still rests after a brood before she can carry another */
  rest?: number;
  /** in the tank's Breeder Box, safe from its tank mates */
  box?: boolean;
  /** hatched in the player's tank rather than bought: it sells for less */
  bred?: boolean;
  /** epoch ms it came to the player (bought, born, given or a starter); missing for pets saved before this was kept */
  since?: number;
  name: string;
  hunger: number;
  happiness: number;
  health: number;
  /** ill (health fell under 30 and hasn't climbed back over 55 yet) */
  sick?: boolean;
  /** a pearl oyster or mussel: the pearl growing in it (see config/pearls.ts), and seconds before it starts another */
  pearl?: PearlGrowth;
  pearlRest?: number;
  /** passed away from neglect; stays floating until the player removes it */
  dead?: boolean;
  /** how much of its fins is torn off, and how far in the new growth is still colorless (config/visibleLife.ts); missing = whole */
  torn?: number;
  regrown?: number;
  /** seconds spent at zero health so far: the countdown to dying carries on after a reload or tank switch */
  critical?: number;
  x: number;
  y: number;
  z: number;
}

export interface ItemSave {
  /** a goldfish dug this plant up: no oxygen until replanted */
  up?: boolean;
  /** plants: how big it has grown, 0.2 .. 1.6 (missing = 1) */
  size?: number;
  /** plants: seconds of trouble built up where it can't live (systems/plants.ts); at PLANT_DIES it dies */
  ill?: number;
  /** plants: how much of its leaves is bitten away, 0 .. 1 (config/visibleLife.ts); missing = none */
  chewed?: number;
  /** a plant that died: it stays until the player clears it away */
  dead?: true;
  uid: number;
  id: string; // catalog id
  x: number;
  z: number;
  rot: number;
  /** tipped forward or back, and leaned left or right (radians; missing = upright) */
  tx?: number;
  tz?: number;
  /** how far it is pushed into the ground (missing = resting on it) */
  sink?: number;
  /** it lies as it came to rest on the ground or the stones under it, worked out from those (systems/resting.ts); missing = upright */
  lie?: true;
  /** driftwood: how its branches are bent, three numbers each (models/decor/bendWood.ts); missing = as it was bought */
  bend?: number[];
}

/** where a piece of gear was dragged to; `rot`: the heading it was turned to */
export type GearSpot = { x: number; z: number; rot?: number };

/** Everything that belongs to one tank. The active tank's copy in `GameState.tanks` is refreshed on every save. */
export interface TankSave {
  name: string;
  tank: TankSize;
  fish: FishSave[];
  items: ItemSave[];
  gear: string[];
  gearPos?: Record<string, GearSpot>;
  gearV?: number;
  env: GameState["env"];
  escaped?: GameState["escaped"];
  look: { background: string; substrate: string; frame?: "framed" | "glass"; scape?: "lush" | "open" };
  /** epoch ms this tank was last running: time away is counted per tank */
  savedAt: number;
  /** epoch ms this tank was set up; 0: too long ago to know. (A tank from before this was kept goes by its longest-kept pet) */
  since?: number;
  /** kept off the server: friends can't see or visit it */
  hidden?: true;
}

export interface GameState {
  version: number;
  /** all tanks; the active one's entry is stale between saves (its live data is the flat fields below) */
  tanks: TankSave[];
  /** which tank is on screen */
  active: number;
  cents: number;
  fish: FishSave[];
  items: ItemSave[];
  gear: string[]; // owned unique gear ids
  /** where movable gear was dragged to (filter / heater / chiller slide along the back; the bubbler goes anywhere) */
  gearPos?: Record<string, GearSpot>;
  /** 2 = the Lv 1 filter is bought gear (v2.1); older saves came with it free */
  gearV?: number;
  /** which tank the game is set up for (older saves: medium, the original). Read by config/tank.ts when the page loads */
  tank?: TankSize;
  food: { flake: number; pellet: number; brine: number };
  /** medicine doses in the cabinet */
  medicine: number;
  /** water conditioner doses (older saves: none) */
  conditioner?: number;
  /** doses of reef salt mix (older saves: none) */
  saltMix?: number;
  env: {
    cleanliness: number;
    oxygen: number;
    temp: number;
    targetTemp: number;
    bubblerOn: boolean;
    /** the filter's switch (missing: on) */
    filterOn?: boolean;
    /** the water pump's switch (missing: on) */
    pumpOn?: boolean;
    /** the mister's and the fogger's switches (missing: on) */
    misterOn?: boolean;
    foggerOn?: boolean;
    /** the tank lid switch (older saves / once bought: on) */
    lidOn?: boolean;
    /** auto feeder switch (older saves: on) */
    feederOn?: boolean;
    /** auto feeder food (Lv 1+; older saves: flake) */
    feederFood?: "flake" | "pellet";
    /** pinches per feeding, 1..10, or 0/unset = auto: enough for the fish that are hungry (Lv 2+) */
    feederAmount?: number;
    /** hunger sensor switch (Lv 3; default on) */
    feederSensor?: boolean;
    /** auto feeder interval in in-game hours (older saves: 4) */
    feederHours?: number;
    /** seconds of slower dirt left after using water conditioner */
    conditionerT?: number;
    /** salt in the water: the specific gravity above 1.000 it has at the full water level (missing = fresh water; see
     *  config/water.ts) */
    salt?: number;
    /** share of the water evaporated since the last top-off, 0..EVAP_MAX (salt water only) */
    evap?: number;
    /** how high the water stands, as a share of a full tank (missing = full; scene/water.ts) */
    level?: number;
    /** how damp the air above the water is, percent (missing: worked out when the tank runs) */
    humidity?: number;
    /** how fresh that air is, percent (missing: worked out when the tank runs) */
    air?: number;
    /** plant food in the water and soil, 0..100 (config/ecosystem.ts; older saves: a little) */
    nutrients?: number;
    /** how well the tank keeps itself going, 0..100 (missing: worked out when the tank runs) */
    balance?: number;
    heaterOn: boolean;
    chillerOn: boolean;
    lightOn: boolean;
    /** Tank Light brightness 0 Low · 1 Medium · 2 High (older saves: Medium) */
    lightLevel?: number;
    /** Tank Light color (Lv 2; older saves: cool white) */
    lightColor?: number;
    /** Tank Light Lv 3 auto mode: on by day, off at night */
    lightAuto?: boolean;
    /** Tank Light Lv 3: glow dim blue at night instead of switching off (needs auto mode) */
    lightMoon?: boolean;
    /** Tank Light Lv 3 auto mode: shine by day (off at night) or by night (off by day) (older saves: day) */
    lightSchedule?: "day" | "night";
    /** moonlight brightness 0 Faint · 1 Soft · 2 Bright (older saves: Soft) */
    lightMoonLevel?: number;
    /** Tank Light Lv 2: where the lamp's vertex sits, -1..1 left/right along the bar and back/front (older saves: centered) */
    lightX?: number;
    lightZ?: number;
    /** Tank Light Lv 2: how wide the beam's cone is, 0 narrow ... 1 wide (older saves: 0.5, the original cone) */
    lightWidth?: number;
    waste: number[]; // flattened x,z pairs
    /** algae spots on the glass and hair algae on wood and stone (see CleaningSystem.toSave); older saves grow them back from cleanliness */
    algae?: number[];
    wasteK?: number[]; // size factor per waste piece (older saves: all average)
    /** empty shells left by snails that died: species, variant, position, size, turn */
    shells?: { s: SpeciesId; v: string; x: number; z: number; k: number; r: number }[];
    /** crabs' burrows (systems/burrows.ts toSave): six numbers each */
    burrows?: number[];
    /** clutches of eggs (systems/eggs.ts) */
    eggs?: EggSave[];
    /** food in the water or on the gravel (see FoodSystem.toSave) */
    food?: number[];
    /** the cleanup crew: how many of each kind, in the order of CREW_IDS (config/crew.ts) */
    crew?: number[];
    /** its isopods of different colors have bred together (the player has been told) */
    mixed?: boolean;
    /** dead leaves lying about, flattened: x, z, how much is left 0..1, turn */
    litter?: number[];
    /** seconds left for each shrimp that died: its remains break down unseen, fouling the water (algae grows) */
    decay?: number[];
  };
  /** the Pearl Collection: pearls harvested from oysters and mussels, kept in the storage (shared by all tanks) to sell */
  pearls?: PearlSave[];
  /** hand tools bought in the Shop (the net), shared by all tanks: catalog ids */
  tools?: string[];
  /** decor put away in the storage, shared by all tanks: catalog id -> how many */
  storage?: Record<string, number>;
  /** how big the stored whole plants had grown, the last one put away at the end: catalog id -> sizes. Cuttings have
   *  none, so a kind may have fewer sizes here than it has in `storage` */
  storedSizes?: Record<string, number[]>;
  /** snails that climbed out of an open tank: waiting beside the tank to be tapped back in, or they dry out */
  escaped?: { s: FishSave; /** seconds before it dries out */ left: number; x: number; z: number; face: number }[];
  /** tank look: back-panel background + substrate color ids (see scene/look.ts) */
  look: { background: string; substrate: string; /** "glass" = rimless, no frame (older saves: framed) */ frame?: "framed" | "glass"; /** how it is landscaped (scene/scape.ts): "open" = no scenery, only what the player placed; unset = lush */ scape?: "lush" | "open"; /** owned look ids, "bg:ocean" / "sub:black" */ owned: string[] };
  /** the last midnight that was paid for (systems/daynight.ts `midnights`): one payout a day */
  paidDay?: number;
  nextId: number;
  time: number; // play seconds
  savedAt: number; // epoch ms
  /** the player's own picture for the picture frame: a small WebP or JPEG data URL (none = the fish drawing). The frame is not in the game right now (models/decor/photoFrame.ts); the picture is kept for when it is */
  photo?: string;
  /** the game was paused when last saved: reopening it stays paused and counts no time away */
  paused?: boolean;
  /** epoch ms when the current pause began: on resume, the tanks on the shelf skip that long too */
  pausedAt?: number;
  stats: { earned: number; fed: number; scrubbed: number };
  /** the Shop's pets (generated when it first opens) */
  store?: StoreTankSave[];
  /** multiplayer: gift / trade steps already applied to this save ("sent:<offer id>", "done:…", "got:…"), so a step
   *  the server reports again is never applied twice (see net/multiplayer.ts) */
  mpDone?: string[];
  /** multiplayer: your pets waiting "at the post office" (offered, not answered yet), kept here too so they come home
   *  even if the server forgets the offer (its database was reset) */
  mpOut?: { id: string; pet: FishSave; at: number }[];
  /** Collection (menus/collection.tsx): every look the player has ever had, as "species:variant" (bought, bred, gifted or the starters),
   *  in the order they were found. Missing on saves from before the journal: the next save fills it in quietly. */
  journal?: string[];
}

/** One fish waiting in a store tank. */
export interface StockFish {
  variant: string;
  seed: number;
}
export interface StoreTankSave {
  species: SpeciesId;
  fish: StockFish[];
  /** when its last delivery came: on the in-game clock (`time`), and in epoch ms */
  time: number;
  at: number;
}

export const SAVE_KEY = "vivaria.save.v1";
/** how many applied multiplayer steps a save remembers (`mpDone`). It must outlast the finished offers the server
 *  lists again for a cloud-sync catch-up (`/api/offers?all=1`: up to 200 offers, two steps each per side). */
export const MP_DONE_MAX = 1000;
/** the first save key, from before the game was Splashscreen (later Vivaria): still read so nobody loses their tank */
const OLD_KEY = "fishtank.save.v1";
/** the saved game's text as stored (under the old key for a save from before the rename); throws when storage can't be read */
const readStored = () => localStorage.getItem(SAVE_KEY) ?? localStorage.getItem(OLD_KEY);
/** write the game to storage (packing the active tank into the list); full storage or private mode: not saved */
function persist(s: GameState) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(toDisk(s)));
  } catch {
    /* storage full / private mode: ignore */
  }
}

/** the starter pets: one random pick from the original fish that are happy in the Bowl a new game starts with
 * (tetras want a school in a 15 gal tank, and goldfish a 40 gal one) */
const STARTERS: SpeciesId[] = ["betta", "guppy"];
function starterFish(): FishSave[] {
  const species = STARTERS[Math.floor(Math.random() * STARTERS.length)];
  const n = SPECIES[species].schooling ? 3 : 1;
  const names = [...FISH_NAMES];
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  return Array.from({ length: n }, (_, i) => ({ id: i + 1, species, variant: SPECIES[species].variants[0].id, name: names[i], since: Date.now(), hunger: 60, happiness: 75, health: 100, x: (i - (n - 1) / 2) * 0.8, y: 3, z: 0 }));
}

/** an empty tank's water, gear and look, as a brand-new game starts with */
function freshEnv(): GameState["env"] {
  return {
    cleanliness: 88,
    oxygen: 80,
    temp: 24.5,
    targetTemp: 25,
    bubblerOn: true,
    heaterOn: true,
    chillerOn: true,
    lightOn: true,
    waste: [],
  };
}

/** a new, empty Small tank (bought as an extra tank) */
export function newTank(name: string): TankSave {
  return { name, tank: "tiny", fish: [], items: [], gear: [], gearV: 2, env: freshEnv(), look: { background: "classic", substrate: "sand" }, savedAt: Date.now(), since: Date.now() };
}

export function defaultState(): GameState {
  return {
    version: 2,
    tanks: [newTank("Habitat 1")],
    active: 0,
    cents: 500,
    fish: starterFish(),
    items: [],
    gear: [],
    gearV: 2,
    tank: "tiny",
    food: { flake: 25, pellet: 3, brine: 0 },
    medicine: 1,
    env: freshEnv(),
    look: { background: "classic", substrate: "sand", owned: ["bg:classic", "sub:sand", SCAPE_GIVEN] }, // MIGRATION (remove at version 4.0.0): SCAPE_GIVEN, a new game never had scenery
    nextId: 10,
    time: 0,
    savedAt: Date.now(),
    stats: { earned: 0, fed: 0, scrubbed: 0 },
  };
}

/** put a plant or decor piece away in the storage; a plant is remembered at its size */
export function putInStorage(s: GameState, it: ItemSave) {
  (s.storage ??= {})[it.id] = (s.storage[it.id] ?? 0) + 1;
  if (CATALOG.some((c) => c.id === it.id && c.kind === "plant")) ((s.storedSizes ??= {})[it.id] ??= []).push(it.size ?? 1);
}

/** take one out of the storage: the size it was put away at (a whole plant goes before a cutting), if it has one */
export function takeFromStorage(s: GameState, id: string): number | undefined {
  const n = s.storage?.[id] ?? 0;
  if (n > 1) s.storage![id] = n - 1;
  else delete s.storage?.[id];
  return s.storedSizes?.[id]?.pop();
}

/** the active tank's flat fields, packed into a TankSave */
function packTank(s: GameState): TankSave {
  return {
    name: s.tanks[s.active]?.name ?? `Habitat ${s.active + 1}`,
    tank: s.tank ?? "tiny",
    fish: s.fish,
    items: s.items,
    gear: s.gear,
    gearPos: s.gearPos,
    gearV: s.gearV,
    env: s.env,
    escaped: s.escaped,
    look: { background: s.look.background, substrate: s.look.substrate, frame: s.look.frame, },
    savedAt: s.savedAt,
    since: s.tanks[s.active]?.since,
    hidden: s.tanks[s.active]?.hidden,
  };
}

/** copy a tank into the flat fields, making it the active one */
function unpackTank(s: GameState, i: number) {
  const t = s.tanks[i];
  s.active = i;
  s.tank = t.tank;
  s.fish = t.fish;
  s.items = t.items;
  s.gear = t.gear;
  s.gearPos = t.gearPos;
  s.gearV = t.gearV;
  s.env = t.env;
  s.escaped = t.escaped;
  s.look = { ...t.look, owned: s.look.owned };
  s.savedAt = t.savedAt;
}

/** what is written to disk: the player's fields plus all tanks, without the flat copy of the active tank */
function toDisk(s: GameState) {
  s.tanks[s.active] = packTank(s);
  for (const t of s.tanks) keepPieces(t.env, t.items);
  keepStock(s);
  const { fish: _f, items: _i, gear: _g, gearPos: _gp, gearV: _gv, env: _e, escaped: _x, tank: _t, ...rest } = s;
  return { ...rest, version: 2, look: { owned: s.look.owned }, savedAt: Date.now() };
}

/** fill keys added in later versions of a tank */
function fixTank(t: TankSave, d: TankSave) {
  t.gear = t.gear ?? [];
  // saves from before tank sizes have the original (medium) tank, and so own that upgrade
  if (!t.tank) t.tank = "medium";
  // every size above the Bowl owns the upgrades below it (saves from before the Bowl, then the Tiny Tank, started Small)
  if (t.tank !== "tiny" && !t.gear.includes("tankS")) t.gear.push("tankS");
  if (t.tank !== "tiny" && t.tank !== "small" && !t.gear.includes("tankM")) t.gear.push("tankM");
  if (t.tank === "large" && !t.gear.includes("tankL")) t.gear.push("tankL");
  // saves from before v2.1 had the Lv 1 filter built in: keep it as owned gear
  if (!t.gearV) {
    if (!t.gear.includes("filter1")) t.gear.unshift("filter1");
    t.gearV = 2;
  }
  t.fish = t.fish ?? [];
  t.items = t.items ?? [];
  t.env = { ...d.env, ...t.env };
  t.look = { ...d.look, ...t.look };
  t.savedAt = t.savedAt ?? Date.now();
}

/** a version 1 save (one tank, all fields flat) as a version 2 one */
function fromV1(s: GameState & { look: GameState["look"] }): GameState {
  const tank: TankSave = {
    name: "Habitat 1",
    tank: s.tank ?? "medium",
    fish: s.fish,
    items: s.items,
    gear: s.gear,
    gearPos: s.gearPos,
    gearV: s.gearV,
    env: s.env,
    escaped: s.escaped,
    look: { ...defaultState().look, ...(s.look?.background ? { background: s.look.background } : {}), ...(s.look?.substrate ? { substrate: s.look.substrate } : {}), ...(s.look?.frame ? { frame: s.look.frame } : {}) },
    savedAt: s.savedAt,
  };
  return { ...s, version: 2, tanks: [tank], active: 0, look: { ...s.look, owned: s.look?.owned ?? [] } };
}

// ---------------------------------------------------------------------------------------------------------------
// Sanitizing: a save comes from localStorage or from a backup file the player loaded, which anyone could have edited
// or handed over. Everything is rebuilt from known keys with the right types and sane ranges before the game sees it,
// so a wrong type can't crash the game or end up as markup in the UI.
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown, def: number, min = -1e9, max = 1e9) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const int = (v: unknown, def: number, min = 0, max = 1e9) => Math.round(num(v, def, min, max));
const str = (v: unknown, def: string, max = 16) => (typeof v === "string" && v.trim() ? v.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max) : def);
const nums = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is number => typeof x === "number" && Number.isFinite(x)).slice(0, max) : undefined);
const SIZES = Object.keys(TANK_SIZES);
const ITEM_KINDS = new Set(["plant", "decor"]);
const GEAR_IDS = new Set(CATALOG.filter((c) => c.kind === "gear" && !c.extraTank).map((c) => c.id));
const ITEM_IDS = new Set(CATALOG.filter((c) => ITEM_KINDS.has(c.kind)).map((c) => c.id));
const TOOL_IDS = new Set(CATALOG.filter((c) => c.kind === "tool").map((c) => c.id));
/** what the storage holds: the player's stock of plants, stones, wood and ornaments */
const STORABLE_IDS = ITEM_IDS;

// A copy of the game from before the hardscape drops the items and stock it doesn't know, and a piece's tilt and sink.
// It keeps every number in a tank's env and every short string in the owned looks, so both are kept there too.
/** the pieces such a copy drops altogether (their place in this list is saved: only add to the end) */
const NEW_PIECES = ["", "slate", "slatesmall", "dragon", "dragonsmall", "branch"];
/** plants a copy from before Living Plants drops (saved apart, as "n" and the item's number; only add to the end).
 *  They were once saved as "g" and the number, which is where the ground's shape is kept too (scene/ground.ts): one wiped out
 *  the other. A plant's number is far below any the ground writes, so the two can still be told apart in such a save */
const NEW_PLANTS = ["hairgrass", "rotala", "fittonia", "cushionmoss", "bromeliad"];
/** what such a copy drops from the storage */
const mirrored = (id: string) => NEW_PIECES.includes(id) || CATALOG.some((c) => c.id === id && c.kind === "plant");

const PLANT_NUMBERS = 2 ** 28;
/** this env entry is a plant kept for an older copy */
const isPlantKey = (k: string, v: unknown) => /^n\d+$/.test(k) || (/^g\d+$/.test(k) && typeof v === "number" && v < PLANT_NUMBERS);

const TILT_Q = Math.PI / 36;
/** one item's pose, and which new piece it is, as one number (under 2^50) */
function packPiece(it: ItemSave) {
  const q = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v)));
  let n = 0, mul = 1;
  for (const [v, size] of [
    [Math.max(0, NEW_PIECES.indexOf(it.id)), 8],
    [q((it.x + 50) / 0.025, 4095), 4096],
    [q((it.z + 50) / 0.025, 4095), 4096],
    [q(((((it.rot / (Math.PI * 2)) % 1) + 1) % 1) * 128, 128) % 128, 128],
    [q((it.tx ?? 0) / TILT_Q + 16, 31), 32],
    [q((it.tz ?? 0) / TILT_Q + 16, 31), 32],
    [q((it.sink ?? 0) / 0.05, 63), 64],
  ]) {
    n += v * mul;
    mul *= size;
  }
  return n;
}

/** write the pieces' poses into the tank's env (under "p" and the item's number) */
function keepPieces(env: GameState["env"], items: ItemSave[]) {
  const e = env as Record<string, unknown>;
  for (const k of Object.keys(e)) if (/^p\d+$/.test(k) || isPlantKey(k, e[k])) delete e[k];
  for (const it of items) {
    const q = (v: number) => Math.min(4095, Math.max(0, Math.round((v + 50) / 0.025)));
    if (NEW_PLANTS.includes(it.id)) e[`n${it.uid}`] = NEW_PLANTS.indexOf(it.id) + 16 * (q(it.x) + 4096 * q(it.z));
  }
  for (const it of items) if (NEW_PIECES.includes(it.id) || it.tx || it.tz || it.sink) e[`p${it.uid}`] = packPiece(it);
}

/** after loading: put back what an older copy dropped */
function restorePieces(t: TankSave) {
  const have = new Map(t.items.map((i) => [i.uid, i]));
  for (const [k, v] of Object.entries(t.env)) {
    if (isPlantKey(k, v) && typeof v === "number" && v >= 0 && !have.has(+k.slice(1))) {
      const id = NEW_PLANTS[v % 16], at = Math.floor(v / 16);
      if (id) t.items.push({ uid: +k.slice(1), id, x: +((at % 4096) * 0.025 - 50).toFixed(2), z: +((Math.floor(at / 4096) % 4096) * 0.025 - 50).toFixed(2), rot: 0 });
    }
    if (!/^p\d+$/.test(k) || typeof v !== "number" || !(v >= 0)) continue;
    let rest = Math.floor(v);
    const next = (size: number) => {
      const out = rest % size;
      rest = Math.floor(rest / size);
      return out;
    };
    const id = NEW_PIECES[next(8)], x = next(4096) * 0.025 - 50, z = next(4096) * 0.025 - 50, rot = (next(128) / 128) * Math.PI * 2;
    const tx = (next(32) - 16) * TILT_Q, tz = (next(32) - 16) * TILT_Q, sink = next(64) * 0.05, uid = +k.slice(1);
    let it = have.get(uid);
    if (!it) {
      if (!id) continue; // (a piece the older copy knows, and took out itself)
      t.items.push((it = { uid, id, x: +x.toFixed(2), z: +z.toFixed(2), rot: +rot.toFixed(3) }));
    } else if (it.tx !== undefined || it.tz !== undefined || it.sink !== undefined) continue;
    if (Math.abs(tx) > 0.01) it.tx = +tx.toFixed(4);
    if (Math.abs(tz) > 0.01) it.tz = +tz.toFixed(4);
    if (sink > 0.01) it.sink = +sink.toFixed(2);
  }
}

/** copy the stock an older copy would drop into the owned looks, and read it back from there */
function keepStock(s: GameState) {
  const owned = s.look.owned.filter((x) => !x.startsWith("have:"));
  for (const [id, n] of Object.entries(s.storage ?? {})) if (mirrored(id) && n > 0) owned.push(`have:${id}:${n}`);
  s.look.owned = owned;
}
function restoreStock(s: GameState) {
  for (const x of s.look.owned) {
    const [tag, id, n] = x.split(":");
    if (tag === "have" && STORABLE_IDS.has(id) && +n > 0) (s.storage ??= {})[id] = Math.min(9999, Math.round(+n));
  }
}

// MIGRATION (remove at version 4.0.0, see README: Temporary code to remove):
// the automatic scenery is gone. A tank saved while it was there goes bare, and the player gets matching stones, wood and
// plants in the storage, once (the mark in the owned looks says so).
const SCAPE_GIVEN = "scape:given";
/** true when this load gave the player that stock (main.ts says so once) */
export let gaveScenery = false;
function giveScenery(s: GameState) {
  gaveScenery = false;
  if (s.look.owned.includes(SCAPE_GIVEN)) return;
  s.tanks.forEach((t, i) => {
    if (t.look.scape === "open") return;
    const n = { tiny: 1, small: 2, medium: 3, large: 5 }[t.tank];
    const salt = waterKind(sgOf(t.env.salt ?? 0, t.env.evap ?? 0)) === "salt";
    // (the scenery picked slate or dragon stone by the tank's place in the list: the same stone is given)
    const r = rng(i * 7919 + 13);
    r();
    r();
    const rock = r() < 0.5 ? "slate" : "dragon";
    const kit: Record<string, number> = salt
      ? { liverock: n + 1, staghorn: n, mushroom: n, caulerpa: n * 2 }
      : { [rock]: n, [`${rock}small`]: n + 1, branch: Math.ceil(n / 2), fern: n, anubias: n + 1, moss: n + 1, ...(t.tank === "tiny" ? {} : { grass: n + 1, sword: n }) };
    for (const [id, k] of Object.entries(kit)) (s.storage ??= {})[id] = Math.min(9999, (s.storage[id] ?? 0) + k);
    gaveScenery = true;
  });
  for (const t of s.tanks) delete t.look.scape;
  // substrates were bought once to cover the floor; now they are bags: each one bought comes back as a bag
  for (const x of [...s.look.owned]) {
    const m = MATERIALS.find((id) => x === `sub:${id}`);
    if (m && m !== "sand") setStock(s, m, stockOf(s, m) + BAG_LITERS);
  }
  s.look.owned.push(SCAPE_GIVEN);
}

export function cleanFish(f: unknown): FishSave | null {
  if (!isObj(f) || typeof f.species !== "string" || !Object.prototype.hasOwnProperty.call(SPECIES, f.species)) return null;
  const species = f.species as SpeciesId;
  const out: FishSave = {
    id: int(f.id, 0),
    species,
    // a young guppy's look ("-y") is only ever built for its model, never a pet's own: an edited save gets the grown one
    variant: normalizeVariant(species, typeof f.variant === "string" ? f.variant.replace(/-y$|~tadpole$/, "") : undefined),
    name: str(f.name, "Fishy"),
    hunger: num(f.hunger, 60, 0, 100),
    happiness: num(f.happiness, 70, 0, 100),
    health: num(f.health, 100, 0, 100),
    x: num(f.x, 0, -50, 50),
    y: num(f.y, 1, -50, 50),
    z: num(f.z, 0, -50, 50),
  };
  if (typeof f.seed === "number" && Number.isFinite(f.seed)) out.seed = f.seed;
  if (typeof f.grow === "number" && Number.isFinite(f.grow)) out.grow = num(f.grow, 1, 0.2, 1);
  if (typeof f.rest === "number" && f.rest > 0) out.rest = num(f.rest, 0, 0, 600);
  if (isObj(f.brood) && typeof f.brood.sire === "string") out.brood = { t: num(f.brood.t, 0, 0, 1), sire: normalizeVariant(species, f.brood.sire) };
  if (f.bred === true) out.bred = true;
  if (typeof f.since === "number" && Number.isFinite(f.since) && f.since > 0) out.since = Math.min(f.since, Date.now());
  if (f.box === true) out.box = true;
  if (f.sick === true) out.sick = true;
  if (f.dead === true) out.dead = true;
  if (typeof f.torn === "number" && f.torn > 0) out.torn = num(f.torn, 0, 0, 1);
  if (typeof f.regrown === "number" && f.regrown > 0) out.regrown = num(f.regrown, 0, 0, 1);
  if (typeof f.critical === "number" && f.critical > 0 && out.health <= 0) out.critical = num(f.critical, 0, 0, 240);
  if (SPECIES[species].pearls) {
    const g = f.pearl;
    if (isObj(g) && isPearlColor(g.c) && isPearlShape(g.sh)) out.pearl = { t: num(g.t, 0, 0, 1 + PEARL_OVERGROW), q: num(g.q, 0.5, 0, 1), c: g.c, sh: g.sh };
    if (typeof f.pearlRest === "number" && f.pearlRest > 0) out.pearlRest = num(f.pearlRest, 0, 0, 3600);
  }
  return out;
}

/** a pearl in the collection, checked (null for one the game can't use) */
function cleanPearl(p: unknown): PearlSave | null {
  if (!isObj(p) || !isPearlColor(p.c) || !isPearlShape(p.sh) || typeof p.sp !== "string" || !Object.prototype.hasOwnProperty.call(SPECIES, p.sp)) return null;
  return { id: int(p.id, 0), sp: p.sp as SpeciesId, c: p.c, sh: p.sh, mm: +num(p.mm, 6, 1, 30).toFixed(1), q: num(p.q, 0.5, 0, 1), from: str(p.from, "a shellfish"), at: num(p.at, 0, 0, Date.now()) };
}

function cleanItem(it: unknown): ItemSave | null {
  if (!isObj(it) || typeof it.id !== "string" || !ITEM_IDS.has(it.id)) return null;
  const out: ItemSave = { uid: int(it.uid, 0), id: it.id, x: num(it.x, 0, -50, 50), z: num(it.z, 0, -50, 50), rot: num(it.rot, 0, -100, 100) };
  if (it.up === true) out.up = true;
  if (typeof it.tx === "number" && it.tx) out.tx = num(it.tx, 0, -0.8, 0.8);
  if (typeof it.tz === "number" && it.tz) out.tz = num(it.tz, 0, -0.8, 0.8);
  if (typeof it.sink === "number" && it.sink > 0) out.sink = num(it.sink, 0, 0, 1.2);
  if (it.lie === true) out.lie = true;
  const bend = nums(it.bend, 24);
  if (bend?.some((x) => x)) out.bend = bend.map((x) => num(x, 0, -0.8, 0.8));
  if (typeof it.size === "number") out.size = num(it.size, 1, 0.2, 1.6);
  if (typeof it.ill === "number" && it.ill > 0) out.ill = num(it.ill, 0, 0, 900);
  if (typeof it.chewed === "number" && it.chewed > 0) out.chewed = num(it.chewed, 0, 0, 1);
  if (it.dead === true) out.dead = true;
  return out;
}

const list = <T>(v: unknown, f: (x: unknown) => T | null, max: number): T[] => (Array.isArray(v) ? v.slice(0, max).map(f).filter((x): x is T => x !== null) : []);

/** numbers with a fixed range (salinity) */
const ENV_RANGES: Record<string, readonly [min: number, max: number]> = {
  salt: [0, SALT_MAX],
  evap: [0, EVAP_MAX],
  level: [0, 1],
  humidity: [0, 100],
  air: [0, 100],
  nutrients: [0, 100],
  balance: [0, 100],
};
/** settings that pick one of a few levels: whole numbers in range (the game looks some of them up by index, so 1.5
 *  or 7 from an edited save or a stranger's tank would crash it) */
export const ENV_STEPS: Record<string, readonly [min: number, max: number]> = {
  lightLevel: [0, 2],
  lightMoonLevel: [0, 2],
  feederAmount: [0, 10],
  feederHours: [1, 8],
};

function cleanEnv(e: unknown): GameState["env"] | undefined {
  if (!isObj(e)) return undefined;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(e)) {
    const v = e[k];
    if (typeof v === "number") {
      const r = Object.prototype.hasOwnProperty.call(ENV_STEPS, k) ? ENV_STEPS[k] : null;
      const f = Object.prototype.hasOwnProperty.call(ENV_RANGES, k) ? ENV_RANGES[k] : null;
      if (Number.isFinite(v)) out[k] = r ? Math.min(r[1], Math.max(r[0], Math.round(v))) : f ? Math.min(f[1], Math.max(f[0], v)) : v;
    } else if (typeof v === "boolean") out[k] = v;
    else if (k === "feederFood") out[k] = v === "pellet" ? "pellet" : "flake";
    else if (k === "lightSchedule") out[k] = v === "night" ? "night" : "day";
    else if (["waste", "wasteK", "algae", "food", "decay", "crew", "litter", "burrows"].includes(k)) {
      const a = nums(v, 2000);
      if (a) out[k] = a;
    } else if (k === "eggs") {
      out[k] = list(v, cleanEggs, 40);
    } else if (k === "shells") {
      out[k] = list(v, (x) => (isObj(x) && typeof x.s === "string" && Object.prototype.hasOwnProperty.call(SPECIES, x.s) ? { s: x.s as SpeciesId, v: normalizeVariant(x.s as SpeciesId, typeof x.v === "string" ? x.v : undefined), x: num(x.x, 0, -50, 50), z: num(x.z, 0, -50, 50), k: num(x.k, 1, 0.1, 5), r: num(x.r, 0, -100, 100) } : null), 100);
    }
  }
  return out as GameState["env"];
}

/** a saved clutch of eggs, checked (null for one the game can't use) */
function cleanEggs(x: unknown): EggSave | null {
  if (!isObj(x) || typeof x.s !== "string" || !Object.prototype.hasOwnProperty.call(SPECIES, x.s)) return null;
  const s = x.s as SpeciesId;
  if (!SPECIES[s].breeds?.eggs) return null;
  const look = (v: unknown) => normalizeVariant(s, typeof v === "string" ? v.replace(/-y$/, "") : undefined);
  const n0 = int(x.n0, 1);
  const out: EggSave = {
    s, m: look(x.m), d: look(x.d),
    x: num(x.x, 0, -50, 50), y: num(x.y, 1, -50, 50), z: num(x.z, 0, -50, 50),
    nx: num(x.nx, 0, -1, 1), ny: num(x.ny, 1, -1, 1), nz: num(x.nz, 0, -1, 1),
    t: num(x.t, 0, 0, 1), n0: Math.max(1, Math.min(60, n0)), n: Math.max(0, Math.min(60, int(x.n, 1))), k: int(x.k, 1),
  };
  if (typeof x.mi === "number") out.mi = int(x.mi, 0);
  if (typeof x.di === "number") out.di = int(x.di, 0);
  return out.n > 0 ? out : null;
}

function cleanTank(t: unknown, i: number): TankSave | null {
  if (!isObj(t)) return null;
  const gearPos: Record<string, GearSpot> = {};
  if (isObj(t.gearPos)) for (const k of Object.keys(t.gearPos)) if (GEAR_IDS.has(k) || k === "bubbler" || k === "filter" || k === "heater" || k === "chiller" || k === "feeder") {
    const g = t.gearPos[k];
    if (!isObj(g)) continue;
    gearPos[k] = { x: num(g.x, 0, -50, 50), z: num(g.z, 0, -50, 50) };
    if (typeof g.rot === "number") gearPos[k].rot = num(g.rot, 0, 0, Math.PI * 2);
  }
  return {
    name: str(t.name, `Habitat ${i + 1}`),
    tank: (SIZES.includes(t.tank as string) ? t.tank : "medium") as TankSize,
    fish: list(t.fish, cleanFish, 100),
    items: list(t.items, cleanItem, 200),
    gear: Array.isArray(t.gear) ? [...new Set(t.gear.filter((g): g is string => typeof g === "string" && GEAR_IDS.has(g)))] : [],
    gearPos,
    gearV: typeof t.gearV === "number" ? int(t.gearV, 2, 0, 10) : undefined,
    env: cleanEnv(t.env) as GameState["env"],
    escaped: Array.isArray(t.escaped) ? cleanEscaped(t.escaped) : undefined,
    look: { background: str(isObj(t.look) ? t.look.background : "", "classic", 32), substrate: str(isObj(t.look) ? t.look.substrate : "", "sand", 32), frame: isObj(t.look) && t.look.frame === "glass" ? "glass" : isObj(t.look) && t.look.frame === "framed" ? "framed" : undefined, scape: isObj(t.look) && t.look.scape === "open" ? "open" : undefined },
    savedAt: num(t.savedAt, Date.now(), 0, Date.now()),
    since: typeof t.since === "number" ? num(t.since, 0, 0, Date.now()) : undefined,
    hidden: t.hidden === true ? true : undefined,
  };
}

function cleanEscaped(a: unknown[]): GameState["escaped"] {
  const out: NonNullable<GameState["escaped"]> = [];
  for (const e of a.slice(0, 50)) {
    const f = isObj(e) ? cleanFish(e.s) : null;
    if (f && isObj(e)) out.push({ s: f, left: num(e.left, 60, 0, 1e5), x: num(e.x, 0, -50, 50), z: num(e.z, 0, -50, 50), face: num(e.face, 0, -100, 100) });
  }
  return out;
}

/** rebuild a parsed save (version 1 or 2) from known keys only. Returns null when it isn't a save at all. */
export function sanitizeSave(raw: unknown): any | null {
  if (!isObj(raw) || (raw.version !== 1 && raw.version !== 2)) return null;
  const out: Record<string, any> = {
    version: raw.version,
    active: int(raw.active, 0, 0, MAX_TANKS),
    cents: int(raw.cents, 500, 0, 1e9),
    medicine: int(raw.medicine, 1, 0, 9999),
    nextId: int(raw.nextId, 10, 0, 1e9),
    time: num(raw.time, 0, 0, 1e10),
    savedAt: num(raw.savedAt, Date.now(), 0, Date.now()),
    food: { flake: int(isObj(raw.food) ? raw.food.flake : 25, 25, 0, 9999), pellet: int(isObj(raw.food) ? raw.food.pellet : 3, 3, 0, 9999), brine: int(isObj(raw.food) ? raw.food.brine : 0, 0, 0, 9999) },
    stats: { earned: int(isObj(raw.stats) ? raw.stats.earned : 0, 0), fed: int(isObj(raw.stats) ? raw.stats.fed : 0, 0), scrubbed: int(isObj(raw.stats) ? raw.stats.scrubbed : 0, 0) },
    look: { background: str(isObj(raw.look) ? raw.look.background : "", "classic", 32), substrate: str(isObj(raw.look) ? raw.look.substrate : "", "sand", 32), frame: isObj(raw.look) && raw.look.frame === "glass" ? "glass" : undefined, owned: isObj(raw.look) && Array.isArray(raw.look.owned) ? raw.look.owned.filter((x): x is string => typeof x === "string" && x.length < 40).slice(0, 200) : [] },
  };
  if (raw.conditioner !== undefined) out.conditioner = int(raw.conditioner, 0, 0, 9999);
  if (raw.saltMix !== undefined) out.saltMix = int(raw.saltMix, 0, 0, 9999);
  if (raw.paused === true) out.paused = true;
  if (out.paused && typeof raw.pausedAt === "number") out.pausedAt = num(raw.pausedAt, Date.now(), 0, Date.now());
  if (isPhoto(raw.photo)) out.photo = raw.photo;
  if (Array.isArray(raw.tools)) out.tools = [...new Set(raw.tools.filter((x): x is string => typeof x === "string" && TOOL_IDS.has(x)))];
  if (isObj(raw.storage)) {
    const stored: Record<string, number> = {};
    for (const id of STORABLE_IDS) {
      const n = int(raw.storage[id], 0, 0, 9999);
      if (n) stored[id] = n;
    }
    out.storage = stored;
  }
  if (isObj(raw.storedSizes)) {
    const sizes: Record<string, number[]> = {};
    for (const id of STORABLE_IDS) {
      const n = nums(raw.storedSizes[id], 200);
      if (n?.length) sizes[id] = n.map((v) => Math.min(1.6, Math.max(0.2, v)));
    }
    out.storedSizes = sizes;
  }
  if (Array.isArray(raw.pearls)) out.pearls = list(raw.pearls, cleanPearl, PEARLS_MAX);
  if (Array.isArray(raw.mpDone)) out.mpDone = raw.mpDone.filter((x): x is string => typeof x === "string" && x.length < 80).slice(-MP_DONE_MAX);
  if (Array.isArray(raw.mpOut)) {
    out.mpOut = list(raw.mpOut, (o) => {
      const pet = isObj(o) && typeof o.id === "string" && o.id.length < 80 ? cleanFish(o.pet) : null;
      return pet && isObj(o) ? { id: o.id as string, pet, at: num(o.at, 0, 0, 1e14) } : null;
    }, 50);
  }
  if (Array.isArray(raw.journal)) {
    out.journal = [...new Set(raw.journal.filter((x): x is string => typeof x === "string" && x.length < 80 && journalEntry(x) !== null))].slice(0, JOURNAL_MAX);
  }
  for (const k of ["paidDay"]) if (typeof raw[k] === "number" && Number.isFinite(raw[k])) out[k] = raw[k];
  if (Array.isArray(raw.store)) {
    out.store = list(raw.store, (t) => (isObj(t) && typeof t.species === "string" && Object.prototype.hasOwnProperty.call(SPECIES, t.species) ? { species: t.species as SpeciesId, time: num(t.time, 0), at: num(t.at, 0, 0, 1e14), fish: list(t.fish, (f) => (isObj(f) ? { variant: normalizeVariant(t.species as SpeciesId, typeof f.variant === "string" ? f.variant : undefined), seed: num(f.seed, 0) } : null), 50) } : null), SPECIES_IDS.length);
  }
  if (raw.version === 2) {
    if (!Array.isArray(raw.tanks)) return null;
    out.tanks = raw.tanks.slice(0, MAX_TANKS).map(cleanTank).filter((t: TankSave | null): t is TankSave => t !== null);
    if (!out.tanks.length) return null;
  } else {
    // version 1: one tank, fields flat
    const t = cleanTank({ ...raw, name: "Habitat 1" }, 0);
    if (!t) return null;
    Object.assign(out, { fish: t.fish, items: t.items, gear: t.gear, gearPos: t.gearPos, gearV: t.gearV, env: t.env, escaped: t.escaped, tank: raw.tank === undefined ? undefined : t.tank });
  }
  return out;
}

/** another player's tank (from the multiplayer server), cleaned like a save and filled in for viewing; null if it isn't one */
export function visitTank(raw: unknown, i: number): TankSave | null {
  const t = cleanTank(raw, i);
  if (!t) return null;
  fixTank(t, newTank(""));
  t.escaped = [];
  return t;
}

export function loadState(): GameState {
  try {
    const raw = readStored();
    if (!raw) return defaultState();
    let s = sanitizeSave(JSON.parse(raw)) as GameState | null;
    if (!s) return defaultState();
    if (s.version === 1) s = fromV1(s);
    if (!Array.isArray(s.tanks) || !s.tanks.length) return defaultState();
    const d = defaultState();
    const dt = d.tanks[0];
    for (const t of s.tanks) fixTank(t, dt);
    for (const t of s.tanks) {
      restorePieces(t);
      if (t.since === undefined) {
        const dates = t.fish.flatMap((f) => f.since ?? []);
        t.since = dates.length ? Math.min(...dates) : 0;
      }
    }
    restoreStock(s);
    giveScenery(s);
    s.active = Math.min(Math.max(0, s.active | 0), s.tanks.length - 1);
    // a game saved while paused stays paused; the tanks on the shelf skip the paused time when it resumes
    // (saves from before pausedAt counted the pause from the last save)
    if (s.paused) s.pausedAt = s.pausedAt ?? s.savedAt;
    else delete s.pausedAt;
    const out: GameState = { ...d, ...s, food: { ...d.food, ...s.food }, stats: { ...d.stats, ...s.stats }, look: { ...d.look, owned: [...new Set([...d.look.owned, ...(s.look?.owned ?? [])])] } };
    unpackTank(out, out.active);
    return out;
  } catch {
    return defaultState();
  }
}

/** the soil or substrate the player owns that isn't in a tank, in liters. Kept as one of the owned looks, a list an
 *  older copy of the game keeps as it is (it drops fields it doesn't know) */
export const stockOf = (s: GameState, m: Material) => Math.max(0, Number(s.look.owned.find((x) => x.startsWith(`${m}:`))?.slice(m.length + 1)) || 0);
export function setStock(s: GameState, m: Material, liters: number) {
  const entry = `${m}:` + Math.min(9999, Math.max(0, liters)).toFixed(3), i = s.look.owned.findIndex((x) => x.startsWith(`${m}:`));
  if (i < 0) s.look.owned.push(entry);
  else s.look.owned[i] = entry;
}
/** most looks a journal keeps (far more than the game has, but bettas and guppies come in hundreds) */
const JOURNAL_MAX = 3000;
/** a journal key: "betta:red-halfmoon-solid" */
export const journalKey = (species: KindId, variant: string) => `${species}:${variant}`;
/** a journal key read back (null for one the game no longer knows) */
export function journalEntry(key: string): { species: KindId; variant: string } | null {
  const i = key.indexOf(":"), species = key.slice(0, i), variant = key.slice(i + 1);
  if (isColony(species)) return COLONIES[species].looks.some((l) => l.id === variant) ? { species, variant } : null;
  return i > 0 && Object.prototype.hasOwnProperty.call(SPECIES, species) ? { species: species as SpeciesId, variant } : null;
}

/**
 * Write every pet the player has now (in every tank, escaped from the tank, or waiting at the post office) into
 * the Collection, and the ants and cleanup crew of every tank. Returns the species seen for the first time, so the game can say so; a save from before the
 * journal is filled in without any (those pets aren't news).
 */
export function noteJournal(s: GameState): KindId[] {
  const quiet = !s.journal;
  const journal = (s.journal ??= []);
  const have = new Set(journal);
  const species = new Set(journal.map((k) => journalEntry(k)?.species));
  const fresh: KindId[] = [];
  const write = (id: KindId, look: string) => {
    const key = journalKey(id, look);
    if (have.has(key) || journal.length >= JOURNAL_MAX) return;
    have.add(key);
    journal.push(key);
    if (!species.has(id)) {
      species.add(id);
      if (!quiet) fresh.push(id);
    }
  };
  const note = (f: FishSave) => write(f.species, normalizeVariant(f.species, f.variant));
  const tanks = s.tanks.map((t, i) => (i === s.active ? { fish: s.fish, escaped: s.escaped, env: s.env } : t));
  for (const t of tanks) {
    t.fish.forEach(note);
    t.escaped?.forEach((e) => note(e.s));
    for (const c of coloniesIn(t.env)) write(c.id, c.look);
  }
  s.mpOut?.forEach((o) => note(o.pet));
  return fresh;
}

export function writeState(s: GameState) {
  s.savedAt = Date.now();
  persist(s);
}

/** The game resumed after a pause of `ms`: the tanks on the shelf skip it too, so it isn't counted as time away when
 *  you next switch to them (the running tank simply stood still). */
export function skipPausedTime(s: GameState, ms: number) {
  if (ms > 0) s.tanks.forEach((t, i) => i !== s.active && (t.savedAt += ms));
}

/** pack the running tank, make tank `i` the active one and save. main.ts's swapTank then rebuilds the scene for it. */
export function switchTank(s: GameState, i: number) {
  if (i === s.active || !s.tanks[i]) return;
  s.savedAt = Date.now();
  s.tanks[s.active] = packTank(s);
  unpackTank(s, i);
  s.paused = false;
  persist(s);
}

export function clearState() {
  localStorage.removeItem(SAVE_KEY);
  localStorage.removeItem(OLD_KEY);
}

/** the saved game as text, for saving to a file */
export function exportSave(): string {
  return readStored() ?? JSON.stringify(defaultState());
}

/** the saved game exactly as stored (null when there is none yet) */
export function storedSave(): string | null {
  try {
    return readStored();
  } catch {
    return null;
  }
}

/** store a saved game's text as it is (cloud sync: an already sanitized copy from another device) */
export function putSave(text: string): boolean {
  try {
    localStorage.setItem(SAVE_KEY, text);
    return true;
  } catch {
    return false;
  }
}

/** A short summary of a saved game, to tell two copies apart (cloud sync asks which one to keep). Null if it isn't one. */
export function saveSummary(raw: string): { cents: number; pets: number; tanks: number; savedAt: number } | null {
  let s: any;
  try {
    s = sanitizeSave(JSON.parse(raw));
  } catch {
    return null;
  }
  if (!s) return null;
  const tanks: TankSave[] = s.version === 2 ? s.tanks : [{ fish: s.fish } as TankSave];
  return { cents: s.cents, pets: tanks.reduce((n, t) => n + t.fish.filter((f) => !f.dead).length, 0), tanks: tanks.length, savedAt: s.savedAt };
}

/** check imported text is a saved game and store it; returns an error message, or null when it worked */
export function importSave(raw: string): string | null {
  let parsed: unknown;
  try {
    if (raw.length > 5_000_000) return "That file is too big to be saved game data.";
    parsed = JSON.parse(raw.trim());
  } catch {
    return "That file isn't saved game data.";
  }
  const s = sanitizeSave(parsed);
  if (!s) return "That file isn't saved game data.";
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    return "Couldn't store the data.";
  }
  return null;
}
