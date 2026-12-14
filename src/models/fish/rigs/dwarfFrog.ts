// African Dwarf Frog (Hymenochirus), built from how the real animal looks:
//  · a flat, streamlined body with a triangular head ending in a pointed snout
//  · tiny eyes that sit on TOP of the head (they hunt by smell and touch, not sight)
//  · four slim front fingers (their "hands" feel for food) and long, fully webbed back feet
//  · olive-brown back with dark blotches, cream belly, pale pinkish hands and feet
// The trunk is rigid. The back legs, knees and arms are separate parts posed from a
// kick-and-glide cycle (see `animate`), so it moves like a frog and not like a fish.
import { BufferGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, Object3D } from "three";
import { SPECIES, TADPOLE } from "#config";
import { blob, combine, hash3, limb, tube, type V3 } from "#models/critters/kit";
import { Color } from "three";
import type { FishModel } from "..";
import { bodyGeometry, paintLoft, sample, tmpColor, type Profile } from "#models/fish/kit";
import { idleUniforms, rigModel } from "./kit";

const EYE = 0x1a1a14;
const sm = MathUtils.smoothstep;

/** Color by body region: dorsal back, tan/brown/gray sides, head, arms & legs, pale webbed feet, dark spots */
interface Palette {
  back: number;
  side: number;
  head: number;
  limb: number;
  foot: number;
  rib: number;
  spot: number;
  eye: number;
}
const COLORS: Record<string, Pick<Palette, "back" | "side" | "head" | "limb">> = {
  olive: { back: 0x6f7a3a, side: 0x9a9a62, head: 0x667035, limb: 0x7a7f45 },
  brown: { back: 0x6e5236, side: 0x9c7a52, head: 0x62523a, limb: 0x7b6040 },
  gray: { back: 0x7d7b70, side: 0xa3a198, head: 0x8a8a82, limb: 0x8c8a80 },
  tan: { back: 0xb39a70, side: 0xcdb78f, head: 0xa89870, limb: 0xb8a07a },
  olivegray: { back: 0x7a7d62, side: 0x9fa085, head: 0x70755c, limb: 0x848870 },
  darkbrown: { back: 0x45321f, side: 0x6e5236, head: 0x3e3020, limb: 0x56402a },
};
const BELLIES = [0xefe3bf, 0xe4d3b0, 0xf1e7ae]; // cream, beige, pale yellow
const _a = new Color();
const mix = (a: number, b: number, t: number) => _a.setHex(a).lerp(tmpColor.setHex(b), t).getHex();

