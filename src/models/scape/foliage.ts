// The scenery plants: stem plants in bushes, ferns, swords, crypts, small rosettes for wood and rock, grass, moss and
// hanging vines. Each stands on y = 0 (vines hang from it) and is made in a few seeded variations, copied by the
// hundred in scene/scape.ts.
import { Color, Vector3, type BufferGeometry } from "three";
import { rng } from "#models/geo";
import { Mesher, path } from "./mesher";

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const TAU = Math.PI * 2;

export interface StemLook {
  height: number;
  stems: number;
  /** leaves in each ring round the stem, their length and width, and how far apart the rings are */
  whorl: number;
  len: number;
  width: number;
  gap: number;
  /** old leaves low down, young ones up the stem, and the growing tips */
  lo: number;
  hi: number;
  tip: number;
}
export const ROTALA: StemLook = { height: 2.35, stems: 11, whorl: 4, len: 0.2, width: 0.062, gap: 0.085, lo: 0x4f7a2c, hi: 0xc26a3c, tip: 0xe8604e };
export const LUDWIGIA: StemLook = { height: 1.9, stems: 9, whorl: 2, len: 0.34, width: 0.17, gap: 0.1, lo: 0x5d6b2a, hi: 0xa8442f, tip: 0xd8583c };
export const HYGRO: StemLook = { height: 2.5, stems: 8, whorl: 2, len: 0.42, width: 0.15, gap: 0.12, lo: 0x2f6a24, hi: 0x6fb03a, tip: 0xb8dc62 };
export const MYRIO: StemLook = { height: 2.2, stems: 9, whorl: 6, len: 0.26, width: 0.028, gap: 0.075, lo: 0x2f7338, hi: 0x66b05a, tip: 0xa6dc84 };

/** a bush of stem plants, trimmed into a soft dome: rings of leaves close together all the way up */
export function stemBush(seed: number, k: StemLook): BufferGeometry {
  const r = rng(seed), m = new Mesher();
  const lo = new Color(k.lo), hi = new Color(k.hi), tip = new Color(k.tip), c = new Color(), leafC = new Color();
  for (let s = 0; s < k.stems; s++) {
    const a = s * 2.4 + r() * 0.8, d = Math.sqrt((s + 0.4) / k.stems) * 0.36;
    const top = k.height * (1 - d * 0.75) * (0.82 + r() * 0.22);
    const lean = 0.14 + d * 0.5;
    const foot = v(Math.cos(a) * d, -0.06, Math.sin(a) * d);
    const pts = path([foot, v(foot.x * 1.15 + (r() - 0.5) * 0.12, top * 0.4, foot.z * 1.15 + (r() - 0.5) * 0.12), v(foot.x + Math.cos(a) * lean, top, foot.z + Math.sin(a) * lean)], 12);
    m.tube(pts, 5, (u) => 0.016 * (1 - 0.5 * u), (u, _a, _n, _p, o) => o.copy(lo).lerp(hi, u * u).multiplyScalar(0.75));
    const rings = Math.floor(top / k.gap);
    for (let i = 2; i <= rings; i++) {
      const u = i / rings, f = u * 12, j = Math.min(11, Math.floor(f));
      const at = pts[j].clone().lerp(pts[j + 1], f - j);
      // the leaves shrink and rise round the growing tip
      const young = Math.max(0, (u - 0.8) / 0.2), len = k.len * (1 - 0.55 * young) * (0.75 + 0.35 * Math.min(1, u * 2.2)) * (0.85 + r() * 0.3);
      c.copy(lo).lerp(hi, Math.pow(u, 1.5)).lerp(tip, young * 0.85).multiplyScalar(0.82 + r() * 0.36);
      for (let w = 0; w < k.whorl; w++) {
        const b = (w / k.whorl) * TAU + i * (k.whorl === 2 ? Math.PI / 2 : 0.7) + r() * 0.3;
        leafC.copy(c).multiplyScalar(0.9);
        m.leaf({ at, dir: v(Math.cos(b), 0.25 + 1.6 * young + r() * 0.2, Math.sin(b)), len, width: k.width * (len / k.len), droop: 0.28 * (1 - young), segs: k.width < 0.05 ? 2 : 3, lo: leafC.getHex(), hi: c.getHex(), fold: 0.3 });
      }
    }
  }
  return m.build();
}

