// The skin of the ornaments people made (the chest, the ships, the stone head, the pineapple hut), worked out per pixel
// from each vertex's `aCraft` (models/decor/craft.ts): planks with their grain, seams and pegs, chipped paint, rusty iron,
// struck coins, woven sails, mossy stone and a pineapple's eyes. No texture files.
import type { WebGLProgramParametersWithUniforms } from "three";

/** What a surface is made of: the whole part of `aCraft.w` (the rest of it is the piece's own number, 0..1, × 0.4). */
export const CRAFT = {
  /** wood (x along the grain, y across it, z how wide its boards are, 0 = one piece) */
  WOOD: 1,
  /** a ship's planking: as WOOD, its boards butted end to end and pegged */
  HULL: 2,
  /** paint on boards, chipped down to the wood (x, y and z as for WOOD; z below 0: one piece, not chipped) */
  PAINT: 3,
  /** wrought iron (z: more or less rust than usual) */
  IRON: 4,
  /** gold (z 1: the face of a coin, x and y -1..1 across it) */
  GOLD: 5,
  /** a cut stone */
  GEM: 6,
  /** sailcloth (x down the cloth, y across it, z how wide its panels are) */
  CLOTH: 7,
  /** the same with a skull and crossbones painted on it (x and y from its middle, 1 = half the skull) */
  SKULL: 8,
  /** rope (x along it, y round it, 0..1) */
  ROPE: 9,
  /** old carved stone (x how open the spot is, z how mossy) */
  STONE: 10,
  /** a pineapple's rind (x 1 outside .. 0 inside the hut) */
  RIND: 11,
  /** a leaf of its crown (x along it, 0..1, y across it, -1..1) */
  LEAF: 12,
} as const;

/** a pineapple's eyes sit where 8 spirals one way cross 13 the other; `RISE` is how many spirals pass in one unit up */
export const EYES = { LEFT: 8, RIGHT: 13, RISE_L: 4.2, RISE_R: 2.9 } as const;

const PARS = /* glsl */ `
varying vec4 vCraft;
float crH = 0.0; // how high the skin stands, worked into the light below
float crRough = 0.8, crMetal = 0.0, crThrough = 0.0;
float crLine(float d, float w, float px) { float k = max(w, px * 0.7); return (1.0 - smoothstep(k * 0.5, k, d)) * min(1.0, w / k); }
float crBox(vec2 q, vec2 b, float r) { vec2 d = abs(q) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
float crRod(vec2 q, vec2 a, vec2 b) { vec2 d = b - a; return length(q - a - d * clamp(dot(q - a, d) / dot(d, d), 0.0, 1.0)); }
float crOval(vec2 q, vec2 r) { return (length(q / r) - 1.0) * min(r.x, r.y); }`;

