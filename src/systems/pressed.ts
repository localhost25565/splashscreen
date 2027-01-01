// A plant close to the glass: its leaves give way to the pane and grow on along it, as they do in a real tank, so its foot can
// stand right up against the glass. The mesh gets a copy of its model with the leaves (Mesher.strand) bent.
import { BufferAttribute, BufferGeometry, Box3, Vector3, type Matrix4 } from "three";
import { bowlRadius, TANK } from "#config";
import type { Strands } from "#models/scape/mesher";
import { layLeaf, shapeOf } from "./leafBend";

/** a leaf's middle starts to turn this far from the glass, and never comes closer than that */
const NEAR = 0.16, LINE = 0.03;
/** the same for all the rest: the edges of the leaves, the stems */
const EDGE = 0.05, SKIN = 0.01;

/** how far from the glass what would be `gap` from it (less than 0: past it) ends up: always inside, and in the same order */
const ease = (gap: number, from: number, least: number) => (gap >= from ? gap : least + (from - least) ** 2 / (2 * from - least - gap));

/** bring a spot of the tank in from the glass; true if it had to move */
function bringIn(p: Vector3, from: number, least: number): boolean {
  const { x, z } = p;
  if (TANK.round) {
    const d = Math.hypot(x, z), r = bowlRadius(p.y);
    if (r - d >= from || d < 1e-6) return false;
    const to = Math.max(0, r - ease(r - d, from, least)) / d;
    p.x *= to;
    p.z *= to;
    return true;
  }
  const w = TANK.w / 2, d = TANK.d / 2;
  p.x = Math.sign(x) * (w - ease(w - Math.abs(x), from, least));
  p.z = Math.sign(z) * (d - ease(d - Math.abs(z), from, least));
  return p.x !== x || p.z !== z;
}

/** whether what fills `box` (in the tank's space) comes near the glass */
export function nearGlass(box: Box3): boolean {
  const x = Math.max(-box.min.x, box.max.x), z = Math.max(-box.min.z, box.max.z);
  if (TANK.round) return Math.hypot(x, z) > Math.min(bowlRadius(box.min.y), bowlRadius(box.max.y)) - NEAR;
  return x > TANK.w / 2 - NEAR || z > TANK.d / 2 - NEAR;
}

/**
 * Bend a leaf's middle (`rest`, from its foot up, in the tank's space) along the glass. It keeps its length: what has no room
 * outward goes up the pane, and under the surface of the water sideways along it. Null when nothing is in its way.
 */
export function alongGlass(rest: readonly Vector3[]): Vector3[] | null {
  const first = rest[0].clone(), out = [first], last = rest[rest.length - 1], n = new Vector3();
  let bent = bringIn(first, NEAR, LINE), sx = 0, sz = 0, rise = 0, way = 0;
  for (let i = 1; i < rest.length; i++) {
    const r = rest[i], from = out[i - 1], len = r.distanceTo(rest[i - 1]), dy = r.y - rest[i - 1].y;
    const p = new Vector3(r.x + sx, r.y + rise, r.z + sz), wx = p.x, wz = p.z;
    out.push(p);
    if (!bringIn(p, NEAR, LINE) && !bent) continue;
    bent = true;
    n.set(p.x - wx, 0, p.z - wz);
    // up (or on down, for a tip that hangs)
    const tall = Math.sqrt(Math.max(0, len * len - (p.x - from.x) ** 2 - (p.z - from.z) ** 2));
    const up = Math.min(1, Math.max(-1, (dy / (len || 1)) * 3 + 0.6));
    p.y = from.y + dy + Math.max(0, tall - Math.abs(dy)) * up;
    // (what grew under water stays under it, and nothing goes over the rim or into the ground)
    const top = r.y < TANK.level - 0.04 ? TANK.level - 0.04 : Math.max(r.y, TANK.h + TANK.head - 0.05);
    p.y = Math.max(Math.min(r.y, rest[0].y + 0.02), Math.min(top, p.y));
    const left = Math.sqrt(Math.max(0, tall * tall - (p.y - from.y) ** 2));
    if (p.y === top && left > 1e-4 && n.lengthSq() > 1e-10) {
      n.normalize();
      // the way it already leans, or else toward the middle of the pane
      const lean = -n.z * (last.x - rest[0].x) + n.x * (last.z - rest[0].z);
      way ||= Math.sign(Math.abs(lean) > 0.05 ? lean : n.z * r.x - n.x * r.z) || 1;
      sx += -n.z * left * way;
      sz += n.x * left * way;
      p.x += -n.z * left * way;
      p.z += n.x * left * way;
    }
    bringIn(p, LINE * 1.5, LINE); // (a bowl is narrower further up)
    rise = p.y - r.y;
  }
  return bent ? out : null;
}

/** `g` as it grows when it stands at `m`, its leaves bent along the glass; null when it is clear of it */
export function pressed(g: BufferGeometry, m: Matrix4): BufferGeometry | null {
  if (!g.boundingBox) g.computeBoundingBox();
  if (!nearGlass(new Box3().copy(g.boundingBox!).applyMatrix4(m))) return null;
  const from = g.getAttribute("position") as BufferAttribute, faced = g.getAttribute("normal") as BufferAttribute;
  const pos = from.clone(), nor = faced.clone(), inv = m.clone().invert(), strands = g.userData.strands as Strands | undefined, v = new Vector3();
  let moved = false;
  const list = strands?.list.map((l) => {
    const shape = shapeOf(l, from), line = alongGlass(shape.rest.map((p) => p.clone().applyMatrix4(m)));
    if (!line) return l;
    moved = true;
    for (const p of line) p.applyMatrix4(inv);
    layLeaf(shape, line, faced.array, pos.array, nor.array);
    return { ...l, line };
  });
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(m);
    if (!bringIn(v, EDGE, SKIN)) continue;
    moved = true;
    v.applyMatrix4(inv);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  if (!moved) return null;
  const out = new BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, a);
  out.setAttribute("position", pos);
  out.setAttribute("normal", nor);
  if (!g.getAttribute("aRest")) out.setAttribute("aRest", from); // (bites stay where they are on a leaf)
  out.setIndex(g.index);
  out.computeBoundingBox();
  out.computeBoundingSphere();
  const rise = g.userData.rise as ((p: Vector3) => Vector3) | undefined;
  out.userData = {
    ...g.userData,
    rise: (p: Vector3) => {
      rise?.(p);
      p.applyMatrix4(m);
      bringIn(p, NEAR, LINE);
      return p.applyMatrix4(inv);
    },
  };
  if (strands) out.userData.strands = { ...strands, list: list! } satisfies Strands;
  return out;
}

/** free a copy made above, but not what it shares with its model */
export function dropPressed(g: BufferGeometry) {
  for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
  g.setIndex(null);
  g.dispose();
}

const firm = new WeakMap<BufferGeometry, Vector3[]>();
/** the parts of a plant's model that don't give way: its stems and roots, and the foot of each leaf */
export function firmParts(g: BufferGeometry): Vector3[] {
  let out = firm.get(g);
  if (!out) {
    const pos = g.getAttribute("position"), leaf = new Uint8Array(pos.count), strands = (g.userData.strands as Strands | undefined)?.list ?? [];
    out = strands.map((s) => s.line[0]);
    for (const s of strands) leaf.fill(1, s.from, s.to);
    for (let i = 0; i < pos.count; i++) if (!leaf[i]) out.push(new Vector3().fromBufferAttribute(pos as BufferAttribute, i));
    firm.set(g, out);
  }
  return out;
}
