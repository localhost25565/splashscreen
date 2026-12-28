// Tank sizes and the water volume the whole simulation lives in.

export type TankSize = "tiny" | "small" | "medium" | "large";

/**
 * The four sizes, upgraded in order (Bowl → Small → Medium → Large). New games and every Extra Tank start as the Bowl.
 * The ids are what saves store: "tiny" is the Bowl (it was called the Tiny Tank before the sizes got real gallons).
 *
 * Sizes are real: one world unit is 10 cm (everything is built to the same scale), so for the tanks w × h × d is the
 * water in liters (the h runs from the floor of the tank to the water line). Each matches a common real tank:
 * - Bowl, 5 gal (19 L): a round fishbowl, a glass ball 35 cm across with its bottom flattened and its top cut open.
 *   w and d are its widest diameter; see `round` and bowlRadius()
 * - Small, 15 gal (57 L): the standard 24 × 12 × 12 in (61 × 30 × 30 cm)
 * - Medium, 40 gal (151 L): a 40 gal breeder, 36 × 18 × 16 in (91 × 46 × 41 cm)
 * - Large, 125 gal (471 L): a six-footer, 72 × 18 × 21 in (183 × 46 × 53 cm)
 */
export type TankSizeDef = {
  /** shown on its own ("Bowl", "Small Tank") */
  name: string;
  /** US gallons of water it holds */
  gallons: number;
  w: number;
  h: number;
  d: number;
  maxPets: number;
  maxItems: number;
  /** multiplies the healthy bioload (filter and plants) the tank supports */
  capacity: number;
  /**
   * A round fishbowl instead of a glass box: the glass is part of a ball of radius w / 2 whose middle is `cy` above the
   * floor of the tank. Its flat foot is at y = BOWL_FOOT and it is cut open at the rim (h + head).
   */
  round?: { cy: number };
};
export const TANK_SIZES: Record<TankSize, TankSizeDef> = {
  // a ball 35 cm across, its middle 12 cm up: the water from the foot to the line holds 19.9 L (5.25 gal)
  tiny: { name: "Bowl", gallons: 5, w: 3.5, h: 2.35, d: 3.5, maxPets: 5, maxItems: 3, capacity: 0.5, round: { cy: 1.2 } },
  small: { name: "Small Tank", gallons: 15, w: 6.1, h: 3.1, d: 3, maxPets: 15, maxItems: 8, capacity: 0.7 },
  medium: { name: "Medium Tank", gallons: 40, w: 9.1, h: 3.6, d: 4.6, maxPets: 30, maxItems: 16, capacity: 1 },
  large: { name: "Large Tank", gallons: 125, w: 18.3, h: 5.6, d: 4.6, maxPets: 50, maxItems: 28, capacity: 2.6 },
};
/** the tank size upgrades in Shop → Gear, and the size each one grows the tank to */
export const TANK_UPGRADES: Record<string, TankSize> = { tankS: "small", tankM: "medium", tankL: "large" };
/** "5 gal Bowl", "40 gal Medium Tank" */
export const tankLabel = (size: TankSize) => `${TANK_SIZES[size].gallons} gal ${TANK_SIZES[size].name}`;
/** "a 15 gal Small Tank or bigger" style wording for a size, as the smallest that will do */
export const tankOrBigger = (size: TankSize) => (size === "large" ? `a ${tankLabel(size)}` : `a ${tankLabel(size)} or bigger`);

/**
 * MIGRATION (remove after 2027-01-01, see README: Temporary code to remove):
 * Marks a save whose Tiny Tanks were already made Small Tanks, when the Tiny Tank became the Bowl (save.ts loadState).
 * It is kept in the save's list of owned looks rather than a field of its own: a copy of the game from before then,
 * still open on another device until it updates, keeps that list as it is when it saves (it would drop a field it
 * doesn't know), so the free upgrade can't run a second time and turn new Bowls into Small Tanks.
 */
export const TINY_GROWN = "tinyGrown";

/**
 * The size of the active tank in this device's save, read at load. Switching to another tank changes it in place
 * (setTankSize), as does upgrading to a bigger one.
 */
function savedTankSize(): TankSize {
  try {
    const raw = localStorage.getItem("vivaria.save.v1") ?? localStorage.getItem("fishtank.save.v1");
    if (!raw) return "tiny"; // a brand-new game starts with the Bowl
    const s = JSON.parse(raw);
    // version 2 keeps every tank in a list; version 1 had one tank with its size at the top
    const tk = s?.version === 2 ? s.tanks?.[Math.min(Math.max(0, s.active | 0), (s.tanks?.length ?? 1) - 1)] : s;
    const t = tk?.tank;
    // MIGRATION (remove after 2027-01-01, see README: Temporary code to remove):
    // a Tiny Tank saved before it became the Bowl is given the Small Tank on load (save.ts loadState: TINY_GROWN)
    const owned = s?.look?.owned;
    if (t === "tiny" && !(Array.isArray(owned) && owned.includes(TINY_GROWN))) return "small";
    return t === "tiny" || t === "small" || t === "large" ? t : "medium"; // older saves: the original (medium) tank
  } catch {
    return "tiny";
  }
}
let active: TankSize = savedTankSize();
/** the size of the active tank (a function: the bundler does not keep exported `let`s live) */
export const tankSize = () => active;
const ORDER: TankSize[] = ["tiny", "small", "medium", "large"];
/** steps from `a` up to `b` (negative when `a` is the bigger one): Bowl → Large is 3 */
export const tankSteps = (a: TankSize, b: TankSize) => ORDER.indexOf(b) - ORDER.indexOf(a);
/** `size` is `min` or bigger (Bowl < Small < Medium < Large) */
export const sizeAtLeast = (size: TankSize, min: TankSize) => tankSteps(min, size) >= 0;
/** the active tank is `min` or bigger */
export const tankAtLeast = (min: TankSize) => sizeAtLeast(active, min);
const SIZE = TANK_SIZES[active];

