// What eggs look like up close, worked out per pixel (no texture files). A fish egg is a clear ball: the shader looks
// into it and finds the yolk, and the young one curled round it, which lengthens, gets its eyes and its markings and
// uses the yolk up until it hatches. Frog and axolotl eggs are clear jelly round a dark ball that draws out into a larva; an
// assassin snail's is a clear capsule with a little snail growing in it. Some eggs are shut: a mystery snail's pink,
// chalky shells (they thin until the dark snails show through), a nerite's hard white dots, a turtle's leathery shell.
//
// Everything is worked out in the egg's own space, where the egg is a ball 1 in radius. Eggs are instances (see models/eggs.ts).
import { CustomBlending, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, type Color, type WebGLProgramParametersWithUniforms } from "three";
import type { EggInside } from "#config";
import { timeUniform } from "./materials";
import { STUDIO, studioLight } from "./studio";
import { addDetail } from "./surfaceDetail";

/** how far along a clutch is, 0..1 (a uniform of its own material) */
export interface EggMaterial extends MeshStandardMaterial {
  userData: { t: { value: number }; fade: { value: number } };
}

const VARYINGS = /* glsl */ `
varying vec3 vEgP;   // on the shell, turned the egg's own way
varying vec3 vEgC;   // the camera, in the same space
varying mat3 vEgM;   // from there to the view
varying float vEgOwn; // the egg's own number, 0..1`;

/** which way each egg lies: any way at all; `upright` (glued on by its end), only turned round its long axis; `flat` (a frog's:
 *  the dark side always floats uppermost), the young one curled up lying down */
const VERTEX = (lies: "any" | "upright" | "flat") => /* glsl */ `
{
  mat4 eg = modelMatrix;
  #ifdef USE_INSTANCING
    eg = modelMatrix * instanceMatrix;
    vEgOwn = fract(sin(dot(instanceMatrix[3].xyz, vec3(127.1, 311.7, 74.7)) * 43.7) * 4375.85);
  #else
    vEgOwn = 0.5;
  #endif
  // close to hatching the young one stirs, a quick wriggle now and then
  float stir = smoothstep(0.55, 0.9, uEgT) * smoothstep(0.8, 1.0, sin(uTime * 0.7 + vEgOwn * 40.0)) * sin(uTime * 13.0 + vEgOwn * 9.0) * 0.16;
  float a = vEgOwn * 43.0 + stir, b = ${lies === "any" ? "vEgOwn * 91.0 + stir" : lies === "flat" ? "1.5708 + 0.3 * sin(vEgOwn * 60.0)" : "0.0"}, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
  mat3 round = mat3(ca, 0.0, -sa, 0.0, 1.0, 0.0, sa, 0.0, ca), tip = mat3(1.0, 0.0, 0.0, 0.0, cb, sb, 0.0, -sb, cb);
  mat3 turn = ${lies === "flat" ? "tip * round" : "round * tip"};
  vEgP = turn * position;
  vEgC = turn * (inverse(eg) * vec4(cameraPosition, 1.0)).xyz;
  vEgM = mat3(viewMatrix) * mat3(eg) * transpose(turn);
}`;

const TOOLS = /* glsl */ `
uniform float uTime, uEgT, uEgFade, uStudio;
${VARYINGS}
${STUDIO}
vec3 egN = vec3(0.0, 1.0, 0.0); // the way what is seen in the egg faces (egg space; 0 = the shell itself)
float egA = 1.0;                // how much of the view it covers
float egRim = 0.5;              // how strongly the shell shows at its edge
/** where a ray enters a ball at c, radius r (or -1), and how far it goes through it */
vec2 egBall(vec3 o, vec3 d, vec3 c, float r) {
  vec3 q = o - c;
  float b = dot(q, d), h = b * b - dot(q, q) + r * r;
  return h < 0.0 ? vec2(-1.0, 0.0) : vec2(max(0.0, -b - sqrt(h)), 2.0 * sqrt(h));
}
/** how far p is from an arc of radius R in the xy plane, from angle 0 to L; u = how far along it (0 head .. 1 tail). The
 *  far end leans aside by lean, to pass the head */
float egArc(vec3 p, float R, float L, float lean, out float u) {
  float th = atan(p.y, p.x);
  if (th < 0.0) th += 6.28318;
  if (th > L) th = th > L * 0.5 + 3.14159 ? 0.0 : L;
  u = th / L;
  return length(p - vec3(R * cos(th), R * sin(th), lean * smoothstep(0.5, 1.0, u)));
}`;

