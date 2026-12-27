// Scarlet reef hermit crab (Paguristes cadenati), lifelike, after photos: a small glossy scarlet crab whose soft rear lives
// in a borrowed turban shell, which it drags along with the opening forward and the spire behind. Out of the opening come
// a small red shield, stout cream eyestalks spread in a V, cream tufts at the mouth, two equal claws that hang down in
// front, and two pairs of long walking legs a side, each ending in a long curved, pointed foot.
//   +Z = forward, +Y = up, +X = the animal's left; the claws' front to the back of the shell is about 1.
import { type BufferGeometry, Color, MathUtils, Vector3 } from "three";
import { coil, carry } from "./coil";
import { blob, joint, lerpColor, pair, type V3 } from "./kit";
import type { CritterParts } from "./index";
import { bristles, feeler, jointed, loft, type Bristle } from "./loft";
import { ARMOR, CHITIN, SPIRAL, WET_EYE, fuse, made } from "./skin";

const { smoothstep } = MathUtils;

const RED = 0xc4140c, DEEP = 0x860a08, PALE = 0xdc6048, TIP = 0xe85c1c, CREAM = 0xe2c884, FEELER = 0x9a3a1c;
/** the shell: olive gray where it is clean, crusted over with pink coralline algae */
/** it is carried spire back, its opening down over the crab like a hood */
const TIPWARD = new Vector3(-0.32, -0.2, -0.92), OPENS = new Vector3(0.1, -0.92, 0.36);
const SHELL = { ground: 0xa39a78, seam: 0x6e684e, inside: 0xd8cdb4, crust: 0xb0707c };

