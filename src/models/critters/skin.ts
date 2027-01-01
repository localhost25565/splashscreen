// What the lifelike critters (and the frog, axolotl and turtle, models/fish/rigs) are made of, worked out per pixel (no texture files): a shrimp's speckled, half-clear shell,
// one as clear as glass, a crab's hard, pitted one, a snail's glazed shell with its growth lines and painted stripes, soft
// mottled flesh, fine hair and wet black eyes. Markings (bands, dots, stripes, spots) are drawn here too, so their edges
// stay crisp however close the camera gets.
import { BufferAttribute, type BufferGeometry, Color, type Material, Vector2, Vector3, type WebGLProgramParametersWithUniforms } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fishFx } from "#models/fish/swimMaterial";
import { wetLight } from "#models/wet";
import { LIGHT_NET, netStrength, waterLine } from "#scene/surfaceDetail";

/**
 * aSkin.w: what a part is made of. x, y are its own coordinates, z how thin (chitin) or worn (shell) it is there; on soft
 * flesh, how thickly it is strewn with dark specks (above 0) or golden ones (below 0).
 */
export const CHITIN = 1, ZEBRA = 2, TIGER = 3, FLESH = 4, WET_EYE = 5;
/**
 * CLEAR: glass (z = how solid). CRUST: hard, limy shell (z = how rough). HAIR: a sheet of fine hairs (x counts them, y
 * runs from root to tip). CLEAR and HAIR need a see-through material (CritterParts.clear). FLUFF: soft fluff drawn on
 * balls inside each other (fuzz() in loft.ts), each letting through more than the last: x, y and w hold the way out from
 * the middle, z runs from the root to the tip.
 */
export const CLEAR = 6, CRUST = 7, HAIR = 8, FLUFF = 9;
/**
 * HIDE: skin set with fine grains (z 0 a frog's .. 1 a turtle's). SLIME: an axolotl's smooth, half-clear skin. SCUTE: a
 * turtle's shell (x, y its place seen from above, -1..1; z 0 the back, 1 the belly plate). IRIS: an eye (x, y from the
 * middle of the pupil out to its edge; z how wide the pupil is).
 */
export const HIDE = 10, SLIME = 11, SCUTE = 12, IRIS = 13;
/**
 * SPIRE: a coiled snail shell (coil.ts): x counts the whorls back from the lip, y runs across the whorl from the seam above
 * (0) to the base (1), z is how worn it is. SPIRAL says which markings it carries (CritterParts.pattern, with a number of
 * its own): bands along the whorl, a trumpet snail's flecks, an assassin snail's stripes, a bladder snail's spotted body
 * showing through, dark freckles, a hermit crab's old shell crusted over with pink algae.
 */
export const SPIRE = 14;
export const SPIRAL = { bands: 20, flecks: 21, stripes: 22, mantle: 23, freckles: 24, crust: 25 } as const;
/**
 * VALVE: the outside of a mussel's shell (mussel.ts): x runs out from the beak (0) to the edge (1), y along the edge from the
 * back of the hinge (0) round to its front end (1), z counts the winters it has lived. SHELLS says whose it is
 * (CritterParts.pattern, with how strongly green rays show). NACRE: the mother of pearl inside: x, y as above, z how pearly.
 */
export const VALVE = 15, NACRE = 16;
/**
 * BONY: a seahorse's skin over its rings of bone (x counts the rings, below 0 where there are none), with fine dark dots, a
 * few bigger ones and pale flecks (its `mark` color; CritterParts.pattern: any number, and how fine the dots are).
 * VEIL: a clear fin on fine rays (x counts the rays, y runs from its root (0) to its edge (1)).
 */
export const BONY = 17, VEIL = 18;
/**
 * ARMOR: a sea crustacean's hard, glossy shell, its color lying in fine clouds (z: how thickly it is set with pale raised
 * grains; from 0.5 up with dark pin dots between them, a reef lobster's). COMPOUND: a mantis shrimp's eye (x, y, z: the way
 * out from its middle): a band of bigger facets across it, and dark false pupils that always look back at you.
 */
export const ARMOR = 19, COMPOUND = 20;
/**
 * CEPH: an octopus' skin, all pigment cells and soft grains (x: 1 where it keeps its own pale color, on the suckers; z: how
 * far it has faded to a rough, sandy mottle). BAR_EYE: its eye, the pupil a dark bar (x across, y up, from the middle; z the
 * same as CEPH's).
 * PLATES: a bat star's back of small lapping plates, its patches (`mark`; CritterParts.pattern: any number, and how far they
 * spread) made of whole plates (x out along the arm, y across it, z the arm's number twice over, + 1 underneath). GRIT: a
 * sea star's skin, set with grains as fine as sand.
 */
export const CEPH = 21, BAR_EYE = 22, PLATES = 23, GRIT = 24;
/**
 * LEAVES: the outside of a pearl oyster's shell, grown in scaly leaves, each lapping over the next: x out from the beak (0) to
 * the edge (1), y round the edge (0..1), z how far across its leaf (0..1). Its rays are the `mark` color.
 */
export const LEAVES = 25;
export const SHELLS = { oval: 30, sail: 31 } as const;
/**
 * The markings an animal's MARKED parts carry (loft.ts), in its `mark` color: crystal shrimp bands, an amano's rows of
 * dots, a bamboo shrimp's stripes, a panther crab's spots, a crayfish's side stripes, marbling; and on soft skins specks,
 * freckles, blotches, a net of lines, saddles, big pied patches and a musk turtle's face stripes; a cleaner shrimp's red
 * back split by a white stripe, a mantis shrimp's leopard patches. aSkin.x is then how far
 * along the body a point is (+ MARKED), aSkin.y how high up its side (-1 belly .. 1 back).
 */
export const PATTERN = { none: 0, bands: 1, dots: 2, stripes: 3, spots: 4, rails: 5, marble: 6, specks: 7, freckles: 8, blotches: 9, net: 10, saddles: 11, pied: 12, face: 13, skunk: 14, leopard: 15 } as const;

/** say what parts are made of (z: see above) */
export function made<T extends BufferGeometry>(parts: T[], kind: number, z = 0): T[] {
  for (const g of parts) {
    if (g.getAttribute("aSkin")) continue;
    const n = g.getAttribute("position").count, a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([0, 0, z, kind], i * 4);
    g.setAttribute("aSkin", new BufferAttribute(a, 4));
  }
  return parts;
}

/**
 * Join parts into one indexed mesh: position, normal, color, what they are made of (aSkin), their joints (aJ) and, when a
 * part folds (hairFan), where its points go (aTo); bones, where they have them (fish/rigs/hide.ts). See-through animals are drawn in this order: insides first, shell last.
 */
export function fuse(parts: BufferGeometry[]): BufferGeometry {
  const folds = parts.some((g) => g.getAttribute("aTo"));
  for (const g of parts) {
    const n = g.getAttribute("position").count;
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "color", "aJ", "aSkin", "aTo", "skinIndex", "skinWeight"].includes(k)) g.deleteAttribute(k);
    for (const k of ["aJ", "aSkin"]) if (!g.getAttribute(k)) g.setAttribute(k, new BufferAttribute(new Float32Array(n * 4), 4));
    if (folds && !g.getAttribute("aTo")) g.setAttribute("aTo", new BufferAttribute(new Float32Array(n * 3), 3));
    if (!g.index) g.setIndex([...Array(n).keys()]);
  }
  const m = mergeGeometries(parts, false)!;
  for (const g of parts) g.dispose();
  return m;
}

