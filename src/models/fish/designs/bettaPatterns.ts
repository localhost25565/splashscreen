// Betta color patterns: Solid · Marble · Butterfly · Koi.
// Each pattern paints the body and the fins; the scales and fin rays themselves are drawn by the material.
// Marble, Koi and Butterfly are one of a kind: a per-fish seed picks patches / band shape.
import { Color, MathUtils } from "three";
import { BETTA_BANDS, BETTA_COLORS, type BettaBand, type BettaColorDef, type BettaLook, type MarbleMix } from "#config";
import type { FinPaint, SkinSpot } from "#models/fish/anatomy";

export interface BettaPaint {
  /** colors the skin; returns how silvery it is there (0..1) */
  body(spot: SkinSpot, out: Color): number;
  fin: FinPaint;
  /** main color, used for anything that needs a single swatch */
  main: number;
  /** the iridescent fleck on its scales */
  gleam: number;
}

// ---------------------------------------------------------------- fixed-seed value noise
export function hash(x: number, y: number, z: number, seed: number) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453;
  return h - Math.floor(h);
}
const fade = (t: number) => t * t * (3 - 2 * t);
function vnoise(x: number, y: number, z: number, seed: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
  const L = MathUtils.lerp;
  const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz, seed);
  return L(
    L(L(c(0, 0, 0), c(1, 0, 0), xf), L(c(0, 1, 0), c(1, 1, 0), xf), yf),
    L(L(c(0, 0, 1), c(1, 0, 1), xf), L(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf,
  );
}
/** two-octave, domain-warped noise in 0..1: organic blotches with no grid-aligned edges */
export function patch(x: number, y: number, z: number, freq: number, seed: number) {
  // rotate off the lattice axes
  let a = (0.62 * x - 0.47 * y + 0.63 * z) * freq;
  let b = (0.39 * x + 0.88 * y + 0.27 * z) * freq;
  const c = (-0.68 * x + 0.08 * y + 0.73 * z) * freq;
  // warp so blob outlines wobble
  a += (vnoise(b * 0.9, c * 0.9, a * 0.9, seed + 3) - 0.5) * 0.7;
  b += (vnoise(c * 0.9, a * 0.9, b * 0.9, seed + 5) - 0.5) * 0.7;
  return vnoise(a, b, c, seed) * 0.8 + vnoise(a * 2.1 + 5.1, b * 2.1, c * 2.1, seed + 7) * 0.2;
}
export const ss = MathUtils.smoothstep;
const tmp = new Color();

// ---------------------------------------------------------------- patterns

/** the head of a betta is darker than its body, most of all on top and round the mouth */
function mask(o: Color, t: number, v: number, amt = 0.45) {
  o.multiplyScalar(1 - amt * ss(t, 0.82, 0.95) * (0.55 + 0.45 * ss(v, -0.6, 0.5)));
}

function solid(def: BettaColorDef): BettaPaint {
  const base = new Color(def.hex);
  const hsl = base.getHSL({ h: 0, s: 0, l: 0 });
  // very dark colors deepen toward the root of the fins, the others toward the edge
  const dark = hsl.l < 0.2;
  const light = hsl.l > 0.85;
  const deep = base.clone().offsetHSL(0, 0, dark ? 0.03 : light ? -0.06 : -0.12);
  const sheen = new Color(def.sheen ?? base.clone().offsetHSL(0.01, 0.05, dark ? 0.24 : light ? 0.02 : 0.2));
  const shine = def.sheen !== undefined ? 1 : dark ? 0.35 : 0.3;
  return {
    main: def.hex,
    gleam: sheen.getHex(),
    body(at, o) {
      const { v, t } = at;
      o.copy(base);
      // darker back, a touch lighter belly, slightly deeper toward the tail
      o.offsetHSL(0, 0, (dark ? -0.03 : light ? -0.05 : -0.07) * v - (1 - t) * 0.04);
      mask(o, t, v, light ? 0.12 : 0.45);
      // iridescent scales along the upper flank, thinning out over the belly and the head
      at.gleam = shine * ss(v, -0.75, 0.1) * (1 - ss(v, 0.8, 1) * 0.6) * (1 - ss(t, 0.8, 0.95) * 0.7) * 0.8;
      return 0.25 + 0.35 * shine;
    },
    fin: (_s, u, _y, _z, o) => {
      o.copy(base).lerp(deep, dark ? 1 - u : 0.25 + 0.6 * u);
      if (def.sheen !== undefined) o.lerp(sheen, (1 - ss(u, 0.05, 0.75)) * 0.4);
    },
  };
}

/**
 * Butterfly: body / inner-fin color with a crisp contrasting band on the outer fins.
 * The band is white, pale yellow, or clear (see-through, via per-vertex opacity).
 * Two-tone colors (finHex) paint the inner fins differently from the body.
 */
function butterfly(def: BettaColorDef, bandId: BettaBand, seed: number): BettaPaint {
  const body = solid(def);
  const inner = def.finHex !== undefined ? solid({ ...def, hex: def.finHex }) : body;
  const clear = bandId === "clear";
  const band = new Color(BETTA_BANDS.find((b) => b.id === bandId)!.hex);
  // every butterfly is a little different: where the band starts, how crisp it is, how wavy its edge
  const start = 0.5 + hash(1, 2, 3, seed) * 0.16;
  const width = 0.04 + hash(4, 5, 6, seed) * 0.08;
  const wobble = 0.03 + hash(7, 8, 9, seed) * 0.07;
  const sw = 31 + seed * 17;
  return {
    main: def.hex,
    gleam: body.gleam,
    body: body.body,
    fin: (s, u, y, z, o) => {
      inner.fin(s, u, y, z, o);
      // the band starts roughly halfway out, along a wavy edge unique to this fish
      const edge = start + (seed ? (patch(0, y, z, 3.2, sw) - 0.5) * 2 * wobble : 0);
      const w = ss(u, edge, edge + width);
      o.lerp(band, w);
      // a clear edge is mostly see-through; its rays still show
      return clear ? 1 - w * 0.72 : 1;
    },
  };
}

/**
 * Marble: irregular splotches over a base color, in one of several color combinations.
 * Like Koi, every marble fish is one of a kind: `seed` picks where the splotches fall.
 */
function marble(def: BettaColorDef, seed: number): BettaPaint {
  const mix: MarbleMix = def.marble!;
  const base = new Color(mix.base);
  const layers = mix.layers.map((l) => ({ ...l, color: new Color(l.hex), s: 3 + l.field * 101 + seed * 41 }));
  const sheen = mix.sheen !== undefined ? new Color(mix.sheen) : null;
  const light = base.getHSL({ h: 0, s: 0, l: 0 }).l > 0.6;
  // fins use a softer edge (their mesh is coarser than the body's) and can carry extra color
  const paint = (x: number, y: number, z: number, o: Color, fin: boolean) => {
    o.copy(base);
    for (const l of layers) {
      const soft = fin ? 0.06 : 0;
      const n = patch(x, y, z, l.freq, l.s) + (fin ? l.finBias ?? 0 : 0);
      o.lerp(l.color, ss(n, l.lo - soft, l.hi + soft));
    }
  };
  return {
    main: def.hex,
    gleam: mix.sheen ?? 0xb8d4f0,
    body(at, o) {
      const { x, y, z, v, t } = at;
      paint(x * 0.6, y, z, o, false);
      o.offsetHSL(0, 0, -0.05 * v);
      // pale skin on the face shows a flesh tint
      if (light) o.lerp(tmp.setHex(0xd8a898), ss(t, 0.86, 0.97) * 0.4);
      at.gleam = ss(v, -0.5, 0.3) * (sheen ? 0.85 : 0.25) * (1 - ss(t, 0.82, 0.95));
      return sheen ? 0.6 : 0.35;
    },
    fin: (_s, u, y, z, o) => {
      paint(0, y, z, o, true);
      if (sheen) o.lerp(sheen, (1 - u) * 0.15);
    },
  };
}

/** Koi patches are unique per fish: `seed` (the fish id) picks the layout. */
function koi(seed: number): BettaPaint {
  const so = 11 + seed * 37, sb = 29 + seed * 53;
  const white = new Color(0xfff3e8);
  const orange = new Color(0xff6a1c);
  const black = new Color(0x16161c);
  const paint = (x: number, y: number, z: number, o: Color, orangeBias: number, soft = 0) => {
    o.copy(white).lerp(orange, ss(patch(x, y, z, 5.5, so) + orangeBias, 0.42 - soft, 0.56 + soft));
    o.lerp(black, ss(patch(x, y, z, 7, sb), 0.6 - soft, 0.71 + soft));
  };
  return {
    main: 0xff6a1c,
    gleam: 0xdfe8f4,
    body(at, o) {
      const { x, y, z, v, t } = at;
      paint(x * 0.6, y, z, o, 0);
      o.offsetHSL(0, 0, -0.04 * v);
      o.lerp(tmp.setHex(0xe0a890), ss(t, 0.88, 0.98) * 0.35);
      at.gleam = ss(v, -0.4, 0.4) * 0.22;
      return 0.3;
    },
    fin: (_s, _u, y, z, o) => {
      // fins lean orange, with black streaks
      paint(0, y, z, o, 0.12, 0.05);
    },
  };
}

export function bettaPaint(look: BettaLook, seed = 0): BettaPaint {
  const def = BETTA_COLORS.find((c) => c.id === look.color)!;
  switch (look.pattern) {
    case "marble":
      return marble(def, seed);
    case "butterfly":
      return butterfly(def, look.band ?? "white", seed);
    case "koi":
      return koi(seed);
    default:
      return solid(def);
  }
}

const _hsl = { h: 0, s: 0, l: 0 };
/** soften a color the way a female's is: less saturated and a little lighter */
function mute(c: Color) {
  c.getHSL(_hsl);
  c.setHSL(_hsl.h, _hsl.s * 0.72, MathUtils.lerp(_hsl.l, 0.5, 0.12));
}

/**
 * A female's paint: her line's colors, softer, with fins that thin to clear at the edge, and a small white egg spot
 * (her ovipositor) under the belly between the ventral and anal fins.
 */
export function femaleBettaPaint(p: BettaPaint): BettaPaint {
  return {
    main: p.main,
    gleam: p.gleam,
    fin: (s, u, y, z, out) => {
      const a = p.fin(s, u, y, z, out);
      mute(out);
      return (typeof a === "number" ? a : 0.85) * (1 - 0.35 * u);
    },
    body(spot, out) {
      const gloss = p.body(spot, out);
      mute(out);
      spot.gleam *= 0.7;
      // egg spot: a small soft oval on the belly midline
      const dt = (spot.t - 0.615) / 0.035, dy = (spot.v + 1) / 0.22;
      const k = MathUtils.smoothstep(1 - Math.sqrt(dt * dt + dy * dy), 0, 0.35);
      if (k > 0) {
        out.lerp(_white, k * 0.9);
        spot.gleam *= 1 - k;
      }
      return gloss * (1 - k);
    },
  };
}
const _white = new Color(0xf6f3ea);
