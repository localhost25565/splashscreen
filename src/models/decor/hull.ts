// The lines of a small wooden ship, shared by the shipwreck and the pirate ship: a full bow on a raked stem, a flat stern, a
// round bottom and sides that lean in toward the rail. `t` runs from stern (0) to bow (1), `s` up from keel (0) to rail (1).
import { Vector3 } from "three";
import { clamp01, smooth, v3 } from "#models/reef/kit";

export interface Lines {
  /** length of the rail and half the greatest width */
  long: number;
  half: number;
  /** the height of the keel, and of the rail along the ship */
  keel: number;
  rail: (t: number) => number;
  /** how wide the stern is (1 = as wide as the middle) */
  stern: number;
}

export function hullAt(l: Lines, side: number, t: number, s: number, out = new Vector3(), inset = 0) {
  const s0 = clamp01(s), back = -l.long / 2 + l.long * 0.05 * (1 - s0) ** 1.4, fore = l.long / 2 - l.long * 0.17 * (1 - s0) ** 1.7;
  const full = t < 0.42 ? l.stern + (1 - l.stern) * Math.sin((t / 0.42) * (Math.PI / 2)) : Math.max(0, 1 - ((t - 0.42) / 0.58) ** 2.7) ** 0.72;
  const low = 0.1 + 0.9 * smooth(0, 0.5, t), f = s0 * (Math.PI / 2), sharp = 0.72 + 0.7 * smooth(0.55, 1, t) + 0.5 * smooth(0.35, 0, t);
  const wide = l.half * full * (low + (1 - low) * smooth(0.2, 0.8, s0)) * Math.sin(f) ** sharp * (1 - 0.12 * smooth(0.72, 1, s0));
  const y = l.keel + (l.rail(t) - l.keel) * (1 - Math.cos(f) ** 1.15) + (s - s0) * (l.rail(t) - l.keel) * 0.6;
  return out.set(back + (fore - back) * t, y, side * Math.max(0, wide - inset));
}
/** the way the planking faces there */
export function hullOut(l: Lines, side: number, t: number, s: number) {
  const e = 0.012, a = hullAt(l, side, Math.min(1, t + e), s).sub(hullAt(l, side, Math.max(0, t - e), s)), b = hullAt(l, side, t, Math.min(1, s + e)).sub(hullAt(l, side, t, Math.max(0, s - e)));
  return a.cross(b).multiplyScalar(side).normalize();
}
/** the line of a rail, a wale or a seam: `n` + 1 points at height `s` */
export const along = (l: Lines, side: number, s: number, t0: number, t1: number, n: number, lift = 0) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = t0 + ((t1 - t0) * i) / n;
    return hullAt(l, side, t, s).addScaledVector(hullOut(l, side, t, s), lift);
  });
/** how high the planking is where it is as wide as at `y` */
export function sAt(l: Lines, t: number, y: number) {
  const k = clamp01((y - l.keel) / (l.rail(t) - l.keel));
  return Math.acos((1 - k) ** (1 / 1.15)) / (Math.PI / 2);
}
/** a rope hung between two points, sagging by `sag` */
export const slack = (a: Vector3, b: Vector3, sag: number, n: number) =>
  Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n).add(v3(0, -4 * sag * (i / n) * (1 - i / n), 0)));
