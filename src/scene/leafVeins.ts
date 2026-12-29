// What a lifelike plant's leaves look like up close, worked out per pixel (no texture files): the side veins and the
// quilted skin between them, the fine lines along a ribbon, the tiny leaves of a moss. Each leaf carries `aVein`
// (models/plants/blade.ts): how far along it a point is, where across it (-1 and 1 the edges, 0 the midrib), how wide
// half of it is there, and what kind of leaf it is. Far away, where a line is finer than a pixel, it all fades out.
import type { WebGLProgramParametersWithUniforms } from "three";

export const VEIN = {
  /** stalks, roots: as painted */
  PLAIN: 0,
  /** Vallisneria: five veins from end to end, joined by fine cross-walls */
  RIBBON: 1,
  /** Java fern: a dark midrib, and side veins with the leaf bulging up between them */
  FERN: 2,
  /** Anubias: thick and waxy, with sunken side veins that curve toward the tip */
  BROAD: 3,
  /** a moss branch: two rows of tiny pointed leaves, cut out of a flat strip */
  MOSS: 4,
  /** Lucky Bamboo: glossy, with many fine lines from end to end */
  STRAP: 5,
  /** smooth and waxed: canes, rhizomes */
  WAX: 6,
  /** the dark, matted inside of a moss: strands lying every which way (aVein x and y: where it is on the ground) */
  MAT: 7,
  /** a smooth alga: a soft gloss, a faint darker band down the middle */
  ALGA: 8,
  /** Nerve plant: a fine net of pale pink veins over a dark green leaf */
  NET: 9,
} as const;

const PARS = /* glsl */ `
varying vec4 vVein;
float lfHash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
bool lfIs(float kind) { return abs(vVein.w - kind) < 0.4; }
// at p (along, across, half width): x = how far the skin stands out, y = how light it is, z = how much of a rib it is
vec3 lfSkin(vec3 p) {
  float s = p.x, k = p.y, e = abs(k), d = e * p.z, side = step(0.0, k);
  if (lfIs(1.0)) {
    float q = k * 2.5 + 0.5, lane = floor(q);
    float vein = 1.0 - smoothstep(0.05, 0.17, abs(fract(q) - 0.5));
    float wall = 1.0 - smoothstep(0.05, 0.2, abs(fract(s * 21.0 + lfHash(lane + 3.0)) - 0.5));
    return vec3(vein * 0.0016, 1.03 - 0.12 * vein - 0.035 * wall + 0.1 * (1.0 - smoothstep(0.2, 0.5, e)), 0.0);
  }
  if (lfIs(2.0)) {
    float q = s * 14.0 - d * 9.0 + side * 0.5 + 0.22 * sin(s * 5.3 + side * 2.0), row = floor(q);
    float a = 1.0 - abs(fract(q) * 2.0 - 1.0), c = 1.0 - abs(fract(e * 2.7 + 0.8 * lfHash(row + side * 57.0)) * 2.0 - 1.0);
    a = 1.0 - (1.0 - a) * (1.0 - a);
    c = 1.0 - (1.0 - c) * (1.0 - c);
    float h = a * mix(0.5, 1.0, c) * smoothstep(0.02, 0.2, e) * (1.0 - 0.75 * smoothstep(0.82, 1.0, e));
    float rib = 1.0 - smoothstep(0.005, 0.015, d);
    return vec3(h * 0.005 + rib * 0.004, 0.86 + 0.2 * h, rib);
  }
  if (lfIs(3.0)) {
    float q = s * 10.0 - d * 2.5 - d * d * 26.0 + side * 0.45;
    float vein = 1.0 - smoothstep(0.02, 0.24, abs(fract(q) - 0.5)), rib = 1.0 - smoothstep(0.004, 0.017, d);
    vein *= smoothstep(0.0, 0.1, e) * (1.0 - smoothstep(0.75, 1.0, e));
    return vec3(-0.0034 * vein - 0.006 * rib, 1.03 - 0.13 * vein + 0.12 * rib, rib);
  }
  if (lfIs(5.0)) {
    float line = abs(fract(k * 6.5 + 0.5) - 0.5) * 2.0, rib = 1.0 - smoothstep(0.03, 0.1, e);
    return vec3(line * 0.0011 - rib * 0.002, 1.04 - 0.1 * (1.0 - smoothstep(0.0, 0.45, line)) + 0.06 * rib, 0.0);
  }
  return vec3(0.0, 1.0, 0.0);
}`;

