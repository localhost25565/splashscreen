// African dwarf frog (Hymenochirus boettgeri), lifelike:
//  · a flat, pear-shaped body, widest at the hips, running out into a pointed snout; no neck and no visible ear
//  · small dark eyes in a gold ring, set on the upper corners of the head (it hunts by smell and touch, not sight)
//  · grainy skin, brown to olive with dark spots, paler and freckled underneath
//  · thin arms held out in front with four webbed fingers; plump thighs and long feet, webbed to the toe tips, with small
//    black claws on the three inner toes
// One skin over bones (hide.ts). The trunk is stiff; the legs are posed from a kick-and-glide cycle (see `animate`), so it
// moves like a frog and not like a fish. It is 1 long here from snout to rump; its legs stretch as far again behind it.
import { Box3, type Bone, Color, MathUtils, Vector3 } from "three";
import { SPECIES, TADPOLE } from "#config";
import { blob, hash3, valueNoise, type V3 } from "#models/critters/kit";
import { hull, loft } from "#models/critters/loft";
import { CLEAR, HIDE, PATTERN, SLIME, made } from "#models/critters/skin";
import type { FishModel } from "..";
import { type HideBuilder, type Station, eyeball, finFold, hideFor, onSkin, paw, ringsOf, stamp, stationAt, wear } from "./hide";
import { idleUniforms, rigModel } from "./kit";

const { clamp, lerp, smoothstep } = MathUtils;
const sm = smoothstep;

/** Color by body region: back, flanks, limbs, webbed feet, spots and belly */
interface Palette {
  back: number;
  side: number;
  limb: number;
  foot: number;
  web: number;
  belly: number;
  spot: number;
  iris: number;
  pupil: number;
}
const COLORS: Record<string, Pick<Palette, "back" | "side" | "limb" | "belly">> = {
  olive: { back: 0x5c583a, side: 0x7d7655, limb: 0x676145, belly: 0xc9bf9a },
  brown: { back: 0x5f4a33, side: 0x856b4c, limb: 0x6b543b, belly: 0xcdb898 },
  gray: { back: 0x66635a, side: 0x8b877c, limb: 0x716d64, belly: 0xc9c2b2 },
  tan: { back: 0x94794f, side: 0xb39a70, limb: 0x9c825a, belly: 0xdccba6 },
  olivegray: { back: 0x5d5c50, side: 0x828072, limb: 0x69675c, belly: 0xc6c1a8 },
  darkbrown: { back: 0x3a2a1d, side: 0x5b4530, limb: 0x463424, belly: 0xb09a7c },
};
const _a = new Color(), _b = new Color();
const mix = (a: number, b: number, t: number) => _a.setHex(a).lerp(_b.setHex(b), t).getHex();

/** which markings each pattern wears, how fine, and in what color (over the ground) */
function markings(pattern: string, spot: number): { pattern: [number, number]; mark: number } {
  if (pattern === "mottled") return { pattern: [PATTERN.blotches, 8.5], mark: mix(spot, 0x4c4a2c, 0.35) };
  if (pattern === "lightmottled") return { pattern: [PATTERN.specks, 17], mark: mix(spot, 0x6a4e30, 0.4) };
  if (pattern === "paleventral") return { pattern: [PATTERN.specks, 12.5], mark: mix(spot, 0x6a5a40, 0.45) };
  if (pattern === "albino") return { pattern: [PATTERN.none, 1], mark: 0 };
  return { pattern: [PATTERN.specks, 13], mark: spot };
}

function paletteFor(variant: string | undefined): Palette & { pattern: string } {
  const [c, pat] = (variant ?? "").split("-");
  if (variant === "albino") return { back: 0xecc6b4, side: 0xf2d8c8, limb: 0xeecabb, foot: 0xf2cfc2, web: 0xf0bfb2, belly: 0xf8eadf, spot: 0xd9a496, iris: 0xe58a7a, pupil: 0xa01c30, pattern: "albino" };
  const base = COLORS[c] ?? COLORS.brown, pale = pat === "lightmottled";
  const lift = (v: number) => (pale ? mix(v, 0xc6ad84, 0.42) : v);
  return {
    back: lift(base.back), side: lift(base.side), limb: lift(base.limb), belly: base.belly,
    foot: mix(lift(base.limb), 0x8f7563, 0.4), web: mix(base.limb, 0x6b5348, 0.5), spot: 0x1d1610, iris: 0x8a6430, pupil: 0x060504, pattern: pat ?? "spotted",
  };
}

