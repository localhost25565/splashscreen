// Fine surface detail for the showcase look: grain, pits and bumps worked out per pixel from 3D noise, on top of the
// vertex colors (no texture files). Rock and wood get a rough, pitted skin, leaves a soft mottle and light shining
// through them, the gravel bed separate grains. The sun's rippling light net (caustics) falls on all of it.
//
// Everything scales with `detail` (0 = the plain vertex-color look), so it can be switched on and off live.
import type { MeshStandardMaterial, WebGLProgramParametersWithUniforms } from "three";

/** how strong the per-pixel detail is: 1 in the showcase look, 0 without it */
export const detail = { value: 0 };
/** how much finer still, on High (config/finish.ts): mottled and speckled leaves, sharp grain on rough stone and wood, rounded gravel */
export const natural = { value: 0 };
/** the light net from the rippling surface on plants, decor and scenery (0 = none) */
export const netStrength = { value: 0 };
/** the water line: the light net and wet sheen only show below it */
export const waterLine = { value: 3 };

export type DetailKind = "hard" | "leaf" | "floor" | "moss" | "reef" | "stone" | "craft" | "gear";

/** the light net on its own, for shaders without the rest (the lifelike fish) */
export const LIGHT_NET = /* glsl */ `
// the light net a rippling surface throws: thin bright lines that wander and cross
float sdNet(vec2 p, float t) {
  float a = sin(p.x * 3.1 + t * 0.9 + sin(p.y * 2.3 + t * 0.6)), b = sin(p.y * 3.7 - t * 0.7 + sin(p.x * 2.1 - t * 0.5));
  float c = sin(p.x * 6.3 - t * 1.3 + sin(p.y * 4.7 + t)), d = sin(p.y * 7.1 + t * 1.1 + sin(p.x * 4.1 - t * 0.8));
  return pow(clamp(1.0 - abs(a + b) * 0.5, 0.0, 1.0), 6.0) + 0.45 * pow(clamp(1.0 - abs(c + d) * 0.5, 0.0, 1.0), 7.0);
}`;

/** value noise with its slope, for any shader that draws its surface per pixel (addDetail brings it along) */
export const NOISE = /* glsl */ `
float sdHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
// value noise and its slope: x = the noise (0..1), yzw = how it changes along each axis
vec4 sdNoise(vec3 x) {
  vec3 i = floor(x), w = fract(x);
  vec3 u = w * w * w * (w * (w * 6.0 - 15.0) + 10.0);
  vec3 du = 30.0 * w * w * (w * (w - 2.0) + 1.0);
  float a = sdHash(i), b = sdHash(i + vec3(1, 0, 0)), c = sdHash(i + vec3(0, 1, 0)), d = sdHash(i + vec3(1, 1, 0));
  float e = sdHash(i + vec3(0, 0, 1)), f = sdHash(i + vec3(1, 0, 1)), g = sdHash(i + vec3(0, 1, 1)), h = sdHash(i + vec3(1, 1, 1));
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f, k7 = -a + b + c - d + e - f - g + h;
  return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z,
    du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y));
}
// a few octaves of it, coarse to fine: each half as strong and a bit over twice as fine as the last
vec4 sdFbm(vec3 p, float freq) {
  vec4 s = vec4(0.0);
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    vec4 n = sdNoise(p * freq);
    s += vec4(n.x * a, n.yzw * a * freq);
    a *= 0.5;
    freq *= 2.17;
    p += vec3(3.1, 7.7, 1.3);
  }
  return s;
}
${LIGHT_NET}`;