const PARS = /* glsl */ `
varying vec4 vSkin;
varying vec3 vCr, vCrW, vCrX, vCrY, vCrZ;
uniform vec3 uMark, uPupil;
uniform vec2 uPattern; // which markings, and how fine
uniform vec3 uSeed; // moves the markings about, so no two animals carry the same
uniform float uNet, uWaterLine, uCrTime, uIll;
${LIGHT_NET}
float crHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float crNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(crHash(i), crHash(i + vec3(1, 0, 0)), f.x), mix(crHash(i + vec3(0, 1, 0)), crHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(crHash(i + vec3(0, 0, 1)), crHash(i + vec3(1, 0, 1)), f.x), mix(crHash(i + vec3(0, 1, 1)), crHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// the same kind of noise with its slope (yzw), smooth enough to be lit without creases between its cells
vec4 crBumps(vec3 x) {
  vec3 i = floor(x), f = fract(x), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = crHash(i), b = crHash(i + vec3(1, 0, 0)), c = crHash(i + vec3(0, 1, 0)), d = crHash(i + vec3(1, 1, 0));
  float e = crHash(i + vec3(0, 0, 1)), g = crHash(i + vec3(1, 0, 1)), h = crHash(i + vec3(0, 1, 1)), j = crHash(i + vec3(1, 1, 1));
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + h, k6 = a - b - e + g, k7 = b - a + c - d + e - g - h + j;
  return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z,
    du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y));
}
// inside [a, b], with an edge as soft as w
float crIn(float x, float a, float b, float w) { return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x)); }
// round blots scattered over space, each its own size: 1 in the middle of one, 0 outside
float crBlots(vec3 p, float least, float most, float soft) {
  vec3 i = floor(p), f = fract(p);
  float best = 0.0;
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) {
    vec3 o = vec3(float(a), float(b), float(c)), k = i + o;
    float h = crHash(k), r = mix(least, most, h);
    vec3 at = o + 0.18 + 0.64 * vec3(crHash(k + 17.0), crHash(k + 31.0), crHash(k + 53.0)) - f;
    best = max(best, 1.0 - smoothstep(r - soft, r + soft, length(at)));
  }
  return best;
}
// irregular cells: x = how near the middle of one (0) or its edge, y = how far to the border with the next
vec2 crCells(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  float d1 = 9.0, d2 = 9.0;
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) {
    vec3 o = vec3(float(a), float(b), float(c)), k = i + o;
    float d = length(o + 0.1 + 0.8 * vec3(crHash(k + 17.0), crHash(k + 31.0), crHash(k + 53.0)) - f);
    if (d < d1) { d2 = d1; d1 = d; } else d2 = min(d2, d);
  }
  return vec2(d1, d2 - d1);
}
// how much of the marking color lies here
float crMarks(float along, float up, float px) {
  // (uSeed moves the noise about, and its three chances set how each animal's markings turned out)
  vec3 own = vec3(crHash(uSeed + 1.0), crHash(uSeed + 2.0), crHash(uSeed + 3.0));
  float big = crNoise((vCr + uSeed) * 9.0 + 3.0) - 0.5, small = crNoise((vCr + uSeed) * 38.0 + 11.0) - 0.5, k = uPattern.x, r = 0.0;
  if (k < 1.5) {
    // broad bands round the body, narrower toward the belly, their edges a little ragged
    // No two are alike, as breeders grade them: from broad color with thin white to nearly all white with a colored head;
    // the edges straight or drawn out into a tiger's tooth, and the middle band whole, broken, or a round spot on the back
    float white = own.x, e = mix(0.04, 0.1, own.y), s = along + big * e + small * 0.026, t = mix(0.008, 0.05, own.z) * (1.0 - up), w = 0.004 + px;
    vec3 more = vec3(crHash(uSeed + 4.0), crHash(uSeed + 5.0), crHash(uSeed + 6.0));
    float tooth = (more.x - 0.35) * 0.1 * max(0.0, 1.0 - abs(up - 0.1) * 1.6);
    float h1 = mix(0.115, 0.04, white), h2 = mix(0.1, 0.045, white), h3 = mix(0.065, 0.035, more.y), c1 = 0.17 + (more.y - 0.5) * 0.05, c2 = -0.11 + (more.z - 0.5) * 0.05;
    float neck = crIn(s, c1 - h1 + t - tooth, c1 + h1 - t + tooth * 0.5, w) * (1.0 - step(0.88, white));
    float waist = crIn(s, c2 - h2 + t, c2 + h2 - t + tooth, w);
    if (white > 0.66) waist = 1.0 - smoothstep(0.85 - w * 8.0, 1.0 + w * 8.0, length(vec2((s - c2) / 0.065, (1.0 - up) / 0.62))); // the spot
    else if (more.z > 0.72) waist *= smoothstep(0.1 - w * 8.0, 0.14 + w * 8.0, abs(up - 0.35 + big * 0.5)); // broken by white
    float tail = crIn(s, -0.378 - h3 + t, -0.378 + h3 - t * 0.6, w) * step(white, 0.93);
    float face = crIn(s, mix(0.345, 0.27, more.x), 0.46, w) * smoothstep(-0.2, 0.5, up + big + white * 0.5);
    r = clamp(neck + waist + tail + face, 0.0, 1.0);
    // a few stray flecks in the white
    r = max(r, crBlots((vCr + uSeed) * 24.0, -0.5, mix(0.0, 0.3, more.y), 0.08 + px * 20.0) * 0.8);
  } else if (k < 2.5) {
    // rows of dots along the side, the lower ones drawn out into dashes
    float row = up * 4.2 + 0.4 + small * 0.25, id = floor(row);
    float gap = id < 0.5 ? 0.062 : 0.04, x = along / gap + crHash(vec3(id, 3.0, 7.0) + uSeed) * 5.0 + big * 0.5, n = floor(x), h = crHash(vec3(n, id, 5.0) + uSeed);
    vec2 d = vec2((fract(x) - 0.5) * gap / (id < 0.5 ? 0.019 : 0.0095), (fract(row) - 0.5 + (h - 0.5) * 0.3) / 0.27);
    float dot1 = 1.0 - smoothstep(0.62 - px * 40.0, 1.0 + px * 40.0, length(d) / (0.6 + 0.5 * h));
    r = dot1 * step(mix(0.05, 0.4, own.x), h) * smoothstep(-0.95, -0.75, up) * (1.0 - smoothstep(0.62, 0.8, up));
  } else if (k < 3.5) {
    // long dark stripes down the flank under a pale back, broken and slanting over the tail plates
    float v = up + big * 0.16 + small * 0.07 - 0.12 * sin(along * 38.0) * smoothstep(-0.02, -0.1, along), w = 0.02 + px * 6.0;
    vec3 f = (own - 0.5) * vec3(0.14, 0.12, 0.12), g = mix(vec3(0.45), vec3(1.15), own.zxy);
    float s = crIn(v, 0.52 + f.x, 0.8, w) + crIn(v, 0.12 - f.y, 0.27 + f.y, w) * g.x + crIn(v, -0.27 + f.z, -0.14 + f.x, w) * g.y + crIn(v, -0.62, -0.5 + f.y, w) * g.z;
    r = clamp(s, 0.0, 1.0) * (0.72 + 0.5 * crNoise((vCr + uSeed) * 21.0 + 5.0));
  } else if (k < 4.5) {
    // a leopard's spots: dark blots of every size, some run together
    vec3 o = (vCr + uSeed) * uPattern.y, q = o + (vec3(crNoise(o * 1.7), crNoise(o * 1.7 + 9.0), crNoise(o * 1.7 + 21.0)) - 0.5) * 0.75;
    float soft = 0.05 + px * uPattern.y * 0.8;
    r = max(crBlots(q, 0.2, 0.5, soft), crBlots(q * 2.1 + 5.0, -0.1, 0.36, soft * 1.7) * 0.85);
  } else if (k < 5.5) {
    // two dark rails down each side
    float v = up + big * 0.14 + small * 0.1, w = 0.035 + px * 6.0;
    r = clamp(crIn(v, 0.42, 0.74, w) + crIn(v, -0.34, -0.06, w) * 0.8 + crIn(v, 0.93, 0.985, w) * 0.5, 0.0, 1.0) * (0.75 + 0.45 * crNoise((vCr + uSeed) * 33.0));
  } else if (k < 6.5) {
    // marbling: patches that stream into each other
    vec3 q = (vCr + uSeed) * uPattern.y;
    float m = crNoise(q + big * 1.6) * 0.62 + crNoise(q * 2.3 + 7.0) * 0.38 + small * 0.12;
    r = smoothstep(0.49, 0.58 + px, m);
  } else {
    vec3 q = (vCr + uSeed) * uPattern.y;
    float soft = 0.07 + px * uPattern.y * 0.8, back = smoothstep(-0.65, 0.15, up + big * 0.4);
    if (k < 7.5) r = max(crBlots(q, 0.02, 0.42, soft), crBlots(q * 1.9 + 5.0, -0.3, 0.36, soft * 1.6) * 0.8) * back;
    else if (k < 8.5) {
      // freckles, crowded on the head and along the back
      float dense = max(smoothstep(0.2, 0.4, along), smoothstep(0.1, 0.8, up)) * (0.45 + 0.55 * smoothstep(-0.4, 0.1, along));
      r = crBlots(q, mix(-0.35, 0.16, dense), mix(0.18, 0.42, dense), soft) * smoothstep(-0.35, 0.2, up);
    } else if (k < 9.5) {
      float m = crNoise(q) * 0.58 + crNoise(q * 2.3 + 7.0) * 0.3 + crNoise(q * 6.1 + 3.0) * 0.12;
      r = smoothstep(0.5, 0.58 + px, m) * back * 0.88;
    } else if (k < 10.5) r = (1.0 - smoothstep(0.06, 0.2 + soft, crCells(q + small * 0.7).y)) * back * 0.9;
    else if (k < 11.5) r = smoothstep(0.05, 0.5, sin((along + big * 0.05 + uSeed.x) * 6.2832 * uPattern.y) + small * 0.5) * smoothstep(-0.4, 0.4, up + big * 0.8) * 0.88;
    else if (k < 12.5) r = smoothstep(0.5, 0.525 + px * uPattern.y, crNoise(q) * 0.78 + crNoise(q * 2.6 + 9.0) * 0.22) * smoothstep(-0.55, -0.1, up + big * 0.5);
    else {
      // two pale lines from the snout, over and under the eye, down the neck, a little broken
      float v = up + big * 0.05 + small * 0.09, t = smoothstep(0.93, 0.6, along), w = 0.02 + px * 9.0;
      float a1 = mix(0.62, 0.36, t), a2 = mix(0.05, -0.36, t), w1 = mix(0.07, 0.045, t);
      r = max(crIn(v, a1 - w1, a1 + w1, w), crIn(v, a2 - w1, a2 + w1, w)) * smoothstep(0.52, 0.74, along + big * 0.1) * smoothstep(0.985, 0.965, along);
    }
  }
  return r;
}`;

