// Common musk turtle (Sternotherus odoratus), lifelike:
//  · a high, narrow, smooth dome, dark brown and stained with algae, its horny plates ringed with growth lines (drawn per
//    pixel: five down the back, four each side, small ones round the rim), and a small, pale belly plate
//  · a big head on a thick neck, with a pointed snout, two thin yellow lines down each side of the face, and barbels
//    under the chin and throat
//  · dark, leathery, freckled skin; sturdy legs with broad webbed feet and long claws; a stub of a tail
// One skin over bones (hide.ts). It walks the bottom in diagonal pairs, paddles when it leaves it, looks about with its
// neck, and draws head and legs in under the shell when it is unwell. Its shell is 1 long here (that is how turtles are
// measured); the origin is in the middle of the body.
import { Box3, type BufferGeometry, Color, Float32BufferAttribute, MathUtils, Vector3 } from "three";
import { SPECIES } from "#config";
import { blob, valueNoise, type V3 } from "#models/critters/kit";
import { hull, loft } from "#models/critters/loft";
import { HIDE, PATTERN, SCUTE, made } from "#models/critters/skin";
import type { FishModel } from "..";
import { type HideBuilder, type Station, eyeball, hideFor, onSkin, paw, ringsOf, sheet, stamp, stationAt, wear } from "./hide";
import { idleUniforms, rigModel } from "./kit";

const { lerp } = MathUtils, sm = MathUtils.smoothstep;
const LOOK = { shell: 0x4a3825, warm: 0x6b4d2d, rim: 0x5b452c, belly: 0x9c7c4a, skin: 0x3a342c, dark: 0x1e1a16, pale: 0x8d8570, stripe: 0xd8c66a, beak: 0x6f5d40, claw: 0x8c7252, iris: 0xa8893a };

/** the shell: half its width and length, how high the dome stands over the rim, and where the rim and the belly lie */
const HW = 0.345, HL = 0.5, HIGH = 0.3, RIM = -0.035, BELLY = -0.145;

/** one stretch of the shell's surface: rings of points from `from` to `to`, each placed, colored and named by `at` */
function rings(n: number, at: (v: number, px: number, pz: number, angle: number, o: Color) => { p: V3; skin: [number, number, number, number]; rho: number }): BufferGeometry {
  const around = 112, pos: number[] = [], col: number[] = [], skin: number[] = [], idx: number[] = [], o = new Color();
  for (let r = 0; r <= n; r++) for (let a = 0; a < around; a++) {
    const angle = (a / around) * Math.PI * 2, q = at(r / n, Math.sin(angle), Math.cos(angle), angle, o);
    pos.push(...q.p);
    col.push(o.r, o.g, o.b);
    skin.push(...q.skin);
  }
  for (let r = 0; r < n; r++) for (let a = 0; a < around; a++) {
    const i = r * around + a, j = r * around + ((a + 1) % around);
    idx.push(i, i + around, j + around, i, j + around, j);
  }
  const g = sheet(pos, col, idx);
  g.setAttribute("aSkin", new Float32BufferAttribute(skin, 4));
  return g;
}

/**
 * The shell: the horny back, over the dome, round the rim and a little way in under it; then the skin of the body, from
 * there across underneath, closing it; and the small belly plate lying on that skin.
 */
