// Axolotl (Ambystoma mexicanum), lifelike:
//  · a broad, flat head with a wide smiling mouth, tiny lidless eyes set far apart, and three feathery gills each side:
//    a fleshy stalk hung with rows of fine blood-red threads
//  · a soft, round body with grooves down its flanks, and slim legs with long fingers (four in front, five behind)
//  · a fin that rises behind the head and runs the length of the back, round the tail and back under it
// One skin over bones (hide.ts): it wriggles from the neck to the tail tip when it swims and curves into its turns, walks on
// the bottom in diagonal pairs, and folds its legs and gills back along the body when it swims fast.
// Looks: a color morph (`MORPHS`: the pigment) × a pattern worked out per pixel; GFP fluoresces green.
// It is 1 long here, snout to tail tip.
import { Box3, Color, Float32BufferAttribute, MathUtils, Quaternion, Vector3 } from "three";
import { SPECIES, parseAxolotl, type AxolotlColor, type AxolotlPattern } from "#config";
import { blob, tube, valueNoise, type V3 } from "#models/critters/kit";
import { hull, loft } from "#models/critters/loft";
import { HAIR, PATTERN, SLIME, made } from "#models/critters/skin";
import type { FishModel } from "..";
import { type HideBuilder, type Station, eyeball, finFold, hideFor, onSkin, paw, ringsOf, sheet, stamp, stationAt, wear } from "./hide";
import { idleUniforms, rigModel } from "./kit";

const { lerp } = MathUtils, sm = MathUtils.smoothstep;
const _c = new Color(), _a = new Color(), _b = new Color();
const mix = (a: number, b: number, t: number) => _a.setHex(a).lerp(_b.setHex(b), t).getHex();

/** A color morph: the pigment it has. Patterns are drawn in `mark` (and `pale` for the lighter patches). */
interface Morph {
  body: number;
  belly: number;
  /** the gills' stalks, and the threads on them */
  gill: number;
  thread: number;
  /** pattern pigment: dark spots, patches, lines and bands (pale yellow on albinos, which have no dark pigment) */
  mark: number;
  /** the lighter shade of mottled and marbled patches, and the ground of a piebald */
  pale: number;
  /** the shiny ring round the pupil, and the pupil (albinos have no dark pigment, so theirs are pink) */
  iris: number;
  pupil?: number;
  /** fluorescent color under blue light (GFP) */
  glow?: number;
}

const MORPHS: Record<AxolotlColor, Morph> = {
  wild: { body: 0x4e4a33, belly: 0x7d775c, gill: 0x4a3d33, thread: 0x7d3036, mark: 0x18170f, pale: 0x857d52, iris: 0xc9a13e },
  leucistic: { body: 0xf3d6cd, belly: 0xf6dcd4, gill: 0xf2bdb4, thread: 0xc42c3c, mark: 0x3a3034, pale: 0xfff2ec, iris: 0x4a4038, pupil: 0x050507 },
  albino: { body: 0xf4dfcf, belly: 0xf7e2d6, gill: 0xf4c4b8, thread: 0xd0303e, mark: 0xdcb868, pale: 0xfff6e8, iris: 0xe89aa0, pupil: 0xc02a48 },
  golden: { body: 0xe9bd55, belly: 0xf2dba0, gill: 0xefc793, thread: 0xcf4038, mark: 0xb8761c, pale: 0xfbe6a4, iris: 0xe8a080, pupil: 0xb02840 },
  melanoid: { body: 0x1b1b20, belly: 0x33333a, gill: 0x28242b, thread: 0x4e2a3a, mark: 0x060608, pale: 0x42424a, iris: 0x1c1c20 },
  copper: { body: 0xa8683f, belly: 0xd29c72, gill: 0xb87c58, thread: 0xb83a30, mark: 0x643a1e, pale: 0xd09a6a, iris: 0xc88a50, pupil: 0x7a1c22 },
  gfp: { body: 0xeceada, belly: 0xf3e9dc, gill: 0xf0cfc4, thread: 0xd0404a, mark: 0x37352c, pale: 0xffffff, iris: 0x5a5a40, glow: 0x46ff5a },
};