/** the young one in the egg: \`young(p)\` = how far p is from it, \`paint(...)\` its color */
const YOUNG: Record<"fish" | "larva" | "snail", string> = {
  // a fish: a slim body bent round the yolk, big eyes on the sides of its head
  fish: /* glsl */ `
float egLen() { return mix(1.1, 5.4, smoothstep(0.08, 0.85, uEgT)); }
const float EG_R = 0.62;
vec4 egEye(vec3 p) { // (the nearer eye, and how far it is)
  vec3 e = vec3(EG_R * 0.99 + 0.02, 0.1, 0.13 * sign(p.z));
  return vec4(p - e, length(p - e) - mix(0.03, 0.115, smoothstep(0.25, 0.75, uEgT)));
}
float egYoung(vec3 p) {
  float u, grow = smoothstep(0.05, 0.7, uEgT), L = egLen();
  float d = egArc(p, EG_R, L, 0.3 * smoothstep(3.6, 5.4, L), u);
  float body = mix(0.075, 0.13, grow) * (1.0 - 0.78 * smoothstep(0.15, 1.0, u)) + 0.055 * grow * exp(-u * u * L * L * 9.0);
  return min(d - body, egEye(p).w);
}
vec3 egPaint(vec3 p, vec3 col, out float solid) {
  float u, L = egLen(), eyes = smoothstep(0.3, 0.5, uEgT), dots = smoothstep(0.45, 0.8, uEgT);
  egArc(p, EG_R, L, 0.3 * smoothstep(3.6, 5.4, L), u);
  vec4 e = egEye(p);
  solid = mix(0.45, 0.82, smoothstep(0.1, 0.8, uEgT));
  vec3 c = mix(mix(col, vec3(0.85, 0.8, 0.68), 0.55), mix(col, vec3(0.42, 0.34, 0.24), 0.6), dots);
  // the muscle blocks along its sides, then the first dark cells, thickest along the back
  c *= 1.0 - 0.13 * smoothstep(0.1, 0.4, uEgT) * smoothstep(0.2, 0.9, sin(u * L * 26.0 + abs(p.z) * 14.0));
  float cell = smoothstep(0.6, 0.72, sdNoise(p * 13.0 + vEgOwn * 30.0).x) * smoothstep(EG_R - 0.05, EG_R + 0.1, length(p.xy));
  c = mix(c, vec3(0.03, 0.025, 0.02), cell * dots * 0.8);
  if (e.w < 0.014) {
    // the eye: a black pupil in a thin silver ring
    float ring = smoothstep(0.72, 0.86, abs(e.z) / max(length(e.xyz), 1e-4));
    c = mix(c, mix(vec3(0.42, 0.4, 0.34), vec3(0.008), max(ring, 1.0 - smoothstep(0.55, 0.8, uEgT) * 0.8)), eyes);
    solid = mix(solid, 1.0, eyes);
  }
  return c;
}
vec4 egYolk() { return vec4(0.0, 0.0, 0.0, mix(0.8, 0.3, smoothstep(0.05, 0.95, uEgT))); }`,
  // a frog's or an axolotl's: a ball, then a bean, then a larva with a broad head and a finned tail
  larva: /* glsl */ `
float egLen() { return mix(0.05, 3.7, smoothstep(0.15, 0.9, uEgT)); }
float egR() { return mix(0.02, 0.33, smoothstep(0.15, 0.8, uEgT)); }
float egYoung(vec3 p) {
  float u, L = egLen(), R = egR(), g = smoothstep(0.2, 0.9, uEgT);
  float d = egArc(p, R, L, 0.25 * g, u);
  float belly = mix(0.31, 0.17, g) * (1.0 - 0.8 * smoothstep(0.25, 1.0, u) * g);
  return (d - belly) * mix(1.0, 0.8, g);
}
vec3 egPaint(vec3 p, vec3 col, out float solid) {
  float g = smoothstep(0.3, 0.85, uEgT);
  solid = 1.0;
  // dark on top, creamy where the yolk is; later the dark breaks up into freckles
  float top = smoothstep(-0.12, 0.1, p.z + 0.1 * (sdNoise(p * 7.0 + vEgOwn * 20.0).x - 0.5));
  vec3 dark = vec3(0.035, 0.028, 0.02), c = mix(col, dark, top * 0.93);
  float freckle = smoothstep(0.42, 0.62, sdNoise(p * 15.0 + vEgOwn * 30.0).x);
  c = mix(c, mix(mix(col * 0.55, vec3(0.2, 0.17, 0.1), 0.6), dark, freckle * 0.85), g);
  // the eyes, on either side of the head
  vec3 e = p - vec3(egR() + 0.13 * sign(p.x - egR()), 0.03, 0.05);
  c = mix(c, vec3(0.006), g * smoothstep(0.075, 0.055, length(e)));
  return c;
}
vec4 egYolk() { return vec4(0.0); }`,
  // a snail: at first a creamy ball, then a small coiled shell with the foot under it
  snail: /* glsl */ `
float egCoil(vec3 p, out float turn) {
  // a cone wound round the y axis: each turn sits on the last
  float a = atan(p.z, p.x), r = length(p.xz), best = 9.0;
  turn = 0.0;
  for (int i = 0; i < 3; i++) {
    float n = float(i) + a / 6.28318 + 0.5, w = exp(-n * 0.62);
    float d = length(vec2(r - 0.27 * w, p.y + 0.24 - 0.23 * n)) - 0.27 * w;
    if (d < best) { best = d; turn = n; }
  }
  return best;
}
float egYoung(vec3 p) {
  float g = smoothstep(0.15, 0.7, uEgT), turn, ball = length(p) - mix(0.46, 0.34, g);
  return mix(ball, egCoil(p * 0.8, turn) * 1.25, g) * 0.75;
}
vec3 egPaint(vec3 p, vec3 col, out float solid) {
  float g = smoothstep(0.35, 0.95, uEgT), turn;
  egCoil(p * 0.8, turn);
  solid = 0.95;
  float band = smoothstep(-0.2, 0.3, sin(turn * 6.28318 * 0.5 + p.y * 24.0));
  return mix(col * (0.85 + 0.3 * sdNoise(p * 9.0).x), mix(vec3(0.3, 0.2, 0.08), vec3(0.04, 0.022, 0.01), band), g);
}
vec4 egYolk() { return vec4(0.0); }`,
};

