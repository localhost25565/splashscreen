// Atlantic pygmy octopus (Octopus joubini), lifelike, after photos of living ones: rusty orange-brown, the color broken up
// into countless pigment cells and set with soft pale grains. A big egg-shaped mantle is held up behind a narrow neck; the
// eyes sit on raised domes, brassy, each with a level dark bar for a pupil and a little horn of skin above; a small siphon
// opens at the side; and eight stout arms, joined by a shallow web, taper to curled, threadlike tips. Under each arm two
// staggered rows of cream suckers run nearly to the tip.
//
// How it moves (as the animal does): on the sand it crawls with its arms spread, the arms passing waves along them,
// the front ones reaching and the back ones pushing, the tips curled up; now and then one arm stretches out to feel
// about. It jets mantle first, the arms trailing behind together. Resting in its den the arms curl up tight around the
// body, and it breathes: the mantle swells and falls. Its skin tells its mood: it fades to a sandy, bumpy mottle to
// hide (uCamo), flushes dark red when alarmed (uFlush), dark clouds pass over it when worked up (uFlare), and it
// blanches pale when stressed or ill (uPale).
//
// The arms are posed on the GPU: each arm vertex carries which arm it is on, how far along it (s) and its angle round
// the arm, and the vertex shader walks the arm's center line from the body out to s, bending it by the pose's
// curvature, then wraps the vertex round it. So the arms stay one smooth, unbroken surface in any pose.
// The body is one closed loft (head and mantle) with the eyeballs and the siphon rooted inside it. The skin is worked out
// per pixel (CEPH and BAR_EYE in skin.ts, the suckers here).
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group, MathUtils, Mesh, MeshDepthMaterial, MeshStandardMaterial, Quaternion, RGBADepthPacking, Sphere, Vector3, type WebGLProgramParametersWithUniforms } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { adultLength, sizeFromSeed } from "#config";
import { sample } from "#models/fish/kit";
import type { FishModel } from "#models/fish";
import type { FishUniforms } from "#models/fish/swimMaterial";
import { idleUniforms } from "#models/fish/rigs/kit";
import { blob, tube, valueNoise } from "./kit";
import { BAR_EYE, CEPH, critterSkin, illOf } from "./skin";

const sm = MathUtils.smoothstep;
const _c = new Color();
const _d = new Color();
const _v = new Vector3();
const _w = new Vector3();

const C = {
  base: 0xb0552c,
  dark: 0x5e2413,
  light: 0xd08a56,
  oral: 0xc4a0a2,
};

/** the uniforms an octopus' pet and model set on top of the usual mood ones */
export interface OctopusUniforms extends FishUniforms {
  uT: { value: number };
  /** the crawl's gait phase and how busy it is crawling (0..1) */
  uWalk: { value: number };
  uMove: { value: number };
  /** 0..1 jetting: body pitched mantle first, arms trailing */
  uSwim: { value: number };
  /** 0..1 tucked into its den (arms curled tight round the body) */
  uTuck: { value: number };
  /** 0..1 one arm (uReachArm) stretched out feeling about */
  uReach: { value: number };
  uReachArm: { value: number };
  /** the mantle swelling and falling as it breathes (and pumps a jet) */
  uBreath: { value: number };
  /** skin: faded to a sandy mottle to hide, flushed dark red, blanched pale */
  uCamo: { value: number };
  uFlush: { value: number };
  uPale: { value: number };
}

export interface OctopusModel extends FishModel {
  uniforms: OctopusUniforms;
  /** squirt a cloud of ink at this world position (it hangs there, spreads and fades) */
  ink(at: Vector3): void;
  /** the model gallery: above 0, an arm is held out feeling about */
  reachHold: number;
}

