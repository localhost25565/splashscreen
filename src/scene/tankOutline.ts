// Where the tank sits on screen, for the night tint (systems/daynight.ts): the glass box, or the bowl's glass,
// projected through the camera as a convex outline.
import { Vector3, type PerspectiveCamera } from "three";
import { BOWL_FOOT, TANK, bowlRadius } from "../config";
import type { TankOutline } from "../systems/daynight";

const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** one half of a monotone-chain convex hull */
function halfHull(list: [number, number][]) {
  const h: [number, number][] = [];
  for (const p of list) {
    while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
    h.push(p);
  }
  h.pop();
  return h;
}

export class TankOutliner {
  private readonly corners: Vector3[] = [];
  private readonly p = new Vector3();

  constructor(private readonly camera: PerspectiveCamera) {
    this.place();
  }

  /** the glass box's corners, or rings round the bowl's glass (again after switching to a tank of another size) */
  place() {
    const corners = this.corners;
    corners.length = 0;
    if (TANK.round) {
      // the bowl: its outline is round, so the lit cut-out follows the ball (a box round it would light a patch of wall)
      const foot = BOWL_FOOT - 0.23, top = TANK.h + TANK.head; // from under its glass foot up to the rim
      for (let i = 0; i <= 8; i++) {
        const y = foot + ((top - foot) * i) / 8, r = bowlRadius(Math.max(BOWL_FOOT, y)) + 0.05;
        for (let k = 0; k < 20; k++) corners.push(new Vector3(Math.cos((k / 20) * Math.PI * 2) * r, y, Math.sin((k / 20) * Math.PI * 2) * r));
      }
      for (let k = 0; k < 20; k++) {
        // its widest ring, so the hull reaches the ball's full width
        const a = (k / 20) * Math.PI * 2;
        corners.push(new Vector3(Math.cos(a) * (TANK.R + 0.05), TANK.cy, Math.sin(a) * (TANK.R + 0.05)));
      }
      return;
    }
    for (const sx of [-1, 1]) for (const y of [-0.2, TANK.h + TANK.head]) for (const sz of [-1, 1]) corners.push(new Vector3((sx * TANK.w) / 2, y, (sz * TANK.d) / 2));
  }

  /** the glass box (gravel to rim) as a convex outline on screen, in 0..1 view coordinates; null when the camera is in or right up against it */
  outline(): TankOutline {
    const { camera, p } = this;
    camera.updateMatrixWorld();
    const pts: [number, number][] = [];
    for (const c of this.corners) {
      // a corner level with or behind the camera can't be projected: the tank fills the view
      if (p.copy(c).applyMatrix4(camera.matrixWorldInverse).z > -camera.near) return null;
      p.copy(c).project(camera);
      pts.push([(p.x + 1) / 2, (1 - p.y) / 2]);
    }
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return [...halfHull(pts), ...halfHull([...pts].reverse())];
  }
}
