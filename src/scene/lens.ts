// The showcase look's camera lens: a shallow depth of field in close-ups (what is in focus is sharp, what is nearer or
// farther melts into soft discs), a dark vignette and a light film grade. The sun's shafts through the water are added
// here too: with the scene's depth at hand they pass in front of what stands behind them and stop at what they hit.
//
// The scene is drawn into a buffer that keeps its depth, then a full-screen triangle draws it back through the lens.
// Some of the game's own shaders (glass sheen, particles, water rings) write display colors directly, so the buffer has
// to hold display colors as well, not linear ones: it is marked the way three.js marks a headset's own buffers, which
// makes every material write exactly what it would write to the screen. Colors come out identical.
import {
  BufferGeometry,
  Color,
  DepthTexture,
  Float32BufferAttribute,
  LinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  NeutralToneMapping,
  OrthographicCamera,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type Fog,
  type PerspectiveCamera,
  type WebGLRenderer,
} from "three";
import { TANK } from "#config";
import { LENS, type LensWork } from "#config/lens";
import { SURROUND } from "./surround";
import { SoftShade } from "./softShade";

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const fragmentShader = /* glsl */ `
#include <packing>
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform vec2 uPixel;     // one pixel, in uv
uniform float uNear, uFar;
uniform float uBack;     // how far the dark behind everything counts as being: just behind the tank, so the glass in front of it stays crisp
uniform float uFocus;    // distance in sharp focus (world units)
uniform float uRange;    // how far to either side of it stays sharp, so a big pet is in focus from nose to tail
uniform float uBlur;     // blur size: pixels at twice the focus distance
uniform float uMax;      // the widest a blur disc may get (pixels)
uniform float uTaps;
uniform float uReach;    // the farthest anything in the picture can be smeared from (pixels): no use looking beyond
uniform float uEdges;    // 1 = smooth the edges here, as the scene was drawn without
uniform float uVignette, uGrade, uAspect, uGrain, uTime;
uniform vec3 uAround;    // the color round the tank, which the grade and the vignette leave alone
uniform float uHold;     // how far they do: 1 outside the tank, 0 in the water
uniform mat4 uUnproject;  // from screen to world
uniform vec3 uCam, uAhead, uSun, uShaftColor, uBoxMin, uBoxMax, uBall; // uBall: 1 in the bowl, its middle's height, its radius
uniform float uShafts, uSteps;
varying vec2 vUv;

float distAt(vec2 uv) {
  float z = textureLod(tDepth, uv, 0.0).x;
  return z >= 0.999999 ? uBack : -perspectiveDepthToViewZ(z, uNear, uFar);
}
// how wide a point at distance d is smeared, in pixels: nothing at the focus, growing to either side as in a real lens
float discAt(float d) {
  float soft = max(0.0, abs(d - uFocus) - uRange) / d * 2.0 * uBlur;
  return clamp(soft - 0.6, 0.0, uMax);
}
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

vec3 at(vec2 uv) { return textureLod(tScene, uv, 0.0).rgb; }
float lumAt(vec2 uv) { return dot(at(uv), vec3(0.299, 0.587, 0.114)); }

// The steps along an edge, smoothed in the finished picture (after FXAA 3.11): find the edge this pixel lies on, follow it both ways
// to where its step ends, and lean over it by how near that end is. Flat spots, most of a picture, leave at once.
vec3 smoothed(vec2 uv) {
  vec3 c = at(uv);
  vec2 px = uPixel;
  float m = dot(c, vec3(0.299, 0.587, 0.114));
  float n = lumAt(uv + vec2(0.0, px.y)), s = lumAt(uv - vec2(0.0, px.y)), e = lumAt(uv + vec2(px.x, 0.0)), w = lumAt(uv - vec2(px.x, 0.0));
  float hi = max(m, max(max(n, s), max(e, w))), lo = min(m, min(min(n, s), min(e, w))), range = hi - lo;
  if (range < max(0.03, hi * 0.11)) return c;
  float ne = lumAt(uv + px), sw = lumAt(uv - px), nw = lumAt(uv + vec2(-px.x, px.y)), se = lumAt(uv + vec2(px.x, -px.y));
  float flat_ = abs(nw + sw - 2.0 * w) + 2.0 * abs(n + s - 2.0 * m) + abs(ne + se - 2.0 * e);
  float steep = abs(nw + ne - 2.0 * n) + 2.0 * abs(w + e - 2.0 * m) + abs(sw + se - 2.0 * s);
  bool across = flat_ >= steep; // the edge runs from side to side
  float a = across ? s : w, b = across ? n : e, da = abs(a - m), db = abs(b - m);
  vec2 over = across ? vec2(0.0, px.y) : vec2(px.x, 0.0), along = across ? vec2(px.x, 0.0) : vec2(0.0, px.y);
  if (da >= db) over = -over;
  float mid = 0.5 * (m + (da >= db ? a : b)), slope = 0.25 * max(da, db);
  vec2 edge = uv + over * 0.5, p = edge, q = edge;
  float dp = 0.0, dq = 0.0, lp = 0.0, lq = 0.0, go = 1.0;
  bool endP = false, endQ = false;
  for (int i = 0; i < 7; i++) {
    if (!endP) { dp += go; p = edge + along * dp; lp = lumAt(p) - mid; endP = abs(lp) >= slope; }
    if (!endQ) { dq += go; q = edge - along * dq; lq = lumAt(q) - mid; endQ = abs(lq) >= slope; }
    if (endP && endQ) break;
    go = i < 2 ? 1.5 : i < 4 ? 2.0 : 4.0;
  }
  float ended = dp < dq ? lp : lq, lean = (ended < 0.0) != (m - mid < 0.0) ? 0.5 - min(dp, dq) / (dp + dq) : 0.0;
  // thin blades and lone dots: lean toward what is round them
  float round_ = (2.0 * (n + s + e + w) + ne + nw + se + sw) / 12.0, lone = smoothstep(0.0, 1.0, clamp(abs(round_ - m) / range, 0.0, 1.0));
  return at(uv + over * max(lean, lone * lone * 0.75));
}

vec3 lens(vec2 uv) {
  vec3 c = uEdges > 0.5 ? smoothed(uv) : at(uv);
  if (uBlur < 0.05 || uReach <= 0.0) return c;
  float d0 = distAt(uv), size0 = discAt(d0);
  // gather round the pixel in a sunflower spiral; colors are squared so bright points stay bright discs
  vec3 acc = c * c;
  float total = 1.0, turn = hash(gl_FragCoord.xy) * 6.2832;
  for (int i = 1; i < 64; i++) {
    if (float(i) >= uTaps) break;
    float r = sqrt(float(i) / uTaps) * uMax;
    if (r >= uReach) break;
    float a = float(i) * 2.39996 + turn;
    vec2 to = uv + vec2(cos(a), sin(a)) * r * uPixel;
    vec3 s = at(to);
    float d = distAt(to), size = discAt(d);
    // something behind this pixel can't smear over it by more than this pixel is itself smeared
    if (d > d0) size = min(size, size0 * 2.0);
    float m = smoothstep(r - uMax * 0.12, r + uMax * 0.12, size);
    acc += mix(acc / total, s * s, m);
    total += 1.0;
  }
  return sqrt(acc / total);
}

// sunlight in the water: march through the tank along the view, adding up the bright gaps of the rippling surface that
// the sun's parallel rays carry down
float shafts() {
  vec4 far = uUnproject * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rd = normalize(far.xyz / far.w - uCam);
  vec3 inv = 1.0 / rd, a = (uBoxMin - uCam) * inv, b = (uBoxMax - uCam) * inv;
  vec3 lo = min(a, b), hi = max(a, b);
  float t0 = max(max(max(lo.x, lo.y), lo.z), 0.0);
  float t1 = min(min(min(hi.x, hi.y), hi.z), distAt(vUv) / max(0.05, dot(rd, uAhead)));
  if (t1 <= t0) return 0.0;
  t1 = min(t1, t0 + 7.0); // (looking down the length of a long tank: steps farther apart than the rays are wide would show as stripes)
  float dt = (t1 - t0) / uSteps, jit = hash(gl_FragCoord.xy), acc = 0.0;
  for (int i = 0; i < 18; i++) {
    if (float(i) >= uSteps) break;
    vec3 p = uCam + rd * (t0 + dt * (float(i) + jit));
    float down = uBoxMax.y - p.y;
    vec2 s = p.xz + uSun.xz / -uSun.y * -down; // where this ray came in through the surface
    float r1 = sin(s.x * 2.9 + uTime * 0.3 + sin(s.y * 2.1 + uTime * 0.21)), r2 = sin(s.x * 5.3 - uTime * 0.23 + sin(s.y * 3.7 - uTime * 0.17) * 1.4);
    float ray = smoothstep(0.52, 1.0, 0.5 + 0.3 * r1 + 0.2 * r2);
    float inside = uBall.x > 0.5 ? step(length(p - vec3(0.0, uBall.y, 0.0)), uBall.z) : 1.0;
    acc += (0.03 + ray) * exp(-0.42 * down) * dt * inside;
  }
  return acc;
}

// film grade: a gentle S-curve, cool shadows and warm lights
vec3 graded(vec3 c) {
  vec3 g = mix(c, c * c * (3.0 - 2.0 * c), 0.35);
  float lum = dot(g, vec3(0.299, 0.587, 0.114));
  return g + mix(vec3(-0.012, 0.004, 0.016), vec3(0.022, 0.01, -0.018), smoothstep(0.1, 0.75, lum));
}

void main() {
  vec3 c = lens(vUv);
  // (a cloud in the water hides the shafts behind it: billow.ts leaves in the alpha how much light it lets through)
  if (uShafts > 0.002) c = 1.0 - (1.0 - min(c, 1.0)) * exp(-uShaftColor * shafts() * uShafts * mix(0.2, 1.0, texture2D(tScene, vUv).a));
  // the grade, but for the dark grays round the tank: they stay neutral
  float lum = dot(c, vec3(0.299, 0.587, 0.114)), own = uAround.g;
  float tint = max(max(c.r, c.g), c.b) - min(min(c.r, c.g), c.b);
  float near = uHold * smoothstep(0.0, own, lum) * (1.0 - smoothstep(own * 2.4, own * 4.0, lum)) * (1.0 - smoothstep(0.02, 0.08, tint));
  c = mix(c, graded(c) + (vec3(lum) - graded(vec3(lum))) * near, uGrade);
  // vignette: it fades toward the color round the tank, or to black in the water
  vec2 p = (vUv - vec2(0.5, 0.52)) * vec2(min(uAspect, 1.6) / 1.25, min(1.25, 1.25 / uAspect + 0.35));
  c = mix(c, uAround * uHold, uVignette * smoothstep(0.32, 0.95, length(p) * 1.35));
  // a trace of grain, so the dark gradients don't band
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * uGrain;
  gl_FragColor = vec4(c, 1.0);
}`;

