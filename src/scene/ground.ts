// The shape of the ground: how deep the soil and sand lie across the tank on screen. The player sculpts it with the
// Landscape tool; everything that rests on the ground asks floorHeight().
//
// It is a small grid of lifts over the plain bed (the gentle bumps a tank starts with), stretched over the tank's
// footprint, so it keeps its shape in a bigger tank.
//
// Over the starting bed (the tank's substrate, sand or gravel) lie up to three layers of soil, sand and gravel at each
// grid point, in the order they were put down. Digging takes the top layer first and then the starting bed.
//
// Saved in the tank's env as plain numbers: the lifts (g0, g1, …, six grid points each) and the layers (l0, l1, …, one
// grid point each). An older copy of the game drops save fields it doesn't know, but it keeps every number in env, and
// so do cloud saves and friends' visits.
import { Vector3 } from "three";
import { BOWL_FOOT, TANK, TANK_SIZES, type TankSize } from "#config";
import { CASE_BASE, paneThickness } from "./tankCase";

const NX = 33, NZ = 13, N = NX * NZ;
/** one saved step of lift */
const STEP = 0.03;
const PER = 6, CHUNKS = Math.ceil(N / PER);
/** the inside of the glass floor */
export const glassFloor = () => (TANK.round ? BOWL_FOOT : CASE_BASE + paneThickness());
/** the ground is dug down to the glass floor, leaving only a skin over it */
export const minGround = () => glassFloor() + 0.012;
/** ground this thin over the glass or thinner isn't drawn: the bottom glass shows (materials.ts: floorBare) */
export const BARE = 0.05;
/** how thinly sand that trickles into a gap covers the glass */
const TRICKLE = 0.075;
/** what is left this thin over the glass goes with the next touch of Dig */
const SKIN = 0.14;
/** ... or heaped higher than this: there is still water over it */
export const maxGround = () => TANK.h * 0.6;

/** what can be laid on the bed: soil and every substrate (scene/look.ts). Their place in this list is saved: only add to the end */
export const MATERIALS = ["soil", "sand", "gravel", "black", "white", "river", "neon", "volcanic", "blue", "aqua"] as const;
export type Material = (typeof MATERIALS)[number];
export type Liters = Record<Material, number>;
const noLiters = () => Object.fromEntries(MATERIALS.map((m) => [m, 0])) as Liters;
/** the material a tank's starting bed is made of (its substrate) */
export const bedMaterial = (substrate: string): Material => MATERIALS.find((m) => m === substrate) ?? "sand";

/** one layer at a grid point: its material (index into MATERIALS) and how thick it is */
interface Layer {
  m: number;
  t: number;
}
const MAX_LAYERS = 3;
/** one saved step of a layer's thickness (6 bits of them, under 4 bits saying which material) */
const LAYER_STEP = 0.06;
const LAYER_CHUNKS = N;

interface Bed {
  lift: Float32Array;
  layers: Layer[][];
}
const emptyBed = (): Bed => ({ lift: new Float32Array(N), layers: Array.from({ length: N }, () => []) });

/** the ground of the tank on screen */
let bed = emptyBed();
let shaped = false;
/** the grid points a touch of the Landscape tool moved, where the ground may now be too steep to stay (see slide()) */
const loose = new Uint8Array(N);

type Env = object;

/** the plain bed a tank starts with: gentle bumps, a little higher at the back */
function baseHeight(x: number, z: number, d = TANK.d) {
  return TANK.sand + 0.12 * Math.sin(x * 0.9 + 1.3) * Math.cos(z * 0.8) + (-z / d) * 0.18;
}
/** the lift at grid point `i` of a tank of this size that leaves its bottom glass bare */
function bareLift(size: TankSize, i: number) {
  const s = TANK_SIZES[size], glass = s.round ? BOWL_FOOT : CASE_BASE + paneThickness(s.w);
  return glass + 0.012 - baseHeight(((i % NX) / (NX - 1) - 0.5) * s.w, (Math.floor(i / NX) / (NZ - 1) - 0.5) * s.d, s.d);
}

