// Shrimp and snail models: assembled from the parametric builders into a small group of
// meshes (body + a few animated parts) that share one vertex-colored material.
import { Box3, BufferGeometry, Color, Group, MathUtils, Mesh, MeshStandardMaterial, Object3D, Vector3, Vector4 } from "three";
import { SPECIES, adultLength, sizeFromSeed, type SpeciesId } from "#config";
import type { FishModel } from "#models/fish";
import { buildCrab } from "./crab";
import { buildCrayfish } from "./crayfish";
import { buildLobster } from "./lobster";
import { buildShrimp } from "./shrimp";
import { buildFreshwaterShrimp } from "./freshwaterShrimp";
import { critterSkin, illOf, skinKey, skinKinds } from "./skin";
import { berrySkin } from "#scene/eggSkin";
import { buildFreshwaterSnail } from "./freshwaterSnail";
import { buildNerite } from "./nerite";
import { buildSeaStar } from "./seaStar";
import { buildBatStar } from "./batStar";
import { buildMantis } from "./mantis";
import { buildHermit } from "./hermit";
import { buildOctopus } from "./octopus";
import { buildBivalve, isBivalveModel } from "./bivalve";
import { padBounds } from "#models/geo";

/** geometry pieces a builder returns (all in the animal's frame: +Z forward, origin on the ground) */
export interface CritterParts {
  body: BufferGeometry;
  /** shrimp: bounding box of the core body (legs and antennae are tagged joints inside `body`) */
  core?: Box3;
  /** snail: head with its tentacles (bobs and sways) */
  head?: BufferGeometry;
  /** snail: the foot, kept apart from the shell so the soft body can withdraw */
  foot?: BufferGeometry;
  /** hermit crab: how far back into its shell the crab (`foot`) draws when it is ill: [y, z] */
  retreat?: [number, number];
  /** snail: where the soft body shrinks to when it withdraws (inside the shell) */
  withdraw?: [number, number, number];
  /** pivot the legs / head swing around */
  hip: [number, number, number];
  /** crabs and crayfish: claw shoulder pivot (y, z), how far the claws lift (radians) and how fast */
  claw?: [number, number, number, number];
  /** mantis shrimp: how far (radians) the clubs swing out from the elbow when they punch */
  strike?: number;
  /** shrimp and crayfish: the eggs a berried female carries under her tail (hidden until she is berried) */
  berry?: BufferGeometry;
  /** the color of its markings (skin.ts) */
  mark?: number;
  /** which markings they are (PATTERN) and how fine */
  pattern?: [number, number];
  /** its markings fall differently on each animal */
  varied?: boolean;
  /** what the animal's length is measured across, if not nose to tail (a crab's shell, side to side; a snail's, base to tip) */
  span?: number;
  /** see-through parts (glassy shell, hair): drawn after the solid things, so what is behind them shows */
  clear?: boolean;
}

interface Cached {
  parts: CritterParts;
  /** what it is made of (skin.ts) */
  kinds: number[];
  /** animated pieces are re-centered on their pivot once */
  ready: boolean;
  box: Box3;
  bodyBox: Box3;
}
const cache = new Map<string, Cached>();

function boxOf(g: BufferGeometry) {
  g.computeBoundingBox();
  return g.boundingBox!.clone();
}

