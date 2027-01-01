// A plant follows the ground it grows on: on a slope each tuft, stem and runner stands where the ground is under it, instead
// of all of them level with the plant's middle (the ones downhill would hang in the water, the ones uphill lie buried). Its
// parts only move up or down, so it still grows straight up. The mesh gets a copy of its model with its own heights.
import { BufferAttribute, BufferGeometry, Vector3, type Matrix4 } from "three";
import type { Strands } from "#models/scape/mesher";

/** less than this up or down round the plant is level ground */
const LEVEL = 0.004;

/**
 * `g` as it grows when it stands at `m`, or null on level ground. `ground`: how high the ground is at (x, z); `reach`: how
 * far out it has roots (what hangs out further goes with the ground there).
 * `userData.rise` moves a spot of the model, in its own space, to where it now is.
 */
export function draped(g: BufferGeometry, m: Matrix4, ground: (x: number, z: number) => number, reach: number): BufferGeometry | null {
  const e = m.elements, cx = e[12], cz = e[14], mid = ground(cx, cz);
  // the ground round the plant, looked up once on a small grid
  const N = 16, cell = (2 * reach) / N, lift = new Float32Array((N + 1) ** 2);
  let most = 0;
  for (let k = 0; k <= N; k++) for (let i = 0; i <= N; i++) most = Math.max(most, Math.abs((lift[k * (N + 1) + i] = ground(cx - reach + i * cell, cz - reach + k * cell) - mid)));
  if (most < LEVEL) return null;
  /** how much higher than its middle a spot of the plant (in its own space) stands */
  const rise = (x: number, y: number, z: number) => {
    let a = e[0] * x + e[4] * y + e[8] * z, b = e[2] * x + e[6] * y + e[10] * z;
    const d = Math.hypot(a, b);
    if (d > reach) (a *= reach / d), (b *= reach / d);
    const u = (a + reach) / cell, v = (b + reach) / cell, i = Math.min(N - 1, Math.floor(u)), k = Math.min(N - 1, Math.floor(v)), s = u - i, t = v - k, n = k * (N + 1) + i;
    return (lift[n] * (1 - s) + lift[n + 1] * s) * (1 - t) + (lift[n + N + 1] * (1 - s) + lift[n + N + 2] * s) * t;
  };
  // (straight up in the tank, in the plant's own space: it may lean)
  const up = new Vector3(0, 1, 0).applyMatrix4(m.clone().setPosition(0, 0, 0).invert());

  const from = g.getAttribute("position"), root = g.getAttribute("aRoot"), n = from.count, pos = new Float32Array(n * 3), foot = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = from.getX(i), y = from.getY(i), z = from.getZ(i), h = rise(x, y, z);
    pos[i * 3] = x + up.x * h;
    pos[i * 3 + 1] = y + up.y * h;
    pos[i * 3 + 2] = z + up.z * h;
    foot[i] = (root?.getX(i) ?? 0) + up.y * h; // (it sways about where it stands)
  }
  const out = new BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, a);
  out.setAttribute("position", new BufferAttribute(pos, 3));
  out.setAttribute("aRoot", new BufferAttribute(foot, 1));
  out.setAttribute("aRest", from); // (bites stay where they are on a leaf)
  out.setIndex(g.index);
  out.computeBoundingBox();
  out.computeBoundingSphere();
  const s = g.userData.strands as Strands | undefined;
  out.userData = { ...g.userData, rise: (p: Vector3) => p.addScaledVector(up, rise(p.x, p.y, p.z)) };
  if (s) out.userData.strands = { ...s, list: s.list.map((l) => ({ ...l, line: l.line.map((p) => p.clone().addScaledVector(up, rise(p.x, p.y, p.z))) })) } satisfies Strands;
  return out;
}

/** free a copy made above, but not what it shares with its model */
export function dropDraped(g: BufferGeometry) {
  for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "aRoot") g.deleteAttribute(name);
  g.setIndex(null);
  g.dispose();
}