const at = (i: number, k: number) => bed.lift[Math.min(NZ - 1, Math.max(0, k)) * NX + Math.min(NX - 1, Math.max(0, i))];
/** a smooth curve through four points in a row, between the middle two */
const curve = (a: number, b: number, c: number, d: number, t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/**
 * Where the bottom glass is covered though nothing was laid right there: what lies close by trickles in. The glass shows
 * only where at least two cells of the grid side by side are bare. Smaller gaps, and dips of the curve between two heaps,
 * would otherwise be small black holes in the sand. For each grid point: 0 where the glass
 * shows, 1 where the ground covers it, and the point whose layers lie on it (itself, or the highest beside it).
 */
const cover = { stale: true, of: 0, on: new Uint8Array(N), from: new Uint16Array(N), stacks: [] as Layer[][] };
function covered() {
  if (!cover.stale && cover.of === TANK.w) return cover;
  const { on, from } = cover, over = new Float32Array(N), bare = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    over[i] = baseHeight(((i % NX) / (NX - 1) - 0.5) * TANK.w, (Math.floor(i / NX) / (NZ - 1) - 0.5) * TANK.d) + bed.lift[i] - glassFloor();
    bare[i] = over[i] < BARE ? 1 : 0;
    from[i] = i;
  }
  on.fill(1);
  /** the cell right of and in front of point (i, k) is bare all over */
  const open = (i: number, k: number) => i >= 0 && k >= 0 && i < NX - 1 && k < NZ - 1 && [0, 1, NX, NX + 1].every((d) => bare[k * NX + i + d]);
  for (let k = 0; k < NZ - 1; k++)
    for (let i = 0; i < NX - 1; i++)
      if (open(i, k) && (open(i - 1, k) || open(i + 1, k) || open(i, k - 1) || open(i, k + 1))) for (const d of [0, 1, NX, NX + 1]) on[k * NX + i + d] = 0;
  for (let n = 0; n < N; n++) {
    if (!bare[n] || !on[n]) continue;
    const i = n % NX, k = Math.floor(n / NX);
    for (let b = Math.max(0, k - 1); b <= Math.min(NZ - 1, k + 1); b++)
      for (let a = Math.max(0, i - 1); a <= Math.min(NX - 1, i + 1); a++) if (over[b * NX + a] > over[from[n]]) from[n] = b * NX + a;
  }
  cover.stacks = Array.from(from, (f, n) => {
    const own = seen(bed.layers[n]);
    if (f === n) return own;
    // (what trickled in is of the layer it came from)
    const top = seen(bed.layers[f]).at(-1);
    return top ? seen([...own, { m: top.m, t: TRICKLE }]) : own;
  });
  cover.stale = false;
  cover.of = TANK.w;
  return cover;
}
/** the layers as they are seen: a film too thin to be saved counts as part of the layer next to it, not as a patch of its own */
function seen(l: readonly Layer[]): Layer[] {
  const out: Layer[] = [];
  let film = 0;
  for (const { m, t } of l) {
    const top = out[out.length - 1];
    if (top && (top.m === m || t < LAYER_STEP / 2)) top.t += t;
    else if (!top && t < LAYER_STEP / 2 && l.length > 1) film += t;
    else out.push({ m, t: t + film }), (film = 0);
  }
  return out.length ? out : copyLayers(l.slice(-1));
}
/** the material on top of grid point `n`, or -1 for the starting bed */
const topOf = (n: number) => covered().stacks[n].at(-1)?.m ?? -1;

