// The skin of the gear, the basking platform and the breeder box, worked out per pixel from each vertex's `aGear`
// (models/gear/kit.ts): molded plastic, rubber, brushed metal, artificial turf, a porous air stone, filter sponge, froth,
// printed scales and lit displays; and, in a pass of its own, clear acrylic and glass. No texture files.
import type { WebGLProgramParametersWithUniforms } from "three";
import { STUDIO, studioLight } from "./studio";

/** What a surface is made of: the whole part of `aGear.w` (the rest of it is the piece's own number, 0..1, × 0.4). */
export const GEAR = {
  /** molded plastic (z: 0 matte .. 1 polished) */
  PLASTIC: 1,
  /** soft rubber, and the jacket of a cord */
  RUBBER: 2,
  /** metal (x along its brushing, y across it, z: 0 satin .. 1 polished) */
  METAL: 3,
  /** artificial turf (x: 0 at the root of a blade .. 1 at its tip) */
  TURF: 4,
  /** an air stone: grit baked together */
  GRIT: 5,
  /** filter sponge */
  SPONGE: 6,
  /** water full of fine bubbles (z: 0 a few .. 1 a stiff foam) */
  FROTH: 7,
  /** something printed or shown on a display (x and y 0..1 across it, z which: see PRINT) */
  PRINT: 8,
  /** a small light (z: how bright) */
  GLOW: 10,
  /** bamboo board (x along the grain, y across it) */
  BAMBOO: 11,
  /** grains of salt */
  SALT: 12,
  /** clear acrylic, glass, or soft clear vinyl (z: how much it covers what is behind it, face on) */
  CLEAR: 20,
} as const;

/** what is printed (GEAR.PRINT) */
export const PRINT = {
  /** the heater's lines and MIN mark, white on the glass (the rest is see-through) */
  HEATER: 1,
  /** the hydrometer's scale card: numbers up a curve, green where a reef should be */
  HYDROMETER: 2,
  /** the feeder's gray display: the time of the next feeding */
  CLOCK: 3,
  /** the salt bucket's label: waves under a white band */
  SALT: 4,
  /** the chiller's lit display: the water's temperature */
  TEMP: 5,
  /** a rating plate: rows of small print */
  PLATE: 6,
  /** the labels of the food and care packs (models/gear/carePacks.ts): a colored band and a picture */
  FLAKES: 7,
  PELLETS: 8,
  BRINE: 9,
  MEDICINE: 10,
  CONDITIONER: 11,
} as const;

const PARS = /* glsl */ `
varying vec4 vGear;
uniform float uStudio;
${STUDIO}`;

const OPAQUE = /* glsl */ `
float grH = 0.0; // how high the skin stands, worked into the light below
float grRough = 0.5, grMetal = 0.0, grShine = 1.0, grLit = 0.0;
float grRod(vec2 q, vec2 a, vec2 b) { vec2 d = b - a; return length(q - a - d * clamp(dot(q - a, d) / dot(d, d), 0.0, 1.0)); }
float grLine(float d, float w, float px) { float k = max(w, px * 0.7); return (1.0 - smoothstep(k * 0.5, k, d)) * min(1.0, w / k); }
// a digit on a display, q 0..1 across it and up it
float grDigit(vec2 q, int n) {
  int m = n == 0 ? 63 : n == 1 ? 6 : n == 2 ? 91 : n == 3 ? 79 : n == 4 ? 102 : n == 5 ? 109 : n == 6 ? 125 : n == 7 ? 7 : n == 8 ? 127 : 111;
  q = vec2(q.x * 0.6, q.y);
  float d = 9.0, l = 0.09, r = 0.51;
  if ((m & 1) != 0) d = min(d, grRod(q, vec2(l + 0.07, 0.93), vec2(r - 0.07, 0.93)));
  if ((m & 2) != 0) d = min(d, grRod(q, vec2(r, 0.86), vec2(r, 0.57)));
  if ((m & 4) != 0) d = min(d, grRod(q, vec2(r, 0.43), vec2(r, 0.14)));
  if ((m & 8) != 0) d = min(d, grRod(q, vec2(l + 0.07, 0.07), vec2(r - 0.07, 0.07)));
  if ((m & 16) != 0) d = min(d, grRod(q, vec2(l, 0.43), vec2(l, 0.14)));
  if ((m & 32) != 0) d = min(d, grRod(q, vec2(l, 0.86), vec2(l, 0.57)));
  if ((m & 64) != 0) d = min(d, grRod(q, vec2(l + 0.07, 0.5), vec2(r - 0.07, 0.5)));
  float aa = max(fwidth(q.y), 0.015);
  return 1.0 - smoothstep(0.055 - aa * 0.5, 0.055 + aa, d);
}
// two digits side by side in the box from a to b
float grPair(vec2 q, vec2 a, vec2 b, int n) {
  q = (q - a) / (b - a);
  if (q.x < 0.0 || q.x > 1.0 || q.y < -0.1 || q.y > 1.1) return 0.0;
  float half_ = step(0.5, q.x);
  return grDigit(vec2(fract(q.x * 2.0) * 1.12 - 0.06, q.y), half_ > 0.5 ? n % 10 : n / 10);
}`;

