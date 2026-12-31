// Dwarf Hairgrass (Eleocharis acicularis): many hair-thin, round leaves in little tufts joined by pale runners, bright
// green and bending every which way at the tips. About 5 cm tall.
import { Color, type BufferGeometry } from "three";
import { rng } from "#models/geo";
import { path } from "#models/scape/mesher";
import { blend, grow, LeafMesher, rows, TAU, v3, VEIN } from "./blade";

export function hairgrass(): BufferGeometry {
  const r = rng(131), m = new LeafMesher(), c = new Color(), us = rows(6);
  const tufts = [{ x: 0, z: 0 }, ...Array.from({ length: 11 }, (_, i) => {
    const a = i * 2.39996, d = 0.12 + 0.24 * Math.sqrt((i + 0.5) / 11);
    return { x: Math.cos(a) * d, z: Math.sin(a) * d };
  })];
  tufts.forEach((t, n) => {
    if (n) m.tube(path([v3(t.x * 0.45, 0.03, t.z * 0.45), v3(t.x * 0.75, 0.055, t.z * 0.75), v3(t.x, 0.03, t.z)], 6), 4, () => 0.006, (_u, _a, _n, _p, o) => o.setHex(0xc4d29a));
    for (let i = 0; i < 15; i++) {
      const a = r() * TAU, lean = 0.05 + r() * 0.45, len = (0.22 + r() * 0.34) * (n ? 0.9 : 1.1), bend = 0.3 + r() * 1.4, shade = 0.8 + r() * 0.4;
      const line = grow(v3(t.x + Math.cos(a) * 0.012, 0.01, t.z + Math.sin(a) * 0.012), v3(Math.cos(a) * lean, 1, Math.sin(a) * lean), len, us, (u, du, d) => {
        d.x += Math.cos(a) * du * bend * u;
        d.z += Math.sin(a) * du * bend * u;
        d.y -= du * bend * u * u;
      });
      const start = m.count;
      m.skin(VEIN.LAWN);
      m.tube(line, 3, (u) => 0.0052 * (1 - 0.7 * u), (u, _a, _n, _p, o) => o.copy(blend(0x3d7d26, 0x9ed852, u, shade, c)));
      m.skin(VEIN.PLAIN);
      m.strand(start, line, 2);
    }
  });
  return m.build();
}