/** the height of the ground at (x, z) */
export function floorHeight(x: number, z: number) {
  const base = baseHeight(x, z);
  if (!shaped) return base;
  const u = Math.min(1, Math.max(0, x / TANK.w + 0.5)) * (NX - 1), v = Math.min(1, Math.max(0, z / TANK.d + 0.5)) * (NZ - 1);
  const i = Math.min(NX - 2, Math.floor(u)), k = Math.min(NZ - 2, Math.floor(v)), t = u - i, s = v - k;
  const row = (j: number) => curve(at(i - 1, j), at(i, j), at(i + 1, j), at(i + 2, j), t);
  const { on } = covered(), n = k * NX + i, low = minGround();
  const least = low + (glassFloor() + TRICKLE - low) * ((on[n] * (1 - t) + on[n + 1] * t) * (1 - s) + (on[n + NX] * (1 - t) + on[n + NX + 1] * t) * s);
  return Math.min(maxGround(), Math.max(least, base + curve(row(k - 1), row(k), row(k + 1), row(k + 2), s)));
}

/** the way straight up out of the ground at (x, z), for what lies on it */
export function floorSlope(x: number, z: number, out: Vector3) {
  const e = 0.05;
  return out.set(floorHeight(x - e, z) - floorHeight(x + e, z), 2 * e, floorHeight(x, z - e) - floorHeight(x, z + e)).normalize();
}

/** read a tank's saved ground */
function read(env: Env) {
  const e = env as Record<string, unknown>, out = emptyBed();
  let any = false;
  for (let c = 0; c < CHUNKS; c++) {
    let n = e[`g${c}`];
    if (typeof n !== "number" || !(n >= 2 ** 28 && n < 2 ** (8 * PER))) continue; // (a smaller one is a plant an older save kept here: save.ts)
    n = Math.floor(n);
    for (let j = 0, rest = n as number; j < PER && c * PER + j < N; j++, rest = Math.floor(rest / 256)) out.lift[c * PER + j] = ((rest % 256) - 128) * STEP;
    any = true;
  }
  for (let c = 0; c < LAYER_CHUNKS; c++) {
    const n = e[`l${c}`];
    if (typeof n !== "number" || !(n >= 0 && n < 2 ** (10 * MAX_LAYERS))) continue;
    let rest = Math.floor(n);
    for (let j = 0; j < MAX_LAYERS; j++, rest = Math.floor(rest / 1024)) {
      const b = rest % 1024, m = (b >> 6) - 1;
      if (m >= 0 && m < MATERIALS.length && b & 63) out.layers[c].push({ m, t: (b & 63) * LAYER_STEP });
    }
    any = true;
  }
  return { bed: out, any };
}

function write(env: Env, from: Bed) {
  const e = env as Record<string, unknown>;
  for (let c = 0; c < CHUNKS; c++) {
    let n = 0, flat = true;
    for (let j = PER - 1; j >= 0; j--) {
      const i = c * PER + j;
      const b = i < N ? Math.min(255, Math.max(0, Math.round(from.lift[i] / STEP) + 128)) : 128;
      if (b !== 128) flat = false;
      n = n * 256 + b;
    }
    if (flat) delete e[`g${c}`];
    else e[`g${c}`] = n;
  }
  for (let c = 0; c < LAYER_CHUNKS; c++) {
    let n = 0;
    for (let j = MAX_LAYERS - 1; j >= 0; j--) {
      const l = from.layers[c][j];
      const t = l ? Math.min(63, Math.round(l.t / LAYER_STEP)) : 0;
      n = n * 1024 + (t ? (l!.m + 1) * 64 + t : 0);
    }
    if (n) e[`l${c}`] = n;
    else delete e[`l${c}`];
  }
}

/** shape the ground as the tank on screen was left */
export function loadGround(env: Env) {
  const r = read(env);
  bed = r.bed;
  shaped = r.any;
  loose.fill(0);
  cover.stale = true;
  if (shaped) levelRim(); // (older saves kept spikes there)
}

