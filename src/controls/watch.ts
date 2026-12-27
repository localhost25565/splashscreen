// The watching camera: a long lens outside the glass that follows one pet, or rests on a part of the tank (Watch
// mode, ui/watch.ts). It runs after the camera rig and takes over from the front view, easing over and back again.
// A drag swings it all the way round the tank.
import { MathUtils, Vector3 } from "three";
import { TANK } from "#config";
import type { Pet } from "#entities/pets";
import type { Cover } from "#scene/scape";
import type { Stage } from "#scene/stage";
import { prefs } from "#prefs";
import type { CameraRig } from "./player";

/** the places to look at, in the order Camera angles lists them */
export const VIEWS = [
  { id: "whole", name: "The whole tank" },
  { id: "left", name: "Left bank" },
  { id: "right", name: "Right bank" },
  { id: "open", name: "Open water" },
  { id: "floor", name: "The floor" },
  { id: "surface", name: "The surface" },
  { id: "above", name: "From above" },
] as const;
export type ViewId = (typeof VIEWS)[number]["id"];

/** what the lens needs to know about the shot */
export interface Focus {
  /** distance in focus, and how far to either side of it stays sharp */
  focus: number;
  range: number;
  blur: number;
}

const DRAG = { down: -0.16, up: 1.1, zoomIn: 0.45, zoomOut: 2.6 };
/** clearance between the glass and the camera */
const CLEAR = 0.85;

const _p = new Vector3();
const _look = new Vector3();
const _pos = new Vector3();
const _rigLook = new Vector3();
const _dir = new Vector3();

/** how far from `p` (in the tank) along `dir` the camera is clear of the glass, whichever side it leaves by */
function clearOf(p: Vector3, dir: Vector3) {
  const out = (d: number, from: number, half: number) => (Math.abs(d) < 1e-4 ? Infinity : (half - from * Math.sign(d)) / Math.abs(d));
  const top = dir.y > 1e-4 ? (TANK.h + TANK.head + CLEAR - p.y) / dir.y : Infinity;
  return Math.max(0, Math.min(out(dir.x, p.x, TANK.w / 2 + CLEAR), out(dir.z, p.z, TANK.d / 2 + CLEAR), top));
}

export class WatchCam {
  /** the pet being followed, or null for a view */
  pet: Pet | null = null;
  view: ViewId = "whole";
  /** hold the whole-tank view still (a tool is in hand, and works on what is under the finger) */
  steady = false;
  private on = false;
  /** 0 the ordinary front view .. 1 the watching camera */
  private k = 0;
  // the shot as it is now: each eases toward what the subject asks for
  private readonly look = new Vector3();
  private yaw = 0;
  private pitch = 0;
  private dist = 10;
  private span = 4;
  private range = 1;
  private blur = 0;
  private fresh = true;
  /** the player's own framing on top: a drag swings the camera, a pinch or the wheel zooms */
  private dragYaw = 0;
  private dragPitch = 0;
  private zoom = 1;
  /** 1 while a drag swings the camera, fading after it: it keeps up with the finger, then glides to rest */
  private hand = 0;
  /** a swing to the side, and a lift, that see past whatever stands in front of the pet */
  private aside = 0;
  private lift = 0;
  private asideAt = 0;
  private time = 0;
  /** how far the followed pet sits from the middle of the picture (parts of its width and height), clear of the card */
  readonly inset = { x: 0, y: 0 };

  constructor(private readonly stage: Stage, private readonly rig: CameraRig, private readonly cover: () => Iterable<Cover>) {}

  /** the camera is away from the front view (also while it eases back to it) */
  get active() {
    return this.on || this.k > 0;
  }
  /** 0..1 how far it has taken over */
  get blend() {
    return this.k * this.k * (3 - 2 * this.k);
  }

