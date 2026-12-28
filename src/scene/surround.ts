// What is round the tank: nothing but the dark. The tank floats over a faint pool of light, with only its own soft shadow
// under it, and a soft smoky darkness fills the rest of the view (drawn in a shader, no textures).
// The pool of light is where a snail that climbed out crawls.
import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";
import { TANK } from "#config";

/** the ground: just under the tank's glass foot or frame (and the bowl's lamp board) */
export const GROUND_Y = -0.41;

const noise = /* glsl */ `
float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float smoke(vec3 p) { return vnoise(p) * 0.55 + vnoise(p * 2.1 + 7.0) * 0.3 + vnoise(p * 4.3 + 3.0) * 0.15; }
// a grain finer than one step of color, so the dark fades without bands
float grain() { return (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }`;

/** the colors the dark can take (Watch mode's View page), all from nature and all deep enough for the tank to stand out and
 *  the words over it to be read: its edges, and the glow behind the tank and under it. Night is the look's own dark
 *  (scene/waterLook.ts) */
export const BACKDROPS = [
  { id: "night", name: "Night", deep: 0x0c1212, glow: 0x2a3835 },
  { id: "forest", name: "Forest", deep: 0x0d1510, glow: 0x34483a },
  { id: "lagoon", name: "Lagoon", deep: 0x0a1619, glow: 0x25495a },
  { id: "twilight", name: "Twilight", deep: 0x12111a, glow: 0x3f3a56 },
  { id: "autumn", name: "Autumn", deep: 0x16110d, glow: 0x573f2f },
  { id: "mist", name: "Mist", deep: 0x1a1f20, glow: 0x57625f },
] as const;

/** the dark's own color and the faint glow in the middle of the view: set each frame by scene/waterLook.ts */
export const darkness = { deep: { value: new Color(0x050808) }, glow: { value: new Color(0x151d1c) } };

/** the darkness all round, behind everything: a sheet over the whole view, its smoke fixed in the world */
export function createDarkness(): Mesh {
  const m = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { uDeep: darkness.deep, uGlow: darkness.glow },
    vertexShader: `varying vec2 vP; varying vec3 vDir;
void main() {
  vP = position.xy;
  vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = inverse(mat3(viewMatrix)) * (v.xyz / v.w);
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`,
    fragmentShader: `varying vec2 vP; varying vec3 vDir;
uniform vec3 uDeep, uGlow;
${noise}
void main() {
  float glow = exp(-dot(vP * vec2(0.8, 0.95), vP * vec2(0.8, 0.95)) * 1.3);
  float s = smoke(normalize(vDir) * 7.0);
  gl_FragColor = vec4(mix(uDeep, uGlow, clamp(glow * (0.45 + 0.9 * s), 0.0, 1.0)), 1.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb += grain();
}`,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  }));
  m.frustumCulled = false;
  m.renderOrder = -100;
  return m;
}

/** the pool of light under the tank and the tank's shadow in it, for the tank's size. It has no edge and no horizon from
 *  any side: it is a light in the dark, not a table */
export function createGround(): Mesh {
  // (the bowl touches down on a small round foot, the box tanks on their whole base)
  const hw = TANK.round ? 0.7 : TANK.w / 2 - 0.1, hd = TANK.round ? 0.7 : TANK.d / 2 - 0.1;
  const reach = 7;
  const ground = new Mesh(new PlaneGeometry((hw + reach) * 2, (hd + reach) * 2).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: { uGlow: darkness.glow, uHalf: { value: new Vector2(hw, hd) } },
    vertexShader: `varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW;
uniform vec3 uGlow; uniform vec2 uHalf;
${noise}
void main() {
  float d = length(max(abs(vW.xz) - uHalf, 0.0)); // how far out from the tank's foot
  float shade = mix(0.1, 1.0, smoothstep(0.0, 1.8, d)); // its soft shadow close by
  float a = 1.0 - smoothstep(0.0, ${reach.toFixed(1)}, d);
  // seen along the ground all of that fade would be squeezed into a line, like the edge of a table: the flatter the view,
  // the less of it there is, so it always melts into the dark
  float up = normalize(cameraPosition - vW).y;
  a *= a * smoothstep(0.03, 0.6, up);
  gl_FragColor = vec4(uGlow * shade * (1.1 + 1.1 * smoke(vW * 1.4)), a);
  #include <colorspace_fragment>
  gl_FragColor.rgb += grain();
}`,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  }));
  ground.position.y = GROUND_Y;
  ground.renderOrder = -50;
  return ground;
}
