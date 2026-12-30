// Is a tap on this pet? A tap counts when it lands on the pet itself, however big or small it looks on screen.
import { Quaternion, Vector3, type Intersection, type Raycaster } from "three";
import type { FishModel } from "./fish";

const _c = new Vector3();
const _o = new Vector3();
const _d = new Vector3();
const _q = new Quaternion();
const _hits: Intersection[] = [];

/** how close the ray (_o, _d, in the pet's own frame) passes to its middle: 1 touches the ellipsoid of these half sizes */
function passes(x: number, y: number, z: number): number {
  const ox = _o.x / x, oy = _o.y / y, oz = _o.z / z, dx = _d.x / x, dy = _d.y / y, dz = _d.z / z;
  const a = dx * dx + dy * dy + dz * dz, b = ox * dx + oy * dy + oz * dz;
  if (b > 0) return Infinity; // behind the camera
  return Math.sqrt(Math.max(0, ox * ox + oy * oy + oz * oz - (b * b) / a));
}

/**
 * How squarely `ray` meets a pet, or null when it misses: below 1 on its shape (the nearer the camera, the lower), 1 to 2
 * between its fins or legs, where a swimming body may be a little off its resting shape. `grow` is how much smaller than
 * its model's own numbers it is drawn; a crawler stands on its origin, a swimmer has it in the middle.
 */
export function touched(m: FishModel, ray: Raycaster, crawls = false, grow = 1): number | null {
  // the rounded box it fills, turned the way it faces
  const back = m.noseZ - m.total, up = m.up, down = m.down;
  const long = (m.total / 2) * grow, tall = ((up + down) / 2) * grow, wide = (crawls ? m.radius : Math.min(m.radius, (up + down) * 0.3 + m.length * 0.06)) * grow;
  m.root.getWorldQuaternion(_q);
  _c.set(0, (up - down) / 2, crawls ? 0 : (m.noseZ + back) / 2).multiplyScalar(grow).applyQuaternion(_q).add(m.root.getWorldPosition(_o));
  _q.invert();
  const { origin, direction } = ray.ray;
  _o.subVectors(origin, _c).applyQuaternion(_q);
  _d.copy(direction).applyQuaternion(_q);
  const rz = Math.max(long, crawls ? wide : 0);
  const near = passes(wide, tall, rz);
  // (a turtle's shell, a frog's legs and an axolotl's gills reach out much wider than a fish is thick)
  if (near > (m.solid ? 1.7 : 1.25) && (crawls || passes(m.radius * grow, tall, rz) > 1.25)) return null;
  _hits.length = 0;
  ray.intersectObject(m.root, true, _hits);
  if (_hits.length) return 1 - 1 / (1 + _hits[0].distance);
  return near < 1 && !m.solid ? 1 + near : null;
}
