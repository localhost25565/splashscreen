// The top of the water: a gently rolling sheet that curves up where it meets the glass (its meniscus), seen from above,
// from below and edge-on, and the line it draws on the glass, with the faint mineral marks dried on just above it.
// The waves are worked out in the shaders, so nothing is moved on the CPU.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Vector2, Vector3, type Texture } from "three";
import { TANK, bowlRadius } from "#config";
import { floorHeight } from "./ground";
import { STUDIO, studioLight } from "./studio";
import { mirrorUniforms, TANK_MIRROR } from "./tankMirror";

/** the waves: [height, turns per unit along x, along z, speed]. Still water in a filtered tank rolls by a millimeter or two */
const WAVES = [[0.012, 1.6, 0, 1.4], [0.01, 0, 2.1, 1.1], [0.005, 3.7, -3.1, 2.1]] as const;

/** Height of the rolling water surface at (x, z) and the slope of its wave (floating plants ride on this). */
export function surfaceWave(x: number, z: number, t: number): { h: number; dx: number; dz: number } {
  const o = { h: 0, dx: 0, dz: 0 };
  for (const [a, kx, kz, w] of WAVES) {
    const p = x * kx + z * kz + t * w, c = Math.cos(p) * a;
    o.h += Math.sin(p) * a;
    o.dx += c * kx;
    o.dz += c * kz;
  }
  return o;
}
/** the same waves for shaders: vec3(height, slope along x, slope along z) */
export const SURFACE_WAVE = /* glsl */ `
vec3 surfaceWave(vec2 p, float t) {
  vec3 o = vec3(0.0);
  float q;
${WAVES.map(([a, kx, kz, w]) => `  q = dot(p, vec2(${kx.toFixed(3)}, ${kz.toFixed(3)})) + t * ${w.toFixed(3)};
  o += ${a.toFixed(4)} * vec3(sin(q), cos(q) * vec2(${kx.toFixed(3)}, ${kz.toFixed(3)}));`).join("\n")}
  return o;
}`;

/** how far up the glass the water climbs, and how quickly that dies away from it (3 mm and 3 mm, as in life) */
const CLIMB = 0.03, REACH = 0.032;
/** how far in from the glass the sheet's outer rows of points lie, so the curve up is smooth */
const ROWS = [0, 0.008, 0.02, 0.04, 0.075, 0.13];
/** the water runs this far past the tank's inner size: up to the glass (scene/tankCase.ts) */
export const GLASS_GAP = 0.014;

/** what the surface is lit and tinted by, shared by its materials */
export const surfaceLook = {
  time: { value: 0 },
  /** the water's color (the fog's) */
  water: { value: new Color(0x9fd8e8) },
  /** the gravel's color, mirrored in the underside */
  bed: { value: new Color(0xd8bc82) },
  sunDir: { value: new Vector3(0, -1, 0) },
  /** 1 when the camera is in the water (Play mode) */
  inside: { value: 0 },
};

/** the small waves worked out by systems/waveField.ts: their heights and slopes over the whole surface (`on` 0: none now) */
export const rippleLook = { map: { value: null as Texture | null }, size: { value: new Vector2(1, 1) }, on: { value: 0 } };
const RIPPLES = /* glsl */ `
uniform sampler2D uRipMap; uniform vec2 uRipSize; uniform float uRipOn;
vec3 rippleAt(vec2 p) { return uRipOn > 0.5 ? texture2D(uRipMap, p / uRipSize + 0.5).xyz : vec3(0.0); }`;
const rippleUniforms = { uRipMap: rippleLook.map, uRipSize: rippleLook.size, uRipOn: rippleLook.on };

