// Freshwater crabs, lifelike: the panther crab (Parathelphusa pantherina), cream with a leopard's spots, a big right claw
// and long legs, and the pom pom crab (Ptychognathus barbatus), a small mottled one with a tuft of fluff on each claw.
// The shell is 1 wide here (that is what a crab is measured by). Four pairs of legs step sideways (joint kind 12), the
// claws lift from the shoulder (4) and their upper finger opens and shuts (5).
//   +Z = forward, +Y = up, +X = the animal's right; the origin is on the ground under the middle of the shell.
import { BufferGeometry, Color, MathUtils } from "three";
import { blob, eggCluster, joint, lerpColor, limb, pair, tube, type V3 } from "./kit";
import type { CritterParts } from "./index";
import { bristles, carapace, fuzz, jointed, loft, type Bristle } from "./loft";
import { CRUST, PATTERN, WET_EYE, fuse, made } from "./skin";

const { lerp, smoothstep } = MathUtils;

interface Crab {
  shell: number;
  back: number;
  belly: number;
  leg: number;
  knee: number;
  claw: number;
  /** pincer tips and the points of the legs */
  tip: number;
  mark: number;
  pattern: [number, number];
  /** the shell: half its length, its middle's height, how far it reaches up and down, how square its corners are */
  deep: number;
  high: number;
  top: number;
  under: number;
  square: number;
  /** teeth along each front corner */
  teeth: number;
  /** how far apart the eyes stand, and their size */
  eyes: [number, number];
  /** the left and right claw */
  claws: [number, number];
  /** legs: how long, how thick */
  legs: [number, number];
  /** how grainy the shell is */
  grain: number;
  pom?: [number, number];
  /** the back half of the shell in another color */
  rear?: number;
  /** eyes colored, with a dark pupil (else dark all over) */
  iris?: number;
  /** eggs a berried female carries under her folded tail */
  eggs?: boolean;
  /** fine hairs along the legs */
  hairy?: boolean;
}

const CRABS: Record<string, Crab> = {
  // violet in front and on the legs, cream over the back half, a squarish shell and yellow eyes set wide
  vampireCrab: {
    shell: 0x4a2a63, back: 0x341b4a, belly: 0xc9c4c0, leg: 0x452659, knee: 0x2f1840, claw: 0x6b3d78, tip: 0xe4c9a8, mark: 0x6a4a86, pattern: [PATTERN.marble, 7],
    deep: 0.47, high: 0.36, top: 0.21, under: 0.16, square: 3.8, teeth: 2, eyes: [0.33, 0.048], claws: [0.82, 0.92], legs: [1.05, 1.15], grain: 0.4,
    rear: 0xe8ddb8, iris: 0xffcf1f, eggs: true,
  },
  // small, rounded, pale and grainy, on very long thin legs fringed with hair that catches crumbs
  microCrab: {
    shell: 0xb5a78a, back: 0x9d8d70, belly: 0xd8cdb4, leg: 0xb3a487, knee: 0x8b7a5e, claw: 0xc3b598, tip: 0xded3bc, mark: 0x6e5f47, pattern: [PATTERN.specks, 9],
    deep: 0.5, high: 0.5, top: 0.16, under: 0.13, square: 2.1, teeth: 2, eyes: [0.2, 0.05], claws: [0.7, 0.7], legs: [1.65, 0.75], grain: 0.8,
    hairy: true,
  },
  panther: {
    shell: 0xd3ae72, back: 0xc79a5a, belly: 0xe9d6b0, leg: 0xcfa468, knee: 0xb98a50, claw: 0xdcba84, tip: 0xefe2c6, mark: 0x3a1d10, pattern: [PATTERN.spots, 9.5],
    deep: 0.4, high: 0.35, top: 0.19, under: 0.15, square: 2.5, teeth: 3, eyes: [0.19, 0.036], claws: [0.86, 1.16], legs: [1.12, 1], grain: 0.25,
  },
  pompom: {
    shell: 0x857a52, back: 0x6a5f3e, belly: 0xcfc4a2, leg: 0x978b62, knee: 0x6d6242, claw: 0xb9ac84, tip: 0xd8cdaa, mark: 0xb9ad80, pattern: [PATTERN.marble, 7],
    deep: 0.45, high: 0.33, top: 0.15, under: 0.13, square: 3.2, teeth: 3, eyes: [0.27, 0.033], claws: [0.86, 0.86], legs: [0.98, 1.08], grain: 0.6, pom: [0x9c8e5c, 0xf0e6c0],
  },
};