/** Look into a clear egg: what the ray meets first and what shows through it. */
const LOOK_IN = /* glsl */ `
{
  vec3 o = vEgP, d = normalize(vEgP - vEgC), base = diffuseColor.rgb;
  float far = max(0.0, -2.0 * dot(o, d)), s = 0.0, hit = -1.0;
  for (int i = 0; i < 16; i++) {
    float k = egYoung(o + d * s);
    if (k < 0.012) { hit = s; break; }
    s += max(k, 0.02);
    if (s > far) break;
  }
  vec4 seen = vec4(0.0); // (premultiplied, front to back)
  egN = vec3(0.0);
  vec4 yolk = egYolk();
  vec2 y = yolk.w > 0.0 ? egBall(o, d, yolk.xyz, yolk.w) : vec2(-1.0, 0.0);
  vec3 yp = o + d * y.x, yn = (yp - yolk.xyz) / max(yolk.w, 1e-3);
  // the yolk: clear and golden, with drops of oil in it, thickest in the middle
  float ya = y.x < 0.0 ? 0.0 : 1.0 - exp(-y.y * 1.5);
  vec3 yc = base * (0.8 + 0.35 * sdNoise(yp * 3.0 + vEgOwn * 20.0).x);
  float oil = smoothstep(0.66, 0.74, sdNoise(yp * 4.6 + vEgOwn * 50.0).x);
  yc = mix(yc, base * vec3(1.35, 1.15, 0.75), oil * 0.7);
  // (right after laying the young one is a pale cap on the yolk)
  yc = mix(yc, vec3(0.8, 0.76, 0.66), smoothstep(0.55, 0.8, yn.x) * (1.0 - smoothstep(0.05, 0.2, uEgT)) * 0.6);
  if (hit >= 0.0) {
    vec3 p = o + d * hit;
    const float e = 0.012;
    float k = egYoung(p);
    vec3 n = normalize(vec3(egYoung(p + vec3(e, 0.0, 0.0)) - k, egYoung(p + vec3(0.0, e, 0.0)) - k, egYoung(p + vec3(0.0, 0.0, e)) - k) + 1e-5);
    float solid;
    vec3 c = egPaint(p, base, solid);
    if (y.x >= 0.0 && y.x < hit) {
      float before = 1.0 - exp(-(hit - y.x) * 1.5);
      seen = vec4(yc * before, before);
      egN = yn * before;
    }
    seen += (1.0 - seen.a) * solid * vec4(c, 1.0);
    egN += n * solid * (1.0 - length(egN));
    if (y.x >= hit) seen += (1.0 - seen.a) * ya * vec4(yc, 1.0);
  } else {
    seen = vec4(yc * ya, ya);
    egN = yn * ya;
  }
  egA = seen.a;
  // the water in the egg is a touch cloudy
  float haze = EG_HAZE * (1.0 - egA);
  vec3 c = (seen.rgb + mix(base, vec3(0.9, 0.92, 0.88), 0.7) * haze) / max(egA + haze, 1e-3);
  egA += haze;
  diffuseColor.rgb = c;
}`;