/** a cleaner shrimp's stripes and a peacock mantis shrimp's net (PATTERN.skunk, leopard), and everyone else's markings */
const SEA_MARKS = /* glsl */ `if (vSkin.x > 5.0 && uPattern.x > 13.5 && uPattern.x < 15.5) {
  float along = vSkin.x - 10.0, up = vSkin.y, wob = crNoise(vCr * 30.0 + 4.0) - 0.5;
  if (uPattern.x < 14.5) {
    // a cleaner shrimp's back: one white stripe down the middle, a scarlet band each side, a fine white line below it
    float a = acos(clamp(up, -1.0, 1.0)) + wob * 0.03, w = 0.012 + fwidth(a) * 0.7, low = uPattern.y * (0.98 - 0.1 * smoothstep(-0.2, -0.5, along));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.9, 0.84), 1.0 - smoothstep(low + 0.1 - w, low + 0.1 + w, a));
    crMark = crIn(a, 0.17, low, w);
  } else {
    // a peacock mantis shrimp's shoulders: dark brown patches in a pale net, on the sides at the front
    vec2 c = crCells((vCr + uSeed + wob * 0.012) * uPattern.y);
    float here = smoothstep(0.17, 0.24, along + wob * 0.05) * smoothstep(0.86, 0.62, up) * smoothstep(-0.75, -0.5, up), e = 0.03 + crPx * uPattern.y * 0.7;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.82, 0.68), here * 0.9);
    crMark = here * smoothstep(0.16 - e, 0.16 + e, c.y);
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, uMark, crMark);
}
`;
const MARKS = /* glsl */ `if (vSkin.x > 5.0 && uPattern.x > 0.5 && crKind != 8.0 && crKind < 13.5) {
  crMark = crMarks(vSkin.x - 10.0, vSkin.y, crPx);
  diffuseColor.rgb = mix(diffuseColor.rgb, uMark, crMark);
}
`;