const COLOR = /* glsl */ `
{
  vec3 p = vSdP;
  float px = max(length(dFdx(p)), length(dFdy(p))); // how much of it one pixel covers
  float micro = 1.0 - smoothstep(0.001, 0.0035, px), near = 1.0 - smoothstep(0.003, 0.01, px), mid = 1.0 - smoothstep(0.012, 0.04, px);
  float kind = floor(vCraft.w + 0.02), own = floor((vCraft.w - kind) * 160.0 + 0.5) / 64.0; // (rounded: a number a hair off would give each pixel its own board)
  vec3 col = diffuseColor.rgb;
  vec3 r = vec3(p.x * 0.74 + p.y * 0.67, p.y * 0.74 - p.x * 0.67, p.z); // the noise's grid turned askew, so it never lines up with a wall
  r = vec3(r.x, r.y * 0.81 + r.z * 0.59, r.z * 0.81 - r.y * 0.59);
  vec4 lump = sdNoise(p * 7.0 + own * 5.0), knob = sdNoise(r * 24.0), fine = sdNoise(r * 85.0);
  if (kind < 3.5) {
    float a = vCraft.x, b = vCraft.y, w = vCraft.z;
    float board = 0.0, edge = 1.0, shade = own, peg = 0.0;
    if (w > 0.0) {
      float f = fract(b / w);
      board = floor(b / w);
      shade = sdHash(vec3(board * 0.71 + 0.3, own * 7.0 + 1.7, 2.3));
      edge = min(f, 1.0 - f) * w;
      if (kind > 1.5) {
        // planks end on a frame, no two neighbors on the same one, each end held by a pair of pegs
        float run = w * 12.0, u = a / run + shade * 3.0, g = fract(u);
        float butt = min(g, 1.0 - g) * run;
        shade = sdHash(vec3(board * 0.71 + 0.3, floor(u) * 1.3 + 0.7, own * 7.0 + 4.1));
        edge = min(edge, butt);
        vec2 q = vec2(abs(fract(a / (w * 3.0)) - 0.5) * w * 3.0 - w * 0.13, abs(f - 0.5) * w - w * 0.22);
        peg = (1.0 - smoothstep(w * 0.05, w * 0.05 + max(px, 0.002), length(q))) * mid;
      }
    }
    // the grain wanders along the board, and opens into cracks as the wood ages
    float wander = (sdNoise(vec3(a * 2.6, b * 7.0, shade * 19.0)).x - 0.5) * 0.09;
    float g1 = sdNoise(vec3(a * 2.2, (b + wander) * 34.0, shade * 23.0)).x, g2 = sdNoise(vec3(a * 7.0, (b + wander) * 105.0, shade * 41.0)).x;
    float crack = smoothstep(0.7, 0.86, sdNoise(vec3(a * 3.4, (b + wander) * 58.0, shade * 13.0 + 7.0)).x) * near;
    float open = smoothstep(0.0, 0.012, edge), seam = crLine(edge, 0.0055, px);
    vec3 wood = kind > 2.5 ? mix(vec3(0.17, 0.09, 0.045), vec3(0.3, 0.19, 0.11), shade) : col * (0.66 + 0.5 * shade);
    wood *= 0.7 + 0.42 * g1 + 0.3 * (g2 - 0.5) * near + 0.16 * (lump.x - 0.5);
    wood *= 1.0 - 0.5 * crack;
    crH = (0.0036 * g1 * mid + 0.0011 * g2 * micro - 0.003 * crack) * open;
    crRough = 0.8 - 0.12 * g1;
    col = wood;
    if (kind > 2.5) {
      float worn = smoothstep(0.6, 0.68, lump.x * 0.52 + knob.x * 0.3 + g2 * 0.14 + 0.2 * (1.0 - smoothstep(0.0, 0.02, edge)) + 0.06 * own - 0.25 * step(w, -0.001));
      vec3 coat = diffuseColor.rgb * (0.86 + 0.16 * lump.x + 0.12 * (g1 - 0.5) + 0.08 * (fine.x - 0.5) * micro);
      col = mix(coat, wood, worn);
      crH = mix(0.0018 + 0.0012 * g1 * mid, crH * 0.5, worn) * open;
      crRough = mix(0.5, 0.85, worn);
    }
    col = mix(col, col * 0.45, peg * 0.8);
    crH -= seam * 0.006 + peg * 0.0015;
    col *= 1.0 - 0.72 * seam;
  } else if (kind < 4.5) {
    float rust = smoothstep(0.46, 0.7, lump.x * 0.55 + knob.x * 0.35 + (fine.x - 0.5) * 0.2 * near + 0.06 + vCraft.z);
    col = mix(col * (0.75 + 0.5 * knob.x), vec3(0.13, 0.052, 0.024) * (0.6 + 0.9 * fine.x), rust * 0.85);
    crH = knob.x * 0.006 + fine.x * 0.002 * micro + rust * 0.002;
    crRough = mix(0.42, 0.92, rust);
    crMetal = 0.45 * (1.0 - rust);
  } else if (kind < 5.5) {
    float dull = smoothstep(0.35, 0.8, knob.x * 0.6 + lump.x * 0.4);
    float mark = 0.0;
    if (vCraft.z > 0.5) {
      // struck with a cross in a ring of beads, a raised rim round the edge
      vec2 q = vCraft.xy;
      float c = own * 6.28;
      q = mat2(cos(c), -sin(c), sin(c), cos(c)) * q;
      float r = length(q), beads = abs(fract(atan(q.y, q.x) * 3.5) - 0.5);
      float bar = min(crBox(q, vec2(0.42, 0.085), 0.03), crBox(q, vec2(0.085, 0.42), 0.03));
      bar = min(bar, min(crBox(abs(q) - vec2(0.42, 0.0), vec2(0.05, 0.17), 0.03), crBox(abs(q) - vec2(0.0, 0.42), vec2(0.17, 0.05), 0.03)));
      mark = max(1.0 - smoothstep(0.0, 0.06, bar), max(smoothstep(0.8, 0.88, r), (1.0 - smoothstep(0.03, 0.07, abs(r - 0.7))) * smoothstep(0.5, 0.2, beads)));
      crH = mark * 0.0035 * mid;
      mark = mix(0.45, mark, 1.0 - smoothstep(0.0022, 0.007, px)); // (from afar a heap of coins is one gold, not a glitter of crosses)
      col *= 0.72 + 0.38 * mark;
    }
    col *= mix(1.12, 0.62, dull * (1.0 - 0.6 * mark));
    crH += knob.x * 0.001 * near;
    crRough = 0.26 + 0.28 * dull;
    crMetal = 0.55;
  } else if (kind < 6.5) {
    float deep = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0);
    // light thrown about inside: each facet shows its own brightness, and it shifts as you move
    vec3 fn = normalize(vNormal);
    col *= (0.28 + 0.75 * pow(0.5 + 0.5 * sin(dot(fn, vec3(9.0, 13.0, 7.0)) + own * 5.0), 2.0)) * (0.8 + 0.8 * deep);
    col += min(col * 2.0, 0.05) * pow(0.5 + 0.5 * sin(dot(fn, vec3(17.0, 5.0, 11.0))), 6.0);
    crRough = 0.07;
    crThrough = 1.0;
  } else if (kind < 8.5) {
    vec2 q = vCraft.xy;
    float unit = kind > 7.5 ? vCraft.z : 1.0; // how much of the tank one step of q covers
    vec2 t = q * unit;
    float weave = sin(t.x * 1000.0) * sin(t.y * 1000.0) * (1.0 - smoothstep(0.0008, 0.0018, px));
    float slub = sdNoise(vec3(t.x * 9.0, t.y * 90.0, own * 9.0)).x * 0.5 + sdNoise(vec3(t.x * 90.0, t.y * 9.0, own * 9.0 + 4.0)).x * 0.5;
    float stain = smoothstep(0.4, 0.85, lump.x * 0.55 + sdNoise(p * 2.6 + 11.0).x * 0.5);
    float panel = kind > 7.5 ? 1.0 : vCraft.z, hem = panel > 0.0 ? abs(fract(t.y / panel + 0.5) - 0.5) * panel : 1.0;
    if (kind > 7.5) hem = abs(fract(t.y / 0.17 + 0.5) - 0.5) * 0.17;
    if (kind > 7.5) {
      // bones behind, the skull over them, each with a dark edge so it reads from across the room
      float bones = 9.0;
      for (float s = -1.0; s < 2.0; s += 2.0) {
        vec2 e = vec2(-0.62, 1.02 * s), f = vec2(0.5, -1.02 * s);
        bones = min(bones, crRod(q, e, f) - 0.085);
        vec2 d = normalize(f - e), n = vec2(-d.y, d.x) * 0.09;
        bones = min(bones, min(min(length(q - e - n), length(q - e + n)), min(length(q - f - n), length(q - f + n))) - 0.115);
      }
      float head = min(crOval(q - vec2(0.2, 0.0), vec2(0.5, 0.56)), crBox(q - vec2(-0.32, 0.0), vec2(0.24, 0.3), 0.1));
      float eyes = crOval(vec2(q.x - 0.1, abs(q.y) - 0.23) * mat2(0.97, -0.24, 0.24, 0.97), vec2(0.155, 0.165));
      vec2 nq = vec2(q.x + 0.13, abs(q.y));
      float nose = max(nq.y - 0.085 + (nq.x + 0.09) * 0.42, -nq.x - 0.09);
      float teeth = max(abs(fract(q.y / 0.125 + 0.5) - 0.5) * 0.125 - 0.012, max(q.x + 0.32, -q.x - 0.54));
      float aa = max(px / unit, 0.008), wear = 0.06 * (knob.x - 0.5) + 0.04 * (slub - 0.5);
      float ink = 1.0 - smoothstep(-aa, aa, min(bones, head) - 0.055 + wear);
      float bone = 1.0 - smoothstep(-aa, aa, min(max(bones, 0.05 - head), max(head, -min(min(eyes, nose), teeth))) + wear * 0.5);
      col = mix(col, vec3(0.012, 0.011, 0.014), ink * 0.94);
      col = mix(col, vec3(0.74, 0.71, 0.62), bone);
    }
    col *= (0.84 + 0.26 * slub) * (1.0 + 0.07 * weave);
    col = mix(col, col * vec3(0.66, 0.6, 0.46), stain * 0.55);
    float stitch = crLine(hem, 0.006, px);
    col *= 1.0 - 0.3 * stitch;
    crH = 0.0002 * weave + 0.0012 * slub * near + 0.003 * smoothstep(0.016, 0.004, hem) * mid;
    crRough = 0.94;
    crThrough = 0.5;
  } else if (kind < 9.5) {
    float strand = abs(fract(vCraft.x * 26.0 + vCraft.y * 3.0) - 0.5) * 2.0;
    col *= mix(0.85, 0.55 + 0.55 * strand, mid) * (0.85 + 0.3 * fine.x);
    crH = 0.005 * strand * near;
    crRough = 0.95;
  } else if (kind < 10.5) {
    // blocks laid in courses, their joints open and dark; the skin is pitted, streaked by rain and spotted with lichen
    float y = p.y - 0.1 + (lump.x - 0.5) * 0.012, row = floor(y / 0.235), turn = atan(p.x, p.z + 0.03) * 0.95 + sdHash(vec3(row, 1.7, 5.1)) * 3.0;
    float joint = min(abs(fract(y / 0.235 + 0.5) - 0.5) * 0.235, abs(fract(turn) - 0.5) * length(p.xz) + 0.002 + step(0.2, p.z) * step(abs(p.x), 0.14)); // (no joint runs down the face)
    joint = crLine(joint + (knob.x - 0.5) * 0.008, 0.0075, px);
    float open = smoothstep(0.05, 0.9, vCraft.x), block = sdHash(vec3(row, floor(turn), 3.3));
    float pit = smoothstep(0.56, 0.78, sdNoise(r * 41.0).x * 0.6 + sdNoise(r.zxy * 57.0).x * 0.4) * near * 0.42 + smoothstep(0.6, 0.95, fine.x) * micro * 0.5;
    float rain = sdNoise(vec3(p.x * 15.0, p.y * 1.6, p.z * 15.0)).x;
    col *= (0.66 + 0.2 * block + 0.36 * lump.x + 0.24 * (knob.x - 0.5)) * (0.8 + 0.4 * rain) * (1.0 - 0.4 * pit);
    vec4 spot = sdNoise(p * 11.0 + 31.0);
    float lichen = smoothstep(0.68, 0.74, spot.x + 0.1 * (fine.x - 0.5) * near + 0.16 * (knob.x - 0.5)) * open;
    col = mix(col, mix(vec3(0.46, 0.47, 0.4), vec3(0.42, 0.34, 0.12), step(0.62, sdNoise(p * 3.0 + 7.0).x)) * (0.7 + 0.5 * fine.x), lichen * 0.6);
    col *= (0.36 + 0.64 * open) * (1.0 - 0.6 * joint);
    float moss = smoothstep(0.46, 0.6, vCraft.z * 0.8 + (lump.x - 0.5) * 0.5 + (knob.x - 0.5) * 0.42 + joint * 0.12);
    float pile = sdNoise(p * 120.0).x;
    col = mix(col, mix(vec3(0.028, 0.052, 0.012), vec3(0.13, 0.2, 0.045), clamp(pile * 0.8 + knob.x * 0.5 - 0.15, 0.0, 1.0)), moss);
    crH = mix(lump.x * 0.008 + knob.x * 0.006 - pit * 0.005 + fine.x * 0.0018 * micro - joint * 0.01, knob.x * 0.012 + pile * 0.004 * micro + 0.006, moss);
    crRough = 0.94;
  } else if (kind < 11.5) {
    if (vCraft.x > 0.5) {
      float turn = atan(p.z, p.x) / 6.2831853;
      vec2 e = fract(vec2(turn * EYES_L + p.y * RISE_L, -turn * EYES_R + p.y * RISE_R)) - 0.5;
      // up is where both spirals climb; each eye is a rounded boss with a dry pointed leaf lying up its middle
      float up = e.x + e.y, across = e.x - e.y, d = pow(pow(abs(e.x), 5.0) + pow(abs(e.y), 5.0), 0.2);
      float top = smoothstep(1.2, 1.31, p.y), groove = smoothstep(0.4, 0.5, d + (knob.x - 0.5) * 0.05) * (1.0 - top), tip = 1.0 - smoothstep(0.0, 0.11, abs(across) - 0.1 * (0.25 - up));
      tip *= smoothstep(-0.55, -0.4, up) * smoothstep(0.3, 0.18, up) * (1.0 - top);
      vec3 ripe = mix(vec3(0.52, 0.2, 0.025), vec3(0.76, 0.42, 0.06), smoothstep(-0.55, 0.4, up + (lump.x - 0.5) * 1.1));
      // greener toward the leaves and round the edge of each eye, brown where it has dried
      ripe = mix(ripe, vec3(0.17, 0.21, 0.045), clamp(smoothstep(0.18, 0.42, d) * 0.45 + smoothstep(0.75, 1.4, p.y) * 0.5 + (sdNoise(p * 4.0 + 3.0).x - 0.5) * 0.6, 0.0, 0.85));
      ripe = mix(ripe, vec3(0.2, 0.09, 0.025), smoothstep(0.55, 0.8, knob.x * 0.5 + sdNoise(p * 13.0).x * 0.5) * 0.55);
      ripe *= 0.84 + 0.26 * knob.x + 0.2 * (fine.x - 0.5) * near;
      col = mix(ripe, vec3(0.1, 0.055, 0.02), groove * 0.9);
      col = mix(col, mix(vec3(0.2, 0.11, 0.05), vec3(0.5, 0.36, 0.2), smoothstep(-0.1, 0.25, up)) * (0.7 + 0.5 * sdNoise(vec3(across * 40.0, up * 4.0, 1.0)).x), tip * 0.9);
      crH = -groove * 0.012 + tip * 0.008 + knob.x * 0.004 * mid + fine.x * 0.0018 * micro;
      crRough = mix(0.5, 0.85, max(groove, tip));
    } else {
      col *= 0.8 + 0.25 * lump.x + 0.15 * knob.x;
      crH = knob.x * 0.004;
      crRough = 0.85;
    }
  } else {
    float line = sdNoise(vec3(vCraft.y * 17.0, vCraft.x * 1.5, own * 9.0)).x;
    col *= 0.76 + 0.4 * line + 0.1 * lump.x;
    // a pale bloom in bands across the leaf, and a dry edge
    col = mix(col, vec3(0.3, 0.38, 0.28), 0.22 * smoothstep(0.45, 0.8, sdNoise(vec3(vCraft.x * 9.0, vCraft.y * 0.6, own * 17.0)).x));
    col = mix(col, vec3(0.3, 0.24, 0.1), smoothstep(0.86, 1.0, abs(vCraft.y)) * 0.5 + smoothstep(0.93, 1.0, vCraft.x) * 0.7);
    crH = 0.0011 * line * near;
    crRough = 0.5;
    crThrough = 0.35;
  }
  diffuseColor.rgb = col;
}`;