/** how each pattern is drawn (skin.ts), and how strong its pigment is over the body color */
function markings(p: AxolotlPattern, L: Morph): { pattern: [number, number]; mark: number } {
  const soft = (k: number) => mix(L.body, L.mark, k);
  switch (p) {
    case "solid": return { pattern: [PATTERN.none, 1], mark: 0 };
    case "speckled": return { pattern: [PATTERN.specks, 34], mark: soft(0.92) };
    case "mottled": return { pattern: [PATTERN.blotches, 15], mark: soft(0.8) };
    case "freckled": return { pattern: [PATTERN.freckles, 38], mark: L.mark };
    case "marbled": return { pattern: [PATTERN.marble, 14], mark: soft(0.62) };
    case "piebald": return { pattern: [PATTERN.pied, 9], mark: mix(L.body, L.mark, 0.5) };
    case "reticulated": return { pattern: [PATTERN.net, 19], mark: soft(0.85) };
    case "banded": return { pattern: [PATTERN.saddles, 7.5], mark: soft(0.8) };
  }
}

/** the trunk and the tail's muscle, snout first */
const TRUNK: Station[] = [
  [0.5, 0.0, 0.005, 0.004, 0.012],
  [0.493, 0.001, 0.018, 0.013, 0.036],
  [0.472, 0.003, 0.029, 0.022, 0.06],
  [0.435, 0.006, 0.039, 0.03, 0.078],
  [0.39, 0.008, 0.044, 0.037, 0.087],
  [0.35, 0.008, 0.045, 0.041, 0.084],
  [0.312, 0.005, 0.043, 0.042, 0.064],
  [0.27, 0.002, 0.044, 0.047, 0.053],
  [0.2, 0.0, 0.047, 0.053, 0.057],
  [0.11, 0.0, 0.05, 0.059, 0.064],
  [0.02, 0.0, 0.05, 0.056, 0.061],
  [-0.05, 0.002, 0.047, 0.047, 0.05],
  [-0.11, 0.005, 0.042, 0.036, 0.036],
  [-0.2, 0.008, 0.035, 0.03, 0.026],
  [-0.3, 0.01, 0.027, 0.023, 0.018],
  [-0.4, 0.01, 0.017, 0.015, 0.0105],
  [-0.47, 0.01, 0.008, 0.007, 0.005],
  [-0.5, 0.01, 0.002, 0.002, 0.002],
];
/** the line of bones: head, neck, chest, hips and down the tail */
const SPINE = [0.5, 0.31, 0.2, 0.06, -0.06, -0.15, -0.24, -0.33, -0.42, -0.5];
const HEAD = 0, NECK = 1, CHEST = 2, HIPS = 3, LINE = SPINE.length - 1;

/** the gills, right side: where each stalk grows from (z, angle round the neck), the way it points and its length */
const GILLS: { z: number; a: number; to: V3; len: number }[] = [
  { z: 0.332, a: 0.86, to: [0.6, 0.86, -0.46], len: 0.108 },
  { z: 0.322, a: 1.28, to: [0.95, 0.42, -0.5], len: 0.118 },
  { z: 0.312, a: 1.74, to: [0.98, -0.04, -0.52], len: 0.1 },
];

const LEGS = [{ z: 0.232, hind: false }, { z: -0.042, hind: true }];
/** bones after the spine: three gills, then for each leg its shoulder, elbow and wrist (right side first) */
const GILL = (s: number, k: number) => LINE + (s > 0 ? 0 : 9) + k, LEG = (s: number, k: number) => LINE + (s > 0 ? 0 : 9) + 3 + k * 3;

