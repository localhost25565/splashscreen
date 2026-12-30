// What a piece of decor or a plant has under the ground is never seen, so it isn't drawn: its mesh gets a copy of the model
// without the triangles that lie in the bed. The copy shares the model's vertices and only has a shorter list of triangles.
// Where a triangle would come out under the glass floor (a piece sunk into a thin or bare bed) it is cut along the glass.
import { BufferAttribute, BufferGeometry, type Matrix4 } from "three";

/** the bed hides what lies this deep in it (its top is drawn on a grid, so it can dip a little between two points) */
const HIDDEN = 0.07;

/**
 * `g` as it shows when it stands at `m`, or null when all of it does. `ground`: how high the ground is at (x, z);
 * `top`: nowhere round the piece is it higher than this; `floor`: the inside of the glass floor.
 */
export function withoutBuried(g: BufferGeometry, m: Matrix4, ground: (x: number, z: number) => number, top: number, floor: number): BufferGeometry | null {
  const pos = g.getAttribute("position"), n = pos.count, e = m.elements, y = new Float32Array(n), under = new Uint8Array(n);
  let any = false;
  for (let i = 0; i < n; i++) {
    const a = pos.getX(i), b = pos.getY(i), c = pos.getZ(i);
    y[i] = e[1] * a + e[5] * b + e[9] * c + e[13];
    if (y[i] > top - HIDDEN && y[i] > floor) continue;
    const x = e[0] * a + e[4] * b + e[8] * c + e[12], z = e[2] * a + e[6] * b + e[10] * c + e[14];
    if (y[i] < Math.max(floor, ground(x, z) - HIDDEN)) any = !!(under[i] = 1);
  }
  if (!any) return null;

  const from = g.index, count = from ? from.count : n, idx: number[] = [];
  /** new vertices on the glass: each lies `t` of the way from `a` to `b` */
  const cuts: { a: number; b: number; t: number }[] = [], made = new Map<number, number>();
  const between = (a: number, b: number) => {
    if (a > b) [a, b] = [b, a];
    const key = a * n + b;
    let v = made.get(key);
    if (v === undefined) {
      made.set(key, (v = n + cuts.length));
      cuts.push({ a, b, t: (floor - y[a]) / (y[b] - y[a]) });
    }
    return v;
  };
  const poly: number[] = [];
  let gone = 0;
  for (let i = 0; i < count; i += 3) {
    const t = from ? [from.getX(i), from.getX(i + 1), from.getX(i + 2)] : [i, i + 1, i + 2];
    if (under[t[0]] && under[t[1]] && under[t[2]]) {
      gone++;
      continue;
    }
    if (y[t[0]] >= floor && y[t[1]] >= floor && y[t[2]] >= floor) {
      idx.push(t[0], t[1], t[2]);
      continue;
    }
    poly.length = 0;
    for (let k = 0; k < 3; k++) {
      const a = t[k], b = t[(k + 1) % 3];
      if (y[a] >= floor) poly.push(a);
      if (y[a] >= floor !== y[b] >= floor) poly.push(between(a, b));
    }
    for (let k = 1; k + 1 < poly.length; k++) idx.push(poly[0], poly[k], poly[k + 1]);
  }
  if (!gone && !cuts.length) return null;

  const out = new BufferGeometry(), total = n + cuts.length;
  for (const [name, at] of Object.entries(g.attributes) as [string, BufferAttribute][]) {
    if (!cuts.length) {
      out.setAttribute(name, at);
      continue;
    }
    const s = at.itemSize, src = at.array, all = new (src.constructor as new (n: number) => typeof src)(total * s);
    all.set(src);
    cuts.forEach(({ a, b, t }, i) => {
      for (let k = 0; k < s; k++) all[(n + i) * s + k] = src[a * s + k] + (src[b * s + k] - src[a * s + k]) * t;
    });
    out.setAttribute(name, new BufferAttribute(all, s, at.normalized));
  }
  out.setIndex(new BufferAttribute(total > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  // (still the whole piece's size: that is what keeps it inside the glass)
  if (!g.boundingBox) g.computeBoundingBox();
  if (!g.boundingSphere) g.computeBoundingSphere();
  out.boundingBox = g.boundingBox;
  out.boundingSphere = g.boundingSphere;
  out.userData.shared = !cuts.length;
  return out;
}

/** free a copy made above, but not the vertices it shares with its model */
export function dropCopy(g: BufferGeometry) {
  if (g.userData.shared) for (const name of Object.keys(g.attributes)) g.deleteAttribute(name);
  g.dispose();
}