  follow(p: Pet) {
    if (p !== this.pet) this.reframe();
    this.pet = p;
    this.start();
  }
  show(v: ViewId) {
    this.reframe(); // (picking a view gives that view, whatever a drag made of it)
    this.pet = null;
    this.view = v;
    this.start();
  }
  /** the front view: the whole tank, straight on, from wherever a drag, a zoom or a view has taken the camera */
  front() {
    this.show("whole");
  }
  /** the player's drag or zoom, or another view, has taken it away from there */
  get away() {
    return !!this.pet || this.view !== "whole" || Math.abs(this.dragYaw) > 0.03 || Math.abs(this.dragPitch) > 0.03 || Math.abs(this.zoom - 1) > 0.03;
  }
  private start() {
    if (!this.active) {
      this.fresh = true;
      this.reframe();
    }
    this.on = true;
  }
  private reframe() {
    this.dragYaw = this.dragPitch = 0;
    this.zoom = 1;
    this.aside = this.lift = 0;
    this.asideAt = 0;
  }
  /** back to the front view: eased, or at once when the tank itself is about to change */
  stop(now = false) {
    this.on = false;
    if (now) {
      this.k = 0;
      this.pet = null;
    }
  }

  /** a finger drag, in pixels: all the way round, and up to `up` (less with a lid on: the hood would be in the way) */
  dragBy(dx: number, dy: number, up = DRAG.up) {
    this.dragYaw -= dx * 0.006;
    // past the back, count from the other side: the way home to the front is always the short one
    const turn = Math.PI * 2 * Math.round(this.dragYaw / (Math.PI * 2));
    this.dragYaw -= turn;
    this.yaw -= turn;
    this.dragPitch = MathUtils.clamp(this.dragPitch + dy * 0.004, DRAG.down, up);
    this.hand = 1;
  }
  /** how far round it stands (0 = the front), for whatever takes over from it */
  get turned() {
    return this.yaw * this.blend;
  }
  zoomBy(f: number) {
    this.zoom = MathUtils.clamp(this.zoom * f, DRAG.zoomIn, DRAG.zoomOut);
  }

  /** what the shot wants: fills `_look` and returns the rest */
  private want() {
    const aspect = Math.max(0.3, this.stage.camera.aspect), H = TANK.h, W = TANK.w, D = TANK.d, S = TANK.sand;
    const p = this.pet;
    if (p) {
      const size = p.model.total;
      // near the bottom the camera looks down a little, near the surface it comes level
      const high = MathUtils.clamp((p.pos.y - S) / (H - S), 0, 1);
      _look.copy(p.pos);
      // room in front of its nose, the way it is swimming
      _look.x += MathUtils.clamp(p.vel.x, -0.6, 0.6) * Math.min(0.5, size * 0.4);
      _look.y = Math.max(_look.y, S + Math.min(0.12, size * 0.3));
      const span = MathUtils.clamp(Math.max(size * 3, (size * 2) / aspect), 0.8, H * 1.25);
      // (a big pet on the bottom stands low in the picture, rather than share it with the tank's frame)
      _look.y = Math.max(_look.y, S + (span - 1.2) * 0.2);
      // by the end glass, let the pet move off center rather than fill half the picture with what is beyond the tank
      const half = (span * aspect) / 2, edge = Math.max(0, W / 2 - half * 0.75);
      // (hardly at all toward the card, which would cover it)
      const kept = MathUtils.clamp(MathUtils.clamp(_look.x, -edge, edge), p.pos.x - half * 0.45, p.pos.x + half * (this.inset.x > 0.02 ? 0.08 : 0.45));
      _look.x = MathUtils.lerp(p.pos.x, kept, Math.max(0, Math.cos(this.yaw))); // (only as seen from the front)
      // (the camera moves the other way to put the pet to the right of the card, or above it on a phone)
      const over = this.inset.x * span * aspect * this.zoom;
      _look.x -= over * Math.cos(this.yaw);
      _look.z += over * Math.sin(this.yaw);
      _look.y -= this.inset.y * span * this.zoom;
      return { yaw: this.aside, pitch: MathUtils.lerp(0.17, 0.015, high) + this.lift, span, dist: Math.max(2.6, span * 1.5), range: Math.min(0.08, size * 0.12) + size * 0.42, blur: MathUtils.lerp(0.75, 0.4, MathUtils.smoothstep(size, 0.8, 2.2)) };
    }
    const drift = prefs.reducedMotion ? 0 : Math.sin(this.time * 0.13), t = drift * 0.07;
    // a wide tank's side views frame a stretch of it, not all of its height
    const third = Math.min(W * 0.3, H * 1.1);
    switch (this.view) {
      case "left": case "right": {
        const s = this.view === "left" ? -1 : 1;
        _look.set(s * (W / 2 - third * 0.95) + drift * 0.15, S + (H - S) * 0.36, -D * 0.08);
        return { yaw: -s * 0.24 + t, pitch: 0.07, span: H * 0.86, dist: H * 1.9, range: D * 0.2, blur: 0.34 };
      }
      case "open":
        _look.set(drift * W * 0.12, S + (H - S) * 0.58, -D * 0.05);
        return { yaw: t, pitch: 0.02, span: H * 0.78, dist: H * 1.9, range: D * 0.24, blur: 0.3 };
      case "floor":
        _look.set(drift * W * 0.16, S + H * 0.13, D * 0.08);
        return { yaw: 0.14 + t, pitch: 0.13, span: H * 0.46, dist: H * 1.3, range: D * 0.13, blur: 0.55 };
      case "surface":
        _look.set(drift * W * 0.12, H - H * 0.13, 0);
        return { yaw: -0.12 + t, pitch: -0.1, span: H * 0.52, dist: H * 1.4, range: D * 0.2, blur: 0.4 };
      default:
        _look.set(0, H * 0.45, 0);
        return { yaw: t * 0.4, pitch: 1.24, span: Math.max(D * 1.35, (W * 1.12) / aspect), dist: 9, range: H, blur: 0.2 };
    }
  }