const COLOR = /* glsl */ `
{
  vec3 p = vSdP;
  float px = max(length(dFdx(p)), length(dFdy(p)));
  float micro = 1.0 - smoothstep(0.001, 0.0035, px), near = 1.0 - smoothstep(0.003, 0.01, px), mid = 1.0 - smoothstep(0.012, 0.04, px);
  float kind = floor(vGear.w + 0.02), own = floor((vGear.w - kind) * 160.0 + 0.5) / 64.0;
  vec3 col = diffuseColor.rgb;
  vec4 lump = sdNoise(p * 5.0 + own * 5.0), fine = sdNoise(p.yzx * 90.0);
  if (kind < 1.5) {
    // hardly a mark on it: a touch of cloudiness, duller where water has dried on it
    float gloss = vGear.z, film = sdNoise(p * vec3(6.0, 2.0, 6.0) + own * 9.0).x;
    col *= 0.95 + 0.07 * lump.x + 0.05 * (fine.x - 0.5) * micro * (1.0 - gloss);
    grRough = mix(0.6, 0.2, gloss) + 0.08 * film;
    grShine = mix(0.4, 1.25, gloss) * (1.08 - 0.2 * film);
  } else if (kind < 2.5) {
    col *= 0.9 + 0.14 * lump.x + 0.1 * (fine.x - 0.5) * near;
    grRough = 0.72;
    grShine = 0.32;
  } else if (kind < 3.5) {
    float brush = sdNoise(vec3(vGear.x * 3.0, vGear.y * 160.0, own * 9.0)).x * 0.6 + sdNoise(vec3(vGear.x * 9.0, vGear.y * 420.0, own * 9.0 + 3.0)).x * 0.4;
    float satin = 1.0 - vGear.z;
    col *= 1.0 + (0.3 * (brush - 0.5) * near + 0.1 * (lump.x - 0.5)) * satin;
    grRough = mix(0.42, 0.2, vGear.z) + 0.1 * brush * satin;
    grMetal = 1.0;
  } else if (kind < 4.5) {
    float h = vGear.x;
    float mow = sdNoise(p * vec3(7.0, 0.0, 7.0)).x;
    col *= (0.3 + 0.85 * h) * (0.78 + 0.4 * own) * (0.86 + 0.26 * mow);
    if (h < 0.02) col *= 0.55 + 0.9 * fine.x;
    grRough = 0.55;
    grShine = 0.25 * h;
  } else if (kind < 5.5) {
    vec4 grain = sdNoise(p * 118.0), big = sdNoise(p.zxy * 52.0);
    float hole = smoothstep(0.42, 0.2, grain.x * 0.6 + big.x * 0.4);
    col *= (0.66 + 0.55 * grain.x + 0.2 * (sdHash(floor(p * 118.0)) - 0.5) * near) * (1.0 - 0.65 * hole * mid);
    grH = (grain.x * 0.0035 + big.x * 0.003) * mid - hole * 0.004 * near;
    grRough = 0.95;
    grShine = 0.05;
  } else if (kind < 6.5) {
    // open cells: dark holes between thin bridges
    vec4 a = sdNoise(p * 88.0), b = sdNoise(p.yzx * 140.0 + 5.0);
    float cell = smoothstep(0.35, 0.62, a.x * 0.6 + b.x * 0.4);
    col *= mix(0.62, mix(0.4, 1.0, cell), mid) * (0.75 + 0.45 * lump.x);
    grH = cell * 0.004 * near;
    grRough = 1.0;
    grShine = 0.0;
  } else if (kind < 7.5) {
    // bubbles of a few sizes rising: each a bright rim round a clear middle, packed closer the stiffer the foam
    float stiff = vGear.z, ring = 0.0;
    for (int i = 0; i < 3; i++) {
      float f = (i == 0 ? 24.0 : i == 1 ? 47.0 : 88.0) * (1.0 + 0.5 * stiff);
      vec2 q = vec2(vGear.y, vGear.x - uNetTime * (0.16 + 0.05 * float(i)) * (1.0 - 0.85 * stiff)) * f;
      q.x += 0.5 * mod(floor(q.y), 2.0);
      vec2 c = floor(q);
      float s = sdHash(vec3(c, float(i) * 3.7 + 0.3)), r = 0.2 + 0.28 * sdHash(vec3(c.yx, 7.3 + float(i)));
      vec2 at = fract(q) - 0.5 - (vec2(s, fract(s * 7.0)) - 0.5) * (1.0 - 2.0 * r);
      float d = length(at), there = step(0.45 - 0.45 * stiff, fract(s * 13.0));
      float rim = smoothstep(r * 0.55, r * 0.95, d) * smoothstep(r * 1.1, r, d) + smoothstep(r * 0.4, 0.0, length(at - vec2(-0.3, 0.35) * r));
      ring = max(ring, rim * there * (1.0 - smoothstep(0.004, 0.022, px * f * 0.03)));
    }
    col = mix(col * mix(0.7, 0.92, stiff), vec3(0.93, 0.97, 0.97), clamp(ring * 0.5 + 0.12 * lump.x, 0.0, 1.0));
    grRough = 0.4;
    grShine = 0.25;
  } else if (kind < 8.5) {
    vec2 q = vGear.xy;
    vec2 aa = fwidth(q) * 0.8 + 0.0005;
    grRough = 0.35;
    if (vGear.z < 1.5) {
      // white print on glass: a ladder of lines, and the line the water must stay above
      float rung = abs(fract(q.y * 12.0) - 0.5) / 12.0, longer = step(mod(floor(q.y * 12.0), 3.0), 0.5);
      float ink = (1.0 - smoothstep(0.004, 0.004 + aa.y, rung)) * step(0.08, q.x) * step(q.x, 0.26 + 0.18 * longer) * step(q.y, 0.7);
      ink = max(ink, (1.0 - smoothstep(0.006, 0.006 + aa.y, abs(q.y - 0.86))) * step(0.08, q.x) * step(q.x, 0.92));
      ink = max(ink, (1.0 - smoothstep(0.0, aa.y * 2.0, abs(q.y - 0.9) - 0.03 * (1.0 - abs(q.x - 0.5) * 14.0))) * step(abs(q.x - 0.5), 0.07));
      for (int i = 0; i < 4; i++) ink = max(ink, grPair(q, vec2(0.54, 0.02 + 0.245 * float(i)), vec2(0.86, 0.075 + 0.245 * float(i)), 20 + 4 * i) * step(q.y, 0.84));
      if (ink < 0.4) discard;
      col = vec3(0.82);
    } else if (vGear.z < 2.5) {
      // the scale runs round the needle's pivot, at the left middle of the card
      vec2 d = (q - vec2(0.12, 0.5)) * vec2(1.0, 0.92);
      float r = length(d), a = atan(d.y, d.x) / 0.62; // -1 .. 1 over the scale
      float on = step(abs(a), 1.0);
      col = vec3(0.86, 0.88, 0.86);
      float band = step(0.6, r) * step(r, 0.68) * on;
      vec3 tint = abs(a - 0.3) < 0.2 ? vec3(0.06, 0.45, 0.2) : vec3(0.08, 0.2, 0.48);
      col = mix(col, tint, band);
      float tick = abs(fract(a * 10.0 + 0.5) - 0.5) / 10.0 * 0.62 * r, five = step(abs(fract(a * 2.0 + 0.5) - 0.5), 0.12);
      col = mix(col, vec3(0.03, 0.05, 0.08), (1.0 - smoothstep(0.0035, 0.0035 + aa.y, tick)) * step(0.68, r) * step(r, 0.72 + 0.04 * five) * on);
      for (int i = 0; i < 5; i++) {
        float w = (float(i) * 0.5 - 1.0) * 0.62;
        vec2 c = vec2(0.12, 0.5) + vec2(cos(w), sin(w) / 0.92) * 0.845;
        col = mix(col, vec3(0.03, 0.05, 0.08), grPair(q, c - vec2(0.05, 0.032), c + vec2(0.05, 0.032), i * 10));
      }
      col = mix(col, vec3(0.08, 0.2, 0.48), step(q.y, 0.07) + step(0.93, q.y));
    } else if (vGear.z < 3.5) {
      col = vec3(0.3, 0.36, 0.28) * (0.92 + 0.12 * q.y);
      float ink = max(grPair(q, vec2(0.1, 0.3), vec2(0.47, 0.86), 8), grPair(q, vec2(0.55, 0.3), vec2(0.92, 0.86), 30));
      ink = max(ink, step(abs(q.x - 0.51), 0.012) * max(step(abs(q.y - 0.68), 0.035), step(abs(q.y - 0.46), 0.035)));
      for (int i = 0; i < 4; i++) ink = max(ink, step(abs(q.x - 0.16 - 0.1 * float(i)), 0.032) * step(abs(q.y - 0.14), 0.05) * (i < 2 ? 1.0 : 0.25));
      col = mix(col, vec3(0.02, 0.03, 0.025), ink * 0.88);
      grRough = 0.15;
      grShine = 1.4;
    } else if (vGear.z < 4.5) {
      // sea blue, rolling waves, a white band over them with a line of print
      float w1 = 0.36 + 0.055 * sin(q.x * 19.0) + 0.02 * sin(q.x * 43.0 + 1.0), w2 = 0.24 + 0.045 * sin(q.x * 15.0 + 2.0), w3 = 0.12 + 0.035 * sin(q.x * 23.0 + 4.0);
      vec3 sea = mix(vec3(0.02, 0.16, 0.42), vec3(0.03, 0.3, 0.6), q.y);
      col = mix(sea, vec3(0.05, 0.42, 0.62), 1.0 - smoothstep(-aa.y, aa.y, q.y - w1));
      col = mix(col, vec3(0.75, 0.9, 0.94), (1.0 - smoothstep(0.012, 0.012 + aa.y, abs(q.y - w1))) * 0.9);
      col = mix(col, vec3(0.02, 0.26, 0.5), 1.0 - smoothstep(-aa.y, aa.y, q.y - w2));
      col = mix(col, vec3(0.55, 0.8, 0.88), (1.0 - smoothstep(0.007, 0.007 + aa.y, abs(q.y - w2))) * 0.8);
      col = mix(col, vec3(0.012, 0.13, 0.32), 1.0 - smoothstep(-aa.y, aa.y, q.y - w3));
      // a branch of coral in a white round, and lines of print each side of it
      vec2 c = (q - vec2(0.5, 0.68)) * vec2(3.4, 1.0);
      float disc = 1.0 - smoothstep(0.0, 0.012, length(c) - 0.22);
      col = mix(col, vec3(0.86, 0.9, 0.9), disc);
      float twig = min(grRod(c, vec2(0.0, -0.2), vec2(0.0, 0.12)), min(grRod(c, vec2(0.0, -0.08), vec2(0.1, 0.06)), grRod(c, vec2(0.0, -0.03), vec2(-0.1, 0.1))));
      twig = min(twig, min(grRod(c, vec2(0.06, 0.0), vec2(0.15, 0.02)), grRod(c, vec2(-0.06, 0.05), vec2(-0.14, 0.02))));
      col = mix(col, vec3(0.75, 0.16, 0.12), (1.0 - smoothstep(0.018, 0.03, twig)) * disc);
      float row = abs(fract(q.y * 11.0) - 0.5), word = step(0.28, sdHash(vec3(floor(q.x * 60.0), floor(q.y * 11.0), 2.0)));
      float lines = step(row, 0.2) * word * step(0.5, q.y) * step(q.y, 0.86) * step(0.085, abs(q.x - 0.5)) * step(abs(q.x - 0.5), 0.3);
      col = mix(col, vec3(0.86, 0.92, 0.94), lines * 0.8 * mid);
      col = mix(col, vec3(0.86, 0.9, 0.9), step(0.955, q.y) + step(q.y, 0.03));
    } else if (vGear.z < 5.5) {
      col = vec3(0.008, 0.012, 0.016);
      float lit = grPair(q, vec2(0.1, 0.18), vec2(0.62, 0.84), 24);
      lit = max(lit, 1.0 - smoothstep(0.02, 0.035, abs(length((q - vec2(0.75, 0.74)) * vec2(1.4, 1.0)) - 0.075)));
      grLit = lit * 1.5;
      col = mix(col, vec3(0.18, 0.62, 1.0), lit);
      grRough = 0.12;
      grShine = 1.4;
    } else if (vGear.z > 6.5) {
      // a pack's label: its color, a white panel with a picture on it, small print under that
      int k = int(vGear.z + 0.5);
      vec3 ink = k == 7 ? vec3(0.62, 0.06, 0.03) : k == 8 ? vec3(0.015, 0.12, 0.3) : k == 9 ? vec3(0.02, 0.27, 0.27) : k == 10 ? vec3(0.02, 0.26, 0.13) : vec3(0.015, 0.2, 0.5);
      vec3 hot = k == 7 ? vec3(0.95, 0.5, 0.05) : k == 8 ? vec3(0.9, 0.42, 0.04) : k == 9 ? vec3(0.85, 0.24, 0.1) : k == 10 ? vec3(0.7, 0.03, 0.04) : vec3(0.03, 0.45, 0.8);
      vec3 paper = vec3(0.84, 0.86, 0.83);
      float wide = k == 9 ? 3.7 : k > 9 ? (k == 10 ? 3.2 : 2.65) : k == 7 ? 3.5 : 4.5; // how much wider than tall it is
      vec2 c = (q - vec2(0.5, 0.56)) * vec2(wide, 1.0);
      float e = max(aa.y, aa.x * wide), wave = 0.29 + 0.035 * sin(q.x * 11.0 + 0.6);
      // (food: a colored label with a wave of its second color; care: white with a band above and below)
      if (k < 10) {
        col = mix(ink, ink * 1.5, q.y);
        col = mix(hot, col, smoothstep(-e, e, q.y - wave));
        col = mix(paper, col, smoothstep(0.012, 0.012 + e, abs(q.y - wave)));
      } else col = mix(paper, ink, max(smoothstep(-e, e, q.y - 0.84), smoothstep(e, -e, q.y - 0.13)));
      float pic = 9.0, eye = 9.0;
      if (k < 9) {
        // a fish: its body, a forked tail, a fin
        vec2 f = (c - vec2(-0.03, 0.09)) / 1.15;
        pic = (length(f / vec2(0.25, 0.125)) - 1.0) * 0.125;
        float t = f.x - 0.2;
        pic = min(pic, max(max(abs(f.y) - 0.03 - t * 0.75, -t), t - 0.13 + 0.05 * (1.0 - abs(f.y) * 8.0)));
        pic = min(pic, max(max(f.y - 0.17 + abs(f.x - 0.02) * 0.4, 0.1 - f.y), abs(f.x - 0.02) - 0.12));
        eye = length(f - vec2(-0.16, 0.025)) - 0.018;
      } else if (k == 9) {
        // a shrimp's curl, with its long feelers
        vec2 f = c - vec2(0.0, 0.06);
        float a = atan(f.y, f.x), w = 0.075 * smoothstep(-2.9, 0.6, a) * smoothstep(3.0, 1.9, a);
        pic = abs(length(f) - 0.17) - w;
        pic = min(pic, min(grRod(f, vec2(-0.15, 0.1), vec2(-0.34, 0.2)), grRod(f, vec2(-0.15, 0.1), vec2(-0.37, 0.1))) - 0.009);
        eye = length(f - vec2(-0.1, 0.16)) - 0.016;
      } else if (k == 10) {
        vec2 f = abs(c - vec2(0.0, 0.07));
        pic = min(max(f.x - 0.055, f.y - 0.17), max(f.x - 0.17, f.y - 0.055));
      } else {
        // a drop: round below, drawn up to a point
        vec2 f = c - vec2(0.0, 0.02);
        float up = clamp(f.y / 0.27, 0.0, 1.0);
        pic = f.y > 0.0 ? abs(f.x) - 0.115 * (1.0 - up) * (1.0 + 0.5 * up) : length(f) - 0.115;
        pic = max(pic, f.y - 0.27);
        eye = max(abs(length(f) - 0.07) - 0.01, max(f.x + 0.01, f.y - 0.01));
      }
      col = mix(col, k < 10 ? (k == 9 ? vec3(0.95, 0.5, 0.32) : vec3(0.95, 0.62, 0.12)) : hot, 1.0 - smoothstep(-e * 0.5, e, pic));
      col = mix(col, k == 11 ? paper : vec3(0.02), 1.0 - smoothstep(-e * 0.5, e, eye));
      // small print, in words, at each side and along the foot
      float row = q.y * 17.0, word = step(0.27, sdHash(vec3(floor(q.x * 74.0), floor(row), float(k))));
      float at = max(step(0.27, abs(q.x - 0.5)) * step(abs(q.x - 0.5), 0.46) * step(0.38, q.y) * step(q.y, 0.8), step(abs(q.x - 0.5), 0.15) * step(0.17, q.y) * step(q.y, 0.29) * step(9.5, float(k)));
      col = mix(col, k < 10 ? paper : vec3(0.06, 0.09, 0.1), step(abs(fract(row) - 0.5), 0.2) * word * at * 0.75 * mid);
    } else {
      float row = q.y * 9.0, word = step(0.3, sdHash(vec3(floor(q.x * 44.0), floor(row), own * 5.0)));
      float ink = step(abs(fract(row) - 0.5), 0.2) * word * step(0.07, q.x) * step(q.x, 0.93) * step(0.5, row) * step(row, 8.5);
      col = mix(col, vec3(0.7), ink * 0.4 * mid);
    }
  } else if (kind < 10.5) {
    grLit = vGear.z;
    grRough = 0.3;
  } else if (kind < 11.5) {
    // strips glued side by side, each crossed by its own nodes
    float strip = floor(vGear.y / 0.19), f = fract(vGear.y / 0.19), s = sdHash(vec3(strip, 3.1, 1.7));
    float grain = sdNoise(vec3(vGear.x * 1.3, vGear.y * 70.0, s * 9.0)).x * 0.6 + sdNoise(vec3(vGear.x * 3.0, vGear.y * 190.0, s * 7.0)).x * 0.4;
    float node = abs(fract(vGear.x / 1.7 + s * 5.0) - 0.5) * 1.7;
    col *= (0.82 + 0.26 * s) * (0.84 + 0.3 * grain);
    col *= 1.0 - 0.35 * grLine(node + 0.01 * (grain - 0.5), 0.014, px) - 0.12 * smoothstep(0.07, 0.0, node);
    col *= 1.0 - 0.45 * grLine(min(f, 1.0 - f) * 0.19, 0.004, px);
    grH = grain * 0.0008 * near;
    grRough = 0.45;
    grShine = 0.5;
  } else {
    float spark = pow(sdHash(floor(p * 260.0)), 9.0);
    col *= 0.86 + 0.2 * fine.x + 0.8 * spark * near;
    grRough = 0.3;
  }
  diffuseColor.rgb = col;
}`;

