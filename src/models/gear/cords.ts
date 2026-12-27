// The way cords and hoses take out of the tank: up the back glass, over the rim (under the lid) and down the outside to
// the ground behind the tank. In the Bowl: out through the opening, over the lip and down.
import { Vector3 } from "three";
import { TANK, bowlRadius } from "#config";
import { CASE_BASE, paneThickness } from "#scene/tankCase";
import { GLASS_GAP } from "#scene/waterSurface";
import type { Route } from "./kit";

/** where a cord ends up */
const GROUND = -0.4;

/** the way out for a model that stands at `pos` in the tank */
export function wayOut(pos: Vector3): Route {
  return (from, r) => {
    const a = from.clone().add(pos), pts: Vector3[] = [a], T = TANK.h + TANK.head, put = (x: number, y: number, z: number) => pts.push(new Vector3(x, y, z));
    if (TANK.round) {
      // toward the back, whichever side it stands on, but clear of the lamp's pole in the middle and, beside that, of the
      // filter's hook: what rises from the middle goes out on the left
      const side = a.x < 0.36 ? -1 : 1, l = Math.hypot(a.x, 1), wide = Math.max(0.24, Math.min(0.62, Math.abs(a.x) / l)) * side, back = -Math.sqrt(1 - wide * wide);
      const rim = bowlRadius(T), out = (d: number, y: number) => put(wide * d, y, back * d);
      if (Math.hypot(a.x, a.z) > rim - 0.12) {
        // (it stands under the shoulder of the glass: in to the opening first)
        put(a.x * 0.96, Math.min(T - 0.75, a.y + 0.35), a.z * 0.96);
        out(rim - 0.16, T - 0.22);
      } else {
        // straight up for a little way, then over in one bend
        put(a.x, a.y + 0.07, a.z);
        put(a.x * 0.7 + wide * rim * 0.3, Math.max(a.y + 0.19, T - 0.05), a.z * 0.7 + back * rim * 0.3);
      }
      out(rim + 0.01, T + 0.07 + r);
      for (const y of [T - 0.12, T - 0.5, TANK.cy + 0.4, TANK.cy - 0.1]) out(bowlRadius(y) + 0.09 + r, y);
      put(wide * 1.7, 0.2, -2.32);
      put(wide * 1.6, GROUND + r + 0.03, -2.5);
      put(wide * 1.3, GROUND + r, -2.9);
      return pts.map((p) => p.sub(pos));
    }
    const glass = -TANK.d / 2 - GLASS_GAP, outer = glass - paneThickness(), top = T + 0.355 + r, down = outer - 0.12 - r;
    // up in front of the trim's inner ledge
    if (a.y < T - 0.35) {
      if (a.y < TANK.h - 0.6) put(a.x, a.y + 0.3, Math.min(a.z, glass + 0.2));
      put(a.x, T - 0.25, glass + 0.2);
    }
    put(a.x, T + 0.2, glass + 0.22 + r);
    put(a.x, top, glass + 0.06);
    put(a.x, top, outer - 0.04);
    put(a.x, T + 0.2, down);
    put(a.x, TANK.h * 0.5, down);
    put(a.x, CASE_BASE + 0.35, down);
    put(a.x + 0.05, GROUND + r + 0.02, down - 0.2);
    put(a.x + 0.22, GROUND + r, down - 0.75);
    return pts.map((p) => p.sub(pos));
  };
}