  /** leaves, stones and wood between the camera and the pet: swing to a side, or rise, to wherever sees it best */
  private clearView(p: Pet) {
    // (only what stands on the camera's side of the pet, and reaches up to it, can be in the way)
    const fx = Math.sin(this.dragYaw), fz = Math.cos(this.dragYaw);
    const near: Cover[] = [];
    for (const o of this.cover()) if (o.y1 > p.pos.y && (o.x - p.pos.x) * fx + (o.z - p.pos.z) * fz + o.r > 0) near.push(o);
    const base = Math.tan(0.1), body = p.model.total * 0.25;
    let best = 0, lift = 0, bestCost = 1e9;
    for (const up of [0, 0.16, 0.34]) {
      const rise = up ? Math.tan(0.1 + up) : base;
      for (const yaw of [0, 0.28, -0.28, 0.5, -0.5]) {
        // (staying put is worth something, so the camera doesn't fidget)
        let cost = Math.abs(yaw) * 0.5 + up * 0.8 + Math.abs(yaw - this.aside) * 0.5 + Math.abs(up - this.lift) * 0.5;
        const sx = Math.sin(yaw + this.dragYaw), sz = Math.cos(yaw + this.dragYaw);
        for (const o of near) {
          const ox = o.x - p.pos.x, oz = o.z - p.pos.z, along = ox * sx + oz * sz;
          if (along < o.r * 0.3) continue; // beside or behind it
          const over = p.pos.y + rise * along; // how high the line of sight passes it
          if (over > o.y1 || over < o.y0) continue;
          const hide = o.r * 0.8 + body - Math.abs(ox * sz - oz * sx);
          if (hide > 0) cost += Math.min(1, hide / (body * 2));
        }
        if (cost < bestCost) { bestCost = cost; best = yaw; lift = up; }
      }
    }
    this.aside = best;
    this.lift = lift;
  }

