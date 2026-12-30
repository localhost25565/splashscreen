// The skunk cleaner shrimp (Lysmata amboinensis), lifelike, after photos: slender, with a humped tail bent down to its fan;
// scarlet along the back, split by one crisp white stripe from beak to tail, over amber, half-clear sides; three pairs of
// long white feelers (two arching forward, one sweeping far out to the sides) that wave to call fish over; white-tipped jaw
// feet; and thin amber legs, the second pair hair-thin with a wrist of many joints. The freshwater kinds are in
// freshwaterShrimp.ts.
//   +Z = forward, +Y = up, +X = the animal's left; the beak's tip to the end of the tail is about 1.1.
import { type BufferGeometry, Color, MathUtils } from "three";
import { blob, eggCluster, joint, lerpColor, limb, pair, type V3 } from "./kit";
import type { CritterParts } from "./index";
import { feeler, hull, jointed, loft, through, type Ring } from "./loft";
import { ARMOR, CHITIN, PATTERN, WET_EYE, fuse, made } from "./skin";

const { clamp, lerp, smoothstep } = MathUtils;

const C = { side: 0xd8903a, low: 0xe8bc72, belly: 0xf0d8a0, red: 0xb8100a, dark: 0x7c0c08, white: 0xf4efe4, leg: 0xe0a45c, joint: 0xf0d4a4, eye: 0x14100e };

/** carapace, from the front back: [z, y, up, down, half width] */
const HEAD = [
  [0.372, 0.262, 0.01, 0.01, 0.01], [0.365, 0.261, 0.026, 0.024, 0.023], [0.348, 0.258, 0.04, 0.038, 0.033], [0.31, 0.251, 0.055, 0.058, 0.045], [0.255, 0.243, 0.068, 0.074, 0.056],
  [0.19, 0.238, 0.077, 0.085, 0.063], [0.12, 0.237, 0.082, 0.091, 0.067], [0.05, 0.24, 0.083, 0.09, 0.067], [0, 0.245, 0.08, 0.083, 0.064], [-0.026, 0.248, 0.075, 0.073, 0.06], [-0.034, 0.249, 0.066, 0.061, 0.053],
];
/** the middle of the tail, from the back of the carapace to the fan: [z, y] */
const SPINE: [number, number][] = [[-0.012, 0.247], [-0.095, 0.265], [-0.19, 0.27], [-0.278, 0.248], [-0.345, 0.208], [-0.398, 0.165], [-0.476, 0.108]];
/** each tail plate's reach up, down and sideways */
const PLATES: V3[] = [[0.074, 0.076, 0.06], [0.079, 0.1, 0.063], [0.077, 0.09, 0.058], [0.066, 0.072, 0.05], [0.054, 0.056, 0.042], [0.042, 0.038, 0.032]];

