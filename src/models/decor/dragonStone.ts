// Dragon Stone (Ohko): a slab of hardened clay, tan to ocher with rust in it, standing at a slant. Water has washed the soft
// parts out of it: long eye-shaped hollows that all run the same way, one behind the other like scales, with thin sharp
// rims left between them. (Grain and color patches are drawn per pixel: scene/stoneSkin.ts.)
import { type BufferGeometry, Color, Vector3 } from "three";
import { valueNoise } from "#models/critters/kit";
import { rng } from "#models/geo";
import { ball, carve, clamp01, smooth, type Solid, v3 } from "#models/reef/kit";
import { STONE, StoneMesher } from "./stone";

/** half its width, its height, half its depth; the way its hollows run (radians from level); how far it leans over to that side */
interface Cut {
  half: [number, number, number];
  grain: number;
  lean: number;
}
/** a tall one, a long low one, and a blunt one */
const CUTS: Cut[] = [
  { half: [0.42, 0.78, 0.31], grain: 0.82, lean: 0.3 },
  { half: [0.56, 0.52, 0.32], grain: 0.4, lean: 0.24 },
  { half: [0.46, 0.64, 0.36], grain: 0.6, lean: 0.12 },
];
const FOOT = 0.2; // how far it goes into the ground

const DEEP = new Color(0x3b2416), RUST = new Color(0x85523a), TAN = new Color(0x9a8872), OCHER = new Color(0xa08258), GRAY = new Color(0x746e68), RIM = new Color(0xcbc2b0);

/** moves every point some way toward the middle of its neighbors, so no rim folds sharper than the net can show */
function relax(s: Solid, much: number) {
  const sum = s.at.map(() => new Vector3()), n = new Uint8Array(s.at.length);
  for (let i = 0; i < s.tris.length; i += 3) for (let j = 0; j < 3; j++) {
    const a = s.tris[i + j], b = s.tris[i + ((j + 1) % 3)];
    sum[a].add(s.at[b]);
    sum[b].add(s.at[a]);
    n[a]++;
    n[b]++;
  }
  s.at.forEach((p, i) => p.lerp(sum[i].multiplyScalar(1 / n[i]), much));
}

