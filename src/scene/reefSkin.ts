// What the lifelike reef pieces look like up close, worked out per pixel (no texture files): the pores and crusts of live
// rock, the grain of a stony coral, the white dashes on an anemone's bulbs, the fine ridges of a mushroom coral. Each
// vertex carries `aReef` (models/reef/kit.ts): three numbers that say where on its part it is, and what kind of skin it has.
// Soft parts also carry `aFlex`: how far the water moves them, and when. Far away, where a mark is finer than a pixel,
// it all fades out.
import type { WebGLProgramParametersWithUniforms } from "three";

export const REEF = {
  /** as painted */
  PLAIN: 0,
  /** live rock: pores, and crusts of pink, purple and green algae (x: how open the spot is, 1 out in the light .. 0 deep in a hole) */
  ROCK: 1,
  /** a stony coral's skeleton: a fine grain (z 1: one of its little cups, x 0 at its foot .. 1 at the top) */
  STONY: 2,
  /** a tentacle (x: along it, y: round it 0..1, z: how much of a bulb it is there) */
  TENTACLE: 3,
  /** a mushroom coral's disc (x: 0 the mouth .. 1 the rim, y: round it 0..1, z: 1 on top, 0 underneath) */
  DISC: 4,
  /** smooth soft skin: a stalk, a foot */
  FLESH: 5,
} as const;

const PARS = /* glsl */ `
varying vec4 vReef;
varying vec3 vRfN;
bool rfIs(float kind) { return abs(vReef.w - kind) < 0.4; }
vec3 rfHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973) + 0.17);
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
// round marks strewn over a surface: how far the nearest one's middle is (in cells), its own random number, and in g the
// way straight out from it along the skin (n: the way the skin faces)
vec2 rfSpots(vec3 q, vec3 n, float jitter, out vec3 g) {
  vec3 base = floor(q - 0.5);
  float best = 9.0, id = 0.0;
  g = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec3 c = base + vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1), r = rfHash(c);
    vec3 d = q - (c + 0.5 + (r - 0.5) * jitter);
    float h = dot(d, n);
    d -= n * h;
    float t = length(d), w = t + max(0.0, abs(h) - 0.35) * 1.6;
    if (w < best) { best = w; id = r.x; g = d / max(t, 1e-4); }
  }
  return vec2(best, id);
}`;

