// What a snail's trail looks like, per pixel (no texture files; the maps are worked out by systems/trails.ts): on the ground a
// shallow, crumbling furrow, on the glass the winding marks where its rasping tongue took the algae film off.
import { type Material, type Texture, Vector2, type WebGLProgramParametersWithUniforms } from "three";

export const trailLook = {
  on: { value: 0 },
  /** how far the ground is pressed down (below 0.5) or heaped up (above), over the whole floor */
  ground: { value: null as Texture | null },
  /** how clean the glass is grazed: the front pane in the lower half, the back in the upper */
  glass: { value: null as Texture | null },
  /** the tank's width and depth; its height is `tall` */
  size: { value: new Vector2(1, 1) },
  tall: { value: 1 },
};

const PARS = /* glsl */ `
uniform float uTrailOn;
uniform sampler2D uTrailMap;
uniform vec2 uTrailSize;`;

/** the ground shows the trails. Call it after everything else has been added to the ground's material */
export function addFurrows(mat: Material) {
  const before = mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    before(shader, renderer);
    Object.assign(shader.uniforms, { uTrailOn: trailLook.on, uTrailMap: trailLook.ground, uTrailSize: trailLook.size });
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>${PARS}`)
      .replace("#include <roughnessmap_fragment>", /* glsl */ `
      vec2 trSlope = vec2(0.0);
      if (uTrailOn > 0.5) {
        // (grains roll in from the sides: the edge is crumbled)
        vec2 p = vWPos.xz, g = floor(p / 0.009), jag = fract(sin(vec2(dot(g, vec2(127.1, 311.7)), dot(g, vec2(269.5, 183.3)))) * 43758.5453) - 0.5;
        p += jag * 0.022 + 0.011 * sin(p.yx * vec2(31.0, 37.0) + 2.0 * sin(p * vec2(19.0, 23.0)));
        vec2 at = p / uTrailSize + 0.5, e = vec2(0.04) / uTrailSize;
        float h = texture2D(uTrailMap, at).r * 2.0 - 1.0;
        trSlope = vec2(texture2D(uTrailMap, at + vec2(e.x, 0.0)).r - texture2D(uTrailMap, at - vec2(e.x, 0.0)).r, texture2D(uTrailMap, at + vec2(0.0, e.y)).r - texture2D(uTrailMap, at - vec2(0.0, e.y)).r) * 2.0;
        // (less light reaches the bottom of it; the ridges catch more)
        diffuseColor.rgb *= 1.0 + 0.42 * clamp(h, -1.0, 0.0) + 0.3 * max(0.0, h);
      }
      #include <roughnessmap_fragment>`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(normal - mat3(viewMatrix) * vec3(trSlope.x, 0.0, trSlope.y) * 1.3);");
  };
}

/** the algae film is gone where a snail has grazed: `alW` is the point on the glass (see algaeSkin.ts) */
export function addGrazed(shader: WebGLProgramParametersWithUniforms) {
  Object.assign(shader.uniforms, { uTrailOn: trailLook.on, uTrailMap: trailLook.glass, uTrailSize: trailLook.size, uTrailTall: trailLook.tall });
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vAlW;")
    .replace("vec4 mvPosition = viewMatrix * alW;", "vAlW = alW.xyz;\nvec4 mvPosition = viewMatrix * alW;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec3 vAlW;\nuniform float uTrailTall;${PARS}`)
    // (only on the front and back panes: a snail climbs no others)
    .replace("if (diffuseColor.a < 0.004) discard;", /* glsl */ `if (uTrailOn > 0.5 && abs(vAlW.z) > uTrailSize.y * 0.12) {
        float gone = texture2D(uTrailMap, vec2(vAlW.x / uTrailSize.x + 0.5, (clamp(vAlW.y / uTrailTall, 0.004, 0.996) + step(vAlW.z, 0.0)) * 0.5)).r;
        diffuseColor.a *= 1.0 - 0.9 * smoothstep(0.25, 0.6, gone + 0.3 * (sdNoise(vec3(vAlW.xy * 60.0, 3.0)).x - 0.5) * step(0.02, gone));
      }
      if (diffuseColor.a < 0.004) discard;`);
}
