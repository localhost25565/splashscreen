// Peacock mantis shrimp (Odontodactylus scyllarus), after photos: a long, low, straight body (not curled like a true
// shrimp) of many plates, bright green with a darker margin on each, a short carapace tinted blue at the front and
// dotted with dark leopard spots, a broad tail shield edged in orange with flat blue-green paddles each side. Up front:
// two big blue-green eyes on stalks (each split by a dark mid-band) that swivel independently, three-branched
// antennules, orange paddle-shaped antennal scales, and the red, spotted raptorial "arms" folded under the face with
// the rounded club at the fold. Three pairs of thin orange walking legs and broad swimmerets under the tail.
// Animated in the critter shader: legs walk (kind 1), swimmerets beat (2), feelers sway (3), each eye darts about on its
// own (7) and the clubs punch forward from the elbow now and then (8).
import { BufferGeometry, Color, MathUtils } from "three";
import { blob, combine, hash3, joint, lerpColor, limb, pair, tube, valueNoise, type Paint, type V3 } from "./kit";
import type { CritterParts } from "./index";

const _c = new Color();
const sm = MathUtils.smoothstep;

const C = {
  body: 0x3ea047,
  top: 0x22702e,
  belly: 0xb8d88a,
  margin: 0x1c4a26,
  head: 0x2f7cae,
  spot: 0x15301e,
  limb: 0xe85a2a,
  arm: 0xe0384a,
  club: 0xf2849a,
  scale: 0xf07a30,
  fringe: 0xffd8a0,
  eye: 0x4fc6c0,
  band: 0x1e3c46,
  fan: 0x2f9a9a,
  rim: 0xf0602a,
};

