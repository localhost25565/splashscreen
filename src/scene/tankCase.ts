// The tank itself, without what is in it: the glass panes with their real thickness, polished edges and silicone seams,
// the molded plastic trim of the framed style, and the bowl's blown glass. All of it is worked out per pixel from how
// real glass looks: nearly clear face-on, a mirror at a glancing angle, green where you look along it.
import { BufferGeometry, Color, CustomBlending, DoubleSide, FrontSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3 } from "three";
import { BOWL_FOOT, TANK, bowlRadius } from "#config";
import { merge, paint, roundBar } from "#models/geo";
import { STUDIO, studioLight } from "./studio";
import { GLASS_GAP, surfaceLook } from "./waterSurface";

/** the underside of the case (glass or bowl), just above the ground (surround.ts) */
export const CASE_BASE = -0.375;
/** how thick the panes are: 6 mm for the Small Tank, 9 mm for the Medium and 12 mm for the Large, as such tanks are made */
export const paneThickness = (w = TANK.w) => (w > 12 ? 0.12 : w > 8 ? 0.09 : 0.065);
/** the top edge of the bare glass: the trim's inner ledge sits on it */
const glassTop = () => TANK.h + TANK.head + 0.27;

const worldVertex = /* glsl */ `
varying vec3 vN; varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
/** reflections add to what is behind the glass, the tint covers it: both in one draw */
const glassy = { transparent: true, depthWrite: false, fog: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;

// ------------------------------------------------------------------ the panes
/** the four panes' faces. `uBase` is how clouded they are (a dirty tank clouds them; the front one is kept clear) */
export const paneMat = new ShaderMaterial({
  uniforms: { uBase: { value: 0.06 }, uStudio: studioLight },
  vertexShader: worldVertex,
  fragmentShader: /* glsl */ `
uniform float uBase, uStudio;
varying vec3 vN; varying vec3 vW;
${STUDIO}
void main() {
  vec3 v = normalize(cameraPosition - vW), n = normalize(vN);
  float a = n.z > 0.5 ? 0.0 : uBase;
  vec3 col = vec3(0.75, 0.92, 1.0) * a;
  if (dot(n, v) > 0.0) { // the near panes, from outside
    float f = 0.04 + 0.96 * pow(1.0 - dot(n, v), 5.0);
    vec3 r = reflect(-v, n);
    // both faces of the pane reflect: the inner one's a little to the side
    float s = studio(vW, r) * 0.65 + studio(vW + 0.9 * cross(n, vec3(0.0, 1.0, 0.0)), r) * 0.35;
    col = col * (1.0 - f) + vec3(0.9, 0.97, 1.0) * f * (s * 1.3 * uStudio + 0.05);
    a += (1.0 - a) * f * 0.55;
  }
  gl_FragColor = vec4(col, a);
}`,
  side: DoubleSide,
  ...glassy,
});

/** what an edge quad is: polished glass, the silicone in a joint, the bead in an inside corner */
const GLASS = 0, SEAL = 1, BEAD = 2;
/** the edges: green where you look along the pane. `uSeal`: 0 clear silicone (rimless) .. 1 black (framed) */
export const edgeMat = new ShaderMaterial({
  uniforms: { uSeal: { value: 0 }, uStudio: studioLight, uTop: { value: 1 } },
  vertexShader: /* glsl */ `
