// Peacock flounder (Bothus lunatus), after photos: a flatfish that lies on its blind (right) side, so the model is a
// flat oval disc with the eyed side on top. Both eyes sit on top of the head on raised sockets, set wide apart (wider
// in males) and swiveling on their own; a fringe of dorsal and anal fin rays runs all the way round the edge, and a
// rounded tail fan closes it off. The sandy brown top is mottled darker and lighter and covered in bright blue rings
// and dots, with dark blotches along the midline; the underside is plain white. The top-side pectoral fin lies back
// along the body; a male's is very long, and he raises it like a flag when he is worked up.
//
// It swims by rippling: waves run head to tail along the fin fringe (slowly when it creeps, fast when it glides) and
// the whole body undulates up and down. While it lies still its colors fade toward the sand (uCamo, set by the pet).
//
// The body is one closed loft (top and bottom sheets meeting at a thin rim); the fins are ribbons rooted inside it.
// Everything shares one material whose vertex shader ripples the fins and bends the body (see flounderMaterial).
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, MathUtils, Mesh, MeshStandardMaterial } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SPECIES, seedSex } from "#config";
import { blob, combine, valueNoise } from "#models/critters/kit";
import { rng } from "#models/geo";
import type { FishModel } from "..";
import type { FishUniforms } from "#models/fish/swimMaterial";
import { idleUniforms, rigModel } from "./kit";

const sm = MathUtils.smoothstep;
const _c = new Color();
const _d = new Color();

const C = {
  base: 0xa58d69,
  dark: 0x6c5840,
  light: 0xcbb690,
  blotch: 0x4a3828,
  ring: 0x42aae6,
  dot: 0x68c4f0,
  edge: 0x5c4935,
  belly: 0xebe5da,
  throat: 0xe6d4cc,
  mouth: 0x2a1e16,
  pupil: 0x0b0908,
  iris: 0x9c7c3a,
  /** the sand its colors fade toward while it lies still */
  sand: 0xb9a783,
};

/** the uniforms a flounder's pet sets on top of the usual mood ones */
export interface FlounderUniforms extends FishUniforms {
  /** 0..1 how far its colors have faded to match the sand */
  uCamo: { value: number };
  uRipP: { value: number };
  uRip: { value: number };
  uWaveP: { value: number };
  uSwim: { value: number };
}

// ------------------------------------------------------------ the body's shape (u: 0 tail base → 1 snout)
const L = 0.8;
const ZT = -0.32;
const zOf = (u: number) => ZT + u * L;
/** widest a little in front of the middle */
const P = Math.log(0.5) / Math.log(0.55);
const shape = (u: number) => Math.sin(Math.PI * Math.pow(MathUtils.clamp(u, 0, 1), P));
/** both ends of the loft close to a point (the tail end under the tail fin's root) */
const tailEase = (u: number) => Math.min(1, Math.sqrt(Math.max(0, u) / 0.02));
const peduncle = (u: number) => 1 - sm(u, 0, 0.18);
/** half-width of the disc (across, x) */
const halfW = (u: number) => (0.27 * Math.pow(shape(u), 0.75) + 0.045 * peduncle(u)) * tailEase(u);
/** height of the top dome along the midline: a little higher over the head */
const topH = (u: number) => {
  const s = shape(u);
  return (0.058 * Math.pow(s, 0.9) + 0.016 * peduncle(u) + 0.012 * Math.exp(-(((u - 0.8) / 0.09) ** 2)) * s) * tailEase(u);
};
/** depth of the flatter underside */
const botH = (u: number) => (0.026 * Math.pow(shape(u), 0.9) + 0.012 * peduncle(u)) * tailEase(u);
/** across the disc (q -1..1, dorsal edge -x to belly edge +x) the surface thins to the rim */
const across = (q: number) => Math.pow(Math.max(0, 1 - q * q), 0.6);
/** height of the top surface at (u, q) */
const topAt = (u: number, q: number) => topH(u) * across(q);

// ------------------------------------------------------------ the pattern
interface Spot { x: number; z: number; r: number }

