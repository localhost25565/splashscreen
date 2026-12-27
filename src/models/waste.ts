// What the pets leave behind, and what is left of food that rotted: droppings as soft strings that kink, curl and break
// into pieces, and little heaps of mulm. Colored here, their fibers drawn per pixel (scene/crumbSkin.ts). Each is about 2
// long and lies on y = 0.
import { Color, MathUtils, Vector3, type BufferGeometry } from "three";
import { valueNoise } from "./critters/kit";
import { rng } from "./geo";
import { Mesher, path } from "./scape/mesher";

const _a = new Color(), _b = new Color();

/** one soft string along `pts` (x, z), about `r` thick: pinched here and there, tapering at both ends (`thread`: how far
 *  its far end is drawn out thin) */
function string(m: Mesher, pts: [number, number][], r: number, seed: number, tone: [number, number], thread = 0) {
  let long = 0;
  for (let i = 1; i < pts.length; i++) long += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const R = rng(seed + 5), line = path(pts.map(([x, z]) => new Vector3(x, (R() - 0.3) * r * 0.7, z)), Math.max(r < 0.075 ? 9 : 16, Math.ceil(long * 17)));
  const knots = (0.9 + R()) * long, ph = R() * 6;
  // (rounded off at both ends, however short it is)
  const round = (0.95 * r) / long, near = Math.max(0.05, round), far = Math.max(0.06 + thread * 0.45, round);
  const thick = (u: number) => {
    const e = Math.max(0, Math.min(1, u / near, (1 - u) / far)), ends = Math.sqrt(1 - (1 - e) ** 2);
    const pinch = 1 - 0.34 * Math.pow(0.5 + 0.5 * Math.sin(u * knots * 6.28 + ph), 4);
    return r * ends * pinch * (0.82 + 0.4 * valueNoise(u * long * 3.6, seed, 1, 3)) + (u > 0 && u < 1 ? r * 0.05 : 0);
  };
  for (const p of line) p.y += r * 0.72; // (it sags onto the ground)
  m.tube(line, r < 0.02 ? 5 : 9, (u, a) => thick(u) * (1 + 0.2 * (valueNoise(Math.cos(a) * 1.5, Math.sin(a) * 1.5, u * long * 5.6, seed) - 0.5)), (u, a, n, _p, o) => {
    const k = valueNoise(u * long * 2.8, Math.cos(a), Math.sin(a), seed + 2);
    o.copy(_a.setHex(tone[0])).lerp(_b.setHex(tone[1]), MathUtils.smoothstep(k, 0.25, 0.8));
    o.multiplyScalar(0.62 + 0.38 * MathUtils.smoothstep(n.y, -0.8, 0.4)); // darker where it meets the gravel
  });
}

const BROWN: [number, number] = [0x3b2d22, 0x67533f], OLIVE: [number, number] = [0x34301f, 0x5e573d], RUST: [number, number] = [0x432e22, 0x705341];

const dropping = (lay: (m: Mesher) => void): BufferGeometry => {
  const m = new Mesher();
  lay(m);
  return m.build();
};

/** a little mound of mulm: rotted food fallen to crumbs and grown together, thin and ragged at its edge */
const mulm = (seed: number) => dropping((m) => {
  const r = rng(seed), RINGS = 10, SEGS = 60, p = new Vector3(), c = new Color();
  const at = (d: number, a: number) => {
    const x = Math.cos(a), z = Math.sin(a), rim = 0.45 + 0.5 * valueNoise(x * 1.5 + 5, z * 1.5, seed, 2) + 0.26 * valueNoise(x * 2.9, z * 2.9, seed, 3);
    p.set(x * d * rim, 0, z * d * rim * 0.85);
    const lump = valueNoise(p.x * 3.4, p.z * 3.4, seed, 7), grain = valueNoise(p.x * 9, p.z * 9, seed, 9);
    p.y = (1 - d * d) * (0.04 + 0.2 * lump) + (1 - d ** 6) * 0.13 * grain - 0.03 * d;
    // brown crumbs in gray-brown fluff
    const old = valueNoise(p.x * 5 + 3, p.z * 5, seed, 11);
    c.setHex(0x3a3226).lerp(_b.setHex(old > 0.62 ? 0x71503a : 0x6b614e), 0.25 + 0.6 * grain).multiplyScalar(0.62 + 0.5 * lump);
    return m.vert(p, c);
  };
  const mid = at(0, 0), ring: number[][] = [];
  for (let k = 1; k <= RINGS; k++) ring.push(Array.from({ length: SEGS }, (_, i) => at(k / RINGS, (i / SEGS) * Math.PI * 2)));
  for (let i = 0; i < SEGS; i++) {
    const j = (i + 1) % SEGS;
    m.tri(mid, ring[0][j], ring[0][i]);
    for (let k = 1; k < RINGS; k++) {
      m.tri(ring[k - 1][i], ring[k - 1][j], ring[k][i]);
      m.tri(ring[k - 1][j], ring[k][j], ring[k][i]);
    }
  }
  // crumbs that came loose, and fibers trailing out of it
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2, d = 0.75 + r() * 0.35, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.85, l = 0.09 + r() * 0.06, b = r() * 3;
    string(m, [[x, z], [x + Math.cos(b) * l, z + Math.sin(b) * l], [x + Math.cos(b + 0.5) * l * 2, z + Math.sin(b + 0.5) * l * 2]], 0.04 + r() * 0.03, seed + 20 + i, BROWN);
  }
  for (let i = 0; i < 7; i++) {
    const a = r() * Math.PI * 2, b = a + (r() - 0.5) * 1.4, x = Math.cos(a) * 0.55, z = Math.sin(a) * 0.45;
    string(m, [[x, z], [x + Math.cos(b) * 0.25, z + Math.sin(b) * 0.2], [x + Math.cos(b + 0.7) * 0.5, z + Math.sin(b + 0.7) * 0.45]], 0.011, seed + i, [0x3f382a, 0x756b54]);
  }
});

/** droppings, each a different shape */
export const DROPPINGS: BufferGeometry[] = [
  // a long lazy S, drawn out to a thread
  dropping((m) => string(m, [[-1, 0.1], [-0.6, -0.18], [-0.1, 0.02], [0.35, 0.26], [0.75, 0.12], [1.05, -0.16]], 0.115, 11, BROWN, 0.6)),
  // curled up on itself
  dropping((m) => string(m, [[0.75, 0.35], [0.2, 0.62], [-0.45, 0.4], [-0.6, -0.15], [-0.15, -0.5], [0.4, -0.3], [0.42, 0.1], [0.1, 0.2]], 0.11, 23, OLIVE)),
  // broken in three
  dropping((m) => {
    string(m, [[-0.95, 0.12], [-0.65, 0.02], [-0.32, 0.1]], 0.13, 31, BROWN);
    string(m, [[-0.16, -0.08], [0.12, -0.16], [0.4, -0.02]], 0.125, 37, BROWN);
    string(m, [[0.55, 0.2], [0.72, 0.3], [0.86, 0.22]], 0.1, 41, BROWN);
  }),
  // a hook with a crumb beside it
  dropping((m) => {
    string(m, [[-0.85, -0.2], [-0.35, -0.3], [0.2, -0.16], [0.5, 0.18], [0.3, 0.5], [-0.02, 0.5]], 0.125, 53, RUST, 0.3);
    string(m, [[0.75, -0.25], [0.86, -0.32], [0.98, -0.28]], 0.085, 59, RUST);
  }),
];
/** rotted food */
export const MULM: BufferGeometry[] = [mulm(71), mulm(83)];