attribute vec2 aEdge; // across the edge 0..1, and what it is
varying vec3 vN; varying vec3 vW; varying vec2 vEdge;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = normal; vEdge = aEdge;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
  fragmentShader: /* glsl */ `
uniform float uSeal, uStudio, uTop;
varying vec3 vN; varying vec3 vW; varying vec2 vEdge;
${STUDIO}
void main() {
  vec3 v = normalize(cameraPosition - vW), n = normalize(vN);
  if (dot(n, v) < 0.0) n = -n;
  float u = vEdge.x, wide = fwidth(u);
  float shine = studio(vW, reflect(-v, n)) * (0.06 + 0.94 * pow(1.0 - dot(n, v), 5.0)) * uStudio;
  float light = 0.62 + 0.38 * uStudio;
  vec3 col; float a;
  if (vEdge.y < 0.5) {
    // light runs along inside the pane and comes out here: pale green, in soft streaks that slide as you move, with a
    // bright line down each ground corner
    float lean = dot(v, normalize(cross(n, abs(n.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))));
    float streak = 0.5 + 0.5 * sin(u * 7.0 + lean * 5.0 + 0.8);
    float fine = 0.5 + 0.5 * sin(u * 19.0 - lean * 9.0);
    col = mix(vec3(0.17, 0.42, 0.36), vec3(0.52, 0.82, 0.74), clamp(0.2 + 0.55 * streak + 0.2 * fine, 0.0, 1.0));
    float ground = smoothstep(0.14 + wide, 0.05, min(u, 1.0 - u));
    col = mix(col, vec3(0.8, 0.96, 0.92), ground * 0.75);
    col *= light * (0.72 + 0.28 * smoothstep(0.0, uTop, vW.y));
    col += shine * 2.0;
    a = 0.86;
  } else {
    // silicone: rubbery, softly shiny, a little uneven
    float round = 1.0 - pow(abs(u * 2.0 - 1.0), 3.0);
    float lump = 0.92 + 0.08 * sin(vW.y * 7.0 + sin(vW.y * 17.0));
    vec3 clear = vec3(0.6, 0.74, 0.72) * (0.6 + 0.4 * round) * lump, black = vec3(0.045, 0.052, 0.056) + 0.09 * pow(round, 4.0) * lump;
    col = mix(clear, black, uSeal) * light + shine * 0.8;
    a = mix(vEdge.y < 1.5 ? 0.5 : 0.34, 0.96, uSeal);
  }
  gl_FragColor = vec4(col, a);
}`,
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  fog: false,
});

type P = [number, number, number];
class Quads {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly edge: number[] = [];
  readonly idx: number[] = [];
  /** corners a, b, c, d in turn; `u` runs from side a-d to side b-c */
  add(a: P, b: P, c: P, d: P, n: P, kind = GLASS) {
    const i = this.pos.length / 3;
    this.pos.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) this.nor.push(...n);
    this.edge.push(0, kind, 1, kind, 1, kind, 0, kind);
    // wound to face along n
    const ab = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), ad = new Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    if (ab.cross(ad).dot(new Vector3(...n)) > 0) this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    else this.idx.push(i, i + 2, i + 1, i, i + 3, i + 2);
  }
  geometry() {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new Float32BufferAttribute(this.nor, 3));
    g.setAttribute("aEdge", new Float32BufferAttribute(this.edge, 2));
    g.setIndex(this.idx);
    return g;
  }
}

/** The glass of a box tank: `panes` (the faces) and `edges`. The front and back panes run the full width and the ends are
 *  glued in between them, on top of a glass floor. */
