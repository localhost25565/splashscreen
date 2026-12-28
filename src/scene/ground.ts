// The shape of the ground: how deep the soil and sand lie across the tank on screen. The player sculpts it with the
// Landscape tool; everything that rests on the ground asks floorHeight().
//
// It is a small grid of lifts over the plain bed (the gentle bumps a tank starts with), stretched over the tank's
// footprint, so it keeps its shape in a bigger tank.
//
// Saved in the tank's env as plain numbers (g0, g1, …, six grid points each). An older copy of the game drops save
// fields it doesn't know, but it keeps every number in env, and so do cloud saves and friends' visits.
import { Vector3 } from "three";
import { TANK, TANK_SIZES, type TankSize } from "#config";

const NX = 33, NZ = 13, N = NX * NZ;
/** one saved step of lift */
const STEP = 0.03;
const PER = 6, CHUNKS = Math.ceil(N / PER);
/** the ground is never dug closer to the glass floor than this */
export const MIN_GROUND = 0.04;
/** ... or heaped higher than this: there is still water over it */
export const maxGround = () => TANK.h * 0.6;

/** the lifts of the tank on screen */
const lift = new Float32Array(N);
let shaped = false;

type Env = object;

/** the plain bed a tank starts with: gentle bumps, a little higher at the back */
function baseHeight(x: number, z: number) {
  return TANK.sand + 0.12 * Math.sin(x * 0.9 + 1.3) * Math.cos(z * 0.8) + (-z / TANK.d) * 0.18;
}

const at = (i: number, k: number) => lift[Math.min(NZ - 1, Math.max(0, k)) * NX + Math.min(NX - 1, Math.max(0, i))];
/** a smooth curve through four points in a row, between the middle two */
const curve = (a: number, b: number, c: number, d: number, t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/** the height of the ground at (x, z) */
export function floorHeight(x: number, z: number) {
  const base = baseHeight(x, z);
  if (!shaped) return base;
  const u = Math.min(1, Math.max(0, x / TANK.w + 0.5)) * (NX - 1), v = Math.min(1, Math.max(0, z / TANK.d + 0.5)) * (NZ - 1);
  const i = Math.min(NX - 2, Math.floor(u)), k = Math.min(NZ - 2, Math.floor(v)), t = u - i, s = v - k;
  const row = (j: number) => curve(at(i - 1, j), at(i, j), at(i + 1, j), at(i + 2, j), t);
  return Math.min(maxGround(), Math.max(MIN_GROUND, base + curve(row(k - 1), row(k), row(k + 1), row(k + 2), s)));
}

/** the way straight up out of the ground at (x, z), for what lies on it */
export function floorSlope(x: number, z: number, out: Vector3) {
  const e = 0.05;
  return out.set(floorHeight(x - e, z) - floorHeight(x + e, z), 2 * e, floorHeight(x, z - e) - floorHeight(x, z + e)).normalize();
}

/** read a tank's saved lifts into `into`; false when its ground is as it started */
function read(env: Env, into: Float32Array) {
  const e = env as Record<string, unknown>;
  let any = false;
  into.fill(0);
  for (let c = 0; c < CHUNKS; c++) {
    let n = e[`g${c}`];
    if (typeof n !== "number" || !(n >= 0 && n < 2 ** (8 * PER))) continue;
    n = Math.floor(n);
    for (let j = 0, rest = n as number; j < PER && c * PER + j < N; j++, rest = Math.floor(rest / 256)) into[c * PER + j] = ((rest % 256) - 128) * STEP;
    any = true;
  }
  return any;
}

function write(env: Env, from: Float32Array) {
  const e = env as Record<string, unknown>;
  for (let c = 0; c < CHUNKS; c++) {
    let n = 0, flat = true;
    for (let j = PER - 1; j >= 0; j--) {
      const i = c * PER + j;
      const b = i < N ? Math.min(255, Math.max(0, Math.round(from[i] / STEP) + 128)) : 128;
      if (b !== 128) flat = false;
      n = n * 256 + b;
    }
    if (flat) delete e[`g${c}`];
    else e[`g${c}`] = n;
  }
}

/** shape the ground as the tank on screen was left */
export function loadGround(env: Env) {
  shaped = read(env, lift);
}

export const saveGround = (env: Env) => write(env, lift);

/** how much floor each grid point stands for, in square units (1 unit = 10 cm, so lift × this is liters) */
function areas(size: TankSize) {
  const s = TANK_SIZES[size], out = new Float32Array(N);
  const cell = (s.w / (NX - 1)) * (s.d / (NZ - 1));
  const R = s.round ? Math.sqrt(Math.max(0, (s.w / 2) ** 2 - (TANK.sand - s.round.cy) ** 2)) : 0;
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const x = (i / (NX - 1) - 0.5) * s.w, z = (k / (NZ - 1) - 0.5) * s.d;
      if (s.round && Math.hypot(x, z) > R) continue;
      out[k * NX + i] = cell * (i === 0 || i === NX - 1 ? 0.5 : 1) * (k === 0 || k === NZ - 1 ? 0.5 : 1);
    }
  return out;
}

