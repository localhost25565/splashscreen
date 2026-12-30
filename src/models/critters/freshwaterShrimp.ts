// Freshwater shrimp, lifelike. One builder, shaped by each kind's own measurements: the cherry shrimp (Neocaridina davidi)
// in its four colors, the banded crystal shrimp, the glass-clear ghost shrimp with its insides showing, the amano with
// rows of dots, and the two big filter feeders, the bamboo and the vampire shrimp, which hold fans of hair into the current.
// All have a smooth carapace with a toothed beak, a humped tail of six plates that overlap like tiles (the second lies
// over its neighbors), a fan of five blades at its end, stalked eyes, two pairs of claws, three pairs of walking legs, a
// row of swimming paddles, and feelers.
//   +Z = forward, +Y = up, +X = the animal's right; the beak's tip to the end of the tail is about 1.1.
import { BufferGeometry, Color, MathUtils } from "three";
import type { SpeciesId } from "#config";
import { blob, eggCluster, joint, lerpColor, limb, pair, tube, valueNoise, type V3 } from "./kit";
import type { CritterParts } from "./index";
import { hairFan, hull, jointed, knob, loft, type HullOptions, type Ring } from "./loft";
import { CHITIN, CLEAR, CRUST, PATTERN, WET_EYE, fuse, made } from "./skin";

const { clamp, lerp, smoothstep } = MathUtils;

interface Look {
  body: number;
  back: number;
  belly: number;
  leg: number;
  /** joints and the edge of the tail fan, where the shell is clearest */
  clear: number;
  /** a pale line down the middle of the back */
  line?: number;
  /** the color of its markings, which ones, and how fine they are */
  mark?: number;
  pattern?: [number, number];
  /** the marking color also runs along the beak and round the leg joints */
  marked?: boolean;
  /** the dish of hairs in a filter feeder's hands: at the root and at the tip */
  hair?: [number, number];
}

/** how it is put together */
interface Shape {
  /** carapace, from the front back: [z, y, up, down, half width] */
  head: [number, number, number, number, number][];
  /** the line of the back's middle: [z, y] from the back of the carapace to the tail fan */
  spine: [number, number][];
  /** each tail plate's reach up, down and sideways */
  plates: V3[];
  /** tail blades, against the cherry shrimp's: how long, how wide */
  fan: [number, number];
  /** the beak: where its tip is (z), how long, the tip's height and how much higher the root is; how deep, how it sags */
  beak: { z: number; len: number; y: number; rise: number; tall: number; tooth: number; teeth: number; sag: number; wide?: number; under?: boolean };
  /** where the face sits (z, y) and how big it is: eyes, mouth parts and the feelers' roots, against the cherry shrimp's */
  face: [number, number, number];
  eye: number;
  /** walking legs: where each starts (z), how far the knee and the foot lie ahead, how thick */
  legs: [number, number, number, number][];
  /** how far out the hip, knee, shin and foot are; how high the hip, knee and shin are */
  stance: { out: [number, number, number, number]; up: [number, number, number]; r: [number, number, number, number]; heavy?: boolean };
  claws: "pick" | "long" | "fans";
  feelers: number;
  /** what the shell is made of, and how see-through it is */
  shell: number;
  solid?: number;
  /** ridges along the carapace (vampire) */
  bump?: HullOptions["bump"];
}

const CHERRY: Shape = {
  head: [
    [0.372, 0.236, 0.01, 0.01, 0.01], [0.366, 0.235, 0.028, 0.024, 0.024], [0.35, 0.232, 0.042, 0.038, 0.034], [0.32, 0.226, 0.057, 0.055, 0.046], [0.27, 0.219, 0.071, 0.071, 0.058],
    [0.21, 0.213, 0.08, 0.082, 0.066], [0.14, 0.21, 0.085, 0.09, 0.071], [0.07, 0.21, 0.086, 0.092, 0.072], [0.01, 0.212, 0.084, 0.087, 0.07], [-0.018, 0.213, 0.08, 0.077, 0.067], [-0.026, 0.214, 0.072, 0.066, 0.06],
  ],
  spine: [[0, 0.212], [-0.08, 0.222], [-0.17, 0.226], [-0.255, 0.214], [-0.325, 0.19], [-0.385, 0.162], [-0.475, 0.12]],
  plates: [[0.074, 0.076, 0.062], [0.078, 0.102, 0.064], [0.075, 0.088, 0.058], [0.063, 0.071, 0.05], [0.052, 0.056, 0.042], [0.041, 0.038, 0.032]],
  fan: [1, 1],
  beak: { z: 0.51, len: 0.24, y: 0.268, rise: 0.014, tall: 0.012, tooth: 0.006, teeth: 11, sag: 0.004 },
  face: [0.35, 0.232, 1],
  eye: 1,
  legs: [[0.17, 0.048, 0.085, 1], [0.105, 0.03, 0.012, 1], [0.04, 0.002, -0.07, 1]],
  stance: { out: [0.036, 0.088, 0.125, 0.142], up: [0.142, 0.128, 0.066], r: [0.0092, 0.0072, 0.005, 0.0016] },
  claws: "pick",
  feelers: 1,
  shell: CHITIN,
};

