// The cleanup crew's and the dead leaves' surface, worked out per pixel (no texture files): the grain of a springtail's
// skin, an isopod's pitted, powdered plates, a dry leaf's veins and spots. The crew's legs step in the vertex shader:
// `aGait` (per animal) is how far into its stride it is and how hard it is walking.
import { DoubleSide, MeshStandardMaterial, type WebGLProgramParametersWithUniforms } from "three";
import type { CrewId } from "#config/crew";
import { timeUniform } from "./materials";
import { NOISE, addDetail } from "./surfaceDetail";

function skin(key: string, params: ConstructorParameters<typeof MeshStandardMaterial>[0], vertex: { head: string; move: string }, pixel: string) {
  const mat = new MeshStandardMaterial({ vertexColors: true, ...params });
  mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    addDetail(shader, "gear", timeUniform); // (the net of light, and no grain of its own)
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 cwAt;\n${vertex.head}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\ncwAt = position;\n${vertex.move}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 cwAt;\n${shader.fragmentShader.includes("vec4 sdNoise(") ? "" : NOISE}\n${key === "leaf" ? "varying vec2 cwUv;" : key === "isopod-pied" ? "varying float cwOwn;" : ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${pixel}`);
  };
  mat.customProgramCacheKey = () => `crew-${key}`;
  return mat;
}

const STEP = {
  head: "attribute vec2 aLeg;\nattribute vec2 aGait;",
  move: `{
  float cwS = aGait.x + aLeg.x;
  transformed.x += sin(cwS) * 0.075 * aLeg.y * aGait.y;
  transformed.y += max(0.0, cos(cwS)) * 0.055 * aLeg.y * aGait.y;
}`,
};

/** an isopod's powder: an even, fine bloom over the whole shell, rubbed off a little along the ridge of its back. `under`
 *  colors the shell first */
const powder = (under = "") => `{
  ${under}
  float fine = 1.0 - smoothstep(0.25, 0.9, length(fwidth(cwAt)) * 120.0);
  float grain = mix(0.5, sdNoise(cwAt * 120.0).x, fine), cloud = sdNoise(cwAt * vec3(9.0, 9.0, 14.0)).x;
  float shell = smoothstep(0.075, 0.095, cwAt.y) * step(abs(cwAt.x), 0.505);
  float rubbed = (1.0 - smoothstep(0.02, 0.07, abs(cwAt.z))) * smoothstep(0.45, 0.8, cloud);
  diffuseColor.rgb *= 0.86 + 0.28 * grain;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.75 + vec3(0.13, 0.13, 0.145), shell * (0.2 + 0.22 * grain) * (1.0 - 0.75 * rubbed));
}`;
const isopodMat = skin("isopod", { roughness: 0.68 }, STEP, powder());
/** the piebald ones: cream patches on the dark shell, placed anew on each animal */
const piedMat = skin("isopod-pied", { roughness: 0.62 }, { head: `${STEP.head}\nvarying float cwOwn;`, move: `${STEP.move}\ncwOwn = float(gl_InstanceID);` }, powder(`
  float patchy = sdNoise(vec3(cwAt.x * 7.5, cwAt.z * 8.0, cwOwn * 3.7 + 1.3)).x + (sdNoise(cwAt * 34.0 + cwOwn).x - 0.5) * 0.3;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40, 0.32, 0.23), smoothstep(0.55, 0.64, patchy) * step(0.075, cwAt.y) * step(abs(cwAt.x), 0.505));`));

const springtailMat = skin("springtail", { roughness: 0.5, emissive: 0x22211e }, STEP, `{
  diffuseColor.rgb *= 0.9 + 0.2 * sdNoise(cwAt * 45.0).x;
}`);

/** the plump ones: matte, finely pebbled skin */
const plumpMat = skin("plump", { roughness: 0.66 }, STEP, `{
  float fine = 1.0 - smoothstep(0.25, 0.9, length(fwidth(cwAt)) * 90.0);
  diffuseColor.rgb *= 1.0 + (sdNoise(cwAt * 90.0).x - 0.5) * 0.34 * fine;
}`);

export const CREW_MAT: Record<CrewId, MeshStandardMaterial> = {
  springtail: springtailMat, isopod: isopodMat, isopodBlue: isopodMat, isopodPied: piedMat, springtailOrange: plumpMat, springtailBlue: plumpMat,
};

export const leafMat = skin("leaf", { roughness: 0.9, side: DoubleSide }, { head: "varying vec2 cwUv;", move: "cwUv = uv;" }, `{
  float u = cwUv.x, k = abs(cwUv.y);
  float mid = 1.0 - smoothstep(0.02, 0.06, k * (1.1 - u));
  float side = abs(fract((u - k * 0.32) * 8.0 + 0.04 * sin(k * 9.0)) - 0.5);
  float vein = max(mid, (1.0 - smoothstep(0.03, 0.11, side)) * (1.0 - smoothstep(0.75, 0.95, k)));
  float net = sdNoise(cwAt * 38.0).x, spot = sdNoise(cwAt * 13.0).x;
  diffuseColor.rgb *= 0.82 + 0.36 * net;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.55, 1.42, 1.2), vein * 0.7);
  diffuseColor.rgb *= 1.0 - 0.5 * smoothstep(0.68, 0.82, spot);
}`);