/** a fern: lacy fronds arching out of one crown, leaflets in pairs shrinking toward the tip */
export function fern(seed: number, size = 1): BufferGeometry {
  const r = rng(seed), m = new Mesher();
  const n = 15;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r() * 0.5, ring = i / n;
    const len = size * (1.55 - 0.65 * ring) * (0.85 + r() * 0.3), out = len * (0.32 + 0.5 * ring), top = len * (0.92 - 0.35 * ring);
    const c = v(Math.cos(a), 0, Math.sin(a));
    const foot = c.clone().multiplyScalar(0.05).setY(-0.03);
    const pts = path([foot, c.clone().multiplyScalar(out * 0.3).setY(top * 0.55), c.clone().multiplyScalar(out * 0.72).setY(top * 0.98), c.clone().multiplyScalar(out * 1.12).setY(top * 0.9)], 16);
    const shade = 0.8 + r() * 0.4;
    m.tube(pts, 4, (u) => 0.015 * size * (1 - 0.75 * u), (u, _a, _n, _p, o) => o.setHex(0x2c3f16).lerp(_leaf.setHex(0x5f8f34), u));
    for (let k = 3; k <= 16; k++) {
      const u = k / 16, at = pts[k];
      const t = v(0, 0, 0).subVectors(pts[Math.min(16, k + 1)], pts[k - 1]).normalize();
      const side = v(0, 0, 0).crossVectors(t, v(0, 1, 0)).normalize();
      const w = size * 0.36 * Math.sin(Math.PI * Math.pow(u, 0.72)) + 0.035;
      const lo = _leaf.setHex(0x1f5222).multiplyScalar(shade).getHex(), hi = _leaf.setHex(0x5fa53c).multiplyScalar(shade).getHex();
      for (const s of [-1, 1]) m.leaf({ at, dir: side.clone().multiplyScalar(s).addScaledVector(t, 0.55), len: w, width: w * 0.3, droop: 0.25, segs: 3, lo, hi, fold: 0.18, belly: 0.4 });
    }
  }
  return m.build();
}
const _leaf = new Color();

/** a rosette of broad, stalked leaves: a sword plant (tall, green), a crypt (low, bronze, crinkled) or a small anubias */
export interface RosetteLook {
  leaves: number;
  len: number;
  width: number;
  /** how upright: 1 straight up, 0 flat on the ground */
  rise: number;
  wave: number;
  stalk: number;
  lo: number;
  hi: number;
  rib: number;
  belly?: number;
  tip?: number;
}
export const SWORD: RosetteLook = { leaves: 17, len: 1.45, width: 0.36, rise: 0.78, wave: 0.12, stalk: 0.32, lo: 0x2a6a22, hi: 0x7cba3e, rib: 0xa9d86a };
export const RED_SWORD: RosetteLook = { leaves: 14, len: 1.1, width: 0.32, rise: 0.7, wave: 0.16, stalk: 0.3, lo: 0x5b2a1e, hi: 0xa5472e, rib: 0xd98a5a };
export const CRYPT: RosetteLook = { leaves: 20, len: 0.62, width: 0.17, rise: 0.5, wave: 0.5, stalk: 0.35, lo: 0x4a3a1c, hi: 0x8a6a34, rib: 0xc09a58 };
export const CRYPT_GREEN: RosetteLook = { leaves: 20, len: 0.7, width: 0.16, rise: 0.55, wave: 0.42, stalk: 0.35, lo: 0x284f1f, hi: 0x5f963a, rib: 0x93c25c };
export const ANUBIAS: RosetteLook = { leaves: 11, len: 0.34, width: 0.19, rise: 0.5, wave: 0.06, stalk: 0.35, lo: 0x16401c, hi: 0x347a30, rib: 0x5da54a, belly: 0.42, tip: 0.65 };

