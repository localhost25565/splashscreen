// Peacock mantis shrimp (Odontodactylus scyllarus), lifelike, after photos: a broad, flattish, olive to blue-green body of
// many plates, each edged in blue and rust, the front end reared up; leopard patches in a pale net on its shoulders; a
// blue head with two big lilac eyes in blue cups, split by a band of bigger facets, that swivel on their own; banded feeler
// stalks that end in three red whips; two oval paddles, olive and black in a red fringe, held out beside the face; blotched
// white arms folded under it with a shining club at the end of each; red jaw feet, hairy dark red legs, blue-edged paddles
// under the tail, and a tail fan of dark blades with a white patch.
//   +Z = forward, +Y = up, +X = the animal's left; the eyes to the end of the tail is about 1.1.
import { BufferAttribute, BufferGeometry, Color, MathUtils, Vector3 } from "three";
import { blob, joint, lerpColor, limb, pair, valueNoise, type V3 } from "./kit";
import type { CritterParts } from "./index";
import { bristles, feeler, hull, jointed, loft, through, type Bristle, type Ring } from "./loft";
import { ARMOR, COMPOUND, PATTERN, fuse, made } from "./skin";

const { lerp, smoothstep } = MathUtils;

const C = {
  olive: 0x56662a, green: 0x2c5a30, teal: 0x1d5f60, belly: 0xa89c74, blue: 0x2a7898, rust: 0x7c3416, patch: 0x2c1c12, cream: 0xe6dcc0,
  head: 0x1a6cae, bright: 0x2f9ad0, eye: 0xb48aa6, yellow: 0xc8921e, white: 0xf0e8dc, red: 0xa01810, deep: 0x560c12, whip: 0x9c1a14, club: 0xe0502a, blotch: 0x9a4a22, navy: 0x0c1830,
};

/** the line of the back's middle: [z, y], from the neck to the root of the tail shield; the front is reared up */
const LINE: [number, number][] = [[0.2, 0.158], [0.155, 0.142], [0.11, 0.132], [0.062, 0.127], [0.012, 0.125], [-0.062, 0.126], [-0.138, 0.125], [-0.214, 0.121], [-0.288, 0.113], [-0.358, 0.102], [-0.418, 0.09]];
/** each plate's reach up, down and sideways: four of the chest, six of the tail */
const PLATES: V3[] = [[0.046, 0.042, 0.078], [0.046, 0.042, 0.083], [0.046, 0.042, 0.088], [0.047, 0.042, 0.093], [0.05, 0.043, 0.1], [0.052, 0.045, 0.107], [0.053, 0.046, 0.111], [0.052, 0.045, 0.111], [0.049, 0.042, 0.107], [0.042, 0.034, 0.096]];
/** the carapace, from between the eyes back: [z, y, up, down, half width] */
const SHELL = [
  [0.418, 0.246, 0.006, 0.006, 0.012], [0.408, 0.243, 0.017, 0.014, 0.03], [0.388, 0.235, 0.027, 0.024, 0.045], [0.35, 0.219, 0.038, 0.036, 0.058], [0.3, 0.198, 0.046, 0.046, 0.069],
  [0.25, 0.178, 0.051, 0.05, 0.077], [0.21, 0.163, 0.052, 0.05, 0.08], [0.185, 0.154, 0.05, 0.047, 0.08], [0.178, 0.152, 0.045, 0.042, 0.074],
];

/** blotched white and brown, as its arms are */
const blotched = (x: number, y: number, z: number, o: Color, c: Color) => {
  o.setHex(C.white).lerp(c.setHex(C.blotch), smoothstep(valueNoise(x, y, z, 7) * 0.65 + valueNoise(x * 2.2, y * 2.2, z * 2.2, 3) * 0.35, 0.48, 0.58));
};