/** slim, with a steep hump and a long beak that turns up; everything inside shows through */
const GHOST: Shape = {
  head: [
    [0.352, 0.236, 0.008, 0.008, 0.008], [0.346, 0.235, 0.022, 0.02, 0.018], [0.33, 0.232, 0.034, 0.033, 0.027], [0.3, 0.226, 0.047, 0.05, 0.037], [0.25, 0.219, 0.058, 0.064, 0.046],
    [0.19, 0.214, 0.066, 0.074, 0.052], [0.12, 0.213, 0.071, 0.08, 0.055], [0.05, 0.216, 0.073, 0.082, 0.056], [-0.01, 0.221, 0.071, 0.076, 0.055], [-0.036, 0.223, 0.067, 0.067, 0.052], [-0.044, 0.224, 0.06, 0.057, 0.046],
  ],
  spine: [[-0.018, 0.221], [-0.1, 0.24], [-0.19, 0.249], [-0.278, 0.232], [-0.342, 0.194], [-0.398, 0.153], [-0.492, 0.106]],
  plates: [[0.063, 0.066, 0.05], [0.067, 0.09, 0.053], [0.067, 0.079, 0.049], [0.055, 0.06, 0.041], [0.044, 0.047, 0.034], [0.034, 0.032, 0.026]],
  fan: [1.05, 0.85],
  beak: { z: 0.6, len: 0.33, y: 0.322, rise: -0.058, tall: 0.012, tooth: 0.007, teeth: 9, sag: 0.02, under: true },
  face: [0.33, 0.234, 0.95],
  eye: 1.12,
  legs: [[0.16, 0.055, 0.1, 0.8], [0.095, 0.03, 0.01, 0.8], [0.03, -0.005, -0.095, 0.8]],
  stance: { out: [0.03, 0.086, 0.13, 0.152], up: [0.146, 0.136, 0.07], r: [0.0085, 0.0065, 0.0045, 0.0014] },
  claws: "long",
  feelers: 1.3,
  shell: CLEAR,
  solid: 0.1,
};

/** sturdier than the cherry shrimp, with a deep tail and a straight beak */
const AMANO: Shape = {
  head: [
    [0.366, 0.24, 0.01, 0.01, 0.01], [0.36, 0.239, 0.028, 0.026, 0.024], [0.343, 0.235, 0.044, 0.042, 0.035], [0.31, 0.229, 0.06, 0.06, 0.049], [0.26, 0.222, 0.075, 0.078, 0.062],
    [0.2, 0.217, 0.085, 0.091, 0.071], [0.13, 0.215, 0.09, 0.1, 0.077], [0.06, 0.216, 0.091, 0.102, 0.078], [0, 0.219, 0.088, 0.096, 0.076], [-0.028, 0.22, 0.083, 0.085, 0.072], [-0.036, 0.221, 0.075, 0.073, 0.065],
  ],
  spine: [[-0.01, 0.219], [-0.092, 0.23], [-0.182, 0.234], [-0.268, 0.22], [-0.338, 0.192], [-0.398, 0.161], [-0.49, 0.118]],
  plates: [[0.079, 0.084, 0.069], [0.083, 0.112, 0.071], [0.08, 0.096, 0.064], [0.067, 0.077, 0.054], [0.054, 0.059, 0.044], [0.042, 0.039, 0.033]],
  fan: [1, 1],
  beak: { z: 0.515, len: 0.25, y: 0.27, rise: 0.02, tall: 0.011, tooth: 0.0042, teeth: 17, sag: 0.006, under: true },
  face: [0.343, 0.235, 0.96],
  eye: 0.95,
  legs: [[0.165, 0.05, 0.09, 1.05], [0.1, 0.03, 0.012, 1.05], [0.035, 0, -0.08, 1.05]],
  stance: { out: [0.038, 0.095, 0.134, 0.152], up: [0.14, 0.13, 0.066], r: [0.0092, 0.0072, 0.005, 0.0016] },
  claws: "pick",
  feelers: 1.1,
  shell: CLEAR,
  solid: 0.5,
};

