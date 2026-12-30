// The cleanup crew's and the dead leaves' surface, worked out per pixel (no texture files): the grain of a springtail's
// skin, an isopod's pitted, powdered plates, a dry leaf's veins and spots. The crew's legs step in the vertex shader:
// `aGait` (per animal) is how far into its stride it is and how hard it is walking.
import { DoubleSide, MeshStandardMaterial, type WebGLProgramParametersWithUniforms } from "three";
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
      .replace("#include <common>", `#include <common>\nvarying vec3 cwAt;\n${shader.fragmentShader.includes("vec4 sdNoise(") ? "" : NOISE}\n${key === "leaf" ? "varying vec2 cwUv;" : ""}`)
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

export const isopodMat = skin("isopod", { roughness: 0.62 }, STEP, `{
  float cwPit = sdNoise(cwAt * 62.0).x, cwBloom = sdNoise(cwAt * 27.0).x;
  diffuseColor.rgb *= 0.86 + 0.28 * cwPit;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.68, 0.66), smoothstep(0.62, 0.86, cwBloom) * 0.35);
}`);

export const springtailMat = skin("springtail", { roughness: 0.5, emissive: 0x22211e }, STEP, `{
  diffuseColor.rgb *= 0.9 + 0.2 * sdNoise(cwAt * 45.0).x;
}`);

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