// ------------------------------------------------------------ shape (body frame: origin at the mouth, under the head)
/** the head and mantle's center line, from the mouth (v 0) up through the head and back to the mantle's tip (v 1) */
const SPINE = [
  [0, -0.012, 0.002], [0, 0.035, 0.005], [0, 0.085, 0.012], [0, 0.12, -0.016], [0, 0.146, -0.086], [0, 0.16, -0.18], [0, 0.158, -0.275],
].map(([x, y, z]) => new Vector3(x, y, z));
const RAD_T = [0, 0.17, 0.33, 0.47, 0.64, 0.82, 1];
const RAD = [0.068, 0.076, 0.073, 0.066, 0.1, 0.107, 0.072];
/** the rounded ends: both close to a point */
const capOf = (v: number) => {
  const a = 1 - Math.min(1, v / 0.13), b = 1 - Math.min(1, (1 - v) / 0.24);
  return Math.sqrt(Math.max(0, 1 - a * a)) * Math.sqrt(Math.max(0, 1 - b * b));
};
/** where the eyes and their horns sit (body frame) and which way they look */
const HEAD = new Vector3(0, 0.088, 0.018);
const eyeDir = (side: number) => new Vector3(side * 0.84, 0.42, 0.34).normalize();
/** the mantle's middle (it swells about this point as it breathes) */
export const MANTLE = new Vector3(0, 0.155, -0.15);
/** the body turns about this point when it jets (mantle first) */
const PIVOT = new Vector3(0, 0.1, 0.0);
/** how far the arms reach and their crown */
const ARM_L = 0.46;
const ARMS = 8;
const CROWN_R = 0.034;
const CROWN_Y = 0.018;
/** arm tip to arm tip with the arms held out: what an octopus is measured across */
const SPAN = 2 * (CROWN_R + ARM_L);
/** arms start a little before s = 0 (inside the body), where their root closes to a rounded point, and run a little
 *  past s = 1, where the tip closes the same way */
const S0 = -0.07;
const S1 = 0.012;
const armR = (s: number) => {
  const r = 0.0032 + 0.0345 * Math.pow(1 - MathUtils.clamp(s, 0, 1), 1.25);
  return s < 0 ? r * Math.sqrt(Math.max(0, 1 - (s / S0) ** 2)) : s > 1 ? r * Math.sqrt(Math.max(0, 1 - ((s - 1) / S1) ** 2)) : r;
};
/** the web: a little way out the arms broaden sideways, so neighbors overlap into one membrane */
const webW = (s: number) => 1 + 0.75 * sm(s, 0, 0.14) * (1 - sm(s, 0.17, 0.36));
/** each arm's direction round the crown (0 = straight ahead, + toward +x): the first pair straddles the front */
const armTheta = (i: number) => (i < 4 ? 1 : -1) * (0.39 + (i % 4) * 0.785);

// ------------------------------------------------------------ painting
/** the broad clouds of light and dark (the fine pattern is the shader's) */
function skin(x: number, y: number, z: number, out: Color) {
  out.setHex(C.base);
  const big = valueNoise(x * 15 + 3.1, y * 15, z * 15, 11), small = valueNoise(x * 36, y * 36 + 7.3, z * 36, 23);
  out.lerp(_d.setHex(C.dark), sm(big, 0.45, 0.8) * 0.6 + sm(small, 0.6, 0.85) * 0.2);
  out.lerp(_d.setHex(C.light), (1 - sm(big, 0.1, 0.35)) * 0.5);
  return out;
}
/** where the skin stands up in soft points when it hides */
const mottle = (x: number, y: number, z: number) => 0.65 * valueNoise(x * 30, y * 30, z * 30, 41) + 0.35 * valueNoise(x * 70, y * 70, z * 70, 43);

// ------------------------------------------------------------ geometry
interface Part {
  pos: number[];
  nrm: number[];
  col: number[];
  /** arm index (or -1 for the body), s, angle round the arm */
  arm: number[];
  /** body v (or 0 on the arms), mottle, how much of its own color it keeps whatever its mood (suckers) */
  info: number[];
  /** what it is made of (skin.ts) */
  skin: number[];
  /** the suckers: how many there are up to here, how far across the arm (in arm radii), how clearly they show */
  suck: number[];
  idx: number[];
}
const newPart = (): Part => ({ pos: [], nrm: [], col: [], arm: [], info: [], skin: [], suck: [], idx: [] });

function toGeometry(p: Part) {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(p.pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(p.nrm, 3));
  g.setAttribute("color", new Float32BufferAttribute(p.col, 3));
  g.setAttribute("aArm", new Float32BufferAttribute(p.arm, 3));
  g.setAttribute("aInfo", new Float32BufferAttribute(p.info, 3));
  g.setAttribute("aSkin", new Float32BufferAttribute(p.skin, 4));
  g.setAttribute("aSuck", new Float32BufferAttribute(p.suck, 3));
  g.setIndex(p.idx);
  return g;
}

/** grid indices (rows × cols quads); the ring wraps */
function gridIndex(p: Part, base: number, rows: number, cols: number, wrap: boolean) {
  const per = wrap ? cols : cols + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = base + i * per + j, b = base + i * per + ((j + 1) % per), c = a + per, d = b + per;
      p.idx.push(a, c, b, b, c, d);
    }
  }
}