/** what each kind of surface does with the noise: `n` (x = height, yzw = slope), and it may change the color and roughness */
const SURFACE: Record<DetailKind, string> = {
  // rock, wood, coral: a pitted skin, darker in the hollows, worn paler on the high spots
  hard: /* glsl */ `
    vec4 n = sdFbm(vSdP, 5.5);
    vec4 fine = sdNoise(vSdP * 58.0);
    sdSlope = n.yzw * 0.052 + fine.yzw * 0.0032;
    float v = smoothstep(0.24, 0.72, n.x);
    diffuseColor.rgb *= mix(1.0, (0.62 + 0.62 * v) * (0.9 + 0.2 * fine.x), detail);
    sdRough = mix(0.5, 0.95, v);
    if (uNatural > 0.01) {
      // grit you can see up close, dirt in the hollows, and a dull skin: worn stone and old wood don't shine
      vec4 grit = sdNoise(vSdP * 27.0), dust = sdNoise(vSdP * 131.0);
      float px = length(fwidth(vSdP)), near = 1.0 - smoothstep(0.004, 0.014, px);
      sdSlope += uNatural * (grit.yzw * 0.011 + dust.yzw * 0.0035 * near);
      diffuseColor.rgb *= mix(1.0, (0.66 + 0.5 * smoothstep(0.2, 0.75, grit.x)) * (1.0 + 0.5 * (dust.x - 0.5) * near), uNatural);
      // (moss and clay are duller than paint)
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(1.06, 1.0, 0.86), 0.22 * uNatural);
      sdRough = mix(sdRough, 0.8 + 0.2 * grit.x, uNatural);
    }`,
  // leaves: a gentle mottle and fine veining, a waxy sheen
  leaf: /* glsl */ `
    vec4 n = sdNoise(vSdP * 9.0);
    vec4 fine = sdNoise(vSdP * 46.0);
    sdSlope = n.yzw * 0.016 + fine.yzw * 0.0042;
    diffuseColor.rgb *= mix(1.0, 0.8 + 0.3 * n.x + 0.14 * fine.x, detail);
    sdRough = 0.5 + 0.2 * n.x;
    if (uNatural > 0.01) {
      // no two leaves are one green: some stand bluish and dark, some olive, some fresh; and a grown leaf is blotched,
      // with brown specks where algae and age have got at it
      float leaf = sdNoise(vSdP * 1.9 + 11.0).x, blot = sdFbm(vSdP + 5.0, 6.0).x;
      vec3 c = diffuseColor.rgb;
      c = mix(vec3(dot(c, vec3(0.25, 0.65, 0.1))), c, 0.74);
      c *= mix(vec3(0.74, 0.92, 0.94), vec3(1.14, 1.04, 0.88), smoothstep(0.25, 0.75, leaf));
      c *= 0.8 + 0.5 * smoothstep(0.25, 0.7, blot);
      float px = length(fwidth(vSdP)), speck = smoothstep(0.7, 0.8, sdNoise(vSdP * 38.0 + 3.0).x) * smoothstep(0.42, 0.62, blot + (leaf - 0.5) * 0.3) * (1.0 - smoothstep(0.008, 0.03, px));
      c = mix(c, vec3(0.085, 0.06, 0.022), speck * 0.5);
      diffuseColor.rgb = mix(diffuseColor.rgb, c, uNatural);
    }`,
  // the lifelike reef pieces (they draw their own skin: see reefSkin.ts): worn rock and coral, and smooth soft parts
  reef: /* glsl */ `
    vec4 n = sdFbm(vSdP, 5.5);
    float stone = step(vReef.w, 2.5), v = smoothstep(0.24, 0.72, n.x);
    sdSlope = n.yzw * 0.03 * stone;
    diffuseColor.rgb *= mix(1.0, mix(0.9 + 0.2 * n.x, 0.74 + 0.42 * v, stone), detail);`,
  // the lifelike stones (they draw their own skin: see stoneSkin.ts): crags and sandstone are worn, pebbles and clay smooth
  stone: /* glsl */ `
    vec4 n = sdFbm(vSdP, 5.5);
    float crag = step(2.5, vStone.w) * step(vStone.w, 4.5), v = smoothstep(0.24, 0.72, n.x);
    sdSlope = n.yzw * (0.004 + 0.022 * crag);
    diffuseColor.rgb *= mix(1.0, mix(0.92 + 0.16 * n.x, 0.76 + 0.4 * v, crag), detail);`,
  // the ornaments (they draw their own skin: see craftSkin.ts): a little uneven, no more
  craft: /* glsl */ `
    diffuseColor.rgb *= mix(1.0, 0.88 + 0.24 * sdFbm(vSdP, 5.5).x, detail);`,
  // the gear (it draws its own skin: see gearSkin.ts): made in a factory, so nothing is added to it
  gear: "",
  // moss: a deep, matte pile
  moss: /* glsl */ `
    vec4 n = sdFbm(vSdP, 9.0);
    sdSlope = n.yzw * 0.05;
    diffuseColor.rgb *= mix(1.0, 0.45 + 1.0 * n.x, detail);
    sdRough = 0.95;`,
  // the bed: separate grains, each its own shade, with dark gaps between them
  floor: /* glsl */ `
    vec4 n = sdFbm(vSdP, 7.0);
    vec4 grain = sdNoise(vSdP * 52.0);
    vec4 fine = sdNoise(vSdP * 120.0);
    sdSlope = n.yzw * 0.03 + grain.yzw * 0.0075 + fine.yzw * 0.003;
    diffuseColor.rgb *= mix(1.0, (0.74 + 0.4 * n.x) * (0.76 + 0.44 * smoothstep(0.15, 0.8, grain.x)) * (0.85 + 0.3 * fine.x), detail);
    sdRough = 0.65 + 0.3 * grain.x;`,
};

