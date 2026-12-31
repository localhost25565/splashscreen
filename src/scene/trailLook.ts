// What a snail's trail looks like, per pixel (no texture files; the maps are worked out by systems/trails.ts): on the ground a
// shallow furrow between two low ridges, on the glass the short strokes its rasping tongue leaves, in rows of little arcs, and the
// algae film gone where it has been.
import { type Material, MeshBasicMaterial, DoubleSide, type Texture, Vector2, type WebGLProgramParametersWithUniforms } from "three";

export const trailLook = {
  on: { value: 0 },
  /** how far the ground is pressed down (below 0.5) or heaped up (above), over the whole floor */
  ground: { value: null as Texture | null },
  /** how clean the glass is grazed: the front pane in the lower half, the back in the upper */
  glass: { value: null as Texture | null },
  /** the tank's width and depth; its height is `tall` */
  size: { value: new Vector2(1, 1) },
  tall: { value: 1 },
  /** the clock the glass trails fade by, and how long they last (seconds) */
  now: { value: 0 },
  lasts: { value: 1 },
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
        vec2 at = vWPos.xz / uTrailSize + 0.5, e = vec2(0.02) / uTrailSize;
        float h = texture2D(uTrailMap, at).r * 2.0 - 1.0;
        trSlope = vec2(texture2D(uTrailMap, at + vec2(e.x, 0.0)).r - texture2D(uTrailMap, at - vec2(e.x, 0.0)).r, texture2D(uTrailMap, at + vec2(0.0, e.y)).r - texture2D(uTrailMap, at - vec2(0.0, e.y)).r) * 2.0;
        // (less light reaches the bottom of it; the ridges catch more)
        diffuseColor.rgb *= 1.0 + 0.42 * clamp(h, -1.0, 0.0) + 0.2 * max(0.0, h);
      }
      #include <roughnessmap_fragment>`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(normal - mat3(viewMatrix) * vec3(trSlope.x, 0.0, trSlope.y) * 2.2);");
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
        diffuseColor.a *= 1.0 - 0.88 * smoothstep(0.12, 0.5, gone + 0.12 * (sdNoise(vec3(vAlW.xy * 60.0, 3.0)).x - 0.5) * step(0.02, gone));
      }
      if (diffuseColor.a < 0.004) discard;`);
}

/** the strokes on the glass. Unlit, like the film. `aTrail`: how far along the way (units), across it (-1..1), when it was made, half its width */
export const strokeMat = new MeshBasicMaterial({ color: 0xe9f1e6, transparent: true, depthWrite: false, side: DoubleSide });
strokeMat.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, { uNow: trailLook.now, uLasts: trailLook.lasts });
  shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aTrail;\nvarying vec4 vTrail;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvTrail = aTrail;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec4 vTrail;\nuniform float uNow, uLasts;\nfloat trHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }")
    .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
    {
      float k = vTrail.y, wide = max(vTrail.w, 0.01), fade = 1.0 - smoothstep(0.35, 1.0, (uNow - vTrail.z) / uLasts);
      // the head swings from side to side: each sweep an arc of strokes, the next one just ahead of it
      float gap = wide * 0.42, s = vTrail.x / gap + k * k * 0.9 + 0.35 * sin(vTrail.x / gap * 0.7) + 0.3 * sin(k * 5.0 + vTrail.x / gap * 0.31), row = floor(s), f = fract(s) - 0.5;
      float c = k * 3.4 + 0.5 * mod(row, 2.0) + 0.9 * trHash(vec2(row, 4.0)), one = floor(c), g = fract(c) - 0.5, h = trHash(vec2(row, one));
      float px = max(fwidth(s), fwidth(c));
      float stroke = (1.0 - smoothstep(0.5, 1.0, length(vec2(f * 2.3, (g + f * (h - 0.5) * 0.7) * (3.0 + 1.6 * h))))) * (0.45 + 0.55 * h);
      // from afar the strokes run together into a faint, paler band
      stroke = mix(stroke, 0.24, smoothstep(0.3, 0.9, px)) * (1.0 - smoothstep(0.75, 1.0, abs(k)));
      // a thread of slime along both edges of the foot, catching the light
      float slime = 0.1 * (1.0 - smoothstep(0.03, 0.12 + fwidth(k), abs(abs(k) - 0.86)));
      diffuseColor.a = fade * (0.3 * stroke + slime + 0.03 * (1.0 - smoothstep(0.8, 1.0, abs(k))));
      if (diffuseColor.a < 0.004) discard;
    }`);
};
strokeMat.customProgramCacheKey = () => "snailStrokes";
