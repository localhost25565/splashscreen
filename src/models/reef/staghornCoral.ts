// Staghorn Coral (Acropora cervicornis): a stony coral of round branches that fork as they grow, each ending in a pale
// growing tip. Tan-brown at the base, warmer up the branches, the tips cream with a lilac blush, as it looks in life.
// Each branch is one smooth tube whose root sinks deep into the branch it grows from, so the colony is one shape.
import type { BufferGeometry } from "three";
import { Color, MathUtils, Vector3 } from "three";
import { blob, combine, type V3 } from "#models/critters/kit";
import { rng } from "#models/geo";
import { sweep } from "./kit";

const BASE = 0x8f6e50;
const MID = 0xc29770;
const TIP = 0xf4e6ec;
const _c = new Color();

export function staghornCoral(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const r = rng(5);
  const top = 1.5;
  /** color by height in the colony, so a branch and the fork it grows from match where they meet */
  const shade = (y: number, o: Color) => o.setHex(BASE).lerp(_c.setHex(MID), MathUtils.clamp(y / top * 1.6, 0, 1));
  const grow = (from: Vector3, dir: Vector3, len: number, rad: number, depth: number) => {
    const end = from.clone().addScaledVector(dir, len);
    const mid = from.clone().lerp(end, 0.5).add(new Vector3((r() - 0.5) * 0.07, 0, (r() - 0.5) * 0.07));
    const root = from.clone().addScaledVector(dir, -rad * 2); // sunk well into the parent
    const y0 = root.y, y1 = end.y;
    const leaf = depth <= 0;
    parts.push(sweep([root.toArray() as V3, mid.toArray() as V3, end.toArray() as V3], (u) => rad * (1 - 0.3 * u), (u, _a, o) => {
      shade(MathUtils.lerp(y0, y1, u), o);
      // only the very ends of the colony are pale: the growing tips
      if (leaf) o.lerp(_c.setHex(TIP), MathUtils.smoothstep(u, 0.7, 0.97));
    }, 7, leaf ? 9 : 8, leaf ? 0.15 : 0.1));
    if (leaf) return;
    const kids = depth === 2 ? 3 : 2;
    for (let k = 0; k < kids; k++) {
      const at = from.clone().lerp(end, 0.45 + 0.4 * (k / kids) + r() * 0.05);
      const a = r() * Math.PI * 2;
      const d = dir.clone().add(new Vector3(Math.cos(a) * 0.65, 0.05, Math.sin(a) * 0.65)).normalize();
      if (d.y < 0.4) d.y = 0.4;
      grow(at, d.normalize(), len * (0.62 + r() * 0.15), rad * 0.72, depth - 1);
    }
    // the leader carries on upward past the last fork, to a tip of its own
    grow(end.clone().addScaledVector(dir, -rad * 1.5), dir.clone(), len * 0.4, rad * 0.8, 0);
  };
  const trunks: [number, number, number, number][] = [[0, 0, 0.05, 0.85], [0.3, 0.1, 0.55, 0.7], [-0.3, -0.05, -0.55, 0.68]];
  for (const [x, z, lean, len] of trunks) grow(new Vector3(x, 0.06, z), new Vector3(lean * 0.5, 1, (r() - 0.5) * 0.3).normalize(), len, 0.08, 2);
  // the crusted foot holding them together on the sand
  parts.push(blob([0, 0.04, 0], [0.42, 0.12, 0.32], (_x, y, _z, o) => shade(0.05 + y * 0.05, o), [0, 0, 0], [12, 7]));
  return combine(parts);
}
