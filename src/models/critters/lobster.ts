// Red reef lobster (Enoplometopus occidentalis), lifelike, after photos: a deep, cylindrical shell strewn with dark pin
// dots and pale raised grains, a short spined beak over small black eyes, a humped tail that arches down to its fan, two
// long, slim, equal claws edged with white spines and stiff bristles, four pairs of thin banded legs, and very long red
// feelers. The orange one has the pale bars of its cousin E. antillensis; the blue one is a rare color of the same.
//   +Z = forward, +Y = up, +X = the animal's left; the claws' tips to the end of the tail is about 1.2.
import { BufferAttribute, BufferGeometry, Color, MathUtils } from "three";
import { blob, joint, lerpColor, limb, pair, type V3 } from "./kit";
import type { CritterParts } from "./index";
import { bristles, feeler, hull, jointed, loft, through, type Bristle, type Ring } from "./loft";
import { ARMOR, CHITIN, WET_EYE, fuse, made } from "./skin";

const { clamp, lerp, smoothstep } = MathUtils;

interface LobsterLook {
  body: number;
  back: number;
  belly: number;
  claw: number;
  /** the flat of the hand, and the claws' tips */
  palm: number;
  tip: number;
  leg: number;
  /** pale bars round the arms and legs, and how strong */
  bar: number;
  bars: number;
  /** bristles, spines, and the long feelers */
  hair: number;
  spine: number;
  feeler: number;
}
const LOOKS: Record<string, LobsterLook> = {
  red: { body: 0xb02412, back: 0x8c160c, belly: 0xd88a58, claw: 0xb42a18, palm: 0xa43444, tip: 0xe07040, leg: 0xe0903a, bar: 0xf0c078, bars: 0.35, hair: 0xe8d8c0, spine: 0xf2e6d4, feeler: 0xc43c1c },
  orange: { body: 0xd8580e, back: 0xb84208, belly: 0xeeb060, claw: 0xdc6010, palm: 0xe0701c, tip: 0xf6d490, leg: 0xe07414, bar: 0xf8e0a4, bars: 0.95, hair: 0xe0a868, spine: 0xf8ecd4, feeler: 0xc84a18 },
  blue: { body: 0x23489c, back: 0x162f70, belly: 0x7c9cd0, claw: 0x2a56b0, palm: 0x3a62bc, tip: 0x9cb8e4, leg: 0x4a74c0, bar: 0xb4c8ec, bars: 0.4, hair: 0xd8e2f4, spine: 0xeef2fa, feeler: 0x3c5cae },
};

/** the shell from the beak's root back: [z, y, up, down, half width] */
const SHELL = [
  [0.302, 0.217, 0.012, 0.012, 0.014], [0.294, 0.216, 0.034, 0.03, 0.034], [0.272, 0.212, 0.052, 0.05, 0.05], [0.225, 0.207, 0.068, 0.068, 0.064], [0.15, 0.204, 0.08, 0.082, 0.075],
  [0.07, 0.204, 0.086, 0.088, 0.081], [0, 0.206, 0.085, 0.085, 0.08], [-0.038, 0.208, 0.08, 0.076, 0.075], [-0.054, 0.208, 0.071, 0.066, 0.067],
];
/** the middle of the tail: [z, y] */
const TAIL: [number, number][] = [[-0.03, 0.207], [-0.104, 0.219], [-0.18, 0.217], [-0.25, 0.198], [-0.307, 0.166], [-0.346, 0.126], [-0.37, 0.082]];
/** each tail plate's reach up, down and sideways */
const PLATES: V3[] = [[0.067, 0.052, 0.068], [0.071, 0.074, 0.076], [0.069, 0.074, 0.075], [0.062, 0.066, 0.071], [0.054, 0.052, 0.064], [0.044, 0.036, 0.055]];

