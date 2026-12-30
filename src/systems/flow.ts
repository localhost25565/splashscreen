// The water a pump keeps moving: it pours off the waterfall's lip, sprays out of the fountain, and runs down the shaped
// ground until it meets the pool (the tank's water level). No fluid simulation: each stream is a path worked out once,
// whenever the ground, the level or the gear changes (fall, then step downhill), drawn as a ribbon that hugs the ground
// with its foam scrolling along it in the shader. Where it lands in the pool it makes rings and a few bubbles.
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3 } from "three";
import { TANK, keepInTank } from "#config";
import { studioLight } from "#scene/studio";
import { surfaceLook } from "#scene/waterSurface";

/** the height of what water runs over at (x, z): the ground, and the stones and wood on it */
export type Ground = (x: number, z: number) => number;

/** what feeds a stream: the waterfall's lip and the way it faces, or a fountain's nozzles and the foot it stands on */
export interface FlowSource {
  kind: "waterfall" | "fountain";
  at: Vector3;
  dir: { x: number; z: number };
}

/** how far water runs over land before it has soaked away */
const LONGEST = 14, STEP = 0.07;

const mat = new ShaderMaterial({
  uniforms: { uTime: surfaceLook.time, uWater: surfaceLook.water, uStudio: studioLight },
  vertexShader: /* glsl */ `
attribute vec4 aFlow; // how far along, how far across (-1..1), how white, how much of it shows
varying vec4 vFlow;
void main() { vFlow = aFlow; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
uniform float uTime, uStudio;
uniform vec3 uWater;
varying vec4 vFlow;
float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 9187.31); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float s = vFlow.x, c = vFlow.y, white = vFlow.z;
  // long streaks racing downstream, faster and whiter where it falls
  float run = s - uTime * (1.1 + white);
  float n = 0.65 * noise(vec2(c * 4.0 + 0.7 * sin(s * 3.0), run * 4.0)) + 0.35 * noise(vec2(c * 9.0, run * 11.0));
  float foam = smoothstep(0.72 - 0.34 * white, 0.92 - 0.2 * white, n);
  float edge = 1.0 - smoothstep(0.55, 1.0, abs(c));
  float rim = smoothstep(0.45, 0.8, abs(c)) * edge; // the bright curl at the sides of a trickle
  vec3 col = mix(uWater * 0.6 + 0.08, vec3(0.94, 0.98, 1.0), clamp(foam + rim * 0.7 + white * 0.25, 0.0, 1.0));
  float a = (0.34 + 0.55 * foam + 0.2 * rim + 0.14 * white) * edge * vFlow.w;
  if (a < 0.01) discard;
  gl_FragColor = vec4(col * (0.75 + 0.25 * uStudio), a);
}`,
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  fog: false,
});

interface Point {
  p: Vector3;
  wide: number;
  white: number;
  /** falling through the air (else running over the ground) */
  air: boolean;
}
export interface Splash {
  x: number;
  z: number;
}

const inside = (p: Vector3) => keepInTank(p, Math.min(p.y, TANK.h), 0.06);

/** where falling water goes: from `from`, thrown `speed` along dir, until it meets the ground or the pool */
function fall(out: Point[], from: Vector3, dir: { x: number; z: number }, speed: number, ground: Ground): Vector3 {
  const p = from.clone();
  out.push({ p: p.clone(), wide: 0.1, white: 0.25, air: true });
  for (let i = 1; i <= 60; i++) {
    const t = i * 0.008;
    p.set(from.x + dir.x * speed * t, from.y - 0.5 * 30 * t * t, from.z + dir.z * speed * t);
    inside(p);
    const land = Math.max(ground(p.x, p.z), TANK.level);
    const down = p.y <= land;
    if (down) p.y = land + 0.012;
    out.push({ p: p.clone(), wide: 0.1 + 0.05 * Math.min(1, t * 6), white: Math.min(1, 0.35 + t * 5), air: true });
    if (down) break;
  }
  return p;
}