/** Add the detail to a material's shader. Call it from the material's onBeforeCompile, after its own changes. */
export function addDetail(shader: WebGLProgramParametersWithUniforms, kind: DetailKind, time: { value: number }) {
  shader.uniforms.detail = detail;
  shader.uniforms.uNatural = natural;
  shader.uniforms.uNet = netStrength;
  shader.uniforms.uNetTime = time;
  shader.uniforms.uWaterLine = waterLine;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vSdP;\nvarying vec3 vSdW;")
    .replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      {
        vec4 sdW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          sdW = instanceMatrix * sdW;
        #endif
        vSdW = (modelMatrix * sdW).xyz;
        // the grain sticks to a piece as it is moved (its own space), and to the spot for scenery that never moves
        #ifdef USE_INSTANCING
          vSdP = vSdW;
        #else
          vSdP = position;
        #endif
      }`,
    );
  const leafy = kind === "leaf" || kind === "moss";
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>
      uniform float detail, uNatural, uNet, uNetTime, uWaterLine;
      #ifndef USE_NORMALMAP_OBJECTSPACE
        uniform mat3 normalMatrix;
      #endif
      varying vec3 vSdP;
      varying vec3 vSdW;
      ${NOISE}`,
    )
    .replace("#include <color_fragment>", `#include <color_fragment>\nvec3 sdSlope = vec3(0.0);\nfloat sdRough = 0.8;\nif (detail > 0.001) {${SURFACE[kind]}\n}`)
    .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, sdRough, detail);")
    .replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      if (detail > 0.001) {
        #ifdef USE_INSTANCING
          vec3 sdG = mat3(viewMatrix) * sdSlope;
        #else
          vec3 sdG = normalMatrix * sdSlope;
        #endif
        // far away the bumps are finer than a pixel: fade them out rather than let them sparkle
        float sdFar = 1.0 - smoothstep(9.0, 30.0, length(vViewPosition));
        normal = normalize(normal - (sdG - normal * dot(sdG, normal)) * detail * (0.35 + 0.65 * sdFar));
      }`,
    )
    .replace(
      "#include <lights_fragment_end>",
      `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      if (detail > 0.001) {
        vec3 sdL = directionalLights[0].direction;
        ${
          leafy
            ? `// sunlight coming through the leaf from behind, warm and yellow-green
        float sdBack = saturate(-dot(normal, sdL)) * 0.55 + pow(saturate(dot(-sdL, geometryViewDir)), 4.0) * 0.6;
        reflectedLight.directDiffuse += sdBack * detail * directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb * mix(vec3(1.15, 1.25, 0.55), vec3(0.95, 1.05, 0.5), uNatural);`
            : ""
        }
        // the net of light under the water line: it brightens the direct light, so it stays out of the shade
        float sdNetK = sdNet(vSdW.xz + vSdW.y * vec2(0.35, -0.2), uNetTime) * smoothstep(uWaterLine + 0.05, uWaterLine - 0.25, vSdW.y);
        reflectedLight.directDiffuse *= 1.0 + sdNetK * uNet * smoothstep(-0.1, 0.6, dot(normal, sdL));
      }
      #endif`,
    );
}

/** a material whose only shader change is the detail */
export function withDetail<M extends MeshStandardMaterial>(m: M, kind: DetailKind, time: { value: number }): M {
  m.onBeforeCompile = (shader) => addDetail(shader, kind, time);
  m.customProgramCacheKey = () => `detail-${kind}`;
  return m;
}
