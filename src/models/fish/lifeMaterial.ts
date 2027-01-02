// The lifelike fish's skin, fins and eyes, worked out per pixel (no texture files): overlapping scales that each catch the
// light their own way, silvery flanks that mirror the water above and below, the gill cover, mouth and nostrils, clear
// fins held up by branching rays with sunlight coming through them, and eyes with a dark pupil under a wet dome.
// It belongs to the models, so it looks the same with the showcase look on or off; only the lights differ.
import { Color, DoubleSide, MeshStandardMaterial, Vector2, Vector3, Vector4 } from "three";
import { gfxUniforms } from "#graphics";
import { LIGHT_NET, netStrength, waterLine } from "#scene/surfaceDetail";
import type { LifeDesign } from "./anatomy";
import { wetLight } from "#models/wet";
import { fishFx, swimVertex, type FishUniforms } from "./swimMaterial";

const COMMON = /* glsl */ `
uniform float uRim, uGlowK, uShineK, uFxLight, uFxBlue, uGlowPass, uFxTime;
uniform float uTorn, uRegrown, uIll, uOwn, uSpot; // torn fins, new growth, illness, its own number, how big a white spot is
uniform float uSheen, uWeb, uScaleEdge, uHeadZ, uNet, uWaterLine;
uniform vec4 uGillArc;  // the gill cover's rear edge: middle z, y, radii back and up
uniform vec4 uMouth;    // corner z, y, lip height at the snout, snout z
uniform vec2 uNostril, uGaze;
uniform float uGape, uBreath;
varying float vInside; // 1: the flesh inside the mouth
uniform vec3 uGleam, uRimCol, uPupil;
uniform float uRimAmt, uGrain, uGillSlit, uBare, uFar;
uniform vec3 uScaly;    // how far out the fins are covered in scales, scales to a body length along and up
uniform vec3 uMark1, uMark2;
varying vec3 vObj, vAxisV, vDirV, vTail, vDown, vLfW;
varying float vAlpha, vMem, vGleam;
varying vec4 vSkin;
varying vec2 vMark;
${LIGHT_NET}
float lfHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float lfNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(lfHash(i), lfHash(i + vec2(1, 0)), f.x), mix(lfHash(i + vec2(0, 1)), lfHash(i + vec2(1, 1)), f.x), f.y);
}
// small rounded flecks, each with its own number: x = how near its middle (1) or edge (0), y = its number
vec2 lfFleck(vec2 p) {
  vec2 i = floor(p), f = fract(p), best = vec2(9.0), who = vec2(0.0);
  float d1 = 9.0, d2 = 9.0;
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
    vec2 o = vec2(float(a), float(b)), c = i + o;
    vec2 at = o + 0.15 + 0.7 * vec2(lfHash(c), lfHash(c + 41.0)) - f;
    float d = dot(at, at);
    if (d < d1) { d2 = d1; d1 = d; who = c; } else if (d < d2) d2 = d;
  }
  return vec2(smoothstep(0.0, 0.28, sqrt(d2) - sqrt(d1)), lfHash(who + 7.0));
}
// how far in from its edge a fin is gone when this amount of it is: ragged (n: its own unevenness here), whole in places until much is missing
float lfReach(float amount, vec2 n) {
  float r = clamp(amount * 1.5 - n.x * 0.95, 0.0, 1.0);
  return r * 0.78 + 0.16 * min(1.0, r * 7.0) * (n.y - 0.5);
}
// overlapping scales: x = how far in front of its scale's rear edge this point is (0 at the edge .. 1),
// y = how far above / below the scale's middle, z, w = which scale it is
vec4 lfScale(vec2 q) {
  vec4 best = vec4(9.0);
  float j0 = floor(q.y);
  for (int k = 0; k < 2; k++) {
    float j = j0 + float(k), dy = q.y - j;
    float e = 0.5 * mod(j, 2.0) + 0.9 * sqrt(max(0.0, 1.0 - 0.80247 * dy * dy)); // (these two numbers make neighboring rows meet in a point, not a seam)
    float n = ceil(q.x - e), d = n + e - q.x;
    if (d < best.x) best = vec4(d, dy, n, j);
  }
  return best;
}`;