/** head and mantle: one closed loft round the spine, with the eye turrets and their horns pushed out of it */
function bodyLoft() {
  const p = newPart();
  const spine = new CatmullRomCurve3(SPINE);
  const R = 110, S = 64;
  // the domes the eyes sit on, the little horn of skin above each, and a few soft points along the back
  const swells = [1, -1].flatMap((s) => [
    { at: HEAD.clone().addScaledVector(eyeDir(s), 0.075), r: 0.031, h: 0.026 },
    { at: HEAD.clone().addScaledVector(new Vector3(s * 0.62, 0.78, 0.06).normalize(), 0.1), r: 0.0085, h: 0.016 },
    { at: new Vector3(s * 0.055, 0.236, -0.12), r: 0.009, h: 0.006 }, { at: new Vector3(s * 0.06, 0.248, -0.215), r: 0.009, h: 0.006 },
  ]);
  const X = new Vector3(1, 0, 0), T = new Vector3(), F = new Vector3(), n = new Vector3();
  for (let i = 0; i <= R; i++) {
    const v = i / R;
    const c = spine.getPointAt(v);
    spine.getTangentAt(v, T);
    F.crossVectors(X, T).normalize();
    const r = sample(RAD, RAD_T, v) * capOf(v);
    for (let j = 0; j < S; j++) {
      const a = (j / S) * Math.PI * 2;
      n.copy(F).multiplyScalar(Math.cos(a)).addScaledVector(X, Math.sin(a) * 1.04);
      _v.copy(c).addScaledVector(n, r);
      let push = 0;
      for (const e of swells) push += e.h * Math.exp(-_v.distanceToSquared(e.at) / e.r ** 2);
      _v.addScaledVector(n, push);
      p.pos.push(_v.x, _v.y, _v.z);
      p.nrm.push(n.x, n.y, n.z);
      skin(_v.x, _v.y, _v.z, _c);
      // the crown, where the arms join, melts into the arms' plain color; the underside of the head is paler
      _c.lerp(_d.setHex(C.base), (1 - sm(v, 0.06, 0.24)) * 0.95);
      _c.lerp(_d.setHex(C.oral), (1 - sm(v, 0.0, 0.1)) * 0.5);
      // a faint darker line where the mantle opens, low on the sides behind the head
      _c.multiplyScalar(1 - 0.18 * Math.exp(-(((v - 0.5) / 0.02) ** 2)) * sm(-_v.y + c.y + r * 0.3, -0.02, 0.03));
      p.col.push(_c.r, _c.g, _c.b);
      p.arm.push(-1, 0, 0);
      p.skin.push(0.6 * (1 - sm(v, 0, 0.1)), 0, 0, CEPH);
      p.suck.push(0, 0, 0);
      p.info.push(v, mottle(_v.x, _v.y, _v.z), 0);
    }
  }
  gridIndex(p, 0, R, S, true);
  p.idx.reverse(); // (its rings run the other way round than an arm's)
  const g = toGeometry(p);
  g.computeVertexNormals();
  return g;
}

/** a body part made by the kit (eyeballs, siphon), given the body's extra attributes */
function bodyPart(g: BufferGeometry, v: number, kind: number, of: (p: Vector3) => [number, number] = () => [0, 0]) {
  const pos = g.getAttribute("position"), n = pos.count, arm = new Float32Array(n * 3), info = new Float32Array(n * 3), aSkin = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    arm[i * 3] = -1;
    _v.fromBufferAttribute(pos, i);
    info.set([v, mottle(_v.x, _v.y, _v.z), 0], i * 3);
    aSkin.set([...of(_v), 0, kind], i * 4);
  }
  g.setAttribute("aArm", new BufferAttribute(arm, 3));
  g.setAttribute("aInfo", new BufferAttribute(info, 3));
  g.setAttribute("aSkin", new BufferAttribute(aSkin, 4));
  g.setAttribute("aSuck", new BufferAttribute(new Float32Array(n * 3), 3));
  g.deleteAttribute("uv");
  return g;
}

/** an eyeball, sunk in its dome (its iris and bar of a pupil are the shader's: BAR_EYE) */
function eyeball(side: number) {
  const dir = eyeDir(side), up = new Vector3(0, 1, 0).addScaledVector(dir, -dir.y).normalize(), across = new Vector3().crossVectors(up, dir);
  const c = HEAD.clone().addScaledVector(dir, 0.0765), r = 0.0275;
  const g = blob([c.x, c.y, c.z], [r, r, r], (x, y, z, o) => { skin(c.x + x * r, c.y + y * r, c.z + z * r, o); }, [0, 0, 0], [30, 22]);
  return bodyPart(g, 0.33, BAR_EYE, (p) => {
    p.sub(c).divideScalar(r);
    // (the far side of the ball counts as further out, so it never shows a second pupil)
    const k = p.dot(dir) < 0 ? 3 : 1;
    return [p.dot(across) * k, p.dot(up) * k];
  });
}

