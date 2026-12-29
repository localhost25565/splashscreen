// The mister's spray and the fogger's fog. Neither is simulated: every droplet and every puff of fog follows a path worked
// out in the vertex shader from the time alone, so a frame costs a few uniforms and one draw call for each of the two.
//
// - The spray comes in short bursts: fine droplets that shoot out in a cone, slow down in the air and drift to the ground,
//   with a soft haze among them. Where they land is worked out once, when the gear, the ground or the water changes.
// - The fog pours out of its spout, sinks, and spreads over the ground and the water as soft puffs. A small grid with the
//   height of the ground (or the water over it) keeps the puffs lying on it and lets them end softly where they meet it.
//
// With Reduce Motion the droplets are left out, the haze only comes and goes, and the fog lies still.
import { BufferGeometry, ClampToEdgeWrapping, DataTexture, DataUtils, Float32BufferAttribute, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, RedFormat, ShaderMaterial, Vector2, Vector3 } from "three";
import { bowlRadius, keepInTank, pastGlass, TANK } from "#config";
import { graphics } from "#graphics";
import { prefs } from "#prefs";
import { studioLight } from "#scene/studio";

/** the height of the ground at (x, z), and the stones and wood on it */
export type Ground = (x: number, z: number) => number;
export interface Nozzle {
  at: Vector3;
  dir: Vector3;
}

/** seconds a burst of the mister lasts, and from one to the next */
const BURST = 3, EVERY = 24;
/** droplets and puffs of haze from each nozzle in a burst */
const DROPS = 260, HAZE = 20;
/** how fast a droplet leaves, how soon the air slows it, and how fast it falls after that */
const SPEED = 5, DRAG = 2.6, FALL = 0.85;
/** seconds a puff of fog lasts */
const FOG_LIFE = 17;

/** the same numbers every time, so moving a stone doesn't shuffle the fog */
const rolls = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const quad = () => {
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};

const sprayMat = new ShaderMaterial({
  uniforms: { uClock: { value: 0 }, uStill: { value: 0 }, uPixel: { value: 0.002 }, uStudio: studioLight },
  vertexShader: /* glsl */ `
attribute vec3 aFrom, aWay;  // the nozzle, and the way and speed it leaves
attribute vec4 aDrop;        // when in the burst, how long until it lands, how big, 1 = haze
uniform float uClock, uStill, uPixel;
varying vec2 vQ;
varying float vA;
varying float vHaze;
void main() {
  float t = uClock - aDrop.x, life = aDrop.y;
  vHaze = aDrop.w;
  float shown = step(0.0, t) * step(t, life);
  // Reduce Motion: the haze hangs where it is and only fades in and out
  if (uStill > 0.5) { shown = aDrop.w * smoothstep(0.0, 1.2, uClock) * (1.0 - smoothstep(3.0, 5.0, uClock)); t = life * (0.15 + 0.5 * aDrop.x / ${BURST.toFixed(1)}); }
  float slow = exp(-t * ${DRAG.toFixed(2)}), gone = (1.0 - slow) / ${DRAG.toFixed(2)};
  vec3 p = aFrom + aWay * gone - vec3(0.0, ${FALL.toFixed(2)} * (t - gone), 0.0);
  vec3 v = aWay * slow - vec3(0.0, ${FALL.toFixed(2)} * (1.0 - slow), 0.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec2 along = (modelViewMatrix * vec4(v, 0.0)).xy;
  float fast = length(along);
  along = fast > 1e-4 ? along / fast : vec2(0.0, 1.0);
  float k = t / life, least = -mv.z * uPixel;
  // a droplet is a short streak, never thinner than a pixel (fainter instead); the haze is a soft ball that spreads
  float wide = aDrop.w > 0.5 ? aDrop.z * (0.35 + 1.3 * k) : max(aDrop.z, least), high = aDrop.w > 0.5 ? wide : wide + fast * 0.012;
  vA = shown * (aDrop.w > 0.5 ? 0.2 * smoothstep(0.0, 0.05, k) * (1.0 - k) : 0.6 * min(1.0, aDrop.z / least) * (1.0 - smoothstep(0.75, 1.0, k)));
  vQ = position.xy;
  mv.xy += (along * position.y * high + vec2(along.y, -along.x) * position.x * wide) * step(0.001, vA);
  gl_Position = projectionMatrix * mv;
}`,
  fragmentShader: /* glsl */ `
uniform float uStudio;
varying vec2 vQ;
varying float vA;
varying float vHaze;
void main() {
  float d = dot(vQ, vQ), a = vA * (vHaze > 0.5 ? pow(max(0.0, 1.0 - d), 2.0) : 1.0 - smoothstep(0.35, 1.0, d));
  if (a < 0.003) discard;
  gl_FragColor = vec4(vec3(0.9, 0.96, 1.0) * (0.75 + 0.25 * uStudio), a);
}`,
  transparent: true,
  depthWrite: false,
  fog: false,
});

