// Nerve Plant (Fittonia albivenis): a low, spreading land plant. Soft oval leaves in facing pairs on short, hairy stems,
// dark olive with a net of pink veins (drawn per pixel: scene/leafVeins.ts). About 7 cm tall.
import type { BufferGeometry } from "three";
import { rng } from "#models/geo";
import { path } from "#models/scape/mesher";
import { blend, grow, LeafMesher, rightOf, rows, TAU, v3, VEIN } from "./blade";

const US = rows(9, 0.03, 0.93, 0.98);

export function fittonia(): BufferGeometry {
  const r = rng(58), m = new LeafMesher();
  m.soft = 0; // out of the water: it holds still
  for (let s = 0; s < 8; s++) {
    const a = s * 2.39996, far = 0.08 + 0.24 * Math.sqrt(s / 8), up = 0.46 - far * 0.9 + r() * 0.08;
    const end = v3(Math.cos(a) * far, up, Math.sin(a) * far);
    const stem = [v3(0, -0.03, 0), v3(end.x * 0.4, up * 0.65, end.z * 0.4), v3(end.x * 0.75, up * 0.92, end.z * 0.75), end];
    const start = m.count;
    m.skin(VEIN.PLAIN);
    m.tube(stem, 6, (u) => 0.022 * (1 - 0.45 * u), (_u, _a, n, _p, o) => blend(0x8a6a4a, 0x8f9a55, n.y, 1, o));
    // two pairs a stem: the older, bigger one lower down, the new one at its tip
    for (const [at, len] of [[stem[2], 0.3], [end, 0.22]] as const) {
      for (const side of [0, Math.PI]) {
        const h = a + 1.57 + side + (at === end ? 1.57 : 0) + (r() - 0.5) * 0.4, out = v3(Math.cos(h), 0, Math.sin(h)), l = len * (0.85 + r() * 0.3), shade = 0.8 + r() * 0.3;
        const line = grow(at, out.clone().setY(0.45), l, US, (_u, du, way) => (way.y -= du * 1.2));
        m.blade({
          line, us: US, side: rightOf(out), cols: 4, kind: VEIN.NET,
          turn: () => Math.sin(h * 5 + s) * 0.3,
          half: (u) => l * 0.33 * Math.pow(Math.max(0, Math.sin(Math.PI * (0.04 + 0.95 * u))), 0.65),
          lift: (u, k, w) => w * (0.28 * Math.abs(k) + 0.05 * Math.sin(u * TAU * 3) * Math.abs(k)),
          paint: (_u, k, o) => blend(0x35602a, 0x557a32, Math.abs(k), shade, o),
        });
      }
    }
    m.strand(start, path(stem, 6), 5);
  }
  return m.build();
}
