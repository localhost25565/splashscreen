// Clouds in the water: sand stirred off the ground (systems/silt.ts) and an octopus' ink (models/critters/ink.ts). A cloud is a
// few dozen puffs that face the camera. Each is a ragged piece of billow, not a disc: its thickness comes from a noise that
// curls and frays as the puff ages, and the light falls on its lumps and is soaked up by what lies deeper in it, so thin parts
// are a see-through veil and only the heart is dense. The noise is worked out here, once.
import { Color, CustomBlending, DataTexture, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, MeshLambertMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, RepeatWrapping, RGBAFormat, SrcAlphaFactor, Vector3, ZeroFactor } from "three";
import { TANK } from "#config";
import { glassFloor } from "./ground";

const SIDE = 128;
/** r: lumpy billows with sharp creases between them; g and b: a soft noise each, to bend it by; a: fine wisps. It repeats. */
function billowNoise(): DataTexture {
  const data = new Uint8Array(SIDE * SIDE * 4);
  // value noise on a grid of `n` cells that wraps round
  const layer = (n: number, seed: number) => {
    const at = new Float32Array(n * n);
    let s = seed;
    for (let i = 0; i < at.length; i++) at[i] = (s = (s * 16807) % 2147483647) / 2147483647;
    return (x: number, y: number) => {
      const u = (x / SIDE) * n, v = (y / SIDE) * n, i = Math.floor(u), k = Math.floor(v), fx = u - i, fy = v - k;
      const a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy), i1 = (i + 1) % n, k1 = (k + 1) % n;
      return (at[k * n + i] * (1 - a) + at[k * n + i1] * a) * (1 - b) + (at[k1 * n + i] * (1 - a) + at[k1 * n + i1] * a) * b;
    };
  };
  const octaves = (from: number, seed: number) => [0, 1, 2, 3].map((o) => layer(from << o, seed + o * 977));
  const lumps = octaves(4, 7129), bendX = octaves(3, 4421), bendY = octaves(3, 9173), fine = octaves(8, 2633);
  const sum = (o: ((x: number, y: number) => number)[], x: number, y: number, shape: (n: number) => number) => o.reduce((s, f, i) => s + shape(f(x, y)) * 0.5 ** (i + 1), 0) / 0.9375;
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const k = (y * SIDE + x) * 4;
    data[k] = 255 * sum(lumps, x, y, (n) => 1 - Math.abs(2 * n - 1) ** 1.3);
    data[k + 1] = 255 * sum(bendX, x, y, (n) => n);
    data[k + 2] = 255 * sum(bendY, x, y, (n) => n);
    data[k + 3] = 255 * sum(fine, x, y, (n) => n);
  }
  const t = new DataTexture(data, SIDE, SIDE, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** the tank's glass: no cloud shows outside it */
const glass = {
  uMin: { get value() { return _min.set(-TANK.w / 2, glassFloor(), -TANK.d / 2); } },
  uMax: { get value() { return _max.set(TANK.w / 2, TANK.h + TANK.head, TANK.d / 2); } },
  /** 1 for a bowl, its middle's height, its radius */
  uBall: { get value() { return _ball.set(TANK.round ? 1 : 0, TANK.cy, TANK.R); } },
};
const _min = new Vector3(), _max = new Vector3(), _ball = new Vector3();

let shared: MeshLambertMaterial | null = null;
function billowMat(): MeshLambertMaterial {
  if (shared) return shared;
  const mat = (shared = new MeshLambertMaterial({
    transparent: true, depthWrite: false,
    // the picture's alpha keeps how much of what is behind still comes through, for the sun's shafts (lens.ts)
    blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor,
  })), noise = { value: billowNoise() };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, glass, { uNoise: noise });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", /* glsl */ `#include <common>
        attribute vec4 aPuff;
        attribute vec4 aOwn;
        varying vec4 vPuff;
        varying vec4 vOwn;
        varying vec3 vAt;
        varying vec2 vOn;`)
      // turned to the camera in the world (the mesh's own place doesn't count), so each pixel knows where in the tank it is
      .replace("#include <project_vertex>", /* glsl */ `
        vPuff = aPuff;
        vOwn = aOwn;
        vOn = position.xy * 2.0;
        vec2 reach = position.xy * length(instanceMatrix[0].xyz);
        vAt = instanceMatrix[3].xyz + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * reach.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * reach.y;
        vec4 mvPosition = viewMatrix * vec4(vAt, 1.0);
        gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", /* glsl */ `#include <common>
        uniform sampler2D uNoise;
        uniform vec3 uMin;
        uniform vec3 uMax;
        uniform vec3 uBall;
        varying vec4 vPuff; // how dense, how frayed, how far turned, how much it has curled
        varying vec4 vOwn; // its own piece of the noise (xy), 0 for dust, 1 for a grain, 2 for ink, the ground under it
        varying vec3 vAt;
        varying vec2 vOn;`)
      .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
        vec3 room = min(vAt - uMin, uMax - vAt);
        float inside = min(room.y, uBall.x > 0.5 ? uBall.z - distance(vAt, vec3(0.0, uBall.y, 0.0)) : min(room.x, room.z));
        float out2 = dot(vOn, vOn), lump = 0.0;
        if (inside <= 0.0 || out2 >= 1.0) discard;
        float streaky = step(1.5, vOwn.z);
        if (vOwn.z > 0.5 && vOwn.z < 1.5) {
          diffuseColor.a = min(vPuff.x, 1.0) * (1.0 - smoothstep(0.7, 1.0, out2));
        } else {
          float c = cos(vPuff.z), s = sin(vPuff.z);
          vec2 up = vec2(s, c) * 0.035, p = vec2(c * vOn.x + s * vOn.y, c * vOn.y - s * vOn.x) * (streaky > 0.5 ? vec2(0.09, 0.3) : vec2(0.2)) + vOwn.xy;
          p += (texture2D(uNoise, p * 0.8 + vOwn.yx).gb - 0.5) * (0.12 + 0.5 * vPuff.w);
          vec4 n = texture2D(uNoise, p);
          float body = n.r * 0.72 + texture2D(uNoise, p * 2.7 + 0.37).r * 0.28;
          // (slime is drawn out into threads)
          if (streaky > 0.5) body = mix(body, 1.15 - 2.6 * abs(n.a - 0.5) - 0.5 * abs(body - 0.5), 0.35 + 0.55 * vPuff.w);
          // the lumps' upper sides catch the light
          lump = body - texture2D(uNoise, p + up).r * 0.72 - 0.2;
          float thick = (1.0 - out2) * 1.25 + body * 1.15 - 1.05 - vPuff.y * (0.8 + 0.5 * n.a);
          thick = max(thick, 0.0) * smoothstep(1.0, 0.72, out2);
          // (it thins out where it meets the ground, the glass and the camera: no straight cut)
          thick *= smoothstep(-0.03, 0.1, vAt.y - vOwn.w) * smoothstep(0.0, 0.12, inside) * smoothstep(0.15, 0.7, vViewPosition.z);
          diffuseColor.a = 1.0 - exp(-thick * vPuff.x);
          // deep in it less light comes through
          diffuseColor.rgb *= 1.1 - 0.42 * diffuseColor.a + 0.9 * clamp(lump, -0.25, 0.2);
        }
        if (diffuseColor.a < 0.004) discard;`)
      .replace("#include <normal_fragment_maps>", /* glsl */ `#include <normal_fragment_maps>
        vec3 skyward = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        normal = normalize(vec3(vOn * 0.7, sqrt(1.0 - out2) + 0.2) + skyward * (vOwn.z > 0.5 && vOwn.z < 1.5 ? 0.8 : 0.6 + 2.2 * lump));`);
  };
  mat.customProgramCacheKey = () => "billow";
  return mat;
}

