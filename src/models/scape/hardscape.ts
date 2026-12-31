// The scenery's bones: driftwood that forks and reaches through the tank, and boulders with worn, pitted faces. Both
// are painted with moss and silt where they face up.
import { Color, IcosahedronGeometry, MathUtils, Vector3, type BufferAttribute, type BufferGeometry } from "three";
import { valueNoise } from "#models/critters/kit";
import type { Limb } from "#models/decor/bendWood";
import { weld } from "#models/decor/kit";
import { rng } from "#models/geo";
import { Mesher, path } from "./mesher";

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const { smoothstep, clamp } = MathUtils;
const _c = new Color(), _d = new Color();

/** a point on a piece where something can grow: where it is, which way is out, and how thick the piece is there */
export interface Perch {
  at: Vector3;
  out: Vector3;
  r: number;
}

/**
 * A piece of driftwood, `reach` long along +x and about `height` tall, rooted in the gravel at the origin: a gnarled
 * trunk that forks into branches and thin twigs. Returns places along its top for moss and small plants (`perches`), and
 * the line of the trunk itself (`trunk`), for pets to swim round.
 */
export function driftRoot(seed: number, reach: number, height: number): { geo: BufferGeometry; perches: Perch[]; trunk: Perch[] } {
  const r = rng(seed), m = new Mesher();
  const perches: Perch[] = [], trunk: Perch[] = [], limbs: Limb[] = [];
  const bark = (u: number, a: number, n: Vector3, p: Vector3, o: Color) => {
    // long grain running up the branch, darker in its furrows, worn pale along the ridges
    const grain = valueNoise(Math.cos(a) * 3.2 + u * 1.5, Math.sin(a) * 3.2, u * 7, seed);
    const worn = valueNoise(p.x * 2.1, p.y * 2.1, p.z * 2.1, seed + 9);
    o.setHex(0x2e1c10).lerp(_c.setHex(0x8a6038), smoothstep(grain, 0.2, 0.85)).lerp(_c.setHex(0xb99266), smoothstep(worn, 0.62, 0.95) * 0.5);
    const moss = smoothstep(n.y + (worn - 0.5) * 1.1, 0.35, 0.95) * smoothstep(p.y, 0.05, 0.4);
    o.lerp(_c.setHex(0x3a5e20).lerp(_d.setHex(0x7ba33a), worn), moss * 0.75);
  };
  const grow = (from: Vector3, dir: Vector3, len: number, rad: number, depth: number, parent = -1, on = 0, bends?: number) => {
    const pts: Vector3[] = [from.clone()];
    const at = from.clone(), d = dir.clone().normalize();
    const steps = depth === 0 ? 3 : 4;
    for (let i = 0; i < steps; i++) {
      // each stretch bends its own way, with the branch lifting toward the light
      d.add(v((r() - 0.5) * 0.7, (r() - 0.35) * 0.55, (r() - 0.5) * 0.7)).normalize();
      at.addScaledVector(d, len / steps);
      at.y = clamp(at.y, 0.12, height * 1.08);
      pts.push(at.clone());
    }
    const segs = depth === 2 ? 34 : depth === 1 ? 20 : 11;
    const line = path(pts, segs);
    const tw = r() * 6;
    const me = limbs.push({ from: m.count, sides: depth === 2 ? 14 : depth === 1 ? 9 : 6, line, parent, at: on, bends }) - 1;
    m.tube(line, depth === 2 ? 14 : depth === 1 ? 9 : 6,
      (u, a) => rad * (1 - 0.72 * Math.pow(u, 0.85)) * (1 + 0.16 * Math.sin(a * 3 + u * 5 + tw) + 0.34 * (valueNoise(Math.cos(a) * 1.4 + tw, Math.sin(a) * 1.4, u * (depth === 2 ? 7 : 4), seed) - 0.5)),
      bark);
    for (let i = 2; i < line.length - 1; i += depth === 2 ? 2 : 3) {
      const u = i / segs, here = { at: line[i], out: v(0, 1, 0), r: rad * (1 - 0.72 * Math.pow(u, 0.85)) };
      if (depth > 0) perches.push(here);
      if (depth === 2) trunk.push(here);
    }
    if (depth === 0) return;
    const kids = depth === 2 ? 5 : 3;
    for (let k = 0; k < kids; k++) {
      const u = 0.28 + (0.68 * (k + r() * 0.5)) / kids, i = Math.min(segs - 1, Math.round(u * segs));
      const t = v(0, 0, 0).subVectors(line[i + 1], line[i]).normalize();
      const side = v((r() - 0.5) * 1.6, 0.25 + r() * 0.9, (r() - 0.5) * 1.6).addScaledVector(t, 0.7).normalize();
      const rr = rad * (1 - 0.72 * Math.pow(u, 0.85));
      grow(line[i].clone().addScaledVector(side, -rr * 0.6), side, len * (0.38 + r() * 0.25) * (1 - 0.25 * u), rr * (0.55 + r() * 0.15), depth - 1, me, i, depth === 2 && k % 2 === 0 ? 0.06 : undefined); // (every other branch can be bent: more handles than that get in each other's way)
    }
  };
  grow(v(-0.12, -0.25, 0), v(0.75, 0.75 * (height / reach) + 0.25, 0), reach * 1.05, 0.13 + reach * 0.035, 2, -1, 0, 0.4);
  // two roots spread from its foot into the gravel, so it stands rather than sticks out
  for (const s of [-1, 1]) {
    const line = path([v(0.12, 0.28, 0), v(-0.1, 0.2, s * 0.22), v(-0.38, 0.05, s * 0.42), v(-0.62, -0.18, s * 0.55)], 12);
    limbs.push({ from: m.count, sides: 9, line, parent: -1, at: 0 });
    m.tube(line, 9,
      (u, a) => (0.1 + reach * 0.018) * (1 - 0.55 * u) * (1 + 0.2 * Math.sin(a * 3 + u * 4)), bark);
  }
  const geo = m.build();
  geo.userData.limbs = limbs;
  return { geo, perches, trunk };
}

