// Dwarf crayfish (Cambarellus), lifelike: a long shell with a neck furrow and a spined beak, a broad tail of pointed plates
// that ends in a wide fan, slim claws held out in front, four pairs of walking legs (the first two with tiny pincers of
// their own) and feelers as long as the body. Four colors, with two dark rails down each side or marbled all over.
//   +Z = forward, +Y = up, +X = the animal's right; the beak's tip to the end of the tail is about 1.1.
import { BufferAttribute, BufferGeometry, Color, MathUtils } from "three";
import { blob, eggCluster, joint, lerpColor, limb, pair, tube, type V3 } from "./kit";
import type { CritterParts } from "./index";
import { hull, jointed, loft, through, type Ring } from "./loft";
import { CHITIN, CRUST, PATTERN, WET_EYE, fuse, made } from "./skin";

const { clamp, lerp, smoothstep } = MathUtils;

interface Look {
  body: number;
  back: number;
  belly: number;
  claw: number;
  leg: number;
  mark: number;
  edge: number;
}
const LOOKS: Record<string, Look> = {
  orange: { body: 0xe07424, back: 0xc85a14, belly: 0xf0b478, claw: 0xe88434, leg: 0xec9a50, mark: 0x9a3408, edge: 0xf6c890 },
  brown: { body: 0x94744c, back: 0x745634, belly: 0xc4a880, claw: 0xa08058, leg: 0xb0946c, mark: 0x43301c, edge: 0xd0b890 },
  chocolate: { body: 0x54362a, back: 0x3a241a, belly: 0x8c6a54, claw: 0x644436, leg: 0x7a5a48, mark: 0x1c0f0a, edge: 0x9a7a64 },
  blue: { body: 0x3c68b0, back: 0x274c8c, belly: 0x8eacd8, claw: 0x4c7cc4, leg: 0x6c94cc, mark: 0x14264e, edge: 0xa8c4e8 },
};

/** the carapace from the beak's root back: [z, y, up, down, half width] */
const SHELL = [
  [0.4, 0.152, 0.012, 0.012, 0.014], [0.393, 0.15, 0.03, 0.03, 0.036], [0.372, 0.146, 0.044, 0.046, 0.053], [0.33, 0.141, 0.056, 0.058, 0.066], [0.26, 0.136, 0.066, 0.068, 0.078],
  [0.18, 0.133, 0.073, 0.074, 0.088], [0.1, 0.131, 0.077, 0.076, 0.095], [0.03, 0.13, 0.077, 0.074, 0.096], [-0.015, 0.13, 0.073, 0.068, 0.091], [-0.034, 0.13, 0.066, 0.06, 0.083],
];
/** the middle of the tail: [z, y] */
const TAIL: [number, number][] = [[-0.01, 0.13], [-0.085, 0.132], [-0.165, 0.13], [-0.242, 0.125], [-0.315, 0.118], [-0.38, 0.109], [-0.448, 0.096]];
/** each tail plate's reach up, down and sideways */
const PLATES: V3[] = [[0.066, 0.05, 0.08], [0.069, 0.07, 0.09], [0.068, 0.07, 0.089], [0.063, 0.066, 0.084], [0.056, 0.058, 0.076], [0.048, 0.04, 0.064]];

