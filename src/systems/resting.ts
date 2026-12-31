// How a stone, a piece of wood or an ornament comes to rest where it is put down: it tips until its weight can sink no further,
// so it lies along a slope or leans on the stone beside it instead of standing upright in the air. Worked out at once and always
// the same way from the ground and what is under it, so a saved game only has to say that a piece lies (`ItemSave.lie`), and
// every device and every graphics setting finds the same place. On flat ground nothing tips.
import { type BufferGeometry, Matrix4, Quaternion, Vector3 } from "three";

/** the ground's surface in a model's own space: items stand this far down in it */
const LINE = 0.05;
/** how much of a model's underside counts as its foot (a stone's belly, a log's knots), above that line */
const FOOT = 0.1;
/** how far a piece can tip on sloping ground, and when it leans on a stone, radians */
export const MOST_TIP = 0.36, MOST_LEAN = 0.7;
/** ground less uneven than this under a piece is flat to it: it stands as it is */
const FLAT = 0.03;
/** a model's rough underside goes this far into the ground; what goes deeper is a root, and holds it upright there */
const ROOT = 0.17;
/** how far it settles into another stone's rough top */
const BITE = 0.04;
/** the share of its foot that presses into the ground until it holds */
const PRESSED = 0.14;

/** the underside of a model as it is turned, in points; and the middle of its weight */
interface Underside { pts: Float32Array; /** how much further down each really reaches: into the ground, but not into a stone */ root: Float32Array; mid: Vector3; /** how deep it is rooted in the ground */ deep: number }
export interface Rest {
  /** how it is tipped, on top of how it is turned */
  tip: Quaternion;
  y: number;
}

const undersides = new WeakMap<BufferGeometry, Map<string, Underside>>();
const _v = new Vector3(), _m = new Matrix4(), _axis = new Vector3(), _q = new Quaternion();

function undersideOf(g: BufferGeometry, turn: Quaternion): Underside {
  const key = [turn.x, turn.y, turn.z, turn.w].map((v) => v.toFixed(3)).join();
  let all = undersides.get(g);
  if (!all) undersides.set(g, (all = new Map()));
  let u = all.get(key);
  if (u) return u;
  if (all.size > 12) all.clear();
  const pos = g.getAttribute("position"), e = _m.makeRotationFromQuaternion(turn).elements;
  if (!g.boundingBox) g.computeBoundingBox();
  const r = Math.max(Math.abs(g.boundingBox!.min.x), g.boundingBox!.max.x, Math.abs(g.boundingBox!.min.z), g.boundingBox!.max.z, g.boundingBox!.max.y * 0.5), cell = Math.max(0.07, r / 6);
  const low = new Map<number, [number, number, number]>(), mid = new Vector3();
  let n = 0;
  for (let i = 0; i < pos.count; i++) {
    const a = pos.getX(i), b = pos.getY(i), c = pos.getZ(i), y = e[1] * a + e[5] * b + e[9] * c;
    const x = e[0] * a + e[4] * b + e[8] * c, z = e[2] * a + e[6] * b + e[10] * c;
    if (y > LINE) {
      mid.x += x;
      mid.y += y;
      mid.z += z;
      n++;
    }
    const k = Math.round(x / cell) * 1000 + Math.round(z / cell), had = low.get(k);
    if (!had || y < had[1]) low.set(k, [x, y, z]);
  }
  mid.divideScalar(Math.max(1, n));
  // (what lies under the line is bedded in the ground, and so is its foot: a flat base there)
  const pts: number[] = [], root: number[] = [];
  let deep = 0;
  for (const [x, y, z] of [...low.entries()].sort((a, b) => a[0] - b[0]).map((p) => p[1])) {
    pts.push(x, y < LINE + FOOT ? LINE : y, z);
    root.push(Math.max(0, LINE - y - ROOT));
    deep = Math.max(deep, LINE - y - ROOT);
  }
  all.set(key, (u = { pts: Float32Array.from(pts), root: Float32Array.from(root), mid, deep }));
  return u;
}

/**
 * Where a model comes to rest at (x, z). `turn`: how the player turned and tipped it; `ground` and `stones`: how high those are
 * at a spot (a stone's top, or -Infinity where there is none); `hide`: it has a door,
 * so it only tips a little.
 */
export function restAt(g: BufferGeometry, turn: Quaternion, x: number, z: number, ground: (x: number, z: number) => number, stones: (x: number, z: number) => number, hide = false): Rest {
  const u = undersideOf(g, turn), n = u.pts.length / 3, need = new Float32Array(n), tip = new Quaternion();
  // is there anything to tip over?
  let lo = Infinity, hi = -Infinity, hard = false;
  for (let i = 0; i < n; i++) {
    if (u.pts[i * 3 + 1] > LINE + 1e-4) continue;
    const y = ground(x + u.pts[i * 3], z + u.pts[i * 3 + 2]);
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  for (let i = 0; i < n && !hard; i++) hard = stones(x + u.pts[i * 3], z + u.pts[i * 3 + 2]) > ground(x, z) + u.pts[i * 3 + 1] - LINE + 0.02;
  const level = ground(x, z) - LINE;
  if (!hard && hi - lo < FLAT) return { tip, y: level };

  const most = hide ? 0.12 : hard ? MOST_LEAN : MOST_TIP;
  /** how high it stands when tipped by `q`, and how high its weight is then; on a level floor too (`even`) */
  const stand = (a: number, b: number, even: boolean): [number, number] => {
    const angle = Math.hypot(a, b);
    if (angle > 1e-9) _q.setFromAxisAngle(_axis.set(a / angle, 0, b / angle), angle);
    else _q.identity();
    let held = -Infinity;
    for (let i = 0; i < n; i++) {
      _v.fromArray(u.pts, i * 3).applyQuaternion(_q);
      need[i] = (even ? 0 : ground(x + _v.x, z + _v.z)) - _v.y;
      if (!even) held = Math.max(held, stones(x + _v.x, z + _v.z) - _v.y + u.root[i] - BITE);
    }
    // soft ground gives until enough of it bears the piece; stone doesn't
    need.sort();
    const y = Math.max(need[Math.floor((n - 1) * (1 - PRESSED))], held);
    return [y, y + _v.copy(u.mid).applyQuaternion(_q).y];
  };
  // downhill in smaller and smaller steps. (On a level floor every piece stands the way it was made, however few its feet)
  const even0 = stand(0, 0, true)[1];
  const cost = (a: number, b: number) => stand(a, b, false)[1] + Math.max(0, even0 - stand(a, b, true)[1]) + firm * (a * a + b * b);
  const firm = hard ? 0.004 : 0.004 + u.deep;
  let a = 0, b = 0, best = cost(0, 0);
  for (let step = 0.12; step > 0.004; step *= 0.5) {
    for (let k = 0; k < 6; k++) {
      let na = a, nb = b;
      for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7]]) {
        const ta = a + da * step, tb = b + db * step;
        if (Math.hypot(ta, tb) > most) continue;
        const c = cost(ta, tb);
        if (c < best - 1e-5) {
          best = c;
          na = ta;
          nb = tb;
        }
      }
      if (na === a && nb === b) break;
      a = na;
      b = nb;
    }
  }
  const angle = Math.hypot(a, b), y = stand(a, b, false)[0];
  if (angle > 1e-9) tip.setFromAxisAngle(_axis.set(a / angle, 0, b / angle), angle);
  return { tip, y };
}