export interface Sunlight {
  /** how strong the shafts are (0 = none) */
  power: number;
  color: Color;
  /** the way the sun shines, pointing down */
  dir: Vector3;
}

export interface LensSettings {
  /** world distance in focus, and how far to either side of it stays sharp */
  focus: number;
  range: number;
  /** 0 = everything sharp .. 1 = a macro lens wide open */
  blur: number;
  /** 0..1 */
  vignette: number;
  grade: number;
  /** how far the color round the tank is left as it is: 1 seen from outside .. 0 in the water */
  hold: number;
  sun: Sunlight;
}

const _ahead = new Vector3(), _spot = new Vector3();

export class Lens {
  private target: WebGLRenderTarget | null = null;
  private readonly quadScene = new Scene();
  private readonly quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly mat: ShaderMaterial;
  private readonly size = new Vector2();
  /** how much work goes into a picture (config/lens.ts) */
  work: LensWork = LENS.high;
  /** soft shade where things meet (config/finish.ts): 0 = none, and then nothing extra is drawn */
  shade = 0;
  private readonly soft: SoftShade;

  constructor(private readonly renderer: WebGLRenderer) {
    this.soft = new SoftShade(renderer);
    this.mat = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        tScene: { value: null },
        tDepth: { value: null },
        uPixel: { value: new Vector2() },
        uNear: { value: 1 },
        uFar: { value: 200 },
        uBack: { value: 30 },
        uFocus: { value: 10 },
        uRange: { value: 0 },
        uBlur: { value: 0 },
        uMax: { value: 1 },
        uTaps: { value: 48 },
        uReach: { value: 0 },
        uEdges: { value: 0 },
        uVignette: { value: 0 },
        uGrade: { value: 0 },
        uAround: { value: new Color(SURROUND).convertLinearToSRGB() }, // (the buffer holds display colors)
        uHold: { value: 1 },
        uAspect: { value: 1 },
        uGrain: { value: 0.012 },
        uTime: { value: 0 },
        uUnproject: { value: new Matrix4() },
        uCam: { value: new Vector3() },
        uAhead: { value: new Vector3() },
        uSun: { value: new Vector3(0, -1, 0) },
        uShaftColor: { value: new Color(1, 1, 1) },
        uBoxMin: { value: new Vector3() },
        uBoxMax: { value: new Vector3() },
        uBall: { value: new Vector3() },
        uShafts: { value: 0 },
        uSteps: { value: 14 },
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const quad = new Mesh(geo, this.mat);
    quad.frustumCulled = false;
    this.quadScene.add(quad);
  }