/** the bowl's grid points past the edge of its bed, each with the points on the bed round it and how much each counts */
let rim: { of: string; points: { i: number; near: [number, number][] }[] } = { of: "", points: [] };
function rimPoints() {
  const of = [TANK.w, TANK.d, TANK.cy].join();
  if (rim.of === of) return rim.points;
  const R = bedRadius(TANK.w, TANK.cy), inside: [number, number, number][] = [], points: typeof rim.points = [];
  const spots = Array.from({ length: N }, (_, i) => [i, ((i % NX) / (NX - 1) - 0.5) * TANK.w, (Math.floor(i / NX) / (NZ - 1) - 0.5) * TANK.d] as [number, number, number]);
  for (const s of spots) if (Math.hypot(s[1], s[2]) <= R) inside.push(s);
  for (const [i, x, z] of spots) {
    const r = Math.hypot(x, z);
    if (r <= R) continue;
    // (straight in from it, at the edge of the bed: what lies round there)
    const ex = (x / r) * R, ez = (z / r) * R;
    const near = inside.map(([j, a, b]): [number, number] => [j, 1 / (0.01 + (a - ex) ** 2 + (b - ez) ** 2) ** 2]).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const all = near.reduce((s, [, w]) => s + w, 0);
    points.push({ i, near: near.map(([j, w]) => [j, w / all]) });
  }
  rim = { of, points };
  return points;
}
/**
 * The bowl's grid reaches past the edge of its bed, where ground isn't counted and can't slide. There it goes on level
 * from the bed beside it, so heaped ground meets the widening glass smoothly instead of standing up in spikes.
 */
function levelRim() {
  if (!TANK.round) return;
  for (const { i, near } of rimPoints()) {
    bed.lift[i] = near.reduce((s, [j, w]) => s + bed.lift[j] * w, 0);
    bed.layers[i] = copyLayers(bed.layers[near[0][0]]);
    loose[i] = 0;
  }
}

export const saveGround = (env: Env) => write(env, bed);

/** the ground of the tank on screen as it is now, to compare with later (game/layout.ts) */
export type GroundCopy = Bed;
const copyLayers = (l: Layer[]) => l.map((x) => ({ ...x }));
export const copyGround = (): GroundCopy => ({ lift: bed.lift.slice(), layers: bed.layers.map(copyLayers) });

/** the grid points a change touched, as they were before it and after */
interface Spot {
  lift: number;
  layers: Layer[];
}
export type GroundChange = { i: number; from: Spot; to: Spot }[];
/** what changed in the ground since `was` */
export function groundSince(was: GroundCopy): GroundChange {
  const out: GroundChange = [];
  for (let i = 0; i < N; i++) {
    const a = was.layers[i], b = bed.layers[i];
    if (was.lift[i] === bed.lift[i] && a.length === b.length && a.every((l, k) => l.m === b[k].m && l.t === b[k].t)) continue;
    out.push({ i, from: { lift: was.lift[i], layers: copyLayers(a) }, to: { lift: bed.lift[i], layers: copyLayers(b) } });
  }
  return out;
}
/** put the ground back as it was before a change, or as it was after it */
export function applyGround(change: GroundChange, which: "from" | "to") {
  loose.fill(0);
  for (const c of change) {
    bed.lift[c.i] = c[which].lift;
    bed.layers[c.i] = copyLayers(c[which].layers);
  }
  shaped = cover.stale = true;
}

const layered = (l: Layer[]) => l.reduce((s, x) => s + x.t, 0);

/** put `d` more of material `m` on top of a point's layers (`base`: the starting bed's material) */
function lay(l: Layer[], m: number, d: number, base: number) {
  const top = l[l.length - 1];
  if (top?.m === m) top.t += d;
  else if (l.length || m !== base) l.push({ m, t: d }); // (more of the starting bed's own, straight on it: only the lift grows)
  if (l.length > MAX_LAYERS) {
    // no room for another: the two lowest become one, of the thicker's material
    const [a, b] = l.splice(0, 2);
    l.unshift({ m: a.t > b.t ? a.m : b.m, t: a.t + b.t });
  }
}

