// Lucky Bamboo (Dracaena sanderiana): three stiff canes cut to stepped heights, as it is sold. Each is glossy green with
// a pale ring at every node and a seal of wax over the cut top. A thick side shoot leaves it just under the cut, bends
// upward and ends in a spray of long, glossy leaves that clasp it at the foot. Grown in water, it has red-orange roots.
//
// The canes don't bend in the current: only the leaves stir, each shoot about the point where it leaves its cane
// (the `aRoot` attribute, read by plantMat's sway).
import { Color, type BufferGeometry } from "three";
import { rng } from "#models/geo";
import { path } from "#models/scape/mesher";
import { blend, GROUND, grow, LeafMesher, rightOf, rows, smooth, v3, VEIN } from "./blade";

/** aRoot for parts that never sway */
const STILL = 99;

interface Stalk {
  x: number;
  z: number;
  height: number;
  radius: number;
  /** a slight lean, radians (toward +x, +z) */
  tx: number;
  tz: number;
  /** how high its rings are */
  nodes: number[];
}
const STALKS: Stalk[] = [
  { x: 0, z: -0.04, height: 2.45, radius: 0.08, tx: 0.015, tz: -0.02, nodes: [0.28, 0.72, 1.2, 1.63, 2.02, 2.31] },
  { x: 0.19, z: 0.09, height: 1.85, radius: 0.076, tx: 0.03, tz: 0.02, nodes: [0.2, 0.55, 0.98, 1.37, 1.7] },
  { x: -0.14, z: 0.13, height: 1.3, radius: 0.072, tx: -0.03, tz: 0.03, nodes: [0.24, 0.6, 0.93, 1.16] },
];
/** the shoots: which cane and ring they grow from, which way, how long they are and how many leaves they have */
const SHOOTS = [
  { cane: 0, node: 5, way: 0.5, len: 0.4, leaves: 8, leaf: 0.6 },
  { cane: 0, node: 4, way: 3.5, len: 0.34, leaves: 6, leaf: 0.55 },
  { cane: 1, node: 4, way: 0.15, len: 0.4, leaves: 7, leaf: 0.6 },
  { cane: 1, node: 3, way: 1.9, len: 0.24, leaves: 5, leaf: 0.46 },
  { cane: 2, node: 3, way: 2.75, len: 0.38, leaves: 7, leaf: 0.58 },
  { cane: 2, node: 2, way: 1.35, len: 0.2, leaves: 4, leaf: 0.42 },
];
const SCAR = new Color(0xcfc59a), WAXED = new Color(0xb9b793), RING = new Color(0x9dbb58), RIB = new Color(0x7fb84a), PALE = new Color(0x9cc258);

/** a point on a leaning cane at height y, `d` out from its middle on the side facing `ang` */
function onCane(s: Stalk, y: number, ang: number, d: number) {
  return v3(Math.cos(ang) * d, y, Math.sin(ang) * d).applyAxisAngle(v3(1, 0, 0), s.tz).applyAxisAngle(v3(0, 0, 1), -s.tx).add(v3(s.x, 0, s.z));
}