const COLOR = /* glsl */ `
float crKind = floor(vSkin.w + 0.5), crRough = 0.55, crWet = 0.0, crThin = 0.0, crLine = 0.0;
vec3 crSlope = vec3(0.0);
float crPx = length(fwidth(vCr)); // how much of the body one pixel covers: finer marks than that fade out
float crMark = 0.0, crSolid = 1.0, crFlesh = 0.0;
float crTall = 0.0; // how far the surface stands out here, in the body's own units
/*MARKS*/
if (crKind == 1.0) {
  // pigment lies in tiny spots under a clear shell: denser here, thinner there
  vec3 at = vCr + uSeed;
  float big = crNoise(at * 13.0), mid = crNoise(at.yzx * 61.0 + at.zxy * 23.0 + 7.0), fine = crNoise(at.zxy * 170.0 + at * 70.0);
  float fineK = 1.0 - smoothstep(0.004, 0.012, crPx), midK = 1.0 - smoothstep(0.014, 0.04, crPx);
  float dots = mix(0.5, fine, fineK) * 0.6 + mix(0.5, mid, midK) * 0.4;
  vec3 pale = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.4))) + diffuseColor.rgb * 0.45 + 0.04, 0.42);
  diffuseColor.rgb = mix(pale, diffuseColor.rgb * (0.8 + 0.3 * big), smoothstep(0.2, 0.56, dots + (big - 0.5) * 0.45 + (uSeed.x > 0.0 ? (crHash(uSeed + 7.0) - 0.5) * 0.22 : 0.0)));
  crSlope = (vec3(mid, crNoise(vCr * 46.0 + 19.0), crNoise(vCr * 46.0 + 31.0)) - 0.5) * 0.1 * midK;
  crRough = 0.34;
  crWet = 0.35;
  crThin = 0.35 + 0.65 * vSkin.z;
} else if (crKind == 2.0 || crKind == 3.0) {
  // a glazed shell: x counts the stripes round the spire, y runs from the spire (0) to the lip (1)
  float wob = crNoise(vCr * 7.0) - 0.5, wob2 = crNoise(vCr * 21.0 + 5.0) - 0.5;
  float x = vSkin.x + (crKind == 2.0 ? 0.16 * sin(vSkin.y * 15.0 + wob * 7.0) * smoothstep(0.1, 0.5, vSkin.y) + wob * 0.9 + wob2 * 0.22 : wob * 0.8 + 0.22 * sin(vSkin.y * 30.0));
  float fx = max(fwidth(x), 1e-4), d = abs(fract(x) - 0.5) * 2.0; // 1 in the middle of a dark stripe
  float wide = crKind == 2.0 ? 0.4 + wob2 * 0.4 : 0.78 - 0.55 * abs(sin(vSkin.y * 15.0 + wob * 6.0)) + wob2 * 0.2;
  float mark = smoothstep(wide - fx - 0.03, wide + fx + 0.03, d);
  mark = mix(mark, 1.0 - wide, smoothstep(0.5, 1.4, fx));
  // each year's growth leaves a hair-fine ridge along the lip
  float lines = crNoise(vec3(vSkin.x * 7.0, vSkin.y * 3.0, 1.0)), lk = 1.0 - smoothstep(0.12, 0.5, fwidth(vSkin.x) * 7.0);
  diffuseColor.rgb *= 0.84 + 0.3 * crNoise(vCr * 5.0 + 11.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, uMark * (0.8 + 0.5 * wob2), mark);
  diffuseColor.rgb *= mix(1.0, 0.82 + 0.3 * lines, lk);
  crLine = (lines - 0.5) * 0.5 * lk;
  // the oldest part, at the tip of the spire, is worn down to chalk
  float worn = smoothstep(0.3, 0.75, vSkin.z + wob * 0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.67, 0.56) * (0.8 + 0.4 * lines), worn * 0.8);
  crRough = mix(0.2, 0.7, worn);
  crWet = 0.75 * (1.0 - worn);
} else if (crKind == 4.0) {
  // soft, slimy flesh: mottled, with fine wrinkles
  // (turned off the axes and layered: straight on, the flat sole would show the noise's square cells)
  vec3 q = vec3(vCr.x * 0.6 + vCr.y * 0.64 + vCr.z * 0.48, vCr.y * 0.6 - vCr.x * 0.8, vCr.z * 0.88 - vCr.x * 0.29 - vCr.y * 0.38);
  float a = crNoise(q * 16.0), bk = 1.0 - smoothstep(0.008, 0.025, crPx);
  float b = 0.5 * crNoise(q * 34.0 + a * 1.5) + 0.32 * crNoise(q.zxy * 61.0 + 7.0) + 0.18 * crNoise(q.yzx * 118.0 + 3.0);
  diffuseColor.rgb *= 0.72 + 0.5 * a;
  diffuseColor.rgb *= mix(1.0, 0.78 + 0.4 * smoothstep(0.3, 0.68, b), bk);
  if (abs(vSkin.z) > 0.01) {
    float sp = crBlots(q * 30.0, -0.35, 0.4, 0.1) * (1.0 - smoothstep(0.008, 0.03, crPx)) * abs(vSkin.z);
    diffuseColor.rgb = mix(diffuseColor.rgb, vSkin.z > 0.0 ? diffuseColor.rgb * 0.22 : vec3(0.85, 0.36, 0.05), sp);
  }
  crSlope = (vec3(b, crNoise(q.yzx * 60.0 + 9.0), crNoise(q.zxy * 60.0 + 23.0)) - 0.5) * 0.17 * bk;
  crRough = 0.42;
  crWet = 0.18;
  crThin = 0.35;
} else if (crKind == 5.0) {
  crRough = 0.08;
  crWet = 1.0;
} else if (crKind == 6.0) {
  // glass: nearly nothing seen straight on, a bright rim edge-on (FINISH). A few specks of pigment lie in it
  float mid = crNoise(vCr * 34.0), fk = 1.0 - smoothstep(0.004, 0.014, crPx);
  float speck = crBlots(vCr * 46.0, -0.6, 0.24, 0.06) * fk;
  diffuseColor.rgb *= 0.86 + 0.28 * mid;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.07, 0.035), speck * 0.75);
  crSolid = clamp(vSkin.z * (0.8 + 0.4 * mid) + max(crMark * 0.85, speck * 0.5), 0.0, 1.0);
  crSlope = (vec3(mid, crNoise(vCr * 34.0 + 19.0), crNoise(vCr * 34.0 + 31.0)) - 0.5) * 0.06;
  crRough = 0.2;
  crWet = 0.6;
  crThin = 0.5;
} else if (crKind == 7.0) {
  // a hard, limy shell: mottled, set with fine grains and pits, wet over it all
  // (turned off the axes, so the noise's square cells don't line up with the body)
  vec3 q = vec3(vCr.x * 0.6 + vCr.y * 0.64 + vCr.z * 0.48, vCr.y * 0.6 - vCr.x * 0.8, vCr.z * 0.88 - vCr.x * 0.29 - vCr.y * 0.38);
  float big = crNoise(q * 7.0 + 2.0), mid = crNoise(q * 27.0 + big * 2.0);
  float mk = 1.0 - smoothstep(0.02, 0.06, crPx), fk = 1.0 - smoothstep(0.005, 0.016, crPx), rough = 0.35 + 0.65 * vSkin.z;
  vec4 grain = crBumps(q * 58.0);
  float fine = grain.x;
  diffuseColor.rgb *= (0.78 + 0.42 * big) * mix(1.0, 0.8 + 0.4 * mid, mk) * mix(1.0, 0.84 + 0.32 * fine, fk * rough);
  // the way the grain rises and falls, so it is lit as real bumps
  vec3 rise = grain.yzw;
  crSlope = vec3(rise.x * 0.6 - rise.y * 0.8 - rise.z * 0.29, rise.x * 0.64 + rise.y * 0.6 - rise.z * 0.38, rise.x * 0.48 + rise.z * 0.88) * 0.16 * fk * rough;
  crRough = 0.46 + 0.16 * mid;
  crWet = 0.2;
} else if (crKind == 8.0) {
  // hairs side by side, thinning toward their tips; from afar they run together into a soft veil
  float hx = max(fwidth(vSkin.x), 1e-4), d = abs(fract(vSkin.x) - 0.5), w = mix(0.3, 0.05, vSkin.y);
  float hair = 1.0 - smoothstep(w, w + max(0.06, hx), d);
  crSolid = mix(hair, 2.0 * w, smoothstep(0.35, 0.9, hx)) * (1.0 - smoothstep(0.82 + 0.17 * crHash(vec3(floor(vSkin.x), 1.0, 2.0)), 1.0, vSkin.y));
  crRough = 0.6;
  crThin = 0.9;
} else if (crKind == 9.0) {
  // tufts of down, tapering outward and curling a little
  vec3 d = normalize(vec3(vSkin.xy, (vSkin.w - 9.0) / 0.3));
  float bend = crNoise(d * 5.0) - 0.5, t = vSkin.z;
  vec3 q = d + vec3(bend, -bend * 0.6 - 0.12, 0.4 * bend) * t * t * 0.55;
  float down = crNoise(q * 27.0) * 0.6 + crNoise(q.yzx * 11.0 + 3.0) * 0.4;
  crSolid = step(0.14 + 0.56 * t * t, down);
  diffuseColor.rgb *= (0.7 + 0.6 * down) * (0.45 + 0.6 * t); // shaded deep between the tufts
  crRough = 0.9;
  crThin = 0.8;
} else if (crKind == 10.0) {
  // skin set with grains: a frog's, with a pimple here and there, or a turtle's, tight and leathery
  vec3 q = vec3(vCr.x * 0.6 + vCr.y * 0.64 + vCr.z * 0.48, vCr.y * 0.6 - vCr.x * 0.8, vCr.z * 0.88 - vCr.x * 0.29 - vCr.y * 0.38);
  float f = mix(66.0, 88.0, vSkin.z), k = 1.0 - smoothstep(0.35 / f, 1.1 / f, crPx), k2 = 1.0 - smoothstep(0.8 / f, 2.6 / f, crPx);
  vec4 g = crBumps(q * f), g2 = crBumps(q * f * 0.41 + 7.0);
  float pimple = crBlots(q * 17.0, -0.35, 0.24, 0.12) * (1.0 - vSkin.z) * k2;
  diffuseColor.rgb *= 0.8 + 0.4 * crNoise(vCr * 7.0 + 2.0);
  diffuseColor.rgb *= mix(1.0, 0.76 + 0.44 * g.x, k * 0.8) * mix(1.0, 0.85 + 0.3 * g2.x, k2) * (1.0 + 0.25 * pimple);
  vec3 rise = g.yzw * 0.13 * k + g2.yzw * 0.1 * k2;
  crSlope = vec3(rise.x * 0.6 - rise.y * 0.8 - rise.z * 0.29, rise.x * 0.64 + rise.y * 0.6 - rise.z * 0.38, rise.x * 0.48 + rise.z * 0.88);
  crTall = pimple * 0.006;
  crRough = 0.46 + 0.1 * g2.x;
  crWet = mix(0.4, 0.2, vSkin.z);
  crThin = 0.2;
  crFlesh = 0.6;
} else if (crKind == 11.0) {
  // smooth and slimy, the light soaking in: only faint clouds of pigment and the tiny mouths of slime glands
  float a = crNoise(vCr * 15.0), k = 1.0 - smoothstep(0.004, 0.012, crPx);
  vec4 g = crBumps(vCr * 74.0);
  float pore = crBlots(vCr.zxy * 88.0, -0.7, 0.2, 0.1) * k;
  diffuseColor.rgb *= 0.9 + 0.2 * a;
  // dark skin is a mass of fine pigment cells, crowded here and thin there; pale skin has next to none
  float dark = 1.0 - smoothstep(0.05, 0.5, dot(diffuseColor.rgb, vec3(0.33))), k2 = 1.0 - smoothstep(0.008, 0.03, crPx);
  float grains = crNoise(vCr * 41.0 + a) * 0.45 + crNoise(vCr.yzx * 97.0 + 5.0) * 0.55;
  diffuseColor.rgb *= mix(1.0, 0.5 + 1.0 * grains, k2 * mix(0.14, 0.85, dark));
  diffuseColor.rgb *= mix(1.0, 0.94 + 0.12 * g.x, k) * (1.0 - 0.16 * pore);
  crSlope = g.yzw * 0.035 * k;
  crRough = mix(0.32, 0.46, dark);
  crWet = mix(0.55, 0.36, dark);
  crThin = 0.22 + 0.7 * vSkin.z;
  crFlesh = 1.0;
} else if (crKind == 12.0) {
  // horny plates, each grown ring by ring from its middle: five down the back, four each side, small ones round the rim
  vec2 p = vSkin.xy;
  float rho = length(p), edge = 9.0, rk = 1.0 - smoothstep(0.004, 0.012, crPx), wob = crNoise(vCr * 9.0) - 0.5;
  p += wob * 0.03;
  if (vSkin.z > 0.5) {
    edge = abs(p.x);
    for (int i = 0; i < 5; i++) edge = min(edge, abs(p.y - 0.66 + 0.31 * float(i)));
  } else if (rho > 0.86) {
    float a = atan(p.x, p.y) * 24.0 / 6.2832;
    edge = min(rho - 0.86, (0.5 - abs(fract(a) - 0.5)) * 0.26 * rho);
  } else {
    vec2 q = vec2(abs(p.x), p.y), at = vec2(0.0);
    float best = 9.0;
    for (int i = 0; i < 9; i++) {
      vec2 c = i < 5 ? vec2(0.0, 0.78 - 0.39 * float(i)) : vec2(0.62, 0.585 - 0.39 * float(i - 5));
      float d = length(q - c);
      if (d < best) { best = d; at = c; }
    }
    edge = 0.86 - rho;
    for (int i = 0; i < 9; i++) {
      vec2 c = i < 5 ? vec2(0.0, 0.78 - 0.39 * float(i)) : vec2(0.62, 0.585 - 0.39 * float(i - 5)), n = c - at;
      if (dot(n, n) > 1e-4) edge = min(edge, dot((c + at) * 0.5 - q, normalize(n)));
    }
  }
  // a year's ring here and there, uneven and worn away toward the middle; the seams between the plates are fine grooves
  float count = edge * 24.0 + wob * 1.6 + crNoise(vCr * 31.0) * 0.5, year = abs(fract(count) - 0.5) * 2.0, few = smoothstep(0.25, 0.75, crNoise(vec3(floor(count) * 3.7, vCr.xz * 5.0)));
  float rings = smoothstep(0.2, 1.0, year) * few * (1.0 - smoothstep(0.02, 0.24, edge)) * rk, seam = 1.0 - smoothstep(0.002, 0.013 + crPx, edge);
  float grit = crNoise(vCr * 90.0), stain = crNoise(vCr * 6.0 + 4.0) * 0.6 + crNoise(vCr * 17.0) * 0.4;
  diffuseColor.rgb *= 0.72 + 0.6 * stain;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.86, 0.5), smoothstep(0.5, 0.8, stain) * 0.45 * (1.0 - vSkin.z)); // a film of algae
  float rays = crNoise(vec3(vCr.x * 14.0, vCr.y * 14.0, vCr.z * 14.0) + wob * 3.0);
  diffuseColor.rgb *= (0.8 + 0.4 * rays) * (1.0 - 0.3 * rings) * mix(1.0, 0.84 + 0.32 * grit, rk) * (1.0 - 0.6 * seam);
  vec4 worn2 = crBumps(vCr * 26.0);
  crSlope = worn2.yzw * 0.045;
  crTall = -0.003 * (1.0 - smoothstep(0.0, 0.03, edge));
  crRough = 0.42 + 0.2 * grit;
  crWet = 0.3;
} else if (crKind == 13.0) {
  // an eye: a dark pupil in a ring of gold-flecked iris, under one wet dome
  float r = length(vSkin.xy), a = atan(vSkin.y, vSkin.x), ew = 0.03 + fwidth(r);
  float fleck = crNoise(vec3(cos(a) * 5.0, sin(a) * 5.0, r * 9.0));
  float pupil = 1.0 - smoothstep(vSkin.z - ew, vSkin.z + ew, r), ring = crIn(r, vSkin.z + 0.02, vSkin.z + 0.1, ew);
  diffuseColor.rgb *= 0.55 + 0.8 * fleck;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.8 + 0.06, ring * 0.6);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.12, smoothstep(0.78, 0.98, r));
  diffuseColor.rgb = mix(diffuseColor.rgb, uPupil, pupil);
  crRough = 0.07;
  crWet = 1.0;
} else if (crKind == 14.0) {
  // a coiled shell, built up line by line at the lip
  float k = vSkin.x, v = vSkin.y, p = uPattern.x, big = crNoise(vCr * 5.0 + 3.0) - 0.5, mid = crNoise(vCr * 19.0 + 5.0) - 0.5;
  float fk = max(fwidth(k), 1e-5), fv = max(fwidth(v), 1e-5), mark = 0.0, thin = 0.0;
  float lk = 1.0 - smoothstep(0.15, 0.6, fk * 110.0), lk2 = 1.0 - smoothstep(0.2, 0.8, fk * 34.0);
  float fine = crNoise(vec3(k * 110.0, v * 2.5, 1.0)), wide = crNoise(vec3(k * 34.0, v * 1.4, 4.0));
  float rest = smoothstep(0.76, 0.86, crNoise(vec3(k * 17.0, 0.5, 8.0))) * (1.0 - smoothstep(0.1, 0.4, fk * 17.0)); // where it stopped growing for a while
  if (p < 19.5) {}
  else if (p < 20.5) {
    // bands of every width along the whorl, the way the snail laid down its color
    float s = crNoise(vec3(v * 12.0 + big * 0.22, 2.0, 6.0)) * 0.7 + crNoise(vec3(v * 29.0 + big * 0.3, 9.0, 1.0)) * 0.3;
    mark = smoothstep(0.42, 0.58 + fv * 10.0, s) * uPattern.y * (0.75 + 0.5 * wide);
  } else if (p < 21.5) {
    // rusty flecks in rows between fine grooves, and a few that run together down the whorl
    float row = v * 9.0 + mid * 0.25, gk = 1.0 - smoothstep(0.05, 0.22, fv * 9.0), at = k * 11.0 + big * 2.0 + v * 1.4;
    float flame = crNoise(vec3(at, v * 2.2, 2.0)) * 0.62 + crNoise(vec3(at * 2.7, v * 7.0, 5.0)) * 0.38;
    mark = smoothstep(0.5, 0.66 + fk * 8.0, flame) * mix(0.8, 0.45 + 0.6 * (1.0 - smoothstep(0.2, 0.42, abs(fract(row) - 0.5))), gk) * 0.9;
    diffuseColor.rgb *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, 0.2, abs(fract(row + 0.5) - 0.5))) * (1.0 - smoothstep(0.1, 0.5, fv * 9.0));
    crTall = 0.0022 * exp(-0.26 * k) * smoothstep(0.0, 0.4, abs(fract(row + 0.5) - 0.5)) * gk;
  } else if (p < 22.5) {
    // a dark stripe low on each whorl and another at the base, with yellow between
    float s = v + mid * 0.05 + big * 0.05, w = 0.012 + fv;
    mark = max(crIn(s, 0.36, 0.6, w), crIn(s, 0.77, 1.2, w)) * (0.82 + 0.3 * wide);
  } else if (p < 23.5) {
    // the body whorl is so thin that the snail's dark, gold-spotted back shows through it; the spire is plain horn
    vec3 q = vCr * uPattern.y;
    q += (vec3(crNoise(q * 1.6), crNoise(q * 1.6 + 9.0), crNoise(q * 1.6 + 21.0)) - 0.5) * 0.6;
    float spots = max(crBlots(q, 0.2, 0.56, 0.1), crBlots(q * 1.9 + 7.0, -0.1, 0.42, 0.13) * 0.8);
    mark = (1.0 - spots * 0.92) * (1.0 - smoothstep(0.55, 0.95, k + big * 0.35)) * smoothstep(0.0, 0.05, k + mid * 0.05) * 0.93;
    thin = 0.35;
  } else if (p > 24.5) {
    // empty for years: pink coralline algae grows over it in lumpy sheets, a green film in the hollows
    vec3 q = vec3(vCr.x * 0.6 + vCr.y * 0.64 + vCr.z * 0.48, vCr.y * 0.6 - vCr.x * 0.8, vCr.z * 0.88 - vCr.x * 0.29 - vCr.y * 0.38);
    vec4 lump = crBumps(q * 34.0);
    float grit = crNoise(q * 95.0 + 7.0), pk = 1.0 - smoothstep(0.006, 0.02, crPx);
    float sheet = crNoise(q * 6.5 + big * 1.5) * 0.52 + crNoise(q * 15.0 + 5.0) * 0.3 + crNoise(q * 37.0 + 2.0) * 0.18, on = smoothstep(0.48, 0.54, sheet), rim = smoothstep(0.44, 0.49, sheet) * (1.0 - smoothstep(0.52, 0.58, sheet));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.13, 0.05), smoothstep(0.45, 0.75, crNoise(q * 9.0 + 11.0)) * 0.4);
    diffuseColor.rgb *= mix(1.0, 0.72 + 0.3 * lump.x + 0.26 * grit, pk);
    mark = on * (0.6 + 0.2 * lump.x + 0.2 * grit);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.6, 0.56), rim * 0.35);
    crTall = 0.0045 * smoothstep(0.42, 0.62, sheet) * pk;
    vec3 rise = lump.yzw * (0.05 + 0.14 * on) * pk;
    crSlope = vec3(rise.x * 0.6 - rise.y * 0.8 - rise.z * 0.29, rise.x * 0.64 + rise.y * 0.6 - rise.z * 0.38, rise.x * 0.48 + rise.z * 0.88);
  } else {
    mark = crBlots(vCr * uPattern.y, -0.3, 0.4, 0.09) * 0.6 * (1.0 - smoothstep(0.7, 1.3, k + big * 0.5));
    thin = 0.3;
  }
  diffuseColor.rgb *= 0.88 + 0.26 * crNoise(vCr * 4.0 + 11.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, uMark * (0.85 + 0.4 * wide), clamp(mark, 0.0, 1.0));
  diffuseColor.rgb *= mix(1.0, 0.8 + 0.38 * fine, lk) * mix(1.0, 0.84 + 0.3 * wide, lk2) * (1.0 - 0.3 * rest) * (0.66 + 0.34 * smoothstep(0.0, 0.07, v));
  crLine = ((fine - 0.5) * 0.35 * lk + (wide - 0.5) * 0.22 * lk2);
  // the tip is the oldest part, worn down to chalk
  float worn = smoothstep(0.25, 0.75, vSkin.z + big * 0.7 + mid * 0.4) * step(0.001, vSkin.z);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.58, 0.5) * (0.75 + 0.5 * fine), worn * 0.8);
  crTall -= 0.004 * worn * crNoise(vCr * 60.0);
  crRough = mix(p > 24.5 ? 0.62 : 0.27, 0.75, worn);
  crWet = (p > 24.5 ? 0.22 : 0.6) * (1.0 - worn);
  crThin = thin;
} else if (crKind == 15.0) {
  // half a mussel's shell under its horny skin, grown line by line at the edge
  float g = vSkin.x, v = vSkin.y, sail = step(30.5, uPattern.x);
  vec3 p = vCr + uSeed;
  float big = crNoise(p * 4.5) - 0.5, mid = crNoise(p * 17.0) - 0.5, fg = max(fwidth(g), 1e-5), fz = fwidth(vSkin.z);
  float lk = 1.0 - smoothstep(0.1, 0.42, fg * 150.0), lk2 = 1.0 - smoothstep(0.12, 0.5, fg * 47.0), pk = 1.0 - smoothstep(0.004, 0.014, crPx);
  float fine = crNoise(vec3(g * 150.0 + mid * 1.2, v * 9.0, uSeed.x)), wide = crNoise(vec3(g * 47.0 + mid * 0.5, v * 5.0, 4.0 + uSeed.y));
  float zone = crNoise(vec3(g * 12.0 + big * 0.35, v * 1.6, 8.0 + uSeed.x)) * 0.7 + crNoise(vec3(g * 27.0 + big * 0.5, v * 2.4, 1.0 + uSeed.y)) * 0.3;
  // it darkens toward the winter, stops, and starts again pale: a sharp dark line
  float w = vSkin.z + mid * 0.05, f = fract(w), rest = max(smoothstep(0.55, 1.0, f) * 0.5, 1.0 - smoothstep(0.0, 0.045 + fz, min(f, 1.0 - f))) * step(0.5, w) * (1.0 - smoothstep(0.35, 1.2, fz));
  // over the back slope the skin is thick and comes off in flakes
  float slope = (1.0 - smoothstep(0.08, 0.3, v)) * smoothstep(0.25, 0.6, g);
  float rays = smoothstep(0.42, 0.72, crNoise(vec3(v * 74.0 + big * 0.8, g * 1.3, 3.0 + uSeed.y)) * 0.65 + crNoise(vec3(v * 190.0 + big, g * 1.7, 6.0)) * 0.35) * uPattern.y * smoothstep(0.12, 0.35, g);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.68, 0.36), rays * 0.75);
  diffuseColor.rgb *= 0.84 + 0.34 * crNoise(p * 6.0 + 11.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, uMark * (0.8 + 0.5 * wide), clamp(rest * 0.72 + smoothstep(0.52, 0.68, zone) * mix(0.55, 0.45, sail), 0.0, 0.92));
  diffuseColor.rgb *= mix(1.0, 0.7 + 0.6 * fine, lk * mix(0.7, 1.0, max(sail, slope))) * mix(1.0, 0.72 + 0.56 * wide, lk2 * 0.8);
  float flake = smoothstep(0.55, 0.75, crNoise(p * 24.0) * 0.6 + crNoise(p * 62.0) * 0.4) * slope * pk;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + vec3(0.02, 0.015, 0.008), flake * 0.55);
  crLine = ((fine - 0.5) * 0.34 * lk + (wide - 0.5) * 0.3 * lk2) * (1.0 + 0.35 * sail);
  // the beak is the oldest part: its skin is gone and the shell itself eaten into, right down to the lime
  float edge0 = mix(0.21, 0.27, sail) + big * 0.3 + mid * 0.17 + 0.09 * (crNoise(p * 52.0) - 0.5) * pk, worn = 1.0 - smoothstep(edge0 - 0.012 - fg, edge0 + 0.012 + fg, g);
  float chips = crBlots(p * 13.0, -0.62, 0.3, 0.05) * (1.0 - smoothstep(edge0 + 0.04, edge0 + 0.2, g)) * mix(0.35, 1.0, sail) * smoothstep(0.46, 0.6, crNoise(p * 5.0 + 7.0));
  worn = max(worn, chips);
  float lime = crNoise(vec3(g * 60.0 + mid, v * 3.0, 5.0)), pit = crNoise(p * 58.0);
  vec3 chalk = mix(vec3(0.43, 0.37, 0.28), vec3(0.7, 0.66, 0.58), max(sail, smoothstep(0.1, 0.45, mid + big + 0.2))) * mix(vec3(1.0), vec3(0.78, 0.66, 0.52), smoothstep(0.5, 0.75, crNoise(p * 9.0 + 3.0) * 0.6 + lime * 0.4) * 0.7) * (0.56 + 0.6 * lime) * mix(1.0, 0.75 + 0.5 * pit, pk);
  diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.35 * (1.0 - smoothstep(edge0, edge0 + 0.05, g))), chalk, worn * mix(0.82, 0.95, sail));
  crTall = 0.0011 * (fine - 0.5) * lk + 0.0016 * (wide - 0.5) * lk2 - 0.0016 * exp(-pow(min(f, 1.0 - f) / (0.13 + 1.5 * fz), 2.0)) * step(0.5, w) * lk2 - 0.003 * worn + 0.0011 * worn * pit * pk + 0.0007 * flake;
  crRough = mix(mix(0.33, 0.5, sail) + 0.22 * slope + 0.12 * fine * lk, 0.78, worn);
  crWet = mix(0.5, 0.36, sail) * (1.0 - worn) * (1.0 - 0.5 * slope);
} else if (crKind == 16.0) {
  // mother of pearl: thin sheets of lime that split the light, so its colors wander as you look from another side
  float face = abs(dot(normalize(vNormal), normalize(vViewPosition))), n = crNoise(vCr * 5.0 + uSeed) * 0.9 + crNoise(vCr * 14.0) * 0.25;
  vec3 film = 0.5 + 0.5 * cos(6.2832 * (face * 1.5 + n + vSkin.x * 1.6 + vec3(0.0, 0.33, 0.67)));
  float lines = crNoise(vec3(vSkin.x * 90.0, vSkin.y * 5.0, 2.0)), nk = 1.0 - smoothstep(0.2, 0.8, fwidth(vSkin.x) * 90.0);
  diffuseColor.rgb *= mix(vec3(1.0), 0.8 + 0.4 * film, 0.4 * vSkin.z * smoothstep(0.3, 0.9, vSkin.x)) * mix(1.0, 0.6, vSkin.z) * mix(1.0, 0.95 + 0.1 * lines, nk);
  crLine = (lines - 0.5) * 0.05 * nk;
  crRough = mix(0.6, 0.24, vSkin.z);
  crWet = 0.75 * vSkin.z;
  crThin = 0.15;
} else if (crKind == 17.0) {
  // skin drawn tight over rings of bone: a fine groove between each two, dots of every size, a few pale flecks
  vec3 q = vec3(vCr.x * 0.6 + vCr.y * 0.64 + vCr.z * 0.48, vCr.y * 0.6 - vCr.x * 0.8, vCr.z * 0.88 - vCr.x * 0.29 - vCr.y * 0.38);
  float rf = fwidth(vSkin.x), on = smoothstep(0.2, 0.9, vSkin.x) * (1.0 - smoothstep(0.12, 0.45, rf)), e = min(fract(vSkin.x), 1.0 - fract(vSkin.x));
  float seam = (1.0 - smoothstep(0.02, 0.12 + rf, e)) * on, k = 1.0 - smoothstep(0.0018, 0.0055, crPx), soft = 0.07 + crPx * uPattern.y * 0.8;
  vec4 g = crBumps(q * 210.0);
  vec3 p = (q + uSeed) * uPattern.y;
  float dots = max(crBlots(p, -0.35, 0.33, soft), crBlots(p * 0.5 + 5.0, -0.8, 0.34, soft * 0.6) * 0.9), pale = crBlots(q * 118.0 + 3.0, -0.75, 0.3, 0.1) * k;
  diffuseColor.rgb *= (0.84 + 0.32 * crNoise(q * 26.0 + uSeed)) * mix(1.0, 0.82 + 0.36 * g.x, k);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7 + 0.05, pale * 0.6);
  diffuseColor.rgb = mix(diffuseColor.rgb, uMark, dots * 0.78);
  diffuseColor.rgb *= 1.0 - 0.38 * seam;
  crSlope = g.yzw * 0.05 * k;
  crTall = -0.0014 * seam;
  crRough = 0.46;
  crWet = 0.34;
  crThin = 0.25;
  crFlesh = 0.4;
} else if (crKind == 18.0) {
  // a thin clear skin between fine rays, which run out past it a little
  float rx = max(fwidth(vSkin.x), 1e-4), d = abs(fract(vSkin.x) - 0.5), w = mix(0.13, 0.045, vSkin.y);
  float ray = mix(1.0 - smoothstep(w, w + max(0.05, rx), d), 2.0 * w, smoothstep(0.35, 0.9, rx)), edge = 1.0 - smoothstep(0.94, 0.97, vSkin.y);
  diffuseColor.rgb *= 0.85 + 0.3 * ray;
  crSolid = mix((0.3 + 0.3 * (1.0 - smoothstep(0.0, 0.35, vSkin.y))) * edge, 0.62, ray);
  crRough = 0.3;
  crWet = 0.4;
  crThin = 1.0;
} else if (crKind == 19.0) {
  // hard and glossy, its color in fine clouds; pale grains stand out of it, dark pin dots lie between
  vec3 q = vec3(vCr.x * 0.6 + vCr.y * 0.64 + vCr.z * 0.48, vCr.y * 0.6 - vCr.x * 0.8, vCr.z * 0.88 - vCr.x * 0.29 - vCr.y * 0.38);
  float big = crNoise(q * 8.0 + 2.0), mid = crNoise(q * 33.0 + big * 2.0), mk = 1.0 - smoothstep(0.012, 0.045, crPx), fk = 1.0 - smoothstep(0.005, 0.016, crPx);
  float fine = crNoise(q * 120.0) * 0.6 + crNoise(q.zxy * 210.0) * 0.4;
  diffuseColor.rgb *= (0.8 + 0.38 * big) * mix(1.0, 0.86 + 0.28 * mid, mk) * mix(1.0, 0.88 + 0.24 * fine, fk);
  if (vSkin.z > 0.01) {
    float grain = crBlots(q * (vSkin.z < 0.5 ? 58.0 : 40.0) + 3.0, mix(-1.1, -0.4, vSkin.z), 0.3, 0.13), pale = smoothstep(0.55, 0.8, grain), pins = crBlots(q * 58.0, -0.25, 0.34, 0.1) * fk * smoothstep(0.35, 0.6, vSkin.z);
    diffuseColor.rgb *= 1.0 - 0.45 * pins - 0.35 * smoothstep(0.05, 0.4, grain) * (1.0 - pale) * mk;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.82, 0.7), pale * mix(0.5, 0.92, mk));
    crTall = 0.0022 * smoothstep(0.1, 0.9, grain) * mk;
  }
  crSlope = (vec3(mid, crNoise(q * 46.0 + 19.0), crNoise(q * 46.0 + 31.0)) - 0.5) * 0.07 * mk;
  crRough = 0.3 + 0.08 * fine;
  crWet = 0.45;
  crThin = 0.18;
} else if (crKind == 20.0) {
  // thousands of facets, six rows of bigger ones across the middle; where they look straight at you, you see down into the dark
  vec3 d = normalize(vSkin.xyz), v = normalize(vViewPosition), at = vec3(dot(v, normalize(vCrX)), dot(v, normalize(vCrY)), dot(v, normalize(vCrZ)));
  float px = fwidth(d.y) + fwidth(d.x) + fwidth(d.z), side = d.x * at.z - d.z * at.x, near = dot(d.xz, at.xz), band = 1.0 - smoothstep(0.13, 0.13 + px, abs(d.y));
  vec2 f = vec2(atan(d.x, d.z) * 34.0, d.y * 38.0);
  f.x += 0.5 * mod(floor(f.y), 2.0);
  float cell = length(fract(f) - 0.5), ck = 1.0 - smoothstep(0.02, 0.06, px);
  diffuseColor.rgb *= mix(1.0, 1.12 - 0.45 * cell * cell * 2.0, ck);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.9, 0.82, 0.92) + 0.03, band);
  diffuseColor.rgb *= 1.0 - 0.6 * (crIn(abs(d.y), 0.125, 0.15, 0.008 + px * 0.6) + 0.7 * crIn(abs(d.y), -0.01, 0.012, 0.008 + px * 0.6));
  float dy = abs(d.y) - 0.42, pup = (1.0 - smoothstep(0.7, 1.0 + px, length(vec2(side / 0.085, dy / 0.2)))) + (1.0 - smoothstep(0.7, 1.0 + px, length(vec2(side / 0.07, d.y / 0.075))));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.012, 0.02), clamp(pup, 0.0, 1.0) * step(0.0, near));
  crRough = 0.16;
  crWet = 0.85;
} else if (crKind == 21.0) {
  // tiny sacks of pigment, crowded here and thin there, and soft pale grains; hiding, it goes sandy and its grains stand up
  vec3 q = vec3(vCr.x * 0.6 + vCr.y * 0.64 + vCr.z * 0.48, vCr.y * 0.6 - vCr.x * 0.8, vCr.z * 0.88 - vCr.x * 0.29 - vCr.y * 0.38);
  float own = vSkin.x, camo = vSkin.z, fk = 1.0 - smoothstep(0.003, 0.01, crPx), mk = 1.0 - smoothstep(0.009, 0.032, crPx);
  float big = crNoise(q * 12.0), mid = crNoise(q * 29.0 + big * 2.0), cells = crNoise(q * 150.0) * 0.6 + crNoise(q.zxy * 270.0) * 0.4;
  float grain = crBlots(q * 62.0, -0.1, 0.42, 0.2) * mk;
  vec3 plain = diffuseColor.rgb, c = plain * (0.62 + 0.6 * big) * mix(1.0, 0.72 + 0.56 * mid, mk) * mix(1.0, 0.55 + 0.9 * cells, fk);
  c = mix(c, c * 0.5 + vec3(0.42, 0.24, 0.12), grain * 0.42);
  float m = big * 0.5 + mid * 0.5;
  vec3 sand = mix(vec3(0.13, 0.085, 0.05), vec3(0.58, 0.46, 0.32), smoothstep(0.32, 0.66, m)) * mix(1.0, 0.65 + 0.7 * cells, fk);
  sand = mix(sand, vec3(0.75, 0.69, 0.58), smoothstep(0.62, 0.74, crNoise(q * 7.0 + 9.0) * 0.7 + mid * 0.3) * 0.55 + grain * 0.35);
  c = mix(c, sand, camo * 0.88);
  diffuseColor.rgb = mix(c, plain * (0.86 + 0.28 * mid), own);
  crTall = (1.0 - own) * (grain * (0.0007 + 0.0014 * camo) + camo * 0.0045 * smoothstep(0.45, 0.8, mid) * mk);
  crRough = 0.44;
  crWet = 0.38;
  crThin = 0.28;
  crFlesh = 0.85;
} else if (crKind == 22.0) {
  // a brassy eye under a clear dome, its pupil a level bar
  float r = length(vSkin.xy), a = atan(vSkin.y, vSkin.x), ew = 0.02 + fwidth(r);
  float fleck = crNoise(vec3(cos(a) * 7.0, sin(a) * 7.0, r * 11.0)) * 0.6 + crNoise(vCr * 260.0) * 0.4;
  float bar = length(vec2(max(0.0, abs(vSkin.x) - 0.3), vSkin.y - 0.03 + 0.12 * vSkin.x * vSkin.x));
  vec3 iris = mix(vec3(0.6, 0.35, 0.1), vec3(0.6, 0.56, 0.46), smoothstep(-0.1, 0.5, vSkin.y)) * (0.5 + 0.9 * fleck);
  iris = mix(iris, iris * 0.2, smoothstep(0.46, 0.6, r));
  iris = mix(iris, vec3(0.008), 1.0 - smoothstep(0.13 - ew, 0.13 + ew, bar));
  // the lid round it, dark at its rim, is skin
  vec3 lid = mix(diffuseColor.rgb, vec3(0.36, 0.28, 0.19), vSkin.z * 0.88) * (0.7 + 0.6 * crNoise(vCr * 120.0));
  float open = 1.0 - smoothstep(0.64 - ew, 0.64 + ew, r);
  diffuseColor.rgb = mix(lid * (0.25 + 0.75 * smoothstep(0.64, 0.76, r)), iris, open);
  crRough = mix(0.44, 0.09, open);
  crWet = mix(0.38, 1.0, open);
} else if (crKind == 23.0) {
  // rows of little plates, each lapping over the next like tiles
  float arm = floor(vSkin.z * 0.5 + 0.05), under = step(0.5, vSkin.z - arm * 2.0), wob = crNoise(vCr * 9.0 + 2.0) - 0.5, turn = arm * 1.25664 + 0.2;
  vec2 g = vec2(vSkin.y * 104.0 + wob * 1.6, vSkin.x * 88.0 + abs(vSkin.y) * mix(30.0, -52.0, under) + wob * 1.4) + 0.3 * vec2(crNoise(vCr * 70.0), crNoise(vCr * 70.0 + 9.0));
  g.y += 0.5 * mod(floor(g.x), 2.0);
  vec2 id = floor(g), f = fract(g) - 0.5;
  float k = 1.0 - smoothstep(0.003, 0.0105, crPx), d = length(f * vec2(1.0, 0.92)), h = crHash(vec3(id * 0.37, arm + 3.0)), dome = 1.0 - smoothstep(0.06, 0.56, d);
  // (each plate takes its color from where its middle is, the same on both sides of a seam)
  vec3 at = (vCr - vec3(cos(turn), 0.0, -sin(turn)) * f.x / 104.0 - vec3(sin(turn), 0.0, cos(turn)) * f.y / 88.0) * vec3(12.0, 0.0, 12.0) + uSeed;
  float mid = exp(-pow(length(vCr.xz) / 0.2, 2.0)) + 0.5 * exp(-pow(vSkin.y / 0.045, 2.0)), blot = crNoise(at) * 0.62 + crNoise(at * 2.3 + 7.0) * 0.38 + (h - 0.5) * 0.14 + mid * 0.16 + uPattern.y - 0.5;
  float patches = smoothstep(0.52, 0.56, blot) * (1.0 - under), grit = crNoise(vCr * 170.0);
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.72 + 0.4 * h + 0.24 * crNoise(vCr * 7.0)), uMark * (0.7 + 0.5 * h), patches);
  diffuseColor.rgb *= mix(1.0, 0.6 + 0.5 * smoothstep(0.64, 0.3, d), k) * mix(1.0, 0.8 + 0.4 * grit, k);
  crTall = (0.0013 * dome + 0.0004 * grit) * k;
  crRough = 0.55;
  crWet = mix(0.3, 0.22, under);
  crThin = 0.08;
} else if (crKind == 24.0) {
  // grains as fine as sand, packed side by side
  vec3 q = vec3(vCr.x * 0.6 + vCr.y * 0.64 + vCr.z * 0.48, vCr.y * 0.6 - vCr.x * 0.8, vCr.z * 0.88 - vCr.x * 0.29 - vCr.y * 0.38);
  float k = 1.0 - smoothstep(0.0025, 0.008, crPx), big = crNoise(q * 9.0), grain = crBlots(q * 190.0, 0.2, 0.5, 0.2);
  diffuseColor.rgb *= (0.8 + 0.4 * big) * mix(1.0, 0.66 + 0.5 * grain, k);
  crTall = 0.0011 * grain * k;
  crRough = 0.55;
  crWet = 0.24;
  crThin = 0.06;
} else if (crKind == 25.0) {
  // horny leaves of shell, rayed from the beak, fine growth lines across them, their edges thin and pale; old parts are worn,
  // chalky and overgrown
  float g = vSkin.x, v = vSkin.y, lap = vSkin.z;
  vec3 p = vCr + uSeed;
  float big = crNoise(p * 5.0) - 0.5, mid = crNoise(p * 21.0) - 0.5, fg = max(fwidth(g), 1e-5), lk = 1.0 - smoothstep(0.12, 0.5, fg * 170.0), pk = 1.0 - smoothstep(0.004, 0.014, crPx);
  float fine = crNoise(vec3(g * 170.0 + mid * 1.5, v * 30.0, uSeed.x)), wide = crNoise(vec3(g * 46.0 + mid, v * 12.0, uSeed.y + 4.0));
  float ray = crNoise(vec3(v * 27.0 + big * 0.9, g * 1.4, uSeed.y)) * 0.65 + crNoise(vec3(v * 74.0 + big, g * 2.2, 7.0)) * 0.35, on = smoothstep(0.12, 0.34, g);
  vec3 c = diffuseColor.rgb * (0.72 + 0.5 * wide) * (0.86 + 0.3 * crNoise(p * 8.0 + 5.0));
  c = mix(c, uMark * (0.75 + 0.6 * wide), smoothstep(0.52, 0.66, ray) * 0.75 * on);
  c = mix(c, c * 1.5 + vec3(0.05, 0.032, 0.016), smoothstep(0.42, 0.28, ray) * 0.75 * on);
  c *= mix(1.0, 0.76 + 0.48 * fine, lk) * mix(1.0, 0.5, exp(-pow(lap / 0.13, 2.0)) * on);
  c = mix(c, c * 1.35 + vec3(0.06, 0.042, 0.024), smoothstep(0.8, 1.0, lap) * 0.65 * on);
  // chalk on the beak, a film of algae and pink crusts here and there
  float worn = 1.0 - smoothstep(0.1, 0.3, g + big * 0.24 + mid * 0.16), moss = smoothstep(0.54, 0.7, crNoise(p * 6.5 + 3.0) * 0.6 + crNoise(p * 26.0) * 0.4), pink = smoothstep(0.6, 0.72, crNoise(p * 9.0 + 13.0) * 0.6 + crNoise(p * 24.0 + 4.0) * 0.25 + crNoise(p * 70.0) * 0.15);
  c = mix(c, vec3(0.42, 0.36, 0.27) * (0.65 + 0.7 * crNoise(p * 60.0)), worn * 0.8);
  c = mix(c, vec3(0.1, 0.11, 0.05) * (0.7 + 0.7 * crNoise(p * 90.0)), moss * 0.55);
  c = mix(c, vec3(0.32, 0.17, 0.16) * (0.65 + 0.7 * crNoise(p * 70.0)), pink * 0.5);
  diffuseColor.rgb = c;
  crLine = ((fine - 0.5) * 0.4 * lk + (wide - 0.5) * 0.3) * (1.0 - worn);
  crTall = 0.0012 * (fine - 0.5) * lk + (0.0012 * worn + 0.001 * pink) * crNoise(p * 60.0) * pk;
  crRough = mix(0.56, 0.8, max(worn, moss * 0.7));
  crWet = 0.32 * (1.0 - worn);
  crThin = 0.35 * smoothstep(0.85, 1.0, lap);`;