/** take `d` off the top of a point's layers; what is left over comes out of the starting bed */
function take(l: Layer[], d: number) {
  while (d > 0 && l.length) {
    const top = l[l.length - 1], cut = Math.min(top.t, d);
    top.t -= cut;
    d -= cut;
    if (top.t < 1e-4) l.pop();
  }
}

/** the corners of the grid cell round (x, z) and how much each counts there */
function corners(x: number, z: number) {
  const u = Math.min(1, Math.max(0, x / TANK.w + 0.5)) * (NX - 1), v = Math.min(1, Math.max(0, z / TANK.d + 0.5)) * (NZ - 1);
  const i = Math.min(NX - 2, Math.floor(u)), k = Math.min(NZ - 2, Math.floor(v)), tx = u - i, tz = v - k, n = k * NX + i;
  return [[n, (1 - tx) * (1 - tz)], [n + 1, tx * (1 - tz)], [n + NX, (1 - tx) * tz], [n + NX + 1, tx * tz]] as const;
}

/** what shows on top of the ground at (x, z): a material, or -1 for the starting bed, with its share there */
export function groundTop(x: number, z: number): [number, number][] {
  if (!shaped) return [[-1, 1]];
  return corners(x, z).map(([n, w]) => [topOf(n), w]);
}

/** the name of what lies on top at (x, z); `base`: the starting bed's */
export function surfaceMaterial(x: number, z: number, base: Material): Material {
  const [m] = groundTop(x, z).reduce((a, b) => (b[1] > a[1] ? b : a));
  return m < 0 ? base : MATERIALS[m];
}

/** a grid point's layers from the bottom up, each with a name of its own: its material, and + KINDS where more of the same
 *  lies higher up (white on soil on white is two whites, and the soil stays between them) */
const KINDS = MATERIALS.length;
const named = (n: number) => covered().stacks[n].map(({ m, t }, i, all) => ({ id: m + KINDS * Math.min(1, all.slice(i + 1).filter((o) => o.m === m).length), t }));

/** one order that the layers of all these points lie in: what is new goes in under the layer that lies on it at its own point */
function merged(points: number[][]) {
  const order: number[] = [];
  for (const ids of points)
    for (let j = ids.length - 1; j >= 0; j--) {
      if (order.includes(ids[j])) continue;
      const above = j + 1 < ids.length ? order.indexOf(ids[j + 1]) : order.length;
      order.splice(above, 0, ids[j]);
    }
  return order;
}
/**
 * The order the layers lie in at (x, z), from the bottom up (names: see `named`). It is the same all over a grid cell, and each
 * corner's layers keep their own order in it: otherwise what lies buried at one corner came out on top beside it, as a dark
 * wedge in the glass with a straight cut where the order changed.
 */
export function layerOrder(x: number, z: number) {
  if (!shaped) return [];
  const round = corners(x, z).filter(([, w]) => w > 1e-6).map(([n, w]) => ({ w, ids: named(n).map((l) => l.id) }));
  const order = merged(round.map((c) => c.ids)), near = round.reduce((a, b) => (b.w > a.w ? b : a)).ids;
  // (two corners can lie the other way round from each other: then the nearest one is right)
  return near.every((id, j) => !j || order.indexOf(id) > order.indexOf(near[j - 1])) ? order : merged([near, ...round.map((c) => c.ids)]);
}

/**
 * The layers under (x, z), as the glass shows them, stacked in `order`: `out[i]` = [material (-1: the starting bed),
 * height of its top], from the bottom up: the starting bed, then each in `order` (flat where there is none of it).
 */