function shell(): BufferGeometry[] {
  const c = new Color();
  // seen from above it is an egg, a little narrower in front; the rim flares a touch and lifts over the neck and tail
  const wide = (pz: number) => HW * (1 - 0.09 * Math.max(0, pz) + 0.03 * Math.max(0, -pz));
  const rimAt = (angle: number) => RIM + 0.05 * Math.pow(Math.max(0, Math.cos(angle)), 8) + 0.02 * Math.pow(Math.max(0, -Math.cos(angle)), 10);
  const LIP = 0.13, tuck = (angle: number): [number, number] => [0.93, rimAt(angle) - 0.03];
  const back = rings(48, (v, dx, dz, angle, o) => {
    const under = Math.max(0, (v - (1 - LIP)) / LIP), rho = under ? 1 : Math.max(0.002, Math.sin((v / (1 - LIP)) * (Math.PI / 2))), px = dx * rho, pz = dz * rho;
    const dome = Math.pow(Math.max(0, 1 - Math.pow(rho, 2.25)), 0.58) * (1 - 0.13 * pz), keel = 0.012 * Math.exp(-((px / 0.05) ** 2)) * (1 - sm(rho, 0.5, 0.85));
    // each plate swells a little between its seams
    const flare = 1 + 0.03 * sm(rho, 0.84, 1), rim = lerp(RIM, rimAt(angle), sm(rho, 0.6, 1));
    o.setHex(LOOK.shell).lerp(c.setHex(LOOK.warm), sm(valueNoise(px * 4, dome * 2, pz * 5, 3), 0.45, 0.75) * 0.7).lerp(c.setHex(LOOK.rim), sm(rho, 0.8, 0.95) * 0.6);
    // the edge rolls under
    const [inward, low] = tuck(angle), k = Math.sin(under * Math.PI / 2), out = lerp(flare, inward, 1 - Math.cos(under * Math.PI / 2));
    o.multiplyScalar(1 - 0.45 * under);
    return { p: [px * wide(pz) * out, under ? lerp(rim, low, k) : rim + HIGH * dome + keel, pz * HL * out], skin: [px, pz, 0, SCUTE], rho };
  });
  const body = rings(16, (v, dx, dz, angle, o) => {
    const [inward, low] = tuck(angle), rho = 1 - v, k = sm(v, 0, 0.45);
    o.setHex(LOOK.dark).lerp(c.setHex(LOOK.skin), sm(v, 0.05, 0.3));
    return { p: [dx * Math.max(rho, 0.002) * wide(dz) * inward, lerp(low, BELLY, k), dz * Math.max(rho, 0.002) * HL * inward], skin: [0, 0, 1, HIDE], rho };
  });
  // the belly plate: a flat oval, narrower behind, with a waist where the legs come past
  const P: [number, number] = [0.205, 0.39], plate = blob([0, BELLY + 0.012, -0.005], [P[0], 0.03, P[1]], (x, _y, z, o) => o.setHex(LOOK.belly).lerp(c.setHex(LOOK.shell), sm(valueNoise(x * 4, 1, z * 5, 9), 0.45, 0.8) * 0.45), [0, 0, 0], [40, 14]);
  const at = plate.getAttribute("position"), skin: number[] = [];
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i);
    skin.push(x / P[0], z / P[1], 1, SCUTE);
    at.setXYZ(i, x * (1 - 0.13 * sm(-z, 0, P[1])), y, z);
  }
  plate.setAttribute("aSkin", new Float32BufferAttribute(skin, 4));
  return [back, body, plate];
}

/** neck and head, snout first; the last stretch is deep in the shell, so no end of it ever shows */
const NECK: Station[] = [
  [0.985, 0.052, 0.006, 0.006, 0.006],
  [0.978, 0.052, 0.022, 0.02, 0.02],
  [0.955, 0.052, 0.038, 0.036, 0.04],
  [0.91, 0.05, 0.06, 0.051, 0.066],
  [0.85, 0.044, 0.077, 0.062, 0.091],
  [0.785, 0.034, 0.082, 0.069, 0.108],
  [0.72, 0.022, 0.078, 0.073, 0.11],
  [0.655, 0.01, 0.066, 0.068, 0.094],
  [0.58, 0.0, 0.056, 0.06, 0.074],
  [0.48, -0.008, 0.055, 0.058, 0.072],
  [0.36, -0.014, 0.054, 0.055, 0.072],
  [0.25, -0.018, 0.04, 0.04, 0.05],
  [0.2, -0.018, 0.012, 0.012, 0.014],
];
const LEGS = [{ z: 0.27, front: true }, { z: -0.29, front: false }];
/** bones: the shell, two in the neck and the head; then each leg's shoulder, elbow and foot (right side first); the tail */
const NECK1 = 1, NECK2 = 2, HEAD = 3, LEG = (s: number, k: number) => 4 + (s > 0 ? 0 : 6) + k * 3, TAIL = 16;

