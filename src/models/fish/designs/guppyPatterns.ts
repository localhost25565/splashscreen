// Guppy color patterns: Solid · Cobra · Grass · Mosaic · Tuxedo · Half-black, in one of
// eight colors. Each paints the body and the fins; the scales and fin rays are drawn by the material.
// Cobra, Grass and Mosaic are one of a kind: a per-fish seed picks where the markings fall.
import { Color, MathUtils } from "three";
import { GUPPY_COLORS, type GuppyColorDef, type GuppyLook } from "#config";
import { patch, ss } from "./bettaPatterns";
import type { FinPaint, SkinSpot } from "#models/fish/anatomy";

export interface GuppyPaint {
  /** colors the skin; returns how silvery it is there (0..1) */
  body(spot: SkinSpot, out: Color): number;
  fin: FinPaint;
  /** pectoral fin tint */
  pec: [number, number];
  main: number;
}

const SILVER = new Color(0xc8d6dc);
const SILVER_BELLY = new Color(0x9fc6e0);
const PALE = new Color(0xe8eef0);
const tmp = new Color();
const MULTI = [new Color(0x2ab0e8), new Color(0xff9a2a), new Color(0xe0409a)];

/** one color's fin gradient: root color → edge color. Multicolored fans cyan → orange → magenta bottom to top. */
function finColor(def: GuppyColorDef, base: Color, edge: Color, y: number, u: number, o: Color) {
  if (def.id === "multi") {
    const g = MathUtils.clamp(0.5 + y * 1.1, 0, 1) * 2;
    if (g < 1) o.copy(MULTI[0]).lerp(MULTI[1], g);
    else o.copy(MULTI[1]).lerp(MULTI[2], g - 1);
    o.lerp(tmp.setHex(0xfff0f8), u * 0.18);
  } else o.copy(base).lerp(edge, Math.pow(u, 0.85));
}

/**
 * Plain body: silvery, tinted toward the fin color (more for Solid, which is "predominantly one
 * color"), with the tail color creeping up the peduncle.
 */
function bodyBase(def: GuppyColorDef, tint: number, creep: number) {
  const base = new Color(def.id === "multi" ? 0xb88ad0 : def.hex);
  const fin0 = new Color(def.hex);
  return (at: SkinSpot, o: Color) => {
    const { t, v } = at;
    o.copy(SILVER).lerp(SILVER_BELLY, 1 - t * 1.6 < 0 ? 0 : Math.min(1, 1 - t * 1.6));
    o.lerp(base, tint * (0.6 + 0.4 * (1 - t)));
    if (t < creep) o.lerp(def.id === "multi" ? tmp.setHex(0xe0409a) : fin0, (creep - t) * 2);
    o.offsetHSL(0, 0, -0.08 * v);
    // the clear, brownish back of the wild fish, and blue-green flecks scattered over the flank
    o.lerp(tmp.setHex(0x6f7058), ss(v, 0.45, 0.95) * 0.5 * (1 - tint * 0.4));
    at.gleam = ss(patch(at.x, at.y, at.z, 9, 4), 0.42, 0.62) * ss(v, -0.7, 0.1) * 0.75;
    return 0.55;
  };
}

function solid(def: GuppyColorDef): GuppyPaint {
  const base = new Color(def.hex);
  const edge = new Color(def.edge);
  const bb = bodyBase(def, 0.55, 0.35);
  return {
    main: def.hex,
    pec: [0xdfe9ee, def.edge],
    body: bb,
    fin: (_s, u, y, _z, o) => {
      finColor(def, base, edge, y, u, o);
    },
  };
}

/** Cobra / snakeskin: dark chain-like lines (noise contours) over the color, on body and tail. */
function cobra(def: GuppyColorDef, seed: number): GuppyPaint {
  const base = new Color(def.hex);
  const edge = new Color(def.edge);
  const bb = bodyBase(def, 0.5, 0.2);
  const s = 13 + seed * 29;
  const ink = (n: number, w: number) => 1 - ss(Math.abs(n - 0.5), 0.02, w);
  const mark = new Color(def.id === "black" ? 0x050508 : 0x1a1620);
  const light = def.id === "black";
  return {
    main: def.hex,
    pec: [0xdfe9ee, def.edge],
    body(spot, o) {
      const gloss = bb(spot, o);
      const k = ink(patch(spot.x * 1.4, spot.y, spot.z, 9, s), 0.07) * (1 - ss(spot.t, 0.35, 0.9));
      o.lerp(light ? tmp.setHex(0x70707e) : mark, k * 0.65);
      return gloss * (1 - 0.5 * k);
    },
    fin: (_s, u, y, z, o) => {
      finColor(def, base, edge, y, u, o);
      const k = ink(patch(0, y, z, 11, s), 0.095);
      o.lerp(light ? tmp.setHex(0x70707e) : mark, k * 0.7);
    },
  };
}

/** Grass: small, fine spots across the tail (and a few on the dorsal). */
function grass(def: GuppyColorDef, seed: number): GuppyPaint {
  const base = new Color(def.hex);
  const edge = new Color(def.edge);
  const bb = bodyBase(def, 0.45, 0.3);
  const s = 7 + seed * 23;
  const spot = new Color(def.id === "black" ? 0x8a8a9c : 0x16121c);
  return {
    main: def.hex,
    pec: [0xdfe9ee, def.edge],
    body(sp, o) {
      const gloss = bb(sp, o);
      // a light dusting of spots where the tail color meets the body
      const k = ss(patch(sp.x, sp.y, sp.z, 24, s), 0.64, 0.74) * (1 - ss(sp.t, 0.1, 0.4));
      o.lerp(spot, k * 0.5);
      return gloss;
    },
    fin: (_s, u, y, z, o) => {
      finColor(def, base, edge, y, u, o);
      const k = ss(patch(0, y, z, 27, s), 0.57, 0.68) * ss(u, 0.05, 0.25);
      o.lerp(spot, k * 0.75);
    },
  };
}