const fogMat = new ShaderMaterial({
  uniforms: {
    uTime: { value: 0 }, uAmount: { value: 0 }, uThick: { value: 0.2 }, uStudio: studioLight,
    uMouth: { value: new Vector3() }, uFoot: { value: new Vector3() },
    /** the grid of heights, and half the size of what it covers */
    uLand: { value: null as DataTexture | null }, uHalf: { value: new Vector2(1, 1) },
    /** the Bowl: its radius and the height of its middle (0: a box) */
    uBall: { value: new Vector2(0, 0) },
  },
  vertexShader: /* glsl */ `
attribute vec4 aPuff; // where it drifts to (x, z), its place in the round, its own number
uniform float uTime, uAmount;
uniform vec3 uMouth, uFoot;
uniform vec2 uHalf;
uniform sampler2D uLand;
varying vec2 vQ;
varying vec3 vW;
varying vec2 vPuff; // how much it shows, its own number
float land(vec2 p) { return texture2D(uLand, p / uHalf * 0.5 + 0.5).r; }
void main() {
  float t = fract(uTime / ${FOG_LIFE.toFixed(1)} + aPuff.z), s = aPuff.w;
  // out of the spout and down, then ever slower along the ground to where it thins out
  float pour = smoothstep(0.0, 0.09, t), out_ = clamp((t - 0.05) / 0.95, 0.0, 1.0), ease = 1.0 - pow(1.0 - out_, 2.2);
  vec2 p = mix(mix(uMouth.xz, uFoot.xz, pour), aPuff.xy, ease);
  p += vec2(sin(uTime * 0.21 + s * 40.0), cos(uTime * 0.17 + s * 27.0)) * 0.16 * ease;
  float size = mix(0.13, 0.62 + 0.4 * s, smoothstep(0.0, 0.3, t)), lie = land(p) + size * 0.24;
  vec3 mid = vec3(p.x, mix(uMouth.y, lie, pow(pour, 1.5)), p.y);
  // it faces the viewer, lying flat and wide seen from the side
  vec3 look = normalize(cameraPosition - mid), side = normalize(vec3(look.z, 0.0, -look.x) + vec3(1e-4, 0.0, 0.0)), up = cross(look, side);
  float high = size * mix(0.46, 0.9, abs(look.y));
  high = mix(size, high, pour);
  vW = mid + side * position.x * size * 1.35 + up * position.y * high;
  vQ = position.xy;
  // (gone from right in front of the camera)
  vPuff = vec2(uAmount * smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.55, 1.0, t)) * mix(1.5, 1.0, smoothstep(0.0, 0.25, t)) * smoothstep(0.5, 1.6, distance(cameraPosition, mid)), s);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`,
  fragmentShader: /* glsl */ `
uniform float uTime, uThick, uStudio;
uniform vec2 uHalf, uBall;
uniform sampler2D uLand;
varying vec2 vQ;
varying vec3 vW;
varying vec2 vPuff;
float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 9187.31); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float d = dot(vQ, vQ);
  if (d > 1.0 || vPuff.x < 0.004) discard;
  // wisps turning over slowly inside it
  vec2 q = vQ * vec2(1.7, 1.2) + vPuff.y * 37.0;
  float n = 0.65 * noise(q + vec2(uTime * 0.11, uTime * 0.05)) + 0.35 * noise(q * 2.3 - vec2(uTime * 0.09, 0.0));
  float a = (1.0 - d) * (1.0 - d) * smoothstep(0.3, 0.85, n + 0.22 * (1.0 - d));
  // soft where it meets the ground and the water, and at the glass
  float over = vW.y - texture2D(uLand, vW.xz / uHalf * 0.5 + 0.5).r;
  vec2 in_ = uHalf - abs(vW.xz);
  float glass = uBall.x > 0.0 ? sqrt(max(0.0, uBall.x * uBall.x - (vW.y - uBall.y) * (vW.y - uBall.y))) - length(vW.xz) : min(in_.x, in_.y);
  a *= smoothstep(-0.01, 0.16, over) * smoothstep(0.01, 0.2, glass);
  a *= vPuff.x * uThick;
  if (a < 0.003) discard;
  gl_FragColor = vec4(mix(vec3(0.8, 0.87, 0.9), vec3(0.95, 0.98, 1.0), clamp(over * 1.6, 0.0, 1.0)) * (0.75 + 0.25 * uStudio), a);
}`,
  transparent: true,
  depthWrite: false,
  fog: false,
});