const BUMP = /* glsl */ `
{
  vec3 crX = dFdx(-vViewPosition), crY = dFdy(-vViewPosition), crA = cross(crY, normal), crB = cross(normal, crX);
  float crDet = dot(crX, crA) * faceDirection;
  vec3 crG = sign(crDet) * (dFdx(grH) * crA + dFdy(grH) * crB);
  normal = normalize(abs(crDet) * normal - crG);
  roughnessFactor = grRough;
  metalnessFactor = grMetal * 0.55; // (there is no room to mirror: the rest of its light is added below)
  totalEmissiveRadiance += diffuseColor.rgb * grLit;
}`;

/** the way a ray leaves the surface, in the world, and how much the surface mirrors at that angle */
const MIRROR = /* glsl */ `
  vec3 gV = normalize(cameraPosition - vSdW), gN = inverseTransformDirection(normal, viewMatrix), gR = reflect(-gV, gN);
  float gC = saturate(dot(gN, gV));`;

/** the soft lights and the bright water above, mirrored in plastic, and all round in metal */
const SHINE = /* glsl */ `
{
  ${MIRROR}
  float gS = studio(vSdW, gR), gUp = smoothstep(0.0, 1.0, gR.y);
  outgoingLight += (1.0 - grMetal) * grShine * vec3(0.85, 0.95, 1.0) * (0.3 + 0.7 * uStudio) * (0.045 + 0.6 * pow(1.0 - gC, 4.0)) * (0.55 * gS + 0.22 * gUp);
  outgoingLight += grMetal * diffuseColor.rgb * vec3(0.9, 0.97, 1.0) * (0.35 + 0.65 * uStudio) * (0.1 + 0.28 * smoothstep(-0.7, 0.9, gR.y) + 0.75 * gS);
}
#include <opaque_fragment>`;

