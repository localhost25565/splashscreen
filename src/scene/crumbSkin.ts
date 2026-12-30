// What food and waste look like up close, worked out per pixel (no texture files): the creases, meal and torn edges of a
// flake, the pressed crumbs of a pellet, a hatchling brine shrimp rowing along, the fibers in a dropping. Each piece
// carries `aBit`: its own number (0..1), which shapes and marks it, and how far gone it is (0 fresh, near 0 just landed ..
// 1 about to rot): lying in the water food goes limp, dark and at last furry.
import { DoubleSide, MeshStandardMaterial, type WebGLProgramParametersWithUniforms } from "three";
import { timeUniform } from "./materials";
import { NOISE, addDetail } from "./surfaceDetail";

interface Skin {
  /** declarations for both shaders (varyings) */
  both: string;
  /** the vertex shader's own declarations, and the code that sets `crP` (the vertex, in the model's space) and `crN` */
  vertex: string;
  shape: string;
  /** sets `col` (from the piece's color), `crRough`, and for the bumps `crAt` (where on the model) and `crS` (how steeply
   *  the skin rises along each axis there) */
  pixel: string;
  /** 0..1 how much light comes through from behind */
  through?: string;
}

/** tilt the normal by the skin's slope: from the model's space to the screen, and from there to the view */
const BUMP = /* glsl */ `
{
  vec3 crX = dFdx(-vViewPosition), crY = dFdy(-vViewPosition), crA = cross(crY, normal), crB = cross(normal, crX);
  vec3 crMx = dFdx(crAt), crMy = dFdy(crAt);
  float crDet = dot(crX, crA) * faceDirection, crSize = sqrt((dot(crX, crX) + dot(crY, crY)) / max(dot(crMx, crMx) + dot(crMy, crMy), 1e-20));
  vec3 crG = sign(crDet) * crSize * (dot(crS, crMx) * crA + dot(crS, crMy) * crB), crNew = abs(crDet) * normal - crG;
  float crL = dot(crNew, crNew);
  if (crL > 1e-24 && crL < 1e6) normal = crNew * inversesqrt(crL);
  roughnessFactor = crRough;
}`;

function skinned(key: string, params: ConstructorParameters<typeof MeshStandardMaterial>[0], s: Skin) {
  const mat = new MeshStandardMaterial({ roughness: 0.8, ...params });
  mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    addDetail(shader, "gear", timeUniform); // (the net of light, and no grain of its own)
    shader.uniforms.uTime = timeUniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\n${NOISE}\n${s.both}\n${s.vertex}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\nvec3 crP = position, crN = objectNormal;\n${s.shape}\nobjectNormal = crN;`)
      .replace("#include <begin_vertex>", "vec3 transformed = crP;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${s.both}\nfloat crRough = 0.8;\nvec3 crAt = vec3(0.0), crS = vec3(0.0);`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n{\nvec3 col = diffuseColor.rgb;\n${s.pixel}\ndiffuseColor.rgb = max(col, vec3(0.0));\n}`)
      .replace("#include <emissivemap_fragment>", `${BUMP}\n#include <emissivemap_fragment>`);
    if (s.through)
      shader.fragmentShader = shader.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      {
        vec3 crL = directionalLights[0].direction;
        reflectedLight.directDiffuse += ${s.through} * (saturate(-dot(normal, crL)) * 0.8 + pow(saturate(dot(-crL, geometryViewDir)), 4.0) * 0.5) * directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb * vec3(1.25, 1.0, 0.7);
      }
      #endif`);
  };
  mat.customProgramCacheKey = () => `crumb-${key}`;
  return mat;
}

// ------------------------------------------------------------------ flakes
/** A flake is a sheet of dried paste a tenth of a millimeter thick, snapped off a roller: straight breaks with nibbled
 *  edges, sharp creases, one side curling up. */