export class MistSystem {
  readonly spray = new Mesh<BufferGeometry, ShaderMaterial>(new BufferGeometry(), sprayMat);
  readonly fog = new Mesh<BufferGeometry, ShaderMaterial>(new BufferGeometry(), fogMat);
  /** seconds since the last burst began */
  private clock = EVERY;
  private misting = false;
  /** where droplets meet the water, for the rings */
  private wets: { x: number; z: number }[] = [];
  private ringAt = 0;
  private stale: (() => void) | null = null;
  /** seconds until it is worked out again: a piece being dragged changes the ground every frame */
  private wait = 0;
  private quality = graphics.high;

  constructor() {
    for (const m of [this.spray, this.fog]) {
      m.renderOrder = 3.6; // (over the water's surface and the streams)
      m.frustumCulled = false;
      m.visible = false;
    }
    const size = new Vector2();
    this.spray.onBeforeRender = (renderer, _scene, camera) => {
      renderer.getDrawingBufferSize(size);
      sprayMat.uniforms.uPixel.value = 0.75 / (camera.projectionMatrix.elements[5] * size.y * 0.5);
      sprayMat.uniformsNeedUpdate = true;
    };
  }

  /** the gear, the ground or the water changed: worked out again before the next frame that shows it */
  build(nozzles: Nozzle[], spout: Nozzle | null, ground: Ground) {
    // (at once the first time, then when nothing has changed for a moment)
    this.wait = this.spray.geometry.getAttribute("position") ? 0.2 : 0;
    this.stale = () => {
      this.quality = graphics.high;
      const land = this.survey(ground);
      this.buildSpray(nozzles, land);
      if (spout) this.buildFog(spout, land);
    };
  }