const COLOR = /* glsl */ `
vec3 rfSlope = vec3(0.0); // how the skin rises, in the model's own space
float rfRough = 0.8, rfRidge = 0.0;
if (vReef.w > 0.5) {
  vec3 p = vSdP, n = normalize(vRfN), g;
  float px = max(length(dFdx(p)), length(dFdy(p))); // how much of it one pixel covers
  if (rfIs(1.0)) {
    vec4 lump = sdNoise(p * 7.0), knob = sdNoise(p * 21.0), grain = sdNoise(p * 58.0), dust = sdNoise(p * 130.0);
    float near = 1.0 - smoothstep(0.012, 0.03, px), rag = (lump.x - 0.5) * 0.34 + (knob.x - 0.5) * 0.24 + (grain.x - 0.5) * 0.1 * near;
    vec3 col = diffuseColor.rgb * (0.6 + 0.55 * knob.x + 0.3 * grain.x * near);
    // what grows on it, one crust over the other: a thin green film, purple and pink coralline algae with paler edges
    float up = n.y * 0.5 + 0.5;
    float film = sdNoise(p * 2.6 + 31.0).x + rag * 1.2 + (up - 0.6) * 0.2, plum = sdNoise(p * 4.3 + 11.0).x + rag * 1.25 - (up - 0.5) * 0.12, pink = sdNoise(p * 3.7 + 57.0).x + rag * 1.25;
    col = mix(col, vec3(0.22, 0.4, 0.25) * (0.6 + 0.8 * grain.x), smoothstep(0.42, 0.62, film) * 0.8);
    float a = smoothstep(0.6, 0.64, plum), b = smoothstep(0.625, 0.665, pink);
    col = mix(col, mix(vec3(0.36, 0.22, 0.33), vec3(0.13, 0.05, 0.095), smoothstep(0.62, 0.74, plum)) * (0.7 + 0.6 * grain.x), a);
    col = mix(col, mix(vec3(0.55, 0.36, 0.36), vec3(0.36, 0.105, 0.145), smoothstep(0.645, 0.77, pink)) * (0.7 + 0.6 * grain.x), b);
    rfSlope = lump.yzw * 0.12 + knob.yzw * 0.42 + grain.yzw * 0.36 * near + dust.yzw * 0.14 * near * near;
    // holes bored by worms and sponges, and the rock's own fine pores
    vec3 bent = p + (knob.yzw * 0.011 + lump.yzw * 0.008); // (no hole is quite round)
    vec2 h = rfSpots(bent * 9.0, n, 0.95, g);
    float r = 0.07 + 0.24 * h.y * h.y, k = step(0.45, h.y) * (1.0 - smoothstep(0.3, 0.8, px * 9.0)), hole = (1.0 - smoothstep(r * 0.55, r, h.x)) * k;
    rfSlope += g * smoothstep(r * 0.4, r * 0.8, h.x) * (1.0 - smoothstep(r * 0.8, r * 1.25, h.x)) * 1.5 * k;
    h = rfSpots(bent * 36.0 + 5.0, n, 0.95, g);
    r = 0.08 + 0.3 * h.y * h.y;
    k = step(0.3, h.y) * (1.0 - 0.6 * max(a, b)) * (1.0 - smoothstep(0.25, 0.7, px * 36.0));
    float pore = (1.0 - smoothstep(r * 0.4, r, h.x)) * k;
    rfSlope += g * smoothstep(r * 0.3, r * 0.75, h.x) * (1.0 - smoothstep(r * 0.75, r * 1.2, h.x)) * 0.8 * k;
    diffuseColor.rgb = col * (1.0 - 0.74 * hole) * (1.0 - 0.6 * pore) * (0.3 + 0.7 * vReef.x);
    rfRough = mix(0.92, 0.7, max(a, b));
  } else if (rfIs(2.0)) {
    vec4 grain = sdNoise(p * 78.0), lump = sdNoise(p * 24.0);
    float near = 1.0 - smoothstep(0.006, 0.018, px);
    diffuseColor.rgb *= 0.88 + 0.12 * lump.x + 0.16 * grain.x * near;
    diffuseColor.rgb *= 1.0 - 0.45 * vReef.z * smoothstep(0.9, 0.98, vReef.x) * (1.0 - smoothstep(0.004, 0.012, px)); // the cup's mouth
    rfSlope = grain.yzw * 0.2 * near + lump.yzw * 0.08;
    rfRough = 0.7;
  } else if (rfIs(3.0)) {
    // white dashes that run over the bulb from its foot to its nub
    float q = vReef.y * 30.0, l = abs(fract(q) - 0.5), near = 1.0 - smoothstep(0.004, 0.011, px);
    float dash = (1.0 - smoothstep(0.1, 0.3, l)) * smoothstep(0.3, 0.6, sdNoise(p * 95.0 + floor(q)).x);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.78, 0.58), mix(0.2, dash, near) * vReef.z * 0.8);
    diffuseColor.rgb *= 0.92 + 0.16 * sdNoise(p * 60.0).x;
    rfRough = 0.34;
  } else if (rfIs(4.0)) {
    float s = vReef.x, w = fwidth(vReef.y * 72.0), out1 = smoothstep(0.12, 0.3, s) * vReef.z;
    // fine ridges from the mouth to the rim, twice as many on the outer half
    float ridge = mix(cos(vReef.y * 72.0 * 6.28318), cos(vReef.y * 144.0 * 6.28318), smoothstep(0.5, 0.62, s)) * out1 * (1.0 - smoothstep(0.2, 0.5, w * (1.0 + step(0.5, s))));
    float worn = 0.35 + 1.1 * sdNoise(p * 11.0).x;
    diffuseColor.rgb *= 1.0 + 0.06 * ridge * worn;
    rfRidge = ridge * worn * 0.00036;
    // little warts
    vec2 h = rfSpots(p * 32.0, n, 0.95, g);
    float k = step(0.3, h.y) * out1 * (1.0 - smoothstep(0.8, 0.95, s)) * (1.0 - smoothstep(0.25, 0.6, px * 32.0)), r = 0.1 + 0.14 * h.y;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.22 + 0.02, (1.0 - smoothstep(r * 0.4, r * 1.1, h.x)) * k);
    rfSlope = -g * smoothstep(0.0, r * 0.6, h.x) * (1.0 - smoothstep(r * 0.6, r * 1.2, h.x)) * 0.7 * k;
    diffuseColor.rgb *= mix(vec3(0.72, 0.74, 0.86), vec3(1.2, 1.12, 1.08), sdNoise(p * 8.0).x * 0.7 + sdNoise(p * 23.0).x * 0.3);
    rfRough = 0.5;
  } else {
    diffuseColor.rgb *= 0.84 + 0.32 * sdNoise(p * 14.0).x;
    rfRough = 0.5;
  }
}`;