/** the siphon: a short soft funnel on the right side under the mantle's edge, rooted inside the head */
function siphon() {
  const end = new Vector3(0.092, 0.05, 0.0), dir = new Vector3(0.02, -0.006, 0.012).normalize(), r1 = 0.0085;
  const flesh = _d.setHex(C.base).clone().lerp(new Color(C.oral), 0.25).getHex();
  const [g, tip] = tube([[0.03, 0.065, -0.03], [0.072, 0.056, -0.012], [end.x, end.y, end.z]], 0.013, r1, flesh, 12);
  // a dark opening at its tip
  const t = bodyPart(tip, 0.4, CEPH);
  const col = t.getAttribute("color"), pos = t.getAttribute("position");
  for (let i = 0; i < col.count; i++) {
    _v.fromBufferAttribute(pos, i).sub(end);
    const k = sm(_v.dot(dir) / r1, 0.5, 0.75);
    col.setXYZ(i, MathUtils.lerp(col.getX(i), 0.16, k), MathUtils.lerp(col.getY(i), 0.06, k), MathUtils.lerp(col.getZ(i), 0.04, k));
  }
  return [bodyPart(g, 0.4, CEPH), t];
}

/** number of suckers from the root to s (they get smaller and closer toward the tip) */
function suckerCount(steps = 400) {
  const n = new Float32Array(steps + 1);
  for (let i = 1; i <= steps; i++) {
    const s = (i - 0.5) / steps;
    n[i] = n[i - 1] + ARM_L / steps / (armR(s) * 1.45);
  }
  return (s: number) => {
    const f = MathUtils.clamp(s, 0, 1) * steps, i = Math.floor(f);
    return i >= steps ? n[steps] : MathUtils.lerp(n[i], n[i + 1], f - i);
  };
}

/** the eight arms. Their real shape is made in the vertex shader; `position` holds them laid out straight (bounds). */
function arms() {
  const p = newPart();
  const ALONG = 100, AROUND = 26;
  const count = suckerCount();
  for (let k = 0; k < ARMS; k++) {
    const th = armTheta(k);
    const hx = Math.sin(th), hz = Math.cos(th);
    const base = p.pos.length / 3;
    for (let i = 0; i <= ALONG; i++) {
      // a few extra rows at the closed root and the closed tip, evenly along the arm between
      const s = i < 6 ? S0 * (1 - i / 6) : i > ALONG - 3 ? 1 + (S1 * (i - (ALONG - 3))) / 3 : (i - 6) / (ALONG - 9);
      const r = armR(s), sc = Math.max(0, s);
      const n = count(sc);
      for (let j = 0; j <= AROUND; j++) {
        // angle round the arm (0 = the top, π = the suckers): vertices crowd round the sucker side
        const x = (j / AROUND) * 2 - 1;
        const a = Math.PI + Math.PI * (0.3 * x + 0.7 * x * x * x);
        const rad = CROWN_R + Math.max(0, s) * ARM_L;
        p.pos.push(hx * rad + Math.sin(a) * r * hz, CROWN_Y + Math.cos(a) * r, hz * rad - Math.sin(a) * r * hx);
        p.nrm.push(Math.sin(a) * hz, Math.cos(a), -Math.sin(a) * hx);
        // the top: the body's mottled skin (plain where it melts into the crown); underneath, pale with suckers
        const ox = k * 3.1 + Math.cos(a) * 0.04, oy = sc * ARM_L, oz = Math.sin(a) * 0.04;
        skin(ox, oy, oz, _c);
        _c.lerp(_d.setHex(C.base), (1 - sm(sc, 0.05, 0.34)) * 0.95);
        const oral = 1 - sm(Math.abs(a - Math.PI), 0.55, 1.1);
        _c.lerp(_d.setHex(C.oral), oral * 0.85);
        p.col.push(_c.r, _c.g, _c.b);
        p.arm.push(k, s, a);
        // two staggered rows of suckers, drawn per pixel, fading out where they get too small to see
        p.suck.push(n, Math.sin(a) * webW(sc), Math.cos(a) < 0.1 ? sm(sc, -0.01, 0.03) * (1 - sm(sc, 0.86, 0.98)) : 0);
        p.skin.push(oral * 0.85, 0, 0, CEPH);
        p.info.push(0, mottle(ox * 0.3, oy, oz), oral * 0.35);
      }
    }
    gridIndex(p, base, ALONG, AROUND, false);
  }
  return toGeometry(p);
}