/** a thick, long-tailed filter feeder on sturdy legs */
const BAMBOO: Shape = {
  head: [
    [0.372, 0.222, 0.014, 0.014, 0.014], [0.366, 0.221, 0.036, 0.034, 0.034], [0.348, 0.218, 0.054, 0.054, 0.05], [0.31, 0.213, 0.07, 0.074, 0.066], [0.255, 0.208, 0.083, 0.09, 0.08],
    [0.19, 0.205, 0.092, 0.101, 0.089], [0.12, 0.204, 0.096, 0.107, 0.094], [0.055, 0.205, 0.097, 0.107, 0.094], [0.005, 0.207, 0.094, 0.1, 0.091], [-0.02, 0.208, 0.088, 0.09, 0.086], [-0.028, 0.209, 0.079, 0.078, 0.078],
  ],
  spine: [[0, 0.207], [-0.085, 0.213], [-0.18, 0.213], [-0.27, 0.2], [-0.345, 0.177], [-0.41, 0.15], [-0.5, 0.112]],
  plates: [[0.084, 0.086, 0.08], [0.088, 0.11, 0.083], [0.086, 0.1, 0.078], [0.076, 0.086, 0.07], [0.065, 0.07, 0.06], [0.053, 0.05, 0.047]],
  fan: [1.02, 1.25],
  beak: { z: 0.462, len: 0.19, y: 0.248, rise: 0.026, tall: 0.008, tooth: 0.0015, teeth: 14, sag: -0.004, wide: 0.02 },
  face: [0.343, 0.214, 0.98],
  eye: 0.8,
  legs: [[0.17, 0.05, 0.1, 1.45], [0.1, 0.03, 0.02, 1.12], [0.03, 0, -0.085, 1.05]],
  stance: { out: [0.05, 0.12, 0.16, 0.178], up: [0.128, 0.132, 0.064], r: [0.0135, 0.0115, 0.0085, 0.003], heavy: true },
  claws: "fans",
  feelers: 0.72,
  shell: CHITIN,
};

/** the biggest: a barrel of a shrimp with a ridged, pitted shell and thick, warty legs */
const VAMPIRE: Shape = {
  head: [
    [0.392, 0.225, 0.016, 0.016, 0.018], [0.385, 0.224, 0.042, 0.04, 0.044], [0.365, 0.221, 0.064, 0.063, 0.064], [0.325, 0.217, 0.086, 0.088, 0.085], [0.265, 0.214, 0.103, 0.108, 0.102],
    [0.195, 0.212, 0.115, 0.121, 0.114], [0.12, 0.211, 0.12, 0.127, 0.12], [0.05, 0.212, 0.12, 0.126, 0.119], [0, 0.213, 0.115, 0.118, 0.114], [-0.026, 0.214, 0.107, 0.106, 0.107], [-0.036, 0.215, 0.097, 0.093, 0.097],
  ],
  spine: [[-0.006, 0.213], [-0.092, 0.216], [-0.185, 0.213], [-0.274, 0.199], [-0.35, 0.177], [-0.416, 0.151], [-0.505, 0.114]],
  plates: [[0.101, 0.1, 0.099], [0.105, 0.122, 0.102], [0.102, 0.112, 0.096], [0.09, 0.098, 0.085], [0.077, 0.08, 0.072], [0.062, 0.057, 0.056]],
  fan: [1, 1.4],
  beak: { z: 0.478, len: 0.2, y: 0.258, rise: 0.034, tall: 0.01, tooth: 0, teeth: 1, sag: -0.006, wide: 0.026 },
  face: [0.357, 0.214, 1.02],
  eye: 0.78,
  legs: [[0.17, 0.07, 0.13, 2.1], [0.09, 0.03, 0.02, 1.5], [0.015, -0.01, -0.1, 1.35]],
  stance: { out: [0.062, 0.148, 0.19, 0.204], up: [0.12, 0.136, 0.066], r: [0.0165, 0.0155, 0.012, 0.0045], heavy: true },
  claws: "fans",
  feelers: 0.6,
  shell: CRUST,
  solid: 0.7,
  // keels run back along the carapace
  bump: (k, up, side) => 1 + 0.028 * smoothstep(k, 0.12, 0.4) * (1 - smoothstep(k, 0.72, 0.95)) * Math.max(0, Math.cos(Math.atan2(Math.abs(side), up) * 9)) * smoothstep(up, -0.5, 0.1),
};