/** Mosaic: large irregular patches of a lighter, a darker and a white tone over the color. */
function mosaic(def: GuppyColorDef, seed: number): GuppyPaint {
  const base = new Color(def.hex);
  const edge = new Color(def.edge);
  const bb = bodyBase(def, 0.5, 0.3);
  const s1 = 5 + seed * 31, s2 = 17 + seed * 43;
  const dark = new Color(def.id === "black" ? 0x050508 : 0x1a1420);
  const pale = new Color(def.id === "black" ? 0x70707e : 0xfff6ec);
  const paint = (x: number, y: number, z: number, o: Color, soft: number) => {
    o.lerp(pale, ss(patch(x, y, z, 7, s1), 0.56 - soft, 0.62 + soft) * 0.75);
    o.lerp(dark, ss(patch(x, y, z, 8, s2), 0.56 - soft, 0.62 + soft) * 0.8);
  };
  return {
    main: def.hex,
    pec: [0xdfe9ee, def.edge],
    body(sp, o) {
      const gloss = bb(sp, o);
      paint(sp.x * 0.8, sp.y, sp.z, o, 0);
      return gloss;
    },
    fin: (_s, u, y, z, o) => {
      finColor(def, base, edge, y, u, o);
      paint(0, y, z, o, 0.02);
    },
  };
}

/** Tuxedo: a dark, softly edged rear body (back + belly) with the color showing on the tail. */
function tuxedo(def: GuppyColorDef): GuppyPaint {
  const base = new Color(def.hex);
  const edge = new Color(def.edge);
  const bb = bodyBase(def, 0.25, 0);
  const dark = new Color(def.id === "black" ? 0x050508 : 0x16161e);
  return {
    main: def.hex,
    pec: [0xcfd8dc, def.edge],
    body(sp, o) {
      const gloss = bb(sp, o);
      // a long soft fade: dark covers most of the rear body, thinning out toward the head
      const k = 1 - ss(sp.t, 0.45, 0.78);
      o.lerp(dark, k * 0.92);
      sp.gleam *= 1 - 0.7 * k;
      return gloss * (1 - 0.6 * k);
    },
    fin: (_s, u, y, _z, o) => {
      finColor(def, base, edge, y, u, o);
      // the dark flows a little way into the fins
      o.lerp(dark, (1 - ss(u, 0.02, 0.3)) * 0.8);
    },
  };
}

/** Half-black: a crisp line across the body; pale front, dark rear half, colored tail. */
function halfblack(def: GuppyColorDef): GuppyPaint {
  const base = new Color(def.hex);
  const edge = new Color(def.edge);
  const dark = new Color(def.id === "black" ? 0x050508 : 0x101018);
  return {
    main: def.hex,
    pec: [0xe8eef0, def.edge],
    body(sp, o) {
      // pale pearly front; the fish's own color only shows on the tail
      o.copy(PALE).lerp(SILVER, 0.35 * (1 - sp.t)).offsetHSL(0, 0, -0.1 * sp.v);
      const k = 1 - ss(sp.t, 0.47, 0.54);
      o.lerp(dark, k);
      sp.gleam = 0.25 * k * ss(sp.v, -0.3, 0.4);
      return 0.6 * (1 - 0.7 * k);
    },
    fin: (_s, u, y, _z, o) => {
      finColor(def, base, edge, y, u, o);
      o.lerp(dark, (1 - ss(u, 0.0, 0.14)) * 0.9);
    },
  };
}

export function guppyPaint(look: GuppyLook, seed = 0): GuppyPaint {
  const def = GUPPY_COLORS.find((c) => c.id === look.color)!;
  switch (look.pattern) {
    case "cobra":
      return cobra(def, seed);
    case "grass":
      return grass(def, seed);
    case "mosaic":
      return mosaic(def, seed);
    case "tuxedo":
      return tuxedo(def);
    case "halfblack":
      return halfblack(def);
    default:
      return solid(def);
  }
}

// Females: olive-gray on the back, silvery flanks, a pale belly; their line's color and pattern only faintly on the body,
// a little more on the short tail, which is half clear.
const F_BACK = new Color(0x979678);
const F_FLANK = new Color(0xcdcfc2);
const F_BELLY = new Color(0xe9e8de);
const F_FIN = new Color(0xc9c6b2);
const line = new Color();

export function femaleGuppyPaint(look: GuppyLook, seed = 0): GuppyPaint {
  const male = guppyPaint({ ...look, sex: "m" }, seed);
  return {
    main: tmp.setHex(0xc9c6b2).lerp(line.setHex(male.main), 0.3).getHex(),
    pec: [0xe2e3da, 0xd4d6c8],
    body(sp, o) {
      const v = sp.v;
      male.body(sp, line);
      sp.gleam = 0;
      o.copy(F_FLANK);
      if (v > 0) o.lerp(F_BACK, ss(v, 0.15, 0.95));
      else o.lerp(F_BELLY, ss(-v, 0.2, 0.85));
      o.lerp(line, 0.16);
      // the tail's color creeps a little up the peduncle
      if (sp.t < 0.18) o.lerp(line.setHex(male.main), (0.18 - sp.t) * 1.2);
      return 0.45 + 0.25 * ss(-v, -0.1, 0.5);
    },
    fin: (s, u, y, z, o) => {
      male.fin(s, u, y, z, line);
      o.copy(F_FIN).lerp(line, 0.35 + 0.3 * u);
      return 0.5 + 0.3 * (1 - u);
    },
  };
}