function build(b: HideBuilder, L: Morph, pattern: AxolotlPattern) {
  const c = new Color(), pied = pattern === "piebald", ground = pied ? mix(L.pale, L.body, 0.12) : L.body, belly = pied ? L.pale : L.belly;
  // the chest is the root: everything else hangs off it, head one way, tail the other
  const pts: V3[] = SPINE.map((z) => [0, 0.004, z]);
  const line: number[] = [];
  for (let i = 0; i < LINE; i++) line.push(b.bone([0, 0.004, i <= NECK ? SPINE[i + 1] : SPINE[i]]));
  // (the head turns about the back of the skull and the neck about the chest; from there each bone turns about its front end)
  b.joints[HEAD].parent = NECK;
  b.joints[NECK].parent = CHEST;
  for (let i = CHEST + 1; i < LINE; i++) b.joints[i].parent = i - 1;

  const patchy = pattern === "mottled" || pattern === "marbled";
  const skin = (z: number, up: number, side: number, o: Color) => {
    o.setHex(ground);
    if (patchy) o.lerp(c.setHex(L.pale), sm(valueNoise(side * 3 + 5, up * 3, z * 21, 7), 0.52, 0.68) * 0.5);
    o.lerp(c.setHex(belly), sm(-up, -0.05, 0.8) * 0.85);
    // blood shows through at the snout, and pink through the pale ones' flanks
    o.lerp(c.setHex(L.gill), 0.2 * sm(z, 0.44, 0.5));
  };
  // ---- head, body and the tail's muscle: one shape, with a groove between every pair of ribs
  const trunk = hull(ringsOf(TRUNK, 190), 56, (k, up, o, side) => {
    const z = stationAt(TRUNK, k).z;
    skin(z, up, side, o);
    const rib = Math.pow(0.5 + 0.5 * Math.cos((z / 0.0205) * Math.PI * 2), 6) * sm(z, -0.05, 0) * (1 - sm(z, 0.2, 0.235)) * sm(Math.abs(side), 0.45, 0.85);
    o.multiplyScalar(1 - 0.2 * rib);
  }, {
    kind: SLIME, marked: true, square: 0.88, thin: (k) => 0.15 + 0.5 * sm(k, 0.62, 1),
    bump: (k, up, side) => {
      const z = stationAt(TRUNK, k).z;
      const rib = Math.pow(0.5 + 0.5 * Math.cos((z / 0.0205) * Math.PI * 2), 5) * sm(z, -0.05, 0) * (1 - sm(z, 0.2, 0.235)) * sm(Math.abs(side), 0.45, 0.85);
      return 1 - 0.045 * rib - 0.02 * Math.exp(-(((up - 0.02) / 0.05) ** 2)) * sm(z, 0.36, 0.4);
    },
  });
  b.along(pts, line, 0.5, trunk);

  // ---- the fin: up from behind the head, along the back, round the tail tip and back underneath to the vent
  const finPaint = (top: boolean) => (u: number, v: number, o: Color) => {
    const z = top ? lerp(0.24, -0.5, u) : lerp(-0.085, -0.5, u);
    skin(z, 0.6, 0, o);
    o.lerp(c.setHex(mix(ground, L.gill, 0.45)), v * 0.4);
    o.multiplyScalar(0.92 + 0.16 * valueNoise(u * 60, v * 2.5, top ? 1 : 2, 3));
  };
  for (const top of [true, false]) {
    const g = stamp(finFold(top ? 96 : 60, (u) => {
      const z = top ? lerp(0.24, -0.505, u) : lerp(-0.085, -0.505, u);
      const m = onSkin(TRUNK, Math.max(-0.497, z), top ? 0 : Math.PI, 0.72);
      // low along the back, tallest halfway down the tail, closing round its tip
      const tall = top ? 0.018 * sm(u, 0, 0.18) + 0.034 * sm(u, 0.35, 0.68) : 0.034 * sm(u, 0, 0.4);
      const close = Math.sqrt(Math.max(0, 1 - Math.pow(sm(u, 0.62, 1), 2.2)));
      const skinY = onSkin(TRUNK, Math.max(-0.497, z), top ? 0 : Math.PI)[1];
      return { root: [0, lerp(m[1], 0.01, sm(u, 0.9, 1)), z], edge: [0, lerp(0.01, skinY + (top ? tall : -tall), close), z - 0.012 * close], thick: lerp(0.008, 0.0025, u) };
    }, finPaint(top)), SLIME, 0.95, true);
    b.along(pts, line, 0.5, g);
  }

  // ---- eyes: tiny beads far apart, looking out and up; the smile; two pinprick nostrils
  for (const s of [1, -1] as const) {
    const e = onSkin(TRUNK, 0.437, s * 0.98, 0.985);
    b.on(line[HEAD], eyeball(e, 0.0092, [s * 0.8, 0.55, 0.28], L.iris, 0.6));
    b.on(line[HEAD], ...made([blob(onSkin(TRUNK, 0.488, s * 0.75, 1), [0.0022, 0.0018, 0.0022], mix(L.body, 0x2a1416, 0.65), [0, 0, 0], [6, 5])], SLIME));
  }
  const lip = Array.from({ length: 23 }, (_, i): V3 => {
    const k = (i - 11) / 11, z = 0.4965 - 0.106 * Math.pow(Math.abs(k), 1.7);
    return onSkin(TRUNK, z, Math.sign(k || 1) * (Math.PI / 2 + 0.24 - 0.34 * Math.pow(Math.abs(k), 5)), i === 11 ? 0 : 1);
  });
  // (the middle of the line would sit inside the snout: put it on its front)
  lip[11] = [0, (lip[10][1] + lip[12][1]) / 2, lip[10][2] + 0.001];
  b.on(line[HEAD], ...made(tube(lip, 0.0016, 0.0016, mix(L.body, 0x3a1418, L.body < 0x606060 ? 0.6 : 0.5), 5), SLIME));

  for (const s of [1, -1] as const) {
    // ---- gills: a stalk that tapers and curls back, with threads hanging in rows down its length
    GILLS.forEach((G, k) => {
      const at = onSkin(TRUNK, G.z, s * G.a, 0.86), d = new Vector3(s * G.to[0], G.to[1], G.to[2]).normalize();
      const bone = b.bone(at, line[HEAD]);
      if (bone !== GILL(s, k)) throw new Error("axolotl bones out of order");
      const curl = new Vector3(0, 0.25 - k * 0.12, -1).normalize(), p = (u: number) => new Vector3(...at).addScaledVector(d, G.len * u).addScaledVector(curl, G.len * 0.3 * u * u);
      const stalk = [0, 0.33, 0.66, 1].map((u) => p(u).toArray() as V3);
      b.on(bone, ...made([loft({ pts: stalk, r: [[0.0125, 0.0105], [0.0092, 0.0078], [0.0062, 0.0055], [0.0022, 0.0022]], radial: 12, rings: 5, paint: (u, _x, _y, o) => o.setHex(mix(L.body, L.gill, 0.5)).lerp(c.setHex(L.gill), sm(u, 0.05, 0.3)).lerp(c.setHex(L.thread), sm(u, 0.55, 1) * 0.55) })], SLIME, 0.5));
      // two rows of threads along its back edge, two more under them, all leaning toward the tip
      const side = new Vector3().crossVectors(d, curl).normalize(), rear = new Vector3().crossVectors(side, d).normalize();
      if (rear.z > 0) rear.negate();
      for (const [turn, long] of [[-1.15, 0.85], [-0.42, 1], [0.42, 1], [1.15, 0.85]] as const) b.on(bone, threads(p, d, rear.clone().multiplyScalar(Math.cos(turn)).addScaledVector(side, Math.sin(turn)), 0.034 * long, L, k * 3 + turn));
    });

    // ---- legs: soft and slim, the elbow out to the side and the forearm down to a hand of long fingers
    LEGS.forEach(({ z, hind }, k) => {
      const root: V3 = [s * 0.036, -0.02, z], y = hind ? -0.026 : -0.03;
      const elbow: V3 = [s * (hind ? 0.094 : 0.092), y, z + (hind ? 0.012 : -0.014)], wrist: V3 = [s * (hind ? 0.112 : 0.11), -0.066, z + (hind ? 0.0 : 0.018)];
      const iSh = b.bone(root, line[hind ? HIPS : CHEST]), iElbow = b.bone(elbow, iSh), iWrist = b.bone(wrist, iElbow);
      if (iSh !== LEG(s, k)) throw new Error("axolotl bones out of order");
      const fat = hind ? 1.12 : 1, mid = (a: V3, q: V3, t: number): V3 => [lerp(a[0], q[0], t), lerp(a[1], q[1], t), lerp(a[2], q[2], t)];
      const limb = stamp(loft({
        pts: [root, mid(root, elbow, 0.5), elbow, mid(elbow, wrist, 0.5), wrist], r: [0.0165 * fat, 0.0138 * fat, 0.0112 * fat, [0.0105, 0.0098], [0.0086, 0.0066]], radial: 14, rings: 6, up: [0, 0, 1],
        paint: (u, _x, _y, o) => { skin(z, 0.2, 0, o); o.lerp(c.setHex(mix(ground, L.gill, 0.4)), sm(u, 0.6, 1) * 0.6); },
      }), SLIME, 0.4, true);
      b.along([root, elbow, wrist, [wrist[0], wrist[1] - 0.02, wrist[2] + 0.01]], [iSh, iElbow, iWrist], 0.28, limb);
      b.on(iWrist, ...paw({
        at: [wrist[0], wrist[1] - 0.002, wrist[2]], heading: s * (hind ? 1.0 : 0.62), side: s, spread: hind ? 0.95 : 0.85, r: [0.0056, 0.0019], drop: 0.005, kind: SLIME, thin: 0.6,
        toes: hind ? [0.03, 0.041, 0.046, 0.042, 0.029] : [0.03, 0.041, 0.041, 0.029], color: mix(ground, L.gill, 0.35), tip: mix(ground, L.thread, 0.3),
      }));
    });
  }
}

