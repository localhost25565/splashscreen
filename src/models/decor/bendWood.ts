// Driftwood and spider wood can be bent to shape: each main branch turns about where it grows from the trunk, a little more
// with every step along it, so it curves instead of breaking, and what grows on it goes along. A bend is three numbers a
// branch (the axis it turns about, as long as the angle, radians); none at all is the wood as it was bought.
import { BufferAttribute, BufferGeometry, MathUtils, Matrix3, Matrix4, Quaternion, Vector3 } from "three";

/** one branch or twig of the model as it was built (`userData.limbs`), a tube round a line */
export interface Limb {
  /** its first vertex, and how many go round it; the last vertex is the point at its tip */
  from: number;
  sides: number;
  line: Vector3[];
  /** the branch it grows on and where along that one's line; -1: on none */
  parent: number;
  at: number;
  /** a branch the player can bend, from this far along it (0..1) */
  bends?: number;
}
export const limbsOf = (g: BufferGeometry) => (g.userData.limbs as Limb[] | undefined) ?? [];

/** the pieces that can be bent */
export const BENDABLE = new Set(["wood", "branch"]);
/** how far a branch can be bent (radians) */
export const MOST_BEND = 0.75;
/** the share of a branch over which it curves */
const CURVE = 0.55;

/** where a branch's line has gone, and how each step of it is turned */
interface Bent {
  line: Vector3[];
  turn: Quaternion[];
}
const _v = new Vector3(), _q = new Quaternion(), _axis = new Vector3(), _m3 = new Matrix3(), _m4 = new Matrix4();
const NONE = new Quaternion();
/** where a branch is held: its tip, or for one that goes into the ground the last of it that shows */
const gripOf = (l: Limb) => {
  let i = l.line.length - 1;
  while (i > 1 && l.line[i].y < 0.08) i--;
  return i;
};

const turnOf = (bend: readonly number[], k: number, out: Quaternion) => {
  const a = Math.hypot((_axis.x = bend[k * 3] ?? 0), (_axis.y = bend[k * 3 + 1] ?? 0), (_axis.z = bend[k * 3 + 2] ?? 0));
  return a < 1e-5 ? out.identity() : out.setFromAxisAngle(_axis.divideScalar(a), Math.min(a, MOST_BEND));
};

/** the lines of all the branches once bent (a branch comes after the one it grows on) */
function bentLimbs(limbs: readonly Limb[], bend: readonly number[]): Bent[] {
  const out: Bent[] = [];
  let k = 0;
  for (const l of limbs) {
    const p = l.parent < 0 ? null : { q: out[l.parent].turn[l.at], a: limbs[l.parent].line[l.at], b: out[l.parent].line[l.at] };
    const own = l.bends === undefined ? NONE.clone() : turnOf(bend, k++, new Quaternion()), n = l.line.length, line: Vector3[] = [], turn: Quaternion[] = [];
    for (let i = 0; i < n; i++) {
      const w = l.bends === undefined ? 0 : MathUtils.smoothstep(i / (n - 1), l.bends, Math.min(1, l.bends + CURVE));
      turn.push((p ? p.q.clone() : new Quaternion()).multiply(_q.identity().slerp(own, w)));
      if (i) line.push(_v.subVectors(l.line[i], l.line[i - 1]).applyQuaternion(turn[i]).add(line[i - 1]).clone());
      else line.push(p ? l.line[0].clone().sub(p.a).applyQuaternion(p.q).add(p.b) : l.line[0].clone());
    }
    out.push({ line, turn });
  }
  return out;
}