export function buildCrayfish(variant: string): CritterParts {
  const [color, pattern] = variant.split("-"), C = LOOKS[color] ?? LOOKS.brown, _c = new Color();
  const shade = (up: number, o: Color) => {
    if (up > 0) lerpColor(C.body, C.back, smoothstep(up, 0.2, 1) * 0.85, o);
    else lerpColor(C.body, C.belly, smoothstep(-up, 0.15, 0.9) * 0.85, o);
  };

  // ---------------------------------------------------------------- the shell, with the furrow that marks off the head
  const core: BufferGeometry[] = [], rings: Ring[] = [], N = 44;
  for (let i = 0; i <= N; i++) {
    const [z, y, up, down, w] = [0, 1, 2, 3, 4].map((k) => through(SHELL.map((r) => r[k]), i / N));
    rings.push({ z, y, up, down, w });
  }
  /** how deep in the neck furrow a point is: it crosses the back well behind the eyes and runs forward down the sides */
  const furrow = (k: number, up: number) => Math.exp(-(((k - 0.66 + 0.13 * (1 - up)) / 0.022) ** 2)) * smoothstep(up, -0.55, -0.1);
  /** two fine lines close together down the back behind it */
  const seam = (k: number, up: number, side: number) => Math.exp(-(((Math.abs(side) - 0.17) / 0.05) ** 2)) * smoothstep(k, 0.67, 0.7) * smoothstep(up, 0.5, 0.8);
  core.push(hull(rings, 44, (k, up, o, side) => {
    shade(up, o);
    o.multiplyScalar(1 - 0.5 * furrow(k, up) - 0.22 * seam(k, up, side) - 0.3 * smoothstep(k, 0.94, 1));
  }, { kind: CRUST, thin: 0.4, marked: true, bump: (k, up, side) => 1 - 0.085 * furrow(k, up) - 0.02 * seam(k, up, side) + 0.02 * smoothstep(-up, -0.2, 0.3) * smoothstep(k, 0.6, 0.8) }));
  // the beak: flat, hollowed along the middle, with raised edges that end in spines
  core.push(loft({
    pts: [[0, 0.196, 0.31], [0, 0.198, 0.38], [0, 0.196, 0.44], [0, 0.196, 0.482], [0, 0.202, 0.525]], r: [[0.03, 0.01], [0.031, 0.012], [0.024, 0.01], [0.012, 0.007], [0.002, 0.002]], radial: 16, rings: 4, kind: CRUST, thin: 0.3,
    paint: (_u, x, y, o) => lerpColor(C.back, C.edge, smoothstep(Math.abs(x), 0.6, 1) * 0.35 - (y > 0.6 ? 0.1 : 0), o),
    bump: (u, x, y) => (y > 0 ? 1 - 0.5 * (1 - Math.abs(x)) * (1 - u) : 1),
  }));
  core.push(...made(pair((s) => limb([s * 0.021, 0.197, 0.44], [s * 0.028, 0.203, 0.478], 0.006, 0.0008, C.edge, 5)), CRUST, 0.2));
  // eyes, and the feelers' heavy roots with their flat scales
  core.push(...made(pair((s) => [
    limb([s * 0.026, 0.172, 0.37], [s * 0.046, 0.183, 0.41], 0.014, 0.016, C.body, 7),
    limb([s * 0.028, 0.142, 0.375], [s * 0.044, 0.142, 0.435], 0.017, 0.013, C.claw, 7),
    limb([s * 0.012, 0.16, 0.38], [s * 0.016, 0.163, 0.44], 0.0095, 0.007, C.claw, 6),
    blob([s * 0.062, 0.15, 0.435], [0.017, 0.006, 0.05], (x, _y, z, o) => lerpColor(C.body, C.edge, 0.2 + 0.6 * Math.max(Math.abs(x), z), o), [0.05, s * 0.2, s * 0.2], [10, 6]),
    // jaw feet under the mouth
    ...tube([[s * 0.03, 0.085, 0.3], [s * 0.034, 0.075, 0.37], [s * 0.024, 0.088, 0.425], [s * 0.016, 0.11, 0.43]], 0.013, 0.006, C.leg, 5),
  ]), CRUST, 0.2));
  core.push(...made(pair((s) => blob([s * 0.052, 0.187, 0.421], [0.0195, 0.0185, 0.0195], 0x0b0908, [0, 0, 0], [12, 9])), WET_EYE));

  // ---------------------------------------------------------------- the tail: six plates, each with a pointed flap at the side
  const tail: BufferGeometry[] = [];
  PLATES.forEach(([up, down, w], i) => {
    const a = TAIL[i], b = TAIL[i + 1], plate: Ring[] = [], M = 9;
    for (let r = 0; r <= M; r++) {
      const u = r / M, grow = r === M ? 0.94 : 0.94 + 0.06 * Math.sin(Math.min(1, u * 1.2) * Math.PI * 0.5);
      const flap = 0.55 + 0.45 * Math.pow(Math.sin(Math.PI * clamp(0.1 + u * 0.72, 0, 1)), 0.7), from = i ? lerp(Math.min(1.02, PLATES[i - 1][2] / w), 1, Math.min(1, 0.4 + u)) : 1, last = i === 5 ? 1 - 0.18 * u : 1;
      plate.push({ z: lerp(a[0] + 0.016, b[0] - 0.007, r === M ? 0.985 : u), y: lerp(a[1], b[1], u), up: up * grow * from * last, down: down * flap * last, w: w * grow * from * last });
    }
    tail.push(hull(plate, 28, (k, v, o) => {
      shade(v, o);
      o.lerp(_c.setHex(C.edge), smoothstep(k, 0.82, 0.95) * 0.3 + smoothstep(-v, 0.55, 0.85) * 0.2);
      o.multiplyScalar(1 - 0.42 * (1 - smoothstep(k, 0, 0.2)));
    }, { kind: CRUST, thin: 0.35, marked: true, square: 0.6 }));
  });
  // the fan: a broad middle blade and two each side, ribbed, fringed with fine hair
  const [fz, fy] = TAIL[6];
  const blade = (x: number, len: number, wide: number, yaw: number, y: number) => {
    const g = blob([0, 0, -len * 0.46], [wide, 0.0075, len * 0.54], (bx, _y, bz, o) => {
      lerpColor(C.body, C.back, 0.4, o);
      if (Math.abs(bx) < 0.1) o.lerp(_c.setHex(C.edge), 0.4); // its rib
      o.lerp(_c.setHex(C.mark), 0.45 * smoothstep(Math.sin((bz + 1) * 5 + Math.abs(bx) * 2), 0.4, 0.9));
      o.lerp(_c.setHex(C.edge), smoothstep(Math.max(-bz, Math.abs(bx) * 0.9), 0.8, 0.98) * 0.85);
    }, [0, 0, 0], [16, 7]);
    return g.rotateY(yaw).rotateX(-0.12).translate(x, fy + y, fz + 0.02);
  };
  tail.push(...made([...pair((s) => [blade(s * 0.038, 0.142, 0.043, -s * 0.78, -0.007), blade(s * 0.026, 0.158, 0.043, -s * 0.38, -0.004)]), blade(0, 0.158, 0.04, 0, 0.002)], CRUST, 0.25));
  /** the tail lifts and flicks from where it meets the shell (joint kind 6), bending evenly along its length */
  const ty = TAIL[0][1], tz = 0.0, flick = (parts: BufferGeometry[]) => {
    for (const g of joint(parts, 6, ty, tz)) {
      const p = g.getAttribute("position"), j = g.getAttribute("aJ") as BufferAttribute;
      for (let i = 0; i < p.count; i++) j.setZ(i, smoothstep(tz - p.getZ(i), 0.02, 0.5));
    }
    return parts;
  };
  core.push(...flick(tail));
  // the breastplate between the legs
  core.push(...made([blob([0, 0.068, 0.17], [0.045, 0.022, 0.2], C.belly, [0, 0, 0], [12, 8])], CRUST, 0.2));

  const body = fuse(core);
  body.computeBoundingBox();
  const box = body.boundingBox!.clone();

  // ---------------------------------------------------------------- claws: long, slim hands, the inner finger on top
  const limbs: BufferGeometry[] = [], sy = 0.1, sz = 0.3;
  for (const s of [1, -1] as const) {
    const at = (x: number, y: number, z: number): V3 => [s * x, y, z];
    limbs.push(...joint([
      jointed([at(0.05, sy, sz), at(0.112, 0.108, 0.395), at(0.128, 0.13, 0.485), at(0.124, 0.137, 0.53)], [0.017, [0.02, 0.023], [0.026, 0.024], [0.021, 0.02]], { leg: C.claw, knee: C.edge, belly: C.belly }, { kind: CRUST, thin: 0.5, up: [0, 1, 0], rings: 6, marked: true }),
      loft({
        pts: [at(0.126, 0.135, 0.51), at(0.127, 0.14, 0.56), at(0.126, 0.144, 0.63), at(0.127, 0.144, 0.69), at(0.121, 0.143, 0.75), at(0.105, 0.143, 0.8)], r: [[0.016, 0.016], [0.031, 0.024], [0.035, 0.027], [0.02, 0.019], [0.012, 0.0125], [0.003, 0.0035]], radial: 18, rings: 5, kind: CRUST, thin: 0.5, marked: true,
        paint: (u, _x, y, o) => {
          lerpColor(C.claw, y > 0 ? C.back : C.belly, Math.abs(y) * 0.5, o);
          o.lerp(_c.setHex(C.mark), smoothstep(u, 0.8, 1) * 0.45);
        },
      }),
    ], 4, sy, sz, s));
    const by = 0.15, bz = 0.655;
    limbs.push(...joint([loft({
      pts: [at(0.106, by, bz), at(0.099, 0.153, 0.7), at(0.097, 0.15, 0.75), at(0.1, 0.145, 0.797)], r: [[0.015, 0.016], [0.0125, 0.014], [0.0095, 0.0105], [0.003, 0.0035]], radial: 12, rings: 5, kind: CRUST, thin: 0.5,
      paint: (u, _x, y, o) => {
        lerpColor(C.claw, C.back, y > 0 ? y * 0.5 : 0, o);
        o.lerp(_c.setHex(C.mark), smoothstep(u, 0.6, 1) * 0.45);
      },
    })], 5, by, bz, s * 1.3 + 0.7));
  }

  // ---------------------------------------------------------------- walking legs
  const look = { leg: C.leg, knee: C.edge, belly: C.belly, tip: C.mark };
  ([[0.235, 0.09, 0.13], [0.17, 0.035, 0.04], [0.105, -0.015, -0.055], [0.045, -0.06, -0.15]] as const).forEach(([z, knee, foot], i) => {
    for (const s of [1, -1] as const) {
      const hip: V3 = [s * 0.05, 0.088, z], tip: V3 = [s * 0.222, 0.006, z + foot];
      const leg = [jointed([hip, [s * 0.128, 0.142, z + knee * 0.7], [s * 0.178, 0.09, z + lerp(knee, foot, 0.5)], tip], [0.0135, 0.0125, 0.0095, i < 2 ? 0.0055 : 0.002], look, { kind: CHITIN, thin: 0.4, rings: 5, radial: 10 })];
      // the first two pairs end in pincers
      if (i < 2) leg.push(...made([-1, 1].map((k) => limb([tip[0] + k * 0.003, tip[1] + 0.012, tip[2]], [tip[0] + s * 0.006 + k * 0.004, 0.002, tip[2] + 0.012], 0.0045, 0.001, C.edge, 5)), CHITIN, 0.4));
      limbs.push(...joint(leg, 1, hip[1], hip[2], ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.25));
    }
  });
  // paddles under the tail
  for (let i = 0; i < 4; i++) {
    const z = (TAIL[i][0] + TAIL[i + 1][0]) / 2, y = (TAIL[i][1] + TAIL[i + 1][1]) / 2 - PLATES[i][1] * 0.45;
    for (const s of [1, -1] as const) limbs.push(...joint(made([limb([s * 0.034, y, z], [s * 0.042, y - 0.034, z - 0.012], 0.008, 0.0055, C.belly, 5), blob([s * 0.043, y - 0.05, z - 0.02], [0.0095, 0.022, 0.0035], C.edge, [0.5, s * 0.3, 0], [8, 6])], CHITIN, 0.8), 2, y, z, -i * 0.7));
  }
  // feelers: a long pair sweeping out and back, and two short forked ones
  const ant: BufferGeometry[] = [];
  for (const s of [1, -1] as const) {
    ant.push(
      ...tube([[s * 0.042, 0.142, 0.42], [s * 0.07, 0.155, 0.53], [s * 0.17, 0.2, 0.66], [s * 0.34, 0.225, 0.68], [s * 0.5, 0.2, 0.54], [s * 0.62, 0.15, 0.32]], 0.0085, 0.0014, C.claw, 6),
      ...tube([[s * 0.016, 0.163, 0.435], [s * 0.028, 0.18, 0.52], [s * 0.05, 0.2, 0.6]], 0.0048, 0.0012, C.edge, 4),
      ...tube([[s * 0.016, 0.163, 0.435], [s * 0.022, 0.17, 0.52], [s * 0.025, 0.165, 0.59]], 0.0045, 0.0012, C.edge, 4),
    );
  }
  joint(made(ant, CHITIN, 0.8), 3, 0.142, 0.42);

  // a berried female's eggs under the tail plates, riding along with the tail
  const berry = fuse(flick(eggCluster([0, 1, 2, 3].flatMap((i) => {
    const z = (TAIL[i][0] + TAIL[i + 1][0]) / 2, y = (TAIL[i][1] + TAIL[i + 1][1]) / 2 - PLATES[i][1] * 0.62, k = 1 - i * 0.1;
    return [{ at: [0, y, z + 0.014] as V3, spread: 0.055 * k, n: 5 }, { at: [0, y - 0.016, z - 0.02] as V3, spread: 0.045 * k, n: 4 }];
  }), 0.017)));
  return { body: fuse([body, ...limbs, ...ant]), core: box, hip: [0, 0.12, 0.1], claw: [sy, sz, 0.2, 0.7], berry, mark: C.mark, pattern: pattern === "marbled" ? [PATTERN.marble, 13] : [PATTERN.rails, 1] };
}