export function strata(x: number, z: number, order: readonly number[], out: [number, number][]) {
  const thick = new Map<number, number>();
  if (shaped) for (const [n, w] of corners(x, z)) for (const l of named(n)) thick.set(l.id, (thick.get(l.id) ?? 0) + l.t * w);
  let y = floorHeight(x, z);
  for (const id of order) y -= thick.get(id) ?? 0;
  out.length = 0;
  out.push([-1, y]);
  for (const id of order) out.push([id % KINDS, (y += thick.get(id) ?? 0)]);
  return out;
}

/** how far out the bowl's bed is counted: to its glass at the height of the plain bed */
const bedRadius = (w: number, cy: number) => Math.sqrt(Math.max(0, (w / 2) ** 2 - (TANK.sand - cy) ** 2));

/** how much floor each grid point stands for, in square units (1 unit = 10 cm, so lift × this is liters) */
function areas(size: TankSize) {
  const s = TANK_SIZES[size], out = new Float32Array(N);
  const cell = (s.w / (NX - 1)) * (s.d / (NZ - 1));
  const R = s.round ? bedRadius(s.w, s.round.cy) : 0;
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const x = (i / (NX - 1) - 0.5) * s.w, z = (k / (NZ - 1) - 0.5) * s.d;
      if (s.round && Math.hypot(x, z) > R) continue;
      out[k * NX + i] = cell * (i === 0 || i === NX - 1 ? 0.5 : 1) * (k === 0 || k === NZ - 1 ? 0.5 : 1);
    }
  return out;
}

/** liters of each material in a bed, beyond its plain starting bed (`base`: what that is made of) */
function content(b: Bed, w: Float32Array, base: Material) {
  const out = noLiters();
  for (let i = 0; i < N; i++) {
    for (const l of b.layers[i]) out[MATERIALS[l.m]] += l.t * w[i];
    out[base] += (b.lift[i] - layered(b.layers[i])) * w[i];
  }
  return out;
}

/** liters of each material a tank holds beyond its plain bed (negative: that much has been dug out) */
export const bedExtra = (env: Env, size: TankSize, base: Material) => content(read(env).bed, areas(size), base);

/** a tank that starts with nothing in it: no bed, down to the bottom glass */
export function bareGround(env: Env, size: TankSize) {
  const b = emptyBed();
  for (let i = 0; i < N; i++) b.lift[i] = Math.floor(bareLift(size, i) / STEP) * STEP; // (rounded down, so no sliver is left)
  write(env, b);
}

/** the tank grew: the same soil, sand and gravel, spread over the bigger floor. Where the starting bed was dug right out, or never
 *  laid, none comes back */
export function regrowGround(env: Env, from: TankSize, to: TankSize) {
  const { bed: b, any } = read(env);
  if (!any) return;
  const k = (TANK_SIZES[from].w * TANK_SIZES[from].d) / (TANK_SIZES[to].w * TANK_SIZES[to].d);
  b.lift.forEach((h, i) => {
    const over = layered(b.layers[i]), bare = h - over < bareLift(from, i) + STEP;
    b.lift[i] = bare ? Math.floor(bareLift(to, i) / STEP) * STEP + over * k : h * k;
  });
  for (const l of b.layers) for (const x of l) x.t *= k;
  write(env, b);
}

export type SculptMode = "raise" | "dig" | "smooth";

/**
 * One touch of the Landscape tool on the tank on screen: a round brush of radius `r` at (x, z), moving the ground at its
 * middle by about `amount`. Raising lays `material` and takes no more than `spare` liters of it. Digging takes the top
 * layer first. Smoothing levels the ground without using or freeing any. Returns the liters of each material added to the
 * bed (negative: dug out), or null when there was nothing to move (bare glass under Dig, level ground under Smooth).
 */
