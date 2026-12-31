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
  /** a hair-thin blade of a lawn: as painted, but grazed short */
  LAWN: -1,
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

/**
 * Bitten: round bites out of the edges and tips, each with a thin brown rim, more and closer together the more is eaten (uChewed,
 * 0..1). They sit at spots in the plant's own space, so no two leaves are bitten alike, and go by where a leaf grew (aRest), so
 * they stay put on it when it bends. A moss or a lawn is grazed short in patches instead.
 */
const BITTEN = /* glsl */ `
{
  float bE = abs(vVein.y), bRim = 0.0;
  bool bMoss = lfIs(4.0);
  if (bMoss || lfIs(-1.0)) {
    // (each shoot is bitten off at a height of its own; the mat under a moss stays)
    float patchy = smoothstep(0.25, 0.75, bN3(vec3(vRest.xz * 5.0, 2.0))), full = bMoss ? 0.16 : 0.5;
    float left = full * (1.12 - uChewed * (0.35 + 0.6 * patchy)) + (bN3(vec3(vRest.xz * 38.0, 7.0)) - 0.5) * full * 0.35;
    if ((bMoss ? vVein.x : vRest.y) > max(left, full * 0.3)) discard; // (a moss creeps over its mat: go by how far along a shoot this is)
  } else if (vVein.w > 0.5 && vVein.z > 0.004 && !lfIs(6.0)) {
    // (a bite is a fish's mouth wide, no more than most of a narrow leaf)
    float size = clamp(vVein.z * (lfIs(1.0) ? 2.6 : 1.5), 0.045, 0.17), cell = 0.21;
    vec3 q = vRest / cell, at = floor(q);
    // bites start at the edge: toward the midrib they run out, until little of the leaf is left
    // (and the tough midrib is always left, so that nothing beyond a bite hangs in the water by itself)
    float rib = max(0.16, 0.006 / vVein.z), deep = mix(0.3, 1.0, smoothstep(mix(0.5, 0.0, uChewed), 0.9, bE)) * smoothstep(rib, rib + 0.16, bE + 0.05 * sin(vVein.x * 60.0)) + 0.001;
    float gap = 9.0;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
      vec3 c = at + vec3(float(i), float(j), float(k));
      float h = bH3(c + 3.0);
      if (h > uChewed * 0.95) continue;
      vec3 o = vec3(bH3(c + 11.0), bH3(c + 23.0), bH3(c + 37.0));
      vec3 d = (q - c - o) * cell;
      // (nibbled in small arcs, not cut with a die)
      float wob = 0.12 * sin(atan(d.y, d.x + d.z) * 5.0 + h * 60.0);
      gap = min(gap, length(d) / (size * deep * (0.55 + 0.6 * bH3(c + 51.0)) * (1.0 + wob)));
    }
    if (gap < 1.0) discard;
    bRim = 1.0 - smoothstep(1.0, 1.0 + 0.012 / size + fwidth(gap), gap);
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.13, 0.045), bRim * 0.8);
}`;

const NOISE = /* glsl */ `float bN3(vec3 p) {
  vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bH3(i), bH3(i + vec3(1.0, 0.0, 0.0)), f.x), mix(bH3(i + vec3(0.0, 1.0, 0.0)), bH3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y); // (its third number only picks another pattern)
}`;

/** Add the bites to a plant's shader (after addVeins): `chewed` 0..1. The mesh needs `aRest`, its places as it grew. `veins`:
 *  addVeins() is in it too; else the mesh says by `aLeaf` where on its leaves a point is (models/scape/mesher.ts) */
export function addBites(shader: WebGLProgramParametersWithUniforms, chewed: number, veins: boolean) {
  const own = veins ? ["", ""] : ["\nattribute vec4 aLeaf;\nvarying vec4 vVein;", "\nvVein = aLeaf;"];
  shader.uniforms.uChewed = { value: chewed };
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\nattribute vec3 aRest;\nvarying vec3 vRest;${own[0]}`)
    .replace("#include <begin_vertex>", `#include <begin_vertex>\nvRest = aRest;${own[1]}`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>${veins ? "" : "\nvarying vec4 vVein;\nbool lfIs(float kind) { return abs(vVein.w - kind) < 0.4; }"}\nuniform float uChewed;\nvarying vec3 vRest;\nfloat bH3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }\n${NOISE}`)
    .replace("#include <emissivemap_fragment>", `${BITTEN}\n#include <emissivemap_fragment>`);
}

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
