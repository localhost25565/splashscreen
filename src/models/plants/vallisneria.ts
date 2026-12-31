// Vallisneria (Vallisneria spiralis): tape grass. A mother plant and three daughters it put out on runners, each a tuft of
// ribbon leaves with blunt tips, pale at the foot, rising straight and bending over where they near the surface. One
// thin flower stalk stands coiled like a spring, which gave the plant its name. About 32 cm tall, or as tall as the water is
// deep: in a lower tank the long leaves trail along under the surface, as they do in life.
import { Color, type BufferGeometry, type Vector3 } from "three";
import { rng } from "#models/geo";
import { path } from "#models/scape/mesher";
import { blend, grow, LeafMesher, rightOf, rows, smooth, TAU, v3, VEIN } from "./blade";

/** where each plant stands, how many leaves it has and how long the longest are */
const PLANTS = [
  { x: 0, z: 0, leaves: 17, len: 3.35 },
  { x: -0.4, z: 0.13, leaves: 11, len: 2.8 },
  { x: 0.37, z: -0.15, leaves: 12, len: 3.15 },
  { x: 0.24, z: 0.3, leaves: 8, len: 1.7 },
];
const PALE = new Color(0xd3dcaa), BROWN = new Color(0xa08a48);
/** rows along a leaf, closer together round the blunt tip */
const US = rows(28, 0.97, 0.985, 0.995);

/** `room`: how far above its foot the water line is */
export function vallisneria(room = 3.2): BufferGeometry {
  const roof = room - 0.05, fit = Math.min(1, (room + 0.75) / 3.95);
  const r = rng(11), m = new LeafMesher();
  m.soft = 5; // long and limp: it sways more than the stiffer plants
  for (const p of PLANTS) {
    for (let i = 0; i < p.leaves; i++) {
      const age = i / (p.leaves - 1), a = i * 2.39996 + p.x * 7, out = v3(Math.cos(a), 0, Math.sin(a));
      const len = p.len * fit * (0.4 + 0.6 * Math.sin(Math.PI * (0.16 + 0.56 * age))) * (0.9 + r() * 0.14), wide = (0.026 + 0.011 * r()) * (0.75 + 0.25 * Math.min(1, len / 2.4));
      const foot = v3(p.x, 0, p.z).addScaledVector(out, 0.012 + 0.03 * age);
      const lean = 0.04 + 0.1 * age + r() * 0.05, sway = r() * TAU, drift = 0.4 + r() * 0.75, over = r() * TAU, bendy = smooth(1.9, 3.1, len);
      const line = grow(foot, out.clone().multiplyScalar(lean).setY(1), len, US, (u, du, d, at) => {
        // a slow wander on the way up, then over and along just under the surface
        d.x += Math.cos(sway + u * 4) * drift * du * 0.42;
        d.z += Math.sin(sway + u * 4) * drift * du * 0.24;
        const near = smooth(0.72, 1, u) * (0.35 + 0.65 * bendy);
        d.y -= near * du * 8;
        d.x += (Math.cos(over) * 0.5 + out.x) * near * du * 1.1;
        d.z += (Math.sin(over) * 0.35 + out.z * 0.7) * near * du * 0.7;
        // it can't grow out of the water: level off under the surface
        const left = roof - at.y;
        if (d.y > left * 1.5) {
          d.y = left * 1.5;
          d.x += Math.cos(over) * 0.05 + out.x * 0.05;
        }
      });
      const start = m.count, twist = (r() - 0.5) * 4.6, shade = 0.82 + r() * 0.34, old = age > 0.8 && r() < 0.4 ? 1 : 0, young = 1 - Math.min(1, age * 3);
      m.blade({
        line, us: US, side: rightOf(out), cols: 1, kind: VEIN.RIBBON, turn: (u) => twist * u * u,
        half: (u) => wide * (0.8 + 0.2 * smooth(0, 0.15, u)) * (u < 0.955 ? 1 : Math.sqrt(Math.max(0, 1 - ((u - 0.955) / 0.045) ** 2))),
        lift: (u, k, w) => w * (0.22 + 1.1 * (1 - smooth(0, 0.08, u))) * Math.abs(k) ** 1.5, // it clasps its neighbors at the foot
        paint: (u, k, o) => {
          blend(0x3f8c2a, young > 0 ? 0xace562 : 0x92d64c, 0.1 + u * 0.95, shade * (1 + 0.05 * Math.abs(k)), o);
          o.lerp(PALE, 0.75 * (1 - smooth(0.01, 0.09, u)));
          if (old) o.lerp(BROWN, 0.6 * smooth(0.94, 1.03, u + Math.abs(k) * 0.03));
        },
      });
      m.strand(start, line, 1);
    }
    // white roots under the gravel (they show when a fish digs it up)
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + r() * 0.5, d = 0.05 + r() * 0.09;
      m.tube(path([v3(p.x, 0.02, p.z), v3(p.x + Math.cos(a) * d * 0.7, -0.07, p.z + Math.sin(a) * d * 0.7), v3(p.x + Math.cos(a + 0.5) * d, -0.13 - r() * 0.09, p.z + Math.sin(a + 0.5) * d)], 5), 4, (u) => 0.006 * (1 - 0.6 * u), (_u, _a, _n, _p, o) => o.setHex(0xd9d2b8));
    }
  }
  // the runners between them, just over the gravel
  for (const p of PLANTS.slice(1)) {
    const mid = v3(p.x * 0.5 + p.z * 0.16, 0.075, p.z * 0.5 - p.x * 0.16);
    m.tube(path([v3(0, 0.03, 0), mid, v3(p.x, 0.035, p.z)], 12), 7, () => 0.0125, (u, _a, n, _p, o) => blend(0xc9d69a, 0x9fc06a, Math.sin(u * Math.PI), 0.85 + 0.2 * n.y, o));
  }
  // the flower stalk: a loose spring, with its small pale flower on top
  const coil: Vector3[] = [], turns = 9;
  for (let i = 0; i <= turns * 12; i++) {
    const u = i / (turns * 12), a = u * turns * TAU, w = 0.034 * smooth(0, 0.08, u) * (1 - 0.5 * smooth(0.85, 1, u));
    coil.push(v3(0.06 + 0.1 * u + Math.cos(a) * w, 0.04 + u * 1.55, 0.07 + 0.05 * u + Math.sin(a) * w));
  }
  const stalk = m.count;
  m.tube(coil, 5, () => 0.0062, (u, _a, _n, _p, o) => blend(0xa8bd62, 0xc6d58c, u, 1, o));
  const top = coil[coil.length - 1];
  m.tube(path([top, top.clone().add(v3(0.004, 0.05, 0)), top.clone().add(v3(0.008, 0.085, 0))], 6), 8, (u) => 0.008 + 0.012 * Math.sin(Math.PI * Math.min(1, u * 1.1)), (u, _a, _n, _p, o) => blend(0xb9cc7c, 0xf0eed8, u * 1.4 - 0.3, 1, o));
  m.strand(stalk, Array.from({ length: 7 }, (_, i) => v3(0.06 + (i / 6) * 0.1, 0.04 + (i / 6) * 1.6, 0.07 + (i / 6) * 0.05)), 1.5);
  return m.build();
}