/** which kinds an animal is made of: its shader holds only these (see critterSkin) */
export function skinKinds(parts: (BufferGeometry | undefined)[]): number[] {
  const found = new Set<number>();
  for (const g of parts) {
    const a = g?.getAttribute("aSkin");
    for (let i = 0; a && i < a.count; i++) found.add(Math.floor(a.getW(i) + 0.5));
  }
  found.delete(0); // (plain parts)
  return [...found].sort((a, b) => a - b);
}
/** 0..1 how plainly the animal looks ill, for critterSkin; its pet sets it through the model's `uIll` (see FishUniforms) */
export const illOf = (m: Material): { value: number } => (m.userData.ill ??= { value: 0 });
type Pattern = readonly [number, number];
/** the markings a pattern needs drawn: none (spirals, rays and dots belong to their own kind), a sea animal's, or the others' */
const marksOf = ([p]: Pattern) => (p < 0.5 || p > 15.5 ? "" : p > 13.5 ? "sea" : "marks");
/** what a material's customProgramCacheKey must hold: animals with the same kinds and the same sort of markings share a shader */
export const skinKey = (kinds: readonly number[], pattern: Pattern = [0, 1]) => `Skin${kinds}${marksOf(pattern)}`;
/** the shader text for just these kinds: a long one takes a graphics driver many seconds to prepare */
function coat(kinds: readonly number[], pattern: Pattern) {
  const m = marksOf(pattern), marks = m === "sea" ? SEA_MARKS : m ? MARKS : "";
  const [head, ...branches] = COLOR.split(/\n(?=\} else if \(crKind == )/), of = (b: string) => [...b.slice(0, b.indexOf("{")).matchAll(/crKind == (\d+)/g)].map((m) => +m[1]);
  const kept = branches.filter((b) => of(b).some((k) => kinds.includes(k)));
  return [head.replace("/*MARKS*/", marks), ...kept, "}"].join("\n");
}