export function createPanes() {
  const t = paneThickness(), xi = TANK.w / 2 + GLASS_GAP, zi = TANK.d / 2 + GLASS_GAP, xo = xi + t, zo = zi + t;
  const lo = CASE_BASE, hi = glassTop(), joint = t * 0.28;
  const faces = new Quads(), q = new Quads();
  for (const s of [-1, 1]) {
    faces.add([-xo, lo, s * zo], [xo, lo, s * zo], [xo, hi, s * zo], [-xo, hi, s * zo], [0, 0, s]);
    faces.add([s * xo, lo, -zo], [s * xo, lo, zo], [s * xo, hi, zo], [s * xo, hi, -zo], [s, 0, 0]);
    // the top edges
    q.add([-xo, hi, s * zi], [-xo, hi, s * zo], [xo, hi, s * zo], [xo, hi, s * zi], [0, 1, 0]);
    q.add([s * xi, hi, -zi + joint], [s * xo, hi, -zi + joint], [s * xo, hi, zi - joint], [s * xi, hi, zi - joint], [0, 1, 0]);
    // the glass floor's edge, seen through the panes standing round it, and the panes' own bottom edges
    q.add([-xi, lo, s * (zi + 0.001)], [-xi, lo + t, s * (zi + 0.001)], [xi, lo + t, s * (zi + 0.001)], [xi, lo, s * (zi + 0.001)], [0, 0, s]);
    q.add([s * (xi + 0.001), lo, -zi], [s * (xi + 0.001), lo + t, -zi], [s * (xi + 0.001), lo + t, zi], [s * (xi + 0.001), lo, zi], [s, 0, 0]);
    q.add([-xo, lo, s * zi], [-xo, lo, s * zo], [xo, lo, s * zo], [xo, lo, s * zi], [0, -1, 0]);
    q.add([s * xi, lo, -zi], [s * xo, lo, -zi], [s * xo, lo, zi], [s * xi, lo, zi], [0, -1, 0]);
    for (const e of [-1, 1]) {
      // the ends of the front and back panes, seen from the side ...
      q.add([e * (xo + 0.001), lo, s * zi], [e * (xo + 0.001), lo, s * zo], [e * (xo + 0.001), hi, s * zo], [e * (xo + 0.001), hi, s * zi], [e, 0, 0]);
      // ... the silicone they are glued on with ...
      q.add([e * (xo + 0.001), lo, s * (zi - joint)], [e * (xo + 0.001), lo, s * zi], [e * (xo + 0.001), hi, s * zi], [e * (xo + 0.001), hi, s * (zi - joint)], [e, 0, 0], SEAL);
      q.add([e * xi, hi, s * (zi - joint)], [e * xi, hi, s * zi], [e * xo, hi, s * zi], [e * xo, hi, s * (zi - joint)], [0, 1, 0], SEAL);
      // ... which shows through the front and back panes along the whole joint
      q.add([e * xi, lo, s * (zi - 0.002)], [e * xo, lo, s * (zi - 0.002)], [e * xo, hi, s * (zi - 0.002)], [e * xi, hi, s * (zi - 0.002)], [0, 0, s], SEAL);
      // the bead smoothed into the inside corner
      const b = 0.022 + t * 0.3, nx = -e * Math.SQRT1_2, nz = -s * Math.SQRT1_2;
      q.add([e * (xi - b), lo + t, s * (zi - 0.003)], [e * (xi - 0.003), lo + t, s * (zi - b)], [e * (xi - 0.003), hi, s * (zi - b)], [e * (xi - b), hi, s * (zi - 0.003)], [nx, 0, nz], BEAD);
      // ... and where it sticks to the two panes, seen through them
      q.add([e * (xi - b), lo + t, s * (zi - 0.002)], [e * xi, lo + t, s * (zi - 0.002)], [e * xi, hi, s * (zi - 0.002)], [e * (xi - b), hi, s * (zi - 0.002)], [0, 0, s], BEAD);
      q.add([e * (xi - 0.002), lo + t, s * (zi - b)], [e * (xi - 0.002), lo + t, s * zi], [e * (xi - 0.002), hi, s * zi], [e * (xi - 0.002), hi, s * (zi - b)], [e, 0, 0], BEAD);
    }
  }
  const panes = new Mesh(faces.geometry(), paneMat), edges = new Mesh(q.geometry(), edgeMat);
  panes.renderOrder = 5;
  edges.renderOrder = 4;
  edgeMat.uniforms.uTop.value = hi;
  return { panes, edges };
}

