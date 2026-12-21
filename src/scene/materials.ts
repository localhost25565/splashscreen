// Shared materials + small shader patches (sway for plants, caustics for the floor).
import { DoubleSide, MeshStandardMaterial } from "three";
import { gfxUniforms } from "#graphics";
import { fishFx } from "#models/fish/swimMaterial";

export const timeUniform = { value: 0 };

/** Vertex-colored material used by rocks, decor, gear (hard or smooth edges come from each geometry's normals). */
export const decorMat = new MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.8 });

/** Glow-in-the-dark decor: the vertex colors also shine on their own, more the darker the tank (`glowAmount`, set from
 *  the Tank Light's strength in stage.ts: 1 with the lamp off, a faint sheen with it on). */
export const glowAmount = { value: 1 };
export const glowMat = decorMat.clone();
glowMat.onBeforeCompile = (shader) => {
  shader.uniforms.uGlow = glowAmount;
  shader.uniforms.uGlowPass = fishFx.glowPass;
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nuniform float uGlow;\nuniform float uGlowPass;")
    // the night glow pass (systems/fishGlow.ts) draws these flat in their own green, to be laid above the night tint
    .replace("#include <opaque_fragment>", "#include <opaque_fragment>\n#ifdef USE_COLOR\nif (uGlowPass > 0.5) {\nfloat top = max(max(vColor.r, vColor.g), max(vColor.b, 0.001));\ngl_FragColor = vec4(pow(vColor.rgb / top, vec3(2.2)) * (0.3 + 0.7 * smoothstep(0.3, 0.95, top)) * (0.65 + 0.35 * abs(dot(normalize(normal), normalize(vViewPosition)))), 1.0);\n}\n#endif")
    .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance += vColor.rgb * uGlow;\n#endif");
};
glowMat.customProgramCacheKey = () => "glowDecor";

/** Plants sway in the vertex shader based on height (attribute-free: uses local y). */
export const plantMat = new MeshStandardMaterial({
  vertexColors: true,
  flatShading: false,
  roughness: 0.7,
  side: DoubleSide,
});
plantMat.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = timeUniform;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nuniform float uTime;\nattribute float aRoot;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      // sways about aRoot: the gravel for most plants, the point a leaf leaves its stiff stem for others
      float h = max(position.y - aRoot, 0.0);
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = modelMatrix[3].xyz;
      #endif
      float ph = ip.x * 1.7 + ip.z * 2.3;
      float k = h * h * 0.06;
      transformed.x += sin(uTime * 1.3 + ph + h * 0.9) * k;
      transformed.z += cos(uTime * 1.1 + ph * 1.3 + h * 0.7) * k * 0.6;`,
    );
};
plantMat.customProgramCacheKey = () => "plantSway";

/** Gravel floor with animated caustic light ripples. */
export const floorMat = new MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.95 });
export const causticStrength = { value: 0.2 };
floorMat.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = timeUniform;
  shader.uniforms.uCaustic = causticStrength;
  shader.uniforms.uC2 = gfxUniforms.caustic2;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;")
    .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;\nuniform float uTime;\nuniform float uCaustic;\nuniform float uC2;")
    .replace(
      "#include <dithering_fragment>",
      `float c1 = sin(vWPos.x * 3.1 + uTime * 0.9 + sin(vWPos.z * 2.3 + uTime * 0.6));
       float c2 = sin(vWPos.z * 3.7 - uTime * 0.7 + sin(vWPos.x * 2.1 - uTime * 0.5));
       float c = pow(clamp(1.0 - abs(c1 + c2) * 0.5, 0.0, 1.0), 6.0);
       // High graphics: a finer, faster second layer so the light net looks like real caustics
       float d1 = sin(vWPos.x * 7.3 - uTime * 1.4 + sin(vWPos.z * 5.1 + uTime * 1.1));
       float d2 = sin(vWPos.z * 8.1 + uTime * 1.2 + sin(vWPos.x * 4.7 - uTime * 0.9));
       c += uC2 * 0.55 * pow(clamp(1.0 - abs(d1 + d2) * 0.5, 0.0, 1.0), 8.0);
       gl_FragColor.rgb += c * uCaustic * vec3(0.75, 0.95, 1.0);
       #include <dithering_fragment>`,
    );
};
floorMat.customProgramCacheKey = () => "floorCaustic";