/** Length about 1.1 (eyes to tail shield); origin on the ground under the middle of the body. */
export function buildMantis(): CritterParts {
  // the back: green, darker on top, pale underneath, a dark margin at the back of each plate
  const plate = (base: number) => (_x: number, y: number, z: number, o: Color) => {
    if (y > 0) lerpColor(base, C.top, y * 0.7, o);
    else lerpColor(base, C.belly, -y * 1.1, o);
    if (y > -0.2) o.lerp(_c.setHex(C.margin), sm(-z, 0.45, 0.85) * 0.7);
  };
  // the carapace: blue toward the front, round leopard spots scattered over the top (fixed spots, each several
  // vertices wide, so their edges stay smooth)
  const spots: [number, number, number, number][] = [];
  for (let i = 0; spots.length < 16 && i < 400; i++) {
    const x = hash3(i, 1, 7) * 1.7 - 0.85, z = hash3(i, 2, 7) * 1.7 - 0.8;
    const y2 = 1 - x * x - z * z;
    if (y2 < 0.04) continue;
    const p: [number, number, number, number] = [x, Math.sqrt(y2), z, 0.09 + 0.05 * hash3(i, 3, 7)];
    if (spots.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > q[3] + p[3] + 0.12)) spots.push(p);
  }
  const shell: Paint = (x, y, z, o) => {
    plate(C.body)(x, y, z, o);
    o.lerp(_c.setHex(C.head), sm(z, -0.1, 0.8) * 0.75 * sm(y, -0.3, 0.2));
    let k = 0;
    for (const [sx, sy, sz, sr] of spots) k = Math.max(k, 1 - sm(Math.hypot(x - sx, y - sy, z - sz), sr * 0.55, sr * 1.05));
    if (k > 0) o.lerp(_c.setHex(C.spot), 0.8 * k);
  };
  /** limbs: melt from the flank green at the root into `tip` */
  const limbPaint = (tip: number, from = 0.15): Paint => (_x, y, _z, o) => lerpColor(C.body, tip, sm(y, -0.5, -0.5 + from + 0.2), o);

  const body: BufferGeometry[] = [];
  // ---------------------------------------------------------------- head and carapace
  body.push(blob([0, 0.12, 0.3], [0.105, 0.065, 0.17], shell, [0, 0, 0], [40, 26]));
  body.push(blob([0, 0.12, 0.465], [0.05, 0.035, 0.055], shell, [0.15, 0, 0], [12, 9])); // the front of the head
  body.push(blob([0, 0.155, 0.5], [0.018, 0.008, 0.03], C.head, [0.3, 0, 0], [8, 5])); // little rostral plate between the eyes
  // ---------------------------------------------------------------- body plates: 3 bare chest segments, 6 of tail
  const segZ = [0.12, 0.05, -0.02, -0.09, -0.16, -0.23, -0.3, -0.37, -0.43];
  const segW = [0.1, 0.105, 0.112, 0.12, 0.126, 0.13, 0.13, 0.125, 0.115];
  const segY = (z: number) => 0.12 + 0.008 * Math.cos(z * 4) - (z < -0.2 ? (z + 0.2) * (z + 0.2) * 0.4 : 0);
  segZ.forEach((z, i) => body.push(blob([0, segY(z), z], [segW[i], 0.064, 0.055], plate(i % 2 ? C.body : lerpColor(C.body, C.top, 0.12, _c).getHex()), [0.05, 0, 0], [18, 11])));
  // ---------------------------------------------------------------- tail shield (telson) and fans
  const ty = segY(-0.48) - 0.012;
  const shield: Paint = (x, y, z, o) => {
    lerpColor(C.body, C.top, Math.max(0, y) * 0.6, o);
    o.lerp(_c.setHex(C.rim), sm(-z, 0.35, 0.8) * 0.9); // orange rear edge
    if (Math.abs(x) < 0.15 && y > 0.3) o.lerp(_c.setHex(C.margin), 0.5); // the middle keel
  };
  body.push(blob([0, ty, -0.48], [0.095, 0.032, 0.075], shield, [0.08, 0, 0], [16, 9]));
  // three keels along the top of the shield and four short spines on its back edge
  for (const x of [-0.035, 0, 0.035]) body.push(limb([x, ty + 0.022, -0.43], [x * 1.3, ty + 0.018, -0.52], 0.008, 0.005, C.margin, 6));
  for (const x of [-0.06, -0.022, 0.022, 0.06]) body.push(limb([x, ty, -0.53], [x * 1.25, ty - 0.004, -0.565], 0.01, 0.004, C.rim, 6));
  const fan: Paint = (x, y, z, o) => {
    lerpColor(C.body, C.fan, sm(-z, -0.3, 0.4), o);
    o.lerp(_c.setHex(C.rim), sm(Math.hypot(x, z), 0.75, 0.95) * 0.85);
  };
  body.push(...pair((s) => blob([s * 0.1, ty - 0.004, -0.45], [0.05, 0.015, 0.085], fan, [0.08, s * -0.55, 0], [12, 7])));
  // ---------------------------------------------------------------- eyes on stalks (each swivels on its own: kind 7)
  // a dumbbell look: blue-green above and below a dark mid-band, with a dark pupil-like spot facing out
  const eyePaint: Paint = (x, y, z, o) => {
    o.setHex(C.eye);
    o.lerp(_c.setHex(0x9ae8dc), Math.max(0, Math.abs(y) - 0.5) * 0.9);
    if (Math.abs(y) < 0.2) o.lerp(_c.setHex(C.band), 0.9);
    if (z > 0.55 && Math.abs(y) > 0.2 && Math.abs(y) < 0.7 && Math.abs(x) < 0.5) o.lerp(_c.setHex(0x0c1416), 0.8);
  };
  for (const s of [1, -1] as const) {
    const root: V3 = [s * 0.02, 0.14, 0.49];
    const top: V3 = [s * 0.034, 0.195, 0.54];
    body.push(
      ...joint(
        [
          limb(root, top, 0.015, 0.013, C.head, 8),
          // long axis of the eye along the stalk
          blob([s * 0.037, 0.215, 0.555], [0.027, 0.037, 0.027], eyePaint, [0.75, 0, s * -0.25], [14, 12]),
        ],
        7, root[1], root[2], root[0],
      ),
    );
  }
  // ---------------------------------------------------------------- raptorial arms, folded under the face
  // upper arm (merus) from under the carapace forward and up to the elbow; the forearm folds back from the elbow with the
  // round club at its end and the finger (dactyl) folded forward beneath it. The forearm punches out from the elbow (kind 8).
  for (const s of [1, -1] as const) {
    const sh: V3 = [s * 0.035, 0.085, 0.38];
    const el: V3 = [s * 0.07, 0.13, 0.52];
    const club: V3 = [s * 0.08, 0.075, 0.43];
    const armPaint: Paint = (x, y, z, o) => {
      lerpColor(C.arm, C.club, Math.max(0, -x * s) * 0.4, o);
      if (valueNoise(x * 3 + s * 5, (y + 0.5) * 7, z * 3) > 0.64) o.lerp(_c.setHex(0xfff0e8), 0.8); // white spots
    };
    body.push(limb(sh, el, 0.022, 0.021, limbPaint(C.arm), 9));
    body.push(
      ...joint(
        [
          blob(el, [0.022, 0.022, 0.022], C.arm, [0, 0, 0], [9, 7]),
          limb(el, club, 0.02, 0.021, armPaint, 9),
          blob(club, [0.026, 0.027, 0.03], (x, y, z, o) => lerpColor(C.club, 0xfff4f0, sm(-y, 0.2, 0.9) * 0.6 + sm(z, 0.5, 1) * 0.3, o), [0, 0, 0], [12, 9]),
          ...tube([club, [s * 0.078, 0.06, 0.47], [s * 0.074, 0.058, 0.505]], 0.013, 0.006, C.arm, 6),
        ],
        8, el[1], el[2], s * 0.04,
      ),
    );
  }
  // small mouth legs (maxillipeds) tucked under the carapace
  for (const z of [0.33, 0.28]) body.push(...pair((s) => tube([[s * 0.025, 0.085, z], [s * 0.04, 0.06, z + 0.025], [s * 0.032, 0.05, z + 0.05]], 0.008, 0.004, limbPaint(C.limb, 0.3), 6)));

  // ---------------------------------------------------------------- walking legs: three thin pairs off the bare chest segments
  const legs: BufferGeometry[] = [];
  segZ.slice(0, 3).forEach((z, i) => {
    for (const s of [1, -1] as const) {
      const hip: V3 = [s * 0.06, 0.085, z];
      const knee: V3 = [s * 0.115, 0.095, z + 0.012];
      const foot: V3 = [s * 0.14, 0.006, z - 0.02];
      const phase = ((i + (s > 0 ? 0 : 1)) % 2) * Math.PI + i * 0.3;
      legs.push(...joint([...tube([hip, knee, foot], 0.012, 0.006, limbPaint(C.limb), 7)], 1, hip[1], hip[2], phase));
    }
  });
  // ---------------------------------------------------------------- swimmerets: broad paddles under the five front tail plates
  const paddles: BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const z = segZ[3 + i], y = segY(z);
    for (const s of [1, -1] as const) {
      const root: V3 = [s * 0.03, y - 0.045, z];
      const end: V3 = [s * 0.055, y - 0.075, z - 0.02];
      paddles.push(
        ...joint(
          [limb(root, end, 0.012, 0.01, limbPaint(C.fan, 0.3), 6), blob([s * 0.058, y - 0.08, z - 0.024], [0.032, 0.01, 0.024], (_x, _y, zz, o) => lerpColor(C.fan, C.rim, sm(-zz, 0.3, 0.9) * 0.6, o), [0, s * 0.3, 0], [10, 6])],
          2, root[1], root[2], -i * 0.7,
        ),
      );
    }
  }
  // ---------------------------------------------------------------- feelers
  const ant: BufferGeometry[] = [];
  for (const s of [1, -1] as const) {
    // antennules: a stalk, then three thin branches reaching forward
    const base: V3 = [s * 0.03, 0.175, 0.6];
    ant.push(...tube([[s * 0.012, 0.125, 0.48], [s * 0.022, 0.15, 0.55], base], 0.011, 0.008, C.head, 6));
    ant.push(...tube([base, [s * 0.05, 0.22, 0.72], [s * 0.1, 0.24, 0.84]], 0.006, 0.002, C.limb, 4));
    ant.push(...tube([base, [s * 0.06, 0.2, 0.7], [s * 0.15, 0.2, 0.79]], 0.005, 0.002, C.limb, 4));
    ant.push(...tube([base, [s * 0.035, 0.25, 0.68], [s * 0.05, 0.3, 0.76]], 0.005, 0.002, C.limb, 4));
    // antenna: a short stalk out to the side with its orange paddle (antennal scale) and a long feeler sweeping back
    const st: V3 = [s * 0.1, 0.125, 0.52];
    ant.push(...tube([[s * 0.03, 0.11, 0.45], [s * 0.065, 0.115, 0.5], st], 0.013, 0.009, limbPaint(C.scale, 0.3), 6));
    ant.push(blob([s * 0.135, 0.13, 0.545], [0.052, 0.008, 0.028], (x, _y, _z, o) => lerpColor(C.scale, C.fringe, sm(Math.abs(x), 0.6, 0.95), o), [0, s * 0.55, s * 0.15], [14, 6]));
    ant.push(...tube([st, [s * 0.18, 0.15, 0.6], [s * 0.3, 0.17, 0.56], [s * 0.42, 0.15, 0.42]], 0.006, 0.002, C.scale, 4));
  }

  // the core body decides how big the animal is; legs and feelers are extras
  const core = combine(body);
  core.computeBoundingBox();
  const coreBox = core.boundingBox!.clone();
  joint(ant, 3, 0.13, 0.47);
  return { body: combine([core, ...legs, ...paddles, ...ant]), core: coreBox, hip: [0, 0.085, 0.06], strike: 2.2 };
}