const COLOR = /* glsl */ `
float lfFar = max(fwidth(vVein.x), fwidth(vVein.y * vVein.z)); // how much of the leaf one pixel covers
float lfK = 0.0; // how much of the fine detail shows from here
if (lfIs(7.0)) {
  vec2 g = vVein.xy;
  float a = abs(sin(g.x * 170.0 + g.y * 60.0 + 2.5 * sin(g.y * 41.0))), b = abs(sin(g.y * 190.0 - g.x * 75.0 + 2.5 * sin(g.x * 37.0))), c = abs(sin((g.x + g.y) * 120.0 + 3.0 * sin((g.x - g.y) * 29.0)));
  diffuseColor.rgb *= 0.25 + 1.5 * pow(max(max(a, b), c), 6.0) * a * b;
} else if (lfIs(9.0)) {
  float e = abs(vVein.y), d = e * vVein.z, s = vVein.x;
  float rib = 1.0 - smoothstep(0.004, 0.012, d);
  float q = s * 13.0 - d * 9.0 + step(0.0, vVein.y) * 0.5 + 0.15 * sin(d * 70.0);
  float side = (1.0 - smoothstep(0.06, 0.16, abs(fract(q) - 0.5))) * (1.0 - smoothstep(0.75, 0.95, e));
  float mesh = 1.0 - smoothstep(0.02, 0.22, abs(sin(s * 150.0 + 2.0 * sin(d * 120.0)) * sin(d * 170.0 + 2.0 * sin(s * 90.0))));
  float fine = 1.0 - smoothstep(0.004, 0.02, lfFar);
  float net = max(max(rib, side * (0.35 + 0.65 * fine)), 0.6 * mesh * fine);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.42, 0.45), net);
} else if (vVein.w > 0.5) {
  if (lfIs(4.0)) {
    // the tiny leaves of a moss branch: rows of points on both sides, leaning toward its tip
    const float gap = 0.0115;
    float e = abs(vVein.y), q = vVein.x / gap + step(0.0, vVein.y) * 0.5 - e * 1.25, f = abs(fract(q) - 0.5);
    lfK = 1.0 - smoothstep(0.22, 0.6, lfFar / gap);
    if (f > 0.58 * sqrt(max(0.0, 1.0 - e)) + (1.0 - lfK) * 0.6 && e > 0.16) discard;
    diffuseColor.rgb *= mix(1.0, (0.72 + 0.5 * (1.0 - 2.0 * f)) * (0.86 + 0.28 * lfHash(floor(q) + 31.0 * step(0.0, vVein.y))), lfK);
  } else {
    float lines = lfIs(1.0) ? 2.5 / max(vVein.z, 0.01) : lfIs(5.0) ? 6.5 / max(vVein.z, 0.01) : 14.0;
    if (lfIs(8.0)) diffuseColor.rgb *= 1.05 - 0.2 * (1.0 - smoothstep(0.04, 0.22, abs(vVein.y))) + 0.05 * sin(vVein.x * 60.0 + vVein.y * 3.0);
    lfK = 1.0 - smoothstep(0.2, 0.55, lfFar * lines);
    vec3 skin = lfSkin(vVein.xyz);
    diffuseColor.rgb *= mix(1.0, skin.y, lfK);
    if (lfIs(2.0)) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.5, 0.4), skin.z * 0.85 * (1.0 - smoothstep(0.012, 0.03, lfFar)));
    if (lfIs(3.0)) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.25 + vec3(0.012, 0.03, 0.004), skin.z * (1.0 - smoothstep(0.012, 0.03, lfFar)));
  }
}`;

const BUMP = /* glsl */ `
if (vVein.w > 0.5) {
  if (!lfIs(4.0) && vVein.w < 5.5 && lfK > 0.01) {
    // the slope of the skin, from how its height changes from pixel to pixel
    vec3 lfX = dFdx(-vViewPosition), lfY = dFdy(-vViewPosition), lfP = vVein.xyz;
    float lfH = lfSkin(lfP).x, lfHx = lfSkin(lfP + dFdx(lfP)).x - lfH, lfHy = lfSkin(lfP + dFdy(lfP)).x - lfH;
    vec3 lfA = cross(lfY, normal), lfB = cross(normal, lfX);
    float lfDet = dot(lfX, lfA) * faceDirection;
    vec3 lfN = abs(lfDet) * normal - sign(lfDet) * (lfHx * lfA + lfHy * lfB) * lfK;
    float lfL = dot(lfN, lfN);
    if (lfL > 1e-24 && lfL < 1e6) normal = lfN * inversesqrt(lfL); // (seen exactly edge-on there is no slope to work with)
  }
  roughnessFactor = lfIs(7.0) ? 1.0 : lfIs(4.0) ? 0.85 : lfIs(3.0) || lfIs(6.0) ? 0.48 : lfIs(5.0) ? 0.36 : lfIs(8.0) ? 0.42 : 0.5;
}`;

/** thin leaves let light through: the side away from the lamp glows a little (the showcase look has its own, stronger one) */
const THROUGH = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
if ((vVein.w > 0.5 && vVein.w < 5.5) || lfIs(8.0)) reflectedLight.directDiffuse += (1.0 - detail) * saturate(-dot(normal, directionalLights[0].direction)) * 0.5 * directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb * vec3(1.1, 1.2, 0.6);
#endif`;

/** Add the veins to a material's shader. Call it after addDetail(). */
export function addVeins(shader: WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec4 aVein;\nvarying vec4 vVein;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvVein = aVein;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${PARS}`)
    .replace("#include <color_fragment>", `#include <color_fragment>\n${COLOR}`)
    .replace("#include <emissivemap_fragment>", `${BUMP}\n#include <emissivemap_fragment>`)
    .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${THROUGH}`);
}