export function rosette(seed: number, k: RosetteLook): BufferGeometry {
  const r = rng(seed), m = new Mesher();
  for (let i = 0; i < k.leaves; i++) {
    const a = i * 2.4 + r() * 0.5, ring = i / k.leaves; // young, upright leaves in the middle; old, spreading ones outside
    const len = k.len * (0.72 + 0.4 * Math.sin(Math.PI * (0.25 + ring * 0.6))) * (0.85 + r() * 0.3);
    const rise = k.rise + (0.5 - ring) * 0.5 + (r() - 0.5) * 0.15;
    const dir = v(Math.cos(a) * (1 - rise * 0.7), Math.max(0.12, rise * 1.2), Math.sin(a) * (1 - rise * 0.7)).normalize();
    const foot = v(Math.cos(a) * 0.03, -0.03, Math.sin(a) * 0.03);
    const end = foot.clone().addScaledVector(dir, len * k.stalk);
    const shade = 0.8 + r() * 0.42;
    const lo = _leaf.setHex(k.lo).multiplyScalar(shade).getHex(), hi = _leaf.setHex(k.hi).multiplyScalar(shade).getHex();
    m.tube([foot, foot.clone().lerp(end, 0.5), end.clone().addScaledVector(dir, len * 0.05)], 4, () => 0.007 + k.width * 0.035, (_u, _a, _n, _p, o) => o.setHex(k.lo).lerp(_leaf.setHex(k.rib), 0.3));
    m.leaf({ at: end, dir, len: len * (1 - k.stalk) + 0.05, width: k.width * (0.8 + r() * 0.35), droop: 0.22 + ring * 0.35, wave: k.wave, segs: 7, lo, hi, rib: k.rib, fold: 0.22, belly: k.belly ?? 0.42, tip: k.tip, twist: (r() - 0.5) * 0.7 });
  }
  return m.build();
}

/** a tuft of grass blades: short hair grass for the foreground, or tall Vallisneria whose tips trail along the surface */
export function grass(seed: number, blades: number, height: number, width: number, spread: number, lo: number, hi: number, bend: number, segs: number): BufferGeometry {
  const r = rng(seed), m = new Mesher();
  for (let i = 0; i < blades; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * spread, h = height * (0.55 + r() * 0.5), out = r() * TAU;
    const shade = 0.75 + r() * 0.5;
    m.leaf({
      at: v(Math.cos(a) * d, -0.03, Math.sin(a) * d),
      dir: v(Math.cos(out) * (0.16 + r() * bend), 1, Math.sin(out) * (0.16 + r() * bend)),
      len: h, width, droop: bend * 0.35 * r(), segs, fold: 0.35, belly: 0.3, twist: (r() - 0.5) * 1.6,
      lo: _leaf.setHex(lo).multiplyScalar(shade).getHex(), hi: _leaf.setHex(hi).multiplyScalar(shade).getHex(),
    });
  }
  return m.build();
}

/** a cushion of moss: a dark core under a pile of tiny curling fronds, thickest on top */
export function moss(seed: number, lo = 0x1f4a1a, hi = 0x7fb43a): BufferGeometry {
  const r = rng(seed), m = new Mesher();
  m.sway = (y) => y; // (it clings: no swaying)
  // the core, so no gap shows what's underneath
  const rings = 5, seg = 12, first: number[] = [];
  const c = new Color();
  for (let i = 0; i <= rings; i++) {
    const p = (i / rings) * Math.PI * 0.5;
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU;
      const k = m.vert(v(Math.sin(p) * 0.24 * Math.cos(a), Math.cos(p) * 0.13 - 0.02, Math.sin(p) * 0.24 * Math.sin(a)), c.setHex(lo).multiplyScalar(0.6));
      if (i === 0 && j === 0) first.push(k);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = first[0] + i * seg + j, b = first[0] + i * seg + ((j + 1) % seg);
    m.tri(a, b, a + seg);
    m.tri(b, b + seg, a + seg);
  }
  for (let i = 0; i < 210; i++) {
    const a = i * 2.39996, p = Math.acos(1 - (i + 0.5) / 210) * 0.98;
    const n = v(Math.sin(p) * Math.cos(a), Math.cos(p), Math.sin(p) * Math.sin(a));
    const at = v(n.x * 0.23, n.y * 0.12 - 0.01, n.z * 0.23);
    const lit = 0.45 + 0.75 * n.y * (0.6 + 0.8 * r());
    m.leaf({
      at, dir: n.clone().add(v((r() - 0.5) * 1.2, r() * 0.7, (r() - 0.5) * 1.2)), len: 0.07 + r() * 0.075, width: 0.024, droop: 0.4, segs: 2, fold: 0.2,
      lo: _leaf.setHex(lo).multiplyScalar(0.8 + 0.4 * lit).getHex(), hi: _leaf.setHex(lo).lerp(c.setHex(hi), Math.min(1, lit)).getHex(),
    });
  }
  return m.build();
}