function cached(species: SpeciesId, variant: string): Cached {
  const key = species + ":" + variant;
  let c = cache.get(key);
  if (c) return c;
  const parts =
    species === "pompom" || species === "panther" || species === "vampireCrab" || species === "microCrab" ? buildCrab(species)
    : species === "crayfish" ? buildCrayfish(variant)
    : species === "nardoa" ? buildSeaStar(variant)
    : species === "patiria" ? buildBatStar(variant)
    : species === "mantis" ? buildMantis()
    : species === "enoplometopus" ? buildLobster(variant)
    : species === "scarletHermit" ? buildHermit()
    : species === "nerite" ? buildNerite(variant)
    : species === "lysmata" ? buildShrimp()
    : SPECIES[species].kind === "shrimp" ? buildFreshwaterShrimp(species, variant)
    : buildFreshwaterSnail(species, variant);
  const box = boxOf(parts.body);
  if (parts.foot) box.union(boxOf(parts.foot));
  const bodyBox = parts.core ?? box.clone();
  if (parts.head) box.union(boxOf(parts.head));
  c = { parts, kinds: skinKinds([parts.body, parts.foot, parts.head, parts.berry]), ready: false, box, bodyBox };
  cache.set(key, c);
  return c;
}

const molted = new Map<string, BufferGeometry>();
/** The shell a shrimp has crept out of: all of it, legs and feelers too, gaping across the back behind the head. */
export function moltedShell(species: SpeciesId, variant: string): BufferGeometry {
  const key = species + ":" + variant;
  let g = molted.get(key);
  if (g) return g;
  const from = cached(species, variant).parts.body;
  g = new BufferGeometry();
  const pos0 = from.getAttribute("position"), pos = pos0.clone(), nor = from.getAttribute("normal").clone(), at = new Vector3(), n = new Vector3(), X = new Vector3(1, 0, 0);
  const aJ = from.getAttribute("aJ"); // (py, pz, phase, kind)
  for (let i = 0; i < pos.count; i++) {
    // a limb goes whole with the half its root is on, the shell triangle by triangle: nothing is stretched over the gap
    const tri = i - (i % 3), kind = aJ ? aJ.getW(i) : 0;
    const where = kind > 0.5 ? (kind > 1.5 && kind < 2.5 ? -1 : aJ.getY(i)) : (pos0.getZ(tri) + pos0.getZ(tri + 1) + pos0.getZ(tri + 2)) / 3;
    if (where < -0.03) continue;
    at.fromBufferAttribute(pos, i);
    // the head and all it carries tip forward, hinged low down where it joins the tail
    at.y -= 0.14;
    at.z += 0.03;
    at.applyAxisAngle(X, 0.42);
    n.fromBufferAttribute(nor, i).applyAxisAngle(X, 0.42);
    pos.setXYZ(i, at.x, at.y + 0.14, at.z - 0.03);
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  g.setAttribute("position", pos);
  g.setAttribute("normal", nor);
  if (from.index) g.setIndex(from.index);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  molted.set(key, g);
  return g;
}

/** where a shrimp's, crab's or crayfish's markings fall, from its seed: different on each, and the same one's always the same */
function ownMarks(seed: number) {
  const part = (k: number) => {
    const h = Math.sin(seed * k + 4.1) * 43758.5453;
    return 0.5 + (h - Math.floor(h)) * 12;
  };
  return new Vector3(part(12.9898), part(78.233), part(37.719));
}

/** its pet can set how ill its skin looks */
function showsIll(m: FishModel) {
  m.uniforms.uIll = illOf(m.material);
  return m;
}

/** Create a shrimp or snail model (same interface as a fish model, so the rest of the game needs no special cases). `seed` picks its size. */
export function buildCritter(species: SpeciesId, variant?: string, seed = 0): FishModel {
  // the octopus is a model of its own: arms posed in its shader (see octopus.ts)
  if (species === "octopus") return showsIll(buildOctopus(seed));
  // the pearl oyster and the mussels: hinged valves that gape and snap shut (see bivalve.ts, mussel.ts)
  if (isBivalveModel(species)) return showsIll(buildBivalve(species, variant ?? SPECIES[species].variants[0].id, seed));
  const def = SPECIES[species];
  const c = cached(species, variant ?? def.variants[0].id);
  const p = c.parts;
  const hip = new Vector3(...p.hip);
  // animated pieces swing around their own pivot
  if (!c.ready) {
    p.head?.translate(-hip.x, -hip.y, -hip.z);
    // legs, feelers and claws swing in the shader (jointShader): grow the bounds to cover them, so critters can be culled
    for (const g of [p.body, p.foot, p.head]) if (g) padBounds(g, 1.5);
    c.ready = true;
  }
  const uJ = { uWalk: { value: Math.random() * 10 }, uMove: { value: 0 }, uSwim: { value: 0 }, uT: { value: Math.random() * 10 }, uFan: { value: 0 }, uSick: { value: 0 }, uClaw: { value: new Vector4(...(p.claw ?? [0, 0, 0, 0])) } };
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: def.kind === "snail" ? 0.42 : 0.55, metalness: 0 });
  // every part says what it is made of (aSkin, skin.ts), and the animal is as long as the real one (lengths.ts)
  const patch = (m: MeshStandardMaterial, joints: boolean, folds = !!p.body.getAttribute("aTo")) => {
    if (joints) jointShader(m, uJ, folds);
    const mark = new Color(p.mark ?? 0), moved = p.varied ? new Vector3((seed % 13) * 1.7, (seed % 7) * 2.3, (seed % 11) * 1.9) : def.kind === "shrimp" ? ownMarks(seed) : undefined, moves = m.onBeforeCompile, key = joints ? m.customProgramCacheKey() : "critter";
    m.onBeforeCompile = (shader, r) => {
      if (joints) moves.call(m, shader, r);
      critterSkin(shader, c.kinds, mark, p.pattern, moved, undefined, illOf(m));
    };
    m.customProgramCacheKey = () => key + skinKey(c.kinds, p.pattern);
  };
  patch(material, !!p.body.getAttribute("aJ"));
  if (p.clear) material.transparent = true;
  const root = new Group();
  const body = new Group();
  root.add(body);
  const uniforms = { uPhase: { value: 0 }, uAmp: { value: 0 }, uPec: { value: 0 }, uZ0: { value: 0 }, uZ1: { value: 0 }, uK: { value: 3.6 }, uEA: { value: 0.2 }, uWave: { value: 1 }, uBend: { value: 0 }, uClamp: { value: 0 }, uFlare: { value: 0 }, uGravid: { value: 0 }, uIll: illOf(material) };
  const mesh = (g: BufferGeometry, parent: Object3D, at?: Vector3 | [number, number, number]) => {
    const m = new Mesh(g, material);
    if (p.clear) m.renderOrder = 1.5; // after the water behind it, before the surface
    if (at) m.position.set(...(at instanceof Vector3 ? at.toArray() : at));
    parent.add(m);
    return m;
  };
  const shell = mesh(p.body, body);
  // a berried female's eggs: their own material, tinted the species' egg color; the yolk is used up and eyes appear as the
  // young develop
  const eggAge = { value: 0 };
  let berry: Mesh | null = null;
  if (p.berry) {
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0, color: def.breeds?.berry ?? 0xd8c060 });
    if (p.berry.getAttribute("aJ")) jointShader(m, uJ, false);
    const moves = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (shader, r) => {
      moves.call(m, shader, r);
      berrySkin(shader, eggAge);
    };
    m.customProgramCacheKey = () => key + "berry";
    berry = new Mesh(p.berry, m);
    berry.visible = false;
    berry.userData.ownMaterial = true; // freed by releaseFish
    body.add(berry);
  }
  // snails: foot + head hang off a "soft" group that can shrink into the shell
  const wd = new Vector3(...(p.withdraw ?? [0, 0, 0]));
  const soft = new Group();
  soft.position.copy(wd);
  body.add(soft);
  if (p.foot) mesh(p.foot, soft, wd.clone().negate());
  const head = p.head ? mesh(p.head, p.withdraw ? soft : body, p.withdraw ? hip.clone().sub(wd) : hip) : null;

  // animation: `move` 0..1 how busy it is walking (a crab: below 0 toward its left), `swim` 0..1 swimming (shrimp)
  let t = uJ.uT.value;
  let walk = uJ.uWalk.value;
  /** mantis shrimp: runs the punch cycle (one punch per whole number); faster when alarmed, slow when sick */
  let strikeClock = Math.random();
  const animate = (dt: number, move: number, swim: number, tuck = 0) => {
    t += dt;
    if (p.withdraw) {
      // withdrawn: the foot and head pull into the shell, which settles onto the gravel and tips a little
      const k = MathUtils.smoothstep(tuck, 0, 1);
      soft.scale.setScalar(1 - 0.94 * k);
      soft.visible = k < 0.97;
      shell.position.y = -0.07 * k;
      shell.rotation.z = 0.22 * k;
    }
    const busy = Math.abs(move);
    if (p.retreat) {
      // a hermit crab: the shell rocks along behind it as it walks; ill, it draws back in and the shell sinks to the ground
      const k = uniforms.uClamp.value;
      soft.position.set(0, p.retreat[0] * k, p.retreat[1] * k);
      shell.rotation.set(Math.sin(walk * 0.5) * 0.02 * busy, Math.sin(walk * 0.5 + 0.8) * 0.02 * busy, Math.sin(walk) * 0.035 * busy);
    }
    walk += dt * (3 + busy * 9) * (move < 0 ? -1 : 1);
    // crabs and crayfish raise their claws higher when alarmed
    if (p.claw) uJ.uClaw.value.z = p.claw[2] * (1 - uniforms.uClamp.value) + 0.6 * uniforms.uFlare.value;
    uJ.uSick.value = uniforms.uClamp.value;
    if (p.strike) {
      strikeClock += dt * (0.1 + 0.55 * uniforms.uFlare.value) * (1 - 0.8 * uniforms.uClamp.value);
      uJ.uClaw.value.set(strikeClock % 1, 0, p.strike, 0);
    }
    // shrimp limbs are animated on the GPU (see jointShader)
    uJ.uT.value = t;
    uJ.uWalk.value = walk;
    uJ.uMove.value = busy;
    uJ.uSwim.value = swim;
    if (berry) {
      // she carries them the whole time she's berried: they fill out quickly, then get their eyes
      const g = uniforms.uGravid.value;
      uJ.uFan.value = g > 0.005 ? 1 : 0;
      berry.visible = g > 0.005;
      berry.scale.setScalar(0.55 + 0.45 * MathUtils.smoothstep(g, 0, 0.2));
      eggAge.value = g;
    }
    if (head) {
      // the head bobs along with the gliding foot and the feelers wave about
      head.rotation.x = Math.sin(walk * 0.5) * 0.035 * (0.4 + busy) + Math.sin(t * 0.7) * 0.02;
      head.rotation.y = Math.sin(t * 0.9) * 0.05;
    }
  };

  const nose = c.bodyBox.max.z - c.bodyBox.min.z;
  const s = (adultLength(species) / (p.span ?? nose)) * sizeFromSeed(seed);
  root.scale.setScalar(s);
  const bb = c.box, nb = c.bodyBox, wide = nb.max.x - nb.min.x, tall = nb.max.y - nb.min.y;
  const sea = def.water === "salt", star = sea && wide > nose * 0.8 && tall < nose * 0.4;
  // (long feelers count toward the middle of its picture, or they run off its edge)
  const back = Math.min(nb.min.z, bb.min.z), front = Math.max(nb.max.z, bb.max.z);
  return {
    root,
    body,
    material,
    uniforms,
    length: (nb.max.z - nb.min.z) * s,
    total: (bb.max.z - bb.min.z) * s,
    noseZ: nb.max.z * s,
    radius: Math.max(bb.max.z, -bb.min.z, bb.max.x, -bb.min.x) * s * 0.6,
    up: bb.max.y * s,
    down: Math.max(0, -bb.min.y) * s,
    frame: sea ? { y: (nb.min.y + nb.max.y) / 2, z: (back + front) / 2, r: Math.max(nose * 0.58, tall * 0.75, (front - back) * 0.46), flat: star } : undefined,
    solid: star || undefined, // (a tap between two arms is not on it)
    animate,
  };
}

