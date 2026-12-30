// Dyeing poison dart frog (Dendrobates tinctorius), lifelike:
//  · a sturdy body humped over the hips, a broad blunt head with no neck, a round eardrum behind each eye
//  · large, glossy black eyes bulging from the upper sides of the head (it hunts by sight, by day)
//  · smooth, glossy skin in vivid color with black blotches; the legs usually darker than the back
//  · four fingers and five toes, not webbed, each ending in a small flat pad
//  · it sits up on straight arms with its long hind legs folded in a Z along its sides
// One skin over bones (hide.ts). The legs are solved to where the feet go (two-bone reach), so the feet stay planted as it
// walks, and it hops, sits, taps a toe before a strike and flicks out its tongue (`FrogPose`, set by
// entities/pets/species/dartFrog.ts). It is 1 long here from snout to vent; the ground is `FLOOR` below its middle.
import { Box3, type Bone, Color, MathUtils, Quaternion, Vector3 } from "three";
import { SPECIES } from "#config";
import { blob, valueNoise, type V3 } from "#models/critters/kit";
import { hull, loft } from "#models/critters/loft";
import { PATTERN, SLIME, made } from "#models/critters/skin";
import type { FishModel } from "..";
import { type HideBuilder, type Station, eyeball, hideFor, onSkin, ringsOf, stamp, stationAt, wear } from "./hide";
import { idleUniforms, rigModel } from "./kit";

const { clamp, lerp, smoothstep: sm } = MathUtils;

/** How it is posed this frame: set by the pet, read by `animate`. All 0..1 unless said. */
export interface FrogPose {
  /** where it is in its walking cycle (turns over at 1), and how much it is walking */
  step: number;
  walk: number;
  /** how far through a hop it is (0: not hopping) */
  hop: number;
  /** tapping a hind toe, as they do before a strike */
  tap: number;
  /** how far out the tongue is, and how far that is in the rig's own units */
  tongue: number;
  reach: number;
  /** leaning into a strike */
  lunge: number;
  /** eyes pulled down into the head (to swallow, or to sleep) */
  blink: number;
  sleep: number;
  /** kicking through water */
  swim: number;
  /** dead: sprawled, limbs loose */
  limp: number;
}

/** how far below the frog's middle its feet stand, and how far ahead of it its snout is */
export const FLOOR = 0.2;
export const SNOUT = 0.5;
/** how far one walking cycle carries it */
export const CYCLE = 0.3;

interface Palette {
  back: number;
  side: number;
  belly: number;
  limb: number;
  toe: number;
  mark: number;
  stripe?: number;
  pattern: [number, number];
}
const LOOKS: Record<string, Palette> = {
  azureus: { back: 0x2f8ee6, side: 0x2470cc, belly: 0x2b62b4, limb: 0x1b3ea6, toe: 0x3b5590, mark: 0x04060c, pattern: [PATTERN.specks, 9] },
  citronella: { back: 0xf4c712, side: 0xe6ae10, belly: 0x1c2038, limb: 0x1a2350, toe: 0x3a4266, mark: 0x07070a, pattern: [PATTERN.blotches, 7] },
  cobalt: { back: 0x0d0e13, side: 0x0b0c12, belly: 0x14225a, limb: 0x1c43b0, toe: 0x31488c, mark: 0x020204, stripe: 0xf2cf20, pattern: [PATTERN.specks, 13] },
};

/** the trunk, snout first: a blunt head, the hump over the hips, the vent */
const TRUNK: Station[] = [
  [0.5, 0.0, 0.016, 0.014, 0.018],
  [0.482, 0.0, 0.046, 0.042, 0.066],
  [0.43, 0.006, 0.076, 0.064, 0.112],
  [0.34, 0.016, 0.1, 0.08, 0.15],
  [0.24, 0.018, 0.108, 0.09, 0.158],
  [0.12, 0.012, 0.11, 0.104, 0.148],
  [-0.02, 0.016, 0.124, 0.112, 0.168],
  [-0.16, 0.036, 0.128, 0.108, 0.162],
  [-0.28, 0.022, 0.106, 0.09, 0.124],
  [-0.4, -0.004, 0.066, 0.06, 0.082],
  [-0.48, -0.02, 0.014, 0.014, 0.022],
];