/** the height the skin worked out, turned into light and shade (it reads the slope off the neighboring pixels) */
const BUMP = /* glsl */ `
{
  vec3 crX = dFdx(-vViewPosition), crY = dFdy(-vViewPosition), crA = cross(crY, normal), crB = cross(normal, crX);
  float crDet = dot(crX, crA) * faceDirection;
  vec3 crG = sign(crDet) * (dFdx(crH) * crA + dFdy(crH) * crB);
  normal = normalize(abs(crDet) * normal - crG);
  roughnessFactor = crRough;
  metalnessFactor = crMetal;
}`;

/** light through a sail or a leaf from behind, and into a cut stone */
const THROUGH = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
reflectedLight.directDiffuse += crThrough * saturate(-dot(normal, directionalLights[0].direction)) * 0.7 * directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb;
#endif`;

/** Add the skin to a material's shader. Call it after addDetail(shader, "craft", ...). */
export function addCraft(shader: WebGLProgramParametersWithUniforms) {
  const eyes = COLOR.replaceAll("EYES_L", EYES.LEFT.toFixed(1)).replaceAll("EYES_R", EYES.RIGHT.toFixed(1)).replaceAll("RISE_L", EYES.RISE_L.toFixed(3)).replaceAll("RISE_R", EYES.RISE_R.toFixed(3));
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec4 aCraft;\nvarying vec4 vCraft;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCraft = aCraft;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${PARS}`)
    .replace("#include <color_fragment>", `#include <color_fragment>\n${eyes}`)
    .replace("#include <emissivemap_fragment>", `${BUMP}\n#include <emissivemap_fragment>`)
    .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${THROUGH}`);
}