/** Illness. Skin and thin shells turn cloudy: milky patches of slime, fluffier in places, and a clear shrimp's flesh goes white.
 *  Hard shells get dark, eaten pits. The mother of pearl, eyes, hair and snail shells stay as they are. */
const ILL = /* glsl */ `
if (uIll > 0.001) {
  bool soft = crKind < 4.5 || crKind == 6.0 || crKind == 10.0 || crKind == 11.0 || crKind == 17.0 || crKind == 18.0 || crKind == 21.0;
  bool hard = crKind == 7.0 || crKind == 12.0 || crKind == 19.0;
  vec3 q = vCr + uSeed;
  float fine = crNoise(q * 130.0);
  if (soft && crKind > 0.5) {
    // small tufts like cotton wool, ragged at the edge, each with sore, reddened skin round it
    float tuft = crNoise(q * 19.0 + 31.0) * 0.6 + crNoise(q * 47.0 + 5.0) * 0.26 + fine * 0.14, from = 0.69 - 0.1 * uIll;
    float film = smoothstep(from, from + 0.07, tuft) * min(1.0, uIll * 1.6), sore = smoothstep(from - 0.09, from, tuft) * uIll;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.62, 0.55) + vec3(0.05, 0.0, 0.0), sore * 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))) * 0.5 + vec3(0.3, 0.31, 0.3), 0.22 * uIll);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.67, 0.63) * (0.62 + 0.6 * fine), film * 0.85);
    crSolid = max(crSolid, (0.25 + 0.6 * film) * uIll * step(crKind, 6.5));
    crRough = mix(crRough, 0.7, film);
    crWet *= 1.0 - 0.6 * film;
    crThin *= 1.0 - 0.7 * film;
  } else if (hard) {
    float pit = smoothstep(0.7 - 0.12 * uIll, 0.76 - 0.1 * uIll, crNoise(q * 15.0 + 3.0) * 0.7 + crNoise(q * 43.0) * 0.3) * uIll;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.035, 0.025) * (0.6 + 0.9 * fine), pit * 0.85);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))), 0.25 * uIll);
    crRough = mix(crRough, 0.9, max(pit, 0.4 * uIll));
    crWet *= 1.0 - 0.6 * uIll;
  }
}`;
/** see-through parts: glass is solid only at its rim and where it glints */
const FINISH = /* glsl */ `
#include <opaque_fragment>
if (crKind == 6.0) {
  float crRim = pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 2.0);
  vec3 crShine = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
  gl_FragColor.a = clamp(gl_FragColor.a * (crSolid + (1.0 - crSolid) * crRim * 0.6) + dot(crShine, vec3(0.33)) * 0.8, 0.0, 1.0);
} else if (crKind == 8.0 || crKind == 18.0) {
  gl_FragColor.a *= crSolid;
}`;