export const flakeMat = skinned("flake", { side: DoubleSide }, {
  both: /* glsl */ `
varying vec3 vFlake; // where on the sheet, and how near the break (1)
varying vec2 vBit;`,
  vertex: /* glsl */ `
attribute vec2 aBit;
float flHash(float n) { return fract(sin(n * 127.1 + aBit.x * 311.7) * 43758.5453); }
// how far out the sheet reaches at angle a: snapped along six lines, then nibbled
float flRim(float a) {
  float r = 1.05;
  for (int i = 0; i < 6; i++) {
    float f = float(i), c = cos(a - (f + 0.8 * flHash(f + 1.0)) * 1.0472);
    if (c > 0.05) r = min(r, (0.5 + 0.45 * flHash(f + 11.0)) / c);
  }
  return r + 0.03 * sin(a * 9.0 + aBit.x * 60.0) + 0.022 * sin(a * 17.0 + aBit.x * 90.0);
}
float flLift(vec2 p) {
  float a = aBit.x * 43.98, u = dot(p, vec2(cos(a), sin(a))), v = dot(p, vec2(cos(a + 1.9), sin(a + 1.9)));
  float curl = (0.14 + 0.34 * flHash(31.0)) * u * u + (flHash(37.0) - 0.5) * 0.5 * u * v;
  float fold = 0.1 * sin(u * 5.5 + flHash(3.0) * 6.0 + 1.2 * sin(v * 2.7));
  float crease = 0.1 * abs(fract(v * 1.3 + 0.22 * sin(u * 3.0) + flHash(5.0)) * 2.0 - 1.0) + 0.07 * abs(fract(u * 1.9 - 0.3 * v + flHash(7.0)) * 2.0 - 1.0);
  float crimp = 0.03 * sin(u * 13.0 + v * 7.0 + aBit.x * 50.0) * sin(v * 11.0 - u * 5.0);
  return (curl + fold + crease + crimp - 0.09) * mix(1.0, 0.5, aBit.y); // (it goes limp in the water)
}`,
  shape: /* glsl */ `
{
  float r = length(position.xz), rim = flRim(atan(position.z, position.x + 1e-5));
  vec2 p = position.xz * rim;
  const float e = 0.03;
  float h = flLift(p);
  crP = vec3(p.x, h, p.y);
  crN = normalize(vec3(h - flLift(p + vec2(e, 0.0)), e, h - flLift(p + vec2(0.0, e))));
  vFlake = vec3(p, r);
  vBit = aBit;
}`,
  pixel: /* glsl */ `
vec3 q = vec3(vFlake.xy, vBit.x * 23.0);
float px = max(length(dFdx(vFlake.xy)), length(dFdy(vFlake.xy))), near = 1.0 - smoothstep(0.03, 0.11, px), mid = 1.0 - smoothstep(0.08, 0.3, px);
vec4 cloud = sdNoise(q * 2.7), lump = sdNoise(q * 8.0), meal = sdNoise(q * 27.0);
// the break is ragged, and here and there the sheet has a pinhole
if (vFlake.z > 0.9 + 0.13 * lump.x + 0.05 * meal.x || lump.x * 0.55 + meal.x * 0.45 > 0.86) discard;
col *= 0.66 + 0.4 * cloud.x + 0.24 * lump.x + 0.2 * (meal.x - 0.5) * near;
// ground fish, krill and spirulina, dried into the paste
float green = smoothstep(0.58, 0.8, sdNoise(q * 13.0 + 5.0).x), dark = smoothstep(0.58, 0.82, sdNoise(q * 17.0 + 31.0).x), pale = smoothstep(0.62, 0.84, sdNoise(q * 15.0 + 57.0).x);
col = mix(col, vec3(0.09, 0.12, 0.03), green * 0.45 * mid);
col = mix(col, col * 0.4, dark * 0.6 * mid);
col = mix(col, vec3(0.6, 0.4, 0.2), pale * 0.4 * mid);
// the fine ribs the roller left
float rib = sin(dot(vFlake.xy, vec2(cos(vBit.x * 30.0), sin(vBit.x * 30.0))) * 95.0);
col *= 1.0 + 0.05 * rib * near;
col *= mix(1.0, 0.66, vBit.y) * (vFlake.z > 0.8 ? 1.0 + 0.25 * (vFlake.z - 0.8) : 1.0);
crAt = q;
crS = lump.yzw * 0.4 + meal.yzw * 0.35 * near;
crRough = 0.74 - 0.2 * vBit.y;`,
  through: "0.75",
});

