// The mirrors a tank has: from inside the water the end panes and the surface let no light out at a flat angle, so looking
// in through the front glass both show the tank again, reflected (total internal reflection). What they show is found in the
// picture drawn a frame ago, by following the mirrored ray through it until it meets something (scene/softShade.ts keeps
// that picture and its distances). What isn't in that picture, they show in the water's own color, as they always did.
import type { MeshBasicMaterial } from "three";
import { Vector3 } from "three";
import { TANK } from "#config";
import { lastFrame, PACKED } from "./softShade";

/** how strong the mirrors are (0 = off: config/finish.ts), the end panes' own strength, and the water's space they look into */
export const tankMirror = { strength: { value: 0 }, panes: { value: 0 }, low: { value: new Vector3() }, high: { value: new Vector3() } };
/** the tank or its water level changed */
export function fitMirror() {
  tankMirror.low.value.set(-TANK.w / 2, TANK.sand - 0.6, -TANK.d / 2);
  tankMirror.high.value.set(TANK.w / 2, TANK.level, TANK.d / 2);
}

export const mirrorUniforms = {
  uMirror: tankMirror.strength, uMirPanes: tankMirror.panes, uMirLow: tankMirror.low, uMirHigh: tankMirror.high,
  uMirReady: lastFrame.ready, tMirror: lastFrame.picture, tMirrorFar: lastFrame.far, uMirView: lastFrame.view, uMirReach: lastFrame.reach,
};

/** `tankSeen(p, r)`: what a ray from the point p in the direction r meets in the tank, in display colors, and how sure that is (0..1) */
export const TANK_MIRROR = /* glsl */ `
uniform float uMirror, uMirReady, uMirReach;
uniform vec3 uMirLow, uMirHigh;
uniform sampler2D tMirror, tMirrorFar;
uniform mat4 uMirView;
${PACKED}
vec3 mirAt(vec3 p) { vec4 c = uMirView * vec4(p, 1.0); return vec3(c.xy / c.w * 0.5 + 0.5, c.w); } // where it is in the picture, and how far away
float mirInside(vec2 uv) { vec2 e = min(uv, 1.0 - uv); return smoothstep(0.0, 0.04, min(e.x, e.y)); }
vec4 tankSeen(vec3 p, vec3 r, float shift) { // (shift 0..1: where between two steps it looks)
  if (uMirror < 0.01 || uMirReady < 0.5) return vec4(0.0);
  vec3 inv = 1.0 / (r + vec3(1e-5) * (step(0.0, r) * 2.0 - 1.0)), far = max((uMirLow - p) * inv, (uMirHigh - p) * inv);
  float end = min(far.x, min(far.y, far.z)), last = 0.0, t = 0.0;
  if (end < 0.01) return vec4(0.0);
  bool met = false;
  for (int i = 1; i <= 22; i++) {
    float k = (float(i) - shift) / 22.0;
    t = end * k * (0.45 + 0.55 * k); // (closer together near the pane, where things are seen best)
    vec3 q = mirAt(p + r * t);
    if (min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y)) < 0.0) return vec4(0.0);
    float gap = q.z - unpackFar(texture2D(tMirrorFar, q.xy).gba) * uMirReach;
    if (gap > 0.03 && gap < 0.3 + (t - last) * 1.5) { met = true; break; }
    last = t;
  }
  if (met) {
    float a = last, b = t;
    for (int i = 0; i < 4; i++) {
      t = (a + b) * 0.5;
      vec3 q = mirAt(p + r * t);
      if (q.z - unpackFar(texture2D(tMirrorFar, q.xy).gba) * uMirReach > 0.03) b = t; else a = t;
    }
    t = b;
  } else if (far.z < end + 0.001 && r.z > 0.0) return vec4(0.0); // (out through the front glass)
  else t = end * 0.999;
  vec2 uv = mirAt(p + r * t).xy;
  return vec4(texture2D(tMirror, uv).rgb, mirInside(uv));
}`;

/** make a sheet of water color just inside a pane mirror the tank too. The sheet faces into the tank */
export function mirrorPane(m: MeshBasicMaterial) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, mirrorUniforms);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMirP, vMirN;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvMirP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvMirN = mat3(modelMatrix) * vec3(0.0, 0.0, 1.0);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vMirP, vMirN;\nuniform float uMirPanes;\n${TANK_MIRROR}`)
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
if (uMirror > 0.01 && uMirPanes > 0.01) {
  vec3 v = normalize(vMirP - cameraPosition), n = normalize(vMirN);
  // light bends where it goes into the water: through which side did this ray come in?
  vec3 inv = 1.0 / (v + vec3(1e-5)), a = min((uMirLow - cameraPosition) * inv, (uMirHigh - cameraPosition) * inv);
  vec3 face = a.x > a.y && a.x > a.z ? vec3(-sign(v.x), 0.0, 0.0) : a.y > a.z ? vec3(0.0, -sign(v.y), 0.0) : vec3(0.0, 0.0, -sign(v.z));
  float c = abs(dot(refract(v, face, 0.75), n)), out2 = 1.0 - (1.0 - c * c) * 1.769; // (cosine squared of the way out into the air)
  float shut = out2 <= 0.0 ? 1.0 : 0.02 + 0.98 * pow(1.0 - sqrt(out2), 5.0);
  if (shut > 0.03) {
    // Leaves hide each other, so one ray often has to guess, and guesses side by side differ. A few rays, spread a little,
    // melt together: near things stay sharp, and the far end is soft, as through real water
    vec3 r = reflect(v, n), across = normalize(cross(r, vec3(0.13, 1.0, 0.07))), up = cross(across, r);
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec4 s = vec4(0.0);
    for (int i = 0; i < 8; i++) {
      float turn = 2.4 * float(i) + 6.2832 * grain, wide = 0.035 * sqrt((float(i) + 0.5) / 8.0);
      vec4 one = tankSeen(vMirP + n * 0.004, r + (across * cos(turn) + up * sin(turn)) * wide, fract(grain + float(i) * 0.618));
      s += vec4(one.rgb * one.a, one.a);
    }
    s = vec4(s.rgb / max(s.a, 0.001), s.a / 8.0);
    // (the longer light runs through the water the more it takes on its color)
    float k = shut * s.a * uMirror * uMirPanes * 0.86;
    vec3 seen = mix(s.rgb, gl_FragColor.rgb, 0.12);
    gl_FragColor = vec4(mix(gl_FragColor.rgb, seen, k), mix(gl_FragColor.a, 1.0, k));
  }
}`);
  };
  m.customProgramCacheKey = () => "tank-mirror";
}