/**
 * Add these materials to a critter's shader. Call it from the material's onBeforeCompile, after its own changes. `kinds` is
 * what the animal is made of (skinKinds): the rest is left out, and the material's cache key must say so (skinKey). `seed`
 * moves its markings about; `ill`: illOf() of the material; `pupil` is the color of an IRIS eye's middle (an albino's is red).
 */
export function critterSkin(shader: WebGLProgramParametersWithUniforms, kinds: readonly number[], mark: Color, pattern: Pattern = [0, 1], seed = new Vector3(), pupil = new Color(0x050505), ill = { value: 0 }) {
  Object.assign(shader.uniforms, { uIll: ill, uMark: { value: mark }, uPattern: { value: new Vector2(...pattern) }, uSeed: { value: seed }, uPupil: { value: pupil }, uNet: netStrength, uWaterLine: waterLine, uCrTime: fishFx.time });
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec4 aSkin;\nvarying vec4 vSkin;\nvarying vec3 vCr, vCrW, vCrX, vCrY, vCrZ;")
    .replace("#include <project_vertex>", `#include <project_vertex>
      vSkin = aSkin;
      vCr = position;
      vCrW = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vCrX = normalMatrix * vec3(1.0, 0.0, 0.0);
      vCrY = normalMatrix * vec3(0.0, 1.0, 0.0);
      vCrZ = normalMatrix * vec3(0.0, 0.0, 1.0);`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${PARS}`)
    .replace("#include <color_fragment>", `#include <color_fragment>\n${coat(kinds, pattern)}\n${ILL}`)
    .replace("#include <alphatest_fragment>", "#include <alphatest_fragment>\nif (crKind > 7.5 && crSolid < 0.04) discard; // (between the hairs: leave what is behind them alone)")
    .replace("#include <opaque_fragment>", FINISH)
    .replace("#include <roughnessmap_fragment>", "float roughnessFactor = crRough;")
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      if (crKind > 0.5) {
        vec3 crG = vCrX * crSlope.x + vCrY * crSlope.y + vCrZ * crSlope.z;
        // growth lines: tilt across them, the way their count changes over the screen
        vec2 crD = vec2(dFdx(vSkin.x), dFdy(vSkin.x));
        crG += vec3(crD / max(length(crD), 1e-6), 0.0) * crLine;
        normal = normalize(normal - (crG - normal * dot(crG, normal)));
      }
      // whatever stands out (seams, growth rings, pimples) is lit by how its height changes over the screen
      vec2 crUp = vec2(dFdx(crTall), dFdy(crTall));
      if (dot(crUp, crUp) > 0.0) {
        vec3 crSx = dFdx(-vViewPosition), crSy = dFdy(-vViewPosition), crR1 = cross(crSy, normal), crR2 = cross(normal, crSx);
        float crDet = dot(crSx, crR1), crScale = (length(crSx) + length(crSy)) / max(1e-7, length(dFdx(vCr)) + length(dFdy(vCr)));
        normal = normalize(abs(crDet) * normal - sign(crDet) * crScale * (crUp.x * crR1 + crUp.y * crR2));
      }`)
    .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${wetLight({ gloss: "0.0", wet: "crWet", thin: "crThin", flesh: "crFlesh", world: "vCrW", time: "uCrTime" })}`);
}
