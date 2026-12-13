// Small solid parts the saltwater fish add to their lofted bodies: spines, cirri, tentacles.
import { Color, ConeGeometry, Quaternion, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { paint } from "#models/geo";

const _q = new Quaternion();
const _up = new Vector3(0, 1, 0);
const _tmp = new Color();

/** keep only what the fish merge needs */
export function plain(g: BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "color") n.deleteAttribute(k);
  return n;
}

/**
 * A slim cone from `base` pointing along `dir` (normalized here), `len` long and `r` wide at the base: the base sinks
 * `sink` of its length into the skin so it can never float. Colored base → tip.
 */
export function spike(base: Vector3, dir: Vector3, len: number, r: number, c0: number, c1: number, sink = 0.3, radial = 5) {
  const g = new ConeGeometry(r, len, radial, 1, true);
  g.translate(0, len / 2 - len * sink, 0);
  const d = dir.clone().normalize();
  g.applyQuaternion(_q.setFromUnitVectors(_up, d));
  g.translate(base.x, base.y, base.z);
  const lo = len * sink;
  return plain(paint(g, (x, y, z, o) => {
    const u = Math.min(1, Math.max(0, ((x - base.x) * d.x + (y - base.y) * d.y + (z - base.z) * d.z + lo) / len));
    o.setHex(c0).lerp(_tmp.setHex(c1), u);
  }));
}
