// Red reef lobster (Enoplometopus): a long, cylindrical carapace with a pointed rostrum, a straight muscular tail ending
// in a broad fan, two big pincers held forward, four pairs of walking legs and long trailing antennae.
// Same joint kinds as the crayfish (4 claw arm, 5 movable finger, 6 tail, 1 legs, 3 feelers).
import { BufferGeometry, Color } from "three";
import { blob, combine, joint, lerpColor, limb, pair, tube, valueNoise, type Paint, type V3 } from "./kit";
import { bend, rod } from "./crab";
import type { CritterParts } from "./index";

const _col = new Color();

interface LobsterLook {
  body: number;
  top: number;
  belly: number;
  claw: number;
  /** cream speckles and the tail's edge bands */
  spot: number;
  /** claw fingertips and the joints */
  dark: number;
}
const LOOKS: Record<string, LobsterLook> = {
  red: { body: 0xcf3b27, top: 0x9a2418, belly: 0xf2c0a0, claw: 0xdc4a30, spot: 0xf6ead2, dark: 0x5a1610 },
  orange: { body: 0xe8731f, top: 0xb84e12, belly: 0xffd6a2, claw: 0xf08a34, spot: 0xfff2d8, dark: 0x6a3008 },
  blue: { body: 0x2f62c4, top: 0x1c3c8a, belly: 0x9cc0ee, claw: 0x4a7ad6, spot: 0xe6f0ff, dark: 0x102458 },
};