interface Kind {
  shape: Shape;
  look: Look;
}
const cherry = (look: Look): Kind => ({ shape: CHERRY, look });
const KINDS: Record<string, Kind> = {
  red: cherry({ body: 0xb81a10, back: 0x8e0f0a, belly: 0xd0503a, leg: 0xc03424, clear: 0xe8a890 }),
  orange: cherry({ body: 0xe06c10, back: 0xc25408, belly: 0xf2a04c, leg: 0xe88830, clear: 0xf8d0a0 }),
  yellow: cherry({ body: 0xe6b818, back: 0xcf9c0c, belly: 0xf4dc78, leg: 0xecc848, clear: 0xf8eebc }),
  blue: cherry({ body: 0x1b4aa6, back: 0x12347c, belly: 0x3f6cbc, leg: 0x3460b0, clear: 0x86a8dc }),
  crystal: { shape: CHERRY, look: { body: 0xf6efe4, back: 0xfaf6ee, belly: 0xecd9c8, leg: 0xe6bfa8, clear: 0xf8e6d8, mark: 0xb8160e, pattern: [PATTERN.bands, 1], marked: true } },
  black: { shape: CHERRY, look: { body: 0xf2efe8, back: 0xf8f6f0, belly: 0xe2dcd2, leg: 0x9a9490, clear: 0xeeeae2, mark: 0x0e0d12, pattern: [PATTERN.bands, 1], marked: true } },
  ghost: { shape: GHOST, look: { body: 0xdfe8e2, back: 0xe8eee8, belly: 0xd4ded8, leg: 0xe2e6da, clear: 0xf4f8f4 } },
  amano: { shape: AMANO, look: { body: 0xb9b89a, back: 0xa39f7c, belly: 0xd4d3bc, leg: 0xc2b594, clear: 0xe2e0cc, line: 0xe9e4c8, mark: 0x6d2c18, pattern: [PATTERN.dots, 1] } },
  bamboo: { shape: BAMBOO, look: { body: 0xa06c44, back: 0x8a5834, belly: 0xb98a5e, leg: 0x94603c, clear: 0xd0a67c, line: 0xecd7aa, mark: 0x4e2210, pattern: [PATTERN.stripes, 1], hair: [0x8a5a34, 0xe0c49a] } },
  vampire: { shape: VAMPIRE, look: { body: 0x6c6d6c, back: 0x4d5054, belly: 0x9c8a74, leg: 0x7e746a, clear: 0xb4a894, mark: 0xa39c8e, pattern: [PATTERN.marble, 9], hair: [0x6a5a4c, 0xcdbca4] } },
};