  /** call right after the camera rig has placed the camera. Returns what the lens should focus on, or null */
  update(dt: number): Focus | null {
    if (!this.active) return null;
    this.time += dt;
    const calm = prefs.reducedMotion;
    this.k = MathUtils.clamp(this.k + ((this.on ? 1 : -1) * dt) / (calm ? 0.01 : 1.1), 0, 1);
    const cam = this.stage.camera;
    const whole = !this.pet && this.view === "whole";
    const p = this.pet;
    if (p && (this.asideAt -= dt) <= 0) {
      this.asideAt = 1.4;
      this.clearView(p);
    }

    // the whole tank is the front view itself, just breathing a little
    if (whole) {
      const fr = this.stage.front, sway = calm || this.steady ? 0 : Math.sin(this.time * 0.13) * 0.05;
      _look.copy(fr.target);
      _dir.subVectors(cam.position, fr.target);
      const d = _dir.length();
      this.ease(dt, { yaw: sway, pitch: Math.asin(MathUtils.clamp(_dir.y / d, -1, 1)), span: 2 * d * Math.tan(MathUtils.degToRad(this.rig.frontFov / 2)), dist: d, range: 0.4 + (TANK.d / 2) * Math.abs(Math.cos(this.yaw)) + (TANK.w / 2) * Math.abs(Math.sin(this.yaw)), blur: 0.2 }, true);
    } else this.ease(dt, this.want(), false);

    // (easing over from the front view, or back to it, it goes round the tank rather than through it)
    const s = this.blend, yaw = this.yaw * s, pitch = this.pitch;
    _dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    // stay outside the glass and above the ground
    const d = Math.max(this.dist, clearOf(this.look, _dir));
    _pos.copy(this.look).addScaledVector(_dir, d);
    _pos.y = Math.max(_pos.y, 0.3);
    const fov = 2 * MathUtils.radToDeg(Math.atan(this.span / 2 / d));

    // ease over from the front view (and back to it)
    cam.getWorldDirection(_dir);
    _rigLook.copy(cam.position).addScaledVector(_dir, cam.position.distanceTo(this.stage.front.target));
    cam.position.lerp(_pos, s);
    _look.lerpVectors(_rigLook, this.look, s);
    cam.fov = MathUtils.lerp(this.rig.frontFov, Math.min(75, fov), s);
    cam.near = MathUtils.lerp(1, 0.25, s);
    cam.lookAt(_look);
    cam.updateProjectionMatrix();
    if (this.k === 0) this.pet = null;
    cam.getWorldDirection(_dir);
    return { focus: Math.max(0.3, _p.subVectors(_look, cam.position).dot(_dir)), range: MathUtils.lerp(TANK.d / 2 + 0.4, this.range, s), blur: MathUtils.lerp(0.2, this.blur, s) };
  }

  private ease(dt: number, w: { yaw: number; pitch: number; span: number; dist: number; range: number; blur: number }, whole: boolean) {
    const yaw = w.yaw + this.dragYaw, pitch = MathUtils.clamp(w.pitch + this.dragPitch, -0.2, 1.35);
    const span = w.span * this.zoom;
    // (pulling back for a wider shot also backs the camera off, so the lens never turns into a wide angle)
    const dist = whole ? w.dist : Math.max(w.dist, span * 1.5);
    if (this.fresh) {
      // starting from the front view: the first shot is there from the beginning, and the blend glides over to it
      this.fresh = false;
      this.look.copy(_look);
      Object.assign(this, { yaw, pitch, span, dist, range: w.range, blur: w.blur });
      return;
    }
    if (prefs.reducedMotion && this.look.distanceToSquared(_look) > 1) this.look.copy(_look); // a cut instead of a sweep
    const on = this.pet ? 3.2 : 1.8;
    this.look.lerp(_look, 1 - Math.exp(-on * dt));
    const k = 1 - Math.exp(-2.4 * dt), q = 1 - Math.exp(-6 * dt);
    this.hand = Math.max(0, this.hand - dt * 0.8);
    const turn = 1 - Math.exp(-(2.4 + 7 * this.hand) * dt);
    this.yaw += (yaw - this.yaw) * turn;
    this.pitch += (pitch - this.pitch) * turn;
    this.span += (span - this.span) * (this.zoom !== 1 ? q : k);
    this.dist += (dist - this.dist) * k;
    this.range += (w.range - this.range) * k;
    this.blur += (w.blur - this.blur) * k;
  }

  /** the camera's distance to the glass, measured the way the front view does it (scene/waterLook.ts: fog starts there) */
  get frontDist() {
    const c = this.stage.camera.position;
    const dx = Math.max(0, Math.abs(c.x) - TANK.w / 2), dy = Math.max(0, c.y - TANK.h), dz = Math.max(0, Math.abs(c.z) - TANK.d / 2);
    return Math.hypot(dx, dy, dz) + TANK.d / 2;
  }
}