export function buildLobster(variant: string): CritterParts {
  const C = LOOKS[variant] ?? LOOKS.red;
  const eye = 0x16100e;

  /** cream freckles over a body paint, on the back and flanks only */
  const shade = (base: number, speckle = 0.9, stretch = 1): Exclude<Paint, number> => (x, y, z, o) => {
    lerpColor(base, y > 0 ? C.top : C.belly, Math.abs(y) * (y > 0 ? 0.85 : 0.95), o);
    if (y > -0.3) {
      const n = valueNoise(x * 11, y * 11, z * 11 * stretch, 3); // (stretch: the blob is longer than it is wide, so the freckles stay round)
      o.lerp(_col.setHex(C.spot), Math.max(0, Math.min(1, (n - 0.7) / 0.06)) * speckle * 0.85);
    }
  };
  const clawPaint: Paint = (x, y, z, o) => {
    lerpColor(C.claw, y > 0 ? C.top : C.belly, Math.abs(y) * 0.7, o);
    const n = valueNoise(x * 10, y * 10, z * 10, 7);
    o.lerp(_col.setHex(C.spot), Math.max(0, Math.min(1, (n - 0.68) / 0.06)) * 0.8);
  };

  const body: BufferGeometry[] = [];
  // carapace: a tall, long cylinder, deeper than the crayfish's, with the neck groove marked by a darker band
  const carapace: Paint = (x, y, z, o) => {
    shade(C.body, 0.9, 2.4)(x, y, z, o);
    if (y > -0.2 && Math.abs(z - 0.05) < 0.06) o.lerp(_col.setHex(C.dark), 0.4);
  };
  body.push(blob([0, 0.2, 0.22], [0.16, 0.14, 0.4], carapace, [0, 0, 0], [20, 14]));
  body.push(blob([0, 0.17, 0.1], [0.175, 0.11, 0.26], shade(C.body, 0.9, 1.6), [0, 0, 0], [16, 10])); // gill chambers
  // a long, spiny rostrum between the eyes
  body.push(...rod([0, 0.26, 0.56], [0, 0.265, 0.74], 0.04, 0.008, C.top, 8));
  body.push(blob([0, 0.26, 0.58], [0.05, 0.035, 0.08], C.top, [0, 0, 0], [10, 6]));
  // tail: six armored plates, each with a side plate; kind 6 lifts and flicks it from the carapace
  const tail: BufferGeometry[][] = [];
  const segs = 6;
  const tailAt = (t: number): V3 => [0, 0.2 - 0.07 * t, -0.12 - 0.62 * t];
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const k = 1 - 0.32 * t;
    const p = tailAt(t);
    const plate: Paint = (x, y, z, o) => {
      shade(i % 2 ? C.body : C.top, 0.6)(x, y, z, o);
      if (z < -0.55) o.lerp(_col.setHex(C.spot), 0.22 * (-z - 0.55) / 0.45);
    };
    tail.push([blob(p, [0.15 * k, 0.1 * k, 0.1], plate, [0.1, 0, 0], [14, 9]), ...pair((s) => blob([s * 0.125 * k, p[1] - 0.06 * k, p[2]], [0.04, 0.055 * k, 0.085], shade(C.body), [0, 0, s * 0.35], [10, 7]))]);
  }
  const fp = tailAt(1);
  const fy = fp[1] - 0.02, fz = fp[2] - 0.07;
  const fanPaint: Paint = (_x, _y, z, o) => lerpColor(C.body, C.spot, 0.12 + (0.5 - z * 0.5) * 0.2, o);
  tail.push([
    blob([0, fy, fz - 0.12], [0.07, 0.018, 0.15], fanPaint, [0.08, 0, 0], [12, 6]),
    ...pair((s) => [
      blob([s * 0.12, fy, fz - 0.1], [0.07, 0.018, 0.16], fanPaint, [0.08, s * -0.5, 0], [12, 6]),
      blob([s * 0.19, fy - 0.004, fz - 0.05], [0.065, 0.016, 0.15], fanPaint, [0.08, s * -0.9, 0], [12, 6]),
    ]),
  ]);
  const ty = tailAt(0)[1], tz = tailAt(0)[2] + 0.08;
  tail.forEach((g, i) => body.push(...joint(g, 6, ty, tz, 0.25 + 0.75 * (i / (tail.length - 1)))));
  // eyes on short stalks beside the rostrum
  body.push(
    ...pair((s) => [
      limb([s * 0.06, 0.25, 0.52], [s * 0.1, 0.29, 0.6], 0.02, 0.018, C.top, 8),
      blob([s * 0.105, 0.295, 0.61], [0.03, 0.03, 0.03], eye, [0, 0, 0], [10, 7]),
    ]),
  );
  body.push(blob([0, 0.1, 0.2], [0.11, 0.04, 0.3], C.belly, [0, 0, 0], [12, 7])); // chest plate

  // two big pincers held forward: a long arm, a heavy palm and two toothy fingers
  const sy = 0.15, sz = 0.46;
  body.push(
    ...pair((s) => {
      const sh: V3 = [s * 0.11, sy, sz];
      const elbow: V3 = [s * 0.27, 0.18, 0.62];
      const wrist: V3 = [s * 0.25, 0.2, 0.78];
      const palm: V3 = [s * 0.2, 0.22, 0.98];
      const tipPaint: Paint = (_x, y, _z, o) => lerpColor(C.claw, C.dark, (y + 0.5) * 1.3 - 0.45, o);
      return [
        ...joint(
          [
            limb(sh, elbow, 0.045, 0.04, C.claw, 9),
            blob(elbow, [0.042, 0.042, 0.042], clawPaint, [0, 0, 0], [9, 6]),
            limb(elbow, wrist, 0.04, 0.046, clawPaint, 9),
            blob(wrist, [0.05, 0.045, 0.055], clawPaint, [0, 0, 0], [10, 7]),
            blob(palm, [0.09, 0.055, 0.17], clawPaint, [0.1, s * 0.12, 0], [16, 10]),
            ...bend([[s * 0.23, 0.215, 1.1], [s * 0.21, 0.225, 1.22], [s * 0.16, 0.23, 1.31]], 0.038, 0.012, tipPaint, C.dark),
          ],
          4, sy, sz, s,
        ),
        ...joint(bend([[s * 0.14, 0.235, 1.1], [s * 0.125, 0.245, 1.2], [s * 0.135, 0.245, 1.28]], 0.033, 0.011, tipPaint, C.dark), 5, 0.235, 1.1, s * 1.3 + 0.7),
      ];
    }),
  );

  // walking legs: four pairs, the front two with tiny pincers
  const legs: BufferGeometry[] = [];
  const legPaint: Paint = (_x, y, _z, o) => lerpColor(C.claw, C.belly, (y + 0.5) * 0.6, o);
  [0.4, 0.28, 0.16, 0.04].forEach((z, i) => {
    for (const s of [1, -1] as const) {
      const back = (i - 1.2) * 0.045;
      const hip: V3 = [s * 0.12, 0.12, z];
      const knee: V3 = [s * 0.27, 0.22, z - back];
      const foot: V3 = [s * 0.37, 0.005, z - back * 2.2];
      const phase = ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.25;
      const parts = [limb(hip, knee, 0.024, 0.019, legPaint, 8), blob(knee, [0.02, 0.02, 0.02], C.claw, [0, 0, 0], [8, 6]), ...rod(knee, foot, 0.019, 0.009, legPaint, 7)];
      if (i < 2) parts.push(blob([foot[0], foot[1] + 0.025, foot[2]], [0.014, 0.022, 0.014], C.claw, [0, 0, 0], [8, 6]));
      legs.push(...joint(parts, 1, hip[1], hip[2], phase));
    }
  });
  // swimmerets under the tail
  const paddles: BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const p = tailAt(i / (segs - 1));
    for (const s of [1, -1] as const) paddles.push(...joint([limb([s * 0.04, p[1] - 0.07, p[2]], [s * 0.06, p[1] - 0.13, p[2] - 0.03], 0.013, 0.007, C.belly, 6)], 2, p[1] - 0.07, p[2], -i * 0.7));
  }
  // long antennae trailing back along the body and short forked antennules
  const ant: BufferGeometry[] = [];
  for (const s of [1, -1] as const) {
    ant.push(...tube([[s * 0.07, 0.24, 0.55], [s * 0.15, 0.27, 0.7], [s * 0.34, 0.26, 0.82], [s * 0.6, 0.2, 0.7], [s * 0.82, 0.17, 0.35], [s * 0.88, 0.15, -0.1]], 0.017, 0.004, C.top, 7));
    ant.push(blob([s * 0.1, 0.25, 0.64], [0.03, 0.01, 0.07], C.top, [0, s * -0.4, 0], [10, 6]));
    ant.push(...tube([[s * 0.03, 0.26, 0.58], [s * 0.05, 0.3, 0.72], [s * 0.08, 0.31, 0.84]], 0.009, 0.003, C.belly, 4));
    ant.push(...tube([[s * 0.05, 0.3, 0.72], [s * 0.04, 0.33, 0.82]], 0.007, 0.002, C.belly, 4));
  }

  const core = combine(body);
  core.computeBoundingBox();
  const coreBox = core.boundingBox!.clone();
  joint(ant, 3, 0.25, 0.55);
  return { body: combine([core, ...legs, ...paddles, ...ant]), core: coreBox, hip: [0, 0.14, 0.15], claw: [sy, sz, 0.22, 0.6] };
}
