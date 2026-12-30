// Shared helper for decor models: vertex welding.
import { type BufferAttribute, BufferGeometry, Float32BufferAttribute } from "three";

/** Merge duplicate vertices into an indexed geometry so normals come out smooth. */
export function weld(g: BufferGeometry) {
  // walk triangles in order; read through the index if the source already has one
  const src = g.index ? g.toNonIndexed() : g;
  const p = src.getAttribute("position") as BufferAttribute;
  const map = new Map<string, number>();
  const verts: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    let v = map.get(k);
    if (v === undefined) {
      v = verts.length / 3;
      verts.push(p.getX(i), p.getY(i), p.getZ(i));
      map.set(k, v);
    }
    idx.push(v);
  }
  const out = new BufferGeometry();
  out.setAttribute("position", new Float32BufferAttribute(verts, 3));
  out.setIndex(idx);
  if (src !== g) src.dispose();
  g.dispose();
  return out;
}