// ------------------------------------------------------------ material
type Shader = Pick<WebGLProgramParametersWithUniforms, "uniforms" | "vertexShader">;
/** the arms' pose and the breathing, all in the vertex shader (shared with the one that draws its shadow) */
function pose(sh: Shader, u: OctopusUniforms) {
  Object.assign(sh.uniforms, {
    uT: u.uT, uWalk: u.uWalk, uMove: u.uMove, uSwim: u.uSwim, uTuck: u.uTuck, uReach: u.uReach, uReachArm: u.uReachArm,
    uBreath: u.uBreath, uCamo: u.uCamo, uFlush: u.uFlush, uPale: u.uPale, uClamp: u.uClamp, uFlare: u.uFlare,
  });
  sh.vertexShader = sh.vertexShader
    .replace(
      "#include <common>",
      `#include <common>
      uniform float uT; uniform float uWalk; uniform float uMove; uniform float uSwim; uniform float uTuck; uniform float uReach; uniform float uReachArm;
      uniform float uBreath; uniform float uCamo; uniform float uFlush; uniform float uPale; uniform float uClamp; uniform float uFlare;
      attribute vec3 aArm, aInfo;
      const float ARM_L = ${ARM_L.toFixed(3)};
      const float S0 = ${S0.toFixed(3)};
      float armR(float s) {
        float r = 0.0032 + 0.0345 * pow(1.0 - clamp(s, 0.0, 1.0), 1.25);
        float e = (s - 1.0) / ${S1.toFixed(3)};
        return s < 0.0 ? r * sqrt(max(0.0, 1.0 - (s / S0) * (s / S0))) : s > 1.0 ? r * sqrt(max(0.0, 1.0 - e * e)) : r;
      }
      // jetting, it turns round and goes mantle first, eyes still up, leveled out with its arms behind it
      vec3 octoDir(vec3 n) {
        float c = cos(uSwim * 3.1416), s = sin(uSwim * 3.1416);
        n = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
        c = cos(uSwim * 0.3), s = sin(uSwim * 0.3);
        return vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c);
      }
      // the body's pose: lifted off the sand on its arms (less when tucked in)
      vec3 octoBody(vec3 p) {
        float lift = mix(0.05 - 0.025 * uTuck + 0.006 * sin(uWalk * 2.0) * uMove, 0.0, uSwim);
        return octoDir(p - vec3(${PIVOT.x.toFixed(3)}, ${PIVOT.y.toFixed(3)}, ${PIVOT.z.toFixed(3)})) + vec3(${PIVOT.x.toFixed(3)}, ${PIVOT.y.toFixed(3)}, ${PIVOT.z.toFixed(3)}) + vec3(0.0, lift, 0.0);
      }
      // how much an arm bends at sg (radians per unit length): kp toward its top side, ky to its right
      void armBend(float i, float sg, float reach, out float kp, out float ky) {
        float ph = i * 2.399;
        float wave = sin(sg * 7.0 - uT * 0.7 + ph) * (2.6 + 1.5 * uMove) + sin(uWalk + ph * 1.7 - sg * 5.0) * 3.5 * uMove + 1.2 * sin(ph * 3.1);
        float tuck = uTuck * (1.0 - uSwim);
        // crawling or resting: down onto the sand near the root, flat along it, the tip curled up
        float coil = (30.0 - 12.0 * uMove + 8.0 * sin(uT * 0.37 + ph)) * pow(sg, 3.0) * (1.0 - 0.6 * uClamp) * (1.0 - tuck);
        float way = sin(ph * 5.3) < 0.0 ? -1.0 : 1.0;
        float kpc = 8.0 * (1.0 - smoothstep(0.08, 0.3, sg))
          + coil * 0.35
          + tuck * 2.5 * smoothstep(0.3, 0.9, sg);
        // tucked in: each arm sweeps round the body along the sand, its tip coiled
        float kyc = wave * smoothstep(0.08, 0.5, sg) * (1.0 - 0.75 * tuck) * (1.0 - 0.6 * uClamp) + coil * 0.85 * way
          + tuck * way * (7.0 * smoothstep(0.05, 0.35, sg) + 22.0 * pow(sg, 3.0));
        // one arm feeling about: stretched out ahead and a little up, its tip searching
        kpc = mix(kpc, -2.6 + 4.0 * smoothstep(0.7, 1.0, sg) + sin(uT * 2.1 - sg * 6.0) * 2.5 * sg, reach);
        kyc = mix(kyc, sin(uT * 1.7 - sg * 7.0) * 3.0 * sg, reach);
        // jetting: trailing straight back, a ripple running down each
        float kys = sin(sg * 9.0 - uT * 11.0 + ph) * 1.6 * sg;
        kp = mix(kpc, 0.3 * sin(sg * 7.0 - uT * 9.0 + ph * 2.0), uSwim);
        ky = mix(kyc, kys, uSwim);
      }
      // walk arm i's center line out to s and wrap the vertex round it (body frame)
      void octoArm(vec3 A, out vec3 P, out vec3 N) {
        float i = A.x, s = A.y, a = A.z;
        float reach = uReach * (1.0 - step(0.5, abs(i - uReachArm))) * (1.0 - uSwim);
        float th = (i < 3.5 ? 1.0 : -1.0) * (0.39 + mod(i, 4.0) * 0.785);
        float ph = i * 2.399;
        // the gait: each arm swings forward (lifted) and back (pressed down) in turn
        float g = uWalk + ph;
        th += sin(g) * 0.26 * uMove * (1.0 - uSwim) + reach * (0.0 - th) * 0.35;
        float beta = mix(0.95 - 0.4 * max(0.0, cos(g)) * uMove + 0.2 * uTuck - 0.3 * uClamp, -0.45, reach);
        vec3 h = vec3(sin(th), 0.0, cos(th));
        vec3 T = normalize(h * cos(beta) - vec3(0.0, sin(beta), 0.0));
        // jetting: all the arms point back past the mouth, opposite the mantle, close together
        T = normalize(mix(T, normalize(vec3(0.0, -0.55, 0.83) + h * 0.18), uSwim));
        // the frame along the arm: U its top (away from the suckers), Sd its right side
        vec3 U = normalize(cross(T, vec3(cos(th), 0.0, -sin(th))));
        vec3 Sd = cross(U, T);
        P = vec3(0.0, ${CROWN_Y.toFixed(3)}, 0.0) + h * ${CROWN_R.toFixed(3)};
        if (s <= 0.0) {
          P += T * s * ARM_L;
        } else {
          const int N_STEPS = 14;
          float ds = s * ARM_L / float(N_STEPS);
          for (int k = 0; k < N_STEPS; k++) {
            float sg = (float(k) + 0.5) / float(N_STEPS) * s;
            float kp, ky;
            armBend(i, sg, reach, kp, ky);
            vec3 T2 = normalize(T + (U * kp + Sd * ky) * ds);
            P += (T + T2) * 0.5 * ds;
            U = normalize(U - T2 * dot(U, T2));
            T = T2;
            Sd = cross(U, T);
          }
        }
        // the cross-section: round, a little flattened, broad at the root (the web); suckers stand out a little
        float web = 1.0 + 0.75 * smoothstep(0.0, 0.14, s) * (1.0 - smoothstep(0.17, 0.36, s));
        float r = armR(s) * (1.0 - 0.15 * uSwim);
        vec3 off = U * cos(a) * 0.86 + Sd * sin(a) * web;
        P += off * r;
        N = normalize(U * cos(a) / 0.86 + Sd * sin(a) / web);
        // raised papillae when it camouflages (on top)
        P += N * smoothstep(0.62, 0.85, aInfo.y) * uCamo * 0.005 * max(0.0, cos(a));
      }
      // any vertex, posed: where it is and which way it faces
      void octoPose(out vec3 P, out vec3 N) {
        if (aArm.x > -0.5) {
          octoArm(aArm, P, N);
        } else {
          P = position;
          N = normal;
          // the mantle swells and falls as it breathes
          float w = smoothstep(0.42, 0.62, aInfo.x);
          P = mix(P, vec3(${MANTLE.x.toFixed(3)}, ${MANTLE.y.toFixed(3)}, ${MANTLE.z.toFixed(3)}) + (P - vec3(${MANTLE.x.toFixed(3)}, ${MANTLE.y.toFixed(3)}, ${MANTLE.z.toFixed(3)})) * (1.0 + uBreath), w);
          P += N * smoothstep(0.6, 0.85, aInfo.y) * uCamo * 0.008 * (1.0 - aInfo.z);
        }
        P = octoBody(P);
        N = octoDir(N);
        // on the sand, nothing sinks into it
        float r = aArm.x > -0.5 ? armR(aArm.y) * 0.8 : 0.003;
        P.y = max(P.y, mix(r, -10.0, uSwim));
      }`,
    );
}