function common(shader: WebGLProgramParametersWithUniforms, pars: string) {
  shader.uniforms.uStudio = studioLight;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec4 aGear;\nvarying vec4 vGear;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGear = aGear;");
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${pars}`);
}

/** Add the skin to a material's shader. Call it after addDetail(shader, "gear", ...). */
export function addGear(shader: WebGLProgramParametersWithUniforms) {
  common(shader, PARS + OPAQUE);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <color_fragment>", `#include <color_fragment>\n${COLOR}`)
    .replace("#include <emissivemap_fragment>", `${BUMP}\n#include <emissivemap_fragment>`)
    .replace("#include <opaque_fragment>", SHINE);
}

/** The clear parts: nearly nothing face on, more toward their outline and where you look along the sheet, with the lights
 *  mirrored on top. The material must blend premultiplied (see gearClearMat). */
export function addClear(shader: WebGLProgramParametersWithUniforms) {
  common(shader, PARS);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvec3 gGlint = vec3(0.0);")
    .replace("#include <opaque_fragment>", `{
      ${MIRROR}
      float gA = clamp(vGear.z + (1.0 - vGear.z) * 0.5 * pow(1.0 - gC, 2.2), 0.0, 1.0);
      float gF = 0.035 + 0.75 * pow(1.0 - gC, 5.0);
      gGlint = vec3(0.9, 0.97, 1.0) * (0.3 + 0.7 * uStudio) * gF * (studio(vSdW, gR) * 1.1 + 0.25 * smoothstep(0.0, 1.0, gR.y)) + reflectedLight.directSpecular * 0.6;
      outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
      diffuseColor.a = gA;
    }
    #include <opaque_fragment>`)
    .replace("#include <premultiplied_alpha_fragment>", "gl_FragColor.rgb = gl_FragColor.rgb * gl_FragColor.a + linearToOutputTexel(vec4(gGlint, 1.0)).rgb * smoothstep(0.0, 0.03, max(gGlint.r, gGlint.b));");
}
