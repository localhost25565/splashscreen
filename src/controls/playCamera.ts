// Where the camera swims in Play mode: behind and a little above the pet, as close as its size asks for. When a stone, wood, an
// ornament or a rise in the ground would come between them it rises over it or swings a little to the side, and closes in only
// as far as it still must; against the glass it rises instead of sitting on the pet's back, and tips down to keep it in view.
// It leans into a turn, so you see where you are going. It moves the same at any frame rate, and only looks: the controls and
// the way the pet swims don't depend on it.
import { MathUtils, Vector3 } from "three";
import { TANK, keepInTank } from "#config";
import type { Obstacle } from "#entities/pets/world";
import { floorHeight } from "#scene/ground";

/** what the camera needs to know of the pet it follows */
export interface Followed {
  pos: Vector3;
  room: number;
  model: { total: number; length: number };
}
/** the camera keeps this far off what is in the way */
const CLEAR = 0.1;
/** the ways round something in the way: up and to the side (radians), the straight way first */
const WAYS: [up: number, side: number][] = [[0, 0], [0.3, 0], [0, 0.35], [0, -0.35], [0.6, 0], [0.3, 0.45], [0.3, -0.45], [0.95, 0], [0.35, 1], [0.35, -1]];
/** never nearer than this share of its distance, unless something leaves it no room at all */
const NEAREST = 0.3;
/** the pet is never further than this from the middle of the picture (radians; the picture reaches 0.59 up and down) */
const IN_VIEW = 0.4;

const _from = new Vector3(), _to = new Vector3(), _p = new Vector3();
/** how much of the way `rate` a second goes in `dt`, whatever the frame rate */
export const easing = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** how far along from the pet (`a`) toward the camera (`b`) one sees before something is in the way: 0..1 */
export function clearWay(a: Vector3, b: Vector3, obstacles: readonly Obstacle[], clear = CLEAR): number {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, flat = dx * dx + dz * dz;
  let free = 1;
  for (const o of obstacles) {
    const r = o.r + clear, ox = a.x - o.x, oz = a.z - o.z, inside = ox * ox + oz * oz - r * r, top = o.base + o.h + clear;
    if (inside <= 0) continue; // (it is in it, over it or right beside it: a hide, or a stone it lies on)
    if (flat < 1e-8) continue;
    const half = ox * dx + oz * dz, under = half * half - flat * inside;
    if (half >= 0 || under <= 0) continue;
    const root = Math.sqrt(under);
    let t0 = (-half - root) / flat, t1 = (-half + root) / flat;
    // (the part of the line that passes over it, or below it, is free)
    if (Math.abs(dy) > 1e-6) {
      const u = (top - a.y) / dy, v = (o.base - clear - a.y) / dy;
      t0 = Math.max(t0, Math.min(u, v));
      t1 = Math.min(t1, Math.max(u, v));
    } else if (a.y > top || a.y < o.base - clear) continue;
    if (t0 < t1 && t0 < free && t1 > 0) free = Math.max(0, t0);
  }
  // a hill between them
  for (let k = 1; k <= 6; k++) {
    const t = k / 6;
    if (t >= free) break;
    if (a.y + dy * t < floorHeight(a.x + dx * t, a.z + dz * t) + 0.03 && a.y > floorHeight(a.x, a.z) + 0.03) free = Math.max(0, t - 1 / 6);
  }
  return free;
}

export class PlayCamera {
  /** what can be in the way: the tank's stones, wood and ornaments */
  obstacles: () => readonly Obstacle[] = () => [];
  /** lean into turns (not with Reduce Motion) */
  leans = () => true;
  private way = 0;
  private up = 0;
  private side = 0;
  private near = 1;
  private turn = 0;
  private yawWas: number | null = null;

  /** another pet, or Play mode begins: nothing of before counts */
  reset() {
    this.way = this.up = this.side = this.turn = 0;
    this.near = 1;
    this.yawWas = null;
  }