/** Blue rings and dots, scattered without touching (from the pet's seed, so each one is its own), clear of the eyes. */
function scatter(seed: number, eyes: Spot[]) {
  const rand = rng(seed * 7919 + 17);
  const rings: Spot[] = [], dots: Spot[] = [];
  const clear = (x: number, z: number, r: number, gap: number) =>
    [...rings, ...dots].every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r + gap) && eyes.every((e) => Math.hypot(e.x - x, e.z - z) > e.r + r + 0.02);
  for (let i = 0; i < 500 && rings.length < 40; i++) {
    const u = 0.1 + rand() * 0.8, q = (rand() * 2 - 1) * 0.82;
    const x = q * halfW(u), z = zOf(u);
    const r = 0.017 + rand() * 0.02 * (0.5 + shape(u) * 0.5);
    if (Math.abs(x) + r > halfW(u) * 0.9 || !clear(x, z, r, 0.012)) continue;
    rings.push({ x, z, r });
  }
  for (let i = 0; i < 600 && dots.length < 55; i++) {
    const u = 0.06 + rand() * 0.9, q = (rand() * 2 - 1) * 0.9;
    const x = q * halfW(u), z = zOf(u);
    const r = 0.008 + rand() * 0.005;
    if (Math.abs(x) + r > halfW(u) * 0.95 || !clear(x, z, r, 0.012)) continue;
    dots.push({ x, z, r });
  }
  return { rings, dots };
}

/** the eyed side's colors at a point seen from above (also the fins', which carry on the same mottling) */
function topColor(x: number, z: number, sd: number, rings: Spot[], dots: Spot[], out: Color) {
  out.setHex(C.base);
  // soft mottling, big and small: the peaks of smooth noise, so the patches are round
  const big = valueNoise(x * 6 + 3.1, z * 6, 0.5, sd);
  const small = valueNoise(x * 15, z * 15 + 7.3, 1.5, sd + 3);
  out.lerp(_d.setHex(C.dark), Math.min(1, sm(big, 0.45, 0.75) * 0.7 + sm(small, 0.55, 0.8) * 0.45));
  out.lerp(_d.setHex(C.light), sm(small, 0.35, 0.12) * 0.45);
  // the dark blotches along the midline: a big one mid body, a smaller one toward the tail
  for (const [bz, br] of [[zOf(0.5), 0.06], [zOf(0.26), 0.042]]) out.lerp(_d.setHex(C.blotch), (1 - sm(Math.hypot(x, z - bz), br * 0.45, br)) * 0.7);
  // blue rings (a little darker inside) and dots; each stroke at least as wide as the vertex spacing
  for (const o of rings) {
    const d = Math.hypot(x - o.x, z - o.z);
    if (d > o.r + 0.012) continue;
    out.lerp(_d.setHex(C.dark), (1 - sm(d, o.r * 0.55, o.r - 0.004)) * 0.25);
    out.lerp(_d.setHex(C.ring), 1 - sm(Math.abs(d - o.r), 0.003, 0.0078));
  }
  for (const o of dots) {
    const d = Math.hypot(x - o.x, z - o.z);
    if (d < o.r + 0.006) out.lerp(_d.setHex(C.dot), 1 - sm(d, o.r * 0.5, o.r + 0.004));
  }
  return out;
}