const HIP: V3 = [0.085, -0.014, -0.33], SHOULDER: V3 = [0.11, -0.04, 0.17];
const THIGH = 0.32, SHIN = 0.33, TARSUS = 0.15, UPPER = 0.19, FORE = 0.18;
/** the trunk bone turns about this point, between the hips */
const PIVOT: V3 = [0, -0.04, -0.33];
const MOUTH: V3 = [0, -0.012, 0.47];

// bones, in the order they are made: trunk, throat, tongue, then for each side (+1 first) its eye, thigh, shin, foot,
// long toe, upper arm, forearm and hand
const PER_SIDE = 8;
const sideStart = (s: number) => (s > 0 ? 3 : 3 + PER_SIDE);

function build(b: HideBuilder, pal: Palette) {
  const c = new Color();
  const trunk = b.bone([0, 0, 0]);
  const throat = b.bone([0, -0.05, 0.34], trunk);
  const tongue = b.bone(MOUTH, trunk);

  // ---- the trunk
  b.on(trunk, hull(ringsOf(TRUNK, 90), 72, (k, up, o) => {
    const z = stationAt(TRUNK, k).z;
    o.setHex(pal.back).lerp(c.setHex(pal.side), sm(0.62 - up, 0, 0.6));
    o.lerp(c.setHex(pal.belly), sm(-0.15 - up, 0, 0.45));
    if (pal.stripe) {
      // a yellow line down each side of the back, from the snout to the hips, broken a little
      const a = Math.acos(clamp(up, -1, 1)) + (valueNoise(k * 17, up * 5, 2) - 0.5) * 0.22;
      o.lerp(c.setHex(pal.stripe), (sm(a, 0.55, 0.68) - sm(a, 1.08, 1.2)) * sm(z, -0.4, -0.26));
    }
    // a faint sheen along the hump, and the line of the mouth
    o.multiplyScalar(0.94 + 0.12 * valueNoise(k * 22, up * 8, 5));
    o.multiplyScalar(1 - 0.7 * Math.exp(-(((up + 0.14) / 0.055) ** 2)) * sm(z, 0.31, 0.37));
  }, { kind: SLIME, thin: 0, marked: true, square: 0.82, bump: (k, up) => 1 - 0.035 * Math.exp(-(((up + 0.14) / 0.08) ** 2)) * (1 - sm(k, 0.12, 0.2)) }));

  // the throat, which pumps quickly as it breathes
  b.on(throat, ...made([blob([0, -0.046, 0.335], [0.092, 0.044, 0.1], mixHex(pal.belly, pal.side, 0.3), [0, 0, 0], [18, 12])], SLIME, 0));

  // the tongue: built one unit long, drawn in until it strikes
  b.on(tongue, ...made([loft({ pts: [MOUTH, [0, MOUTH[1], MOUTH[2] + 0.5], [0, MOUTH[1], MOUTH[2] + 0.93], [0, MOUTH[1], MOUTH[2] + 1]], r: [0.016, 0.014, 0.03, 0.022], radial: 8, rings: 3, paint: 0xd9787c })], SLIME, 0.3));

  for (const s of [1, -1] as const) {
    // ---- eyes: a big dark bead under a lid of skin, looking out to the side and a little forward and up
    const at = onSkin(TRUNK, 0.34, s * 0.82, 0.9), eye = b.bone(at, trunk), dir: V3 = [s * 0.82, 0.42, 0.38];
    b.on(eye, eyeball([at[0] + s * 0.012, at[1] + 0.012, at[2] + 0.004], 0.052, dir, 0x2a2119, 0.82));
    b.on(trunk, ...made([blob([at[0] - s * 0.018, at[1] + 0.008, at[2] - 0.012], [0.042, 0.042, 0.064], pal.back, [0, 0, 0], [14, 10])], SLIME, 0));
    // the eardrum, a flat disc just behind and below the eye, and a nostril at the snout
    const ear = onSkin(TRUNK, 0.225, s * 1.22, 0.965), nose = onSkin(TRUNK, 0.47, s * 0.6, 0.99);
    b.on(trunk, ...made([blob(ear, [0.009, 0.028, 0.028], mixHex(pal.side, 0x000000, 0.4), [0, 0, 0], [12, 9]), blob(nose, [0.008, 0.006, 0.007], 0x05060a, [0, 0, 0], [8, 6])], SLIME, 0));

    const paint = (from: number, to: number) => (u: number, _x: number, y: number, o: Color) => {
      o.setHex(from).lerp(c.setHex(to), sm(u, 0.05, 0.6)).lerp(c.setHex(pal.belly), sm(-y, 0.2, 0.95) * 0.4);
    };
    const seg = (bone: number, pts: V3[], r: number[], from: number, to: number) =>
      b.on(bone, stamp(loft({ pts, r, radial: 20, rings: 6, paint: paint(from, to) }), SLIME, 0, true));
    const along = (p: V3, d: number, x = 0, y = 0): V3 => [p[0] + s * x, p[1] + y, p[2] + d];

    // ---- hind leg, modeled stretched straight back
    const hip: V3 = [s * HIP[0], HIP[1], HIP[2]], knee = along(hip, -THIGH), ankle = along(knee, -SHIN), foot = along(ankle, -TARSUS);
    const iHip = b.bone(hip), iKnee = b.bone(knee, iHip), iFoot = b.bone(ankle, iKnee), iToe = b.bone(foot, iFoot);
    seg(iHip, [along(hip, 0.04), hip, along(hip, -0.1, 0.006), along(hip, -0.21, 0.006), knee], [0.04, 0.066, 0.074, 0.055, 0.037], pal.side, pal.limb);
    seg(iKnee, [knee, along(knee, -0.1, 0.004), along(knee, -0.22), ankle], [0.037, 0.048, 0.031, 0.025], pal.limb, pal.limb);
    seg(iFoot, [ankle, along(ankle, -0.08), foot], [0.025, 0.024, 0.028], pal.limb, pal.limb);
    toes(b, iFoot, iToe, foot, Math.PI, -s, [0.075, 0.11, 0.155, 0.2, 0.135], 0.62, pal);

    // ---- arm, modeled held straight out in front
    const sh: V3 = [s * SHOULDER[0], SHOULDER[1], SHOULDER[2]], elbow = along(sh, UPPER), wrist = along(elbow, FORE);
    const iSh = b.bone(sh), iElbow = b.bone(elbow, iSh), iHand = b.bone(wrist, iElbow);
    seg(iSh, [along(sh, -0.035, -0.02), sh, along(sh, 0.09), elbow], [0.04, 0.052, 0.04, 0.03], pal.side, pal.limb);
    seg(iElbow, [elbow, along(elbow, 0.07), wrist], [0.03, 0.034, 0.021], pal.limb, pal.limb);
    toes(b, iHand, -1, wrist, 0, s, [0.08, 0.1, 0.13, 0.1], 0.72, pal);
  }
}