  /** the camera `back` behind the pet, going round it by `up` and `side`; inside the glass and above the ground */
  private stand(f: Followed, yaw: number, pitch: number, up: number, side: number, out: Vector3) {
    const back = 0.15 + 0.65 * f.room + f.model.total * 1.3, a = MathUtils.clamp(-pitch + up, -1.35, 1.35), y = yaw + side;
    out.set(f.pos.x - Math.sin(y) * Math.cos(a) * back, f.pos.y + Math.sin(a) * back + 0.32 * f.room + f.model.length * 0.3, f.pos.z - Math.cos(y) * Math.cos(a) * back);
    this.keep(f, out);
    // pressed against the glass: what is missing in distance it goes up
    const lost = MathUtils.clamp(1 - Math.hypot(out.x - f.pos.x, out.z - f.pos.z) / Math.max(0.05, Math.cos(a) * back), 0, 1);
    if (lost > 0.25) {
      out.y += (lost - 0.25) * back * 0.9;
      this.keep(f, out);
    }
    return lost;
  }
  private keep(f: Followed, p: Vector3) {
    p.y = MathUtils.clamp(p.y, floorHeight(p.x, p.z) + 0.1 + 0.15 * f.room, Math.max(TANK.level - 0.08, floorHeight(p.x, p.z) + 0.1));
    keepInTank(p, p.y, 0.08);
  }

  /** where the camera belongs now, and what it looks at (CameraRig eases it there) */
  aim(f: Followed, yaw: number, pitch: number, dt: number, pos: Vector3, look: Vector3) {
    const things = this.obstacles();
    _from.copy(f.pos);
    _from.y += f.model.length * 0.1;
    // the way that sees best; the one it is on counts a little more, so it doesn't fidget
    let best = this.way, least = Infinity;
    WAYS.forEach(([up, side], i) => {
      if (i && least < 0.02) return; // (nothing in the way: straight behind it)
      this.stand(f, yaw, pitch, up, side, _to);
      const free = clearWay(_from, _to, things), cost = (1 - free) * 2 + up * 0.5 + Math.abs(side) * 0.6 + (i === this.way ? 0 : 0.12);
      if (cost < least - 1e-9) (least = cost), (best = i);
    });
    this.way = best;
    const k = dt ? easing(3.2, dt) : 1;
    this.up += (WAYS[best][0] - this.up) * k;
    this.side += (WAYS[best][1] - this.side) * k;
    const lost = this.stand(f, yaw, pitch, this.up, this.side, pos), free = clearWay(_from, pos, things);
    // (close in quickly, so nothing is ever in front of it; go back out in peace)
    const want = Math.max(free, Math.min(NEAREST, clearWay(_from, pos, things, 0.03)));
    this.near += (want - this.near) * (dt ? easing(want < this.near ? 12 : 2.5, dt) : 1);
    if (this.near < 1) {
      pos.lerpVectors(_from, pos, this.near);
      this.keep(f, pos);
    }

    // look ahead of it, further round the corner in a turn; and down at it when the camera is pressed in close
    const step = this.yawWas === null ? 0 : Math.atan2(Math.sin(yaw - this.yawWas), Math.cos(yaw - this.yawWas));
    this.yawWas = yaw;
    if (dt) this.turn += (MathUtils.clamp(step / dt, -2.5, 2.5) - this.turn) * easing(4, dt);
    const lean = this.leans() ? this.turn * 0.09 : 0, ahead = 0.7 + 1.5 * f.room;
    look.set(f.pos.x + Math.sin(yaw + lean) * Math.cos(pitch) * ahead, f.pos.y + Math.sin(pitch) * ahead, f.pos.z + Math.cos(yaw + lean) * Math.cos(pitch) * ahead);
    look.lerp(_p.copy(f.pos), MathUtils.clamp(Math.max(this.up * 0.7, Math.abs(this.side) * 0.7, (lost - 0.25) * 0.9, (1 - this.near) * 0.6), 0, 0.8));
    // and always well inside the picture
    const off = _to.subVectors(look, pos).angleTo(_p.subVectors(f.pos, pos));
    if (off > IN_VIEW) look.copy(pos).add(_to.normalize().lerp(_p.normalize(), 1 - IN_VIEW / off));
  }
}