// ------------------------------------------------------------------ pellets
/** A pellet is meal pressed through a die and cut short: a stubby rod with crumbling ends, all crumbs and pores. */
export const pelletMat = skinned("pellet", {}, {
  both: /* glsl */ `
varying vec3 vPel;
varying vec2 vBit;`,
  vertex: /* glsl */ `
attribute vec2 aBit;
vec3 plShape(vec3 n) {
  float rho = length(n.xz);
  vec3 p = n * pow(pow(rho, 5.0) + pow(abs(n.y), 5.0), -0.2);
  p.y *= 0.72 + 0.5 * fract(aBit.x * 91.7);
  p.xz *= 1.0 + 0.07 * sin(p.y * 2.0 + aBit.x * 40.0); // (cut a little askew)
  vec3 q = p + aBit.x * 37.0;
  return p * (1.0 + 0.2 * (sdNoise(q * 1.5).x - 0.5) + 0.07 * (sdNoise(q * 3.4).x - 0.5)) * (1.0 + 0.1 * aBit.y);
}`,
  shape: /* glsl */ `
{
  vec3 n = normalize(position), a = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), b = cross(n, a);
  crP = plShape(n);
  crN = normalize(cross(plShape(normalize(n + a * 0.09)) - crP, plShape(normalize(n + b * 0.09)) - crP));
  vPel = crP;
  vBit = aBit;
}`,
  pixel: /* glsl */ `
vec3 q = vPel + vBit.x * 37.0;
float px = max(length(dFdx(vPel)), length(dFdy(vPel))), near = 1.0 - smoothstep(0.03, 0.12, px), mid = 1.0 - smoothstep(0.08, 0.3, px);
vec4 lump = sdNoise(q * 3.4), crumb = sdNoise(q * 7.0), grit = sdNoise(q * 17.0);
float pore = smoothstep(0.34, 0.16, crumb.x * 0.7 + grit.x * 0.3);
col *= 0.72 + 0.3 * crumb.x + 0.24 * lump.x + 0.22 * (grit.x - 0.5) * near;
// husks and bran, dark fish meal, a little red krill
float bran = smoothstep(0.64, 0.8, sdNoise(q * 8.0 + 9.0).x), meal = smoothstep(0.6, 0.8, sdNoise(q * 11.0 + 41.0).x), krill = smoothstep(0.7, 0.84, sdNoise(q * 8.0 + 73.0).x);
col = mix(col, vec3(0.42, 0.28, 0.14) * (0.85 + 0.3 * grit.x), bran * 0.5 * mid);
col = mix(col, col * 0.45, meal * 0.55 * mid);
col = mix(col, vec3(0.36, 0.09, 0.04), krill * 0.5 * mid);
col *= 1.0 - 0.55 * pore * mid;
// soaked it swells and darkens, and before it rots a pale fur grows over it
col *= mix(1.0, 0.72, smoothstep(0.0, 0.2, vBit.y));
float fur = smoothstep(0.5, 1.0, vBit.y) * smoothstep(0.3, 0.75, lump.x * 0.75 + grit.x * 0.3);
col = mix(col, vec3(0.42, 0.4, 0.33), fur * 0.6);
crAt = q;
crS = crumb.yzw * 0.42 + grit.yzw * 0.4 * near;
crRough = 0.92;`,
});

