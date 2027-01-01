// What a shrimp's shed shell looks like, worked out per pixel (no texture files): clear, thin skin that shows mostly at its
// edges and creases, a little milky. As it is eaten and falls apart, holes open in it and spread.
import { MeshStandardMaterial, type WebGLProgramParametersWithUniforms } from "three";
import { timeUniform } from "./materials";
import { addDetail, NOISE } from "./surfaceDetail";

export interface MoltMaterial extends MeshStandardMaterial {
  /** how much of it is left, 1 .. 0 */
  userData: { left: { value: number } };
}

/** one shell's own material (they all share a program) */
export function moltMaterial(): MoltMaterial {
  const m = new MeshStandardMaterial({ color: 0xf0e6d2, roughness: 0.28, metalness: 0, transparent: true, depthWrite: false }) as MoltMaterial, left = { value: 1 };
  m.userData = { left };
  m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    addDetail(shader, "gear", timeUniform); // (the net of light, and no grain of its own)
    shader.uniforms.uLeft = left;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMoP;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMoP = position;");
    const fs = shader.fragmentShader;
    shader.fragmentShader = fs
      .replace("#include <common>", `#include <common>\nvarying vec3 vMoP;\nuniform float uLeft;\n${fs.includes("vec4 sdNoise(") ? "" : NOISE}`)
      .replace("#include <opaque_fragment>", /* glsl */ `
      {
        float torn = sdNoise(vMoP * 15.0).x * 0.7 + sdNoise(vMoP * 47.0 + 5.0).x * 0.3, hole = 1.0 - uLeft;
        float keep = smoothstep(hole * 0.95 - 0.12, hole * 0.95 - 0.06, torn);
        float edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 1.7);
        // (a frayed, milky rim round each hole)
        float rim = (1.0 - smoothstep(0.0, 0.1, torn - hole * 0.95 + 0.09)) * step(0.03, hole);
        diffuseColor.a = keep * clamp(0.1 + 0.62 * edge + 0.16 * rim + 0.05 * sdNoise(vMoP * 30.0).x, 0.0, 0.85);
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "molt";
  return m;
}