  private buffer(w: number, h: number) {
    const { samples } = this.work;
    if (this.target?.width === w && this.target.height === h && this.target.samples === samples) return this.target;
    this.drop();
    const depth = new DepthTexture(w, h, UnsignedIntType);
    depth.minFilter = depth.magFilter = NearestFilter;
    const t = new WebGLRenderTarget(w, h, { samples, depthTexture: depth, minFilter: LinearFilter, magFilter: LinearFilter, stencilBuffer: false });
    // display colors, stored as they are (see the top of this file)
    t.texture.colorSpace = SRGBColorSpace;
    t.texture.internalFormat = "RGBA8";
    (t as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    this.target = t;
    this.mat.uniforms.tScene.value = t.texture;
    this.mat.uniforms.tDepth.value = depth;
    return t;
  }

  /** The farthest anything in the picture can be smeared from, in pixels (0 = all of it is sharp): a point is smeared more the
   *  farther it is from the focus, so the nearest and the farthest the tank has tell. The same sum as discAt in the shader. */
  private reach(camera: PerspectiveCamera, s: LensSettings): number {
    const u = this.mat.uniforms, blur: number = u.uBlur.value, max: number = u.uMax.value, focus: number = u.uFocus.value;
    camera.getWorldDirection(_ahead);
    // (1.5 more all round: the lid, the frame, a pet that climbed out)
    const middle = _spot.set(0, TANK.h / 2, 0).sub(camera.position).dot(_ahead);
    const half = Math.abs(_ahead.x) * (TANK.w / 2 + 1.5) + Math.abs(_ahead.y) * (TANK.h / 2 + 1.5) + Math.abs(_ahead.z) * (TANK.d / 2 + 1.5);
    const disc = (d: number) => Math.min(max, (Math.max(0, Math.abs(d - focus) - s.range) / d) * 2 * blur - 0.6);
    const widest = Math.max(disc(Math.max(camera.near, middle - half)), disc(Math.max(camera.near, middle + half)), disc(u.uBack.value));
    return widest <= 0 ? 0 : widest + max * 0.12;
  }

  /** give the buffers back (the look was switched off) */
  drop() {
    this.target?.depthTexture?.dispose();
    this.target?.dispose();
    this.target = null;
    this.soft.drop();
  }

  render(scene: Scene, camera: PerspectiveCamera, s: LensSettings, time: number) {
    const { renderer, mat } = this;
    renderer.getDrawingBufferSize(this.size);
    const w = Math.max(1, this.size.x), h = Math.max(1, this.size.y);
    const t = this.buffer(w, h);
    // the sun is bright: roll its highlights off softly instead of clipping them to flat white (everything below stays
    // as it is). Only for this drawing: the thumbnails keep the renderer's plain output.
    const was = renderer.toneMapping;
    renderer.toneMapping = NeutralToneMapping;
    renderer.setRenderTarget(t);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.toneMapping = was;
    const u = mat.uniforms;
    if (this.shade > 0) u.tScene.value = this.soft.render(t, camera, scene.fog as Fog | null, this.shade);
    else {
      this.soft.drop();
      u.tScene.value = t.texture;
    }
    u.uPixel.value.set(1 / w, 1 / h);
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uBack.value = Math.hypot(camera.position.x, camera.position.y - TANK.h / 2, camera.position.z) + Math.hypot(TANK.w, TANK.d) / 2 + 1;
    u.uFocus.value = Math.max(0.05, s.focus);
    u.uRange.value = s.range;
    u.uBlur.value = s.blur * h * 0.06;
    u.uMax.value = Math.max(1, Math.min(h * 0.022, 26));
    u.uTaps.value = this.work.taps;
    u.uReach.value = this.reach(camera, s);
    u.uEdges.value = this.work.fxaa ? 1 : 0;
    u.uVignette.value = s.vignette;
    u.uGrade.value = s.grade;
    u.uHold.value = s.hold;
    u.uAspect.value = w / h;
    u.uTime.value = time;
    u.uUnproject.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    u.uCam.value.copy(camera.position);
    camera.getWorldDirection(u.uAhead.value);
    u.uSun.value.copy(s.sun.dir);
    u.uShaftColor.value.copy(s.sun.color);
    u.uShafts.value = s.sun.power;
    u.uSteps.value = this.work.steps;
    u.uBoxMin.value.set(-TANK.w / 2, TANK.sand - 0.2, -TANK.d / 2);
    u.uBoxMax.value.set(TANK.w / 2, TANK.level, TANK.d / 2);
    u.uBall.value.set(TANK.round ? 1 : 0, TANK.cy, TANK.R - 0.03);
    renderer.render(this.quadScene, this.quadCam);
  }
}