function build(b: HideBuilder) {
  const c = new Color(), body = b.bone([0, 0, 0]);
  b.bone([0, -0.014, 0.36], body);
  b.bone([0, -0.006, 0.52], NECK1);
  b.bone([0, 0.012, 0.67], NECK2);
  b.on(body, ...shell());

  // ---- neck and head. The yellow lines are drawn per pixel (PATTERN.face)
  const freckle = (x: number, y: number, z: number) => sm(valueNoise(x, y, z, 11), 0.66, 0.8);
  const head = hull(ringsOf(NECK, 110), 60, (k, up, o, side) => {
    const z = stationAt(NECK, k).z;
    o.setHex(LOOK.skin).lerp(c.setHex(LOOK.dark), sm(up, 0.1, 0.9) * 0.7);
    o.lerp(c.setHex(LOOK.pale), freckle(z * 60, up * 5, side * 5) * (0.18 + 0.3 * sm(-up, 0, 0.6)));
    // the horny beak, pale at its cutting edge, and the line of the mouth, turned down at the back
    const jaw = -0.3 - 0.24 * sm(0.86 - z, 0, 0.06), at = sm(z, 0.795, 0.83);
    o.lerp(c.setHex(LOOK.beak), sm(z, 0.9, 0.955) * 0.6 * sm(-up, -0.5, 0.1));
    o.multiplyScalar(1 - 0.78 * Math.exp(-(((up - jaw) / 0.055) ** 2)) * at);
  }, {
    kind: HIDE, thin: 1, marked: true, square: 0.9,
    bump: (k, up) => {
      const z = stationAt(NECK, k).z, jaw = -0.3 - 0.24 * sm(0.86 - z, 0, 0.06);
      // soft folds of loose skin round the neck, and the mouth's crease
      const fold = 0.022 * Math.sin(z * 118 + Math.sin(up * 3) * 0.8) * (1 - sm(z, 0.6, 0.68));
      return 1 + fold - 0.045 * Math.exp(-(((up - jaw) / 0.07) ** 2)) * sm(z, 0.795, 0.83);
    },
  });
  b.along([[0, -0.018, 0.2], [0, -0.014, 0.36], [0, -0.006, 0.52], [0, 0.012, 0.67], [0, 0.05, 0.98]], [body, NECK1, NECK2, HEAD], 0.42, head);
  for (const s of [1, -1] as const) {
    const e = onSkin(NECK, 0.873, s * 0.98, 0.9), dir: V3 = [s * 0.9, 0.34, 0.34];
    // the eye under its heavy lids
    b.on(HEAD, ...made([blob([e[0] - s * 0.006, e[1], e[2]], [0.023, 0.025, 0.029], LOOK.dark, [0, 0, 0], [14, 10])], HIDE, 1), eyeball([e[0] + s * 0.003, e[1] + 0.001, e[2] + 0.001], 0.0205, dir, LOOK.iris, 0.44));
    // nostrils at the very tip, and the barbels
    b.on(HEAD, ...made([blob([s * 0.0085, 0.062, 0.98], [0.0045, 0.004, 0.005], 0x080605, [0, 0, 0], [7, 5])], HIDE, 1));
    for (const [z, x, len] of [[0.845, 0.02, 0.02], [0.715, 0.028, 0.017]] as const) {
      const at = onSkin(NECK, z, Math.PI - s * (x / 0.07), 0.94);
      const thread = stamp(loft({ pts: [at, [at[0], at[1] - len * 0.55, at[2] + 0.002], [at[0], at[1] - len, at[2] + 0.007]], r: [0.0062, 0.0042, 0.0014], radial: 8, rings: 3, up: [0, 0, 1], paint: 0x655d49 }), HIDE, 1);
      b.on(z > 0.8 ? HEAD : NECK2, thread);
    }

    // ---- legs: out from under the rim, down from the elbow to a broad webbed foot with long claws
    LEGS.forEach(({ z, front }, k) => {
      const dir = front ? 1 : -1, root: V3 = [s * 0.175, -0.078, z], elbow: V3 = [s * 0.335, -0.092, z + 0.055 * dir], wrist: V3 = [s * 0.37, -0.176, z + 0.085 * dir];
      const iSh = b.bone(root, body), iElbow = b.bone(elbow, iSh), iFoot = b.bone(wrist, iElbow);
      if (iSh !== LEG(s, k)) throw new Error("turtle bones out of order");
      const mid = (a: V3, q: V3, t: number, up = 0): V3 => [lerp(a[0], q[0], t), lerp(a[1], q[1], t) + up, lerp(a[2], q[2], t)];
      const paint = (u: number, x: number, y: number, o: Color) => {
        o.setHex(LOOK.skin).lerp(c.setHex(LOOK.dark), sm(y, -0.2, 0.9) * 0.6);
        o.lerp(c.setHex(LOOK.pale), freckle(u * 16 + k * 7, x * 3, y * 3) * 0.3);
      };
      const fat = front ? 1 : 1.1;
      const limb = stamp(loft({
        pts: [root, mid(root, elbow, 0.5, 0.006), elbow, mid(elbow, wrist, 0.5), wrist], r: [[0.062, 0.05], [0.068, 0.056], [0.06, 0.054], [0.05, 0.046], [0.042, 0.03]].map(([w, h]): [number, number] => [w * fat, h * fat]), radial: 18, rings: 7, up: [0, 0.3, 1], paint,
        bump: (u, _x, y) => 1 + 0.024 * Math.sin(u * 62) * sm(Math.abs(y), 0, 0.6) * (1 - sm(u, 0.7, 0.9)), // creases
      }), HIDE, 1);
      const heading = s * (front ? 0.5 : 0.95);
      b.along([root, elbow, wrist, [wrist[0], wrist[1] - 0.04, wrist[2] + 0.01]], [iSh, iElbow, iFoot], 0.32, limb);
      b.on(iFoot, ...paw({
        at: [wrist[0], wrist[1] - 0.004, wrist[2]], heading, side: s, spread: front ? 0.72 : 0.8, r: [0.026, 0.0115], drop: 0.014, thin: 1, color: LOOK.skin, tip: LOOK.dark,
        toes: front ? [0.076, 0.098, 0.106, 0.1, 0.08] : [0.084, 0.112, 0.122, 0.114, 0.088], web: { reach: 0.9, color: LOOK.dark, solid: 1 }, claw: { color: LOOK.claw, len: front ? 0.046 : 0.04, count: front ? 5 : 4 },
      }));
    });
  }
  // ---- a stub of a tail, its root buried in the body
  const tail = b.bone([0, -0.07, -0.42], body);
  if (tail !== TAIL) throw new Error("turtle bones out of order");
  b.on(tail, stamp(loft({ pts: [[0, -0.07, -0.36], [0, -0.075, -0.46], [0, -0.09, -0.55], [0, -0.108, -0.6]], r: [[0.05, 0.036], [0.038, 0.03], [0.021, 0.019], [0.007, 0.007]], radial: 14, rings: 5, paint: (u, _x, y, o) => o.setHex(LOOK.skin).lerp(c.setHex(LOOK.dark), sm(y, -0.2, 0.8) * 0.6).lerp(c.setHex(LOOK.claw), sm(u, 0.93, 1) * 0.5) }), HIDE, 1));
}