/** shells you can't see into (or, thin and close to hatching, just the shadow of the young one) */
const SHUT: Record<"chalk" | "hard", string> = {
  chalk: /* glsl */ `
{
  vec3 o = vEgP, d = normalize(vEgP - vEgC);
  vec4 pit = sdNoise(vEgP * 11.0 + vEgOwn * 40.0), fine = sdNoise(vEgP * 27.0);
  float thin = smoothstep(0.35, 1.0, uEgT);
  // the dust on it wears off, unevenly
  float dust = smoothstep(0.75, 0.25, thin * 0.7 + 0.5 * (sdNoise(vEgP * 2.6 + vEgOwn * 17.0).x - 0.3));
  vec3 col = diffuseColor.rgb * (0.86 + 0.2 * vEgOwn);
  col = mix(col * vec3(0.84, 0.74, 0.7), mix(col, vec3(0.93, 0.86, 0.85), 0.45), dust) * (0.93 + 0.14 * fine.x);
  // the snail in it: a dark, round shell with a paler stripe
  vec2 b = egBall(o, d, vec3(0.1, -0.08, 0.0), 0.72);
  vec3 q = o + d * b.x;
  float inside = b.x < 0.0 ? 0.0 : smoothstep(0.0, 0.75, b.y) * thin;
  float stripe = smoothstep(0.2, 0.8, sin(length(q.xz) * 13.0 + atan(q.z, q.x)));
  col = mix(col, mix(vec3(0.045, 0.03, 0.028), vec3(0.105, 0.07, 0.05), stripe), inside * mix(0.88, 0.5, dust));
  diffuseColor.rgb = col;
  egN = normalize(vEgP - (pit.yzw * 0.045 + fine.yzw * 0.012) * dust);
  egRim = 0.35 * (1.0 - dust);
}`,
  hard: /* glsl */ `
{
  vec4 pit = sdNoise(vEgP * 5.0 + vEgOwn * 40.0), fine = sdNoise(vEgP * 23.0);
  vec3 col = diffuseColor.rgb * (0.9 + 0.12 * pit.x) * (0.95 + 0.1 * fine.x);
  // a turtle's egg turns chalk white from the middle: the band widens until it has reached both ends
  float edge = abs(vEgP.z) + 0.05 * (pit.x - 0.5) - mix(0.1, 1.1, smoothstep(0.0, 0.7, uEgT));
  col = mix(col, col * vec3(0.9, 0.8, 0.72), EG_BAND * smoothstep(-0.05, 0.05, edge));
  // specks of dirt and algae it has picked up
  col = mix(col, vec3(0.32, 0.28, 0.18), 0.35 * smoothstep(0.66, 0.8, sdNoise(vEgP * 6.0 + vEgOwn * 70.0).x));
  diffuseColor.rgb = col;
  egN = normalize(vEgP - pit.yzw * 0.02 - fine.yzw * 0.008);
  egRim = 0.0;
}`,
};

