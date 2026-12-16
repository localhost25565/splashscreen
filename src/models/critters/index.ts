// Shrimp and snail models: assembled from the parametric builders into a small group of
// meshes (body + a few animated parts) that share one vertex-colored material.
import { Box3, BufferGeometry, Color, Group, MathUtils, Mesh, MeshStandardMaterial, Object3D, Vector3, Vector4 } from "three";
import { SPECIES, type SpeciesId } from "#config";
import type { FishModel } from "#models/fish";
import { buildCrab, buildCrayfish } from "./crab";
import { buildLobster } from "./lobster";
import { buildShrimp } from "./shrimp";
import { buildSnail } from "./snail";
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
}

interface Cached {
  parts: CritterParts;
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
    species === "pompom" || species === "panther" ? buildCrab(species)
    : species === "crayfish" ? buildCrayfish(variant)
    : species === "nardoa" ? buildSeaStar(variant)
    : species === "patiria" ? buildBatStar(variant)
    : species === "mantis" ? buildMantis()
    : species === "enoplometopus" ? buildLobster(variant)
    : species === "scarletHermit" ? buildHermit()
    : SPECIES[species].kind === "shrimp" ? buildShrimp(species, variant)
    : buildSnail(species, variant);
  const box = boxOf(parts.body);
  if (parts.foot) box.union(boxOf(parts.foot));
  const bodyBox = parts.core ?? box.clone();
  if (parts.head) box.union(boxOf(parts.head));
  c = { parts, ready: false, box, bodyBox };
  cache.set(key, c);
  return c;
}

/** Create a shrimp or snail model (same interface as a fish model, so the rest of the game needs no special cases). */
export function buildCritter(species: SpeciesId, variant?: string): FishModel {
  // the octopus is a model of its own: arms posed in its shader (see octopus.ts)
  if (species === "octopus") return buildOctopus();
  // the pearl oyster and the mussels: hinged valves that gape and snap shut (see bivalve.ts)
  if (isBivalveModel(species)) return buildBivalve(species, variant ?? SPECIES[species].variants[0].id);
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
  const uJ = { uWalk: { value: Math.random() * 10 }, uMove: { value: 0 }, uSwim: { value: 0 }, uT: { value: Math.random() * 10 }, uFan: { value: 0 }, uClaw: { value: new Vector4(...(p.claw ?? [0, 0, 0, 0])) } };
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: def.kind === "snail" ? 0.42 : 0.55, metalness: 0 });
  if (p.body.getAttribute("aJ")) jointShader(material, uJ);
  const root = new Group();
  const body = new Group();
  root.add(body);
  const uniforms = { uPhase: { value: 0 }, uAmp: { value: 0 }, uPec: { value: 0 }, uZ0: { value: 0 }, uZ1: { value: 0 }, uK: { value: 3.6 }, uEA: { value: 0.2 }, uWave: { value: 1 }, uBend: { value: 0 }, uClamp: { value: 0 }, uFlare: { value: 0 }, uGravid: { value: 0 } };
  const mesh = (g: BufferGeometry, parent: Object3D, at?: Vector3 | [number, number, number]) => {
    const m = new Mesh(g, material);
    if (at) m.position.set(...(at instanceof Vector3 ? at.toArray() : at));
    parent.add(m);
    return m;
  };
  const shell = mesh(p.body, body);
  // a berried female's eggs: their own material, tinted the species' egg color and darkening as the young develop
  const eggColor = new Color(def.breeds?.berry ?? 0xd8c060);
  const eggDark = eggColor.clone().multiplyScalar(0.55);
  let berry: Mesh | null = null;
  if (p.berry) {
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0, color: eggColor.clone() });
    if (p.berry.getAttribute("aJ")) jointShader(m, uJ);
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

  // animation: `move` 0..1 how busy it is walking, `swim` 0..1 swimming (shrimp)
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
    walk += dt * (3 + move * 9);
    // crabs and crayfish raise their claws higher when alarmed
    if (p.claw) uJ.uClaw.value.z = p.claw[2] + 0.6 * uniforms.uFlare.value;
    if (p.strike) {
      strikeClock += dt * (0.1 + 0.55 * uniforms.uFlare.value) * (1 - 0.8 * uniforms.uClamp.value);
      uJ.uClaw.value.set(strikeClock % 1, 0, p.strike, 0);
    }
    // shrimp limbs are animated on the GPU (see jointShader)
    uJ.uT.value = t;
    uJ.uWalk.value = walk;
    uJ.uMove.value = move;
    uJ.uSwim.value = swim;
    if (berry) {
      // she carries them the whole time she's berried: they fill out quickly, then darken as the babies grow (eyed eggs)
      const g = uniforms.uGravid.value;
      uJ.uFan.value = g > 0.005 ? 1 : 0;
      berry.visible = g > 0.005;
      berry.scale.setScalar(0.55 + 0.45 * MathUtils.smoothstep(g, 0, 0.2));
      (berry.material as MeshStandardMaterial).color.copy(eggColor).lerp(eggDark, MathUtils.smoothstep(g, 0.4, 1));
    }
    if (head) {
      // the head bobs along with the gliding foot and the feelers wave about
      head.rotation.x = Math.sin(walk * 0.5) * 0.035 * (0.4 + move) + Math.sin(t * 0.7) * 0.02;
      head.rotation.y = Math.sin(t * 0.9) * 0.05;
    }
  };

  const s = def.size;
  root.scale.setScalar(s);
  const bb = c.box, nb = c.bodyBox;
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
    animate,
  };
}

/**
 * Shrimp limb animation in the vertex shader. Every limb vertex carries its own pivot (aJ):
 * legs swing from the hip (alternating gait, lifted when stepping forward, never below the ground),
 * swimmerets beat in a wave along the tail, antennae sway from their base, and while swimming the legs tuck back.
 */
function jointShader(m: MeshStandardMaterial, u: Record<string, { value: number | Vector4 }>) {
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aJ; uniform float uWalk; uniform float uMove; uniform float uSwim; uniform float uT; uniform float uFan; uniform vec4 uClaw;\n" +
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
        if (jk > 0.5) {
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
            if (jk > 7.5) {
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
          }
        }`,
      );
  };
  m.customProgramCacheKey = () => "critterJoints";
}