export function buildMuskTurtle(seed?: number): FishModel {
  const { root, body, bones, material } = wear(hideFor("musk", build), { mark: LOOK.stripe, pattern: [PATTERN.face, 1], seed: 0 }, new Box3(new Vector3(-0.62, -0.32, -0.72), new Vector3(0.62, 0.36, 1.15)));
  const legs = [1, -1].flatMap((s) => LEGS.map(({ front }, k) => ({ s, front, sh: bones[LEG(s, k)], elbow: bones[LEG(s, k) + 1], foot: bones[LEG(s, k) + 2], x: bones[LEG(s, k)].position.x, y: bones[LEG(s, k)].position.y })));
  const reach = [NECK1, NECK2, HEAD].map((i) => ({ b: bones[i], y: bones[i].position.y, z: bones[i].position.z }));

  // ---- `move` is how fast it goes (0 = still). Legs walk in diagonal pairs, or row when it is off the bottom (`swim`)
  let t = Math.random() * 10, phase = 0, afloat = 0;
  const animate = (dt: number, move: number, swim = 0) => {
    t += dt;
    const sp = Math.min(1, Math.max(0, move));
    afloat += (swim - afloat) * Math.min(1, dt * 2.5);
    // rowing strokes are quicker than steps, and it keeps sculling gently while it floats
    phase += dt * lerp(0.4 + sp * 8.6, 2.2 + sp * 6, afloat);
    // mood: stressed or sick, head, legs and tail draw into the shell; excited, it stretches its neck out
    const low = uniforms.uClamp.value, hi = uniforms.uFlare.value, amt = sm(sp, 0.02, 0.35), turn = uniforms.uHead?.value ?? 0;
    for (const { s, front, sh, elbow, foot, x, y } of legs) {
      const ph = phase + (front ? 0 : Math.PI) + (s > 0 ? 0 : Math.PI), w = Math.sin(ph), up = Math.max(0, Math.cos(ph)), idle = Math.sin(t * 1.1 + ph) * 0.05;
      sh.position.set(x - s * 0.1 * low, y + 0.012 * low, sh.position.z);
      // on the ground: swing forward lifted, push back flat. Afloat: a wide sweep back with the web open, then tucked forward
      const power = 0.3 + 0.7 * sp;
      const walkY = -(w * 0.42 * amt + idle), rowY = (front ? 0.3 : 0.45) - w * 0.62 * power;
      sh.rotation.y = s * (lerp(walkY, rowY, afloat) + (front ? -0.75 : 0.8) * low);
      sh.rotation.z = s * (lerp(up * 0.3 * amt, 0.14 + up * 0.3 * power, afloat) + 0.1 * low);
      elbow.rotation.z = s * lerp(-up * 0.18 * amt, 0.42 - up * 0.3 * power, afloat);
      elbow.rotation.y = s * lerp(-w * 0.12 * amt, 0.3, afloat);
      foot.rotation.x = lerp(up * 0.3 * amt, 0.55 + w * 0.35 * power, afloat);
    }
    // the neck reaches and looks about; it leads into turns. Pulled in, it folds away under the shell, head last and lowest
    const rest = 0.24 - 0.1 * Math.sin(t * 0.43) * (1 - amt) - 0.1 * amt - 0.24 * hi - 0.08 * afloat, inside = lerp(Math.max(0, rest), 1, low);
    reach.forEach(({ b, z, y }, i) => b.position.set(0, y - [0.045, 0.02, 0.012][i] * inside * inside, z - [0.05, 0.13, 0.13][i] * inside));
    const look = Math.sin(t * 0.5) * 0.16 + Math.sin(t * 0.21 + 2) * 0.12;
    bones[NECK1].rotation.set(-0.05 * hi - 0.06 * afloat + 0.04 * low, (look * (1 - amt * 0.6) * 0.8 + turn * 0.9) * (1 - low), 0);
    bones[NECK2].rotation.set(-0.06 * hi + Math.sin(t * 0.37) * 0.05, (look * 0.8 + turn * 0.9 + Math.sin(phase * 0.5) * 0.06 * amt) * (1 - low), 0);
    bones[HEAD].rotation.set(0.05 * hi + 0.06 * afloat + Math.sin(t * 0.61) * 0.05, (look * 0.7 + turn * 0.6) * (1 - 0.7 * low), Math.sin(t * 0.33) * 0.05);
    bones[TAIL].rotation.y = Math.sin(phase * 0.5) * 0.3 * Math.max(amt, afloat) - turn * 0.5;
    bones[TAIL].scale.setScalar(1 - 0.35 * low);
  };

  const uniforms = idleUniforms();
  return rigModel(SPECIES.musk, seed, { root, body, material, uniforms, animate }, { length: 1, total: 1.55, noseZ: 0.985, radius: 0.72, up: 0.285, down: 0.205, real: 1 });
}