export function sculpt(x: number, z: number, r: number, mode: SculptMode, amount: number, material: Material, spare: number, size: TankSize, base: Material): Liters | null {
  const w = areas(size), lift = bed.lift;
  const hit: { i: number; d: number; f: number; lo: number; hi: number }[] = [];
  let sum = 0, weight = 0;
  // (never less than a grid cell or so, or the brush would fall between the points of a wide tank)
  r = Math.max(r, TANK.w / (NX - 1), TANK.d / (NZ - 1));
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const px = (i / (NX - 1) - 0.5) * TANK.w, pz = (k / (NZ - 1) - 0.5) * TANK.d;
      const q = ((px - x) ** 2 + (pz - z) ** 2) / (r * r);
      if (q >= 1) continue;
      const n = k * NX + i, f = (1 - q) ** 2, under = baseHeight(px, pz);
      if (!w[n]) continue; // (past the bowl's bed: levelRim())
      let d = mode === "raise" ? amount * f : mode === "dig" ? -amount * f : ((at(i - 1, k) + at(i + 1, k) + at(i, k - 1) + at(i, k + 1)) / 4 - lift[n]) * Math.min(1, amount * 8) * f;
      const lo = Math.min(0, minGround() - under), hi = Math.max(0, maxGround() - under);
      // (digging clears a thin leftover right out, so no slivers stay on the bottom glass)
      if (mode === "dig" && lift[n] + d < lo + SKIN) d = lo - lift[n];
      hit.push({ i: n, d, f, lo, hi });
      sum += d * w[n];
      weight += f * w[n];
    }
  if (mode === "smooth" && weight > 0) for (const h of hit) h.d -= (sum / weight) * h.f;
  const moved = (h: (typeof hit)[number]) => Math.min(h.hi, Math.max(h.lo, lift[h.i] + h.d)) - lift[h.i];
  const total = hit.reduce((s, h) => s + moved(h) * w[h.i], 0);
  const scale = mode === "raise" && total > spare ? Math.max(0, spare) / total : 1;
  const before = content(bed, w, base), m = MATERIALS.indexOf(material), b = MATERIALS.indexOf(base);
  let any = false;
  for (const h of hit) {
    const d = moved(h) * scale;
    if (Math.abs(d) < 5e-4) continue;
    any = true;
    const l = bed.layers[h.i];
    lift[h.i] += d;
    loose[h.i] = 1;
    if (d < 0) take(l, -d);
    else lay(l, mode === "raise" ? m : (l[l.length - 1]?.m ?? b), d, b);
    shaped = true;
  }
  if (!any) return null;
  cover.stale = true;
  levelRim();
  if (mode === "smooth") return noLiters();
  const after = content(bed, w, base);
  return Object.fromEntries(MATERIALS.map((x) => [x, after[x] - before[x]])) as Liters;
}

// ---- too steep a slope slides
/** how steep each material can lie under water before it slides (rise over run): sand about 33 degrees, gravel 38, soil 42 */
const HOLDS: Record<Material, number> = { soil: 0.9, gravel: 0.78, river: 0.78, neon: 0.78, volcanic: 0.84, sand: 0.65, black: 0.65, white: 0.63, blue: 0.7, aqua: 0.7 };
/** ground this little too high lies still */
const REST = 0.012;
/** the most rounds it takes to come to rest */
const MOST_ROUNDS = 1500;
const WAYS = [[1, 0], [0, 1], [1, 1], [1, -1]] as const;

/** where ground slid: about where and how much */
export interface Slid {
  /** the liters of each material this changed (only when many layers melt into one: else all 0) */
  added: Liters;
  /** where most of it moved */
  x: number;
  z: number;
  /** the most any point sank or rose */
  moved: number;
}

/**
 * Let the ground slide where the Landscape tool has just left it too steep: `rounds` small steps of it, or until it lies
 * still. Only what was touched starts to slide, and what that drags along; the rest of the player's layout stays as it is.
 * What slides is what lies on top, and none is made or lost. `props(x, z)`: how high a stone or wood stands there
 * (-Infinity: none), which holds back the ground behind it. Null once nothing slides.
 */
