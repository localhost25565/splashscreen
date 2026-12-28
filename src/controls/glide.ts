// How a drag turns the camera, the same for every view you can look round in (the normal screen, Watch mode, the fish
// cam): its speed and direction come from Settings → Controls, and a quick one glides on for a moment after the finger
// lifts. Everything here counts in pixels of drag; each camera makes its own angle of them.
import { type CameraSpeed, prefs } from "#prefs";

const SPEED: Record<CameraSpeed, number> = { slow: 0.55, normal: 1, fast: 1.7 };

/** the camera speed, for whatever moves the view: Watch mode's motions, and the way over to another angle (1 = normal) */
export const cameraPace = () => SPEED[prefs.cameraSpeed];
/** what a pixel of drag counts for: the camera speed, and which way it turns */
export const dragGain = () => cameraPace() * (prefs.invertCamera ? -1 : 1);

/** how fast the finger was going is measured over its last moments (ms) */
const WINDOW = 90;
/** a finger that rested this long before it lifted has stopped (ms) */
const REST = 60;
/** px/s: slower than `min` isn't a swipe, and none is faster than `max` */
const FLICK = { min: 220, max: 1400 };
/** s: a glide loses about two thirds of its speed in this time, so it covers its first speed × this */
const FADE = 0.2;
/** px/s: slower than this it has come to rest; a touch that stops one still going faster than `catch` isn't a tap */
const STILL = { rest: 6, catch: 70 };

export class Glide {
  private moves: { t: number; dx: number; dy: number }[] = [];
  private vx = 0;
  private vy = 0;

  /** the view is turning by itself */
  get going() {
    return this.vx !== 0 || this.vy !== 0;
  }
  /** how far it still has to go (px) */
  get left() {
    return { x: this.vx * FADE, y: this.vy * FADE };
  }

  /** the finger moved */
  track(dx: number, dy: number) {
    const t = performance.now();
    this.moves.push({ t, dx, dy });
    while (t - this.moves[0].t > WINDOW) this.moves.shift();
  }

  /** the finger lifted: a quick move carries on. Returns true if it does */
  release(): boolean {
    const now = performance.now(), moves = this.moves.filter((m) => now - m.t <= WINDOW);
    this.stop();
    if (!prefs.glide || moves.length < 2 || now - moves[moves.length - 1].t > REST) return false;
    // (the first move says when the others began: its own distance was covered before that)
    const s = Math.max(16, moves[moves.length - 1].t - moves[0].t) / 1000;
    let x = 0, y = 0;
    for (const m of moves.slice(1)) { x += m.dx; y += m.dy; }
    const v = Math.hypot(x, y) / s;
    if (v < FLICK.min) return false;
    const k = Math.min(1, FLICK.max / v) / s;
    this.vx = x * k;
    this.vy = y * k;
    return true;
  }

  /** a finger is on the view, or the view is about to change: stay put. Returns true if it was still clearly turning */
  stop(): boolean {
    const v = Math.hypot(this.vx, this.vy);
    this.vx = this.vy = 0;
    this.moves.length = 0;
    return v > STILL.catch;
  }

  /** how far it turns in this frame (px), or null while it rests */
  step(dt: number): { dx: number; dy: number } | null {
    if (!this.going) return null;
    const keep = Math.exp(-dt / FADE), dx = this.vx * FADE * (1 - keep), dy = this.vy * FADE * (1 - keep);
    this.vx *= keep;
    this.vy *= keep;
    if (Math.hypot(this.vx, this.vy) < STILL.rest) this.vx = this.vy = 0;
    return { dx, dy };
  }
}