/** a row of gill threads: a soft fringe standing off the stalk along `off`, longest in the middle */
function threads(p: (u: number) => Vector3, along: Vector3, off: Vector3, len: number, L: Morph, seed: number) {
  const COLS = 26, ROWS = 4, pos: number[] = [], col: number[] = [], skin: number[] = [], idx: number[] = [], q = new Vector3(), c0 = new Color(L.thread), c1 = new Color(mix(L.thread, L.gill, 0.45));
  for (const face of [0, 1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= COLS; i++) {
      const u = lerp(0.1, 1, i / COLS), l = len * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.8)), 0.6) * (0.9 + 0.2 * valueNoise(i * 0.7, seed, 1));
      for (let j = 0; j <= ROWS; j++) {
        const v = j / ROWS;
        // each thread leaves the stalk, leans toward its tip and droops
        q.copy(p(u)).addScaledVector(off, l * v).addScaledVector(along, l * (0.55 * v + 0.25 * v * v));
        q.y -= l * 0.28 * v * v;
        pos.push(q.x, q.y, q.z);
        _c.copy(c0).lerp(c1, v * v);
        col.push(_c.r, _c.g, _c.b);
        skin.push((i / COLS) * 34, v, 0, HAIR);
      }
    }
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
      const a = base + i * (ROWS + 1) + j, b = a + ROWS + 1;
      if (face) idx.push(a, b, a + 1, a + 1, b, b + 1);
      else idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = sheet(pos, col, idx);
  g.setAttribute("aSkin", new Float32BufferAttribute(skin, 4));
  return g;
}