const sheetMat = () => new ShaderMaterial({
  uniforms: { uTime: surfaceLook.time, uWater: surfaceLook.water, uBed: surfaceLook.bed, uSun: surfaceLook.sunDir, uInside: surfaceLook.inside, uStudio: studioLight, uOpacity: { value: 0.45 }, uSand: { value: 0.35 }, ...mirrorUniforms, ...rippleUniforms },
  vertexShader: /* glsl */ `
attribute vec3 aRise; // how far the point climbs the glass, and the slope of that climb
attribute float aGround; // how high the ground is under it
varying float vDeep;
uniform float uTime;
varying vec3 vW; varying vec3 vSlope;
${SURFACE_WAVE}
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 wave = surfaceWave(w.xz, uTime);
  vDeep = position.y + modelMatrix[3].y - aGround;
  w.y += wave.x + aRise.x;
  vW = w.xyz;
  vSlope = vec3(wave.yz + aRise.yz, aRise.x);
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
  fragmentShader: /* glsl */ `
uniform float uTime, uInside, uStudio, uOpacity, uSand;
uniform vec3 uWater, uBed, uSun;
varying vec3 vW; varying vec3 vSlope; varying float vDeep;
${STUDIO}
${TANK_MIRROR}
${RIPPLES}
void main() {
  if (vDeep < 0.0) discard;
  vec3 rip = rippleAt(vW.xz);
  vec2 slope = vSlope.xy + rip.yz;
  vec3 v = normalize(cameraPosition - vW);
  // small ripples too fine for the sheet itself, fading out where they would shimmer
  vec2 p = vW.xz;
  float fine = 0.05 * smoothstep(0.0, 0.02, 0.02 - vSlope.z * 0.6) / (1.0 + 0.05 * distance(cameraPosition, vW));
  vec2 chop = vec2(sin(p.x * 9.0 + p.y * 4.0 + uTime * 2.6) + 0.6 * sin(p.x * 17.0 - p.y * 11.0 - uTime * 3.7), cos(p.y * 8.0 - p.x * 3.0 + uTime * 2.2) + 0.6 * sin(p.y * 19.0 + p.x * 8.0 + uTime * 3.1)) * fine;
  vec3 n = normalize(vec3(-slope.x - chop.x, 1.0, -slope.y - chop.y));
  vec3 col; float a;
  if (v.y > 0.0) {
    // from above: clear looking straight down, more and more of a mirror toward the far side
    float c = max(dot(n, v), 0.0), f = 0.02 + 0.98 * pow(1.0 - c, 5.0);
    vec3 r = reflect(-v, n);
    float shine = studio(vW, r) + 0.55 * smoothstep(0.55, 1.0, r.y);
    float glint = pow(max(dot(r, -uSun), 0.0), 500.0);
    a = clamp(uOpacity * 0.62 + f * 0.4, 0.0, 0.8);
    col = mix(uWater, vec3(0.9, 0.97, 1.0), 0.35) * (0.72 + 0.28 * n.y + 1.5 * (slope.x * 0.6 - slope.y));
    col += vec3(0.95, 0.99, 1.0) * uStudio * (shine * f * 3.0 + glint * 0.8);
    if (uRipOn > 0.5) {
      // a small wave shows by the light it catches: bright on the side toward the lamp and along its crest, dark on the other
      float lit = 9.0 * (rip.y * 0.45 - rip.z * 0.8) + 45.0 * rip.x;
      lit /= 1.0 + 0.9 * abs(lit);
      col = mix(col, lit > 0.0 ? vec3(0.9, 0.98, 1.0) * (0.55 + 0.45 * uStudio) : uWater * vec3(0.12, 0.27, 0.32), min(1.0, abs(lit) * 1.5));
      a = max(a, min(0.8, abs(lit) * (lit > 0.0 ? 1.3 : 0.7)));
    }
  } else {
    // from below: through the side glass the surface is always past the angle where it lets light out, so it is a
    // silvery mirror of the water and the bed. Only from in the water is there a round window of light overhead.
    float c = abs(dot(n, v));
    float mirror = uInside > 0.5 ? smoothstep(0.7, 0.62, c) : 1.0;
    vec3 r = reflect(-v, -n); // into the tank
    float drop = clamp((vW.y - uSand) / max(0.02, -r.y) * 0.09, 0.0, 1.0);
    vec3 deep = uWater * vec3(0.44, 0.56, 0.6);
    vec3 seen = mix(mix(uBed * 0.85, uWater, 0.35), deep, smoothstep(0.05, 0.9, drop));
    // the ripples break the mirror into long bright and dark flakes
    vec2 q = p + 0.35 * vec2(sin(p.y * 2.3 + uTime * 0.5), sin(p.x * 1.9 - uTime * 0.4));
    float flake = 0.45 * sin(q.y * 7.0 + 1.6 * sin(q.x * 1.7 + uTime * 0.7) + uTime * 1.1) + 0.3 * sin(q.y * 15.0 - q.x * 3.0 + 2.0 * sin(q.x * 2.9 - uTime * 0.9)) + 3.0 * (n.x + n.z) - 7.0 * (rip.y * 0.5 + rip.z);
    if (uMirror > 0.01 && mirror > 0.05) {
      // (the plants and pets under it, broken up by the ripples)
      vec4 s = tankSeen(vW - vec3(0.0, 0.01, 0.0), normalize(vec3(r.x, min(r.y, -0.01), r.z)), 0.0);
      seen = mix(seen, s.rgb * 1.08, s.a * uMirror * 0.8);
      flake *= 1.0 - 0.45 * s.a * uMirror;
    }
    seen = seen * (1.0 + 0.3 * flake) + vec3(0.75, 0.93, 0.96) * smoothstep(0.35, 1.0, flake) * 0.4;
    col = mix(vec3(0.86, 0.97, 1.0), seen, mirror);
    a = mix(0.18, 0.72, mirror);
  }
  gl_FragColor = vec4(col, a);
}`,
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  fog: false,
});

/** the sheet of water at the water line, its edge climbing the glass a little */
export function createSurface(): Mesh<BufferGeometry, ShaderMaterial> {
  const pos: number[] = [], rise: number[] = [], idx: number[] = [];
  const climb = (d: number) => CLIMB * Math.exp(-d / REACH);
  if (TANK.round) {
    const R = bowlRadius(TANK.level) + 0.004, SEG = 72;
    const rings = [...ROWS.map((d) => R - d), R * 0.85, R * 0.65, R * 0.45, R * 0.22, 0];
    for (const r of rings)
      for (let s = 0; s <= SEG; s++) {
        const a = (s / SEG) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), l = climb(R - r);
        pos.push(x * r, 0, z * r);
        rise.push(l, (x * l) / REACH, (z * l) / REACH);
      }
    for (let k = 0; k + 1 < rings.length; k++)
      for (let s = 0; s < SEG; s++) {
        const a = k * (SEG + 1) + s, b = a + SEG + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
  } else {
    const line = (half: number) => {
      const edge = half - ROWS[ROWS.length - 1], n = Math.max(4, Math.round(edge * 2.4)), out = ROWS.map((d) => d - half);
      for (let i = 1; i < n; i++) out.push(-edge + (2 * edge * i) / n);
      for (let i = ROWS.length - 1; i >= 0; i--) out.push(half - ROWS[i]);
      return out;
    };
    const hw = TANK.w / 2 + GLASS_GAP, hd = TANK.d / 2 + GLASS_GAP, xs = line(hw), zs = line(hd);
    for (const z of zs)
      for (const x of xs) {
        const lx = climb(hw - Math.abs(x)), lz = climb(hd - Math.abs(z));
        pos.push(x, 0, z);
        rise.push(Math.max(lx, lz), (Math.sign(x) * lx) / REACH, (Math.sign(z) * lz) / REACH);
      }
    const n = xs.length;
    for (let j = 0; j + 1 < zs.length; j++)
      for (let i = 0; i + 1 < n; i++) {
        const a = j * n + i, b = a + n;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("aRise", new Float32BufferAttribute(rise, 3));
  g.setAttribute("aGround", new Float32BufferAttribute(pos.flatMap((_, i) => (i % 3 ? [] : [floorHeight(pos[i], pos[i + 2])])), 1));
  g.setIndex(idx);
  const mat = sheetMat();
  mat.uniforms.uSand.value = TANK.sand;
  // (its strength is set as the material's opacity: scene/waterLook.ts)
  mat.onBeforeRender = () => (mat.uniforms.uOpacity.value = mat.opacity);
  mat.opacity = 0.45;
  const m = new Mesh(g, mat);
  m.position.y = TANK.level;
  m.renderOrder = 2;
  return m;
}

/** the water's edge on the inside of the glass all the way round, and the marks dried on above it */
export function createWaterline(): Mesh {
  const LOW = -0.075, HIGH = 0.19, pos: number[] = [], along: number[] = [], idx: number[] = [];
  const column = (x: number, z: number, s: number, y: number) => {
    pos.push(x, TANK.level + y, z);
    along.push(s);
  };
  if (TANK.round) {
    const SEG = 72, UP = 4;
    for (let s = 0; s <= SEG; s++)
      for (let k = 0; k <= UP; k++) {
        const a = (s / SEG) * Math.PI * 2, y = LOW + ((HIGH - LOW) * k) / UP, r = bowlRadius(TANK.level + y) + 0.004;
        column(Math.sin(a) * r, Math.cos(a) * r, a * bowlRadius(TANK.level), y);
        if (s < SEG && k < UP) {
          const i = s * (UP + 1) + k;
          idx.push(i, i + UP + 1, i + 1, i + 1, i + UP + 1, i + UP + 2);
        }
      }
  } else {
    const hw = TANK.w / 2 + GLASS_GAP - 0.004, hd = TANK.d / 2 + GLASS_GAP - 0.004;
    const corners = [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd], [-hw, hd]];
    let s = 0;
    for (let c = 0; c < 4; c++) {
      const [x0, z0] = corners[c], [x1, z1] = corners[c + 1], len = Math.hypot(x1 - x0, z1 - z0), N = 48;
      for (let k = 0; k <= N; k++) {
        const i = pos.length / 3, x = x0 + ((x1 - x0) * k) / N, z = z0 + ((z1 - z0) * k) / N;
        column(x, z, s + (len * k) / N, LOW);
        column(x, z, s + (len * k) / N, HIGH);
        if (k < N) idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
      }
      s += len;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("aAlong", new Float32BufferAttribute(along, 1));
  g.setAttribute("aGround", new Float32BufferAttribute(along.map((_, i) => floorHeight(pos[i * 3], pos[i * 3 + 2])), 1));
  g.setIndex(idx);
  const m = new Mesh(g, new ShaderMaterial({
    uniforms: { uTime: surfaceLook.time, uWater: surfaceLook.water, uStudio: studioLight, uLine: { value: TANK.level }, ...rippleUniforms },
    vertexShader: /* glsl */ `
attribute float aAlong, aGround;
uniform float uLine;
varying vec3 vW; varying float vS; varying float vDeep;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vS = aAlong; vDeep = uLine - aGround; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
uniform float uTime, uLine, uStudio;
uniform vec3 uWater;
varying vec3 vW; varying float vS; varying float vDeep;
${SURFACE_WAVE}
${RIPPLES}
float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 9187.31); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  if (vDeep < 0.0) discard;
  float y = vW.y - uLine, up = y - surfaceWave(vW.xz, uTime).x - rippleAt(vW.xz).x; // above the water where it is level
  float soft = fwidth(up) * 0.8 + 0.0015, top = ${CLIMB.toFixed(3)};
  // the curl of water against the glass: a bright lip, a clear body and the dark line under it where it bends the view
  float curl = smoothstep(-soft, soft, up) * (1.0 - smoothstep(top - soft, top + soft, up));
  float lip = exp(-pow((up - top + 0.004) / (0.004 + soft), 2.0)), under = exp(-pow((up + 0.008) / (0.009 + soft), 2.0));
  vec3 col = mix(uWater, vec3(1.0), 0.45);
  float a = curl * 0.3;
  col = mix(col, uWater * vec3(0.16, 0.3, 0.34), under);
  a = max(a, under * 0.42);
  col = mix(col, vec3(0.84, 0.95, 0.97) * (0.55 + 0.45 * uStudio), lip);
  a = max(a, lip * (0.36 + 0.24 * noise(vec2(vS * 2.0, uTime * 0.3))));
  // the marks: fine tide lines where the water stood before it was topped up, broken and uneven, and dried spots
  float n = noise(vec2(vS * 1.7, 3.0)), m = noise(vec2(vS * 11.0 + y * 31.0, y * 17.0 - vS * 3.0)), wob = 0.012 * (noise(vec2(vS * 0.8, 9.0)) - 0.5);
  float tide = exp(-pow((y - 0.066 - wob) / (0.005 + soft), 2.0)) * (0.35 + 0.65 * n) + 0.6 * exp(-pow((y - 0.102 + wob) / (0.004 + soft), 2.0)) * smoothstep(0.35, 0.8, n);
  vec2 q = vec2(vS * 23.0 + y * 37.0, y * 51.0 - vS * 14.0);
  float dust = smoothstep(0.5, 1.0, 0.6 * noise(q) + 0.4 * noise(q * 2.3 + 5.0)) * (1.0 - smoothstep(0.04, 0.16, y));
  float mark = (tide * (0.45 + 0.55 * m) * 0.18 + dust * 0.12 + 0.03 * (1.0 - smoothstep(0.03, 0.13, y))) * smoothstep(top, top + 0.012, up);
  if (mark > a) { col = vec3(0.86, 0.91, 0.9); a = mark; }
  if (a < 0.004) discard;
  gl_FragColor = vec4(col, a);
}`,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    fog: false,
  }));
  m.renderOrder = 3;
  return m;
}