const _a = new Color(), _b = new Color();
const mixHex = (a: number, b: number, t: number) => _a.setHex(a).lerp(_b.setHex(b), t).getHex();

/** Toes fanned out flat from `at`, each ending in a flat, rounded pad; `tapper` moves the longest one by itself. */
function toes(b: HideBuilder, bone: number, tapper: number, at: V3, heading: number, side: number, lens: number[], spread: number, pal: Palette) {
  lens.forEach((len, i) => {
    const a = heading + side * lerp(-spread, spread, i / (lens.length - 1)), dx = Math.sin(a), dz = Math.cos(a);
    const p = (k: number, y: number): V3 => [at[0] + dx * len * k, at[1] + y, at[2] + dz * len * k];
    const on = tapper >= 0 && i === 3 ? tapper : bone;
    b.on(on, stamp(loft({ pts: [at, p(0.45, -0.008), p(0.86, -0.02), p(1, -0.018)], r: [0.019, 0.0115, 0.009, 0.009], radial: 10, rings: 4, paint: (u, _x, _y, o) => o.setHex(pal.limb).lerp(_b.setHex(pal.toe), u) }), SLIME, 0));
    b.on(on, ...made([blob(p(1.02, -0.02), [0.018, 0.009, 0.018], pal.toe, [0, 0, 0], [10, 7])], SLIME, 0));
  });
}

const _u = new Vector3(), _perp = new Vector3(), _mid = new Vector3(), _end = new Vector3(), _d1 = new Vector3(), _d2 = new Vector3();
const _q1 = new Quaternion(), _q2 = new Quaternion(), _q3 = new Quaternion();
const Y = new Vector3(0, 1, 0), BACK = new Vector3(0, 0, -1), AHEAD = new Vector3(0, 0, 1);