export function buildShrimp(): CritterParts {
  const _c = new Color();
  // amber sides, paler and clearer below (the red and the white of the back are painted per pixel: PATTERN.skunk)
  const shade = (up: number, o: Color) => lerpColor(C.side, up < -0.45 ? C.belly : C.low, up < -0.45 ? smoothstep(-up, 0.45, 1) : smoothstep(-up, -0.4, 0.4) * 0.8, o);

  const core: BufferGeometry[] = [], rings: Ring[] = [];
  for (let i = 0; i <= 30; i++) {
    const [z, y, up, down, w] = [0, 1, 2, 3, 4].map((k) => through(HEAD.map((r) => r[k]), i / 30));
    rings.push({ z, y, up, down, w });
  }
  core.push(hull(rings, 44, (k, up, o) => {
    shade(up, o);
    o.multiplyScalar(1 - 0.35 * smoothstep(k, 0.92, 1));
  }, { kind: ARMOR, thin: 0, marked: true }));
  PLATES.forEach(([up, down, w], i) => {
    const a = SPINE[i], b = SPINE[i + 1], plate: Ring[] = [], N = 9;
    for (let r = 0; r <= N; r++) {
      const u = r / N, grow = r === N ? 0.92 : 0.94 + 0.065 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5), lobe = 0.7 + 0.3 * Math.pow(Math.sin(Math.PI * clamp(0.12 + u * 0.8, 0, 1)), 0.6);
      const last = i === 5 ? 1 - 0.3 * u : 1, over = i === 1 ? 1.03 : 1, from = i ? lerp(PLATES[i - 1][0] / up, 1, Math.min(1, 0.45 + u * 0.7)) : 1;
      plate.push({ z: lerp(a[0] + 0.014, b[0] - 0.006, r === N ? 0.985 : u), y: lerp(a[1], b[1], u), up: up * grow * last * over * from, down: down * lobe * last, w: w * grow * last * over * from });
    }
    core.push(hull(plate, 44, (k, v, o) => {
      shade(v, o);
      o.lerp(_c.setHex(C.belly), smoothstep(k, 0.8, 0.95) * 0.3);
      o.multiplyScalar(1 - 0.35 * (1 - smoothstep(k, 0, 0.16)));
    }, { kind: ARMOR, thin: 0, marked: true }));
  });
  // the tail fan: dark red blades with a white patch at the root and a white tip
  const [fz, fy] = SPINE[6];
  const blade = (x: number, len: number, wide: number, yaw: number, drop: number, mid = false) => {
    const g = blob([0, 0, -len * 0.5], [wide, 0.0048, len * 0.56], (bx, _y, bz, o) => {
      lerpColor(C.red, C.dark, 0.5 + 0.5 * Math.abs(bx), o);
      if (mid) o.lerp(_c.setHex(C.white), 1 - smoothstep(Math.abs(bx), 0.25, 0.45));
      else o.lerp(_c.setHex(C.white), Math.max(1 - smoothstep(Math.hypot(bx * 0.8, bz - 0.35), 0.16, 0.3), smoothstep(-bz, 0.72, 0.86)));
    }, [0, 0, 0], [18, 14]);
    return g.rotateY(yaw).rotateX(-drop).translate(x, fy - 0.004, fz + 0.022);
  };
  core.push(...made([blade(0, 0.135, 0.017, 0, 0.42, true), ...pair((s) => [blade(s * 0.012, 0.155, 0.03, -s * 0.24, 0.46), blade(s * 0.02, 0.15, 0.033, -s * 0.56, 0.5)])], CHITIN, 0.6));
  // the beak: short, white above, red below, with a few teeth
  const beak: Ring[] = [];
  for (let i = 0; i <= 30; i++) {
    const u = i / 30, tooth = u > 0.1 && u < 0.9 ? 0.0075 * (1 - ((u * 6) % 1)) : 0;
    beak.push({ z: 0.475 - u * 0.2, y: 0.298 + 0.012 * u - 0.004 * Math.sin(u * Math.PI), up: 0.002 + 0.0115 * Math.sin(Math.min(1, u * 1.2) * Math.PI * 0.5) + tooth, down: 0.002 + 0.012 * u, w: 0.002 + 0.0085 * u });
  }
  core.push(hull(beak, 10, (_k, v, o) => lerpColor(C.red, C.white, smoothstep(v, -0.1, 0.3), o), { kind: CHITIN, thin: 0.6 }));
  // eyes out to the sides on short stalks, the feelers' white-banded roots, flat scales, and white-ended jaw feet
  core.push(...made(pair((s) => [
    limb([s * 0.018, 0.282, 0.342], [s * 0.05, 0.294, 0.37], 0.012, 0.0135, C.red, 6),
    blob([s * 0.046, 0.238, 0.415], [0.016, 0.0045, 0.062], (bx, _y, bz, o) => lerpColor(C.low, C.white, 0.35 + 0.5 * Math.max(Math.abs(bx), bz), o), [0.1, s * 0.16, s * 0.25], [10, 6]),
    limb([s * 0.017, 0.268, 0.345], [s * 0.024, 0.27, 0.405], 0.013, 0.0105, C.red, 6),
    limb([s * 0.024, 0.27, 0.4], [s * 0.029, 0.272, 0.45], 0.0105, 0.0085, C.white, 6),
    limb([s * 0.034, 0.234, 0.345], [s * 0.046, 0.238, 0.4], 0.013, 0.009, C.red, 6),
  ]), CHITIN, 0.5));
  core.push(...made(pair((s) => blob([s * 0.0595, 0.298, 0.379], [0.0215, 0.021, 0.0215], (_x, y, _z, o) => lerpColor(C.eye, 0x8a7a6a, smoothstep(y, 0.75, 0.95) * 0.7, o), [0, 0, 0], [14, 11])), WET_EYE));
  core.push(...pair((s) => loft({
    pts: [[s * 0.026, 0.18, 0.29], [s * 0.044, 0.142, 0.36], [s * 0.052, 0.125, 0.44], [s * 0.048, 0.118, 0.51]], r: [0.0095, 0.0085, 0.0065, 0.0025], radial: 9, rings: 6, thin: 0.6,
    paint: (u, _x, _y, o) => lerpColor(C.red, C.white, smoothstep(u, 0.42, 0.52), o),
  })));

  const body = fuse(core);
  body.computeBoundingBox();
  const box = body.boundingBox!.clone();

  // ---------------------------------------------------------------- limbs
  const limbs: BufferGeometry[] = [], look = { leg: C.leg, knee: C.joint, belly: C.low, tip: C.white };
  // three pairs of long, thin walking legs, knees high
  ([[0.165, 0.055, 0.115], [0.1, 0.035, 0.02], [0.035, 0, -0.095]] as const).forEach(([z, bend, foot], i) => {
    for (const s of [1, -1] as const) {
      const hip: V3 = [s * 0.034, 0.166, z];
      const leg = jointed([hip, [s * 0.1, 0.176, z + bend], [s * 0.152, 0.084, z + (bend + foot) * 0.62], [s * 0.176, 0.004, z + foot]], [0.0088, 0.0068, 0.0048, 0.0014], look, { kind: CHITIN, thin: 0.8, radial: 8, rings: 5 });
      limbs.push(...joint([leg], 1, hip[1], hip[2], ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.3));
    }
  });
  // the first pair of arms is short, with white pincers that pick; the second is hair-thin, its wrist of many tiny joints
  for (const s of [1, -1] as const) {
    const hip: V3 = [s * 0.03, 0.17, 0.262], wrist: V3 = [s * 0.066, 0.092, 0.375], tip: V3 = [s * 0.05, 0.05, 0.4];
    limbs.push(...joint([
      jointed([hip, [s * 0.07, 0.132, 0.3], wrist], [0.0092, 0.008, 0.0066], { leg: C.leg, knee: C.joint, belly: C.low }, { kind: CHITIN, thin: 0.7, radial: 9, rings: 5 }),
      loft({ pts: [wrist, [s * 0.06, 0.072, 0.388], tip], r: [0.0062, 0.0092, 0.0062], radial: 10, rings: 5, paint: C.white, thin: 0.5 }),
      ...made([1, -1].map((k) => limb([tip[0] + k * 0.0032, tip[1] + 0.004, tip[2]], [tip[0] - s * 0.006 + k * 0.003, tip[1] - 0.026, tip[2] + 0.012], 0.0036, 0.001, C.white, 5)), CHITIN, 0.6),
    ], 9, hip[1], hip[2], s > 0 ? 0 : 2.6));
    const h2: V3 = [s * 0.034, 0.166, 0.222], pts: V3[] = [h2, [s * 0.1, 0.182, 0.27], [s * 0.15, 0.13, 0.335], [s * 0.16, 0.07, 0.385], [s * 0.14, 0.03, 0.42]];
    limbs.push(...joint([loft({
      pts, r: [0.007, 0.0056, 0.0042, 0.0036, 0.0022], radial: 8, rings: 12, thin: 0.8,
      paint: (u, _x, _y, o) => { lerpColor(C.leg, C.red, 0.25 + 0.35 * Math.sin(u * 60) * smoothstep(u, 0.4, 0.5) * (1 - smoothstep(u, 0.85, 0.9)), o); o.lerp(_c.setHex(C.white), smoothstep(u, 0.88, 0.94)); },
    })], 9, h2[1], h2[2], s > 0 ? 1.7 : 4.1));
  }
  // swimming paddles under the first five plates, red with white ends
  for (let i = 0; i < 5; i++) {
    const a = SPINE[i], b = SPINE[i + 1], [z, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], top = y - PLATES[i][1] * 0.72, k = 1 - i * 0.09;
    for (const s of [1, -1] as const) {
      limbs.push(...joint(made([
        limb([s * 0.022, top + 0.02, z], [s * 0.026, top - 0.03 * k, z - 0.012], 0.0075, 0.006, C.red, 5),
        blob([s * 0.029, top - 0.055 * k, z - 0.03], [0.013 * k, 0.034 * k, 0.0035], (_x, by, _z, o) => lerpColor(C.red, C.white, smoothstep(-by, 0.1, 0.8), o), [0.62, s * 0.4, 0], [9, 7]),
      ], CHITIN, 1), 2, top + 0.015, z, -i * 0.7));
    }
  }
  // six long white feelers
  const ant: BufferGeometry[] = [];
  for (const s of [1, -1] as const) {
    const root: V3 = [s * 0.029, 0.272, 0.445];
    ant.push(
      feeler([root, [s * 0.05, 0.36, 0.58], [s * 0.13, 0.47, 0.74], [s * 0.26, 0.53, 0.9], [s * 0.42, 0.5, 1.02]], 0.0052, 0.0013, C.white, s * 1.3, { rings: 8 }),
      feeler([root, [s * 0.044, 0.31, 0.6], [s * 0.1, 0.34, 0.78], [s * 0.2, 0.32, 0.96], [s * 0.33, 0.26, 1.08]], 0.0048, 0.0013, C.white, s * 1.3 + 0.9, { rings: 8 }),
      feeler([[s * 0.045, 0.238, 0.395], [s * 0.13, 0.31, 0.54], [s * 0.36, 0.42, 0.66], [s * 0.66, 0.42, 0.56], [s * 0.93, 0.34, 0.28], [s * 1.1, 0.24, -0.08]], 0.0056, 0.0012, C.white, s * 1.3 + 2, { rings: 9 }),
    );
  }

  // a berried female's eggs, packed under the first four plates among the paddles
  const berry = fuse(joint(eggCluster([0, 1, 2, 3].flatMap((i) => {
    const a = SPINE[i], b = SPINE[i + 1], z = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2 - PLATES[i][1] * 0.8, k = 1 - i * 0.12;
    return [-1, 1].flatMap((h) => [
      { at: [0, y - 0.004, z + h * 0.02] as V3, spread: 0.04 * k, n: 4 },
      { at: [0, y - 0.03, z + h * 0.02 - 0.006] as V3, spread: 0.027 * k, n: 3 },
    ]);
  }), 0.0175), 0, 0, 0));
  return { body: fuse([body, ...limbs, ...ant]), core: box, hip: [0, 0.16, 0.1], berry, mark: C.red, pattern: [PATTERN.skunk, 1] };
}