/** the trunk, snout first: a flat head, the widest place at the hips, a rounded rump */
const TRUNK: Station[] = [
  [0.505, 0.0, 0.006, 0.006, 0.008],
  [0.49, 0.002, 0.026, 0.02, 0.034],
  [0.45, 0.008, 0.046, 0.034, 0.068],
  [0.38, 0.016, 0.068, 0.05, 0.106],
  [0.29, 0.02, 0.088, 0.072, 0.14],
  [0.17, 0.02, 0.108, 0.098, 0.178],
  [0.02, 0.016, 0.126, 0.118, 0.216],
  [-0.14, 0.01, 0.132, 0.122, 0.236],
  [-0.29, 0.0, 0.12, 0.104, 0.216],
  [-0.4, -0.01, 0.09, 0.068, 0.16],
  [-0.465, -0.016, 0.05, 0.038, 0.09],
  [-0.495, -0.018, 0.012, 0.01, 0.02],
];
const THIGH = 0.27, SHIN = 0.28, ANKLE = 0.1;
const HIP: V3 = [0.12, -0.018, -0.34], SHOULDER: V3 = [0.135, -0.036, 0.2];

/** its bones: the trunk, then hip, knee and ankle, and shoulder, elbow and wrist (right side first) */
const LEG = (s: number) => (s > 0 ? 1 : 7), ARM = (s: number) => LEG(s) + 3;