/** Turn a two-part limb (rest pointing `rest`) from `root` so its end comes to `to`, its middle joint bending toward `pole`. */
function reachFor(upper: Bone, lower: Bone, end: Bone, root: Vector3, to: Vector3, a: number, b: number, pole: Vector3, rest: Vector3, endTurn: Quaternion) {
  _u.subVectors(to, root);
  const d = clamp(_u.length(), Math.abs(a - b) + 0.01, a + b - 0.002);
  _u.normalize();
  const cos = (a * a + d * d - b * b) / (2 * a * d);
  _perp.copy(pole).addScaledVector(_u, -pole.dot(_u)).normalize();
  _mid.copy(root).addScaledVector(_u, a * cos).addScaledVector(_perp, a * Math.sqrt(Math.max(0, 1 - cos * cos)));
  _end.copy(root).addScaledVector(_u, d);
  upper.position.copy(root);
  _q1.setFromUnitVectors(rest, _d1.subVectors(_mid, root).normalize());
  _q2.setFromUnitVectors(rest, _d2.subVectors(_end, _mid).normalize());
  upper.quaternion.copy(_q1);
  lower.quaternion.copy(_q3.copy(_q1).invert().multiply(_q2));
  // (the hand or foot keeps its own heading, whatever the limb above it does)
  end.quaternion.copy(_q2.invert().multiply(endTurn));
}