// ------------------------------------------------------------ geometry
/** an indexed geometry from a grid of vertices, split along each quad's better-matching diagonal (see seahorse.ts) */
function gridGeometry(pos: number[], col: number[], fin: number[], rows: number, cols: number, wrap: boolean) {
  const idx: number[] = [];
  const d2 = (p: number, q: number) => (col[p * 3] - col[q * 3]) ** 2 + (col[p * 3 + 1] - col[q * 3 + 1]) ** 2 + (col[p * 3 + 2] - col[q * 3 + 2]) ** 2;
  const per = wrap ? cols : cols + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * per + j, b = i * per + ((j + 1) % per), c = a + per, d = b + per;
      if (d2(a, d) + 1e-6 < d2(b, c)) idx.push(a, c, d, a, d, b);
      else idx.push(a, c, b, b, c, d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setAttribute("aFin", new Float32BufferAttribute(fin, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** the body: rings along u, each running across the top (dorsal edge → belly edge) and back along the underside */
function bodyLoft(paintTop: (x: number, z: number, out: Color) => void) {
  const R = 150, S = 60; // rows along the body; columns across each side
  const pos: number[] = [], col: number[] = [], fin: number[] = [];
  for (let i = 0; i <= R; i++) {
    const u = i / R, z = zOf(u), w = halfW(u), ht = topH(u), hb = botH(u);
    for (let j = 0; j < S * 2; j++) {
      const top = j <= S;
      const q = top ? -1 + (2 * j) / S : 1 - (2 * (j - S)) / S;
      const x = q * w, y = top ? ht * across(q) : -hb * across(q);
      pos.push(x, y, z);
      fin.push(0, 0, 0);
      if (top) paintTop(x, z, _c);
      else _c.setHex(C.belly).lerp(_d.setHex(C.throat), sm(u, 0.7, 0.95) * 0.6);
      // the small mouth: a dark slit across the very front of the snout
      if (u > 0.965) _c.lerp(_d.setHex(C.mouth), sm(u, 0.965, 0.99) * (1 - sm(Math.abs(y), 0.004, 0.012)) * 0.85);
      col.push(_c.r, _c.g, _c.b);
    }
  }
  return gridGeometry(pos, col, fin, R, S * 2, true);
}

/**
 * A fin ribbon along the body's edge (side -1 the dorsal edge, +1 the belly edge) from u0 (front) to u1 (back). Its
 * first row is buried inside the body, the second sits on the rim and the rest spread out, drooping a little toward
 * the sand. aFin carries each vertex's reach out from the rim and how far out it is, for the shader's ripple.
 */
function rimFin(side: 1 | -1, u0: number, u1: number, width: number, paintTop: (x: number, z: number, out: Color) => void) {
  const cols = Math.round(Math.abs(u1 - u0) * 170), rows = 7;
  const pos: number[] = [], col: number[] = [], fin: number[] = [];
  const raySpacing = 0.017;
  let along = 0, lastX = 0, lastZ = 0;
  for (let i = 0; i <= rows; i++) {
    along = 0;
    for (let j = 0; j <= cols; j++) {
      const a = j / cols, u = MathUtils.lerp(u0, u1, a);
      const w = halfW(u), dw = (halfW(u + 0.002) - halfW(u - 0.002)) / 0.004;
      let nx = side * L, nz = -dw;
      const nl = Math.hypot(nx, nz);
      nx /= nl; nz /= nl;
      // narrow where it starts at the head, broadest along the middle, tapering toward the tail
      const F = width * (0.15 + 0.85 * sm(a, 0, 0.2)) * (1 - 0.55 * sm(a, 0.72, 1));
      const rx = side * w, rz = zOf(u);
      if (j > 0) along += Math.hypot(rx - lastX, rz - lastZ);
      lastX = rx; lastZ = rz;
      const f = i === 0 ? 0 : (i - 1) / (rows - 1);
      const x = i === 0 ? side * w * 0.84 : rx + nx * F * f;
      const z = i === 0 ? rz : rz + nz * F * f;
      const y = i === 0 ? 0.004 : -0.012 * f * f;
      pos.push(x, y, z);
      fin.push(nx * F, nz * F, f);
      paintTop(MathUtils.clamp(x, -halfW(u), halfW(u)), z, _c);
      // fin rays: thin darker lines out from the root, plain where the fin meets the body
      const ray = 0.5 + 0.5 * Math.cos((along / raySpacing) * Math.PI * 2);
      _c.multiplyScalar(1 - 0.2 * ray * sm(f, 0.05, 0.4));
      // a darker, fine-mottled edge
      _c.lerp(_d.setHex(C.edge), sm(f, 0.7, 1) * 0.45);
      // a row of small blue spots halfway out
      const sp = Math.abs(((along / 0.075) % 1) - 0.5) * 0.075;
      const dot = Math.hypot(sp, (f - 0.5) * F);
      _c.lerp(_d.setHex(C.dot), (1 - sm(dot, 0.005, 0.011)) * sm(F, 0.03, 0.05));
      col.push(_c.r, _c.g, _c.b);
    }
  }
  return gridGeometry(pos, col, fin, rows, cols, false);
}

/** the rounded tail fan, rooted inside the narrow base of the tail */
function tailFan(paintTop: (x: number, z: number, out: Color) => void) {
  const cols = 48, rows = 7, half = 1.2, rz = ZT + 0.035;
  const pos: number[] = [], col: number[] = [], fin: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const f = i / rows;
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * 2 - 1, th = a * half;
      const R = 0.19 * (1 - 0.18 * a * a);
      const dx = Math.sin(th), dz = -Math.cos(th);
      const x = dx * R * f, z = rz + dz * R * f, y = -0.006 * f * f;
      pos.push(x, y, z);
      fin.push(dx * R, dz * R, f * 0.9);
      paintTop(x * 0.6, Math.max(z, ZT + 0.01), _c);
      const ray = 0.5 + 0.5 * Math.cos(j * Math.PI * 0.75);
      _c.multiplyScalar(1 - 0.18 * ray * sm(f, 0.1, 0.4));
      // three dark spots in a row across the middle of the fan, and a darker rim
      for (const sx of [-0.06, 0, 0.06]) _c.lerp(_d.setHex(C.blotch), (1 - sm(Math.hypot(x - sx, z - (rz - 0.1)), 0.008, 0.02)) * 0.6);
      _c.lerp(_d.setHex(C.edge), sm(f, 0.75, 1) * 0.45);
      col.push(_c.r, _c.g, _c.b);
    }
  }
  return gridGeometry(pos, col, fin, rows, cols, false);
}

/** the top-side pectoral: a small fan pointing back (-z), lying flat; a male's long, with dark bars */
function pectoral(male: boolean) {
  const cols = 16, rows = male ? 12 : 6, len = male ? 0.27 : 0.1, half = 0.38;
  const pos: number[] = [], col: number[] = [], fin: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const f = i / rows;
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * 2 - 1, th = a * half;
      // the upper (outer) rays longest, long and thin in a male
      const R = len * (male ? 0.4 + 0.6 * sm(a, -1, 0.6) : 0.8 + 0.2 * (1 - a * a));
      pos.push(Math.sin(th) * R * f, 0.002 * f, -Math.cos(th) * R * f);
      fin.push(0, 0, 0);
      _c.setHex(C.base).lerp(_d.setHex(C.light), 0.25);
      if (male) _c.lerp(_d.setHex(C.blotch), 0.6 * (1 - sm(Math.abs(Math.sin(f * R * 70)), 0.4, 0.75)) * sm(f, 0.15, 0.3));
      _c.multiplyScalar(1 - 0.15 * (0.5 + 0.5 * Math.cos(j * Math.PI)) * f);
      col.push(_c.r, _c.g, _c.b);
    }
  }
  return gridGeometry(pos, col, fin, rows, cols, false);
}