function build(b: HideBuilder, pal: ReturnType<typeof paletteFor>) {
  const c = new Color(), trunk = b.bone([0, 0, 0]), low = pal.pattern === "paleventral";
  // ---- the trunk: grainy back, softer flanks, a pale belly peppered with dark
  const body = hull(ringsOf(TRUNK, 84), 64, (k, up, o) => {
    const z = stationAt(TRUNK, k).z;
    o.setHex(pal.back).lerp(c.setHex(pal.side), sm(0.62 - up, 0, 0.7));
    o.lerp(c.setHex(pal.belly), sm((low ? 0.24 : -0.02) - up, 0, low ? 0.5 : 0.62) * 0.92);
    const pepper = sm(valueNoise(up * 9 + k * 31, k * 46, up * 7, 3), 0.62, 0.78) * sm(-up, 0, 0.3);
    o.lerp(c.setHex(pal.spot), pepper * (pal.pattern === "albino" ? 0.12 : 0.3));
    // the mouth, a dark line along the edge of the jaw
    o.multiplyScalar(1 - 0.6 * Math.exp(-(((up + 0.12) / 0.07) ** 2)) * sm(z, 0.3, 0.36));
  }, { kind: HIDE, thin: 0, marked: true, square: 0.84, bump: (k, up) => 1 - 0.028 * Math.exp(-(((up + 0.12) / 0.09) ** 2)) * (1 - sm(k, 0.14, 0.2)) });
  b.on(trunk, body);

  for (const s of [1, -1] as const) {
    // ---- eyes: a low bulge of skin with a bead of an eye in it, looking up and out
    const eye = onSkin(TRUNK, 0.355, s * 0.86, 0.95), dir: V3 = [s * 0.78, 0.58, 0.3];
    b.on(trunk, ...made([blob([eye[0] - s * 0.004, eye[1] - 0.004, eye[2]], [0.036, 0.03, 0.039], pal.back, [0, 0, 0], [12, 9])], HIDE), eyeball([eye[0] + s * 0.006, eye[1] + 0.008, eye[2] + 0.002], 0.027, dir, pal.iris, 0.68));
    // nostrils at the tip of the snout
    const nose = onSkin(TRUNK, 0.478, s * 0.62, 0.99);
    b.on(trunk, ...made([blob(nose, [0.007, 0.005, 0.007], mix(pal.back, 0x0a0806, 0.75), [0, 0, 0], [6, 5])], HIDE));

    // ---- hind leg, stretched straight back: thigh, shin and a long webbed foot
    const hip: V3 = [s * HIP[0], HIP[1], HIP[2]], knee: V3 = [hip[0], hip[1], hip[2] - THIGH], ankle: V3 = [hip[0], hip[1] - 0.004, knee[2] - SHIN];
    const iHip = b.bone(hip, trunk), iKnee = b.bone(knee, iHip), iAnkle = b.bone(ankle, iKnee);
    const skin = (from: number, to: number) => (u: number, _x: number, y: number, o: Color) => {
      o.setHex(from).lerp(c.setHex(to), sm(u, 0.1, 0.6));
      o.lerp(c.setHex(pal.belly), sm(-y, 0.15, 0.95) * 0.6);
    };
    const back = (from: V3, z: number, x = 0, y = 0): V3 => [from[0] + s * x, from[1] + y, from[2] - z];
    b.on(iHip, stamp(loft({ pts: [back(hip, -0.05), back(hip, 0.03, 0.004), back(hip, 0.13, 0.008), back(hip, 0.21, 0.004), back(hip, THIGH)], r: [[0.055, 0.062], [0.088, 0.078], [0.092, 0.076], [0.064, 0.056], [0.043, 0.041]], radial: 20, rings: 5, paint: skin(pal.side, pal.limb) }), HIDE, 0, true));
    b.on(iKnee, stamp(loft({ pts: [knee, back(knee, 0.09, 0.006), back(knee, 0.19), ankle], r: [[0.043, 0.041], [0.054, 0.048], [0.036, 0.033], [0.027, 0.025]], radial: 18, rings: 5, paint: skin(pal.limb, pal.limb) }), HIDE, 0, true));
    const heel = back(ankle, ANKLE, 0, -0.004);
    b.on(iAnkle, stamp(loft({ pts: [ankle, back(ankle, ANKLE * 0.5), heel], r: [[0.027, 0.025], [0.029, 0.021], [0.036, 0.015]], radial: 14, rings: 4, paint: skin(pal.limb, pal.foot) }), HIDE, 0, true));
    b.on(iAnkle, ...paw({
      at: heel, heading: Math.PI, side: (s * -1) as 1 | -1, toes: [0.19, 0.25, 0.3, 0.33, 0.31], spread: 0.6, r: [0.015, 0.0055], color: pal.foot, marked: false, drop: 0.012,
      web: { reach: 0.98, color: pal.web, solid: 0.62 }, claw: { color: 0x120d0a, len: 0.026, count: 3 },
    }));

    // ---- arm, held out in front: thin, with four fingers webbed at the root
    const sh: V3 = [s * SHOULDER[0], SHOULDER[1], SHOULDER[2]], elbow: V3 = [sh[0] + s * 0.02, sh[1] - 0.02, sh[2] + 0.115], wrist: V3 = [elbow[0] + s * 0.01, elbow[1] - 0.012, elbow[2] + 0.11];
    const iSh = b.bone(sh, trunk), iElbow = b.bone(elbow, iSh), iWrist = b.bone(wrist, iElbow);
    b.on(iSh, stamp(loft({ pts: [[sh[0] - s * 0.02, sh[1] + 0.012, sh[2] - 0.05], sh, [(sh[0] + elbow[0]) / 2, (sh[1] + elbow[1]) / 2, (sh[2] + elbow[2]) / 2], elbow], r: [[0.036, 0.04], [0.042, 0.042], [0.034, 0.034], [0.026, 0.026]], radial: 16, rings: 4, paint: skin(pal.side, pal.limb) }), HIDE, 0, true));
    b.on(iElbow, stamp(loft({ pts: [elbow, [(elbow[0] + wrist[0]) / 2, (elbow[1] + wrist[1]) / 2, (elbow[2] + wrist[2]) / 2], wrist], r: [[0.026, 0.026], [0.029, 0.026], [0.02, 0.016]], radial: 14, rings: 4, paint: skin(pal.limb, pal.foot) }), HIDE, 0, true));
    b.on(iWrist, ...paw({ at: wrist, heading: s * 0.12, side: s, toes: [0.1, 0.135, 0.14, 0.115], spread: 0.56, r: [0.013, 0.0052], color: pal.foot, drop: 0.01, web: { reach: 0.55, color: pal.web, solid: 0.6 } }));
  }
}

/** how folded the hind legs are, 0..1; p in 0..1 is the kick cycle, p < 0 is resting (treading water) */
function fold(p: number) {
  if (p < 0) return 0.62;
  if (p < 0.16) return 1 - sm(p, 0, 0.16); // the kick: legs snap straight
  if (p < 0.42) return 0; // glide, legs trailing
  if (p < 0.8) return sm(p, 0.42, 0.8); // draw the feet back up
  return 1; // coiled, ready to kick
}