/** a vine hanging from y = 0: a thin stem with heart-shaped leaves turned to the light, and fine water roots at its nodes */
export function vine(seed: number, length: number): BufferGeometry {
  const r = rng(seed), m = new Mesher();
  // it swings from the top: the further down, the more
  m.sway = (y) => (y >= 0 ? y : 2 * y);
  const drift = (r() - 0.5) * 0.5;
  const pts = path([v(0, 0.05, 0), v(drift * 0.2 + (r() - 0.5) * 0.1, -length * 0.33, 0.05), v(drift * 0.7, -length * 0.68, 0.1 + r() * 0.1), v(drift, -length, 0.08)], 18);
  m.tube(pts, 5, (u) => 0.017 * (1 - 0.6 * u), (u, _a, _n, _p, o) => o.setHex(0x54702c).lerp(_leaf.setHex(0x93b84c), u));
  const nodes = Math.round(length / 0.13);
  for (let i = 0; i < nodes; i++) {
    const u = (i + 0.4) / nodes, f = u * 18, j = Math.min(17, Math.floor(f)), at = pts[j].clone().lerp(pts[j + 1], f - j);
    const a = (i % 2 ? 0.5 : 2.6) + (r() - 0.5) * 1.1;
    const size = 0.24 * (1 - 0.45 * u) * (0.75 + r() * 0.5), shade = 0.75 + r() * 0.5;
    m.leaf({
      at, dir: v(Math.cos(a), -0.35 + r() * 0.3, Math.abs(Math.sin(a)) * 0.9), len: size, width: size * 0.78, droop: 0.4, segs: 5, belly: 0.33, tip: 0.8, fold: 0.16, twist: (r() - 0.5) * 0.6,
      lo: _leaf.setHex(0x2c6a26).multiplyScalar(shade).getHex(), hi: _leaf.setHex(0x74b43c).multiplyScalar(shade).getHex(), rib: 0xb4da74,
    });
    if (r() < 0.35) {
      const l = 0.12 + r() * 0.2, b = r() * TAU;
      m.tube([at, at.clone().add(v(Math.cos(b) * 0.03, -l * 0.5, Math.sin(b) * 0.03)), at.clone().add(v(Math.cos(b) * 0.05, -l, Math.sin(b) * 0.05))], 3, (q) => 0.004 * (1 - 0.6 * q), (_u, _a, _n, _p, o) => o.setHex(0xb9a67c));
    }
  }
  return m.build();
}

/** a few fallen leaves lying curled on the bed */
export function litter(seed: number): BufferGeometry {
  const r = rng(seed), m = new Mesher();
  m.sway = (y) => y;
  const tones = [0x6b4020, 0x8a5a2a, 0x4e3018, 0xa0703a];
  for (let i = 0; i < 5; i++) {
    const a = r() * TAU, d = r() * 0.26, b = r() * TAU, len = 0.17 + r() * 0.16, t = tones[Math.floor(r() * 4)];
    m.leaf({ at: v(Math.cos(a) * d, 0.02 + i * 0.006, Math.sin(a) * d), dir: v(Math.cos(b), 0.22, Math.sin(b)), len, width: len * 0.42, droop: 0.25, segs: 4, fold: 0.3 + r() * 0.3, twist: (r() - 0.5) * 0.8, lo: t, hi: _leaf.setHex(t).multiplyScalar(1.25).getHex(), rib: 0x3a2412 });
  }
  return m.build();
}