export function buildLobster(variant: string): CritterParts {
  const C = LOOKS[variant] ?? LOOKS.red, _c = new Color(), _d = new Color(), hair: Bristle[] = [], spines: Bristle[] = [];
  const shade = (up: number, o: Color) => {
    if (up > 0) lerpColor(C.body, C.back, smoothstep(up, 0.2, 1) * 0.8, o);
    else lerpColor(C.body, C.belly, smoothstep(-up, 0.25, 0.95) * 0.8, o);
  };
  const barred = (u: number, n: number, o: Color) => o.lerp(_c.setHex(C.bar), C.bars * smoothstep(Math.cos(u * n * Math.PI * 2), 0.35, 0.75));

  // ---------------------------------------------------------------- the shell
  const core: BufferGeometry[] = [], rings: Ring[] = [], N = 40;
  for (let i = 0; i <= N; i++) {
    const [z, y, up, down, w] = [0, 1, 2, 3, 4].map((k) => through(SHELL.map((r) => r[k]), i / N));
    rings.push({ z, y, up, down, w });
  }
  /** the neck furrow, across the back behind the eyes and forward down the sides */
  const furrow = (k: number, up: number) => Math.exp(-(((k - 0.52 + 0.15 * (1 - up)) / 0.022) ** 2)) * smoothstep(up, -0.5, 0);
  core.push(hull(rings, 48, (k, up, o) => {
    shade(up, o);
    o.multiplyScalar(1 - 0.35 * furrow(k, up) - 0.3 * smoothstep(k, 0.95, 1));
    o.lerp(_c.setHex(C.bar), 0.5 * smoothstep(k, 0.925, 0.94) * (1 - smoothstep(k, 0.955, 0.965)) * smoothstep(up, -0.2, 0.3));
  }, { kind: ARMOR, thin: 0.95, bump: (k, up) => 1 - 0.05 * furrow(k, up) }));
  // the beak: short, flat, with a row of spines down each side that runs on over the brow
  core.push(loft({
    pts: [[0, 0.262, 0.2], [0, 0.268, 0.28], [0, 0.272, 0.34], [0, 0.279, 0.392]], r: [[0.03, 0.01], [0.027, 0.012], [0.015, 0.0085], [0.002, 0.002]], radial: 18, rings: 6, kind: ARMOR, thin: 0.6,
    paint: (u, x, _y, o) => lerpColor(C.back, C.tip, 0.55 * smoothstep(Math.abs(x), 0.7, 1) + 0.4 * smoothstep(u, 0.7, 1), o),
  }));
  for (const s of [1, -1]) for (const [x, y, z, l] of [[0.013, 0.277, 0.35, 0.016], [0.02, 0.277, 0.32, 0.018], [0.027, 0.274, 0.286, 0.019], [0.034, 0.271, 0.245, 0.018], [0.02, 0.287, 0.2, 0.014], [0.022, 0.29, 0.155, 0.012]] as const) spines.push({ at: [s * x, y, z], dir: [s * 0.55, 0.45, 1], len: l });
  // small black eyes under the brow; the feelers' stout, spined roots; the jaw feet
  core.push(...made(pair((s) => [
    limb([s * 0.026, 0.245, 0.285], [s * 0.041, 0.254, 0.318], 0.0135, 0.0145, C.body, 7),
    limb([s * 0.03, 0.212, 0.285], [s * 0.05, 0.214, 0.345], 0.021, 0.0155, C.claw, 8),
    limb([s * 0.049, 0.214, 0.34], [s * 0.056, 0.217, 0.372], 0.0145, 0.0105, C.claw, 8),
    blob([s * 0.066, 0.226, 0.345], [0.013, 0.006, 0.036], (x, _y, z, o) => lerpColor(C.body, C.tip, 0.2 + 0.6 * Math.max(Math.abs(x), z), o), [0.05, s * 0.25, s * 0.2], [12, 7]),
    limb([s * 0.013, 0.234, 0.295], [s * 0.019, 0.24, 0.352], 0.0105, 0.0075, C.leg, 7),
  ]), ARMOR, 0.55));
  core.push(...made(pair((s) => blob([s * 0.0455, 0.2575, 0.3265], [0.0175, 0.0165, 0.0175], 0x08070a, [0, 0, 0], [14, 11])), WET_EYE));
  core.push(...pair((s) => jointed([[s * 0.03, 0.142, 0.2], [s * 0.045, 0.11, 0.28], [s * 0.04, 0.12, 0.36], [s * 0.026, 0.142, 0.372]], [0.016, 0.0145, 0.0115, 0.006], { leg: C.leg, knee: C.bar, belly: C.belly }, { kind: ARMOR, thin: 0.4, radial: 12, rings: 5 })));
  core.push(...made([blob([0, 0.128, 0.11], [0.044, 0.022, 0.17], C.belly, [0, 0, 0], [14, 9])], ARMOR));
  // stiff bristles stand here and there along the shell's back and sides
  for (let i = 0; i < 46; i++) {
    const u = 0.12 + 0.8 * ((i * 0.618) % 1), g = ((i * 0.382) % 1 - 0.5) * 2.5, [z, y, up, , w] = [0, 1, 2, 3, 4].map((k) => through(SHELL.map((r) => r[k]), u));
    hair.push({ at: [Math.sin(g) * w * 0.97, y + Math.cos(g) * up * 0.97, z], dir: [Math.sin(g), Math.cos(g), 0.35], len: 0.022 + 0.012 * ((i * 0.27) % 1) });
  }

  // ---------------------------------------------------------------- the tail: six plates with rows of white grains and bristles
  const tail: BufferGeometry[] = [], tailHair: Bristle[] = [], dots: BufferGeometry[] = [];
  PLATES.forEach(([up, down, w], i) => {
    const a = TAIL[i], b = TAIL[i + 1], plate: Ring[] = [], M = 11;
    for (let r = 0; r <= M; r++) {
      const u = r / M, grow = r === M ? 0.94 : 0.94 + 0.06 * Math.sin(Math.min(1, u * 1.2) * Math.PI * 0.5), flap = 0.55 + 0.45 * Math.pow(Math.sin(Math.PI * clamp(0.1 + u * 0.72, 0, 1)), 0.7), from = i ? lerp(Math.min(1.02, PLATES[i - 1][2] / w), 1, Math.min(1, 0.4 + u)) : 1, last = i === 5 ? 1 - 0.16 * u : 1;
      plate.push({ z: lerp(a[0] + 0.012, b[0] - 0.004, r === M ? 0.985 : u), y: lerp(a[1] + (i > 2 ? 0.006 : 0), b[1], u), up: up * grow * from * last, down: down * flap * last, w: w * grow * from * last });
    }
    tail.push(hull(plate, 34, (k, v, o) => {
      shade(v, o);
      o.lerp(_c.setHex(C.bar), smoothstep(k, 0.86, 0.95) * 0.35 * smoothstep(v, -0.4, 0.2));
      o.multiplyScalar(1 - 0.42 * (1 - smoothstep(k, 0, 0.18)));
    }, { kind: ARMOR, thin: 0.7, square: 0.6 }));
    // the way the back faces here, and a point on it
    const tz = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tz, ty), nz = ty / l, ny = -tz / l;
    const on = (g: number, u: number, k = 1): V3 => [Math.sin(g) * w * k, lerp(a[1], b[1], u) + Math.cos(g) * up * k * ny, lerp(a[0], b[0], u) + Math.cos(g) * up * k * nz];
    for (const g of [-1.32, -0.72, 0.72, 1.32]) dots.push(blob(on(g, 0.62, 0.985), [0.0062, 0.0052, 0.0062], C.spine, [0, 0, 0], [8, 6]));
    for (let j = 0; j < 13; j++) {
      const g = lerp(-1.45, 1.45, (j + 0.5 * (i % 2)) / 12.5), u = 0.35 + 0.5 * ((j * 0.618) % 1);
      tailHair.push({ at: on(g, u, 0.97), dir: [Math.sin(g), Math.cos(g) * ny, Math.cos(g) * nz - 0.25], len: 0.024 + 0.014 * ((j * 0.37 + i * 0.21) % 1) });
    }
  });
  // the fan, held down at the end of the arch: ribbed blades with a pale edge and a fringe of hair
  const [fz, fy] = TAIL[6];
  const blade = (x: number, len: number, wide: number, yaw: number) => {
    const g = blob([0, 0, -len * 0.46], [wide, 0.0075, len * 0.54], (bx, _y, bz, o) => {
      lerpColor(C.body, C.back, 0.4, o);
      if (Math.abs(bx) < 0.1) o.lerp(_c.setHex(C.bar), 0.35);
      o.lerp(_c.setHex(C.bar), C.bars * 0.55 * smoothstep(Math.sin((bz + 1) * 6), 0.4, 0.9));
      o.lerp(_c.setHex(C.tip), smoothstep(Math.max(-bz, Math.abs(bx) * 0.9), 0.82, 0.98) * 0.85);
    }, [0, 0, 0], [18, 9]), h: Bristle[] = [];
    for (let j = 0; j < 9; j++) {
      const q = lerp(-1.1, 1.1, j / 8);
      h.push({ at: [Math.sin(q) * wide * 0.95, 0, -len * 0.46 - Math.cos(q) * len * 0.52], dir: [Math.sin(q), 0, -Math.cos(q) * 1.6], len: 0.02 });
    }
    made([g], ARMOR, 0.55);
    return [g, bristles(h, 0.0011, C.hair, C.hair, 0)].map((m) => m.rotateY(yaw).rotateX(-0.62).translate(x, fy + 0.004, fz + 0.02));
  };
  tail.push(...blade(0, 0.115, 0.03, 0), ...pair((s) => [...blade(s * 0.022, 0.12, 0.032, -s * 0.4), ...blade(s * 0.034, 0.112, 0.033, -s * 0.8)]));
  tail.push(...made(dots, ARMOR), bristles(tailHair, 0.0013, C.hair, C.hair));
  /** the tail lifts and flicks from where it meets the shell (joint kind 6), bending evenly along its length */
  const ty = TAIL[0][1], tz = -0.02, flick = (parts: BufferGeometry[]) => {
    for (const g of joint(parts, 6, ty, tz)) {
      const p = g.getAttribute("position"), j = g.getAttribute("aJ") as BufferAttribute;
      for (let i = 0; i < p.count; i++) j.setZ(i, smoothstep(tz - p.getZ(i), 0.02, 0.42) * 0.8);
    }
    return parts;
  };
  core.push(...flick(tail), bristles(hair, 0.0013, C.hair, C.hair), bristles(spines, 0.0042, C.tip, C.spine, 0));

  // ---------------------------------------------------------------- the claws: long and slim, held out low in front
  const sy = 0.15, sz = 0.245;
  for (const s of [1, -1] as const) {
    const at = (x: number, y: number, z: number): V3 => [s * x, y, z];
    const palm: V3[] = [at(0.156, 0.147, 0.432), at(0.163, 0.146, 0.48), at(0.163, 0.138, 0.555), at(0.156, 0.129, 0.63), at(0.146, 0.119, 0.71), at(0.132, 0.108, 0.785), at(0.114, 0.1, 0.845)];
    const wide = [0.019, 0.031, 0.036, 0.0265, 0.0155, 0.0115, 0.003], tall = [0.0185, 0.025, 0.028, 0.0215, 0.0145, 0.011, 0.003];
    const edge: Bristle[] = [], beard: Bristle[] = [];
    // spines down both edges of the hand and its finger, and long bristles among them
    for (let i = 0; i < 17; i++) {
      const u = 0.1 + 0.8 * (i / 16), p: V3 = [through(palm.map((v) => v[0]), u), through(palm.map((v) => v[1]), u), through(palm.map((v) => v[2]), u)], w = through(wide, u) * 0.94;
      edge.push({ at: [p[0] + s * w, p[1] + 0.003, p[2]], dir: [s, 0.35, 0.5], len: 0.013 });
      if (u < 0.47) edge.push({ at: [p[0] - s * w, p[1] + 0.004, p[2]], dir: [-s, 0.35, 0.5], len: 0.012 });
      for (let k = 0; k < 4; k++) {
        const g = (i * 1.7 + k * 1.571) % (Math.PI * 2), h = through(tall, u);
        beard.push({ at: [p[0] + Math.cos(g) * w * 0.98, p[1] + Math.sin(g) * h * 0.95, p[2] + 0.008 * ((i + k) % 3)], dir: [Math.cos(g), Math.sin(g), 0.55], len: 0.02 + 0.02 * ((i * 0.38 + k * 0.27) % 1) });
      }
    }
    core.push(...joint([
      jointed([at(0.05, sy, sz), at(0.096, 0.135, 0.3), at(0.142, 0.158, 0.372), at(0.157, 0.148, 0.44)], [0.0195, [0.021, 0.023], [0.0235, 0.024], [0.0195, 0.019]], { leg: C.claw, knee: C.bar, belly: C.belly }, { kind: ARMOR, thin: 0.95, up: [0, 1, 0], rings: 8, radial: 18 }),
      loft({
        pts: palm, r: wide.map((w, i): [number, number] => [w, tall[i]]), radial: 24, rings: 7, kind: ARMOR, thin: 0.95,
        bump: (u, x) => 1 + (x * s < -0.6 && u > 0.55 && u < 0.97 ? 0.16 * Math.max(0, Math.sin(u * 95)) : 0), // teeth along the inside
        paint: (u, x, y, o) => {
          lerpColor(C.claw, y > 0 ? C.palm : C.belly, y > 0 ? smoothstep(y, 0.1, 0.7) * 0.75 : -y * 0.4, o);
          o.lerp(_c.setHex(C.back), 0.45 * smoothstep(Math.abs(x), 0.8, 1));
          if (u > 0.5) barred(u * 1.2 + 0.1, 5, o);
          o.lerp(_c.setHex(C.tip), smoothstep(u, 0.88, 0.98) * 0.85);
        },
      }),
      bristles(edge, 0.0034, C.tip, C.spine, 0), bristles(beard, 0.0012, C.hair, C.hair, 0.05),
      bristles([0, 1, 2, 3].map((i) => ({ at: at(0.09 + i * 0.017, 0.155 + 0.006 * i, 0.31 + i * 0.03), dir: at(0.1, 1, 0.5), len: 0.013 })), 0.0034, C.tip, C.spine, 0),
    ], 4, sy, sz, s));
    const by = 0.142, bz = 0.6, fbeard: Bristle[] = [];
    const finger: V3[] = [at(0.138, by, bz), at(0.125, 0.139, 0.665), at(0.111, 0.128, 0.74), at(0.104, 0.112, 0.828)];
    for (let i = 0; i < 24; i++) {
      const u = 0.12 + 0.82 * (i / 23), g = i * 2.4, r = lerp(0.014, 0.004, u);
      fbeard.push({ at: [through(finger.map((v) => v[0]), u) + Math.cos(g) * r, through(finger.map((v) => v[1]), u) + Math.sin(g) * r, through(finger.map((v) => v[2]), u)], dir: [Math.cos(g), Math.sin(g), 0.6], len: 0.02 + 0.014 * ((i * 0.38) % 1) });
    }
    core.push(...joint([loft({
      pts: finger, r: [[0.0155, 0.0165], [0.0135, 0.0145], [0.0105, 0.0115], [0.0026, 0.0028]], radial: 16, rings: 9, kind: ARMOR, thin: 0.9,
      bump: (u, x) => 1 + (x * s > 0.6 && u > 0.15 && u < 0.95 ? 0.16 * Math.max(0, Math.sin(u * 60)) : 0),
      paint: (u, _x, y, o) => { lerpColor(C.claw, y > 0 ? C.palm : C.belly, y > 0 ? y * 0.6 : -y * 0.3, o); barred(u * 0.6 + 0.2, 5, o); o.lerp(_c.setHex(C.tip), smoothstep(u, 0.75, 0.95) * 0.85); },
    }), bristles(fbeard, 0.0012, C.hair, C.hair, 0.05)], 5, by, bz, s * 1.3 + 0.7));
  }

  const body = fuse(core);
  body.computeBoundingBox();
  const box = body.boundingBox!.clone(); // (its claws are part of its length)

  // ---------------------------------------------------------------- four pairs of thin legs, the first two with tiny pincers
  const limbs: BufferGeometry[] = [];
  ([[0.195, 0.06, 0.1], [0.135, 0.03, 0.03], [0.075, -0.012, -0.05], [0.02, -0.05, -0.135]] as const).forEach(([z, knee, foot], i) => {
    for (const s of [1, -1] as const) {
      const hip: V3 = [s * 0.05, 0.138, z], tip: V3 = [s * 0.214, 0.006, z + foot], leg = [jointed([hip, [s * 0.126, 0.188, z + knee * 0.7], [s * 0.176, 0.112, z + lerp(knee, foot, 0.42)], tip], [0.0125, 0.0112, 0.0082, i < 2 ? 0.0048 : 0.002], { leg: C.leg, knee: C.bar, belly: C.belly, tip: C.tip }, { kind: ARMOR, thin: 0.45, radial: 12, rings: 7 })];
      // pale bars between the joints too, as on the claws
      const col = leg[0].getAttribute("color") as BufferAttribute, lp = leg[0].getAttribute("position"), len = Math.hypot(tip[0] - hip[0], tip[1] - hip[1], tip[2] - hip[2]);
      for (let v = 0; v < col.count; v++) {
        barred(Math.hypot(lp.getX(v) - hip[0], lp.getY(v) - hip[1], lp.getZ(v) - hip[2]) / len, 4, _d.fromBufferAttribute(col, v));
        col.setXYZ(v, _d.r, _d.g, _d.b);
      }
      if (i < 2) leg.push(...made([-1, 1].map((k) => limb([tip[0] + k * 0.003, tip[1] + 0.012, tip[2]], [tip[0] + s * 0.006 + k * 0.004, 0.002, tip[2] + 0.012], 0.0042, 0.001, C.tip, 5)), CHITIN, 0.4));
      limbs.push(...joint(leg, 1, hip[1], hip[2], ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.25));
    }
  });
  // fringed paddles under the tail
  for (let i = 0; i < 4; i++) {
    const z = (TAIL[i][0] + TAIL[i + 1][0]) / 2, y = (TAIL[i][1] + TAIL[i + 1][1]) / 2 - PLATES[i][1] * 0.5;
    for (const s of [1, -1] as const) limbs.push(...joint(made([
      limb([s * 0.036, y, z], [s * 0.044, y - 0.038, z - 0.01], 0.009, 0.0065, C.leg, 6),
      blob([s * 0.045, y - 0.058, z - 0.018], [0.0125, 0.026, 0.004], (_x, by, _z, o) => lerpColor(C.leg, C.bar, smoothstep(-by, 0, 0.8), o), [0.5, s * 0.3, 0], [10, 7]),
    ], CHITIN, 0.8), 2, y, z, -i * 0.7));
  }
  // feelers: a very long red pair sweeping out and back, and two short pale forked ones
  const ant: BufferGeometry[] = [];
  for (const s of [1, -1] as const) ant.push(
    feeler([[s * 0.0555, 0.217, 0.366], [s * 0.12, 0.262, 0.48], [s * 0.32, 0.325, 0.6], [s * 0.6, 0.33, 0.56], [s * 0.84, 0.27, 0.34], [s * 0.96, 0.19, 0.02]], 0.0078, 0.0014, C.feeler, s * 1.2, { rings: 9, radial: 8 }),
    feeler([[s * 0.019, 0.24, 0.347], [s * 0.034, 0.29, 0.42], [s * 0.066, 0.36, 0.49], [s * 0.12, 0.41, 0.54]], 0.0046, 0.0011, C.bar, s * 1.2 + 0.8, { rings: 7 }),
    feeler([[s * 0.019, 0.24, 0.347], [s * 0.03, 0.27, 0.45], [s * 0.05, 0.3, 0.55], [s * 0.09, 0.31, 0.64]], 0.0044, 0.0011, C.bar, s * 1.2 + 1.7, { rings: 7 }),
  );
  return { body: fuse([body, ...limbs, ...ant]), core: box, hip: [0, 0.14, 0.1], claw: [sy, sz, 0.2, 0.6] };
}