// ------------------------------------------------------------------ the trim
/** black molded plastic: satin, catching the lights along its rounded edges */
export const trimMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });
trimMat.onBeforeCompile = (sh) => {
  sh.uniforms.uStudio = studioLight;
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vTrim;").replace("#include <project_vertex>", "#include <project_vertex>\nvTrim = (modelMatrix * vec4(transformed, 1.0)).xyz;");
  sh.fragmentShader = sh.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec3 vTrim;\nuniform float uStudio;\n${STUDIO}`)
    .replace("#include <opaque_fragment>", `{
      vec3 tv = normalize(cameraPosition - vTrim), tn = inverseTransformDirection(normal, viewMatrix), tr = reflect(-tv, tn);
      float tf = 0.05 + 0.6 * pow(1.0 - max(dot(tn, tv), 0.0), 4.0);
      outgoingLight += vec3(0.85, 0.95, 1.0) * uStudio * tf * (0.5 * studio(vTrim, tr) + 0.2 * smoothstep(0.1, 1.0, tr.y)) + vec3(0.0035, 0.0045, 0.005) * (0.4 + 0.6 * uStudio);
    }
    #include <opaque_fragment>`);
};
trimMat.customProgramCacheKey = () => "tankTrim";

/** a corner of the trim's cross-section: how far out from the glass, how high, and how round */
type Corner = [out: number, y: number, r: number];
/** the cross-section with its corners rounded: points with the way each faces */
function section(corners: Corner[], steps = 3) {
  const n = corners.length;
  let area = 0;
  for (let i = 0; i < n; i++) area += corners[i][0] * corners[(i + 1) % n][1] - corners[(i + 1) % n][0] * corners[i][1];
  const s = Math.sign(area);
  const facing = (a: Corner, b: Corner): [number, number] => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    return [(s * dy) / l, (-s * dx) / l];
  };
  const out: { o: number; y: number; no: number; ny: number }[] = [];
  for (let i = 0; i < n; i++) {
    const p = corners[i], a = facing(corners[(i + n - 1) % n], p), b = facing(p, corners[(i + 1) % n]);
    const bend = (a[0] * b[1] - a[1] * b[0]) * s > 0 ? 1 : -1; // an outside corner, or an inside one
    const k = (bend * p[2]) / (1 + a[0] * b[0] + a[1] * b[1]), cx = p[0] - (a[0] + b[0]) * k, cy = p[1] - (a[1] + b[1]) * k;
    const a0 = Math.atan2(a[1], a[0]);
    let turn = Math.atan2(b[1], b[0]) - a0;
    turn -= Math.PI * 2 * Math.round(turn / (Math.PI * 2));
    for (let j = 0; j <= steps; j++) {
      const w = a0 + (turn * j) / steps, no = Math.cos(w), ny = Math.sin(w);
      out.push({ o: cx + bend * p[2] * no, y: cy + bend * p[2] * ny, no, ny });
    }
  }
  return { pts: out, flip: s < 0 };
}
/** run a cross-section round the glass (outer half width hw and half depth hd), rounding the four corners */
function sweep(corners: Corner[], hw: number, hd: number, round = 0.05, steps = 4) {
  const { pts, flip } = section(corners);
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], n = pts.length;
  let rings = 0;
  for (let c = 0; c < 4; c++)
    for (let i = 0; i <= steps; i++) {
      const a = ((c + i / steps) * Math.PI) / 2, x = Math.cos(a), z = Math.sin(a), m = c * (Math.PI / 2) + Math.PI / 4, sx = Math.sign(Math.cos(m)), sz = Math.sign(Math.sin(m));
      for (const p of pts) {
        // (further in than the corner's own center, the corner is square)
        const r = round + p.o, px = r > 0 ? x * r : sx * r, pz = r > 0 ? z * r : sz * r;
        pos.push(sx * (hw - round) + px, p.y, sz * (hd - round) + pz);
        nor.push(x * p.no, p.ny, z * p.no);
      }
      rings++;
    }
  for (let k = 0; k < rings; k++)
    for (let i = 0; i < n; i++) {
      const a = k * n + i, b = k * n + ((i + 1) % n), c = ((k + 1) % rings) * n + i, d = ((k + 1) % rings) * n + ((i + 1) % n);
      if (flip) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
/** color a geometry that has its own normals, and keep them */
export function tinted(g: BufferGeometry, hex: number) {
  const nor = g.toNonIndexed().getAttribute("normal"), out = paint(g, (_x, _y, _z, o) => o.setHex(hex));
  out.setAttribute("normal", nor);
  return out;
}

/** the two molded bands of a framed tank for a glass box (outer half sizes), its floor at `base` and its rim at `rim`:
 *  each has a lip where it meets the glass; the top one an inner ledge that a lid rests on, and bars across a long tank */
export function trim(hw: number, hd: number, t: number, base: number, rim: number, bars: number, deep = 0.37) {
  const w = 0.045 + t * 0.2, tall = 0.2 + t * 0.6, flare = 0.016, low = rim - tall, ink = 0x2a3135;
  const parts = [
    sweep([[w + flare, low, 0.008], [w + flare, low + 0.03, 0.008], [w, low + 0.045, 0.006], [w, rim, 0.026], [-t - 0.04, rim, 0.012], [-t - 0.04, rim - 0.06, 0.006], [-t - 0.15, rim - 0.06, 0.01], [-t - 0.15, rim - 0.095, 0.01], [-t - 0.008, rim - 0.095, 0.006], [-t - 0.008, low, 0.006]], hw, hd),
    sweep([[w + flare, base, 0.02], [w + flare, base + deep * 0.62, 0.008], [w, base + deep * 0.66, 0.006], [w, base + deep, 0.022], [0.001, base + deep, 0.004], [0.001, base + 0.03, 0.004], [-t - 0.12, base + 0.03, 0.006], [-t - 0.12, base, 0.006]], hw, hd),
  ];
  for (let i = 0; i < bars; i++) parts.push(roundBar((hd - t) * 2 - 0.1, 0.05, 0.3, 0.016, 99, 3).rotateY(Math.PI / 2).translate((-1 + (2 * (i + 1)) / (bars + 1)) * hw, rim - 0.088, 0));
  return merge(parts.map((g) => tinted(g, ink)));
}
/** where the frame's bars cross the open top of a long tank: their middles, left to right */
export function crossbars(): number[] {
  const n = TANK.round ? 0 : TANK.w > 12 ? 2 : TANK.w > 8 ? 1 : 0, hw = TANK.w / 2 + GLASS_GAP + paneThickness();
  return Array.from({ length: n }, (_, i) => (-1 + (2 * (i + 1)) / (n + 1)) * hw);
}
export function createTrim() {
  const t = paneThickness(), T = TANK.h + TANK.head;
  return new Mesh(trim(TANK.w / 2 + GLASS_GAP + t, TANK.d / 2 + GLASS_GAP + t, t, -0.405, T + 0.348, crossbars().length), trimMat);
}

// ------------------------------------------------------------------ the bowl
/** the wall's thickness, and the lip round the opening */
const WALL = 0.055, LIP = 0.05;
const BALL = 0, LIP_PART = 1, FOOT_PART = 2;
export const bowlMat = new ShaderMaterial({
  uniforms: { uBase: { value: 0.06 }, uStudio: studioLight, uBall: { value: new Vector3() }, uBed: surfaceLook.bed, uLaid: { value: 1 }, uWater: surfaceLook.water, uFootY: { value: new Vector3() } },
  vertexShader: /* glsl */ `
attribute float aPart;
varying vec3 vN; varying vec3 vW; varying float vPart;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vPart = aPart;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
  fragmentShader: /* glsl */ `
uniform float uBase, uStudio, uLaid; // uLaid: how much of the foot has a bed on it
uniform vec3 uBall, uFootY, uBed, uWater; // uBall: the ball's middle height, and its inner and outer radius; uFootY: the foot's underside and top
varying vec3 vN; varying vec3 vW; varying float vPart;
${STUDIO}
void main() {
  vec3 v = normalize(cameraPosition - vW), n = normalize(vN);
  bool near = dot(n, v) > 0.0;
  float c = abs(dot(n, v)), f = 0.04 + 0.96 * pow(1.0 - c, 5.0), light = 0.6 + 0.4 * uStudio;
  float s = near ? studio(vW, reflect(-v, n)) : 0.0;
  vec3 col; float a;
  if (vPart < 0.5) {
    // how much glass the view runs through: a little face-on, a lot toward the outline, most along the inner wall's edge
    float b = length(cross(vec3(0.0, uBall.x, 0.0) - cameraPosition, v));
    float thick = sqrt(max(uBall.z * uBall.z - b * b, 0.0)) - sqrt(max(uBall.y * uBall.y - b * b, 0.0));
    float k = clamp(thick / sqrt(uBall.z * uBall.z - uBall.y * uBall.y), 0.0, 1.0);
    a = uBase * 0.5 + 0.5 * k * k * (near ? 1.0 : 0.5);
    col = mix(vec3(0.72, 0.92, 0.95), vec3(0.5, 0.8, 0.74), k) * light * a;
    col += vec3(0.88, 0.97, 1.0) * (near ? min(f, 0.6) : 0.0) * (s * 2.2 * uStudio + 0.16 * light);
  } else if (vPart < 1.5) {
    // the fire-polished lip: a solid round of glass, dark and bright lines running along it
    float line = pow(0.5 + 0.5 * sin(n.y * 5.5 + c * 4.0), 3.0);
    a = 0.3 + 0.4 * (1.0 - c) * (1.0 - c) + 0.2 * line;
    col = mix(vec3(0.14, 0.27, 0.25), vec3(0.68, 0.88, 0.84), line) * light * a + vec3(0.9, 0.98, 1.0) * (f + 0.06) * (s * 1.6 * uStudio + 0.25 * smoothstep(0.4, 1.0, n.y));
  } else {
    // the solid foot: a lens. It shows the gravel above it squeezed into its middle, and the dark round about toward
    // its edges, with bright curved lines where the light collects
    vec3 r = refract(-v, n, 0.66);
    float h = clamp((vW.y - uFootY.x) / (uFootY.y - uFootY.x), 0.0, 1.0);
    float bend = r.y * 1.6 + h * 1.15 - 0.3 + 0.12 * c;
    float bed = smoothstep(0.1, 0.75, bend) * uLaid;
    vec3 inside = mix(vec3(0.05, 0.13, 0.12), uBed * vec3(0.37, 0.36, 0.31), bed);
    float ring = exp(-pow((h - 0.3 - 0.16 * c) / 0.055, 2.0)) * 0.6 + exp(-pow((h - 0.93) / 0.05, 2.0)) * 0.5 + exp(-pow((h - 0.08) / 0.05, 2.0)) * 0.45;
    inside += vec3(0.42, 0.64, 0.6) * ring * (0.35 + 0.65 * c);
    inside = mix(inside, vec3(0.42, 0.7, 0.64), 0.55 * pow(1.0 - c, 2.0));
    a = near ? 0.84 : 0.3;
    col = inside * light * a + vec3(0.9, 0.98, 1.0) * f * s * 1.8 * uStudio;
  }
  gl_FragColor = vec4(col, a);
}`,
  side: DoubleSide,
  ...glassy,
});

function turned(profile: [number, number][], part: number, segs = 80) {
  const pos: number[] = [], nor: number[] = [], kind: number[] = [], idx: number[] = [], n = profile.length;
  for (let s = 0; s <= segs; s++) {
    const a = (s / segs) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    for (let i = 0; i < n; i++) {
      const p = profile[i], p0 = profile[Math.max(0, i - 1)], p1 = profile[Math.min(n - 1, i + 1)];
      const dr = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dr, dy) || 1; // the way round: up the outside
      pos.push(x * p[0], p[1], z * p[0]);
      nor.push((x * dy) / l, -dr / l, (z * dy) / l);
      kind.push(part);
      if (s < segs && i + 1 < n) {
        const k = s * n + i;
        idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setAttribute("aPart", new Float32BufferAttribute(kind, 1));
  g.setIndex(idx);
  return g;
}
/** The bowl's glass: `ball` (the wall) and `solid` (the rolled lip and the heavy foot, which stay in view from inside) */
export function createBowlGlass() {
  const T = TANK.h + TANK.head, R = TANK.R, Ro = R + WALL, cy = TANK.cy;
  const outer = (y: number) => Math.sqrt(Math.max(0, Ro * Ro - (y - cy) ** 2));
  bowlMat.uniforms.uBall.value.set(cy, R, Ro);
  bowlMat.uniforms.uFootY.value.set(CASE_BASE, BOWL_FOOT, 0);
  const wall: [number, number][] = [];
  for (let i = 0; i <= 44; i++) {
    // rows closer together where the wall curves in, at the foot and the lip
    const y = BOWL_FOOT + ((T - BOWL_FOOT) * (1 - Math.cos((i / 44) * Math.PI))) / 2;
    wall.push([outer(y), y]);
  }
  const ball = new Mesh(turned(wall, BALL), bowlMat);
  ball.renderOrder = 5;
  // the lip: the wall flares into a round bead
  const lip: [number, number][] = [], lr = (bowlRadius(T) + outer(T)) / 2 + 0.012;
  for (let i = 0; i <= 14; i++) {
    const a = -Math.PI * 0.62 + (i / 14) * Math.PI * 1.9;
    lip.push([lr + Math.cos(a) * LIP * 1.05, T + Math.sin(a) * LIP]);
  }
  // the foot: the ball runs on down, turns over a rounded heel and comes in to a shallow hollow underneath
  const heel = 0.07, foot: [number, number][] = [], rh = outer(CASE_BASE + heel) - heel * 0.35;
  foot.push([0, CASE_BASE + 0.05], [rh * 0.55, CASE_BASE + 0.042], [rh * 0.78, CASE_BASE + 0.012], [rh - heel * 0.6, CASE_BASE]);
  for (let i = 1; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * Math.PI * 0.42;
    foot.push([rh - heel * 0.6 + Math.cos(a) * heel * 0.95, CASE_BASE + heel + Math.sin(a) * heel]);
  }
  for (let i = 1; i <= 5; i++) {
    const y0 = CASE_BASE + heel * 1.35, y = y0 + ((BOWL_FOOT - y0) * i) / 5;
    foot.push([outer(y), y]);
  }
  const parts = [turned(lip, LIP_PART), turned(foot, FOOT_PART)];
  const solid = new Mesh(joined(parts), solidMat), depth = new Mesh(solid.geometry, depthMat);
  solid.renderOrder = 4;
  depth.renderOrder = 3.5;
  solid.add(depth);
  return { ball, solid };
}
/** put geometries with the same attributes into one */
function joined(list: BufferGeometry[]) {
  const out = new BufferGeometry(), idx: number[] = [];
  let at = 0;
  for (const g of list) {
    for (const i of g.index!.array) idx.push(i + at);
    at += g.getAttribute("position").count;
  }
  for (const [k, size] of [["position", 3], ["normal", 3], ["aPart", 1]] as const) {
    const all: number[] = [];
    for (const g of list) for (const v of g.getAttribute(k).array) all.push(v);
    out.setAttribute(k, new Float32BufferAttribute(all, size));
  }
  out.setIndex(idx);
  for (const g of list) g.dispose();
  return out;
}

/** the lip and the foot are solid glass: only their nearest face is drawn, so their depth goes down first */
const solidMat = bowlMat.clone();
solidMat.uniforms = bowlMat.uniforms;
solidMat.side = FrontSide;
const depthMat = solidMat.clone();
depthMat.colorWrite = false;
depthMat.depthWrite = true;

/** shared by every build: kept when the tank is rebuilt */
export const CASE_MATERIALS = [paneMat, edgeMat, trimMat, bowlMat, solidMat, depthMat];
const _dim = new Color();
/** how light it is round the tank, and how clouded its glass */
export function setCase(night: number, cloud: number) {
  studioLight.value = 1 - 0.6 * night;
  paneMat.uniforms.uBase.value = bowlMat.uniforms.uBase.value = cloud;
}
/** the color of the bed, as glass and water mirror it */
export function setBed(c: Color) {
  surfaceLook.bed.value.copy(_dim.copy(c).convertLinearToSRGB());
}
