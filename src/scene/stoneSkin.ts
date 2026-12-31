// What the lifelike stones look like up close, worked out per pixel (no texture files): the crystals and bands of a river
// pebble, the milky depth of quartz, the white calcite veins of Seiryu stone, the layers of sandstone, the turning marks
// and lime bloom of a clay pot. Each vertex carries `aStone` (models/decor/stone.ts): three numbers about its spot, and
// what it is made of. Far away, where a mark is finer than a pixel, it fades out.
import type { WebGLProgramParametersWithUniforms } from "three";

export const STONE = {
  /** a river pebble (x: how far it is along the way its bands run, y: its own number, z: its look, see PEBBLE) */
  PEBBLE: 1,
  /** a pebble of white quartz (x and y as a river pebble's) */
  QUARTZ: 2,
  /** dark folded limestone with calcite veins (x: how open the spot is, 1 out in the light .. 0 deep in a fold) */
  CRAG: 3,
  /** sandstone in layers (x as for CRAG's) */
  SAND: 4,
  /** fired clay (x: how far along the pot, y: 1 inside .. 0 outside) */
  CLAY: 5,
  /** a cast glow stone (x and y as a river pebble's) */
  GLOW: 6,
  /** washed-out clay, Ohko stone (x as for CRAG's, y: its own number, z: the way its hollows run, radians from level) */
  DRAGON: 7,
} as const;

export const PEBBLE = { PLAIN: 0, SPECKLED: 1, BANDED: 2, VEINED: 3 } as const;

const PARS = /* glsl */ `
varying vec4 vStone;
bool stIs(float kind) { return abs(vStone.w - kind) < 0.4; }
// a thin line that stays at least a pixel wide, and pales instead of breaking up
float stThin(float d, float w, float px) { float k = max(w, px * 0.7); return (1.0 - smoothstep(k * 0.55, k, d)) * min(1.0, w / k); }`;