export function buildFreshwaterShrimp(species: SpeciesId, variant: string): CritterParts {
  const { shape: S, look: L } = species === "cherry" ? (KINDS[variant] ?? KINDS.red) : species === "crystal" && variant === "black" ? KINDS.black : KINDS[species];
  const clear = S.shell === CLEAR, solid = S.solid ?? 0, marked = !!L.pattern;
  const _c = new Color();
  /** dark along the back, clearer toward the belly */
  const shade = (up: number, o: Color) => {
    o.setHex(L.body);
    if (up > 0) o.lerp(_c.setHex(L.back), smoothstep(up, 0.3, 1) * 0.8);
    else o.lerp(_c.setHex(L.belly), smoothstep(-up, 0.35, 1) * 0.7);
    if (L.line) o.lerp(_c.setHex(L.line), smoothstep(up, 0.9, 0.975));
  };
  /** thin parts: a clear animal's limbs and blades are clear too, a little more solid than its shell */
  const thin = (parts: BufferGeometry[], z: number) => (clear ? made(parts, CLEAR, Math.min(0.9, solid + 0.28)) : made(parts, CHITIN, z));

  // ---------------------------------------------------------------- the core: carapace and tail
  const core: BufferGeometry[] = [];
  const shellOf = (z: number): HullOptions => ({ kind: S.shell, thin: clear ? (k, up) => solid * (0.75 + 0.5 * smoothstep(up, -0.2, 0.9)) : S.shell === CRUST ? solid : z, marked });
  core.push(hull(S.head.map(([z, y, up, down, w]) => ({ z, y, up, down, w })), S.bump ? 72 : 28, (k, up, o) => {
    shade(up, o);
    o.multiplyScalar(1 - 0.35 * smoothstep(k, 0.9, 1)); // the shadow under the shell's rear edge
    o.lerp(_c.setHex(L.clear), (1 - smoothstep(k, 0, 0.12)) * 0.35);
  }, { ...shellOf(0), bump: S.bump }));
  const spine = (i: number): [number, number] => S.spine[i];
  S.plates.forEach(([up, down, w], i) => {
    const a = spine(i), b = spine(i + 1), rings: Ring[] = [], N = 8;
    for (let r = 0; r <= N; r++) {
      const u = r / N;
      // each plate slips out from under the one in front, flares a little and ends in a crisp edge; its side flap hangs
      // down in a rounded lobe
      const grow = r === N ? 0.92 : 0.94 + 0.065 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5), lobe = 0.7 + 0.3 * Math.pow(Math.sin(Math.PI * clamp(0.12 + u * 0.8, 0, 1)), 0.6);
      const last = i === 5 ? 1 - 0.3 * u : 1;
      const over = i === 1 ? 1.03 : 1;
      // it starts nearly as wide as the plate in front ends, so the steps stay shallow
      const from = i ? lerp(S.plates[i - 1][0] / up, 1, Math.min(1, 0.45 + u * 0.7)) : 1;
      rings.push({ z: lerp(a[0] + 0.014, b[0] - 0.006, r === N ? 0.985 : u), y: lerp(a[1], b[1], u), up: up * grow * last * over * from, down: down * lobe * last, w: w * grow * last * over * from });
    }
    core.push(hull(rings, 24, (k, v, o) => {
      shade(v, o);
      o.lerp(_c.setHex(L.clear), smoothstep(k, 0.8, 0.95) * 0.35 + smoothstep(-v, 0.75, 1) * 0.25);
      o.multiplyScalar(1 - 0.4 * (1 - smoothstep(k, 0, 0.16)));
    }, shellOf(0.2)));
  });
  // the tail fan: a narrow middle blade and two broad ones each side, clear at their edges
  const [fz, fy] = spine(6), [long, broad] = S.fan;
  const blade = (x: number, len: number, wide: number, yaw: number, drop: number) => {
    const g = blob([0, 0, -len * long * 0.5], [wide * broad, 0.0045, len * long * 0.56], (bx, _y, bz, o) => {
      lerpColor(L.body, L.clear, smoothstep(Math.max(-bz, Math.abs(bx)), 0.45, 1) * 0.8, o);
      if (Math.abs(bx) < 0.12) o.lerp(_c.setHex(L.back), 0.5); // its rib
      if (L.pattern?.[0] === PATTERN.dots) o.lerp(_c.setHex(L.mark!), 0.6 * smoothstep(valueNoise(bx * 3 + x * 90, bz * 5, wide * 70), 0.55, 0.75)); // an amano's dark smudges
      if (L.pattern?.[0] === PATTERN.stripes) o.lerp(_c.setHex(L.mark!), 0.65 * smoothstep(-bz, 0.1, 0.8));
      if (species === "ghost") o.lerp(_c.setHex(0xd86a28), 0.75 * (1 - smoothstep(Math.hypot(bx, bz - 0.25) / 0.4, 0.4, 1))); // the ghost shrimp's one bright spot
    }, [0, 0, 0], [12, 6]);
    g.rotateY(yaw).rotateX(-drop).translate(x * broad, fy - 0.004, fz + 0.02);
    return g;
  };
  const fan = [blade(0, 0.13, 0.017, 0, 0.32), ...pair((s) => [blade(s * 0.012, 0.15, 0.03, -s * 0.24, 0.36), blade(s * 0.02, 0.145, 0.034, -s * 0.56, 0.4)])];
  core.push(...thin(fan, 1));
  // the beak: a thin blade between the eyes with a saw's edge along the top (and teeth below, on some)
  {
    const rings: Ring[] = [], N = 36, B = S.beak;
    for (let i = 0; i <= N; i++) {
      const u = i / N, tooth = u > 0.12 && u < 0.86 ? B.tooth * (1 - ((u * B.teeth) % 1)) : 0, below = B.under && u > 0.12 && u < 0.5 ? B.tooth * 0.6 * (1 - ((u * B.teeth * 0.8) % 1)) : 0;
      rings.push({ z: B.z - u * B.len, y: B.y + B.rise * u - B.sag * Math.sin(u * Math.PI), up: 0.002 + B.tall * Math.sin(Math.min(1, u * 1.2) * Math.PI * 0.5) + tooth, down: 0.002 + 0.01 * u + below, w: 0.0018 + (B.wide ? B.wide * Math.pow(u, 0.8) : 0.0075 * u * u) });
    }
    core.push(hull(rings, 8, (k, v, o) => {
      lerpColor(L.clear, L.back, 0.35 + 0.65 * k, o);
      if (L.marked) o.lerp(_c.setHex(L.mark!), smoothstep(k, 0.15, 0.5) * 0.85);
      if (L.line) o.lerp(_c.setHex(L.line), smoothstep(v, 0.3, 0.9) * 0.8);
    }, { kind: S.shell === CRUST ? CHITIN : S.shell, thin: clear ? Math.min(0.9, solid + 0.2) : 0.6 }));
  }
  /** points of the face, given for the cherry shrimp, moved to where this one's face is */
  const [faceZ, faceY, big] = S.face;
  const at = (x: number, y: number, z: number): V3 => (S === CHERRY ? [x, y, z] : [x * big, faceY + (y - 0.232) * big, faceZ + (z - 0.35) * big]);
  // eyes on short stalks, and the flat scales beside the mouth
  core.push(...thin(pair((s) => [
    limb(at(s * 0.018, 0.256, 0.34), at(s * 0.05, 0.268, 0.372), 0.0125 * S.eye, 0.0145 * S.eye, L.body, 6),
    blob(at(s * 0.048, 0.212, 0.42), [0.017 * big, 0.0045, 0.068 * big], (bx, _y, bz, o) => lerpColor(L.body, L.clear, 0.35 + 0.5 * Math.max(Math.abs(bx), bz), o), [0.1, s * 0.16, s * 0.25], [10, 5]),
    // the feelers' stout bases
    limb(at(s * 0.02, 0.244, 0.35), at(s * 0.026, 0.244, 0.405), 0.0135, 0.011, L.body, 6),
    limb(at(s * 0.026, 0.244, 0.4), at(s * 0.03, 0.245, 0.455), 0.0105, 0.008, L.leg, 6),
    limb(at(s * 0.034, 0.21, 0.35), at(s * 0.044, 0.212, 0.405), 0.014, 0.009, L.leg, 6),
    // the jaw feet, folded under the mouth
    ...tube([at(s * 0.026, 0.165, 0.3), at(s * 0.034, 0.142, 0.36), at(s * 0.026, 0.158, 0.41), at(s * 0.018, 0.18, 0.42)], 0.0085, 0.004, L.leg, 4),
  ]), 0.5));
  const eyes = made(pair((s) => blob(at(s * 0.06, 0.272, 0.382), [0.0235 * S.eye, 0.023 * S.eye, 0.0235 * S.eye], 0x0b0a0c, [0, 0, 0], [12, 9])), WET_EYE);
  core.push(...eyes);

  const body = fuse(core);
  body.computeBoundingBox();
  const box = body.boundingBox!.clone();

  // ---------------------------------------------------------------- limbs
  const limbs: BufferGeometry[] = [];
  const legColor = lerpColor(L.leg, L.clear, 0.12, new Color()).getHex(), knee = L.marked ? L.mark! : lerpColor(L.leg, L.clear, 0.6, new Color()).getHex();
  /** a leg of three stretches, knobbed at its joints */
  const leg = (pts: V3[], r: number[]) => {
    const out: BufferGeometry[] = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      out.push(limb(pts[i], pts[i + 1], r[i], r[i + 1], i === pts.length - 2 && !L.marked ? knee : legColor, 4));
      if (i) out.push(knob(pts[i], r[i] * 1.12, knee));
    }
    return thin(out, 0.8);
  };
  // walking legs: knees up and forward, thin shins down to the ground
  const { out, up: high, r: thick } = S.stance;
  S.legs.forEach(([z, bend, foot, fat], i) => {
    for (const s of [1, -1] as const) {
      const hip: V3 = [s * out[0], high[0], z];
      const pts: V3[] = [hip, [s * out[1], high[1], z + bend], [s * out[2], high[2], z + (bend + foot) * 0.62], [s * out[3], 0.004, z + foot]];
      const r = thick.map((t) => t * fat);
      limbs.push(...joint(S.stance.heavy ? [jointed(pts, r, { leg: legColor, knee, belly: L.belly, tip: 0x2a1a12 }, { wart: S.shell === CRUST ? 0.2 : 0 })] : leg(pts, r), 1, hip[1], hip[2], ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.3));
    }
  });
  if (S.claws === "fans") limbs.push(...fans(S, L));
  else {
    // feeding claws: small pincers with a tuft of bristles, always picking. A ghost shrimp's second pair is long and thin,
    // held out in front
    ([[0.265, 0.05], [0.225, 0.02]] as const).forEach(([z, ahead], i) => {
      for (const s of [1, -1] as const) {
        const reach = S.claws === "long" && i;
        const hip: V3 = [s * 0.03, 0.146, z];
        const [elbow, wrist, tip]: V3[] = reach
          ? [[s * 0.074, 0.112, z + 0.075], [s * 0.088, 0.1, z + 0.165], [s * 0.07, 0.078, z + 0.232]]
          : [[s * 0.066, 0.1, z + 0.02 + ahead * 0.4], [s * 0.06, 0.052, z + 0.06 + ahead], [s * 0.054, 0.018, z + 0.078 + ahead]];
        const hand: BufferGeometry[] = thin(reach ? [
          loft({ pts: [wrist, [(wrist[0] + tip[0]) / 2, (wrist[1] + tip[1]) / 2, (wrist[2] + tip[2]) / 2], tip], r: [0.0055, 0.0085, 0.006], radial: 9, rings: 4, paint: L.leg, thin: solid + 0.3, kind: S.shell }),
          ...[1, -1].map((k) => limb([tip[0], tip[1] + k * 0.003, tip[2] - 0.004], [tip[0] - s * 0.012, tip[1] - 0.012 + k * 0.003, tip[2] + 0.034], 0.0036, 0.0012, 0xd88a4a, 4)),
        ] : [
          blob([(wrist[0] + tip[0]) / 2, (wrist[1] + tip[1]) / 2 + 0.008, (wrist[2] + tip[2]) / 2 - 0.003], [0.008, 0.017, 0.0095], L.leg, [-0.45, 0, 0], [8, 6]),
          limb([tip[0] - 0.004, tip[1] + 0.008, tip[2] - 0.006], [tip[0] - 0.003, tip[1] - 0.012, tip[2] + 0.002], 0.0042, 0.0016, L.clear, 4),
          limb([tip[0] + 0.004, tip[1] + 0.008, tip[2] + 0.002], [tip[0] + 0.003, tip[1] - 0.012, tip[2] + 0.009], 0.0042, 0.0016, L.clear, 4),
          ...[-1, 0, 1].map((k) => limb([tip[0] + k * 0.003, tip[1] - 0.008, tip[2] + 0.004], [tip[0] + k * 0.009, tip[1] - 0.02, tip[2] + 0.007 + k * 0.004], 0.0012, 0.0005, 0xf0e8dc, 3)),
        ], 0.8);
        limbs.push(...joint([...leg([hip, elbow, wrist], [0.0095, 0.008, 0.006]), ...hand], 9, hip[1], hip[2], i * 1.7 + (s > 0 ? 0 : 2.6)));
      }
    });
  }
  // swimming paddles under the first five plates
  for (let i = 0; i < 5; i++) {
    const a = spine(i), b = spine(i + 1), [z, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], top = y - S.plates[i][1] * 0.72, k = 1 - i * 0.09, w = S.plates[i][2] / CHERRY.plates[i][2];
    for (const s of [1, -1] as const) {
      limbs.push(...joint(thin([
        limb([s * 0.022 * w, top + 0.02, z], [s * 0.026 * w, top - 0.03 * k, z - 0.012], 0.0075, 0.006, L.belly, 4),
        blob([s * 0.029 * w, top - 0.055 * k, z - 0.03], [0.014 * k, 0.034 * k, 0.0035], (_x, by, _z, o) => lerpColor(L.belly, L.clear, 0.5 - by * 0.5, o), [0.62, s * 0.4, 0], [8, 6]),
      ], 1), 2, top + 0.015, z, -i * 0.7));
    }
  }
  // feelers: two short pairs reaching forward, one long pair sweeping out and back
  const ant: BufferGeometry[] = [], F = S.feelers, [, rootY, rootZ] = at(0, 0.247, 0.45), stout = S.stance.heavy ? 1.5 : 1;
  const feel = (s: number, pts: V3[], r: number, tip: number) => tube(pts.map(([x, y, z], i): V3 => (i < 1 ? at(s * x, y, z) : [s * x * F, rootY + (y - 0.247) * (y > 0.247 ? F : 1), rootZ + (z - 0.45) * (z > 0.45 ? F : 1)])), r * stout, tip * stout, L.clear, 4);
  for (const s of [1, -1] as const) {
    ant.push(
      ...feel(s, [[0.03, 0.247, 0.45], [0.045, 0.272, 0.55], [0.085, 0.325, 0.66], [0.15, 0.37, 0.77]], 0.0034, 0.001),
      ...feel(s, [[0.028, 0.243, 0.45], [0.036, 0.25, 0.54], [0.055, 0.24, 0.64], [0.095, 0.205, 0.73]], 0.003, 0.001),
      ...feel(s, [[0.044, 0.212, 0.4], [0.085, 0.235, 0.52], [0.2, 0.28, 0.63], [0.38, 0.29, 0.62], [0.56, 0.25, 0.47], [0.7, 0.19, 0.24]], 0.004, 0.0008),
    );
  }
  joint(made(ant, CHITIN, 1), 3, S === CHERRY ? 0.22 : rootY - 0.027, S === CHERRY ? 0.42 : rootZ - 0.03);

  // a berried female's eggs, packed under the first four plates among the paddles
  const berry = fuse(joint(eggCluster([0, 1, 2, 3].flatMap((i) => {
    const a = spine(i), b = spine(i + 1), z = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2 - S.plates[i][1] * 0.8, k = 1 - i * 0.12;
    return [-1, 1].flatMap((h) => [
      { at: [0, y - 0.004, z + h * 0.02] as V3, spread: 0.04 * k, n: 4 },
      { at: [0, y - 0.03, z + h * 0.02 - 0.006] as V3, spread: 0.027 * k, n: 3 },
    ]);
  }), 0.0175), 0, 0, 0));
  // a clear animal is drawn from the inside out: what is in it, its limbs, then its shell
  const parts = clear ? [...insides(S), ...limbs, ...ant, body] : [body, ...limbs, ...ant];
  return { body: fuse(parts), core: box, hip: [0, 0.14, 0.1], berry, mark: L.mark, pattern: L.pattern, clear: clear || S.claws === "fans" };
}