/** the color, before any light falls on it */
const COLOR = /* glsl */ `
float lfKind = vSkin.w, lfGloss = 0.0, lfRough = 0.55, lfThin = 0.0, lfWet = 0.0;
vec2 lfBump = vec2(0.0); // slope toward the tail, slope toward the belly
float lfRnd = 0.0, lfGlint = 0.0, lfScaly = 0.0;
// crisp marks (a mask, bands): how far outside each one this point is, so the edge stays sharp however close you are
vec2 lfEdge = max(fwidth(vMark) * 0.7, vec2(0.0011)), lfIn = 1.0 - smoothstep(-lfEdge, lfEdge, vMark);
diffuseColor.rgb = mix(mix(diffuseColor.rgb, uMark2, lfIn.y), uMark1, lfIn.x);
if (lfKind < 0.5) {
  lfGloss = clamp(vSkin.z, 0.0, 1.0);
  // ---- the head: gill cover, mouth, nostrils
  vec2 g = (vObj.zy - uGillArc.xy) / uGillArc.zw;
  float e = length(g), back = smoothstep(0.35, -0.1, g.x);
  float gw = max(fwidth(e), 0.008);
  float cover = 1.0 - smoothstep(1.0 - gw, 1.0 + gw, e);
  float front = mix(uGillArc.x, uHeadZ, smoothstep(0.75, 1.0, g.y)); // the scales reach farthest forward over the nape
  float head = max(cover, smoothstep(front - 0.02, front + 0.02, vObj.z)) * uBare;
  // ---- scales, fading out where they get finer than a few pixels
  vec4 sc = lfScale(vSkin.xy);
  float px = max(length(vec2(dFdx(vSkin.x), dFdy(vSkin.x))), length(vec2(dFdx(vSkin.y), dFdy(vSkin.y))));
  float show = (1.0 - smoothstep(0.16, 0.5, px)) * (1.0 - head);
  lfRnd = lfHash(sc.zw);
  float rim = 1.0 - smoothstep(0.0, 0.2 + px, sc.x), lip = smoothstep(0.1, 0.26, sc.x) * (1.0 - smoothstep(0.26, 0.55, sc.x));
  float tone = 1.0 - rim * uScaleEdge * 0.75 + lip * 0.14 + (lfRnd - 0.5) * 0.16;
  float mean = 1.0 - uScaleEdge * 0.13;
  diffuseColor.rgb *= mix(mix(mean, 1.0, head), tone, show);
  diffuseColor.rgb = mix(diffuseColor.rgb, uRimCol, uRimAmt * mix(0.35 * (1.0 - head), 1.0 - smoothstep(0.05, 0.34 + px, sc.x), show));
  // a bright fleck in the middle of single scales
  float fleck = vGleam * mix(uFar * (1.0 - head), (1.0 - smoothstep(0.16, 0.4, length(vec2(sc.x - 0.52, sc.y * 0.85)))) * (0.35 + 0.65 * lfRnd), show);
  // where a scale can glint under the lamp: a soft spot on its dome, never the whole scale
  lfGlint = mix(0.15, 1.0 - smoothstep(0.05, 0.5, length(vec2(sc.x - 0.5, sc.y * 0.75 + 0.12))), show) * (1.0 - head);
  lfBump = vec2(0.13 - 0.55 * rim, sc.y * 0.15) * show + (vec2(lfRnd, lfHash(sc.wz + 3.0)) - 0.5) * 0.24 * show;
  lfGloss *= mix(1.0, 0.7 + 0.6 * lfRnd, show) * mix(1.0, 1.0 - rim * 0.7, show);
  // the bare head glitters in small flecks rather than scales
  float fPx = max(length(vec2(dFdx(vObj.y), dFdy(vObj.y))), length(vec2(dFdx(vObj.z), dFdy(vObj.z)))) * uGrain * 0.83;
  float fShow = head * (1.0 - smoothstep(0.2, 0.6, fPx));
  if (fShow > 0.01) {
    vec2 fk = lfFleck(vObj.zy * uGrain + step(0.0, vObj.x) * 17.0 + 0.5 * vec2(lfNoise(vObj.yz * uGrain * 2.3), lfNoise(vObj.zy * uGrain * 2.3 + 5.0)));
    lfGloss *= mix(1.0, (0.78 + 0.36 * fk.y) * (0.88 + 0.12 * fk.x), fShow);
    diffuseColor.rgb *= mix(1.0, 0.94 + 0.08 * fk.x, fShow * (0.3 + 0.7 * lfGloss));
    lfBump += (vec2(fk.y, fract(fk.y * 7.3)) - 0.5) * 0.4 * fShow * lfGloss;
    fleck = max(fleck, vGleam * fShow * smoothstep(0.2, 1.0, fk.x) * smoothstep(0.35, 0.95, fk.y) * 0.42);
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, uGleam, min(1.0, fleck));
  lfGloss = mix(lfGloss, 0.85, min(1.0, fleck));
  // the gill cover stands a little proud: a dark slit behind its edge, a pale rim along it
  back *= 1.0 - smoothstep(uGillSlit, uGillSlit + 0.35, g.y);
  float slit = (1.0 - smoothstep(0.0, 0.055 + gw, e - 1.0)) * step(1.0, e) * back;
  float edge = smoothstep(0.86, 0.97, e) * (1.0 - step(1.0, e)) * back;
  // (as it breathes out the cover stands off, and the red of the gills shows in the gap)
  slit = max(slit, (1.0 - smoothstep(0.0, 0.05 + 0.11 * uBreath + gw, e - 1.0)) * step(1.0, e) * back * min(1.0, uBreath * 2.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.012, 0.012), slit * uBreath * 0.55);
  diffuseColor.rgb *= 1.0 - 0.6 * slit;
  diffuseColor.rgb *= 1.0 + 0.16 * edge;
  lfBump.x += 0.5 * smoothstep(0.9, 1.0, e) * (1.0 - step(1.0, e)) * back;
  // the plate in front of it: a softer crease
  float pre = 1.0 - smoothstep(0.0, 0.06 + gw, abs(e - 0.6));
  diffuseColor.rgb *= 1.0 - 0.16 * pre * back;
  lfBump.x += 0.16 * pre * back;
  // the mouth: a dark line from the lips back to its corner
  float along = clamp((vObj.z - uMouth.x) / max(0.001, uMouth.w - uMouth.x), 0.0, 1.0);
  float my = mix(uMouth.y, uMouth.z, along * along * (3.0 - 2.0 * along));
  float mw = 0.0012 + 0.0022 * along, mpx = fwidth(vObj.y);
  float inMouth = smoothstep(uMouth.x - 0.002, uMouth.x + 0.006, vObj.z);
  float gape = (1.0 - smoothstep(mw, mw + max(0.003, mpx), abs(vObj.y - my))) * inMouth;
  diffuseColor.rgb *= 1.0 - 0.8 * gape;
  float lips = (1.0 - smoothstep(0.006, 0.016, abs(vObj.y - my))) * inMouth * (1.0 - gape);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.12 + 0.015, lips * 0.6);
  lfGloss *= 1.0 - 0.75 * max(gape, lips);
  // open, there is dark flesh between the lips
  float flesh = smoothstep(0.05, 0.35, vInside) * smoothstep(0.02, 0.12, uGape);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.016, 0.016), flesh);
  lfGloss *= 1.0 - flesh;
  float nose = 1.0 - smoothstep(0.55, 1.0, length((vObj.zy - uNostril) / vec2(0.0085, 0.0065)));
  diffuseColor.rgb *= 1.0 - 0.72 * nose;
  // fine freckles of pigment, so no skin is one flat color
  float grit = lfNoise(vObj.zy * uGrain * 3.6) * 0.6 + lfNoise(vObj.zy * 90.0 + 9.0) * 0.6;
  diffuseColor.rgb *= 1.0 + (grit - 0.6) * 0.2 * (1.0 - smoothstep(0.4, 1.2, fwidth(vObj.y) * uGrain * 3.6));
  // the colors of thin layers shift with the angle
  float ndv = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
  vec3 film = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + ndv * 0.85 + (lfRnd - 0.5) * 0.3 * show + vObj.z * 0.25));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.55 + 0.9 * film), uSheen * lfGloss);
  lfRough = mix(mix(0.5, 0.3, lfGloss), 1.0, flesh);
  lfWet = 0.12 * (1.0 - flesh);
} else if (lfKind < 1.5) {
  // ---- a fin: rays that branch toward the edge, with clear skin stretched between them
  float u = vSkin.y, fx = max(fwidth(vSkin.x), 1e-4);
  float stiff = max(vSkin.z, 0.0), fringe = max(-vSkin.z, 0.0);
  float b1 = smoothstep(0.3, 0.62, u) * (1.0 - stiff), b2 = smoothstep(0.66, 0.9, u) * (1.0 - stiff) * step(fringe, 0.01);
  float fromRay = abs(fract(vSkin.x) - 0.5) * 2.0;
  float d = abs(fract(vSkin.x) - 0.5);
  d = abs(d - 0.25 * b1);
  d = abs(d - 0.125 * b2);
  float w = (0.1 - 0.04 * u) * (1.0 - 0.5 * b1) * (1.0 - 0.5 * b2) + 0.06 * stiff;
  float ray = 1.0 - smoothstep(w, w + max(0.025, fx), d);
  float fine = fx * (1.0 + b1 + 2.0 * b2);
  ray = mix(ray, 0.3, smoothstep(0.25, 0.8, fine));
  // the rays are jointed, like a stack of tiny beads
  float bead = smoothstep(0.25, 0.5, abs(fract(u * 34.0) - 0.5)) * (1.0 - smoothstep(0.2, 0.7, fwidth(u) * 34.0)) * (1.0 - stiff);
  // the skin and scales of the body run out over the foot of the fin
  if (uScaly.x > 0.0) {
    lfScaly = 1.0 - smoothstep(uScaly.x * 0.65, uScaly.x * 1.2, u);
    vec4 sc = lfScale(vec2(-vObj.z, -vObj.y) * uScaly.yz);
    float px = max(length(vec2(dFdx(vObj.z), dFdy(vObj.z))) * uScaly.y, length(vec2(dFdx(vObj.y), dFdy(vObj.y))) * uScaly.z), show = (1.0 - smoothstep(0.16, 0.5, px)) * lfScaly;
    float rnd = lfHash(sc.zw), rim = 1.0 - smoothstep(0.0, 0.2 + px, sc.x);
    diffuseColor.rgb *= mix(1.0 - uScaleEdge * 0.13 * lfScaly, 1.0 - rim * uScaleEdge * 0.75 + (rnd - 0.5) * 0.16, show);
    diffuseColor.rgb = mix(diffuseColor.rgb, uGleam, min(1.0, vGleam * mix(uFar * lfScaly, (1.0 - smoothstep(0.16, 0.4, length(vec2(sc.x - 0.52, sc.y * 0.85)))) * (0.35 + 0.65 * rnd), show)));
    ray *= 1.0 - 0.75 * lfScaly;
  }
  diffuseColor.rgb *= mix(1.0, 0.8 + 0.12 * bead, ray);
  // the skin falls back a little between the tips of the rays
  float space = 0.5 / ((1.0 + b1) * (1.0 + b2));
  float cut = 1.0 - 0.011 * smoothstep(0.0, 1.0, d / space) - fringe * smoothstep(0.03, 0.5, fromRay);
  float solid = mix(uWeb, max(uWeb, 0.6 + 0.32 * max(stiff, 1.0 - u)), ray) * mix(
    1.0 - smoothstep(cut - max(0.02, fwidth(u)), cut, u),
    // from afar the separate tips run together into a soft edge instead of breaking up into dots
    1.0 - 0.85 * clamp((u - 1.0 + fringe) / max(fringe, 0.01), 0.0, 1.0),
    smoothstep(0.2, 0.6, fx) * step(0.01, fringe));
  // thicker near the body
  solid = mix(solid, 1.0, 0.45 * (1.0 - smoothstep(0.0, 0.3, u)));
  if (uRegrown > 0.001) {
    // torn: the skin is gone further in than the rays that held it, which are left standing; it grows back clear
    float ray1 = floor(vSkin.x);
    vec2 n = vec2(smoothstep(0.12, 0.88, lfNoise(vec2(vSkin.x * 0.3 + uOwn, uOwn * 1.7)) * 0.75 + lfNoise(vec2(vSkin.x * 0.9 + uOwn, 5.0)) * 0.25), mix(lfNoise(vec2(vSkin.x * 1.6 + uOwn, 9.0)), lfHash(vec2(ray1, uOwn)), 0.35));
    float gone = lfReach(uTorn, n), fresh = lfReach(uRegrown, n);
    float fall = 0.07 * min(1.0, gone * 8.0) * (1.0 - ray) * (0.4 + 0.6 * min(1.0, d / space)), end = 1.0 - max(0.0, gone) - fall, eu = max(fwidth(u), 0.004);
    if (gone > 0.004) {
      float left = 1.0 - smoothstep(end - eu, end + eu, u), rim = left * smoothstep(end - 0.09, end - 0.015, u);
      // a bite leaves a thin pale edge; rot a milky one, with inflamed red behind it
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.07, 0.05), uIll * 0.5 * smoothstep(end - 0.3, end - 0.06, u) * (0.4 + 0.6 * ray));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.83, 0.8), rim * (0.3 + 0.55 * uIll));
      solid = mix(solid, max(solid, 0.8), rim * uIll) * left;
    }
    // (clear as cellophane, its rays hair-thin and hardly paler; the color creeps out into it from the old part)
    float young = smoothstep(1.0 - fresh - 0.16, 1.0 - fresh + 0.1, u + 0.05 * (n.y - 0.5)) * step(0.004, fresh);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.6, 0.64, 0.64), diffuseColor.rgb, 0.3), young * 0.85);
    solid *= 1.0 - young * (0.76 - 0.2 * ray);
  }
  diffuseColor.a *= solid;
  lfThin = 1.0 - lfScaly;
  lfRough = 0.45;
  lfBump.x = 0.0;
} else if (lfKind < 2.5) {
  // ---- an eye: a black pupil, a metallic iris darker toward its rim, a thin bright ring between them
  vec2 gaze = uGaze;
  vec2 lfE = vSkin.xy - gaze * (1.0 - smoothstep(0.7, 1.05, length(vSkin.xy))); // (it turns under its rim)
  float r = length(lfE), aa = max(fwidth(r), 0.004);
  float pr = vSkin.z * (1.0 + 0.09 * lfE.x);
  float a = atan(lfE.y, lfE.x);
  float fiber = lfNoise(vec2(a * 14.0, r * 5.0)) * 0.7 + lfNoise(vec2(a * 5.0 + 3.0, r * 9.0)) * 0.5;
  float streak = mix(1.0, 0.55 + 0.75 * fiber, 1.0 - smoothstep(0.05, 0.2, aa));
  vec3 iris = diffuseColor.rgb * streak * mix(1.1, 0.42, smoothstep(pr + 0.1, 0.96, r));
  iris = mix(iris, diffuseColor.rgb * 0.8 + vec3(0.32, 0.27, 0.16), 0.7 * (1.0 - smoothstep(0.015, 0.05, abs(r - pr - 0.03))));
  iris *= 0.72 + 0.38 * smoothstep(-0.6, 0.8, vSkin.y);
  diffuseColor.rgb = mix(iris, uPupil, 1.0 - smoothstep(pr - aa, pr + aa, r));
  diffuseColor.rgb *= 1.0 - 0.75 * smoothstep(0.9, 1.0, r) * (1.0 - smoothstep(1.02, 1.1, r));
  lfGloss = 0.35 * smoothstep(pr, pr + 0.05, r) * (1.0 - smoothstep(0.9, 1.0, r));
  lfRough = 0.09;
  lfWet = 1.0;
} else {
  lfRough = 0.4;
  lfWet = 0.2;
}
if (uIll > 0.001 && lfKind < 1.5) {
  // ill: a cloudy film of slime in patches, and white spot: raised grains like salt, uneven, thicker in some places than others
  float side = (lfKind < 0.5 ? step(0.0, vObj.x) * 23.0 : 0.0) + uOwn; // (a fin is so thin that a spot shows on both its sides)
  float film = smoothstep(0.42, 0.75, lfNoise(vObj.zy * 9.0 + side) * 0.65 + lfNoise(vObj.zy * 31.0 + side) * 0.35);
  if (lfKind < 0.5) {
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))) * 0.6 + vec3(0.26, 0.28, 0.28), film * uIll * 0.42);
    lfGloss *= 1.0 - 0.7 * uIll * max(0.4, film);
  }
  vec2 q = vObj.zy / (uSpot * 5.2), at = floor(q);
  float px = max(fwidth(q.x), fwidth(q.y)), grain = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    vec2 c = at + vec2(float(i), float(j)), h = vec2(lfHash(c + side), lfHash(c + side + 17.0));
    float thick = smoothstep(0.25, 0.75, lfNoise(c * 0.21 + side)), big = lfHash(c + side + 31.0), r = 0.08 + 0.15 * big * big;
    if (lfHash(c + side + 53.0) > uIll * (0.2 + 0.75 * thick)) continue;
    grain = max(grain, 1.0 - smoothstep(r - px * 0.5, r + px * 0.6 + 0.03, length(q - c - 0.15 - 0.7 * h)));
  }
  grain *= min(1.0, 0.5 / max(px, 0.01)) * step(0.05, diffuseColor.a);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.93, 0.9), grain * 0.94);
  diffuseColor.a = max(diffuseColor.a, grain * 0.95);
  lfGloss *= 1.0 - grain;
  lfRough = mix(lfRough, 0.6, grain);
  lfThin *= 1.0 - grain;
}`;