/** water on the ground runs downhill; true when it reached the pool */
function run(out: Point[], start: Vector3, dir: { x: number; z: number }, ground: Ground): boolean {
  const p = start.clone();
  let dx = dir.x, dz = dir.z, h = ground(p.x, p.z);
  const q = new Vector3();
  for (let i = 0; i * STEP < LONGEST; i++) {
    if (h <= TANK.level + 0.005) return true;
    // the way downhill, with a little of the way it was already going
    const e = 0.08, gx = ground(p.x - e, p.z) - ground(p.x + e, p.z), gz = ground(p.x, p.z - e) - ground(p.x, p.z + e), g = Math.hypot(gx, gz);
    const pull = Math.min(1.6, g * 14);
    let wx = dx * 0.55 + (g ? (gx / g) * pull : 0), wz = dz * 0.55 + (g ? (gz / g) * pull : 0);
    const l = Math.hypot(wx, wz) || 1;
    wx /= l;
    wz /= l;
    let best = Infinity, bx = 0, bz = 0;
    // straight on if that goes down (or is level), else the lowest way round
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.2, -2.2]) {
      const c = Math.cos(turn), s = Math.sin(turn), tx = wx * c - wz * s, tz = wx * s + wz * c;
      q.set(p.x + tx * STEP, h, p.z + tz * STEP);
      inside(q);
      if (Math.hypot(q.x - p.x, q.z - p.z) < STEP * 0.4) continue; // (the glass)
      const y = ground(q.x, q.z);
      if (y < best) (best = y), (bx = q.x), (bz = q.z);
      if (!turn && y <= h + 0.002) break;
    }
    if (best > h + 0.012) return false; // a hollow with no way out: it pools and soaks away
    dx = (bx - p.x) / STEP;
    dz = (bz - p.z) / STEP;
    const steep = Math.max(0, h - best) / STEP;
    h = best;
    p.set(bx, Math.max(h, TANK.level) + 0.018, bz);
    const far = i * STEP;
    out.push({ p: p.clone(), wide: (0.11 + Math.min(0.09, far * 0.03)) * (1 + 0.12 * Math.sin(far * 7)), white: Math.min(0.9, 0.18 + steep * 0.45), air: false });
  }
  return false;
}

class Ribbons {
  readonly pos: number[] = [];
  readonly flow: number[] = [];
  readonly idx: number[] = [];

  private vert(x: number, y: number, z: number, s: number, across: number, white: number, show: number) {
    this.pos.push(x, y, z);
    this.flow.push(s, across, white, show);
    return this.pos.length / 3 - 1;
  }

  /** a stream along `line`; over the ground its sides lie on the ground too */
  stream(line: Point[], ground: Ground) {
    if (line.length < 2) return;
    const COLS = 4, rows: number[][] = [];
    let s = 0;
    line.forEach((q, i) => {
      const a = line[Math.max(0, i - 1)].p, b = line[Math.min(line.length - 1, i + 1)].p;
      let tx = b.x - a.x, tz = b.z - a.z;
      if (Math.hypot(tx, tz) < 1e-5) (tx = line[line.length - 1].p.x - line[0].p.x), (tz = line[line.length - 1].p.z - line[0].p.z);
      const l = Math.hypot(tx, tz) || 1, sx = -tz / l, sz = tx / l;
      if (i) s += q.p.distanceTo(line[i - 1].p);
      const show = Math.min(1, 0.55 + i * 0.2);
      rows.push(
        Array.from({ length: COLS + 1 }, (_, k) => {
          const c = (k / COLS) * 2 - 1, x = q.p.x + sx * q.wide * c, z = q.p.z + sz * q.wide * c;
          // (the middle stands a little proud, so it has some body)
          const y = q.air ? q.p.y : Math.max(ground(x, z), TANK.level) + 0.012 + 0.022 * (1 - c * c);
          return this.vert(x, y, z, s, c, q.white, show);
        }),
      );
    });
    for (let i = 0; i + 1 < rows.length; i++)
      for (let k = 0; k < COLS; k++) {
        const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k], e = rows[i + 1][k + 1];
        this.idx.push(a, c, b, b, c, e);
      }
  }

  /** a thin jet of the fountain: a round thread along an arc */
  jet(from: Vector3, to: Vector3, rise: number) {
    const N = 22, SIDES = 5, rows: number[][] = [];
    const at = (k: number) => new Vector3().lerpVectors(from, to, k).setY(from.y + (to.y - from.y) * k + 4 * rise * k * (1 - k));
    let s = 0, last = from;
    for (let i = 0; i <= N; i++) {
      const k = i / N, p = at(k), way = at(Math.min(1, k + 0.02)).sub(at(Math.max(0, k - 0.02))).normalize();
      const u = new Vector3(-way.z, 0, way.x);
      if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
      u.normalize();
      const v = new Vector3().crossVectors(way, u), r = 0.014 + 0.022 * k;
      s += p.distanceTo(last);
      last = p;
      rows.push(
        Array.from({ length: SIDES + 1 }, (_, j) => {
          const a = (j / SIDES) * Math.PI * 2, c = Math.cos(a) * r, d = Math.sin(a) * r;
          return this.vert(p.x + u.x * c + v.x * d, p.y + u.y * c + v.y * d, p.z + u.z * c + v.z * d, s, Math.sin(a) * 0.5, 0.35 + 0.5 * k, 1 - 0.45 * k);
        }),
      );
    }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < SIDES; j++) {
        const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j], e = rows[i + 1][j + 1];
        this.idx.push(a, c, b, b, c, e);
      }
  }

  /** a wet patch where water ends up on land */
  puddle(at: Vector3, r: number, ground: Ground) {
    const SEG = 18, mid = this.vert(at.x, ground(at.x, at.z) + 0.03, at.z, 0, 0, 0.1, 0.9);
    const ring: number[] = [];
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2, k = r * (1 + 0.2 * Math.sin(a * 3 + at.x * 9));
      const p = inside(new Vector3(at.x + Math.cos(a) * k, at.y, at.z + Math.sin(a) * k));
      ring.push(this.vert(p.x, ground(p.x, p.z) + 0.016, p.z, k, 0.85, 0.1, 0.9));
    }
    for (let i = 0; i < SEG; i++) this.idx.push(mid, ring[i + 1], ring[i]);
  }
}

