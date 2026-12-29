// Cushion Moss (Leucobryum glaucum): a plump, tight mound of countless upright shoots, pale gray-green at the tips and
// darker down between them. About 8 cm across and 3 cm high.
import { Color, type BufferGeometry } from "three";
import { rng } from "#models/geo";
import { blend, grow, LeafMesher, rows, TAU, v3, VEIN } from "./blade";

export function cushionMoss(): BufferGeometry {
  const r = rng(63), m = new LeafMesher(), c = new Color(), RX = 0.4, RZ = 0.34, H = 0.2;
  m.sway = (y) => y;
  /** the mound under the shoots: a closed dome with a lumpy outline */
  const at = (i: number, j: number) => {
    const a = (j / 28) * TAU, d = i / 8, k = 1 + 0.09 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7);
    const x = Math.cos(a) * RX * d * k, z = Math.sin(a) * RZ * d * k;
    m.spot(x, z);
    return v3(x, H * Math.sqrt(Math.max(0, 1 - d * d)) * (1 + 0.12 * Math.sin(x * 19) * Math.sin(z * 23)) - 0.02, z);
  };
  m.skin(VEIN.MAT);
  const top = m.vert(at(0, 0), blend(0x6e9a55, 0, 0, 1, c));
  for (let i = 1; i <= 8; i++) for (let j = 0; j < 28; j++) m.vert(at(i, j), blend(0x55813f, 0x7fa862, r(), 1, c));
  for (let j = 0; j < 28; j++) {
    const n = (j + 1) % 28;
    m.tri(top, top + 1 + n, top + 1 + j);
    for (let i = 0; i < 7; i++) {
      const a = top + 1 + i * 28 + j, b = top + 1 + i * 28 + n;
      m.tri(a, b, a + 28);
      m.tri(b, b + 28, a + 28);
    }
  }
  m.spot(0, 0);
  m.skin(VEIN.PLAIN);
  const us = rows(2);
  for (let i = 0; i < 620; i++) {
    const a = i * 2.39996, d = Math.sqrt((i + 0.5) / 620) * 0.97, x = Math.cos(a) * RX * d, z = Math.sin(a) * RZ * d;
    const y = H * Math.sqrt(1 - d * d) * (1 + 0.12 * Math.sin(x * 19) * Math.sin(z * 23)) - 0.035;
    const out = v3(x / RX, 0, z / RZ).multiplyScalar(d * 0.9), len = 0.035 + r() * 0.03, shade = 0.8 + r() * 0.35;
    const line = grow(v3(x, y, z), v3(out.x + (r() - 0.5) * 0.7, 1 - d * 0.6, out.z + (r() - 0.5) * 0.7), len, us, () => {});
    m.tube(line, 3, (u) => 0.0085 * (1 - 0.85 * u), (u, _a, _n, _p, o) => blend(0x4d7a3a, 0xbcd8a2, u, shade, o));
  }
  return m.build();
}