const cleared = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;

/** a clear thing's last step: its color weighed by how much it covers, the glints laid on top (as gearSkin.ts does) */
const GLINT_OUT = /* glsl */ `
gl_FragColor.rgb = gl_FragColor.rgb * gl_FragColor.a + linearToOutputTexel(vec4(egGlint, 1.0)).rgb * smoothstep(0.0, 0.03, max(egGlint.r, egGlint.b)) * uEgFade;`;

const GLINT = (sun: string) => /* glsl */ `{
  vec3 egV = normalize(cameraPosition - vSdW), egW = inverseTransformDirection(egShell, viewMatrix), egR = reflect(-egV, egW);
  float egC = saturate(dot(egW, egV)), egF = 0.03 + 0.7 * pow(1.0 - egC, 4.0);
  egGlint = vec3(0.92, 0.98, 1.0) * (0.3 + 0.7 * uStudio) * egF * (studio(vSdW, egR) * 0.75 + 0.3 * smoothstep(0.0, 1.0, egR.y)) * smoothstep(0.0, 0.3, egRim);
  #if NUM_DIR_LIGHTS > 0
    egGlint += directionalLights[0].color * ${sun} * pow(saturate(dot(reflect(-normalize(vViewPosition), egShell), directionalLights[0].direction)), 90.0) * smoothstep(0.0, 0.3, egRim);
  #endif
  outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
  float egEdge = egRim * pow(1.0 - egC, 2.4);
  diffuseColor.a = clamp(egA + (1.0 - egA) * egEdge, 0.0, 1.0) * uEgFade;
}
#include <opaque_fragment>`;

/** clear eggs: sun shines right through them, so their shaded side is nearly as bright */
const THROUGH = /* glsl */ `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  reflectedLight.directDiffuse += directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb * 0.5;
#endif`;

/**
 * An egg's material, for one clutch. `userData.t` is how far along the young are (0 just laid .. 1 hatching),
 * `userData.fade` fades the clutch out. `upright`: glued on by its end, so it only turns round its long axis.
 */