/** what shows through a clear shell: the stomach and liver behind the eyes, the gut along the back, the tail's muscle */
function insides(S: Shape): BufferGeometry[] {
  const y = (z: number) => {
    // the middle of the back at z
    const pts: [number, number][] = [...S.head.map(([a, b]): [number, number] => [a, b]), ...S.spine].sort((a, b) => b[0] - a[0]);
    const i = Math.max(1, pts.findIndex((p) => p[0] <= z));
    return lerp(pts[i - 1][1], pts[i][1], (pts[i - 1][0] - z) / (pts[i - 1][0] - pts[i][0] || 1));
  };
  const k = S === GHOST ? 1 : 0.9, end = S.spine[6][0];
  const line = (from: number, to: number, up: number, n: number): V3[] => Array.from({ length: n }, (_, i) => {
    const z = lerp(from, to, i / (n - 1)), fade = 1 - 0.6 * smoothstep(-z, 0.25, 0.5);
    return [0, y(z) + up * fade, z];
  });
  return [
    // stomach, liver and heart, crammed behind the eyes
    ...made([
      blob([0, y(0.25) + 0.012, 0.25], [0.024 * k, 0.028 * k, 0.036], (_x, v, _z, o) => lerpColor(0x7a4a20, 0x4c2c14, v * 0.5 + 0.5, o), [0.3, 0, 0], [10, 7]),
      blob([0, y(0.15) - 0.012, 0.15], [0.03 * k, 0.034 * k, 0.07], (_x, v, _z, o) => lerpColor(0x9a7a3c, 0x6e6a34, v * 0.5 + 0.5, o), [0, 0, 0], [12, 8]),
      blob([0, y(0.05) + 0.022, 0.05], [0.015, 0.014, 0.024], 0xb8a68c, [0, 0, 0], [8, 6]),
    ], CHITIN, 0.6),
    // the gut, dark with food, all the way to the tail
    loft({ pts: line(0.17, end + 0.015, 0.036, 9), r: [0.004, 0.006, 0.0055, 0.006, 0.0055, 0.0055, 0.005, 0.0045, 0.003], radial: 7, rings: 3, paint: 0x5a3c22, kind: CHITIN }),
    // milky muscle filling the tail
    loft({ pts: line(0.02, end + 0.01, -0.004, 8), r: S.plates.concat([S.plates[5]], [S.plates[5]]).map(([up, , w], i): [number, number] => [w * (i > 5 ? 0.45 : 0.72), up * (i > 5 ? 0.45 : 0.72)]), radial: 14, rings: 3, paint: 0xe6e8de, kind: CLEAR, thin: S === GHOST ? 0.16 : 0.3 }),
  ];
}