function octopusMaterial(u: OctopusUniforms, seed: number) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, transparent: false });
  const moved = new Vector3((seed % 13) * 1.7, (seed % 7) * 2.3, (seed % 11) * 1.1), mark = new Color(0xffffff);
  m.onBeforeCompile = (sh) => {
    pose(sh, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aSuck; varying vec3 vSuck;")
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        vec3 oPos;
        octoPose(oPos, objectNormal);
        vSuck = aSuck;
        {
          // the skin's mood (suckers keep more of their own color; hiding is the skin shader's)
          vec3 col = vColor.rgb;
          float l = dot(col, vec3(0.3, 0.59, 0.11));
          vec3 c2 = mix(col, vec3(0.2, 0.025, 0.014) * (0.7 + 2.0 * l), uFlush * 0.85);
          float along = aArm.x > -0.5 ? 0.18 + max(aArm.y, 0.0) : 0.3 - aInfo.x * 0.3;
          c2 *= 1.0 - 0.45 * uFlare * smoothstep(0.55, 1.0, sin(along * 26.0 - uT * 7.0));
          c2 = mix(c2, vec3(0.8, 0.7, 0.62) * (0.75 + 0.8 * l), uPale * 0.75);
          vColor.rgb = mix(c2, col, aInfo.z);
        }`,
      )
      .replace("#include <begin_vertex>", "vec3 transformed = oPos;");
    critterSkin(sh, [CEPH, BAR_EYE], mark, [0, 1], moved, undefined, illOf(m));
    sh.vertexShader = sh.vertexShader.replace("vSkin = aSkin;", "vSkin = vec4(aSkin.xy, uCamo, aSkin.w);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSuck;")
      .replace("float roughnessFactor = crRough;", `
      if (vSuck.z > 0.004) {
        // the suckers: two staggered rows of soft cups, each a pale rim round a dark hollow
        for (int row = -1; row < 2; row += 2) {
          float ph = vSuck.x + (row > 0 ? 0.5 : 0.0), d = length(vec2((ph - floor(ph + 0.5)) * 1.45, vSuck.y - float(row) * 0.47)) / 0.52, e = fwidth(vSuck.y) * 1.2;
          float cup = (1.0 - smoothstep(0.88 - e, 0.98 + e, d)) * vSuck.z;
          vec3 c = mix(vec3(0.56, 0.38, 0.31), vec3(0.84, 0.72, 0.6), smoothstep(0.98, 0.7, d));
          c = mix(c, vec3(0.62, 0.44, 0.37), smoothstep(0.6, 0.46, d));
          c = mix(c, vec3(0.3, 0.16, 0.13), smoothstep(0.3 + e, 0.18, d));
          diffuseColor.rgb = mix(diffuseColor.rgb, c, cup);
          crTall = mix(crTall, 0.003 * smoothstep(1.05, 0.6, d) * smoothstep(0.0, 0.7, d), cup);
          crRough = mix(crRough, 0.36, cup);
        }
      }
      float roughnessFactor = crRough;`);
  };
  m.customProgramCacheKey = () => "octopusSkin";
  return m;
}
/** draws its shadow, in the same pose */
function octopusShade(u: OctopusUniforms) {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    pose(sh, u);
    sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "vec3 transformed, oN; octoPose(transformed, oN);");
  };
  m.customProgramCacheKey = () => "octopusShade";
  return m;
}

// ------------------------------------------------------------ ink
let inkGeo: BufferGeometry | null = null;
function inkCloud() {
  if (!inkGeo) inkGeo = inkShape();
  const mat = new MeshStandardMaterial({ color: 0x1c1411, roughness: 1, metalness: 0, transparent: true, opacity: 0, depthWrite: false });
  // soft, smoky edges: each puff fades out where it is seen edge-on
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      "#include <normal_fragment_maps>\n  diffuseColor.a *= pow(abs(dot(normal, normalize(vViewPosition))), 2.2);",
    );
  };
  mat.customProgramCacheKey = () => "octopusInk";
  const mesh = new Mesh(inkGeo, mat);
  mesh.visible = false;
  mesh.renderOrder = 2;
  mesh.userData.ownMaterial = true; // freed by releaseFish (the shape is shared)
  return mesh;
}
function inkShape() {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, r = i === 0 ? 0 : 0.04 + 0.025 * (i % 4);
    const g = blob([Math.cos(a) * r, (i % 5) * 0.022 - 0.03, Math.sin(a) * r], [0.05 + 0.02 * (i % 3), 0.045, 0.055], 0x1a1210, [0, a, 0], [10, 8]);
    g.deleteAttribute("color");
    parts.push(g.index ? g.toNonIndexed() : g);
  }
  return mergeGeometries(parts, false)!;
}

// ------------------------------------------------------------ the model
let cached: BufferGeometry | null = null;
function geometry() {
  if (cached) return cached;
  const parts = [bodyLoft(), eyeball(1), eyeball(-1), ...siphon(), arms()];
  for (const g of parts) for (const k of Object.keys(g.attributes)) if (!["position", "normal", "color", "aArm", "aInfo", "aSkin", "aSuck"].includes(k)) g.deleteAttribute(k);
  cached = mergeGeometries(parts, false)!;
  // the arms are posed in the shader: bounds that hold any pose
  cached.boundingSphere = new Sphere(new Vector3(0, 0.15, 0), 0.75);
  return cached;
}

export function buildOctopus(seed = 0): OctopusModel {
  const u = (v = 0) => ({ value: v });
  const uniforms: OctopusUniforms = {
    ...idleUniforms(),
    uT: u(Math.random() * 20), uWalk: u(Math.random() * 10), uMove: u(), uSwim: u(), uTuck: u(), uReach: u(), uReachArm: u(),
    uBreath: u(), uCamo: u(), uFlush: u(), uPale: u(),
  };
  const material = octopusMaterial(uniforms, seed), shade = octopusShade(uniforms);
  material.addEventListener("dispose", () => shade.dispose());
  const root = new Group();
  const body = new Group();
  root.add(body);
  // every octopus shares one geometry (built once; posed in its own material's shader)
  const mesh = new Mesh(geometry(), material);
  mesh.customDepthMaterial = shade;
  body.add(mesh);
  const cloud = inkCloud();
  root.add(cloud);

  let t = uniforms.uT.value, breath = Math.random() * 6, inkT = -1, swimS = 0;
  const inkAt = new Vector3(), q = new Quaternion();
  let reachT = 3 + Math.random() * 6, reachOn = 0;
  const animate = (dt: number, move: number, swim: number, tuck = 0) => {
    t += dt;
    const sick = uniforms.uClamp.value, keen = uniforms.uFlare.value;
    uniforms.uT.value = t;
    uniforms.uWalk.value += dt * (0.8 + 5.5 * move) * (1 - 0.5 * sick);
    uniforms.uMove.value = MathUtils.damp(uniforms.uMove.value, move, 6, dt || 1);
    swimS = MathUtils.damp(swimS, swim, swim > swimS ? 7 : 3, dt || 1);
    uniforms.uSwim.value = swimS;
    uniforms.uTuck.value = MathUtils.damp(uniforms.uTuck.value, tuck, 1.5, dt || 1);
    // breathing: slow and soft at rest, quick and deep while it pumps jets or is worked up
    breath += dt * (2.2 + 6 * swimS + 2 * keen);
    uniforms.uBreath.value = Math.sin(breath) * (0.035 + 0.08 * swimS + 0.02 * keen) * (1 - 0.4 * sick);
    // now and then one arm stretches out to feel about (not while it jets, hides or is unwell)
    reachT -= dt;
    if (reachT <= 0) {
      reachOn = reachOn > 0 ? 0 : 1;
      reachT = reachOn ? 2 + Math.random() * 3 : 4 + Math.random() * 8;
      // mostly one of the front pair, now and then any arm
      if (reachOn) uniforms.uReachArm.value = Math.random() < 0.7 ? (Math.random() < 0.5 ? 0 : 4) : Math.floor(Math.random() * ARMS);
    }
    const canReach = Math.max(reachOn, model.reachHold) * (1 - swimS) * (1 - uniforms.uTuck.value) * (1 - sick);
    uniforms.uReach.value = MathUtils.damp(uniforms.uReach.value, canReach, 2, dt || 1);
    // the ink: hangs where it was squirted, spreading and fading over a few seconds
    if (inkT >= 0) {
      inkT += dt;
      const k = inkT / 6;
      if (k >= 1) {
        inkT = -1;
        cloud.visible = false;
      } else {
        inkAt.y += dt * 0.04;
        root.updateWorldMatrix(true, false);
        cloud.position.copy(inkAt);
        root.worldToLocal(cloud.position);
        root.getWorldQuaternion(q);
        cloud.quaternion.copy(q).invert();
        cloud.scale.setScalar(0.5 + 2.2 * Math.sqrt(k));
        (cloud.material as MeshStandardMaterial).opacity = 0.7 * (1 - sm(k, 0.1, 1)) * sm(k, 0, 0.03);
      }
    }
  };
  const ink = (at: Vector3) => {
    inkAt.copy(at);
    inkT = 0;
    cloud.visible = true;
  };

  const s = (adultLength("octopus") / SPAN) * sizeFromSeed(seed);
  root.scale.setScalar(s);
  const model: OctopusModel = {
    root,
    body,
    material,
    uniforms,
    length: 0.62 * s,
    total: SPAN * s,
    noseZ: 0.16 * s,
    radius: 0.5 * s,
    up: 0.33 * s,
    down: 0,
    frame: { y: 0.13, z: 0, r: 0.36 },
    animate,
    ink,
    reachHold: 0,
  };
  animate(0, 0, 0, 0);
  return model;
}
