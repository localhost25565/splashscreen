// What each substrate is made of, drawn per pixel on the bed: sand's fine grains, soil's crumbs, aqua soil's
// baked granules, gravel's chips, river
// pebbles, glass beads and porous lava. Where two meet, the bigger pieces lie scattered in the finer one, as in a real
// tank. No texture files. Sizes are a little over life (1 unit = 10 cm), so each still reads from across the room.
import { Color, type Material, type WebGLProgramParametersWithUniforms } from "three";
import { MATERIALS } from "./ground";
import { layerDef } from "./look";

/** which material the tank's starting bed is (an index into MATERIALS), for the bed's cut edge */
export const bedKind = { value: 1 };

/** the four colors each material's pieces come in */
let palette: Color[] | null = null;
const colors = () =>
  (palette ??= MATERIALS.flatMap((m) => {
    const d = layerDef(m), c = d.speck ?? [d.a, d.b, d.accent];
    // (beads are all their bright colors; the rest keep their own two shades in the mix)
    const four = m === "neon" || m === "river" ? c : [d.a, d.b, ...(d.speck ?? [d.accent, d.a])];
    return [0, 1, 2, 3].map((i) => new Color(four[i % four.length]));
  }));

/** the materials' shares of a spot travel as attributes of three each: aKa, aKb, … (vKa, vKb, … in the pixels) */
const SETS = Array.from({ length: Math.ceil(MATERIALS.length / 3) }, (_, i) => "abcdefgh"[i]);
export const SHARE_ATTRIBUTES = SETS.map((s) => `aK${s}`);
const each = (name: string) => SETS.map((s) => name + s).join(", ");

const COMMON = /* glsl */ `
uniform vec3 uGrain[${MATERIALS.length * 4}];
varying vec3 ${each("vK")}; // how much of each material is here
varying vec3 vGp;
vec2 grHash(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
/** the nearest piece: the way from its middle (in cells), and its cell */
vec4 grCell(vec2 p, float jitter) {
  vec2 i = floor(p), f = fract(p), best = vec2(9.0), id = i;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = vec2(float(x), float(y)), d = f - c - 0.5 - (grHash(i + c) - 0.5) * jitter;
    if (dot(d, d) < dot(best, best)) { best = d; id = i + c; }
  }
  return vec4(best, id);
}
vec3 grColor(int m, float h) { return uGrain[m * 4 + int(min(3.0, floor(h * 4.0)))]; }
`;

/** [material, piece size, how round (0 chips .. 1 balls), roughness, height] for what is made of pieces, biggest first */
const PIECES = [["river", 0.17, 0.75, 0.55, 0.9], ["neon", 0.095, 1, 0.15, 1], ["volcanic", 0.09, 0.15, 0.95, 0.9], ["gravel", 0.075, 0.3, 0.8, 0.8], ["aqua", 0.065, 0.9, 1, 0.9], ["soil", 0.05, 0.2, 1, 0.6]] as const;
const FINE = ["sand", "black", "white", "blue"] as const;
const weight = (m: (typeof MATERIALS)[number]) => {
  const i = MATERIALS.indexOf(m);
  return `vK${SETS[Math.floor(i / 3)]}.${"xyz"[i % 3]}`;
};

