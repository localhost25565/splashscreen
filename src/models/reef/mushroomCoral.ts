// Mushroom Coral (Discosoma): a clump of soft, velvety discs on short stalks that share a lump of rock and overlap like
// shingles. Each is one skin: from the little cone of the mouth, down into a shallow funnel, out to a thin, wavy rim that
// curls over, and back underneath to its stalk. Lilac-blue with a paler, rosy rim; fine ridges run from the mouth to the
// rim, with tiny warts between them (scene/reefSkin.ts).
import type { BufferGeometry } from "three";
import { rng } from "#models/geo";
import { ball, blend, carve, REEF, ReefMesher, TAU, v3 } from "./kit";
import { craggy } from "./liveRock";

const MOUTH = 0x8f86b0;
const FACE = 0x75699f;
const EDGE = 0xb493a6;
const UNDER = 0x6b4f72;

/** where each stands on the rock, how high its disc is held, the disc's radius, and the way it leans (a quarter turn = 1.57) and how far */
const DISCS: [x: number, z: number, h: number, r: number, way: number, lean: number][] = [
  // (the heights are worked out so that no rim cuts through the disc above it)
  [0, -0.03, 0.36, 0.225, 1.2, 0.12], [0.3, 0.08, 0.222, 0.195, 0.3, 0.28], [-0.29, 0.09, 0.234, 0.19, 2.8, 0.3], [0.03, 0.3, 0.166, 0.175, 1.45, 0.36],
  [0.2, -0.29, 0.158, 0.165, -0.95, 0.3], [-0.22, -0.28, 0.161, 0.16, -2.2, 0.32], [0.43, -0.2, 0.1, 0.08, 0.2, 0.5], [-0.23, 0.4, 0.14, 0.075, 2.1, 0.5],
];

export const mushroomCoral = (): BufferGeometry => clump(1);
/** a light one for the scenery's reef, which draws many */
export const mushroomFar = (): BufferGeometry => clump(0.6);

function clump(fine: number): BufferGeometry {
  const m = new ReefMesher(), r = rng(9);
  // the lump of rock they grow on
  const lump = (x: number, y: number, z: number) => Math.max(ball(x, y, z, 0, -0.02, 0.02, 0.37, 0.17, 0.35), -0.08 - y);
  m.solid(carve((x, y, z) => craggy(lump(x, y, z), x, y, z, 21, 0.6), lump, v3(-0.55, -0.14, -0.5), v3(0.55, 0.3, 0.55), 0.045 / fine), REEF.ROCK, (_p, n, open, o) => blend(0x7a6c62, 0xb0a08c, 0.5 + n.y * 0.5, 0.75 + 0.25 * open, o));
  const p0 = v3(0, 0, 0);
  for (const [x, z, h, R, way, lean] of DISCS) {
    const cols = Math.round((24 + R * 125) * fine), waves = 3 + Math.floor(r() * 3), f1 = r() * TAU, f2 = r() * TAU, foot = Math.min(0.055, R * 0.3), tint = r() * 0.5, cup = 0.17 + r() * 0.09;
    // s: 0 the mouth .. 1 the rim (top), then back in underneath (under: 0 at the rim .. 1 at the stalk), then down the stalk
    const top = fine > 0.9 ? [0, 0.04, 0.09, 0.17, 0.29, 0.45, 0.62, 0.78, 0.9, 1] : [0, 0.07, 0.16, 0.36, 0.62, 0.85, 1], under = [1.005, 0.975, 0.85, 0.6, 0.34], stem = fine > 0.9 ? 3 : 2;
    const face = (s: number, w: number) => R * (0.05 * Math.exp(-((s / 0.05) ** 2)) - cup * Math.exp(-((s / 0.24) ** 2)) + 0.05 * s - 0.2 * s ** 4 + s ** 3 * (0.11 * Math.sin(w * waves + f1) + 0.06 * Math.sin(w * (waves * 2 + 1) + f2)));
    const ax = Math.cos(way), az = Math.sin(way), sn = Math.sin(lean), cs = Math.cos(lean);
    m.sheet(top.length + under.length + stem - 1, cols, (i, a, p, o) => {
      const w = a * TAU, wide = 1 + 0.07 * Math.sin(w * 3 + f2) + 0.035 * Math.sin(w * 7 + f1);
      let s = 1, y = 0;
      if (i < top.length) {
        s = top[i];
        y = face(s, w);
        // (the outer half paler toward the rim, which is rosy)
        blend(MOUTH, FACE, s * 4.5, 0.9 + tint * 0.25, o);
        if (s > 0.55) blend(FACE, EDGE, (s - 0.6) / 0.36, 0.9 + tint * 0.25, o);
        m.skin(REEF.DISC, s, a, 1);
      } else if (i < top.length + under.length) {
        const q = i - top.length;
        s = under[q];
        y = face(Math.min(1, s), w) - (q ? 0.017 : 0.0075) - R * 0.15 * Math.max(0, 1 - s);
        blend(EDGE, UNDER, q * 0.35, 1 - q * 0.13, o);
        m.skin(REEF.DISC, s, a, 0);
      }
      m.loose(s > 0.3 ? 0.007 * s * s : 0, x * 9 + z * 5);
      if (i < top.length + under.length) {
        const k = R * s * wide, px = Math.cos(w) * k, pz = Math.sin(w) * k;
        // lean it the way it faces
        const along = px * ax + pz * az, over = along * cs + y * sn, up = y * cs - along * sn;
        p.set(x + px + ax * (over - along), h + up, z + pz + az * (over - along));
      } else {
        const q = (i - top.length - under.length + 1) / stem, k = foot * (0.85 + 0.5 * q * q);
        p0.set(x - ax * sn * 0.06, 0, z - az * sn * 0.06);
        p.set(p0.x + Math.cos(w) * k, (h - R * 0.28) * (1 - q) - 0.02 * q, p0.z + Math.sin(w) * k);
        blend(UNDER, 0x8d7488, q, 0.65, o);
        m.skin(REEF.FLESH);
        m.loose(0);
      }
    });
  }
  m.loose(0);
  return m.build();
}
