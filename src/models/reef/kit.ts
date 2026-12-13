// Building blocks for the reef pieces: a light swept tube (tentacles, coral branches) whose radius can swell and
// narrow along its length and that closes in a rounded tip, colored per vertex. Cheaper than critters/kit's tube()
// (no separate tip ball, few sides), since a reef piece has dozens of them.
import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Vector3 } from "three";
import type { V3 } from "#models/critters/kit";

const _c = new Color();
const _p = new Vector3();
const _t = new Vector3();
const _n = new Vector3();
const _b = new Vector3();
const _up = new Vector3(0, 1, 0);

/**
 * A closed tube along `pts`: radius `rad(u)` (u 0 root .. 1 tip), `sides` around and `rings` along. The tip is
 * rounded off over its last `cap` of the length; the root is left open (bury it in whatever it grows from).
 * `paint(u, around, out)` colors it (around 0..1).
 */
export function sweep(pts: V3[], rad: (u: number) => number, paint: (u: number, around: number, out: Color) => void, sides = 6, rings = 10, cap = 0.12): BufferGeometry {
  const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)));
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  // a frame that doesn't twist: start from any normal, then carry it along
  curve.getTangentAt(0, _t);
  _n.copy(Math.abs(_t.y) > 0.9 ? new Vector3(1, 0, 0) : _up).cross(_t).normalize();
  for (let i = 0; i <= rings; i++) {
    const u = i / rings;
    curve.getPointAt(u, _p);
    curve.getTangentAt(u, _t);
    _n.addScaledVector(_t, -_n.dot(_t)).normalize();
    _b.crossVectors(_t, _n).normalize();
    // round the tip: the radius eases to 0 like a hemisphere over the last `cap`
    const k = u > 1 - cap ? Math.sqrt(Math.max(0, 1 - ((u - (1 - cap)) / cap) ** 2)) : 1;
    const r = rad(u) * k;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const cx = Math.cos(a), sy = Math.sin(a);
      pos.push(_p.x + (_n.x * cx + _b.x * sy) * r, _p.y + (_n.y * cx + _b.y * sy) * r, _p.z + (_n.z * cx + _b.z * sy) * r);
      paint(u, j / sides, _c);
      col.push(_c.r, _c.g, _c.b);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + ((j + 1) % sides);
      idx.push(a, b, a + sides, b, b + sides, a + sides); // outward-facing
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
