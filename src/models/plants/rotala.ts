// Rotala (Rotala rotundifolia): slim upright stems, leaves in facing pairs that turn a quarter from one pair to the next,
// small and round, green below and rosy toward the growing tips. About 16 cm tall.
import { Color, type BufferGeometry } from "three";
import { rng } from "#models/geo";
import { path } from "#models/scape/mesher";
import { blend, grow, LeafMesher, rightOf, rows, TAU, v3, VEIN } from "./blade";

const US = rows(5, 0.04, 0.9, 0.97), ROSE = new Color(0xd9705a);

export function rotala(): BufferGeometry {
  const r = rng(177), m = new LeafMesher();
  for (let s = 0; s < 9; s++) {
    const a = s * 2.39996, d = 0.02 + 0.2 * Math.sqrt(s / 9), len = (1.05 + r() * 0.55) * (1 - d * 0.6), lean = 0.06 + d * 0.7;
    const foot = v3(Math.cos(a) * d, -0.03, Math.sin(a) * d), sway = r() * TAU;
    const stem = grow(foot, v3(Math.cos(a) * lean, 1, Math.sin(a) * lean), len, rows(16), (u, du, way) => {
      way.x += Math.cos(sway + u * 5) * du * 0.25;
      way.z += Math.sin(sway + u * 4) * du * 0.25;
      way.y += du * 0.3;
    });
    const start = m.count;
    m.skin(VEIN.PLAIN);
    m.tube(stem, 5, (u) => 0.013 * (1 - 0.6 * u), (u, _a, _n, _p, o) => blend(0x7a8a3a, 0xc06a50, u * u, 1, o));
    const pairs = 13;
    for (let i = 1; i <= pairs; i++) {
      const u = i / pairs, f = u * 16, j = Math.min(15, Math.floor(f)), at = stem[j].clone().lerp(stem[j + 1], f - j);
      const size = (0.085 + 0.055 * Math.sin(Math.PI * Math.min(1, u * 0.9))) * (u > 0.93 ? 0.6 : 1) * (0.85 + r() * 0.3), shade = 0.85 + r() * 0.3, rosy = Math.max(0, u - 0.55) * 2;
      for (const side of [0, Math.PI]) {
        const h = a + i * (Math.PI / 2) + side + (r() - 0.5) * 0.3, out = v3(Math.cos(h), 0, Math.sin(h));
        const line = grow(at, out.clone().setY(0.25 + 0.9 * u * u), size, US, (_u, du, way) => (way.y -= du * 0.5));
        m.blade({
          line, us: US, side: rightOf(out), cols: 2, kind: VEIN.BROAD,
          half: (v) => size * 0.36 * Math.sqrt(Math.max(0, Math.sin(Math.PI * (0.06 + 0.93 * v)))),
          lift: (_v, k, w) => w * 0.25 * k * k,
          paint: (v, _k, o) => blend(0x4f8f2a, 0x8fc444, u, shade, o).lerp(ROSE, Math.min(0.8, rosy * (0.5 + 0.5 * v))),
        });
      }
    }
    m.strand(start, stem, 2.5);
  }
  return m.build();
}
