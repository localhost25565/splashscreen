// Reef Salt Mix: a small bucket of sea salt, as reef salt is sold: white plastic with stacking rings under the rim, a
// sea-blue snap-on lid with pull tabs, a wire handle with a grip, a printed label round the front, and a little salt spilled at
// its foot. About 1 tall; the origin is on the ground under its middle, the label faces +Z.
import type { BufferGeometry } from "three";
import { rng } from "#models/geo";
import { GEAR, GearMesher, PRINT, STEEL, TAU, v3 } from "./kit";

const WHITE = 0xe9ebe6, BLUE = 0x1f6fae;

export function saltBucket(): BufferGeometry {
  const m = new GearMesher(), O = v3(0, 0, 0), Y = v3(0, 1, 0), r = rng(7);
  const wall = (y: number) => 0.405 + y * 0.075; // its radius at height y
  m.plastic(0.4).lathe(O, Y, [[0, 0.02], [0.36, 0.02], [0.37, 0], [0.395, 0], [wall(0.05), 0.05], [wall(0.66), 0.66], [0.5, 0.665], [0.5, 0.685], [wall(0.69), 0.69], [wall(0.73), 0.73], [0.505, 0.735], [0.505, 0.755], [wall(0.76), 0.76], [wall(0.84), 0.84], [0, 0.84]], 72, WHITE, 0.008);
  m.of(GEAR.PRINT, PRINT.SALT).sheet({ rows: 1, cols: 48, thick: 0.004, paint: 0xffffff, back: 0xffffff, skin: (u, v) => [v, u], at: (u, v, o) => {
    const a = (v - 0.5) * 3.7, y = 0.1 + 0.5 * u, w = wall(y) + 0.003;
    return o.set(Math.sin(a) * w, y, Math.cos(a) * w);
  } });
  // ---- the lid: a skirt over the rim, a sunken top with stiffening rings, tabs to pull it up by
  m.plastic(0.5).lathe(O, Y, [[0.47, 0.8], [0.515, 0.8], [0.522, 0.885], [0.5, 0.905], [0.465, 0.905], [0.45, 0.875], [0.33, 0.872], [0.32, 0.882], [0.3, 0.882], [0.29, 0.872], [0.12, 0.872], [0.11, 0.88], [0, 0.88]], 72, BLUE, 0.01);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.39;
    m.plastic(0.5).box(v3(Math.sin(a) * 0.52, 0.795, Math.cos(a) * 0.52), 0.05, 0.03, 0.05, BLUE, { ease: 0.01 });
  }
  // ---- the handle: a wire from ear to ear, hanging down behind, a plastic grip on its middle
  for (const s of [-1, 1]) m.plastic(0.4).lathe(v3(s * 0.455, 0.71, 0), v3(s, 0, 0), [[0, 0], [0.055, 0], [0.05, 0.06], [0, 0.065]], 22, WHITE, 0.012);
  const arc = (t: number) => v3(0.535 * Math.cos(t), 0.71 + 0.52 * Math.sin(t) * 0.42, -0.6 * Math.sin(t));
  m.metal(0.7).tube(Array.from({ length: 41 }, (_, i) => arc((i / 40) * Math.PI)), 0.0125, 10, STEEL);
  m.plastic(0.4).tube(Array.from({ length: 13 }, (_, i) => arc((0.4 + (i / 12) * 0.2) * Math.PI)), (u) => 0.036 - 0.006 * Math.abs(Math.sin(u * Math.PI * 4)), 16, WHITE);
  // ---- spilled salt: a small drift of grains, a few of them bigger
  for (let i = 0; i < 150; i++) {
    const a = 0.42 + (r() + r() - 1) * 0.42, d = 0.5 + r() * r() * 0.24, s = i < 14 ? 0.014 + r() * 0.012 : 0.006 + r() * 0.007;
    m.of(GEAR.SALT, 0, r()).grain(v3(Math.sin(a) * d, s * 0.7, Math.cos(a) * d), s, r() * 6, 0xe4ecee);
  }
  return m.build();
}
