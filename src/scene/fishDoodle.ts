// The hand-drawn fish: one looping line for the body and tail, a dot eye and a little smile. It's on the card in the
// picture frame (models/decor/photoFrame.ts) and in the app icon (scripts/icon.ts), both drawn from these points.
// (No imports beyond three's curve: the build script loads this too.)
import { CatmullRomCurve3, Vector3 } from "three";

/** one pen stroke: points traced off the drawing in its own pixels (y down), and its width relative to the body line */
export interface DoodleStroke {
  pts: [number, number][];
  width: number;
}

/** the drawing's middle, in its own pixels: the fish is placed by this point */
export const DOODLE_CENTER: readonly [number, number] = [42, 35];

export const DOODLE_STROKES: DoodleStroke[] = [
  // one stroke from the tail's lower tip, over the body, round the nose and under to the upper tip
  { pts: [[80, 51], [71, 45], [60, 35], [47, 24], [32, 18], [18, 19], [8, 25], [4, 35], [8, 45], [19, 52], [33, 52], [48, 46], [60, 35], [70, 25], [79, 18]], width: 1 },
  { pts: [[79, 18], [81, 34], [80, 51]], width: 1 }, // the tail's back edge
  { pts: [[12, 40], [16, 43], [21, 40]], width: 12 / 17 }, // smile
];

/** the eye: its center in the drawing's pixels and its radius relative to the body line's width */
export const DOODLE_EYE = { at: [15, 32] as const, r: 22 / 17 };

/** a stroke smoothed into a polyline (in the drawing's pixels), as both the frame and the icon draw it */
export function strokePath(s: DoodleStroke): [number, number][] {
  const curve = new CatmullRomCurve3(s.pts.map(([x, y]) => new Vector3(x, y, 0)), false, "centripetal");
  return curve.getPoints(s.pts.length * 8).map((p) => [p.x, p.y]);
}