  /** the ground, or the water over it, as a grid of heights: for the fog's shader, and to look up here */
  private survey(ground: Ground): Ground {
    const NX = TANK.round ? 40 : 72, NZ = TANK.round ? 40 : 32, hw = TANK.w / 2, hd = TANK.round ? hw : TANK.d / 2;
    const high = new Float32Array(NX * NZ), data = new Uint16Array(NX * NZ), u = fogMat.uniforms;
    for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
      high[k] = Math.max(TANK.level, ground(((i + 0.5) / NX - 0.5) * 2 * hw, ((j + 0.5) / NZ - 0.5) * 2 * hd));
      data[k] = DataUtils.toHalfFloat(high[k]);
    }
    u.uLand.value?.dispose();
    const land = new DataTexture(data, NX, NZ, RedFormat, HalfFloatType);
    land.minFilter = land.magFilter = LinearFilter;
    land.wrapS = land.wrapT = ClampToEdgeWrapping;
    land.needsUpdate = true;
    u.uLand.value = land;
    u.uHalf.value.set(hw, hd);
    const cell = (v: number, half: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor((v / half * 0.5 + 0.5) * n)));
    return (x, z) => high[cell(z, hd, NZ) * NX + cell(x, hw, NX)];
  }

  private buildSpray(nozzles: Nozzle[], over: Ground) {
    const from: number[] = [], way: number[] = [], drop: number[] = [];
    const v = new Vector3(), p = new Vector3(), u = new Vector3(), w = new Vector3(), off = { x: 0, z: 0 };
    this.wets = [];
    const dice = rolls(7), drops = this.quality ? DROPS : Math.round(DROPS * 0.6);
    for (const { at, dir } of nozzles) {
      u.set(dir.z, 0, -dir.x).normalize();
      w.crossVectors(dir, u);
      for (let i = 0; i < drops + HAZE; i++) {
        const haze = i >= drops, r = 0.5 * Math.sqrt(dice()) * (haze ? 0.7 : 1), a = dice() * Math.PI * 2;
        v.copy(dir).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r).normalize().multiplyScalar(SPEED * (haze ? 0.55 : 0.6 + 0.55 * dice()) * (TANK.round ? 0.45 : 1));
        // along its way until it lands, or meets the glass
        let t = 0;
        for (; t < 7; t += 0.012 + t * 0.03) {
          const slow = Math.exp(-t * DRAG), gone = (1 - slow) / DRAG;
          p.copy(at).addScaledVector(v, gone);
          p.y -= FALL * (t - gone);
          pastGlass(p.x, Math.min(p.y, TANK.h + TANK.head), p.z, haze ? 0.25 : 0.03, off);
          if (off.x || off.z || p.y <= over(p.x, p.z) + (haze ? 0.1 : 0)) break;
        }
        if (!haze && this.wets.length < 60 && p.y <= TANK.level + 0.05) this.wets.push({ x: p.x, z: p.z });
        from.push(at.x, at.y, at.z);
        way.push(v.x, v.y, v.z);
        drop.push(dice() * BURST, Math.max(0.25, t), haze ? 0.3 + 0.15 * dice() : 0.0035 + 0.0045 * dice(), haze ? 1 : 0);
      }
    }
    const g = quad();
    g.setAttribute("aFrom", new InstancedBufferAttribute(new Float32Array(from), 3));
    g.setAttribute("aWay", new InstancedBufferAttribute(new Float32Array(way), 3));
    g.setAttribute("aDrop", new InstancedBufferAttribute(new Float32Array(drop), 4));
    g.instanceCount = drop.length / 4;
    this.spray.geometry.dispose();
    this.spray.geometry = g;
  }

  private buildFog({ at, dir }: Nozzle, over: Ground) {
    const u = fogMat.uniforms, dice = rolls(3);
    u.uBall.value.set(TANK.round ? TANK.R : 0, TANK.cy);
    u.uMouth.value.copy(at);
    const foot = keepInTank({ x: at.x + dir.x * 0.6, z: at.z + dir.z * 0.6 }, at.y, 0.3);
    u.uFoot.value.set(foot.x, over(foot.x, foot.z), foot.z);
    // enough of them to lie over the whole floor
    const area = TANK.round ? Math.PI * bowlRadius(TANK.sand) ** 2 : TANK.w * TANK.d, n = Math.round(Math.min(110, 22 + area * 1.15) * (this.quality ? 1 : 0.6));
    u.uThick.value = this.quality ? 0.3 : 0.42;
    const puff = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const p = keepInTank({ x: (dice() - 0.5) * TANK.w, z: (dice() - 0.5) * TANK.d }, Math.max(TANK.sand, TANK.level) + 0.3, 0.35);
      puff.set([p.x, p.z, (i + dice() * 0.6) / n, dice()], i * 4);
    }
    const g = quad();
    g.setAttribute("aPuff", new InstancedBufferAttribute(puff, 4));
    g.instanceCount = n;
    this.fog.geometry.dispose();
    this.fog.geometry = g;
  }

  /** `ring` makes a ring on the water where a droplet lands */
  update(dt: number, misting: boolean, fogging: boolean, ring: (x: number, z: number) => void) {
    const still = prefs.reducedMotion, u = fogMat.uniforms;
    if (this.quality !== graphics.high && !this.stale) this.remake?.(); // (fewer or more of them)
    // ---- the mister: switched on it sprays at once, then every so often; switched off, the burst it is in still ends
    if (misting && (!this.misting ? this.clock > BURST : this.clock >= EVERY)) this.clock = 0;
    else this.clock = Math.min(EVERY, this.clock + dt);
    this.misting = misting;
    this.spray.visible = this.clock < BURST + 7;
    // ---- the fog comes up and thins out over a few seconds
    const amount = u.uAmount.value as number, want = fogging ? 1 : 0;
    u.uAmount.value = Math.abs(want - amount) < 0.01 ? want : amount + (want - amount) * Math.min(1, dt / 2.5);
    this.fog.visible = u.uAmount.value > 0;
    if (!this.spray.visible && !this.fog.visible) return;
    if (this.stale && (this.wait -= dt) <= 0) {
      this.stale();
      this.stale = null;
    }
    sprayMat.uniforms.uClock.value = this.clock;
    sprayMat.uniforms.uStill.value = still ? 1 : 0;
    if (!still) u.uTime.value = (u.uTime.value + dt) % (FOG_LIFE * 200);
    if (this.clock > 0.7 && this.clock < BURST + 1 && this.wets.length && !still && (this.ringAt -= dt) < 0) {
      this.ringAt = 0.12;
      const w = this.wets[Math.floor(Math.random() * this.wets.length)];
      ring(w.x, w.z);
    }
  }

  /** set by the owner: calls build() again */
  remake: (() => void) | null = null;
}