/** `size` 1 is the big one */
export function dragonStone(shape: number, size: number, seed: number): BufferGeometry {
  const { half: [w, h, d], grain, lean } = CUTS[shape % CUTS.length], cs = Math.cos(grain), sn = Math.sin(grain), r = rng(seed);
  const mid = h * 0.32;
  // broken off a bigger bed: a few flat faces, most of them along the grain
  const breaks = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2 + r() * 0.7, n = new Vector3(Math.cos(a), (r() - 0.35) * 0.9, Math.sin(a) * 1.2).normalize();
    return { n, at: (0.7 + 0.2 * r()) * Math.hypot(w * n.x, h * 0.62 * n.y, d * n.z) };
  });
  const whole = (x: number, y: number, z: number) => {
    const a = x - (y - mid) * lean, b = y - mid;
    let k = ball(a, b, z, 0, 0, 0, w * 1.12, h * 0.74, d * 1.14);
    for (const f of breaks) k = Math.max(k, a * f.n.x + b * f.n.y + z * f.n.z - f.at);
    return Math.max(k, -FOOT - y);
  };
  const hash = (i: number, j: number, l: number, q: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7 + l * 74.7 + q * 53.3 + seed * 17.9) * 43758.5453;
    return s - Math.floor(s);
  };
  /** hollows `long` by `wide`: how far from the rim of the nearest one (0 on it), and how deep that one is */
  const hollow = { in: 0, deep: 0 };
  const hollows = (u: number, v: number, z: number, long: number, wide: number, q: number) => {
    const a = u / long, b = v / wide, c = z / wide / 1.25, i0 = Math.floor(a), j0 = Math.floor(b), l0 = Math.floor(c);
    let one = 9, two = 9;
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (let l = l0 - 1; l <= l0 + 1; l++) {
      const e = i + 0.15 + 0.7 * hash(i, j, l, q) - a, f = j + 0.15 + 0.7 * hash(i, j, l, q + 1) - b, g = l + 0.15 + 0.7 * hash(i, j, l, q + 2) - c;
      const s = Math.sqrt(e * e + f * f + g * g);
      if (s < one) {
        two = one;
        one = s;
        hollow.deep = hash(i, j, l, q + 3);
      } else if (s < two) two = s;
    }
    hollow.in = two - one;
  };
  const washed = (px: number, py: number, pz: number) => {
    const k = whole(px, py, pz);
    if (k > 0.045 || k < -0.24) return k; // (no part stands out farther than that, and no hollow goes deeper)
    // Every hollow is cut from the skin inward, at a slant across the grain, so its upper rim hangs over it like a scale.
    // (Where a point is on the skin, going out that way. A hollow that went its own way in there would leave paper-thin walls)
    const cx = px - (py - mid) * lean, cy = py - mid, far = Math.hypot(cx, cy, pz) || 1;
    const x = px - (cx / far - sn * 0.18) * k, y = py - (cy / far + cs * 0.18) * k, z = pz - (pz / far) * k;
    const bend = (valueNoise(x * 2.6, y * 2.6, z * 2.6, seed + 5) - 0.5) * 0.16, fine = (valueNoise(x * 9, y * 9, z * 9, seed + 6) - 0.5) * 0.035;
    const u = x * cs + y * sn, v = y * cs - x * sn + bend + fine;
    hollows(u + fine, v, z + bend, 0.3, 0.13, 0);
    // (a rim falls off steeply on its under side and slopes on the other: the scales)
    const big = smooth(0.1, 0.62, hollow.in) * (hollow.deep > 0.22 ? 0.06 + 0.1 * hollow.deep : 0.02);
    hollows(u + 3, v - fine, z, 0.17, 0.068, 9);
    const small = smooth(0.12, 0.75, hollow.in) * (hollow.deep > 0.45 ? 0.03 : 0.008);
    // thin beds of clay stand out one past the other
    const beds = (v + z * 0.18) * 11 + bend * 9, t = beds - Math.floor(beds), step = t * smooth(1, 0.7, t) * 0.036;
    const foot = 0.25 + 0.75 * smooth(-0.05, 0.12, py); // (the foot stays whole)
    const core = ball(cx, cy, pz, 0, 0, 0, w * 0.66, h * 0.52, d * 0.6);
    // (said smaller than it is: carve() strides over what is far from the skin, and the hollows' walls are steep)
    return 0.4 * Math.max(Math.min(k + (big + small + step - 0.035) * foot, core), -FOOT - py);
  };
  const s = carve(washed, whole, v3(-w * 1.2 - lean * (mid + FOOT) - 0.1, -FOOT - 0.06, -d * 1.2 - 0.1), v3(w * 1.2 + lean * h + 0.1, h * 1.1 + 0.1, d * 1.2 + 0.1), size < 1 ? 0.032 : 0.023);
  relax(s, 0.35);
  const m = new StoneMesher(), c = new Color();
  s.at.forEach((p, i) => {
    const open = smooth(0.17, 0.0, -whole(p.x, p.y, p.z)); // how much has been washed away there
    const patch = valueNoise(p.x * 2.2, p.y * 2.2, p.z * 2.2, seed + 20), other = valueNoise(p.x * 3.1, p.y * 3.1, p.z * 3.1, seed + 21), small = valueNoise(p.x * 12, p.y * 12, p.z * 12, seed + 22);
    c.copy(TAN).lerp(OCHER, smooth(0.5, 0.8, patch) * 0.8).lerp(GRAY, smooth(0.52, 0.72, other) * 0.85);
    c.lerp(RUST, clamp01(smooth(0.5, 0.75, 1 - patch) * 0.35 + (1 - open) * 0.25 + (small - 0.5) * 0.5));
    c.lerp(RIM, smooth(0.72, 1, open) * (0.15 + 0.5 * small)).lerp(DEEP, smooth(0.75, 0.05, open) * 0.8);
    c.multiplyScalar(0.7 + 0.3 * smooth(-0.02, 0.14, p.y)); // darker where it meets the bed
    m.vert(p, c, STONE.DRAGON, open, seed, grain);
  });
  for (let i = 0; i < s.tris.length; i += 3) m.tri(s.tris[i], s.tris[i + 1], s.tris[i + 2]);
  return m.build().translate(-lean * h * 0.2, 0, 0).scale(size, size, size);
}