export function eggMaterial(inside: EggInside, color: Color, upright = false): EggMaterial {
  const shut = inside === "chalk" || inside === "hard" || inside === "leather";
  const mat = new MeshStandardMaterial({ color, roughness: shut ? 0.85 : 0.5, ...(shut ? {} : cleared) }) as EggMaterial;
  mat.userData = { t: { value: 0 }, fade: { value: 1 } };
  mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    addDetail(shader, "gear", timeUniform);
    Object.assign(shader.uniforms, { uTime: timeUniform, uStudio: studioLight, uEgT: mat.userData.t, uEgFade: mat.userData.fade });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTime, uEgT;\n${VARYINGS}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERTEX(inside === "larva" ? "flat" : upright ? "upright" : "any")}`);
    const young = inside === "larva" || inside === "snail" ? inside : "fish";
    const look = shut ? SHUT[inside === "chalk" ? "chalk" : "hard"] : LOOK_IN;
    shader.fragmentShader = `#define EG_HAZE ${inside === "larva" ? "0.05" : "0.09"}\n#define EG_BAND ${inside === "leather" ? "1.0" : "0.0"}\n${shader.fragmentShader}`
      .replace("vec4 diffuseColor = vec4( diffuse, opacity );", "vec4 diffuseColor = vec4( diffuse, opacity );\nvec3 egShell, egGlint = vec3(0.0);")
      .replace("void main() {", `${TOOLS}\n${shut ? "" : YOUNG[young]}\nvoid main() {`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${look}`)
      .replace("#include <emissivemap_fragment>", `egShell = normal;\nif (dot(egN, egN) > 0.01) normal = normalize(mix(normal, normalize(vEgM * egN), min(1.0, length(egN) * 1.2)));\n#include <emissivemap_fragment>`)
      .replace("#include <lights_fragment_end>", shut ? "#include <lights_fragment_end>" : THROUGH)
      .replace("#include <opaque_fragment>", shut ? "diffuseColor.a = uEgFade;\n#include <opaque_fragment>" : GLINT("0.5"));
    if (!shut) shader.fragmentShader = shader.fragmentShader.replace("#include <premultiplied_alpha_fragment>", GLINT_OUT);
  };
  mat.customProgramCacheKey = () => `egg-${inside}${upright}`;
  return mat;
}

/** Bubbles that stay put (a betta's nest): thin, wet skins of air, nearly nothing in the middle and bright at the edge. */
export function bubbleMaterial(): EggMaterial {
  const mat = new MeshStandardMaterial({ color: 0xeefaff, roughness: 0.3, ...cleared }) as EggMaterial;
  mat.userData = { t: { value: 0 }, fade: { value: 1 } };
  mat.onBeforeCompile = (shader) => {
    addDetail(shader, "gear", timeUniform);
    Object.assign(shader.uniforms, { uStudio: studioLight, uEgFade: mat.userData.fade });
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `uniform float uStudio, uEgFade;\n${STUDIO}\nvoid main() {\nvec3 egShell, egGlint = vec3(0.0);\nfloat egA = 0.05, egRim = 0.75;`)
      .replace("#include <emissivemap_fragment>", "egShell = normal;\n#include <emissivemap_fragment>")
      .replace("#include <opaque_fragment>", GLINT("0.8"))
      .replace("#include <premultiplied_alpha_fragment>", GLINT_OUT);
  };
  mat.customProgramCacheKey = () => "eggBubble";
  return mat;
}

/**
 * The eggs a shrimp or crayfish carries: far smaller, many to a cluster and part of its moving body, so they are only
 * painted: a yolk that is used up from one side, the young one's dark eyes, a wet shine at the edge. The vertex colors hold where
 * on its egg each point is (see eggCluster in models/critters/kit.ts). `t`: 0 just laid .. 1 hatching.
 */
export function berrySkin(shader: WebGLProgramParametersWithUniforms, t: { value: number }) {
  shader.uniforms.uEgT = t;
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nuniform float uEgT;")
    .replace("#include <color_fragment>", /* glsl */ `
    vec3 eg = normalize(vColor.rgb * 2.0 - 1.0);
    float egYolk = smoothstep(-0.25, 0.25, eg.x + mix(1.3, -0.45, smoothstep(0.25, 0.95, uEgT)));
    vec3 egClear = mix(diffuseColor.rgb, vec3(0.62, 0.6, 0.5), 0.6) * 0.75;
    diffuseColor.rgb = mix(egClear, diffuseColor.rgb, egYolk);
    // the two eyes, long dark spots
    vec3 egE = vec3(eg.x + 0.62, eg.y * 0.6, abs(eg.z) - 0.5);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.01, 0.01), smoothstep(0.45, 0.65, uEgT) * smoothstep(0.34, 0.24, length(egE)));`)
    .replace("#include <opaque_fragment>", /* glsl */ `
    outgoingLight += diffuseColor.rgb * 0.35 * reflectedLight.indirectDiffuse + vec3(0.35) * pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.0) * reflectedLight.indirectDiffuse;
    #include <opaque_fragment>`);
}