const BUMP = /* glsl */ `
if (vReef.w > 0.5) {
  vec3 rfG = normalMatrix * rfSlope;
  normal = normalize(normal - (rfG - normal * dot(rfG, normal)));
  if (rfIs(4.0)) {
    vec3 rfX = dFdx(-vViewPosition), rfY = dFdy(-vViewPosition), rfA = cross(rfY, normal), rfB = cross(normal, rfX);
    float rfDet = dot(rfX, rfA);
    vec3 rfN = abs(rfDet) * normal - sign(rfDet) * (dFdx(rfRidge) * rfA + dFdy(rfRidge) * rfB);
    float rfL = dot(rfN, rfN);
    if (rfL > 1e-24 && rfL < 1e6) normal = rfN * inversesqrt(rfL);
  }
  roughnessFactor = rfRough;
}`;

/** soft parts are full of water: light goes round into them and shows at their edges */
const THROUGH = /* glsl */ `
if (vReef.w > 2.5) {
  float rfEdge = 1.0 - saturate(dot(normal, geometryViewDir)), rfSoft = rfIs(3.0) ? 1.0 : 0.45;
  reflectedLight.indirectDiffuse *= 1.0 + rfSoft * (0.25 + 0.9 * rfEdge * rfEdge);
  #if NUM_DIR_LIGHTS > 0
  reflectedLight.directDiffuse += saturate(0.35 - dot(normal, directionalLights[0].direction)) * 0.4 * rfSoft * directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb;
  #endif
}`;

/** Add the reef skin to a material's shader. Call it after addDetail(shader, "reef", ...). */
export function addReef(shader: WebGLProgramParametersWithUniforms, time: { value: number }) {
  shader.uniforms.uTime = time;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nuniform float uTime;\nattribute vec4 aReef;\nattribute vec2 aFlex;\nvarying vec4 vReef;\nvarying vec3 vRfN;")
    .replace("#include <begin_vertex>", `#include <begin_vertex>
      vReef = aReef;
      vRfN = normal;
      if (aFlex.x > 0.0) {
        // the swell pushes all of it to and fro, and each tentacle wanders a little on its own
        float surge = uTime * 0.8 + modelMatrix[3].x * 1.7 + position.x * 1.4, own = uTime * 1.3 + aFlex.y;
        transformed += aFlex.x * vec3(0.65 * sin(surge) + 0.45 * sin(own), 0.18 * sin(own * 0.7 + 1.0), 0.35 * cos(surge * 0.8) + 0.45 * cos(own * 0.83));
      }`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${PARS}`)
    .replace("#include <color_fragment>", `#include <color_fragment>\n${COLOR}`)
    .replace("#include <emissivemap_fragment>", `${BUMP}\n#include <emissivemap_fragment>`)
    .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${THROUGH}`);
}