const DRAW = /* glsl */ `
vec3 grSlope = vec3(0.0);
float grRough = 0.9;
{
  vec2 p = GR_AT;
  float px = length(fwidth(p)); // (a pixel, in units: grains smaller than that fade to their average)
  float total = ${MATERIALS.map(weight).join(" + ")};
  // under the pieces: the fine sand that is here, or where there is none, the shadowed gaps between them
  float fine = ${FINE.map(weight).join(" + ")};
  vec3 under = vec3(0.0);
${FINE.map((m) => `  if (${weight(m)} > 0.001) {
    vec4 c = grCell(p / 0.016, 0.9);
    vec2 h = grHash(c.zw);
    vec3 one = grColor(${MATERIALS.indexOf(m)}, h.x) * (0.8 + 0.35 * h.y) * (1.08 - 0.5 * dot(c.xy, c.xy));
    vec3 mean = (grColor(${MATERIALS.indexOf(m)}, 0.0) + grColor(${MATERIALS.indexOf(m)}, 0.3)) * 0.5;
    under += mix(one, mean, smoothstep(0.006, 0.016, px)) * ${weight(m)} / fine;
  }`).join("\n")}
  bool placed = false;
  vec3 gaps = vec3(0.0);
${PIECES.map(([m, size, round, rough, height]) => {
  const k = MATERIALS.indexOf(m);
  return `  if (!placed && ${weight(m)} > 0.001) {
    vec4 c = grCell(p / ${size.toFixed(3)}, 0.75);
    vec2 h = grHash(c.zw + ${k}.0);
    gaps = grColor(${k}, h.y) * 0.22;
    // (a chip's outline is squarish and turned its own way; a ball's is round)
    float a = h.x * 6.283, s = sin(a), co = cos(a);
    vec2 q = mat2(co, s, -s, co) * c.xy;
    float d = mix(max(abs(q.x) * (0.85 + 0.4 * h.y), abs(q.y) * (1.25 - 0.4 * h.y)) + 0.12 * dot(q, q), length(c.xy), ${round.toFixed(2)});
    float r = 0.4 + 0.14 * h.y;
    // (where it meets another substrate only some cells hold a piece of this one)
    if (grHash(c.zw * 1.7 + 3.1).x < ${weight(m)} / max(total, 0.001) * 1.02 && d < r) {
      float t = d / r, up = sqrt(max(0.0, 1.0 - t * t));
      vec3 col = grColor(${k}, grHash(c.zw + 11.0).x) * (0.85 + 0.3 * h.x);
      col *= 0.55 + 0.5 * mix(1.0 - t * t * t, up, ${round.toFixed(2)});
${m === "neon" ? "      col += col * 0.35 + vec3(0.5) * smoothstep(0.35, 0.0, length(c.xy + vec2(0.12, 0.14))); // the glint in a bead\n" : ""}${m === "volcanic" ? "      col *= 1.0 - 0.55 * step(0.72, grHash(floor(p / 0.014)).x); // its holes\n" : ""}      under = col;
      grSlope = vec3(c.x, 0.0, c.y) * ${height.toFixed(2)} / max(0.25, up) * (1.0 - smoothstep(${(size * 0.15).toFixed(4)}, ${(size * 0.45).toFixed(4)}, px));
      grRough = ${rough.toFixed(2)};
      placed = true;
    }
  }`;
}).join("\n")}
  if (!placed && fine <= 0.001) under = gaps;
  diffuseColor.rgb = under;
}
`;

/** draw the pieces on a bed material: its flat top ("floor") or its cut edge behind the glass ("edge") */
export function addGrains(mat: Material, kind: "floor" | "edge") {
  const before = mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    before(shader, renderer);
    shader.uniforms.uGrain = { value: colors() };
    shader.uniforms.uBedKind = bedKind;
    const edge = kind === "edge", split = (from: string) => SETS.map((s, i) => `vK${s} = ${from}(${i * 3}.0);`).join(" ");
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
varying vec3 ${each("vK")};
varying vec3 vGp;
${edge ? "attribute float aMat;\nattribute vec2 aGrain; // (how far along the wall and up it: stage.ts)\nuniform float uBedKind;\nvec3 grOne(float from) { float m = aMat < -0.5 ? uBedKind : aMat; return vec3(equal(vec3(floor(m + 0.5)), from + vec3(0.0, 1.0, 2.0))); }" : `attribute vec3 ${each("aK")};`}`)
      .replace("#include <project_vertex>", `#include <project_vertex>
vGp = ${edge ? "vec3(aGrain, 0.0)" : "(modelMatrix * vec4(transformed, 1.0)).xyz"};
${edge ? split("grOne") : SETS.map((s) => `vK${s} = aK${s};`).join(" ")}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n#define GR_AT ${edge ? "vGp.xy" : "vGp.xz"}\n${COMMON}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${DRAW}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = grRough;")
      // (the pieces stand up on the top; the cut edge is flat against the glass)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${edge ? "" : "normal = normalize(normal + mat3(viewMatrix) * grSlope);"}`);
  };
}