export class FlowSystem {
  readonly mesh = new Mesh(new BufferGeometry(), mat);
  private splashes: Splash[] = [];
  private wait = 0;

  constructor() {
    this.mesh.renderOrder = 3.5; // (over the water's surface, under the ripples)
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** work out where the water goes from each source, over `ground` */
  build(sources: FlowSource[], ground: Ground) {
    const r = new Ribbons();
    this.splashes = [];
    /** run a stream on from `at` over land, and mark where it ends */
    const onward = (line: Point[], at: Vector3, dir: { x: number; z: number }) => {
      if (at.y <= TANK.level + 0.02) return void this.splashes.push({ x: at.x, z: at.z });
      const wet = run(line, at, dir, ground), end = line[line.length - 1].p;
      if (wet) this.splashes.push({ x: end.x, z: end.z });
      else r.puddle(end, 0.26, ground);
    };
    for (const src of sources) {
      if (src.kind === "waterfall") {
        if (src.at.y <= TANK.level + 0.03) continue; // drowned: nothing pours
        const line: Point[] = [];
        onward(line, fall(line, src.at, src.dir, 0.75, ground), src.dir);
        r.stream(line, ground);
      } else {
        const head = src.at, depth = TANK.level - head.y;
        if (depth > 0) {
          if (depth < 0.55) this.splashes.push({ x: head.x, z: head.z }); // the spray only stirs the surface over it
          continue;
        }
        const room = Math.max(0.15, TANK.h + TANK.head - 0.2 - head.y);
        const land = (x: number, z: number) => {
          const p = inside(new Vector3(x, head.y, z));
          p.y = Math.max(ground(p.x, p.z), TANK.level) + 0.015;
          return p;
        };
        const up = Math.min(0.85, room);
        r.jet(head, land(head.x + 0.07, head.z + 0.04), up);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2, far = 0.46 + 0.05 * (i % 2);
          const to = land(head.x + Math.cos(a) * far, head.z + Math.sin(a) * far);
          r.jet(head, to, Math.min(0.42 + 0.06 * (i % 2), room));
          if (to.y <= TANK.level + 0.02 && i % 2 === 0) this.splashes.push({ x: to.x, z: to.z });
        }
        // on land the spray runs off from the foot of the fountain
        const foot = land(head.x + src.dir.x * 0.28, head.z + src.dir.z * 0.28);
        if (foot.y > TANK.level + 0.03) {
          const line: Point[] = [{ p: foot, wide: 0.1, white: 0.2, air: false }];
          onward(line, foot, src.dir);
          r.stream(line, ground);
        } else this.splashes.push({ x: foot.x, z: foot.z });
      }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(r.pos, 3));
    g.setAttribute("aFlow", new Float32BufferAttribute(r.flow, 4));
    g.setIndex(r.idx);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
  }

  /** show it while the pump runs, and every little while make rings and bubbles where it meets the pool */
  update(dt: number, running: boolean, splash: (x: number, z: number) => void) {
    this.mesh.visible = running;
    if (!running || (this.wait -= dt) > 0 || !this.splashes.length) return;
    this.wait = 0.22 / this.splashes.length;
    const s = this.splashes[Math.floor(Math.random() * this.splashes.length)];
    splash(s.x + (Math.random() - 0.5) * 0.12, s.z + (Math.random() - 0.5) * 0.12);
  }
}