// ------------------------------------------------------------------ baby brine shrimp
/** They row in jerks with their two feelers, each its own way; once they have settled they lie still. */
export const brineMat = skinned("brine", {}, {
  both: /* glsl */ `
varying vec3 vBug; // along the body, which part, how much life is in it`,
  vertex: /* glsl */ `
attribute vec2 aBit;
attribute vec3 aBug;
attribute vec2 aPart;
vec3 bgTurn(vec3 p, float yaw, float pitch) {
  float c = cos(pitch), s = sin(pitch);
  p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
  c = cos(yaw); s = sin(yaw);
  return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
}`,
  shape: /* glsl */ `
{
  float own = aBit.x * 40.0 + aPart.y * 23.0, live = 1.0 - smoothstep(0.0, 0.03, aBit.y), beat = uTime * (9.0 + 4.0 * fract(own)) + own;
  if (abs(aPart.x) > 0.5 && abs(aPart.x) < 1.5) {
    // the stroke: swept back fast, brought forward slowly
    float w = aPart.x * (0.25 + 0.75 * live * sin(beat + 0.6 * sin(beat))), c = cos(w), s = sin(w);
    vec3 hub = vec3(aPart.x * 0.035, 0.0, 0.045), d = crP - hub;
    crP = hub + vec3(d.x * c + d.z * s, d.y, d.z * c - d.x * s);
  }
  float yaw = own * 2.4 + live * (uTime * 0.5 * (fract(own * 3.1) - 0.5) + 0.5 * sin(uTime * 0.7 + own)), pitch = (sin(own * 5.0) * 0.6 - 0.35) * live;
  vec3 hop = vec3(0.0, 0.0, 0.035 * live * sin(beat - 1.2));
  vBug = vec3(crP.z, aPart.x, live);
  crP = bgTurn(crP + hop, yaw, pitch) + aBug * vec3(1.0, mix(0.15, 1.0, live), 1.0) + live * 0.12 * vec3(sin(uTime * 0.6 + own), sin(uTime * 0.45 + own * 2.0), cos(uTime * 0.5 + own * 1.3));
  crN = bgTurn(crN, yaw, pitch);
}`,
  pixel: /* glsl */ `
// a clear orange body full of yolk, one dark red eye
if (vBug.y > 1.5) col = vec3(0.09, 0.01, 0.006);
else if (abs(vBug.y) > 0.5) col = mix(col, vec3(0.8, 0.55, 0.4), 0.5);
else col *= mix(1.25, 0.7, smoothstep(-0.1, 0.05, vBug.x));
col *= mix(0.55, 1.0, vBug.z);
crRough = 0.45;`,
  through: "0.9",
});

// ------------------------------------------------------------------ waste
/** Droppings and rotted food: matted fibers in a thin slime. (Their shapes and colors come from models/waste.ts.) */
export const wasteMat = skinned("waste", { vertexColors: true }, {
  both: /* glsl */ `
varying vec4 vWaste;`,
  vertex: /* glsl */ `
attribute vec2 aBit;`,
  shape: /* glsl */ `
vWaste = vec4(position, aBit.x);`,
  pixel: /* glsl */ `
vec3 q = vWaste.xyz + vWaste.w * 31.0;
float px = max(length(dFdx(vWaste.xyz)), length(dFdy(vWaste.xyz))), near = 1.0 - smoothstep(0.015, 0.06, px), mid = 1.0 - smoothstep(0.05, 0.2, px);
vec4 lump = sdNoise(q * 6.0), grit = sdNoise(q * 17.0), hair = sdNoise(vec3(q.x * 14.0 + q.z * 9.0, q.y * 20.0, (q.z - q.x) * 42.0));
col *= 0.6 + 0.45 * lump.x + 0.35 * grit.x * mid + 0.3 * (hair.x - 0.5) * near;
// bits of husk that came through whole, and plant green
float husk = smoothstep(0.62, 0.86, sdNoise(q * 13.0 + 7.0).x), leaf = smoothstep(0.6, 0.82, sdNoise(q * 9.0 + 43.0).x);
col = mix(col, vec3(0.085, 0.068, 0.045), husk * 0.6 * mid);
col = mix(col, vec3(0.045, 0.055, 0.025), leaf * 0.4 * mid);
crAt = q;
crS = lump.yzw * 0.3 + grit.yzw * 0.35 * mid;
crRough = 0.62 + 0.25 * grit.x;`,
});