/** liters of soil and sand a tank holds beyond its plain bed (negative: that much has been dug out) */
export function bedExtra(env: Env, size: TankSize) {
  const a = new Float32Array(N), w = areas(size);
  read(env, a);
  return a.reduce((sum, h, i) => sum + h * w[i], 0);
}

/** the tank grew: the same soil and sand, spread over the bigger floor */
export function regrowGround(env: Env, from: TankSize, to: TankSize) {
  const a = new Float32Array(N);
  if (!read(env, a)) return;
  const k = (TANK_SIZES[from].w * TANK_SIZES[from].d) / (TANK_SIZES[to].w * TANK_SIZES[to].d);
  write(env, a.map((h) => h * k));
}

export type SculptMode = "raise" | "dig" | "smooth";

/**
 * One touch of the Landscape tool on the tank on screen: a round brush of radius `r` at (x, z), moving the ground at its
 * middle by about `amount`. Raising takes no more than `spare` liters. Smoothing moves soil around without using or
 * freeing any. Returns the liters added to the bed (negative: dug out).
 */
export function sculpt(x: number, z: number, r: number, mode: SculptMode, amount: number, spare: number, size: TankSize) {
  const w = areas(size);
  const hit: { i: number; d: number; f: number; lo: number; hi: number }[] = [];
  let sum = 0, weight = 0;
  // (never less than a grid cell or so, or the brush would fall between the points of a wide tank)
  r = Math.max(r, TANK.w / (NX - 1), TANK.d / (NZ - 1));
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const px = (i / (NX - 1) - 0.5) * TANK.w, pz = (k / (NZ - 1) - 0.5) * TANK.d;
      const q = ((px - x) ** 2 + (pz - z) ** 2) / (r * r);
      if (q >= 1) continue;
      const n = k * NX + i, f = (1 - q) ** 2, base = baseHeight(px, pz);
      let d = mode === "raise" ? amount * f : mode === "dig" ? -amount * f : ((at(i - 1, k) + at(i + 1, k) + at(i, k - 1) + at(i, k + 1)) / 4 - lift[n]) * Math.min(1, amount * 8) * f;
      const lo = Math.min(0, MIN_GROUND - base), hi = Math.max(0, maxGround() - base);
      hit.push({ i: n, d, f, lo, hi });
      sum += d * w[n];
      weight += f * w[n];
    }
  if (mode === "smooth" && weight > 0) for (const h of hit) h.d -= (sum / weight) * h.f;
  const moved = (h: (typeof hit)[number]) => Math.min(h.hi, Math.max(h.lo, lift[h.i] + h.d)) - lift[h.i];
  let added = hit.reduce((s, h) => s + moved(h) * w[h.i], 0);
  const scale = mode === "raise" && added > spare ? Math.max(0, spare) / added : 1;
  added = 0;
  for (const h of hit) {
    const d = moved(h) * scale;
    lift[h.i] += d;
    added += d * w[h.i];
    if (d) shaped = true;
  }
  return mode === "smooth" ? 0 : added;
}