/** smooth value noise */
function vnoise(x: number, y: number, z: number, s: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (a: number, b: number, c: number) => hash3(ix + a + s, iy + b, iz + c);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
/** 0..1 coverage of scattered round spots (one jittered spot per grid cell) */
function spots(x: number, y: number, z: number, cell: number, density: number, radius: number, s: number) {
  const ix = Math.floor(x / cell), iy = Math.floor(y / cell), iz = Math.floor(z / cell);
  if (hash3(ix + s, iy, iz) > density) return 0;
  const cx = (ix + 0.25 + 0.5 * hash3(ix + s + 1, iy, iz)) * cell;
  const cy = (iy + 0.25 + 0.5 * hash3(ix, iy + s + 2, iz)) * cell;
  const cz = (iz + 0.25 + 0.5 * hash3(ix, iy, iz + s + 3)) * cell;
  const r = radius * (0.6 + 0.8 * hash3(ix + s, iy + 4, iz + 5));
  // a soft rim, wider than the body's vertex spacing, so the spots paint round instead of square
  return 1 - sm(Math.hypot(x - cx, y - cy, z - cz), r * 0.3, r * 1.1);
}

function paletteFor(variant: string | undefined, seed: number) {
  const [c, pat] = (variant ?? "").split("-");
  const albino = variant === "albino";
  const base = COLORS[c] ?? COLORS.brown;
  const belly = albino ? 0xf9eee6 : BELLIES[Math.floor(hash3(seed, 3, 1) * BELLIES.length)];
  const pal: Palette = albino
    ? { back: 0xf2d6cc, side: 0xf5e0d6, head: 0xefd0c6, limb: 0xf0cfc6, foot: 0xf6e2da, rib: 0xe8c4bc, spot: 0xe6b8b0, eye: 0xc23a5c }
    : { ...base, foot: mix(base.limb, 0xe0cba8, 0.6), rib: mix(base.limb, 0xe0cba8, 0.3), spot: 0x2a2018, eye: EYE };
  return { pal, belly, pattern: albino ? "albino" : (pat ?? "spotted") };
}

const P: Profile = {
  len: 0.8,
  // tail end → snout: round rump, widest at the hips, tapering to a pointed head
  t: [0, 0.1, 0.35, 0.58, 0.78, 0.92, 1],
  h: [0.05, 0.08, 0.092, 0.085, 0.062, 0.042, 0.026],
  w: [0.07, 0.13, 0.165, 0.15, 0.115, 0.065, 0.022],
};
const HALF = P.len / 2;

// The pieces that move together (one pivot, one material) are merged into a single mesh: one draw call (and one
// shadow draw) per pivot rather than one per blob and toe. Every part is rigid, so normal frustum culling is safe.
const mesh = (g: BufferGeometry[], mat: MeshStandardMaterial, parent: Object3D) => {
  parent.add(new Mesh(combine(g), mat));
};

/** a pose, 0..1 of how folded the hind legs are; p in 0..1 is the kick cycle, p < 0 is resting (treading water) */
function fold(p: number) {
  if (p < 0) return 0.6;
  if (p < 0.16) return 1 - sm(p, 0, 0.16); // the kick: legs snap straight
  if (p < 0.42) return 0; // glide, legs trailing
  if (p < 0.8) return sm(p, 0.42, 0.8); // draw the feet back up
  return 1; // coiled, ready to kick
}

/**
 * One length of a limb with rounded ends. Neighboring lengths share the same radius where they meet, so a bent knee
 * or elbow stays one smooth shape. `root` is the color at the `a` end, to melt it into the body.
 */
function capsule(a: V3, b: V3, r0: number, r1: number, color: number, root = color) {
  const [side, cap] = tube([a, b], r0, r1, (_x, y, _z, o) => o.setHex(root).lerp(tmpColor.setHex(color), sm(y, -0.5, 0.2)), 8);
  cap.dispose();
  return [side, blob(a, [r0, r0, r0], root, [0, 0, 0], [8, 6]), blob(b, [r1, r1, r1], color, [0, 0, 0], [8, 6])];
}

export function buildDwarfFrog(seed?: number, variant?: string): FishModel {
  if (variant?.endsWith(TADPOLE)) return buildTadpole(seed, variant.slice(0, -TADPOLE.length));
  const sd = (seed ?? 0) % 997;
  const { pal, belly, pattern } = paletteFor(variant, sd);
  const def = SPECIES.dwarf;
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 });
  const root = new Group();
  const body = new Group();
  root.add(body);

  // ---- torso + head, colored by region: back, sides, head, belly, with the pattern's spots / patches on top
  // dense enough for its small round spots, split along the painted edges (paintLoft) so they stay round
  const torso = paintLoft(
    bodyGeometry(P, 96, 64, 0.3),
    (x, y, z, o) => {
      const t = MathUtils.clamp((z + HALF) / P.len, 0, 1);
      const hh = sample(P.h, P.t, t) || 0.05;
      const vy = MathUtils.clamp(y / hh, -1, 1);
      const head = sm(t, 0.72, 0.9);
      const flankTop = pattern === "paleventral" ? 0.25 : 0.4;
      // back → sides → belly
      o.setHex(pal.back).lerp(tmpColor.setHex(pal.head), head * sm(vy, -0.1, 0.5));
      o.lerp(tmpColor.setHex(pal.side), sm(flankTop - vy, 0, 0.5) * (pattern === "paleventral" ? 0.35 : 0.7));
      const bellyAt = pattern === "paleventral" ? sm(0.05 - vy, 0, 0.45) : sm(-vy, 0.12, 0.5);
      const dorsal = sm(vy, -0.35, 0.1); // spots stay off the belly
      if (pattern === "spotted") {
        o.lerp(tmpColor.setHex(0xffffff), 0.1);
        o.lerp(tmpColor.setHex(pal.spot), spots(x, y, z, 0.05, 0.6, 0.03, sd) * 0.9 * dorsal);
      } else if (pattern === "mottled") {
        o.lerp(tmpColor.setHex(0x6f7040), sm(vnoise(x * 14, y * 14, z * 14, sd), 0.45, 0.7) * 0.6);
        o.lerp(tmpColor.setHex(0x6a4e30), sm(vnoise(x * 26 + 5, y * 26, z * 26, sd), 0.5, 0.75) * 0.55);
        o.lerp(tmpColor.setHex(0x8a8a80), sm(vnoise(x * 9 + 11, y * 9, z * 9, sd), 0.55, 0.8) * 0.5);
        o.lerp(tmpColor.setHex(pal.spot), spots(x, y, z, 0.07, 0.25, 0.02, sd + 7) * 0.5 * dorsal);
      } else if (pattern === "lightmottled") {
        o.lerp(tmpColor.setHex(0xc6b08a), 0.55);
        o.lerp(tmpColor.setHex(0xa8946c), sm(vnoise(x * 18, y * 18, z * 18, sd), 0.5, 0.75) * 0.5);
        o.lerp(tmpColor.setHex(pal.spot), spots(x, y, z, 0.06, 0.3, 0.018, sd) * 0.85 * dorsal);
      } else if (pattern === "paleventral") {
        o.lerp(tmpColor.setHex(pal.spot), spots(x, y, z, 0.08, 0.18, 0.016, sd) * 0.6 * dorsal);
      } else {
        o.lerp(tmpColor.setHex(0xe4b8ae), 0.15 * sm(vnoise(x * 20, y * 20, z * 20, sd), 0.5, 0.8)); // albino: faint pink blush
      }
      // fine pale granules, like the bumpy skin
      o.lerp(tmpColor.setHex(0xffffff), spots(x, y, z, 0.022, 0.5, 0.008, sd + 3) * 0.12);
      o.lerp(tmpColor.setHex(belly), bellyAt);
    },
  );
  const head: BufferGeometry[] = [torso];

  // ---- tiny eyes perched on top of the head, looking up and out
  for (const s of [1, -1] as const) {
    const eyeAt: V3 = [s * 0.05, 0.045, 0.27];
    head.push(blob(eyeAt, [0.03, 0.026, 0.03], pal.eye, [0, 0, 0], [9, 7]), blob([s * 0.05, 0.062, 0.275], [0.012, 0.01, 0.012], 0xf2efe0, [0, 0, 0], [6, 5]));
    // a little nostril bump on the snout
    head.push(blob([s * 0.012, 0.02, 0.395], [0.007, 0.007, 0.007], pal.spot, [0, 0, 0], [5, 4]));
  }
  mesh(head, mat, body); // the rigid trunk, eyes and nostrils: one mesh

  // ---- hind legs: hip → thigh → knee → shin → webbed foot, each its own pivot
  const legs: { hip: Group; knee: Group; ankle: Group; s: 1 | -1 }[] = [];
  const arms: { sh: Group; elbow: Group; hand: Group; s: 1 | -1 }[] = [];
  for (const s of [1, -1] as const) {
    const hip = new Group();
    hip.position.set(s * 0.115, -0.025, -0.2);
    const knee = new Group();
    knee.position.set(0, 0, -0.17);
    // thigh: swells from the hip, then narrows to exactly the width of the knee
    mesh([...capsule([0, 0, 0.005], [0, 0, -0.07], 0.043, 0.046, pal.limb, pal.side), ...capsule([0, 0, -0.07], [0, 0, -0.17], 0.046, 0.029, pal.limb)], mat, hip);
    hip.add(knee);
    mesh(capsule([0, 0, 0], [0, -0.01, -0.17], 0.029, 0.018, pal.limb), mat, knee);
    // long webbed foot on its own ankle pivot, so it can flap: a flat paddle with toe ribs
    const ankle = new Group();
    ankle.position.set(0, -0.01, -0.17);
    knee.add(ankle);
    const foot: BufferGeometry[] = [...capsule([0, 0, 0], [0, -0.002, -0.05], 0.018, 0.012, pal.limb), blob([0, -0.002, -0.11], [0.075, 0.009, 0.1], pal.foot, [0, 0, 0], [10, 5])];
    for (let k = -2; k <= 2; k++) foot.push(limb([0, 0, 0], [k * 0.034, -0.002, -0.2], 0.01, 0.006, pal.rib, 4));
    mesh(foot, mat, ankle);
    body.add(hip);
    legs.push({ hip, knee, ankle, s });

    // ---- front arms: slim upper arm + forearm (elbow), with four long fingers that feel for food
    const sh = new Group();
    sh.position.set(s * 0.1, -0.045, 0.2);
    mesh(capsule([-s * 0.012, 0.006, -0.01], [s * 0.012, -0.01, 0.05], 0.03, 0.021, pal.limb, pal.side), mat, sh);
    const elbow = new Group();
    elbow.position.set(s * 0.012, -0.01, 0.05);
    sh.add(elbow);
    mesh(capsule([0, 0, 0], [s * 0.02, -0.006, 0.05], 0.021, 0.015, pal.limb), mat, elbow);
    const hand = new Group();
    hand.position.set(s * 0.02, -0.006, 0.05);
    elbow.add(hand);
    const fingers: BufferGeometry[] = [...capsule([0, 0, 0], [0, 0, 0.014], 0.015, 0.012, pal.foot, pal.limb), blob([0, 0, 0.012], [0.026, 0.012, 0.022], pal.foot, [0, 0, 0], [7, 5])];
    for (let k = -1.5; k <= 1.5; k++) fingers.push(limb([k * 0.01, 0, 0.02], [k * 0.026, -0.004, 0.085], 0.007, 0.004, pal.foot, 4));
    mesh(fingers, mat, hand);
    body.add(sh);
    arms.push({ sh, elbow, hand, s });
  }

  // ---- animation. `move` carries the kick cycle (0..1; negative = resting), see entities/pets/species/dwarfFrog.ts
  let t = Math.random() * 10;
  let wiggle = 0;
  const animate = (dt: number, move: number) => {
    t += dt;
    const resting = move < 0;
    // mood: stressed or sick, it hunches with its legs and arms drawn in; excited, its fingers work fast
    const low = uniforms.uClamp.value, hi = uniforms.uFlare.value;
    wiggle += dt * (6 + 9 * hi);
    const f = MathUtils.lerp(fold(move), 0.85, low);
    const kicking = !resting && move < 0.16;
    for (const { hip, knee, ankle, s } of legs) {
      // folded: thigh swings forward and out, shin tucks back along it; extended: both trail behind
      const tread = resting ? Math.sin(t * 2.6 + (s > 0 ? 0 : 2.2)) : 0; // out of step, like treading water
      hip.rotation.y = -s * (MathUtils.lerp(0.22, 1.75, f) + tread * 0.22);
      hip.rotation.x = MathUtils.lerp(0, 0.4, f) + tread * 0.12;
      knee.rotation.y = s * (MathUtils.lerp(0.04, 2.5, f) + tread * 0.3);
      knee.rotation.z = s * MathUtils.lerp(0, 0.5, f);
      // the webbed foot flaps: a hard point and spread on the kick, a lazy flutter while gliding
      ankle.rotation.x = (kicking ? 0.5 : 0) + Math.sin(t * (resting ? 3 : 9) + s) * (resting ? 0.25 : 0.2) * (1 - 0.6 * f);
      ankle.rotation.y = -s * (0.2 + 0.3 * f + (kicking ? 0.3 : 0));
    }
    for (const { sh, elbow, hand, s } of arms) {
      // kick: arms swept back along the sides; otherwise held out front, paddling and the fingers feeling about
      const back = kicking ? 1 : !resting && move < 0.3 ? 1 - sm(move, 0.16, 0.3) : 0;
      const paddle = Math.sin(t * (resting ? 2.4 : 3.4) + s * 1.6);
      sh.rotation.y = s * (0.3 - back * 1.2 + paddle * 0.28 * (1 - low) - low * 0.55);
      sh.rotation.x = 0.1 + paddle * 0.22 + back * 0.3;
      elbow.rotation.y = s * (0.25 + back * 0.9 - paddle * 0.3);
      hand.rotation.x = 0.35 + Math.sin(wiggle + s) * (0.3 + 0.2 * hi); // fingers wiggle
    }
  };

  const uniforms = idleUniforms();
  return rigModel(def, seed, { root, body, material: mat, uniforms, animate }, { length: P.len, total: P.len + 0.35, noseZ: HALF, radius: 0.42, up: 0.09, down: 0.16 }, -1);
}