export function buildHermit(): CritterParts {
  // ---------------------------------------------------------------- the borrowed shell, spire back, up and to one side
  const c = new Color();
  const { geo: shell, lip } = coil({
    turns: 5.4, grows: 1.66, out: 0.2, drop: 0.62, a: 0.25, b: 0.27, dir: 1, shoulder: 0.3, base: 0.22, ribs: [17, 0.045], flare: 0.05, worn: 2.4, round: 58, rings: [96, 46], inside: SHELL.inside, door: 0x140c08,
    paint: (k, v, o) => {
      lerpColor(SHELL.seam, SHELL.ground, smoothstep(v, 0.03, 0.45), o);
      o.lerp(c.setHex(0xb4ab84), 0.4 * smoothstep(v, 0.55, 1));
    },
  });
  shell.applyMatrix4(carry(1, TIPWARD, OPENS));
  lip.applyMatrix4(carry(1, TIPWARD, OPENS));
  const big = 0.86;
  shell.scale(big, big, big);
  shell.computeBoundingBox();
  // it rests on the ground; the crab comes out under the front edge of its opening
  const Y = lip.y * big - shell.boundingBox!.min.y - 0.015, Z = 0.14;
  shell.translate(-lip.x * big, -shell.boundingBox!.min.y, Z - 0.12 - lip.z * big);

  // ---------------------------------------------------------------- the crab: its shield, from deep inside the shell to between the eyes
  const at = (x: number, y: number, z: number): V3 => [x, Y + y, Z + z];
  const crab: BufferGeometry[] = [];
  const red = (y: number, o: Color) => lerpColor(RED, DEEP, y < 0 ? -y * 0.55 : 0, o);
  crab.push(loft({
    pts: [at(0, 0.05, -0.2), at(0, 0.03, -0.08), at(0, 0.012, 0.03), at(0, 0.012, 0.11), at(0, 0.002, 0.155)], r: [[0.06, 0.05], [0.088, 0.07], [0.092, 0.068], [0.074, 0.05], [0.04, 0.026]], radial: 26, rings: 7, kind: ARMOR, thin: 0.45,
    paint: (u, x, y, o) => {
      red(y, o);
      // the shield is mottled with cream along its front
      o.lerp(c.setHex(CREAM), 0.3 * smoothstep(u, 0.6, 0.95) * smoothstep(y, 0.1, 0.8) * (0.5 + 0.5 * Math.sin(x * 9 + u * 20)));
    },
  }));
  // eyestalks: stout, cream, spread in a V; olive-yellow eyes with a dark middle. Each looks about on its own
  for (const s of [1, -1]) {
    const base = at(s * 0.02, 0.03, 0.125), tip = at(s * 0.083, 0.128, 0.215), out = new Vector3(s * 0.35, 0.35, 0.87);
    crab.push(...joint([
      loft({ pts: [base, at(s * 0.042, 0.066, 0.158), at(s * 0.066, 0.102, 0.19), tip], r: [0.0165, 0.0135, 0.0135, 0.0155], radial: 14, rings: 4, kind: CHITIN, thin: 0.3, paint: (u, _x, y, o) => lerpColor(CREAM, 0xc88a3c, 0.55 * (1 - smoothstep(u, 0, 0.35)) + 0.2 * Math.max(0, -y), o) }),
      ...made([blob([tip[0] + s * 0.003, tip[1] + 0.006, tip[2] + 0.006], [0.0185, 0.019, 0.0185], (x, y, z, o) => {
        lerpColor(0xa4a24a, 0x5a6428, smoothstep(-y, -0.4, 0.8), o);
        const d = x * out.x + y * out.y + z * out.z;
        o.lerp(c.setHex(0x0a0c08), smoothstep(d, 0.72, 0.84));
      }, [0, 0, 0], [18, 16])], WET_EYE),
    ], 14, base[1], base[2], base[0]));
  }
  // between and under them: the feelers' cream scales, tufts at the mouth, folded jaw feet
  crab.push(...made(pair((s) => [
    blob(at(s * 0.052, 0.016, 0.17), [0.012, 0.009, 0.036], (_x, _y, z, o) => lerpColor(RED, CREAM, 0.55 + 0.45 * z, o), [-0.1, s * 0.35, 0], [10, 7]),
    blob(at(s * 0.02, 0.01, 0.17), [0.011, 0.011, 0.03], CREAM, [0.1, s * 0.12, 0], [9, 7]),
  ]), CHITIN, 0.4));
  crab.push(...pair((s) => loft({ pts: [at(s * 0.028, -0.035, 0.08), at(s * 0.036, -0.045, 0.15), at(s * 0.03, -0.028, 0.195), at(s * 0.018, -0.008, 0.196)], r: [0.015, 0.014, 0.0115, 0.005], radial: 10, rings: 5, kind: ARMOR, thin: 0.4, paint: (u, _x, _y, o) => lerpColor(RED, CREAM, smoothstep(u, 0.6, 1) * 0.6, o) })));
  const tuft: Bristle[] = [];
  for (const s of [1, -1]) for (let i = 0; i < 16; i++) {
    const a = i * 2.4, k = (i % 5) / 5;
    tuft.push({ at: at(s * (0.012 + 0.03 * k), -0.012 + 0.024 * ((i % 3) / 2), 0.185 + 0.008 * (i % 2)), dir: [Math.cos(a) * 0.5 + s * 0.2, Math.sin(a) * 0.5, 1], len: 0.022 + 0.014 * ((i * 7) % 5) / 5 });
  }
  crab.push(bristles(tuft, 0.0016, CREAM, 0xf4e8c0));

  // ---------------------------------------------------------------- the claws: equal, blunt, bent down in front of the mouth
  const sy = Y - 0.035, sz = Z + 0.07, high = Y - 0.03;
  for (const s of [1, -1] as const) {
    const p = (x: number, y: number, z: number): V3 => [s * x, Math.max(0.02, y), z];
    const elbow = p(0.098, high + 0.03, Z + 0.17), wrist = p(0.094, high * 0.78, Z + 0.232), tip = p(0.062, high * 0.2, Z + 0.3);
    const mid = (k: number, x = 0, z = 0): V3 => [wrist[0] + (tip[0] - wrist[0]) * k + s * x, wrist[1] + (tip[1] - wrist[1]) * k, wrist[2] + (tip[2] - wrist[2]) * k + z];
    crab.push(...joint([
      jointed([p(0.05, sy, sz), elbow, wrist], [0.023, [0.026, 0.027], [0.0225, 0.0235]], { leg: RED, knee: PALE, belly: DEEP }, { kind: ARMOR, thin: 0.45, up: [s, 0.2, 0], radial: 16, rings: 8 }),
      // the hand: a rounded palm, and the fixed finger with its blunt orange end
      loft({
        pts: [mid(-0.08), mid(0.14), mid(0.36), mid(0.58, 0.004), mid(0.8, 0.008), mid(0.98, 0.006)], r: [[0.018, 0.019], [0.034, 0.033], [0.036, 0.036], [0.024, 0.027], [0.0145, 0.016], [0.0075, 0.008]], up: [0, 0.4, 1], radial: 18, rings: 5, kind: ARMOR, thin: 0.5,
        paint: (u, _x, y, o) => { red(y * 0.6, o); o.lerp(c.setHex(TIP), smoothstep(u, 0.62, 0.95) * 0.8); o.lerp(c.setHex(PALE), 0.5 * (1 - smoothstep(u, 0.02, 0.07))); },
      }),
    ], 4, sy, sz, s));
    const by = mid(0.46)[1], bz = mid(0.46)[2];
    crab.push(...joint([loft({
      pts: [mid(0.4, -0.016, 0.016), mid(0.62, -0.028, 0.018), mid(0.82, -0.026, 0.015), mid(0.97, -0.012, 0.009)], r: [[0.016, 0.019], [0.0145, 0.017], [0.0115, 0.013], [0.006, 0.0065]], up: [0, 0.4, 1], radial: 14, rings: 5, kind: ARMOR, thin: 0.4,
      paint: (u, _x, y, o) => { red(y * 0.6, o); o.lerp(c.setHex(TIP), smoothstep(u, 0.35, 0.9) * 0.8); },
    })], 5, by, bz, s * 1.3 + 0.7));
  }

  // ---------------------------------------------------------------- two pairs of long legs a side, their feet curved like claws
  const legs: { hip: V3; knee: V3; shin: V3; ankle: V3; foot: V3 }[] = [
    { hip: [0.06, sy + 0.005, Z + 0.05], knee: [0.178, high + 0.05, Z + 0.155], shin: [0.24, high * 0.8, Z + 0.22], ankle: [0.294, high * 0.5, Z + 0.258], foot: [0.352, 0.005, Z + 0.3] },
    { hip: [0.064, sy, Z + 0.015], knee: [0.205, high + 0.04, Z + 0.075], shin: [0.29, high * 0.82, Z + 0.092], ankle: [0.356, high * 0.5, Z + 0.09], foot: [0.424, 0.005, Z + 0.075] },
  ];
  legs.forEach((l, i) => {
    for (const s of [1, -1] as const) {
      const m = (v: V3): V3 => [s * v[0], v[1], v[2]];
      const thigh = jointed([m(l.hip), m(l.knee), m(l.shin), m(l.ankle)], [0.0205, 0.0205, 0.0175, 0.0145], { leg: RED, knee: PALE, belly: DEEP }, { kind: ARMOR, thin: 0.4, radial: 13, rings: 6 });
      // the last stretch is the longest: it curves down to a dark point
      const bow = l.ankle.map((v, k) => (v + l.foot[k]) / 2) as V3;
      bow[0] += 0.02;
      bow[1] += 0.012;
      const foot = loft({
        pts: [m(l.ankle), m(bow), m(l.foot)], r: [0.0142, 0.0112, 0.0022], radial: 12, rings: 9, kind: ARMOR, thin: 0.3, up: [0, 0.3, 1],
        paint: (u, _x, y, o) => { red(y * 0.6, o); o.lerp(c.setHex(TIP), smoothstep(u, 0.15, 0.7) * 0.75); o.lerp(c.setHex(0x3a1408), smoothstep(u, 0.9, 0.98) * 0.8); },
      });
      crab.push(...joint([thigh, foot], 1, l.hip[1], l.hip[2], ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI));
    }
  });

  // ---------------------------------------------------------------- feelers: a long thin pair out to the sides, and two short, elbowed ones
  for (const s of [1, -1] as const) {
    crab.push(
      feeler([at(s * 0.058, 0.02, 0.19), at(s * 0.13, 0.06, 0.25), at(s * 0.26, 0.088, 0.29), at(s * 0.42, 0.07, 0.28)], 0.0052, 0.0011, FEELER, s * 1.4),
      feeler([at(s * 0.02, 0.022, 0.185), at(s * 0.028, 0.085, 0.24), at(s * 0.034, 0.115, 0.285), at(s * 0.034, 0.09, 0.32)], 0.0046, 0.0016, (u, _x, _y, o) => lerpColor(CREAM, FEELER, smoothstep(u, 0.5, 0.8), o), s * 1.4 + 0.6, { rings: 6 }),
    );
  }

  const body = fuse([shell]), foot = fuse(crab);
  // as long as life from the front of its claws to the back of its shell
  body.computeBoundingBox();
  const core = body.boundingBox!.clone();
  core.max.z = Z + 0.31;
  return { body, foot, core, hip: [0, sy, sz], claw: [sy, sz, 0.3, 0.7], retreat: [-0.012, -0.085], mark: SHELL.crust, pattern: [SPIRAL.crust, 1] };
}