export function buildMantis(): CritterParts {
  const _c = new Color(), core: BufferGeometry[] = [];
  const shade = (up: number, o: Color) => {
    lerpColor(C.olive, C.green, smoothstep(up, 0.2, 0.95) * 0.55, o);
    o.lerp(_c.setHex(C.teal), smoothstep(-up, -0.55, 0.15) * 0.75);
    o.lerp(_c.setHex(C.belly), smoothstep(-up, 0.35, 0.8));
  };

  // ---------------------------------------------------------------- the carapace, its patches painted per pixel (PATTERN.leopard)
  const rings: Ring[] = [], N = 34;
  for (let i = 0; i <= N; i++) {
    const [z, y, up, down, w] = [0, 1, 2, 3, 4].map((k) => through(SHELL.map((r) => r[k]), i / N));
    rings.push({ z, y, up, down, w });
  }
  core.push(hull(rings, 48, (k, up, o, side) => {
    shade(up, o);
    o.lerp(_c.setHex(C.head), (1 - smoothstep(k, 0.02, 0.2)) * 0.8);
    // a black spot behind on each side, and the rusty rear edge
    o.lerp(_c.setHex(0x0c0a08), 1 - smoothstep(Math.hypot((k - 0.84) / 0.075, (Math.abs(side) - 0.8) / 0.12) + (up < 0 ? 9 : 0), 0.6, 1));
    o.lerp(_c.setHex(C.rust), smoothstep(k, 0.955, 0.975) * smoothstep(up, -0.2, 0.2) * 0.8);
  }, { kind: ARMOR, marked: true, square: 0.62 }));
  // the plates of the chest and tail
  PLATES.forEach(([up, down, w], i) => {
    const a = LINE[i], b = LINE[i + 1], plate: Ring[] = [], M = 14;
    for (let r = 0; r <= M; r++) {
      const u = r / M, grow = r === M ? 0.95 : 0.95 + 0.05 * Math.sin(Math.min(1, u * 1.2) * Math.PI * 0.5), from = i ? lerp(Math.min(1.02, PLATES[i - 1][2] / w), 1, Math.min(1, 0.4 + u)) : 1, last = i === 9 ? 1 - 0.1 * u : 1;
      plate.push({ z: lerp(a[0] + 0.014, b[0] - 0.005, r === M ? 0.99 : u), y: lerp(a[1], b[1], u), up: up * grow * from * last, down: down * last, w: w * grow * from * last });
    }
    core.push(hull(plate, 48, (k, v, o, side) => {
      shade(v, o);
      const over = smoothstep(v, -0.35, 0);
      o.lerp(_c.setHex(0xa4a284), 0.3 * Math.exp(-(((k - 0.5) / 0.2) ** 2)) * over); // the light lies along each plate
      o.lerp(_c.setHex(C.blue), 0.5 * smoothstep(k, 0.62, 0.84) * (1 - smoothstep(k, 0.86, 0.92)) * over);
      o.lerp(_c.setHex(C.rust), smoothstep(k, 0.88, 0.94) * over);
      // short black dashes down the sides of some of them
      if (i > 3 && i % 2 === 0) o.lerp(_c.setHex(0x0e0c0a), 0.9 * (1 - smoothstep(Math.hypot((k - 0.45) / 0.2, (Math.abs(side) - 0.74) / 0.05) + (v < 0 ? 9 : 0), 0.6, 1)));
      o.multiplyScalar(1 - 0.5 * (1 - smoothstep(k, 0, 0.17)));
    }, { kind: ARMOR, square: 0.55 }));
  });

  // ---------------------------------------------------------------- the tail shield, keeled and spined, and its fan
  const [tz, ty] = LINE[10];
  core.push(loft({
    pts: [[0, ty, tz + 0.03], [0, ty - 0.004, tz - 0.02], [0, ty - 0.014, tz - 0.07], [0, ty - 0.024, tz - 0.115]], r: [[0.076, 0.034], [0.082, 0.032], [0.07, 0.022], [0.04, 0.009]], radial: 48, rings: 9, kind: ARMOR, ends: [1, 0.6], square: 0.8,
    bump: (u, x, y) => 1 + (y > 0 ? 0.16 * Math.pow(Math.max(0, Math.cos(x * 9.4)), 3) * smoothstep(u, 0.1, 0.4) * (1 - smoothstep(u, 0.9, 1)) : 0),
    paint: (u, x, y, o) => {
      lerpColor(C.teal, C.green, smoothstep(y, 0.2, 1) * 0.6, o);
      if (y > 0) o.lerp(_c.setHex(C.cream), 0.85 * (1 - smoothstep(Math.hypot((Math.abs(x) - 0.45) / 0.13, (u - 0.32) / 0.14), 0.6, 1)));
      o.lerp(_c.setHex(C.rust), smoothstep(u, 0.86, 0.97) * 0.85);
      if (y < -0.3) o.lerp(_c.setHex(C.belly), 0.6);
    },
  }));
  core.push(bristles([-0.034, -0.012, 0.012, 0.034].map((x) => ({ at: [x, ty - 0.024, tz - 0.128 + Math.abs(x) * 0.4] as V3, dir: [x * 4, -0.1, -1] as V3, len: 0.03 })), 0.0055, C.rust, C.cream, 0));
  const fringe: Bristle[] = [];
  /** a flat blade standing on `root`, pointing along `dir`, `len` long: dark, with a blue line and a fringe of red hair */
  const blade = (root: V3, dir: Vector3, len: number, wide: number, up: V3) => {
    const at = (u: number): V3 => [root[0] + dir.x * len * u, root[1] + dir.y * len * u, root[2] + dir.z * len * u], side = new Vector3().crossVectors(new Vector3(...up), dir).normalize(), H = 34;
    for (let i = 0; i < H; i++) {
      const g = lerp(-2.3, 2.3, i / (H - 1)), q = 0.56 + 0.4 * Math.cos(g), p = at(q), w = wide * Math.sin(g);
      fringe.push({ at: [p[0] + side.x * w, p[1] + side.y * w, p[2] + side.z * w], dir: [side.x * Math.sin(g) + dir.x * Math.cos(g) * 0.9 + dir.x * 0.5, side.y * Math.sin(g) + dir.y * Math.cos(g) + dir.y * 0.5, side.z * Math.sin(g) + dir.z * Math.cos(g) + dir.z * 0.5], len: 0.024 });
    }
    return loft({
      pts: [at(0), at(0.3), at(0.65), at(0.96)], r: [[wide * 0.35, 0.009], [wide * 0.85, 0.008], [wide, 0.006], [wide * 0.5, 0.004]], up, radial: 26, rings: 7, kind: ARMOR,
      paint: (u, x, _y, o) => {
        lerpColor(C.cream, C.navy, smoothstep(u, 0.1, 0.24), o);
        o.lerp(_c.setHex(C.bright), 0.8 * Math.exp(-(((Math.abs(x) - 0.62) / 0.13) ** 2)) * smoothstep(u, 0.2, 0.3) * (1 - smoothstep(u, 0.75, 0.9)));
        o.lerp(_c.setHex(C.red), Math.max(smoothstep(Math.abs(x), 0.86, 0.96), smoothstep(u, 0.93, 1)) * smoothstep(u, 0.2, 0.35));
      },
    });
  };
  for (const s of [1, -1] as const) {
    const root: V3 = [s * 0.088, ty - 0.012, tz - 0.012];
    core.push(loft({ pts: [[s * 0.066, ty - 0.004, tz + 0.02], root, [s * 0.103, ty - 0.022, tz - 0.05]], r: [[0.02, 0.018], [0.024, 0.017], [0.018, 0.012]], radial: 18, rings: 6, kind: ARMOR, paint: (u, _x, _y, o) => lerpColor(C.teal, 0xf4ecda, smoothstep(u, 0.2, 0.4), o) }));
    core.push(blade([s * 0.1, ty - 0.02, tz - 0.035], new Vector3(s * 0.42, -0.22, -0.88).normalize(), 0.135, 0.034, [0, 1, 0]));
    core.push(blade([s * 0.086, ty - 0.024, tz - 0.035], new Vector3(s * 0.08, -0.26, -0.96).normalize(), 0.112, 0.026, [0, 1, 0]));
  }

  // ---------------------------------------------------------------- the head: blue, with the eyes in their cups
  core.push(loft({ pts: [[0, 0.225, 0.375], [0, 0.24, 0.425], [0, 0.252, 0.455]], r: [[0.034, 0.028], [0.03, 0.026], [0.018, 0.018]], radial: 20, rings: 6, kind: ARMOR, paint: (u, x, y, o) => { lerpColor(C.head, C.bright, 0.5 + 0.5 * y, o); o.lerp(_c.setHex(C.cream), 0.5 * smoothstep(-y, 0.4, 0.9) + 0.25 * smoothstep(Math.sin(x * 14 + u * 9), 0.7, 0.9)); } }));
  core.push(blob([0, 0.263, 0.42], [0.016, 0.006, 0.03], C.bright, [-0.3, 0, 0], [12, 8])); // the little plate between the eyes
  for (const s of [1, -1] as const) {
    const root: V3 = [s * 0.013, 0.252, 0.44], eye = new Vector3(s * 0.052, 0.32, 0.463), way = new Vector3(eye.x - root[0], eye.y - root[1], eye.z - root[2]).normalize(), R = 0.0345;
    const back = (k: number): V3 => [eye.x - way.x * k, eye.y - way.y * k, eye.z - way.z * k];
    // the cup: a stalk that opens round the back of the eye
    const cup = loft({ pts: [root, back(0.046), back(0.024), back(0.006)], r: [0.0135, 0.015, 0.0315, 0.0362], radial: 26, rings: 6, kind: ARMOR, ends: [1, 0], up: [0, 0.2, 1], paint: (u, _x, _y, o) => { lerpColor(C.head, C.bright, smoothstep(u, 0.2, 0.9), o); o.lerp(_c.setHex(0x9ad8f0), smoothstep(u, 0.94, 1) * 0.7); } });
    const ball = blob([eye.x, eye.y, eye.z], [R, R * 1.06, R], (_x, y, _z, o) => lerpColor(C.eye, 0xd8b4c6, 0.35 + 0.35 * y, o), [0, 0, 0], [22, 18]), p = ball.getAttribute("position"), skin = new Float32Array(p.count * 4), t = s * 0.42;
    for (let i = 0; i < p.count; i++) {
      const x = (p.getX(i) - eye.x) / R, y = (p.getY(i) - eye.y) / R, z = (p.getZ(i) - eye.z) / R;
      skin.set([x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t), z, COMPOUND], i * 4); // the band slants down outward
    }
    ball.setAttribute("aSkin", new BufferAttribute(skin, 4));
    core.push(...joint([cup, ball], 7, root[1], root[2], root[0]));
  }

  // ---------------------------------------------------------------- the striking arms: folded, elbow forward, the club behind
  for (const s of [1, -1] as const) {
    const hip: V3 = [s * 0.034, 0.142, 0.262], elbow: V3 = [s * 0.066, 0.148, 0.425], wrist: V3 = [s * 0.071, 0.113, 0.435], heel: V3 = [s * 0.08, 0.087, 0.318];
    core.push(loft({
      pts: [hip, [s * 0.052, 0.14, 0.32], [s * 0.066, 0.146, 0.38], elbow], r: [[0.021, 0.024], [0.031, 0.034], [0.031, 0.035], [0.022, 0.025]], radial: 22, rings: 7, kind: ARMOR,
      paint: (u, x, y, o) => { blotched(x * 1.6 + 5 * s, y * 1.6, u * 6, o, _c); o.lerp(_c.setHex(C.cream), 0.25); },
    }));
    core.push(...joint([
      ...made([blob([s * 0.07, 0.133, 0.436], [0.026, 0.027, 0.024], (x, y, z, o) => { blotched(x * 2 + s, y * 2, z * 2 + 4, o, _c); o.lerp(_c.setHex(C.bright), 0.35 * smoothstep(y, 0.2, 0.8)); }, [0, 0, 0], [16, 12])], ARMOR),
      loft({
        pts: [wrist, [s * 0.076, 0.1, 0.385], heel], r: [[0.021, 0.0205], [0.0195, 0.019], [0.018, 0.019]], radial: 20, rings: 8, kind: ARMOR,
        paint: (u, x, y, o) => { blotched(x * 1.6, y * 1.6 + 8, u * 5 + 3 * s, o, _c); o.lerp(_c.setHex(C.blotch), 0.35 + 0.4 * smoothstep(u, 0.3, 0.9)); },
      }),
      // the club: a hard, swollen heel, orange-red with a white shine, and the finger folded forward from it
      ...made([blob([heel[0] + s * 0.004, heel[1] - 0.012, heel[2] - 0.006], [0.0265, 0.027, 0.03], (_x, y, z, o) => { lerpColor(C.club, C.red, smoothstep(z, -0.2, 0.8), o); o.lerp(_c.setHex(0xfbeee4), smoothstep(-y - z * 0.6, 0.35, 0.85)); }, [0.2, 0, 0], [20, 15])], ARMOR),
      loft({ pts: [[heel[0], heel[1] - 0.018, heel[2] + 0.006], [s * 0.077, 0.078, 0.365], [s * 0.07, 0.088, 0.412]], r: [0.014, 0.0095, 0.002], radial: 12, rings: 7, kind: ARMOR, paint: (u, _x, _y, o) => lerpColor(C.red, C.club, u, o) }),
    ], 8, elbow[1] - 0.004, elbow[2] + 0.008, s * 0.04));
  }
  // jaw feet: four pairs under the arms, red with white dots, each ending in a round little hand
  ([[0.36, 0.03, 0.42, 0.052], [0.32, 0.038, 0.385, 0.043], [0.28, 0.044, 0.34, 0.036]] as const).forEach(([z, x, front, y]) => {
    for (const s of [1, -1] as const) core.push(...joint([
      jointed([[s * 0.026, 0.145, z - 0.03], [s * (x + 0.016), 0.112, z + 0.02], [s * x, y + 0.022, front], [s * (x - 0.008), y, front - 0.012]], [0.0115, 0.0105, 0.0095, 0.007], { leg: C.red, knee: C.white, belly: C.deep }, { kind: ARMOR, thin: 0.49, radial: 11, rings: 5 }),
      ...made([blob([s * (x - 0.008), y - 0.004, front - 0.014], [0.0125, 0.0165, 0.0095], C.red, [0.3, 0, 0], [12, 9])], ARMOR, 0.49),
    ], 9, 0.145, z - 0.03, z * 40 + s));
  });

  const body = fuse(core);
  body.computeBoundingBox();
  const box = body.boundingBox!.clone();

  // ---------------------------------------------------------------- three pairs of hairy walking legs, and the paddles under the tail
  const limbs: BufferGeometry[] = [bristles(fringe, 0.0014, C.red, 0xd0402c, 0)];
  ([[0.13, 0.06], [0.084, 0.012], [0.036, -0.04]] as const).forEach(([z, foot], i) => {
    for (const s of [1, -1] as const) {
      const hip: V3 = [s * 0.05, 0.098, z], knee: V3 = [s * 0.118, 0.1, z + foot * 0.4], shin: V3 = [s * 0.158, 0.05, z + foot * 0.8], tip: V3 = [s * 0.184, 0.006, z + foot], hair: Bristle[] = [];
      for (let k = 0; k < 14; k++) {
        const u = k / 13, a = k * 2.4;
        hair.push({ at: [lerp(shin[0], tip[0], u), lerp(shin[1], tip[1] + 0.008, u), lerp(shin[2], tip[2], u)], dir: [Math.cos(a), 0.25, Math.sin(a)], len: 0.017 });
      }
      limbs.push(...joint([jointed([hip, knee, shin, tip], [0.0125, 0.0115, 0.0095, 0.0045], { leg: C.deep, knee: C.red, belly: C.red }, { kind: ARMOR, thin: 0.3, radial: 11, rings: 5 }), bristles(hair, 0.0012, C.red, 0xc04030, 0)], 1, hip[1], hip[2], ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.3));
    }
  });
  for (let i = 0; i < 5; i++) {
    const a = LINE[4 + i], b = LINE[5 + i], z = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2 - PLATES[4 + i][1] * 0.7;
    for (const s of [1, -1] as const) {
      const hair: Bristle[] = [], mid: V3 = [s * 0.062, y - 0.042, z - 0.022];
      for (let k = 0; k < 15; k++) {
        const g = lerp(-1.9, 1.9, k / 14), out = Math.sin(g), down = Math.cos(g);
        hair.push({ at: [mid[0] + out * 0.021, mid[1] - down * 0.02, mid[2] - down * 0.012], dir: [out, -down, -down * 0.6], len: 0.015 });
      }
      limbs.push(...joint([
        ...made([
          limb([s * 0.044, y + 0.012, z], [s * 0.058, y - 0.026, z - 0.012], 0.0125, 0.0105, C.teal, 6),
          blob(mid, [0.024, 0.027, 0.0045], (x, by, _z, o) => { lerpColor(C.deep, C.red, 0.3, o); o.lerp(_c.setHex(0x2c50d8), (1 - smoothstep(Math.abs(Math.hypot(x, by) - 0.72), 0.06, 0.16)) * smoothstep(by, -0.5, 0.2)); }, [0.5, s * 0.25, 0], [16, 12]),
        ], ARMOR),
        bristles(hair, 0.0013, C.deep, C.red, 0),
      ], 2, y + 0.008, z, -i * 0.7));
    }
  }

  // ---------------------------------------------------------------- the feelers, and the paddles beside the face
  const face: BufferGeometry[] = [];
  const banded = (u: number, o: Color) => {
    lerpColor(C.bright, C.yellow, smoothstep(u, 0.3, 0.42), o);
    o.lerp(_c.setHex(C.white), 0.85 * smoothstep(Math.cos(u * 19), 0.55, 0.85));
  };
  for (const s of [1, -1] as const) {
    // antennules: a jointed, banded stalk, then three red whips
    const end: V3 = [s * 0.128, 0.262, 0.532];
    face.push(loft({ pts: [[s * 0.018, 0.238, 0.44], [s * 0.05, 0.246, 0.472], [s * 0.09, 0.256, 0.505], end], r: [0.0125, 0.0105, 0.0088, 0.0068], radial: 14, rings: 9, kind: ARMOR, paint: (u, _x, _y, o) => banded(u, o), bump: (u) => 1 + 0.1 * Math.cos(u * 19) }));
    face.push(
      feeler([end, [s * 0.18, 0.285, 0.6], [s * 0.26, 0.31, 0.68], [s * 0.35, 0.315, 0.74]], 0.0046, 0.0011, C.whip, s, { rings: 7 }),
      feeler([end, [s * 0.185, 0.264, 0.585], [s * 0.27, 0.262, 0.64], [s * 0.36, 0.24, 0.67]], 0.0044, 0.0011, C.whip, s + 0.7, { rings: 7 }),
      feeler([end, [s * 0.17, 0.28, 0.61], [s * 0.22, 0.3, 0.7], [s * 0.27, 0.29, 0.78]], 0.0042, 0.0011, C.whip, s + 1.5, { rings: 7 }),
    );
    // antennae: a shorter banded stalk with one whip that hangs
    const root: V3 = [s * 0.05, 0.192, 0.452];
    face.push(loft({ pts: [[s * 0.03, 0.218, 0.41], root, [s * 0.066, 0.176, 0.495]], r: [0.013, 0.0098, 0.0066], radial: 12, rings: 8, kind: ARMOR, paint: (u, _x, _y, o) => { lerpColor(C.cream, C.yellow, u, o); o.lerp(_c.setHex(C.white), smoothstep(Math.cos(u * 22), 0.4, 0.8) * 0.8); } }));
    face.push(feeler([[s * 0.0655, 0.177, 0.492], [s * 0.088, 0.13, 0.555], [s * 0.13, 0.085, 0.6], [s * 0.19, 0.06, 0.61]], 0.0046, 0.0011, C.whip, s + 2.2, { rings: 7 }));
    // the paddle: an oval blade on a blue and white arm, held down and out, facing forward
    const top = new Vector3(s * 0.088, 0.196, 0.408), low = new Vector3(s * 0.148, 0.075, 0.42), way = low.clone().sub(top), L = way.length(), hair: Bristle[] = [];
    way.normalize();
    const front = new Vector3(s * 0.45, 0.12, 0.88), cross = new Vector3().crossVectors(front, way).normalize(), W = 0.04;
    const on = (u: number): V3 => [top.x + way.x * L * u, top.y + way.y * L * u, top.z + way.z * L * u];
    face.push(limb([s * 0.034, 0.214, 0.405], [s * 0.088, 0.198, 0.409], 0.014, 0.011, (_x, y, _z, o) => lerpColor(C.head, C.cream, smoothstep(y, -0.2, 0.3), o), 9));
    face.push(loft({
      pts: [on(-0.02), on(0.3), on(0.66), on(1)], r: [[W * 0.4, 0.008], [W * 0.92, 0.0075], [W, 0.006], [W * 0.55, 0.004]], up: [front.x, front.y, front.z], radial: 44, rings: 12, kind: ARMOR, thin: 0.49,
      paint: (u, x, _y, o) => {
        const edge = Math.max(Math.abs(x), smoothstep(u, 0.8, 1.04));
        lerpColor(0x8a9a12, 0x44560e, smoothstep(x * s, -0.6, 0.7), o);
        o.lerp(_c.setHex(0x080806), smoothstep(u - 0.12 * x * x, 0.52, 0.68));
        o.lerp(_c.setHex(0xe08a1c), smoothstep(edge, 0.74, 0.79));
        o.lerp(_c.setHex(C.red), smoothstep(edge, 0.82, 0.88));
        o.lerp(_c.setHex(C.cream), 0.8 * (1 - smoothstep(u, 0, 0.1)));
      },
    }));
    for (let i = 0; i < 64; i++) {
      const g = lerp(-2.5, 2.5, i / 63), q = 0.6 + 0.46 * Math.cos(g), p = on(q), w = W * Math.sin(g) * 0.98;
      hair.push({ at: [p[0] + cross.x * w, p[1] + cross.y * w, p[2] + cross.z * w], dir: [cross.x * Math.sin(g) + way.x * (Math.cos(g) + 0.3), cross.y * Math.sin(g) + way.y * (Math.cos(g) + 0.3), cross.z * Math.sin(g) + way.z * (Math.cos(g) + 0.3)], len: 0.022 });
    }
    face.push(bristles(hair, 0.0013, C.red, 0xc8402c, 0));
  }
  made(face, ARMOR);
  return { body: fuse([body, ...limbs, ...face]), core: box, hip: [0, 0.098, 0.08], strike: 2.2, mark: C.patch, pattern: [PATTERN.leopard, 30] };
}