// ------------------------------------------------------------ material
/** vertex-colored, both sides (the fins are single sheets); the vertex shader ripples the fins and bends the body */
function flounderMaterial(u: FlounderUniforms) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, side: DoubleSide });
  const sand = { value: new Color(C.sand) };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uRipP: u.uRipP, uRip: u.uRip, uWaveP: u.uWaveP, uSwim: u.uSwim, uClamp: u.uClamp, uFlare: u.uFlare, uCamo: u.uCamo, uSand: sand });
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uRipP; uniform float uRip; uniform float uWaveP; uniform float uSwim; uniform float uClamp; uniform float uFlare; uniform float uCamo;
        uniform vec3 uSand;
        attribute vec3 aFin;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        // lying still, its colors fade to the sand's (the pupils stay dark)
        {
          float l = dot(vColor.rgb, vec3(0.3, 0.59, 0.11));
          vColor.rgb = mix(vColor.rgb, uSand * (0.5 + 1.0 * l), uCamo * 0.8 * smoothstep(0.04, 0.1, l));
        }
        // fins: drawn in when sick, spread when worked up (aFin.xy reach out from the rim, aFin.z how far out)
        float f = aFin.z;
        transformed.xz += aFin.xy * f * (0.12 * uFlare - 0.45 * uClamp);
        // waves running head to tail along the fringe, growing toward the edge
        transformed.y += sin(uRipP + position.z * 24.0 + position.x * 3.0) * uRip * f * f;
        // the body undulates up and down from behind the head to the tail tip
        float sw = clamp((0.12 - position.z) / 0.62, 0.0, 1.0);
        transformed.y += sin(uWaveP - sw * 4.2) * uSwim * sw * sw;`,
      );
  };
  m.customProgramCacheKey = () => "flounderRig";
  return m;
}

// ------------------------------------------------------------ the model
export function buildFlounder(seed?: number): FishModel {
  const sd = (seed ?? 0) % 997;
  const def = SPECIES.flounder;
  const male = seedSex(seed ?? 0) === "m";
  const uniforms: FlounderUniforms = { ...idleUniforms(), uCamo: { value: 0 }, uRipP: { value: 0 }, uRip: { value: 0.004 }, uWaveP: { value: 0 }, uSwim: { value: 0 } };
  const mat = flounderMaterial(uniforms);
  const root = new Group();
  const body = new Group();
  root.add(body);

  // the eyes: the upper (migrated) eye toward the dorsal edge and a little behind the lower one; wider apart in males
  const eyeAt = (u: number, q: number) => ({ u, q, x: q * halfW(u), z: zOf(u), y: topAt(u, q) });
  const eyes = [eyeAt(0.835, male ? -0.46 : -0.38), eyeAt(0.875, male ? 0.32 : 0.25)];
  const { rings, dots } = scatter(sd + 1, eyes.map((e) => ({ x: e.x, z: e.z, r: 0.04 })));
  const paintTop = (x: number, z: number, out: Color) => topColor(x, z, sd, rings, dots, out);

  const geo = mergeGeometries([bodyLoft(paintTop), rimFin(-1, 0.95, 0.035, 0.075, paintTop), rimFin(1, 0.72, 0.035, 0.07, paintTop), tailFan(paintTop)], false)!;
  body.add(new Mesh(geo, mat));

  // each eye: a raised, mottled socket half sunk into the head, and an eyeball on a pivot (pupil on its +z) that darts about
  const eyePivots: Group[] = [];
  for (const e of eyes) {
    const socket = blob([e.x, e.y - 0.006, e.z], [0.036, 0.026, 0.04], (x, _y, z, o) => {
      paintTop(e.x + x * 0.036, e.z + z * 0.04, o);
    }, [0, 0, 0], [16, 12]);
    body.add(new Mesh(combine([socket]), mat));
    const pivot = new Group();
    pivot.position.set(e.x, e.y + 0.014, e.z);
    pivot.rotation.order = "YXZ";
    const ball = blob([0, 0, 0], [0.024, 0.024, 0.024], (x, y, z, o) => {
      const d = z; // unit sphere: +z is where it looks
      if (d > 0.8) o.setHex(C.pupil);
      else if (d > 0.35) {
        o.setHex(C.iris).lerp(_d.setHex(C.pupil), sm(d, 0.66, 0.8));
        o.lerp(_d.setHex(C.dark), sm(valueNoise(x * 6, y * 6, z * 6, sd), 0.55, 0.75) * 0.6);
      } else paintTop(e.x + x * 0.024, e.z + z * 0.024, o);
    }, [0, 0, 0], [18, 14]);
    pivot.add(new Mesh(combine([ball]), mat));
    body.add(pivot);
    eyePivots.push(pivot);
  }

  // the top-side pectoral: rooted on the body behind the head, pointing back and toward the dorsal edge
  const pecU = 0.66, pecQ = -0.06;
  const pecYaw = new Group();
  pecYaw.position.set(pecQ * halfW(pecU), topAt(pecU, pecQ) - 0.002, zOf(pecU));
  pecYaw.rotation.y = 0.45;
  const pecLift = new Group();
  pecLift.add(new Mesh(pectoral(male), mat));
  pecYaw.add(pecLift);
  body.add(pecYaw);

  // ---- animation
  let t = Math.random() * 10;
  const look = eyePivots.map((_, i) => ({ base: i ? 1.0 : -1.15, aim: 0, next: Math.random() }));
  const animate = (dt: number, move: number) => {
    t += dt;
    const sick = uniforms.uClamp.value, keen = uniforms.uFlare.value, m = Math.min(1, move);
    // the fringe: a slow ripple while it creeps or rests, quick waves when it glides
    uniforms.uRipP.value += dt * (2.2 + 10 * m + 3 * keen) * (1 - 0.6 * sick);
    uniforms.uRip.value = MathUtils.damp(uniforms.uRip.value, (0.003 + 0.016 * m + 0.006 * keen) * (1 - 0.7 * sick), 4, dt);
    // the body's up-and-down swimming wave
    uniforms.uWaveP.value += dt * (3 + 6 * m);
    uniforms.uSwim.value = MathUtils.damp(uniforms.uSwim.value, 0.04 * m * (1 - 0.5 * sick), 4, dt);
    // each eye darts to a new direction now and then, on its own; raised when worked up, drawn in when unwell
    for (let i = 0; i < eyePivots.length; i++) {
      const e = look[i], p = eyePivots[i];
      e.next -= dt;
      if (e.next <= 0) { e.aim = (Math.random() - 0.5) * 1.2; e.next = 0.4 + Math.random() * 2.2; }
      p.rotation.y = MathUtils.damp(p.rotation.y, e.base + e.aim * (1 - 0.7 * sick), dt > 0 ? 14 : 1000, dt || 1);
      p.rotation.x = -0.6 - 0.2 * keen + 0.2 * sick;
      p.position.y = eyes[i].y + 0.014 + 0.008 * keen - 0.007 * sick;
    }
    // the pectoral lies back on the body; a male raises his long one like a flag when worked up
    pecLift.rotation.x = 0.1 + (male ? 1.25 : 0.45) * keen + (0.05 + 0.1 * m) * Math.sin(t * (2 + 6 * m)) * (1 - sick) - 0.08 * sick;
  };

  return rigModel(def, seed, { root, body, material: mat, uniforms, animate }, { length: L, total: 0.99, noseZ: 0.48, radius: 0.52, up: 0.14, down: 0.04 });
}