const COLOR = /* glsl */ `
vec3 stSlope = vec3(0.0); // how the skin rises, in the model's own space
float stRough = 0.8;
if (vStone.w > 0.5) {
  vec3 p = vSdP;
  float px = max(length(dFdx(p)), length(dFdy(p))); // how much of it one pixel covers
  float near = 1.0 - smoothstep(0.005, 0.016, px), mid = 1.0 - smoothstep(0.012, 0.04, px);
  if (stIs(1.0)) {
    vec3 q = p + vStone.y * 37.0;
    vec4 lump = sdNoise(q * 8.0), knob = sdNoise(q * 23.0), grain = sdNoise(q * 85.0);
    vec3 col = diffuseColor.rgb * (0.78 + 0.28 * lump.x + 0.16 * knob.x + 0.16 * (grain.x - 0.5) * near);
    if (vStone.z > 2.5) {
      // a vein of quartz straight through it, and a hair-thin one beside it
      float x = vStone.x + (lump.x - 0.5) * 0.035 + (knob.x - 0.5) * 0.008;
      col = mix(col, vec3(0.62, 0.59, 0.53), max(stThin(abs(x - 0.03), 0.013, px), 0.7 * stThin(abs(x + 0.055 + (lump.y) * 0.004), 0.004, px)));
    } else if (vStone.z > 1.5) {
      // layers of darker and paler mud
      float x = vStone.x * 34.0 + (lump.x - 0.5) * 1.5, b = sin(x) * 0.5 + 0.5 * sin(x * 2.3 + 1.0);
      col *= 1.0 + 0.2 * b * mid;
    } else if (vStone.z > 0.5) {
      // crystals of feldspar and mica, like granite
      vec3 s = q + (knob.yzw * 0.006 + grain.yzw * 0.0012);
      float dark = sdNoise(s * 88.0 + 3.0).x * 0.7 + sdNoise(s * 171.0).x * 0.3, pale = sdNoise(s * 72.0 + 19.0).x * 0.7 + sdNoise(s * 150.0 + 9.0).x * 0.3;
      col = mix(col, col * 0.32, smoothstep(0.58, 0.68, dark) * near);
      col = mix(col, vec3(0.5, 0.47, 0.42), smoothstep(0.58, 0.7, pale) * 0.6 * near);
    }
    diffuseColor.rgb = col;
    stSlope = knob.yzw * 0.035 + grain.yzw * 0.05 * near;
    stRough = 0.52 + 0.2 * lump.x;
  } else if (stIs(2.0) || stIs(6.0)) {
    vec3 q = p + vStone.y * 37.0;
    vec4 cloud = sdNoise(q * 5.0), lump = sdNoise(q * 13.0), grain = sdNoise(q * 70.0);
    float glow = step(5.5, vStone.w);
    // clouds of clearer, grayer quartz in the milky white, and a breath of rust along the cracks
    vec3 col = diffuseColor.rgb * mix(0.8 + 0.3 * cloud.x, 0.92 + 0.12 * cloud.x, glow) * (0.95 + 0.1 * lump.x);
    float crack = abs(vStone.x - (vStone.y - 0.5) * 0.12 + (cloud.x - 0.5) * 0.09 + (lump.x - 0.5) * 0.03 + (grain.x - 0.5) * 0.003);
    float some = smoothstep(0.42, 0.62, sdNoise(q * 6.3 + 2.0).x) * (1.0 - glow);
    col = mix(col, vec3(0.52, 0.38, 0.22), 0.4 * some * (1.0 - smoothstep(0.0, 0.045, crack)));
    col *= 1.0 - 0.3 * some * stThin(crack, 0.0025, px);
    diffuseColor.rgb = col;
    stSlope = lump.yzw * 0.035 + grain.yzw * 0.03 * near;
    stRough = 0.42 + 0.2 * lump.x;
  } else if (stIs(3.0)) {
    vec4 lump = sdNoise(p * 9.0), knob = sdNoise(p * 27.0), grain = sdNoise(p * 74.0);
    float open = smoothstep(0.1, 0.95, vStone.x);
    vec3 col = diffuseColor.rgb * (0.62 + 0.4 * lump.x + 0.3 * knob.x + 0.2 * (grain.x - 0.5) * near);
    // calcite: flat sheets that cross the stone at a slant, and finer ones that wander between them
    float a = dot(p, vec3(0.52, 0.8, 0.3)) * 3.1 + (sdNoise(p * 2.7 + 5.0).x - 0.5) * 0.5 + (knob.x - 0.5) * 0.05 + vStone.y;
    float b = dot(p, vec3(-0.75, 0.42, 0.5)) * 2.3 + 0.3 + (sdNoise(p * 2.3 + 25.0).x - 0.5) * 0.5 + (knob.x - 0.5) * 0.05 + vStone.y * 1.4;
    float c = dot(p, vec3(0.2, -0.55, 0.81)) * 5.3 + (sdNoise(p * 3.3 + 63.0).x - 0.5) * 0.8;
    // a sheet that only grazes the face would show as a ring or a splash: it fades there
    vec3 cross3 = smoothstep(0.35, 0.75, fwidth(vec3(a, b, c)) / (vec3(3.1, 2.3, 5.3) * max(px, 1e-6)));
    float here = sdNoise(p * 3.6 + 41.0).x, there = sdNoise(p * 4.1 + 77.0).x;
    float vein = stThin(abs(fract(a) - 0.5) / 3.1, 0.0028 + 0.011 * smoothstep(0.5, 0.85, here), px) * smoothstep(0.36, 0.5, here) * cross3.x;
    vein = max(vein, stThin(abs(fract(b) - 0.5) / 2.3, 0.0025 + 0.008 * smoothstep(0.5, 0.85, there), px) * smoothstep(0.46, 0.58, there) * cross3.y);
    vein = max(vein, 0.7 * stThin(abs(fract(c) - 0.5) / 5.3, 0.0022, px) * smoothstep(0.5, 0.6, there) * cross3.z);
    col = mix(col, vec3(0.62, 0.62, 0.59) * (0.8 + 0.4 * grain.x), vein * (0.55 + 0.45 * open));
    diffuseColor.rgb = col * (0.42 + 0.58 * open);
    stSlope = lump.yzw * 0.1 + knob.yzw * 0.22 + grain.yzw * 0.16 * near;
    stRough = mix(0.78, 0.5, vein);
  } else if (stIs(4.0)) {
    vec4 lump = sdNoise(p * 6.0), knob = sdNoise(p * 21.0), grain = sdNoise(p * 105.0);
    // beds of sand laid down one on the other: each its own shade, the soft ones worn back into grooves
    float y = p.y + p.x * 0.06 + (lump.x - 0.5) * 0.05 + (sdNoise(p * 1.9 + 3.0).x - 0.5) * 0.16;
    vec4 bed = sdNoise(vec3(y * 15.0, 2.5, 7.5)), thin = sdNoise(vec3(y * 52.0, 9.5, 1.5));
    vec3 col = diffuseColor.rgb * (0.58 + 0.45 * bed.x + 0.34 * thin.x * mid + 0.2 * knob.x + 0.2 * (grain.x - 0.5) * near);
    col = mix(col, col * vec3(1.08, 0.78, 0.58), smoothstep(0.55, 0.78, bed.x) * 0.7); // rusty beds
    col = mix(col, vec3(0.56, 0.45, 0.31) * (0.8 + 0.3 * knob.x), smoothstep(0.58, 0.75, sdNoise(vec3(y * 9.0, 4.5, 3.5)).x) * 0.5); // pale ones
    // the thin dark seams between them
    float seam = stThin(abs(fract(y * 11.0 + (bed.x - 0.5) * 1.6) - 0.5) / 11.0, 0.003 + 0.003 * knob.x, px) * smoothstep(0.42, 0.7, sdNoise(vec3(p.x * 7.0, y * 9.0, p.z * 7.0)).x + (knob.x - 0.5) * 0.3);
    col *= 1.0 - 0.42 * seam;
    diffuseColor.rgb = col * (0.36 + 0.64 * smoothstep(0.05, 0.9, vStone.x));
    stSlope = vec3(0.0, bed.y * 0.13 + thin.y * 0.16 * mid, 0.0) + lump.yzw * 0.06 + knob.yzw * 0.16 + sdNoise(p * 48.0).yzw * 0.16 * mid + grain.yzw * 0.2 * near;
    stRough = 0.92;
  } else if (stIs(7.0)) {
    // clay laid down in thin beds: fine lines along them, crumbs, and rust and pale lime that keep to the beds
    float cs = cos(vStone.z), sn = sin(vStone.z);
    vec3 q = vec3((p.x * cs + p.y * sn) * 0.28, p.y * cs - p.x * sn, p.z * 0.6) + vStone.y * 3.7;
    vec4 lump = sdNoise(p * 8.0), line = sdNoise(q * 34.0), fine = sdNoise(q * 95.0), grain = sdNoise(p * 80.0);
    vec3 col = diffuseColor.rgb * (0.56 + 0.24 * lump.x + 0.58 * line.x * mid + 0.28 * (1.0 - mid) + 0.3 * (fine.x - 0.5) * near + 0.22 * (grain.x - 0.5) * near);
    col = mix(col, col * vec3(1.08, 0.78, 0.6), smoothstep(0.56, 0.76, sdNoise(q * 13.0 + 7.0).x) * 0.5);
    col = mix(col, vec3(0.5, 0.42, 0.31) * (0.7 + 0.5 * grain.x), smoothstep(0.6, 0.78, sdNoise(q * 19.0 + 31.0).x) * 0.45 * vStone.x);
    diffuseColor.rgb = col * (0.5 + 0.5 * smoothstep(0.0, 0.8, vStone.x));
    // small slots washed out between the beds, too small to carve
    float slot = smoothstep(0.62, 0.74, sdNoise(q * 23.0 + 51.0).x) * mid;
    diffuseColor.rgb *= 1.0 - 0.62 * slot;
    vec3 across = vec3(-sn, cs, 0.0);
    stSlope = across * (line.z * 0.2 * mid + fine.z * 0.14 * near) + lump.yzw * 0.05 + sdNoise(p * 31.0).yzw * 0.1 * mid + grain.yzw * 0.14 * near;
    stRough = 0.93;
  } else {
    vec4 lump = sdNoise(p * 6.0), knob = sdNoise(p * 19.0), grain = sdNoise(p * 90.0);
    // fine rings from the potter's wheel, and lime that has come out of the clay in pale blooms
    vec4 ring = sdNoise(vec3(vStone.x * 62.0, 5.5, 1.5)), wide = sdNoise(vec3(vStone.x * 17.0, 8.5, 2.5));
    vec3 col = diffuseColor.rgb * (0.8 + 0.2 * lump.x + 0.1 * wide.x + 0.1 * ring.x * mid + 0.16 * (grain.x - 0.5) * near);
    float lime = smoothstep(0.5, 0.78, lump.x * 0.6 + sdNoise(p * 2.6 + 9.0).x * 0.45 + (knob.x - 0.5) * 0.35);
    col = mix(col, vec3(0.6, 0.47, 0.37), lime * 0.5 * (1.0 - 0.6 * vStone.y));
    diffuseColor.rgb = col;
    stSlope = STONE_AXIS * (ring.y * 0.05 * mid + wide.y * 0.04) + knob.yzw * 0.03 + grain.yzw * 0.07 * near;
    stRough = 0.88;
  }
}`;