const _m = new Matrix4();
const KIND = { dust: 0, grain: 1, ink: 2 };
/** what one puff looks like now */
export interface Puff {
  x: number; y: number; z: number;
  /** its radius */
  r: number;
  /** how much it holds back the light: 1 a veil, 5 thick */
  dense: number;
  /** 0 a whole billow .. 1 only threads left of it */
  frayed: number;
  turn: number;
  /** how far its insides have curled, 0 .. 1 */
  curl: number;
  /** its own, from 0 to 1 */
  seed: number;
  /** a billow of dust, a single grain of sand, or streaky ink */
  kind: "dust" | "grain" | "ink";
  /** how high the ground is under it (-100: none) */
  ground: number;
  color: Color;
}

/** up to `max` puffs in one draw call, in the tank's space wherever the mesh itself hangs */
export class Billows {
  readonly mesh: InstancedMesh;
  private readonly puff: InstancedBufferAttribute;
  private readonly own: InstancedBufferAttribute;

  constructor(readonly max: number) {
    const g = new PlaneGeometry(1, 1);
    this.puff = new InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.own = new InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    g.setAttribute("aPuff", this.puff);
    g.setAttribute("aOwn", this.own);
    this.mesh = new InstancedMesh(g, billowMat(), max);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.setColorAt(0, new Color());
    this.mesh.instanceColor!.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3.1; // (over the lamp's beam, which would shine through it)
    this.mesh.userData.noShadow = true;
    this.mesh.raycast = () => {};
    this.mesh.onBeforeRender = (renderer) => {
      // (drawn straight to the page there is no lens to read the alpha, and the page would show through)
      (this.mesh.material as MeshLambertMaterial).blendDstAlpha = renderer.getRenderTarget() ? OneMinusSrcAlphaFactor : OneFactor;
    };
    this.mesh.count = 0;
  }

  set(i: number, p: Puff) {
    this.mesh.setMatrixAt(i, _m.makeScale(p.r * 2, p.r * 2, p.r * 2).setPosition(p.x, p.y, p.z));
    this.mesh.setColorAt(i, p.color);
    this.puff.setXYZW(i, p.dense, p.frayed, p.turn, p.curl);
    this.own.setXYZW(i, p.seed, (p.seed * 7.31) % 1, KIND[p.kind], p.ground);
  }

  /** the first `n` are to be drawn, as they were set */
  show(n: number) {
    this.mesh.count = n;
    if (!n) return;
    for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor!, this.puff, this.own]) a.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

/** how stirred water moves at a spot (units a second, 1 at most or so): eddies within eddies, that neither pile up nor thin out */
export function eddy(x: number, y: number, z: number, t: number, out: Vector3): Vector3 {
  const a = 4.1, b = 9.7;
  return out.set(
    0.4 * (Math.sin(a * z + t * 0.7) + Math.cos(a * y - t * 0.5)) + 0.2 * (Math.sin(b * z - t * 1.3) + Math.cos(b * y + t)),
    0.4 * (Math.sin(a * x - t * 0.6) + Math.cos(a * z + t * 0.4)) + 0.2 * (Math.sin(b * x + t * 1.1) + Math.cos(b * z - t * 1.2)),
    0.4 * (Math.sin(a * y + t * 0.5) + Math.cos(a * x + t * 0.8)) + 0.2 * (Math.sin(b * y - t) + Math.cos(b * x + t * 1.4)),
  );
}