export function buildDwarfFrog(seed?: number, variant?: string): FishModel {
  if (variant?.endsWith(TADPOLE)) return buildTadpole(seed, variant.slice(0, -TADPOLE.length));
  const pal = paletteFor(variant), { pattern, mark } = markings(pal.pattern, pal.spot);
  const hide = hideFor("dwarf:" + (variant ?? ""), (b) => build(b, pal));
  const { root, body, bones, material } = wear(hide, { mark, pattern, seed, pupil: pal.pupil, clear: true }, new Box3(new Vector3(-0.85, -0.3, -1.45), new Vector3(0.85, 0.3, 0.85)));
  const limbs = [1, -1].map((s) => ({ s, hip: bones[LEG(s)], knee: bones[LEG(s) + 1], ankle: bones[LEG(s) + 2], sh: bones[ARM(s)], elbow: bones[ARM(s) + 1], wrist: bones[ARM(s) + 2] }));

  // ---- `move` carries the kick cycle (0..1; negative = resting), see entities/pets/species/dwarfFrog.ts
  let t = Math.random() * 10, wiggle = 0;
  const animate = (dt: number, move: number, _swim = 0, sits = 0) => {
    t += dt;
    const resting = move < 0;
    // mood: stressed or sick, it hunches with its legs and arms drawn in; excited, its fingers work fast
    const low = uniforms.uClamp.value, hi = uniforms.uFlare.value;
    wiggle += dt * (6 + 9 * hi);
    const f = lerp(lerp(fold(move), 0.88, resting ? sits : 0), 0.9, low);
    const kicking = !resting && move < 0.16;
    for (const { s, hip, knee, ankle } of limbs) {
      // folded: the thigh swings out and forward and the shin tucks back along it; stretched: both trail behind
      const tread = (resting ? Math.sin(t * 1.9 + (s > 0 ? 0 : 2.2)) : 0) * (1 - low) * (1 - 0.9 * sits); // out of step, like treading water (not when it sits on the gravel)
      hip.rotation.y = -s * (lerp(0.16, 1.78, f) + tread * 0.13);
      hip.rotation.x = lerp(0, 0.12, f) + tread * 0.06;
      knee.rotation.y = s * (lerp(0.06, 2.42, f) + tread * 0.2);
      // the foot stays flat and turns out; it flaps: spread and hard on the kick, a lazy flutter while gliding
      ankle.rotation.y = -s * (lerp(0.12, 1.25, f) + (kicking ? 0.25 : 0) + tread * 0.12);
      ankle.rotation.x = (kicking ? 0.4 : 0) + Math.sin(t * (resting ? 2.4 : 7) + s) * (resting ? 0.07 : 0.14) * (1 - 0.6 * f) - 0.12 * f;
    }
    for (const { s, sh, elbow, wrist } of limbs) {
      // kick: arms swept back along the sides; otherwise held out in front, paddling, the fingers feeling about
      const back = kicking ? 1 : !resting && move < 0.3 ? 1 - sm(move, 0.16, 0.3) : 0;
      const paddle = Math.sin(t * (resting ? 1.7 : 3.4) + s * 1.6) * (1 - 0.8 * low);
      sh.rotation.y = s * (0.62 + back * 1.6 + paddle * 0.16 - low * 0.35);
      sh.rotation.x = 0.2 + paddle * 0.1 - back * 0.25;
      elbow.rotation.y = -s * (0.75 - back * 0.45 + paddle * 0.2);
      wrist.rotation.x = -0.12 + Math.sin(wiggle + s) * (0.08 + 0.22 * hi);
      wrist.rotation.y = s * (0.2 + Math.sin(wiggle * 0.7 + s * 2) * (0.06 + 0.12 * hi));
    }
  };

  const uniforms = idleUniforms();
  const m = rigModel(SPECIES.dwarf, seed, { root, body, material, uniforms, animate }, { length: 1, total: 1.45, noseZ: 0.505, radius: 0.62, up: 0.16, down: 0.15, real: 1.6 }, -1);
  animate(0, -1, 0, 1); // until it is told otherwise it sits (its pictures in the panels)
  return m;
}

/** the tadpole's trunk: a plump, clear little barrel with its gut showing */
const POLLY: Station[] = [
  [0.5, 0.0, 0.01, 0.01, 0.016],
  [0.485, 0.0, 0.05, 0.05, 0.07],
  [0.42, 0.0, 0.1, 0.1, 0.13],
  [0.3, 0.0, 0.128, 0.138, 0.158],
  [0.14, 0.0, 0.124, 0.14, 0.15],
  [0.0, 0.006, 0.096, 0.1, 0.106],
  [-0.14, 0.012, 0.06, 0.056, 0.052],
  [-0.34, 0.014, 0.036, 0.032, 0.024],
  [-0.6, 0.014, 0.02, 0.018, 0.012],
  [-0.86, 0.012, 0.004, 0.004, 0.003],
];