/**
 * A young dwarf frog, still a tadpole: a round, see-through grey-brown body with the dark coil of its gut showing, a
 * tiny eye on each side, and a long tail fin. The tail is one soft shape that ripples from root to tip (its vertices
 * move each frame), fast when it swims and slow when it hangs head-down in the water, as these tadpoles do.
 */
function buildTadpole(seed: number | undefined, variant: string): FishModel {
  const sd = (seed ?? 0) % 997;
  const { pal } = paletteFor(variant, sd);
  const def = SPECIES.dwarf;
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0, transparent: true, opacity: 0.92 });
  const root = new Group();
  const body = new Group();
  root.add(body);
  const skin = mix(pal.back, 0xb8b0a0, 0.45), pale = mix(skin, 0xece6da, 0.6), gut = mix(pal.back, 0x201810, 0.6);
  // the fin is clear but for a smoky tint, so it still shows against pale sand or a bright background
  const fin = mix(skin, 0x9a9488, 0.5);

  // the body: a plump oval, darker above, the gut a soft dark patch low in the middle, freckled faintly
  const bodyParts: BufferGeometry[] = [
    blob([0, 0, 0.16], [0.11, 0.095, 0.17], (x, y, z, o) => {
      o.setHex(skin).lerp(tmpColor.setHex(pale), sm(-y, -0.1, 0.7));
      o.lerp(tmpColor.setHex(gut), (1 - sm(Math.hypot(x * 1.3, y + 0.35, z + 0.1), 0.25, 0.6)) * 0.75);
      o.lerp(tmpColor.setHex(pal.spot), sm(vnoise(x * 6, y * 6, z * 6, sd), 0.7, 0.8) * 0.4 * sm(y, 0, 0.5));
    }, [0, 0, 0], [22, 16]),
  ];
  for (const s of [1, -1]) {
    bodyParts.push(blob([s * 0.08, 0.035, 0.26], [0.024, 0.024, 0.024], EYE, [0, 0, 0], [8, 6]));
    bodyParts.push(blob([s * 0.098, 0.043, 0.268], [0.006, 0.006, 0.006], 0xffffff, [0, 0, 0], [5, 4]));
  }
  body.add(new Mesh(combine(bodyParts), mat));

  // the tail: a flattened, tapering lens from deep inside the body to a soft point, a little darker along its middle
  const tail = blob([0, 0, -0.16], [0.03, 0.1, 0.3], (_x, y, _z, o) => o.setHex(fin).lerp(tmpColor.setHex(skin), 1 - sm(Math.abs(y), 0.15, 0.6)), [0, 0, 0], [16, 28]);
  const pos = tail.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    // taper toward the tip: thinner and lower, the root swelling to meet the body
    const k = 1 - sm(z, -0.46, 0.06);
    pos.setX(i, pos.getX(i) * MathUtils.lerp(1.4, 0.35, k));
    pos.setY(i, pos.getY(i) * MathUtils.lerp(0.9, 0.3, k * k));
  }
  tail.computeVertexNormals();
  const base = Float32Array.from(pos.array as Float32Array);
  body.add(new Mesh(tail, mat));

  let t = Math.random() * 10;
  const animate = (dt: number, move: number) => {
    t += dt;
    const low = uniforms.uClamp.value, hi = uniforms.uFlare.value;
    // swimming: quick beats; resting: a slow sway; sick: barely moving
    const rate = (move < 0 ? 4 : 16 + 6 * hi) * (1 - 0.6 * low);
    const amp = (move < 0 ? 0.03 : 0.07) * (1 - 0.5 * low);
    for (let i = 0; i < pos.count; i++) {
      const z = base[i * 3 + 2];
      const k = 1 - sm(z, -0.46, 0.04);
      pos.setX(i, base[i * 3] + Math.sin(t * rate + z * 9) * amp * k * k);
    }
    pos.needsUpdate = true;
    body.rotation.y = Math.sin(t * rate + 1) * amp * 0.4; // the head swings a little against the tail
  };

  const uniforms = idleUniforms();
  return rigModel(def, seed, { root, body, material: mat, uniforms, animate }, { length: 0.62, total: 0.66, noseZ: 0.33, radius: 0.3, up: 0.1, down: 0.1 }, -1);
}