const FINISH = /* glsl */ `
#include <opaque_fragment>
{
  vec3 nn = normalize(normal), vv = normalize(vViewPosition);
  float ndv = clamp(abs(dot(nn, vv)), 0.0, 1.0);
  // High graphics: a soft rim light so fish stand off the water (uRim is 0 on Low)
  gl_FragColor.rgb += diffuseColor.rgb * pow(1.0 - ndv, 3.0) * uRim * (1.0 - step(0.5, vMem));
  // fluorescent glow: the color lights itself, a little always and a lot under the Tank Light
  float pulse = 0.94 + 0.06 * sin(uFxTime * 1.7 + vObj.z * 6.0);
  gl_FragColor.rgb += diffuseColor.rgb * uGlowK * (0.3 + 0.9 * uFxLight) * pulse;
  float fluo = uGlowK * uFxBlue;
  if (fluo > 0.001) {
    float top = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
    vec3 hue = pow(diffuseColor.rgb / max(top, 0.001), vec3(1.6));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, (hue * 0.95 + 0.05) * smoothstep(0.02, 0.2, top) * (0.7 + 0.3 * ndv) * pulse, fluo * 0.85);
  }
  // shimmer under the Tank Light: the flank flares as it bends toward the lamp, and single scales flash on and off
  if (uShineK > 0.0 && uFxLight > 0.001 && lfKind < 0.5) {
    vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    float tilt = dot(nn, upV), flash = pow(max(dot(nn, normalize(upV + vv)), 0.0), 40.0);
    float tw = pow(max(0.0, sin(uFxTime * (1.2 + lfRnd * 2.6) + lfRnd * 6.2832 + tilt * 9.0)), 14.0) * step(0.7, lfRnd) * lfGlint;
    gl_FragColor.rgb += (diffuseColor.rgb + 0.25) * (flash * 0.6 + tw * 0.5 * (0.3 + 0.7 * lfGloss)) * (0.55 + 0.45 * smoothstep(-0.6, 0.6, tilt)) * uShineK * uFxLight;
  }
  // the glow's own pass: just the fish's shape in its color (the pupil left dark)
  if (uGlowPass > 0.5) {
    float top = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
    gl_FragColor.rgb = pow(diffuseColor.rgb / max(top, 0.001), vec3(2.2)) * smoothstep(0.02, 0.2, top) * step(0.001, uGlowK);
  }
}`;