export function buildCrab(species: string): CritterParts {
  const L = CRABS[species] ?? CRABS.pompom, _c = new Color();
  const cy = L.high, body: BufferGeometry[] = [];

  // ---------------------------------------------------------------- the shell
  const power = 2 / L.square, [eyeX, eyeR] = L.eyes;
  const spread = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), power);
  /** the front edge's half width between the eye sockets, as an angle */
  const socket = Math.asin(Math.min(0.99, Math.pow(eyeX / 0.5, 1 / power)));
  const outline = (a: number, rim: number): [number, number] => {
    const b = Math.atan2(Math.sin(a), Math.cos(a)), side = Math.abs(b); // 0 ahead .. π behind
    let k = 1 - 0.07 * rim * Math.exp(-(((side - socket) / 0.075) ** 2)); // the eyes' sockets
    for (let i = 0; i < L.teeth; i++) {
      const at = lerp(socket + 0.33, 1.5, i / (L.teeth - 1)), t = (side - at) / 0.075;
      k += 0.075 * rim * Math.max(0, 1 - Math.abs(t + (t < 0 ? 0 : t * 0.6))); // teeth, their points turned forward
    }
    const back = smoothstep(side, 1.5, Math.PI); // it narrows behind
    return [0.5 * spread(Math.sin(a)) * k * (1 - 0.3 * back), L.deep * spread(Math.cos(a)) * k * (side > Math.PI / 2 ? 0.96 : 1)];
  };
  const groove = (d: number, w: number) => Math.exp(-((d / w) ** 2));
  /** the H on a crab's back: swollen gill and stomach regions with furrows between them */
  const relief = (x: number, z: number) => {
    const ax = Math.abs(x), bar = groove(z + 0.12 - 0.35 * (Math.sqrt(x * x + 0.02) - 0.2), 0.05) * (1 - smoothstep(ax, 0.42, 0.6)), legs = groove(ax - 0.3 + 0.12 * z, 0.045) * (1 - smoothstep(Math.abs(z + 0.08), 0.28, 0.5));
    const front = groove(ax, 0.035) * smoothstep(z, 0.3, 0.55);
    return -0.022 * Math.max(bar, legs) - 0.016 * front + 0.014 * groove(Math.hypot(ax - 0.5, z + 0.05), 0.24) + 0.008 * groove(Math.hypot(ax - 0.16, z - 0.35), 0.16);
  };
  body.push(carapace({
    at: [0, cy, 0], top: L.top, belly: L.under, outline, relief, thin: L.grain,
    paint: (x, y, z, rim, o) => {
      lerpColor(L.shell, y > 0 ? L.back : L.belly, y > 0 ? smoothstep(y, 0.2, 0.9) : smoothstep(-y, 0, 0.35), o);
      if (y > 0) o.multiplyScalar(1 + relief(x, z) * 18); // darker down in the furrows
      if (L.rear !== undefined && y > -0.02) o.lerp(_c.setHex(L.rear), 1 - smoothstep(z + 0.05 * Math.cos(x * 9), -0.02, 0.1));
      o.lerp(_c.setHex(L.belly), rim * 0.3 * smoothstep(-y, -0.2, 0.2));
    },
  }));
  // underneath: the breastplate's segments and the narrow tail folded up against it
  const floor = cy - L.under;
  body.push(...made([
    ...pair((s) => [0, 1, 2, 3].map((i) => blob([s * (0.17 - i * 0.012), floor + 0.016, 0.16 - i * 0.105], [0.145, 0.022, 0.068], lerpColor(L.belly, L.shell, 0.12 + 0.04 * i, new Color()).getHex(), [0, s * (0.25 + i * 0.12), 0], [12, 7]))),
    ...[0, 1, 2, 3, 4].map((i) => blob([0, floor + 0.004 + i * 0.002, 0.1 - i * 0.075], [0.036 + i * 0.014, 0.022, 0.046], lerpColor(L.belly, L.leg, 0.1 + 0.08 * (i % 2), new Color()).getHex(), [0, 0, 0], [12, 7])),
  ], CRUST, 0.2));
  // the mouth, closed by two flat jaw feet under the brow
  const front = L.deep * 0.9;
  body.push(...made(pair((s) => [
    blob([s * 0.047, cy - 0.066, front - 0.012], [0.05, 0.062, 0.022], lerpColor(L.belly, L.leg, 0.45, new Color()).getHex(), [0.55, s * 0.12, s * 0.12], [16, 10]),
    blob([s * 0.05, cy - 0.024, front + 0.012], [0.04, 0.026, 0.014], lerpColor(L.belly, L.leg, 0.75, new Color()).getHex(), [0.35, s * 0.16, 0], [14, 8]),
    ...tube([[s * 0.075, cy + 0.028, front], [s * 0.1, cy + 0.06, front + 0.06], [s * 0.15, cy + 0.075, front + 0.11]], 0.008, 0.0025, L.leg, 4),
    ...tube([[s * 0.04, cy + 0.028, front], [s * 0.045, cy + 0.075, front + 0.03], [s * 0.05, cy + 0.07, front + 0.07]], 0.007, 0.003, L.knee, 4),
  ]), CRUST, 0.2));
  // eyes on short stalks, standing up out of their sockets
  body.push(...pair((s) => {
    const root: V3 = [s * eyeX * 0.9, cy + 0.02, front - 0.05], top: V3 = [s * eyeX * 1.04, cy + 0.075, front + 0.028];
    return [...made([limb(root, top, eyeR * 0.72, eyeR * 0.86, L.leg, 8)], CRUST, 0.2), ...made([
      blob([top[0], top[1] + eyeR * 0.5, top[2] + eyeR * 0.2], [eyeR, eyeR * 1.12, eyeR], L.iris ?? 0x0d0a09, [0, 0, 0], [14, 10]),
      ...(L.iris !== undefined ? [blob([top[0] + s * eyeR * 0.15, top[1] + eyeR * 0.55, top[2] + eyeR * 1.04], [eyeR * 0.32, eyeR * 0.5, eyeR * 0.2], 0x140c06, [0, s * 0.15, 0], [10, 8])] : []),
    ], WET_EYE)];
  }));

  const shell = fuse(body);
  shell.computeBoundingBox();
  const core = shell.boundingBox!.clone();

  // ---------------------------------------------------------------- claws
  const arms: BufferGeometry[] = [], sy = cy - 0.06, sz = 0.2;
  const arm = { leg: L.claw, knee: L.knee, belly: L.belly };
  for (const s of [1, -1] as const) {
    const C = L.claws[s > 0 ? 1 : 0];
    const wrist: V3 = [s * (0.46 + 0.05 * C), cy - 0.045, L.deep + 0.12], hand = (x: number, y: number, z: number): V3 => [wrist[0] - s * x * C, wrist[1] + y * C, wrist[2] + z * C];
    const parts: BufferGeometry[] = [
      jointed([[s * 0.29, sy, sz], [s * 0.55, cy - 0.06, L.deep - 0.06], wrist, hand(0.05, 0.004, 0.06)], [[0.05, 0.05], [0.052, 0.06], [0.056 * C, 0.062 * C], [0.05 * C, 0.055 * C]], arm, { kind: CRUST, thin: L.grain, up: [0, 1, 0], rings: 5, marked: true }),
      // the palm, swollen, running out into the lower finger
      loft({
        pts: [hand(0.0, 0, 0.02), hand(0.05, 0.004, 0.09), hand(0.13, 0.004, 0.16), hand(0.22, -0.022, 0.2), hand(0.31, -0.036, 0.2), hand(0.385, -0.02, 0.185)],
        r: [[0.034, 0.045], [0.06, 0.094], [0.062, 0.11], [0.04, 0.066], [0.024, 0.032], [0.009, 0.011]].map(([a, b]): [number, number] => [a * C, b * C]), radial: 18, rings: 5, kind: CRUST, thin: L.grain, marked: true,
        paint: (u, _x, y, o) => {
          lerpColor(L.claw, L.belly, smoothstep(-y, 0, 1) * 0.55, o);
          o.lerp(_c.setHex(L.tip), smoothstep(u, 0.62, 0.92));
        },
        // blunt teeth along the biting edge
        bump: (u, _x, y) => 1 + (u > 0.62 && u < 0.95 && y > 0.6 ? 0.22 * Math.abs(Math.sin(u * 42)) : 0),
      }),
    ];
    if (L.pom) {
      const [root, tip] = L.pom;
      parts.push(fuzz(hand(0.18, 0.01, 0.185), [0.05 * C, 0.07 * C, 0.055 * C], 0.145 * C, root, tip));
    }
    arms.push(...joint(parts, 4, sy, sz, s));
    // the upper finger, hinged on top of the palm
    const base = hand(0.17, 0.055, 0.185);
    arms.push(...joint([loft({
      pts: [base, hand(0.25, 0.068, 0.215), hand(0.33, 0.045, 0.208), hand(0.392, -0.004, 0.186)], r: [[0.034, 0.036], [0.028, 0.034], [0.02, 0.024], [0.007, 0.009]].map(([a, b]): [number, number] => [a * C, b * C]), radial: 14, rings: 5, kind: CRUST, thin: L.grain, marked: true,
      paint: (u, _x, _y, o) => lerpColor(L.claw, L.tip, smoothstep(u, 0.25, 0.8), o),
      bump: (u, _x, y) => 1 + (u > 0.3 && u < 0.92 && y < -0.6 ? 0.22 * Math.abs(Math.sin(u * 30)) : 0),
    })], 5, base[1], base[2], s * 1.3 + 0.7));
  }

  // ---------------------------------------------------------------- legs: up to a high knee, over, and down to a point
  const legs: BufferGeometry[] = [], [long, thick] = L.legs;
  ([[0.13, 0.3, 0.92], [0.02, 0.1, 1.06], [-0.1, -0.14, 1.04], [-0.21, -0.4, 0.86]] as const).forEach(([z, foot, k], i) => {
    for (const s of [1, -1] as const) {
      const out = (d: number) => s * (0.36 + d * k * long), at = (t: number) => lerp(z, foot * 1.05, t);
      const pts: V3[] = [[s * 0.33, cy - 0.07, z], [out(0.36), cy + 0.09, at(0.42)], [out(0.5), cy + 0.055, at(0.6)], [out(0.68), cy * 0.42, at(0.84)], [out(0.78), 0.006, at(1)]];
      const r: [number, number][] = [[0.034, 0.05], [0.03, 0.05], [0.027, 0.036], [0.021, 0.027], [0.0045, 0.006]];
      const limbs = [jointed(pts, r.map(([a, b]) => [a * thick, b * thick]), { leg: L.leg, knee: L.knee, belly: L.belly, tip: L.tip }, { kind: CRUST, thin: L.grain, up: [0, 1, 0], radial: 12, rings: 4, marked: true })];
      if (L.hairy) {
        const hairs: Bristle[] = [];
        for (let k = 1; k < 4; k++)
          for (let j = 0; j < 9; j++) {
            const t = j / 9, a = pts[k], b = pts[k + 1];
            hairs.push({ at: [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], dir: [s * 0.25, j % 2 ? 0.7 : -0.5, j % 3 ? 0.8 : -0.8], len: 0.055 + 0.03 * (j % 3) });
          }
        limbs.push(bristles(hairs, 0.0045, L.knee, L.tip));
      }
      legs.push(...joint(limbs, 12, 0.33, cy - 0.07, ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.35));
    }
  });
  // pom pom crabs wave their tufts about a lot; panthers just shift their big claws
  // eggs packed round the folded tail
  const berry = L.eggs ? fuse(made(eggCluster([0, 1, 2].map((i) => ({ at: [0, floor - 0.035, 0.02 - i * 0.1] as V3, spread: 0.17 - i * 0.02, n: 7 })), 0.038), CRUST, 0.2)) : undefined;
  return { body: fuse([shell, ...arms, ...legs]), berry, core, span: 1, hip: [0, 0.15, 0], claw: [sy, sz, L.pom ? 0.42 : 0.16, L.pom ? 1.6 : 0.6], mark: L.mark, pattern: L.pattern };
}