/** a filter feeder's four hands: each opens a dish of fine hairs into the current, then folds it and wipes it at the mouth */
function fans(S: Shape, L: Look): BufferGeometry[] {
  const out: BufferGeometry[] = [], [root, tip] = L.hair!, stout = S.shell === CRUST ? 1.25 : 1, wide = S.stance.out[0];
  ([[0.29, 0.1, 0.262, 0.44, 0.066], [0.235, 0.155, 0.225, 0.4, 0.072]] as const).forEach(([z, x, y, ahead, r], i) => {
    for (const s of [1, -1] as const) {
      const hip: V3 = [s * wide * 0.8, 0.135, z], wrist: V3 = [s * x * stout, y - 0.03, ahead - 0.01], hand: V3 = [s * x * stout * 1.02, y, ahead + 0.008];
      const arm = loft({
        pts: [hip, [s * (wide + 0.02), 0.115, z + 0.05], [s * (x * 0.85) * stout, 0.128, lerp(z, ahead, 0.72)], wrist, hand], r: [0.013, 0.0125, 0.0115, 0.0095, 0.01].map((v) => v * stout), radial: 10, rings: 5, up: [s, 0.2, 0.2], thin: 0.4,
        paint: (u, _x, _y, o) => lerpColor(L.leg, L.clear, smoothstep(u, 0.4, 1) * 0.5 + 0.35 * (1 - smoothstep(Math.abs(u - 0.5), 0.02, 0.07)), o),
      });
      // two cupped halves make a round basket, facing the current
      const dishes = [1, -1].map((h) => hairFan(hand, [s * 0.25, 0.28 + h * 0.1, 0.92], [s * h * 0.62 + s * 0.3, 0.8, 0], r * stout * 1.15, 1.35, 34, root, tip, [s * -0.6, -0.75, 0.2]));
      out.push(...joint([arm, ...dishes], 10, hip[1], hip[2], i * 0.5 + (s > 0 ? 0 : 0.25)));
    }
  });
  return out;
}