const base = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, side: DoubleSide, transparent: true, depthWrite: true });
// both sides in one go: the body is closed, and a fin is a single sheet
base.forceSinglePass = true;

/**
 * A lifelike fish's own material (all of them share one compiled program, but for the pufferfish and the lionfish). `dz` is how far the model was shifted to center
 * it, and `length` how long the grown fish is (world units): the flecks in its skin stay fine however big it is.
 */
export function lifeMaterial(u: FishUniforms, d: LifeDesign, dz: number, length: number) {
  const m = base.clone();
  m.forceSinglePass = true;
  const own = {
    uRim: gfxUniforms.rim, uFxLight: fishFx.light, uFxBlue: fishFx.blue, uGlowPass: fishFx.glowPass, uFxTime: fishFx.time,
    uNet: netStrength, uWaterLine: waterLine,
    uGlowK: { value: d.glow ?? 0 }, uShineK: { value: d.shine ?? 0 }, uSheen: { value: d.sheen ?? 0.3 }, uWeb: { value: d.web ?? 0.35 },
    uGleam: { value: new Color(d.gleam ?? 0xffffff) }, uRimCol: { value: new Color(d.scales.rim ?? 0) }, uRimAmt: { value: d.scales.rim === undefined ? 0 : d.scales.rimAmt ?? 0.5 },
    uGape: { value: 0 }, uBreath: { value: 0 }, uGaze: { value: new Vector2() },
    uTorn: { value: 0 }, uRegrown: { value: 0 }, uIll: { value: 0 }, uOwn: { value: 0 },
    // (a white spot is about 1 mm across in life: shown no smaller than can be seen on a big fish, no bigger than looks right on a small one)
    uSpot: { value: Math.min(0.0115, Math.max(0.0042, 0.0055 / length)) },
    uPupil: { value: d.eye.dark === undefined ? new Color(0.006, 0.007, 0.009) : new Color(d.eye.dark) },
    uGrain: { value: 84 * Math.min(3.5, Math.max(1, (length / 0.6) ** 0.55)) },
    uFar: { value: d.gleamFar ?? 0.3 }, uScaly: { value: new Vector3(d.scales.fins ?? 0, d.scales.cols, d.scales.rows / 0.62) }, uBare: { value: d.scales.head ? 0 : 1 }, uGillSlit: { value: d.gill.slit ?? 9 }, uMark1: { value: new Color(d.marks?.colors[0] ?? 0) }, uMark2: { value: new Color(d.marks?.colors[1] ?? 0) },
    uScaleEdge: { value: d.scales.edge }, uHeadZ: { value: (d.scales.to ?? 0.8) - 0.5 + dz },
    uGillArc: { value: new Vector4(d.gill.t - 0.5 + dz, d.gill.y, d.gill.back, d.gill.up) },
    uMouth: { value: new Vector4(d.mouth.t - 0.5 + dz, d.mouth.y, d.mouth.lip, 0.5 + dz) },
    uNostril: { value: new Vector2((d.nostril?.t ?? 9) - 0.5 + dz, d.nostril?.y ?? 0) },
  };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own, u);
    swimVertex(shader);
    // a swollen puffer: its skin faces out from the ball
    if (d.swell) shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aSwell;").replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = normalize(mix(objectNormal, aSwell, uGill));");
    // the mouth opens, and the gill covers lift off along their rear edge as the water goes out under them
    shader.vertexShader = shader.vertexShader.replace("vAlpha = aAlpha;", `transformed += aGape.xyz * uGape;
      if (aSkin.w < 0.5 && uBreath > 0.001) {
        vec3 own = position;
        vec2 gc = (own.zy - uGillArc.xy) / uGillArc.zw;
        float ge = length(gc), rear = smoothstep(0.2, -0.45, gc.x) * (1.0 - smoothstep(min(uGillSlit, 0.75), min(uGillSlit, 0.75) + 0.3, abs(gc.y)));
        transformed += normal * uBreath * 0.13 * uGillArc.z * smoothstep(0.35, 0.97, ge) * (1.0 - smoothstep(1.0, 1.16, ge)) * rear;
      }
      vAlpha = aAlpha;`);
    // free rays: a lionfish lays its wings back as it swims (uGill), and its spines when it is unwell
    if (d.plumes) shader.vertexShader = shader.vertexShader.replace("transformed += aGill * uGill;", "transformed += aGill * (abs(aPec) > 0.001 ? uGill : uClamp - 0.25 * uFlare);");
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aSkin;\nattribute float aGleam;\nattribute vec4 aGape;\nuniform float uGape, uBreath, uGillSlit;\nuniform vec4 uGillArc;\nvarying float vInside;\nattribute vec2 aMark;\nvarying vec2 vMark;\nvarying float vGleam;\nvarying vec4 vSkin;\nvarying vec3 vTail, vDown, vLfW;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vSkin = aSkin;
        vGleam = aGleam;
        vInside = aGape.w;
        vMark = aMark;
        vTail = normalMatrix * vec3(0.0, 0.0, -1.0);
        vDown = normalMatrix * vec3(0.0, -1.0, 0.0);
        vLfW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${COMMON}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${COLOR}`)
      .replace("#include <alphatest_fragment>", `#include <alphatest_fragment>
        // the body is closed: its far side must never show, not even as a hairline where two triangles of the near side meet
        if (lfKind < 0.5 && !gl_FrontFacing) discard;
        diffuseColor.a *= vAlpha;
        // a sheet seen edge-on thins out rather than showing as a hard sliver
        if (vMem > 0.5) diffuseColor.a *= 0.35 + 0.65 * smoothstep(0.02, 0.25, abs(dot(normalize(vNormal), normalize(vViewPosition))));
        // nothing here (between a crowntail's rays, past the edge of a fin): leave whatever is behind it alone
        if (diffuseColor.a < 0.03) discard;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = lfRough;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = lfGloss * 0.55;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if (lfKind < 0.5) {
          vec3 lfT = normalize(vTail - normal * dot(vTail, normal)), lfD = vDown - normal * dot(vDown, normal);
          normal = normalize(normal - lfT * lfBump.x - lfD * lfBump.y);
        }`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${wetLight({ gloss: "lfGloss", wet: "lfWet", thin: "lfThin", flesh: "max(step(lfKind, 0.5), lfScaly)", world: "vLfW", time: "uFxTime" })}`)
      .replace("#include <opaque_fragment>", FINISH);
  };
  m.customProgramCacheKey = () => (d.swell ? "fishLifeSwell" : d.plumes ? "fishLifePlumes" : "fishLife");
  return m;
}
