// What a crab's burrow looks like up close, worked out per pixel (no texture files). The mouth is a flat disc: the shader follows
// each ray down into a round shaft under it and lights what it meets there, so it looks deep from every side. The mud round it
// and the lumps are damp: darker than the ground, crumbly, with a faint shine.
import { MeshStandardMaterial, type WebGLProgramParametersWithUniforms } from "three";
import { timeUniform } from "./materials";
import { addDetail, NOISE } from "./surfaceDetail";

const noise = (fs: string) => (fs.includes("vec4 sdNoise(") ? "" : NOISE);

/** down the shaft: `aDeep` is how deep it goes, the mouth's half width being 1 */
export const holeMat = new MeshStandardMaterial({ roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
holeMat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float aDeep;\nvarying vec3 vHoP, vHoC;\nvarying float vHoD;")
    .replace("#include <begin_vertex>", /* glsl */ `#include <begin_vertex>
      vHoP = position;
      vHoD = aDeep;
      vHoC = (inverse(modelMatrix * instanceMatrix) * vec4(cameraPosition, 1.0)).xyz;`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec3 vHoP, vHoC;\nvarying float vHoD;\n${noise(shader.fragmentShader)}`)
    .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
    {
      float a = atan(vHoP.x, vHoP.z), ragged = 0.16 * (sdNoise(vec3(sin(a) * 2.6, cos(a) * 2.6, 4.0)).x - 0.5) + 0.1 * (sdNoise(vec3(sin(a) * 7.0, cos(a) * 7.0, 9.0)).x - 0.5);
      if (length(vHoP.xz) > 0.98 + ragged * 0.6) discard;
      // the shaft slants away from the heap as it goes down
      vec3 d = normalize(vHoP - vHoC);
      vec2 lean = vec2(0.0, 0.32), q = vHoP.xz, v = d.xz - lean * d.y;
      float A = max(dot(v, v), 1e-5), B = dot(q, v), C = dot(q, q) - 1.1, down = max(1e-4, -d.y);
      float t = min((-B + sqrt(max(0.0, B * B - A * C))) / A, vHoD / down);
      vec3 hit = vHoP + d * t;
      float deep = -hit.y;
      vec4 clod = sdNoise(hit * 3.2), grit = sdNoise(hit * 11.0);
      // (daylight barely gets past the rim)
      diffuseColor.rgb *= (0.35 + 0.5 * clod.x + 0.45 * grit.x) * 0.8 * exp(-deep * 2.1);
    }`);
};
holeMat.customProgramCacheKey = () => "burrow-hole";

/** the ring round it and the lumps */
export const mudMat = new MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
mudMat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
  addDetail(shader, "floor", timeUniform); // (the same grains as the ground)
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vMuP;")
    .replace("#include <project_vertex>", "#include <project_vertex>\n// (the grain sticks to a lump as it is carried)\nvMuP = position * length(instanceMatrix[0].xyz) + 3.0 * instanceMatrix[0].xyz / max(1e-4, length(instanceMatrix[0].xyz));");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec3 vMuP;\n${noise(shader.fragmentShader)}`)
    .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
      vec4 muClod = sdNoise(vMuP * 31.0), muGrit = sdNoise(vMuP * 95.0);
      diffuseColor.rgb *= (0.42 + 0.5 * muClod.x) * (0.62 + 0.75 * smoothstep(0.2, 0.75, muGrit.x));`)
    .replace("#include <roughnessmap_fragment>", "float roughnessFactor = 0.5 + 0.35 * muGrit.x;")
    .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(normal - mat3(viewMatrix) * (muClod.yzw * 0.6 + muGrit.yzw * 0.55) * (1.0 - smoothstep(0.004, 0.02, length(fwidth(vMuP)))));");
};
mudMat.customProgramCacheKey = () => "burrow-mud";