/**
 * Shrimp limb animation in the vertex shader. Every limb vertex carries its own pivot (aJ):
 * legs swing from the hip (alternating gait, lifted when stepping forward, never below the ground),
 * swimmerets beat in a wave along the tail, antennae sway from their base, and while swimming the legs tuck back.
 */
function jointShader(m: MeshStandardMaterial, u: Record<string, { value: number | Vector4 }>, folds = false) {
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aJ; " + (folds ? "attribute vec3 aTo; " : "") + "uniform float uWalk; uniform float uMove; uniform float uSwim; uniform float uT; uniform float uFan; uniform float uSick; uniform vec4 uClaw;\n" +
        "vec3 jRotX(vec3 p, vec2 pv, float a) { float dy = p.y - pv.x, dz = p.z - pv.y; float c = cos(a), s = sin(a); return vec3(p.x, pv.x + dy * c - dz * s, pv.y + dy * s + dz * c); }\n" +
        "vec3 jRotY(vec3 p, vec2 pv, float a) { float dx = p.x - pv.x, dz = p.z - pv.y; float c = cos(a), s = sin(a); return vec3(pv.x + dx * c + dz * s, p.y, pv.y - dx * s + dz * c); }\n" +
        "float jHash(float n) { return fract(sin(n * 127.1) * 43758.5453); }")
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        // normals are left as authored: limbs are thin, rotations small
        `,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float jk = aJ.w;
        if (jk > 15.5) {
          // 16 = a sea star: its arms lift and swing a little, slowly, the leading ones most as it glides; ill, they curl up.
          //      Its tube feet (aJ.z: each one's beat) hold on below and step out of time with each other
          float far = length(transformed.xz), f = smoothstep(0.14, 0.52, far), a = atan(transformed.x, transformed.z + 1e-5), ph = 2.1 * sin(a) + 1.4 * cos(2.0 * a + 0.6);
          float up = f * f * (0.016 + 0.014 * sin(uT * 0.4 + ph) + uMove * 0.025 * max(0.0, cos(a)) + uSick * 0.09), low = aJ.z > 0.0 ? 1.0 - smoothstep(0.003, 0.02, position.y) : 0.0;
          transformed = jRotY(transformed, vec2(0.0), f * 0.05 * sin(uT * 0.23 + ph * 1.7));
          transformed.xz += low * 0.006 * vec2(sin(uWalk * 0.7 + aJ.z), cos(uWalk * 0.7 + aJ.z * 1.7)) * (0.35 + 0.65 * uMove);
          transformed.y += up - low * min(up, 0.012);
        } else if (jk > 14.5) {
          // 15 = a long feeler (aJ.x how far out along it, aJ.y which one): it bends and sways, most at its tip; it trails
          //      behind while swimming, and hangs when its owner is sick
          float f = aJ.x * aJ.x, a = uT * 0.85 + aJ.y * 2.4;
          transformed.x += f * (sin(a) * 0.1 + sin(a * 2.7 - aJ.x * 4.0) * 0.035);
          transformed.y += f * (sin(a * 1.3 + 0.9 - aJ.x * 1.5) * 0.085 - uSick * 0.42);
          transformed.z += f * (sin(a * 0.9 + 2.0 - aJ.x * 2.0) * 0.07 - uSwim * 0.34);
          transformed.y = max(transformed.y, mix(min(position.y, 0.012), -10.0, uSwim));
        } else if (jk > 13.5) {
          // 14 = an eye on a long stalk (aJ.z = pivot x): now and then it swings over to look somewhere else
          float n = uT * 0.55 + aJ.z * 40.0, i0 = floor(n), u = smoothstep(0.8, 1.0, fract(n));
          transformed = jRotY(transformed, vec2(aJ.z, aJ.y), (mix(jHash(i0), jHash(i0 + 1.0), u) - 0.5) * 0.5);
          transformed = jRotX(transformed, aJ.xy, (mix(jHash(i0 + 17.0), jHash(i0 + 18.0), u) - 0.5) * 0.3 + uSick * 0.9);
        } else if (jk > 12.5) {
          // 13 = a snail's feeler (aJ.x how far out along it, aJ.y which one): rooted in the head, its tip wandering
          float f = aJ.x * aJ.x, a = uT * 0.9 + aJ.y;
          transformed.x += f * (sin(a) * 0.05 + sin(a * 2.3 + aJ.x * 3.0) * 0.022);
          transformed.y += f * (sin(a * 0.8 + 1.7) * 0.035 - uSick * 0.14);
          transformed.z += f * sin(a * 1.3 + aJ.x * 2.0) * 0.03;
          transformed.y = max(transformed.y, min(position.y, aJ.z));
        } else if (jk > 0.5) {
          vec2 pv = aJ.xy; // pivot (y, z)
          float ang = 0.0;
          float lift = 0.0;
          if (jk < 1.5) {
            float ph = uWalk + aJ.z;
            ang = sin(ph) * 0.34 * (0.1 + uMove) * (1.0 - uSwim) + uSwim * 0.55;
            lift = max(0.0, -cos(ph)) * 0.03 * uMove * (1.0 - uSwim);
          } else if (jk < 2.5) {
            // a berried female fans her eggs: quicker, deeper beats (uFan)
            float rate = 7.0 + uSwim * 14.0 + uFan * 5.0;
            ang = sin(uT * rate + aJ.z) * (0.22 + uSwim * 0.5 + uFan * 0.18);
          }
          if (jk < 2.5) {
            float dy = transformed.y - pv.x, dz = transformed.z - pv.y;
            float c = cos(ang), s = sin(ang);
            transformed.y = pv.x + dy * c - dz * s;
            transformed.z = pv.y + dy * s + dz * c;
            if (jk < 1.5) {
              // only the part below the hip steps; the foot never digs into the ground
              transformed.y += lift * clamp(-dy / 0.14, 0.0, 1.0);
              transformed.y = max(transformed.y, mix(0.004, -10.0, uSwim));
            }
          } else if (jk > 3.5) {
            // 4 = claw arm (lifts and waves from the shoulder), 5 = movable finger (pinches, then rides the arm),
            // 6 = crayfish tail (lifts and flicks from its base),
            // 7 = mantis shrimp eye (darts to a new heading every second or so, each eye on its own; aJ.z = pivot x),
            // 8 = mantis shrimp club (folded back from the elbow; punches down and forward in a blink, then folds back slowly)
            // 9 = a dwarf shrimp's feeding claw (dabs at the ground, one after the other),
            // 10 = a filter feeder's hand: holds its dish of hairs open in the current, then folds it (aTo) and wipes it at
            //      the mouth, one hand after the other; walking and swimming, it keeps them shut
            // 12 = a crab's walking leg (steps sideways; aJ.xy = how far out the hip is, and how high)
            if (jk > 11.5) {
              float far = clamp((abs(transformed.x) - aJ.x) / 0.6, 0.0, 1.4), go = uMove * (1.0 - uSwim), ph = uWalk + aJ.z;
              transformed.x += sin(ph) * 0.15 * far * go;
              transformed.y += max(0.0, cos(ph)) * 0.1 * far * go + uSwim * (0.16 + 0.04 * sin(uT * 9.0 + aJ.z)) * far;
              transformed.z += sin(uT * 0.7 + aJ.z * 3.0) * 0.012 * far * (1.0 - go);
              transformed.y = max(transformed.y, mix(0.004, -10.0, uSwim));
            } else if (jk > 9.5) {
              float f = fract(uT * 0.13 + aJ.z);
              float shut = smoothstep(0.56, 0.64, f) * (1.0 - smoothstep(0.9, 1.0, f)), wipe = smoothstep(0.62, 0.72, f) * (1.0 - smoothstep(0.86, 0.94, f));
              float busy = clamp(uMove * 1.6, 0.0, 1.0), away = max(uSwim, busy * 0.9);
              shut = max(shut, away);
              ${folds ? "transformed += aTo * shut;" : ""}
              float dab = busy * (1.0 - uSwim) * pow(max(0.0, sin(uT * 3.4 + aJ.z * 12.0)), 2.0) * 0.3;
              float sway = sin(uT * 1.1 + aJ.z * 9.0) * 0.05;
              transformed = jRotX(transformed, pv, mix(sway + wipe * (0.15 + 0.06 * sin(uT * 7.0)), 0.45 + dab, away));
            } else if (jk > 8.5) {
              float dab = pow(max(0.0, sin(uT * 6.3 + aJ.z)), 3.0) * (0.35 + 0.65 * step(0.35, jHash(floor(uT * 0.45 + aJ.z))));
              transformed = jRotX(transformed, pv, -dab * 0.4 * (1.0 - uSwim) + uSwim * 0.7);
            } else if (jk > 7.5) {
              float f = fract(uClaw.x + aJ.z);
              float k = f < 0.012 ? f / 0.012 : f < 0.05 ? 1.0 : max(0.0, 1.0 - (f - 0.05) / 0.12);
              transformed = jRotX(transformed, pv, -k * k * (3.0 - 2.0 * k) * uClaw.z);
            } else if (jk > 6.5) {
              float n = uT * 0.8 + aJ.z * 60.0;
              float i0 = floor(n), u = smoothstep(0.82, 1.0, fract(n));
              float yaw = mix(jHash(i0), jHash(i0 + 1.0), u) - 0.5;
              float tilt = mix(jHash(i0 + 17.0), jHash(i0 + 18.0), u) - 0.5;
              transformed = jRotY(transformed, vec2(aJ.z, pv.y), yaw * 1.1 + sign(aJ.z) * 0.15);
              transformed = jRotX(transformed, pv, tilt * 0.5);
            } else if (jk > 5.5) {
              float flick = pow(max(0.0, sin(uT * 0.45 + 1.0)), 10.0) * 0.45 + sin(uT * 1.3) * 0.04;
              transformed = jRotX(transformed, pv, flick * aJ.z);
            } else {
              float side = jk < 4.5 ? aJ.z : sign(transformed.x);
              if (jk > 4.5) transformed = jRotX(transformed, pv, -pow(max(0.0, sin(uT * 1.1 + aJ.z * 2.0)), 6.0) * 0.5);
              float wave = 0.5 + 0.5 * sin(uT * uClaw.w + side * 1.9);
              transformed = jRotX(transformed, uClaw.xy, -wave * wave * uClaw.z);
            }
          } else {
            float a = sin(uT * 1.6) * 0.08 + sin(uT * 4.3) * 0.025;
            float dx = transformed.x, dz = transformed.z - aJ.y;
            float c = cos(a), s = sin(a);
            transformed.x = dx * c + dz * s;
            transformed.z = aJ.y - dx * s + dz * c;
            transformed.y += sin(uT * 1.1 + transformed.x * 3.0) * 0.012 * clamp(dz, 0.0, 1.0);
            // a sick one's feelers hang
            transformed.y = max(min(transformed.y, 0.01), transformed.y - uSick * 0.34 * clamp(length(vec2(dx, dz)) - 0.04, 0.0, 1.0));
          }
        }`,
      );
  };
  m.customProgramCacheKey = () => (folds ? "critterFolds" : "critterJoints");
}
