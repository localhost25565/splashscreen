// The ants' surface and their nest, worked out per pixel (no texture files): glossy or downy chitin, brood and food, and
// the tunnels seen through the front glass. The nest is one sheet just inside the glass; each pixel asks how far it is from
// the passages (capsules, in the sheet's own x and y) and draws the hollow there: a dark back wall, a shaded roof, a floor
// that catches the light, and a rim of packed damp soil. Legs step in the vertex shader, as for the cleanup crew.
import { Color, MeshStandardMaterial, Vector4, type WebGLProgramParametersWithUniforms } from "three";
import { timeUniform } from "./materials";
import { NOISE, addDetail } from "./surfaceDetail";

function chitin(key: string, params: ConstructorParameters<typeof MeshStandardMaterial>[0], pixel: string, legs = true) {
  const mat = new MeshStandardMaterial({ vertexColors: true, ...params });
  mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    addDetail(shader, "gear", timeUniform);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 antAt;\n${legs ? "attribute vec2 aLeg;\nattribute vec2 aGait;" : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nantAt = position;\n${legs ? `{
  float s = aGait.x + aLeg.x;
  transformed.x += sin(s) * 0.09 * aLeg.y * aGait.y;
  transformed.y += max(0.0, cos(s)) * 0.06 * aLeg.y * aGait.y;
}` : ""}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 antAt;\n${shader.fragmentShader.includes("vec4 sdNoise(") ? "" : NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${pixel}`);
  };
  mat.customProgramCacheKey = () => `ant-${key}`;
  return mat;
}

/** harvester ants: smooth, hard and glossy, finely grained close up */
export const harvesterMat = chitin("harvester", { roughness: 0.3 }, `{
  float fine = 1.0 - smoothstep(0.25, 0.9, length(fwidth(antAt)) * 170.0);
  diffuseColor.rgb *= 1.0 + (sdNoise(antAt * vec3(60.0, 170.0, 170.0)).x - 0.5) * 0.5 * fine;
}`);
/** garden ants: a silky down of hairs lying toward the tail, too fine to see one by one, that shines silver along the edges */
export const gardenMat = chitin("garden", { roughness: 0.42 }, `{
  float fine = 1.0 - smoothstep(0.25, 0.9, length(fwidth(antAt)) * 210.0);
  float down = mix(0.5, sdNoise(antAt * vec3(50.0, 210.0, 210.0)).x, fine);
  float edge = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.32, 0.27), (0.05 + 0.4 * edge * edge) * (0.55 + 0.9 * down));
}`);
export const broodMat = chitin("brood", { roughness: 0.55, emissive: 0x1a1712 }, `diffuseColor.rgb *= 0.9 + 0.18 * sdNoise(antAt * 14.0).x;`, false);
export const seedMat = chitin("seed", { roughness: 0.75 }, `diffuseColor.rgb *= 0.82 + 0.36 * sdNoise(antAt * vec3(5.0, 22.0, 22.0)).x;`, false);
export const honeyMat = chitin("honey", { roughness: 0.08, transparent: true, opacity: 0.88, emissive: 0x3a2000 }, "", false);
export const grainMat = chitin("grain", { roughness: 0.95 }, `diffuseColor.rgb *= 0.75 + 0.5 * sdNoise(antAt * 9.0).x;`, false);

/** the most passages one nest is drawn with */
export const NEST_MAX = 48;

export const nestUniforms = {
  /** each passage's two ends (ax, ay, bx, by) and its half height */
  uSeg: { value: Array.from({ length: NEST_MAX }, () => new Vector4()) },
  uRad: { value: new Float32Array(NEST_MAX) },
  uCount: { value: 0 },
  /** the soil they dig in */
  uSoil: { value: new Color(0x6b4a2f) },
};

export const nestMat = new MeshStandardMaterial({ roughness: 0.95, transparent: true, depthWrite: false });
nestMat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
  Object.assign(shader.uniforms, nestUniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 nestAt;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nnestAt = position;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>
varying vec3 nestAt;
uniform vec4 uSeg[${NEST_MAX}];
uniform float uRad[${NEST_MAX}];
uniform int uCount;
uniform vec3 uSoil;
${NOISE}`)
    .replace("#include <color_fragment>", `#include <color_fragment>
{
  vec2 p = nestAt.xy;
  // (ragged walls, as dug grain by grain)
  float rag = (sdNoise(vec3(p * 55.0, 0.0)).x - 0.5) * 0.014 + (sdNoise(vec3(p * 17.0, 3.0)).x - 0.5) * 0.012;
  float d = 1e3, r = 1.0;
  vec2 from = vec2(0.0, 1.0);
  for (int i = 0; i < ${NEST_MAX}; i++) {
    if (i >= uCount) break;
    vec2 a = uSeg[i].xy, ab = uSeg[i].zw - a, ap = p - a;
    vec2 off = ap - ab * clamp(dot(ap, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    float k = length(off) - uRad[i];
    if (k < d) { d = k; from = off; r = uRad[i]; }
  }
  d += rag;
  if (d > 0.012) discard;
  float grain = sdNoise(vec3(p * 120.0, 1.0)).x;
  float up = from.y / max(length(from), 1e-4);
  float wall = smoothstep(-r, 0.0, d);
  // the back of the hollow is in shadow; toward the walls the soil comes forward again, lit from above on the floor
  vec3 col = uSoil * (0.2 + 0.16 * grain);
  col = mix(col, uSoil * (up < 0.0 ? 1.0 - 0.65 * up : 0.55 - 0.4 * up) * (0.8 + 0.4 * grain), wall * wall);
  // the packed rim round it
  col = mix(col, uSoil * (up < 0.0 ? 1.55 : 0.8), smoothstep(-0.006, 0.0, d) * (1.0 - smoothstep(0.003, 0.008, d)));
  diffuseColor.rgb = d > 0.006 ? uSoil * 0.45 : col;
  diffuseColor.a = 1.0 - smoothstep(0.004, 0.012, d);
}`);
};
nestMat.customProgramCacheKey = () => "ant-nest";