/** the model `rest` bent. Its own geometry (free it), but for the colors */
export function bendWood(rest: BufferGeometry, bend: readonly number[]): BufferGeometry {
  const limbs = limbsOf(rest), bent = bentLimbs(limbs, bend), g = new BufferGeometry();
  const pos = (rest.getAttribute("position") as BufferAttribute).clone(), nor = (rest.getAttribute("normal") as BufferAttribute).clone(), p = pos.array, n = nor.array;
  limbs.forEach((l, i) => {
    const { line, turn } = bent[i], count = l.line.length * l.sides + 1;
    for (let r = 0; r < l.line.length; r++) {
      const e = _m3.setFromMatrix4(_m4.makeRotationFromQuaternion(turn[r])).elements, a = l.line[r], b = line[r];
      const end = r === l.line.length - 1 ? l.from + count : l.from + (r + 1) * l.sides;
      for (let v = (l.from + r * l.sides) * 3; v < end * 3; v += 3) {
        const x = p[v] - a.x, y = p[v + 1] - a.y, z = p[v + 2] - a.z, nx = n[v], ny = n[v + 1], nz = n[v + 2];
        p[v] = e[0] * x + e[3] * y + e[6] * z + b.x;
        p[v + 1] = e[1] * x + e[4] * y + e[7] * z + b.y;
        p[v + 2] = e[2] * x + e[5] * y + e[8] * z + b.z;
        n[v] = e[0] * nx + e[3] * ny + e[6] * nz;
        n[v + 1] = e[1] * nx + e[4] * ny + e[7] * nz;
        n[v + 2] = e[2] * nx + e[5] * ny + e[8] * nz;
      }
    }
  });
  g.setAttribute("position", pos);
  g.setAttribute("normal", nor);
  for (const k of Object.keys(rest.attributes)) if (k !== "position" && k !== "normal") g.setAttribute(k, (rest.getAttribute(k) as BufferAttribute).clone());
  g.setIndex(rest.index!.clone());
  g.computeBoundingSphere();
  return g;
}

/** where the branches that can be bent are held (their tips), as they are now, in the model's space */
export function bendTips(rest: BufferGeometry, bend: readonly number[]): Vector3[] {
  const limbs = limbsOf(rest), bent = bentLimbs(limbs, bend);
  return limbs.flatMap((l, i) => (l.bends === undefined ? [] : [bent[i].line[gripOf(l)]]));
}

/** bend branch `k` until its tip is as near to `to` (model space) as it goes; the others keep their bend */
export function bendToward(rest: BufferGeometry, bend: readonly number[], k: number, to: Vector3): number[] {
  const limbs = limbsOf(rest), grips = limbs.flatMap((l, i) => (l.bends === undefined ? [] : [i])), i = grips[k], out = grips.flatMap((_, j) => [0, 1, 2].map((c) => bend[j * 3 + c] ?? 0));
  if (i === undefined) return out;
  const l = limbs[i], root = Math.round(l.bends! * (l.line.length - 1)), a = new Vector3(), b = new Vector3(), d = new Quaternion(), q = new Quaternion();
  // (the branch curves, so its tip turns a little less than its bend says: a few rounds get it there)
  for (let round = 0; round < 6; round++) {
    const { line } = bentLimbs(limbs, out)[i], up = l.parent < 0 ? NONE : bentLimbs(limbs, out)[l.parent].turn[l.at];
    a.subVectors(line[gripOf(l)], line[root]).normalize();
    b.subVectors(to, line[root]);
    if (b.lengthSq() < 1e-6) break;
    d.setFromUnitVectors(a, b.normalize());
    turnOf(out, k, q).premultiply(_q.copy(up)).premultiply(d).premultiply(_q.copy(up).invert());
    if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    const angle = 2 * Math.acos(Math.min(1, q.w)), s = Math.sqrt(Math.max(0, 1 - q.w * q.w)), t = s < 1e-5 ? 0 : Math.min(angle, MOST_BEND) / s;
    out[k * 3] = q.x * t;
    out[k * 3 + 1] = q.y * t;
    out[k * 3 + 2] = q.z * t;
  }
  return out;
}

/** a bend as it is saved: to half a degree, or undefined when nothing is bent */
export function tidyBend(bend: readonly number[]): number[] | undefined {
  const out = bend.map((x) => Math.round(x * 100) / 100 || 0);
  return out.some((x) => x) ? out : undefined;
}

type Part = { x: number; z: number; r: number; h: number; walk?: boolean };
/** the round posts pets swim round (config/catalog.ts), gone along with the branches they stand for */
export function bendParts<T extends Part>(rest: BufferGeometry, bend: readonly number[], parts: readonly T[]): T[] {
  const limbs = limbsOf(rest), bent = bentLimbs(limbs, bend);
  return parts.map((p) => {
    let best = Infinity, by: Vector3 | null = null;
    limbs.forEach((l, i) => {
      if (l.parent >= 0 && l.bends === undefined) return; // (not the twigs)
      l.line.forEach((q, r) => {
        const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2 + (q.y - p.h * 0.9) ** 2;
        if (d < best) (best = d), (by = _v.subVectors(bent[i].line[r], q).clone());
      });
    });
    const v = by as Vector3 | null;
    return v ? { ...p, x: p.x + v.x, z: p.z + v.z, h: Math.max(0.12, p.h + v.y) } : p;
  });
}