export function slide(rounds: number, size: TankSize, base: Material, props: (x: number, z: number) => number): Slid | null {
  if (!loose.includes(1)) return null;
  const w = areas(size), { lift, layers } = bed, dx = TANK.w / (NX - 1), dz = TANK.d / (NZ - 1), b = MATERIALS.indexOf(base);
  const px = (i: number) => ((i % NX) / (NX - 1) - 0.5) * TANK.w, pz = (i: number) => (Math.floor(i / NX) / (NZ - 1) - 0.5) * TANK.d;
  const under = Float32Array.from(lift, (_, i) => baseHeight(px(i), pz(i))), was = lift.slice(), before = content(bed, w, base);
  /** how high something stands between two neighbours, once for each pair */
  const between = new Map<number, number>();
  const stop = (i: number, j: number) => {
    const key = Math.min(i, j) * N + Math.max(i, j);
    let y = between.get(key);
    if (y === undefined) {
      y = -Infinity;
      for (const t of [0.2, 0.5, 0.8]) y = Math.max(y, props(px(i) + (px(j) - px(i)) * t, pz(i) + (pz(j) - pz(i)) * t));
      between.set(key, y);
    }
    return y;
  };
  const flow: { from: number; to: number; much: number }[] = [], out = new Float32Array(N);
  let still = false;
  for (let round = 0; round < rounds && !still; round++) {
    flow.length = 0;
    out.fill(0);
    for (let k = 0; k < NZ; k++)
      for (let i = 0; i < NX; i++)
        for (const [di, dk] of WAYS) {
          const i2 = i + di, k2 = k + dk;
          if (i2 >= NX || k2 < 0 || k2 >= NZ) continue;
          const p = k * NX + i, q = k2 * NX + i2;
          if (!w[p] || !w[q] || !(loose[p] || loose[q])) continue;
          const hp = under[p] + lift[p], hq = under[q] + lift[q], from = hp > hq ? p : q, to = hp > hq ? q : p, high = Math.max(hp, hq), low = Math.min(hp, hq);
          const top = layers[from][layers[from].length - 1]?.m ?? b;
          let over = high - low - HOLDS[MATERIALS[top]] * Math.hypot(di * dx, dk * dz);
          if (over < REST) continue;
          // (a stone between them holds back all that isn't heaped above it)
          over = Math.min(over, high - stop(from, to));
          if (over < REST) continue;
          const much = over * 0.12 * Math.min(w[from], w[to]);
          flow.push({ from, to, much });
          out[from] += much;
        }
    still = !flow.length;
    // (every flow is worked out before any ground moves, so the order of the points doesn't matter to the shape)
    for (const { from, to, much } of flow) {
      let left = Math.min(much, (much / out[from]) * Math.max(0, under[from] + lift[from] - minGround()) * w[from]);
      loose[from] = loose[to] = 1;
      while (left > 1e-7) {
        const top = layers[from][layers[from].length - 1], v = top ? Math.min(left, top.t * w[from]) : left;
        if (v <= 1e-7 && top) {
          layers[from].pop();
          continue;
        }
        const m = top?.m ?? b;
        lift[from] -= v / w[from];
        if (top) take(layers[from], v / w[from]);
        lift[to] += v / w[to];
        lay(layers[to], m, v / w[to], b);
        left -= v;
      }
    }
  }
  if (still) loose.fill(0);
  cover.stale = true;
  levelRim();
  let moved = 0, at = 0;
  for (let i = 0; i < N; i++) if (Math.abs(lift[i] - was[i]) > moved) (moved = Math.abs(lift[i] - was[i])), (at = i);
  if (!moved) return null;
  const after = content(bed, w, base);
  return { added: Object.fromEntries(MATERIALS.map((m) => [m, after[m] - before[m]])) as Liters, x: px(at), z: pz(at), moved };
}
/** let it slide until it lies still */
export const slideAll = (size: TankSize, base: Material, props: (x: number, z: number) => number) => slide(MOST_ROUNDS, size, base, props);