export function buildDartFrog(seed?: number, variant?: string): FishModel {
  const key = variant && LOOKS[variant] ? variant : "azureus", pal = LOOKS[key];
  const hide = hideFor("dartFrog:" + key, (b) => build(b, pal));
  const { root, body, bones, material } = wear(hide, { mark: pal.mark, pattern: pal.pattern, seed, pupil: 0x020202 }, new Box3(new Vector3(-0.8, -0.35, -1.1), new Vector3(0.8, 0.45, 1.1)));
  const eyes = [bones[sideStart(1)], bones[sideStart(-1)]];
  const eyeRest = eyes.map((e) => e.position.clone());
  const limbs = ([1, -1] as const).map((s) => {
    const i = sideStart(s) + 1;
    return { s, hip: bones[i], knee: bones[i + 1], foot: bones[i + 2], toe: bones[i + 3], sh: bones[i + 4], elbow: bones[i + 5], hand: bones[i + 6] };
  });

  const pose: FrogPose = { step: 0, walk: 0, hop: 0, tap: 0, tongue: 0, reach: 0.3, lunge: 0, blink: 0, sleep: 0, swim: 0, limp: 0 };
  const trunk = bones[0], throat = bones[1], tongue = bones[2];
  const uniforms = idleUniforms();
  let t = Math.random() * 10;
  const root0 = new Vector3(), to = new Vector3(), pole = new Vector3(), turn = new Quaternion(), pitchQ = new Quaternion(), X = new Vector3(1, 0, 0);
  const pivot = new Vector3(...PIVOT), shift = new Vector3();
  /** a point of the trunk (as modeled) where the trunk is now */
  const carried = (out: Vector3, at: V3) => out.set(...at).sub(pivot).applyQuaternion(pitchQ).add(pivot).add(shift);

  const animate = (dt: number) => {
    t += dt;
    const low = uniforms.uClamp.value, hi = uniforms.uFlare.value, { walk, swim, limp, sleep } = pose;
    const h = pose.hop, air = h > 0 ? Math.sin(Math.PI * h) : 0;
    // the hind legs push off straight and are drawn up again before it lands
    const push = h > 0 ? sm(h, 0, 0.22) * (1 - sm(h, 0.55, 0.96)) : 0;
    // ---- the trunk: sitting up on its arms; flat when asleep, ill, hopping or swimming
    const flat = Math.max(sleep, 0.7 * low, limp);
    let pitch = -lerp(0.3 + 0.06 * hi, 0.04, flat) + walk * 0.1 + pose.lunge * 0.3 - (h > 0 ? 0.28 * Math.cos(Math.PI * h) * air + 0.1 * air : 0);
    pitch = lerp(pitch, -0.04, swim);
    pitchQ.setFromAxisAngle(X, pitch);
    const breathe = Math.sin(t * 2.1) * 0.003;
    shift.set(Math.sin(pose.step * Math.PI * 2) * 0.012 * walk, lerp(-0.055, -0.1, flat) + 0.028 * walk + breathe + 0.02 * air, pose.lunge * 0.07);
    trunk.quaternion.copy(pitchQ);
    trunk.position.copy(pivot).negate().applyQuaternion(pitchQ).add(pivot).add(shift);
    trunk.rotateY(Math.sin(pose.step * Math.PI * 2) * 0.05 * walk);
    // ---- the throat pumps, fast; slower asleep
    const pump = Math.max(0, Math.sin(t * lerp(11, 4, sleep))) * (1 - limp);
    throat.scale.set(1, 1 + 0.2 * pump, 1 + 0.05 * pump);
    // ---- eyes pulled in
    const shut = Math.max(pose.blink, sleep * 0.75, limp * 0.5);
    eyes.forEach((e, i) => {
      e.position.copy(eyeRest[i]);
      e.position.y -= 0.035 * shut;
      e.position.x -= (i ? -1 : 1) * 0.014 * shut;
      e.scale.setScalar(1 - 0.18 * shut);
    });
    // ---- tongue
    const out = pose.tongue;
    tongue.scale.set(out > 0.01 ? 1 : 0.001, out > 0.01 ? 1 : 0.001, out > 0.01 ? out * pose.reach : 0.001);

    // ---- limbs: where each foot is to be. Walking they step one after another (hind, then fore on the same side), a foot
    // on the ground sliding back under it exactly as fast as it goes forward
    const at = (phase: number) => {
      const p = (((pose.step + phase) % 1) + 1) % 1, stance = 0.75, span = CYCLE * stance;
      if (p < stance) return { z: span * (0.5 - p / stance), y: 0 };
      const k = (p - stance) / (1 - stance);
      return { z: span * (-0.5 + sm(k, 0, 1)), y: Math.sin(k * Math.PI) * 0.06 };
    };
    for (const l of limbs) {
      const s = l.s;
      // hind: sitting, the heel by the vent and the foot turned out; the knee forward beside the flank
      const hs = at(s > 0 ? 0 : 0.5);
      carried(root0, [s * HIP[0], HIP[1], HIP[2]]);
      const kick = swim ? sm(Math.sin(t * 7), -0.6, 0.9) : 0;
      const ext = Math.max(push, kick * swim);
      to.set(s * lerp(0.2, 0.13, ext), -FLOOR + 0.028 + hs.y * walk + air * 0.03, lerp(-0.4, -0.94, ext) + hs.z * walk);
      if (ext > 0) to.y = lerp(to.y, root0.y - 0.08, ext);
      if (limp > 0) to.set(s * 0.27, -FLOOR + 0.1, -0.68);
      pole.set(s * 1, 0.55, 0.75);
      turn.setFromAxisAngle(Y, lerp(s * 0.75, s * Math.PI * 0.94, ext) - Math.PI);
      reachFor(l.hip, l.knee, l.foot, root0, to, THIGH, SHIN, pole, BACK, turn);
      // (the long middle toe patters before a strike)
      l.toe.rotation.x = -Math.max(0, Math.sin(t * 38 + s)) * 0.55 * pose.tap;

      // fore: propped under the chest, fingers turned in
      const fs = at(s > 0 ? 0.25 : 0.75);
      carried(root0, [s * SHOULDER[0], SHOULDER[1], SHOULDER[2]]);
      to.set(s * lerp(0.2, 0.23, flat), -FLOOR + 0.028 + fs.y * walk, lerp(0.29, 0.34, flat) + fs.z * walk);
      if (h > 0) {
        // swept back along the body as it leaves the ground, then reached out to land on
        const back = sm(h, 0.02, 0.25) * (1 - sm(h, 0.4, 0.75)), fore = sm(h, 0.45, 0.72) * (1 - sm(h, 0.86, 1));
        to.lerp(_end.set(root0.x + s * 0.05, root0.y - 0.08, root0.z - 0.26), back).lerp(_end.set(s * 0.18, root0.y - 0.14, root0.z + 0.3), fore);
      }
      if (swim) to.lerp(_end.set(s * 0.22, -FLOOR + 0.1 + Math.sin(t * 7 + s) * 0.04, 0.2), swim);
      if (limp > 0) to.set(s * 0.33, -FLOOR + 0.1, 0.26);
      pole.set(s * 1, 0.15, -0.8);
      turn.setFromAxisAngle(Y, -s * lerp(0.3, 0.05, walk));
      reachFor(l.sh, l.elbow, l.hand, root0, to, UPPER, FORE, pole, AHEAD, turn);
    }
  };

  const m = rigModel(SPECIES.dartFrog, seed, { root, body, material, uniforms, animate }, { length: 1, total: 1.05, noseZ: SNOUT, radius: 0.55, up: 0.24, down: FLOOR, girth: 0.3, mouthY: 0, real: 1 });
  m.frog = pose;
  return m;
}