export function buildAxolotl(seed?: number, variant?: string): FishModel {
  const look = parseAxolotl(variant), L = MORPHS[look.color.id], { pattern, mark } = markings(look.pattern.id, L);
  const hide = hideFor(`axolotl:${look.color.id}-${look.pattern.id}`, (b) => build(b, L, look.pattern.id));
  const { root, body, bones, material } = wear(hide, { mark, pattern, seed, pupil: L.pupil, glow: L.glow, clear: true }, new Box3(new Vector3(-0.32, -0.16, -0.55), new Vector3(0.32, 0.22, 0.52)));
  const gills = [1, -1].flatMap((s) => GILLS.map((G, k) => {
    const d = new Vector3(s * G.to[0], G.to[1], G.to[2]).normalize();
    // pressed back along the head by the water; or, on a sick one, curled limply forward and down
    return { b: bones[GILL(s, k)], s, k, back: new Quaternion().setFromUnitVectors(d, new Vector3(d.x * 0.34, d.y * 0.4, -1).normalize()), limp: new Quaternion().setFromUnitVectors(d, new Vector3(d.x * 0.75, d.y * 0.3 - 0.35, 0.42).normalize()) };
  }));
  const legs = [1, -1].flatMap((s) => LEGS.map(({ hind }, k) => ({ s, hind, sh: bones[LEG(s, k)], elbow: bones[LEG(s, k) + 1], wrist: bones[LEG(s, k) + 2] })));

  // ---- `move` is how fast it goes (0 = still), `swim` 1 off the bottom .. 0 standing on it. A wave runs from the neck to
  // the tail tip, bigger and quicker the faster it swims; walking, the body only sways from side to side with its steps.
  let t = Math.random() * 10, phase = Math.random() * 6, step = Math.random() * 6;
  let fast = 0, afloat = 0, sweep = 0, flick = 0;
  const none = new Quaternion(), wig = new Quaternion(), up = new Vector3(0, 1, 0), side = new Vector3(1, 0, 0);
  const animate = (dt: number, move: number, swim = 1) => {
    t += dt;
    const sp = Math.min(1.5, Math.max(0, move)), low = uniforms.uClamp.value, hi = uniforms.uFlare.value;
    fast += (sm(sp, 0.3, 1) * swim - fast) * Math.min(1, dt * 3);
    afloat += (swim - afloat) * Math.min(1, dt * 3);
    phase += dt * (1.5 + sp * 7.5) * (1 - 0.4 * low);
    step += dt * sp * 18; // (its feet stay where it puts them: move 1 is a third of its length a second)
    const walking = (1 - afloat) * sm(sp, 0.02, 0.14);
    const turn = uniforms.uBend.value, lead = uniforms.uHead?.value ?? turn;

    // the tail bones each turn a little further round the wave than the one before; a turn curls them all the same way
    const amp = 0.05 + 0.13 * fast + 0.05 * Math.min(1, sp) * afloat;
    for (let i = HIPS; i < LINE; i++) {
      const k = (i - HIPS) / (LINE - 1 - HIPS);
      bones[i].rotation.y = Math.sin(phase - k * 4.4) * amp * (0.35 + 1.1 * k) - turn * 0.42 + Math.sin(step + 1.2) * 0.1 * walking * (k < 0.5 ? 1 : 0.4);
    }
    bones[NECK].rotation.y = lead * 0.8 - Math.sin(step) * 0.09 * walking + Math.sin(t * 0.31) * 0.05 * (1 - fast);
    bones[HEAD].rotation.y = lead * 0.7 - Math.sin(phase + 1) * 0.04 * fast + Math.sin(t * 0.43 + 1) * 0.06 * (1 - fast);
    bones[HEAD].rotation.x = -0.05 * hi + 0.1 * low + Math.sin(t * 0.37) * 0.02;
    body.rotation.y = -Math.sin(phase) * 0.035 * fast;

    // gills: they wave, flick one after the other when it is excited, press back when it swims hard, and hang when it is sick
    flick += dt * 11 * hi;
    sweep += (0.9 * sm(sp, 0.35, 1) * afloat - sweep) * Math.min(1, dt * 4);
    for (const { b, s, k, back, limp } of gills) {
      b.quaternion.slerpQuaternions(none, back, sweep);
      if (low > 0.01) b.quaternion.slerp(limp, low * 0.85);
      const calm = (1 - 0.7 * low) * (1 - 0.6 * sweep);
      b.quaternion.multiply(wig.setFromAxisAngle(up, s * (Math.sin(t * 1.5 + k * 0.9 + (s > 0 ? 0 : 1.7)) * 0.09 * calm + Math.sin(flick + k * 0.8) * 0.26 * hi + Math.sin(t * 13 + k * 1.7 + s) * 0.03 * sweep)));
      b.quaternion.multiply(wig.setFromAxisAngle(side, Math.sin(t * 1.2 + k * 1.3 + s) * 0.07 * calm));
    }

    // legs: diagonal pairs step on the bottom; off it they paddle idly, and fold back along the body at speed
    for (const { s, hind, sh, elbow, wrist } of legs) {
      const ph = step + (hind ? Math.PI : 0) + (s > 0 ? 0 : Math.PI), swing = Math.sin(ph), lift = Math.max(0, Math.cos(ph));
      const paddle = Math.sin(t * 1.7 + (hind ? 2.4 : 0) + (s > 0 ? 0 : 1.5)) * 0.16 * afloat * (1 - fast) * (1 - 0.6 * low);
      sh.rotation.y = s * (fast * (hind ? 0.95 : 1.15) + paddle - swing * 0.42 * walking + 0.12 * low);
      sh.rotation.z = s * (lift * 0.3 * walking - 0.1 * afloat * (1 - fast) + 0.12 * fast);
      elbow.rotation.y = s * (fast * 0.25 + swing * 0.12 * walking);
      elbow.rotation.z = s * (0.5 * fast + 0.12 * afloat - lift * 0.12 * walking);
      wrist.rotation.x = 0.5 * fast + 0.2 * afloat * (1 - fast) + lift * 0.35 * walking;
    }
  };

  const uniforms = idleUniforms();
  return rigModel(SPECIES.axolotl, seed, { root, body, material, uniforms, animate }, { length: 0.62, total: 1, noseZ: 0.5, radius: 0.42, up: 0.1, down: 0.075, real: 1 });
}