export interface StoneLook {
  dark: number;
  mid: number;
  light: number;
  moss: number;
}
export const SLATE: StoneLook = { dark: 0x2f3638, mid: 0x6d7674, light: 0xb4bab2, moss: 0.8 };
export const REEF: StoneLook = { dark: 0x3a3340, mid: 0x857184, light: 0xc6a9b4, moss: 0 };

/** a boulder about 1 across, its worn faces cut by strata and pits; it rests on y = 0 with its foot sunk in */
export function boulder(seed: number, k: StoneLook, detail = 5): BufferGeometry {
  const g = weld(new IcosahedronGeometry(0.5, detail));
  const pos = g.getAttribute("position") as BufferAttribute;
  const p = v(0, 0, 0), n = v(0, 0, 0);
  const tilt = (seed % 7) * 0.13 - 0.35;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.copy(p).normalize();
    const big = valueNoise(n.x * 1.5, n.y * 1.5, n.z * 1.5, seed) - 0.5;
    const mid = valueNoise(n.x * 3.7, n.y * 3.7, n.z * 3.7, seed + 3) - 0.5;
    const small = valueNoise(n.x * 9, n.y * 9, n.z * 9, seed + 5) - 0.5;
    // strata: shallow ledges running across it at a slant
    const band = Math.abs(((n.y + n.x * tilt) * 3.4 + mid * 1.2) % 1);
    p.multiplyScalar(1 + big * 0.95 + mid * 0.36 + small * 0.12 - 0.07 * (1 - smoothstep(band, 0.05, 0.35)));
    p.y = p.y * 0.86 + 0.24;
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  const nor = g.getAttribute("normal") as BufferAttribute;
  const m = new Mesher();
  m.sway = (y) => y;
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nor, i);
    const a = valueNoise(p.x * 5, p.y * 7, p.z * 5, seed + 11), b = valueNoise(p.x * 14, p.y * 14, p.z * 14, seed + 13);
    c.setHex(k.dark).lerp(_c.setHex(k.mid), smoothstep(a, 0.15, 0.65)).lerp(_c.setHex(k.light), smoothstep(a * 0.6 + b * 0.5, 0.62, 0.95) * 0.7);
    c.multiplyScalar(0.62 + 0.38 * smoothstep(p.y, 0, 0.35)); // darker where it meets the bed
    const green = k.moss * smoothstep(n.y + (a - 0.5) * 1.2, 0.45, 1);
    c.lerp(_c.setHex(0x3f6424).lerp(_d.setHex(0x86a83e), b), green * 0.8);
    if (!k.moss) c.lerp(_c.setHex(a > 0.55 ? 0xb0568c : 0x8e5ab0), 0.5 * smoothstep(b + a, 1.05, 1.5)); // coralline algae
    m.vert(p, c);
  }
  const idx = g.index!;
  for (let i = 0; i < idx.count; i += 3) m.tri(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2));
  g.dispose();
  return m.build();
}

/** a small worn stone, sitting on y = 0 */
export function pebble(seed: number, tone: number): BufferGeometry {
  const g = weld(new IcosahedronGeometry(0.5, 2));
  const pos = g.getAttribute("position") as BufferAttribute;
  const p = v(0, 0, 0), m = new Mesher(), c = new Color();
  m.sway = (y) => y;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const k = valueNoise(p.x * 2.6, p.y * 2.6, p.z * 2.6, seed) - 0.5;
    p.multiplyScalar(1 + k * 0.6);
    p.y = p.y * 0.6 + 0.16;
    c.setHex(tone).multiplyScalar(0.7 + 0.6 * valueNoise(p.x * 6, p.y * 6, p.z * 6, seed + 2));
    m.vert(p, c);
  }
  const idx = g.index!;
  for (let i = 0; i < idx.count; i += 3) m.tri(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2));
  g.dispose();
  return m.build();
}