/** Inner water volume of the tank (world units). Centered on x/z, floor at y = 0. */
export const TANK = {
  w: SIZE.w,
  h: SIZE.h,
  d: SIZE.d,
  /** how high the water stands now, from 0 (dry) to h (full): set per tank by scene/water.ts */
  level: SIZE.h,
  head: 0.45, // air gap between the water line and the tank rim: room for the Tank Light and a lid
  sand: 0.35, // substrate height at the middle
  margin: 0.35, // how close fish may get to the glass
  /** a round fishbowl (see TankSizeDef.round): its glass is a ball of radius R centered cy up */
  round: !!SIZE.round,
  R: SIZE.w / 2,
  cy: SIZE.round?.cy ?? 0,
};
/** the inside of the bowl's flat glass foot (the box tanks' glass floor is at the same height) */
export const BOWL_FOOT = -0.15;

/** the bowl's inner radius at height y (round tanks only; at least 0.05, even past the rim or below the foot) */
export function bowlRadius(y: number) {
  const dy = y - TANK.cy;
  return Math.max(0.05, Math.sqrt(Math.max(0, TANK.R * TANK.R - dy * dy)));
}
/** the bowl's opening: its radius at the rim */
export const bowlRim = () => bowlRadius(TANK.h + TANK.head);

/**
 * Keep a point at height y inside the tank, at least `m` from the glass: inside the box, or inside the bowl's circle
 * at that height. Changes p.x and p.z in place.
 */
export function keepInTank<T extends { x: number; z: number }>(p: T, y: number, m: number): T {
  if (!TANK.round) {
    p.x = Math.min(TANK.w / 2 - m, Math.max(-TANK.w / 2 + m, p.x));
    p.z = Math.min(TANK.d / 2 - m, Math.max(-TANK.d / 2 + m, p.z));
    return p;
  }
  const r = Math.max(0.02, bowlRadius(y) - m), d = Math.hypot(p.x, p.z);
  if (d > r) {
    p.x *= r / d;
    p.z *= r / d;
  }
  return p;
}

/** how far (x, z) at height y is past the line `m` in from the glass (0 when it's further in), and which way is in */
export function pastGlass(x: number, y: number, z: number, m: number, out: { x: number; z: number }) {
  out.x = out.z = 0;
  if (!TANK.round) {
    const hw = TANK.w / 2 - m, hd = TANK.d / 2 - m;
    if (x > hw) out.x = -(x - hw);
    if (x < -hw) out.x = -hw - x;
    if (z > hd) out.z = -(z - hd);
    if (z < -hd) out.z = -hd - z;
    return out;
  }
  const r = bowlRadius(y) - m, d = Math.hypot(x, z);
  if (d > r && d > 1e-6) {
    out.x = (-x / d) * (d - r);
    out.z = (-z / d) * (d - r);
  }
  return out;
}

/** a random spot across the tank at height y, `m` from the glass (writes x and z) */
export function randomInTank<T extends { x: number; z: number }>(p: T, y: number, m: number): T {
  if (!TANK.round) {
    p.x = (Math.random() - 0.5) * Math.max(0, TANK.w - 2 * m);
    p.z = (Math.random() - 0.5) * Math.max(0, TANK.d - 2 * m);
    return p;
  }
  const r = Math.max(0, bowlRadius(y) - m) * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
  p.x = Math.sin(a) * r;
  p.z = Math.cos(a) * r;
  return p;
}

/**
 * Where the front (+1) or back (-1) glass is at (x, y): its z, `skin` in from the glass. A box's panes are flat; the
 * bowl's glass curves, so the z depends on where along and how high you are (x is first kept inside the glass).
 */
export function glassZ(side: 1 | -1, x: number, y: number, skin: number) {
  if (!TANK.round) return side * (TANK.d / 2 - skin);
  const r = bowlRadius(y) - skin;
  return side * Math.sqrt(Math.max(0, r * r - x * x));
}

/** the most pets the active tank holds: fish, shrimp and snails */
export const maxPets = () => TANK_SIZES[active].maxPets;
/** the most plants and decor the active tank holds (gear is separate) */
export const maxItems = () => TANK_SIZES[active].maxItems;

/**
 * Make another size the active tank. TANK is changed in place (code reads it live), and tankSize(), maxPets() and
 * maxItems() answer for the new size. Whatever was built from the old size (the stage, effects, pets) must be rebuilt after.
 */
export function setTankSize(size: TankSize) {
  const s = TANK_SIZES[size] ?? TANK_SIZES.medium;
  active = TANK_SIZES[size] ? size : "medium";
  TANK.w = s.w;
  TANK.h = s.h;
  TANK.d = s.d;
  TANK.level = s.h;
  TANK.round = !!s.round;
  TANK.R = s.w / 2;
  TANK.cy = s.round?.cy ?? 0;
}
