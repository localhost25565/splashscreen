// Bromeliad (Neoregelia): a flat rosette of stiff, glossy strap leaves with short pointed tips, wrapped tight round a
// cup that holds water. The outer leaves are green and freckled with maroon; the ones round the cup flush red. It sits
// on wood and stone as much as on the ground. About 16 cm across and 8 cm tall.
import { Color, type BufferGeometry } from "three";
import { valueNoise } from "#models/critters/kit";
import { rng } from "#models/geo";
import { path } from "#models/scape/mesher";
import { blend, grow, LeafMesher, rightOf, rows, smooth, v3, VEIN } from "./blade";

const US = rows(14, 0.9, 0.94, 0.975), RED = new Color(0xc42f3c), SPOT = new Color(0x6e2630), TIP = new Color(0x8a2f34);

export function bromeliad(): BufferGeometry {
  const r = rng(91), m = new LeafMesher(), N = 22, c = new Color();
  m.soft = 0; // stiff: it holds still
  for (let i = 0; i < N; i++) {
    const age = 1 - i / (N - 1), a = i * 2.39996 + (r() - 0.5) * 0.2, out = v3(Math.cos(a), 0, Math.sin(a));
    const len = (0.34 + 0.56 * smooth(0, 0.75, age)) * (0.9 + r() * 0.2), up = 1.9 - 1.55 * age, wide = 0.085 + 0.035 * age;
    const line = grow(v3(out.x * 0.035, 0.02 + 0.09 * (1 - age), out.z * 0.035), v3(out.x, up, out.z), len, US, (_u, du, d) => (d.y -= du * (0.35 + 0.75 * age)));
    const shade = 0.82 + r() * 0.3, seed = r() * 40;
    const start = m.count;
    m.blade({
      line, us: US, side: rightOf(out), cols: 4, kind: VEIN.STRAP,
      half: (u) => wide * (u < 0.86 ? 0.85 + 0.15 * Math.sin(Math.PI * u) : 0.92 * Math.sqrt(Math.max(0, 1 - ((u - 0.86) / 0.14) ** 2))),
      lift: (u, k, w) => w * (0.35 + 0.9 * (1 - smooth(0, 0.35, u))) * k * k, // troughed, and wrapped round the cup at the foot
      paint: (u, k, o) => {
        blend(0x3f7a2c, 0x74a63a, u * 0.8 + (1 - age) * 0.3, shade, o);
        const speck = valueNoise(u * 34 + seed, k * 7, seed);
        if (speck > 0.62) o.lerp(SPOT, Math.min(0.75, (speck - 0.62) * 4) * age);
        o.lerp(RED, Math.min(1, (1 - smooth(0.18, 0.62, age)) * (1 - smooth(0.45, 0.95, u))));
        o.lerp(TIP, smooth(0.9, 0.99, u));
      },
    });
    m.strand(start, line, 9);
  }
  // the stem under it, and a few wiry roots that hold on
  m.skin(VEIN.PLAIN);
  m.tube(path([v3(0, -0.05, 0), v3(0, 0.02, 0), v3(0, 0.09, 0)], 4), 10, (u) => 0.075 * (1 - 0.3 * u), (_u, _a, _n, _p, o) => o.copy(blend(0x6a4a2c, 0x7a6a34, 0.5, 1, c)));
  for (let i = 0; i < 9; i++) {
    const a = i * 0.71 + r(), d = 0.14 + r() * 0.12;
    m.tube(path([v3(0, 0, 0), v3(Math.cos(a) * d * 0.6, 0.03, Math.sin(a) * d * 0.6), v3(Math.cos(a) * d, -0.05, Math.sin(a) * d)], 6), 4, () => 0.008, (_u, _a, _n, _p, o) => o.setHex(0x4a3420));
  }
  return m.build();
}