export function luckyBamboo(): BufferGeometry {
  const r = rng(57), m = new LeafMesher();
  m.soft = 0; // (its leaves barely stir: see STILL)
  for (const s of STALKS) {
    m.sway = () => STILL;
    m.skin(VEIN.WAX);
    // the cane: rows close together at each ring, and rounded over the cut top
    const at: [number, number][] = [[-0.12, 0.8]]; // height, share of the radius
    const plain = (y: number) => 1 + 0.018 * Math.sin(y * 9 + s.x * 30);
    let last = -0.12;
    for (const n of [...s.nodes, s.height]) {
      const from = last + 0.05, to = n - (n === s.height ? 0.025 : 0.045), steps = Math.max(1, Math.round((to - from) / 0.13));
      for (let i = 0; i <= steps; i++) at.push([from + ((to - from) * i) / steps, plain(from + ((to - from) * i) / steps)]);
      if (n !== s.height) for (const [d, k] of [[-0.028, 1.02], [-0.014, 1.06], [-0.006, 1.1], [0.001, 1.1], [0.007, 1.045], [0.02, 1.03]]) at.push([n + d, k]);
      last = n;
    }
    at.push([s.height - 0.012, 0.985], [s.height - 0.004, 0.94], [s.height, 0.86], [s.height + 0.002, 0.45], [s.height + 0.003, 0.02]);
    const n = at.length - 1, streak = r() * 6;
    m.tube(at.map(([y]) => onCane(s, y, 0, 0)), 18, (u) => s.radius * at[Math.round(u * n)][1], (u, a, _n, p, o) => {
      const y = at[Math.round(u * n)][0], below = Math.min(9, ...s.nodes.map((q) => (q >= y - 0.002 ? q - y : 9))), above = Math.min(9, ...s.nodes.map((q) => (y > q + 0.002 ? y - q : 9)));
      blend(0x2f6a1f, 0x5a9a34, 0.25 + 0.5 * (p.y / s.height), 1 - 0.07 * Math.max(0, Math.sin(a * 7 + streak)), o);
      o.lerp(RING, 0.6 * (1 - smooth(0.004, 0.13, below)) + 0.25 * (1 - smooth(0.01, 0.05, above))); // paler under each ring
      if (below < 0.009) o.copy(SCAR); // the ring itself: the scar of an old leaf
      if (y > s.height - 0.03) o.lerp(WAXED, smooth(s.height - 0.03, s.height - 0.008, y));
    });
    // red-orange water roots wandering over the gravel and down into it
    m.skin(VEIN.PLAIN);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + r(), from = onCane(s, 0.05 + r() * 0.07, a, s.radius * 0.6), out = v3(Math.cos(a), 0, Math.sin(a)), across = v3(-out.z, 0, out.x);
      const len = 0.13 + r() * 0.2, wander = r() * 6, pts = [from, from.clone().addScaledVector(out, s.radius * 0.55)];
      for (let k = 1; k <= 4; k++) {
        const q = from.clone().addScaledVector(out, s.radius * 0.6 + (len * k) / 4).addScaledVector(across, Math.sin(k + wander) * 0.03);
        q.y = [0, GROUND + 0.02, GROUND + 0.012, GROUND - 0.01, -0.09][k];
        pts.push(q);
      }
      m.tube(path(pts, 11), 4, (u) => 0.0085 * (1 - 0.6 * u), (u, _a, n, _p, o) => blend(0xa03c1a, 0xe59a58, u * 1.1, 0.85 + 0.2 * n.y, o));
    }
  }

  for (const h of SHOOTS) {
    const s = STALKS[h.cane], y = s.nodes[h.node], out = v3(Math.cos(h.way), 0, Math.sin(h.way)), from = onCane(s, y + 0.012, h.way, s.radius * 0.35);
    m.sway = () => y;
    // out of the cane, then curving up beside it
    const base = onCane(s, y + 0.02, h.way, s.radius), thick = 0.02 + h.len * 0.03;
    const line = path([from, base.clone().addScaledVector(out, 0.012), base.clone().addScaledVector(out, 0.055).add(v3(0, 0.05, 0)), base.clone().addScaledVector(out, 0.1).add(v3(0, h.len * 0.55, 0)), base.clone().addScaledVector(out, 0.13).add(v3(0, h.len, 0))], 20);
    m.skin(VEIN.WAX);
    // it is wrapped in the pale-rimmed feet of its leaves, one over the other
    const wraps = 4 + Math.round(h.len * 10);
    m.tube(line, 10, (u) => thick * (1.12 - 0.42 * u) * (0.96 + 0.07 * ((u * wraps) % 1)) * (u < 0.1 ? 1.12 : 1), (u, _a, n, _p, o) => {
      blend(0x4d8a2e, 0x6fae3e, u, 0.86 + 0.18 * n.y, o).lerp(PALE, 0.55 * smooth(0.72, 1, (u * wraps) % 1));
      if (u < 0.09) o.lerp(SCAR, 0.55);
    });
    // the leaves spiral up its upper half, the outer ones long and arching, the youngest standing up in the middle
    for (let i = 0; i < h.leaves; i++) {
      const inner = i / (h.leaves - 1), f = (0.5 + 0.48 * inner) * 20, q = Math.min(19, Math.floor(f)), foot = line[q].clone().lerp(line[q + 1], f - q);
      const a = h.way + i * 2.4 + (r() - 0.5) * 0.4, way = v3(Math.cos(a), 0, Math.sin(a)), last = i === h.leaves - 1;
      const len = h.leaf * (last ? 0.72 : 1 - 0.28 * inner) * (0.88 + r() * 0.24), half = len * (last ? 0.1 : 0.145), shade = 0.88 + r() * 0.24, us = LEAF_ROWS, sag = (1.35 - 0.8 * inner) * (0.8 + r() * 0.5), bend = (r() - 0.5) * 0.7, twist = (r() - 0.5) * 0.9;
      const mid = grow(foot, way.clone().multiplyScalar(last ? 0.12 : 0.55 + 0.35 * (1 - inner)).setY(1), len, us, (u, du, d) => {
        if (!last) d.addScaledVector(way, du * 1.1 * (1 - inner * 0.5));
        d.y -= du * u * sag * (last ? 0.15 : 2);
        d.addScaledVector(rightOf(way), bend * du);
      });
      const start = m.count;
      m.blade({
        line: mid, us, side: rightOf(way), cols: 3, kind: VEIN.STRAP, turn: (u) => twist * u,
        half: (u) => half * (0.42 + 0.58 * smooth(0, 0.3, u)) * Math.pow(Math.max(0, 1 - Math.max(0, (u - 0.42) / 0.58) ** 1.9), 0.9),
        lift: (u, k, w) => {
          const e = Math.abs(k), roll = last ? 1.5 : 1.35 * (1 - smooth(0.02, 0.3, u)); // wrapped round the shoot, then opening flat
          return w * (0.22 + roll) * e ** 1.6 + (last ? 0 : Math.sin(u * 7 + i * 2 + (k > 0 ? 1.2 : 0)) * w * 0.07 * e * e);
        },
        paint: (u, k, o) => {
          blend(0x2a6b20, 0x4a9a30, 0.2 + 0.6 * u + 0.35 * inner, shade, o);
          o.lerp(PALE, 0.8 * (1 - smooth(0, 0.16, u)));
          if (k === 0) o.lerp(RIB, 0.25);
        },
      });
      m.strand(start, mid, 3.5);
    }
  }
  return m.build();
}
const LEAF_ROWS = rows(13, 0.975, 0.99);