const BUMP = /* glsl */ `
if (vStone.w > 0.5) {
  vec3 stG = normalMatrix * stSlope;
  normal = normalize(normal - (stG - normal * dot(stG, normal)));
  roughnessFactor = stRough;
}`;

/** light goes a little way into quartz and cast stones, so their shaded side is never quite dark */
const THROUGH = /* glsl */ `
if (stIs(2.0) || stIs(6.0)) {
  float stEdge = 1.0 - saturate(dot(normal, geometryViewDir));
  reflectedLight.indirectDiffuse *= 1.08 + 0.35 * stEdge * stEdge;
  #if NUM_DIR_LIGHTS > 0
  reflectedLight.directDiffuse += saturate(0.4 - dot(normal, directionalLights[0].direction)) * 0.16 * directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb;
  #endif
}`;

/** the way a clay pot's axis runs in its own space (models/decor/clayPot.ts lays it down) */
export const POT_TILT = 0.1;

/** Add the stone skin to a material's shader. Call it after addDetail(shader, "stone", ...). */
export function addStone(shader: WebGLProgramParametersWithUniforms) {
  const axis = `vec3(0.0, ${Math.sin(POT_TILT).toFixed(4)}, ${Math.cos(POT_TILT).toFixed(4)})`;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec4 aStone;\nvarying vec4 vStone;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvStone = aStone;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${PARS}`)
    .replace("#include <color_fragment>", `#include <color_fragment>\n${COLOR.replace("STONE_AXIS", axis)}`)
    .replace("#include <emissivemap_fragment>", `${BUMP}\n#include <emissivemap_fragment>`)
    .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${THROUGH}`);
}