/**
 * A young dwarf frog, still a tadpole: a round, half-clear body with the dark coil of its gut showing, a bright eye on
 * each side, and a long tail with a clear fin above and below. It ripples from root to tip, fast when it swims and slow
 * when it hangs head down in the water, as these tadpoles do.
 */
function buildTadpole(seed: number | undefined, variant: string): FishModel {
  const pal = paletteFor(variant), JOINTS = 6;
  const hide = hideFor("tadpole:" + variant, (b) => {
    const c = new Color(), skin = mix(pal.back, 0xb8ab90, 0.42), pale = mix(skin, 0xece2cc, 0.6);
    const pts: V3[] = Array.from({ length: JOINTS + 1 }, (_, i) => [0, 0.01, 0.1 - (i / JOINTS) * 0.98]);
    const bones = pts.slice(0, JOINTS).map((p, i) => b.bone(i ? p : [0, 0, 0], i - 1));
    // the coiled gut, seen through the belly
    const gut = Array.from({ length: 26 }, (_, i): V3 => { const a = i * 0.72, r = 0.085 - i * 0.0026; return [Math.cos(a) * r, -0.045 + Math.sin(a) * r * 0.55, 0.24 + Math.sin(a * 0.5) * 0.05]; });
    b.on(bones[0], ...made([loft({ pts: gut, r: gut.map(() => 0.026), radial: 8, rings: 2, paint: mix(pal.back, 0x2a1a0e, 0.65) })], SLIME, 0));
    b.on(bones[0], ...made([blob([0, 0.03, 0.36], [0.055, 0.04, 0.07], mix(pal.back, 0x2a2016, 0.4), [0, 0, 0], [12, 9])], SLIME, 0)); // the brain
    for (const s of [1, -1]) b.on(bones[0], eyeball([s * 0.122, 0.032, 0.37], 0.036, [s, 0.25, 0.35], pal.pattern === "albino" ? 0xe5a090 : 0xc8a860, 0.6));
    b.along(pts, bones, 0.5, stamp(hull(ringsOf(POLLY, 60), 30, (k, up, o) => {
      o.setHex(skin).lerp(c.setHex(pale), sm(-up, -0.2, 0.7));
      o.lerp(c.setHex(pal.spot), sm(valueNoise(k * 40, up * 5, hash3(k > 0.5 ? 1 : 0, 0, 0) * 3, 5), 0.66, 0.8) * 0.4 * sm(up, -0.1, 0.5));
    }), CLEAR, 0.62));
    for (const top of [1, -1]) b.along(pts, bones, 0.5, stamp(finFold(40, (u) => {
      const z = lerp(0.06, -0.9, u), r = 0.02 + 0.09 * Math.sin(Math.PI * Math.pow(u, 0.72)) * (1 - 0.4 * u);
      return { root: [0, 0.012, z], edge: [0, 0.012 + top * r, z - 0.02], thick: 0.01 * (1 - 0.8 * u) };
    }, (u, v, o) => o.setHex(skin).lerp(c.setHex(0xd8d0bc), 0.35 + 0.5 * v).multiplyScalar(0.9 + 0.2 * valueNoise(u * 30, v * 4, top))), CLEAR, 0.3));
  });
  const { root, body, bones, material } = wear(hide, { mark: 0, pattern: [PATTERN.none, 1], seed, pupil: pal.pupil, clear: true }, new Box3(new Vector3(-0.5, -0.3, -1), new Vector3(0.5, 0.3, 0.55)));

  let phase = Math.random() * 10, amp = 0.1;
  const animate = (dt: number, move: number) => {
    const low = uniforms.uClamp.value, hi = uniforms.uFlare.value;
    // swimming: quick beats; resting: a slow sway; sick: barely moving
    phase += dt * (move < 0 ? 3.6 : 15 + 6 * hi) * (1 - 0.6 * low);
    amp += ((move < 0 ? 0.07 : 0.2) * (1 - 0.5 * low) - amp) * Math.min(1, dt * 5);
    bones.forEach((q: Bone, i) => { if (i) q.rotation.y = Math.sin(phase - i * 0.95) * amp * (0.45 + i * 0.16) - uniforms.uBend.value * 0.5; });
    body.rotation.y = Math.sin(phase + 0.6) * amp * 0.3; // the head swings a little against the tail
  };
  const uniforms = idleUniforms();
  return rigModel(SPECIES.dwarf, seed, { root, body, material, uniforms, animate }, { length: 0.8, total: 1.4, noseZ: 0.5, radius: 0.5, up: 0.14, down: 0.14, real: 1.9 }, -1);
}
