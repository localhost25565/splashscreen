// The View mode camera: a long lens outside the glass that follows one pet, or takes in the tank (View mode,
// ui/viewMode.ts). It looks from one of six angles, and may move by itself while it does. It runs after the camera rig and
// takes over from the front view, easing over and back again. A drag swings it all the way round the tank.
import { MathUtils, Vector3 } from "three";
import { TANK } from "#config";
import type { Pet } from "#entities/pets";
import type { Stage } from "#scene/stage";
import { prefs } from "#prefs";
import { Glide, cameraPace, dragGain } from "./glide";
import type { CameraRig } from "./player";

/** something a camera can't see through: a column of leaves, wood or stone */
export interface Cover {
  x: number;
  z: number;
  r: number;
  y0: number;
  y1: number;
}

/** where the camera stands, in the order the View page lists them: how far round from the front, how high it looks from,
 *  and for the tank how near (parts of the front view's distance: nearer, the tank stands taller and its lines run
 *  together more). It goes for the tank and for a pet being followed alike */
export const ANGLES = [
  { id: "corner", name: "Corner", icon: "angleCorner", yaw: 0.72, pitch: 0.08, near: 1 }, // from the right, level with the water: the front and the side (`round`)
  { id: "front", name: "Front", icon: "angleFront", yaw: 0, pitch: 0, near: 1 },
  { id: "side", name: "Side", icon: "angleSide", yaw: Math.PI / 2, pitch: 0.06, near: 1 },
  { id: "top", name: "Top", icon: "angleTop", yaw: 0, pitch: 1.3, near: 1 }, // almost straight down, a little from the front
  { id: "low", name: "Low", icon: "angleLow", yaw: 0, pitch: -0.14, near: 0.45 }, // the front, looking up at it
  { id: "close", name: "Close Up", icon: "angleClose", yaw: 0, pitch: 0.03, near: 1 }, // the middle of the tank
] as const;
export type AngleId = (typeof ANGLES)[number]["id"];
/** how it moves by itself, one at a time or not at all (the tour's stops are picked by ui/viewMode.ts) */
export const MOTIONS = [
  { id: "turntable", name: "Turntable", note: "Circles slowly, all the way round." },
  { id: "cinematic", name: "Cinematic", note: "Slow sweeps, closer and back." },
  { id: "tour", name: "Tour", note: "Goes from pet to pet." },
] as const;
export type MotionId = (typeof MOTIONS)[number]["id"];

/** what the lens needs to know about the shot */
export interface Focus {
  /** distance in focus, and how far to either side of it stays sharp */
  focus: number;
  range: number;
  blur: number;
}

/** how low and how high a drag can take the camera, and how far a zoom can */
const DRAG = { down: -0.16, up: 1.35, zoomIn: 0.45, zoomOut: 2.6, peekIn: 0.22 };
/** clearance between the glass and the camera */
const CLEAR = 0.85;
/** a pet is watched from less high up than the tank: from right above, the rim, its bars and the light would cover it. With the
 *  lid on, this is as high as it can be seen from under the hood */
const PET_TOP = 0.72, PET_TOP_LID = 0.45;
/** the corner view goes round until the front looks this many times as wide as the side: about 65° on the long Large Tank,
 *  less on a shorter one, which would show little but its side from there */
const CORNER = 1.8;
/** the turntable's speed: once round in 45 s (at the normal camera speed) */
const SPIN = (Math.PI * 2) / 45;
const TURN = Math.PI * 2;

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

export class ViewCam {
  /** the pet being followed, or null for the tank */
  pet: Pet | null = null;
  /** something tiny looked at closely (one of the cleanup crew), or null */
  peekAt: Vector3 | null = null;
  /** ... from the side, taking in this much of it (an ant nest behind the glass), else from above */
  private peekSide: { wide: number; tall: number } | null = null;
  /** the angle the player picked, and one the tour borrows for a stop at the tank */
  angle: AngleId = "front";
  private borrowed: AngleId | null = null;
  /** how it moves by itself (`move`) */
  motion: MotionId | null = null;
  /** seconds into the cinematic motion (at the normal camera speed) */
  private film = 0;
  /** the tank has its lid on */
  lid = false;
  /** hold the whole-tank view still (a tool is in hand, and works on what is under the finger) */
  steady = false;
  private on = false;
  /** 0 the ordinary front view .. 1 the View mode camera */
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
  /** 1 while a drag swings the camera, fading after it: it keeps up with the finger, then eases to rest */
  private hand = 0;
  /** a quick drag carries on for a moment after the finger lifts */
  private readonly glide = new Glide();
  /** a new shot was asked for: get there the short way round */
  private unwind = false;
  /** how far the camera still is from where the drag has put it */
  private readonly lag = { yaw: 0, pitch: 0 };
  /** a swing to the side, and a lift, that see past whatever stands in front of the pet */
  private aside = 0;
  private lift = 0;
  private asideAt = 0;
  /** even so, plants or stones cover most of the pet */
  covered = false;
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

  /** the angle it looks from now */
  get from(): AngleId {
    return this.borrowed ?? this.angle;
  }
  follow(p: Pet) {
    if (p !== this.pet) this.reframe();
    this.pet = p;
    this.peekAt = null;
    this.borrowed = null;
    this.start();
  }
  /** the tank, from the angle that was picked, or from another one for a stop of the tour */
  tank(from: AngleId | null = null) {
    this.reframe();
    this.pet = null;
    this.peekAt = null;
    this.borrowed = from;
    this.start();
  }
  /** look from another angle, at the same pet or the tank */
  turn(a: AngleId) {
    this.reframe(); // (picking an angle gives that angle, whatever a drag made of it)
    this.angle = a;
    this.borrowed = null;
    this.start();
  }
  /** the front view: the whole tank, straight on, from wherever a drag, a zoom or an angle has taken the camera */
  front() {
    this.angle = "front";
    this.tank();
  }
  /** the front view, tipped to look down on the ground (the Landscape tool) */
  above() {
    this.front();
    this.dragPitch = 0.6;
    this.zoom = 1.08; // (seen from above, the near corners need the room)
  }
  /** move by itself from now on (null: rest). A turntable stops where it is, as after a drag */
  move(m: MotionId | null) {
    if (m !== this.motion) this.film = 0;
    this.motion = m;
    if (m !== "tour") this.borrowed = null;
  }
  /** a motion, the player's drag or zoom, or another angle has taken it away from there */
  get away() {
    return !!this.pet || !!this.peekAt || !!this.motion || this.from !== "front" || Math.abs(this.dragYaw) > 0.03 || Math.abs(this.dragPitch) > 0.03 || Math.abs(this.zoom - 1) > 0.03;
  }
  private start() {
    if (!this.active) {
      this.fresh = true;
      this.reframe();
    }
    this.on = true;
  }
  private reframe() {
    this.glide.stop();
    this.dragYaw = this.dragPitch = 0;
    this.zoom = 1;
    this.aside = this.lift = 0;
    this.asideAt = 0;
    this.covered = false;
    this.unwind = true;
  }
  /** close in on `at`, something a few millimeters long, and stay with it as it moves */
  peek(at: Vector3, side?: { wide: number; tall: number }) {
    this.peekSide = side ?? null;
    this.reframe();
    this.pet = null;
    this.borrowed = null;
    this.peekAt = at;
    this.start();
  }
  /** back to the front view: eased, or at once when the tank itself is about to change */
  stop(now = false) {
    this.on = false;
    this.glide.stop();
    if (now) {
      this.k = 0;
      this.pet = null;
      this.peekAt = null;
    }
  }

  /** a finger drag, in pixels: all the way round, and from low down to right above (lid or no lid) */
  dragBy(dx: number, dy: number) {
    this.glide.track(dx, dy);
    this.swing(dx, dy);
  }
  /** the finger lifted: after a quick drag the camera carries on for a moment */
  dragEnd() {
    this.glide.release();
  }
  /** a finger is on the view: it stops gliding. Returns true if it was still clearly turning */
  hold(): boolean {
    if (!this.glide.stop()) return false;
    // (right where it is, not where it was going to ease to)
    this.dragYaw -= this.lag.yaw;
    this.dragPitch -= this.lag.pitch;
    return true;
  }
  private swing(dx: number, dy: number) {
    const gain = dragGain(), from = this.rise;
    this.dragYaw -= dx * 0.006 * gain;
    this.dragPitch = MathUtils.clamp(this.dragPitch + dy * 0.004 * gain, DRAG.down - Math.max(0, from), DRAG.up - from);
    this.hand = 1;
  }
  /** how far round it stands (0 = the front), for whatever takes over from it */
  get turned() {
    return this.yaw * this.blend;
  }
  zoomBy(f: number) {
    this.zoom = MathUtils.clamp(this.zoom * f, this.peekAt ? DRAG.peekIn : DRAG.zoomIn, DRAG.zoomOut);
  }

  /** how high it looks from, at the angle it has */
  private get rise() {
    if (this.pet && this.from === "top") return this.lid ? PET_TOP_LID : PET_TOP;
    return this.stand.pitch;
  }
  private get round() {
    return this.from === "corner" && !this.pet ? Math.atan(TANK.w / TANK.d / CORNER) : this.stand.yaw;
  }
  private get stand() {
    return ANGLES.find((a) => a.id === this.from)!;
  }
  /** how much the lens has to take in at `_look`, `d` away, for the whole tank to fit between the bars: from `yaw`, or
   *  from every side of it (null), so a turntable needn't zoom as it goes */
  private fit(yaw: number | null, pitch: number, d: number): number {
    if (yaw === null) {
      let most = 0;
      for (let i = 0; i <= 6; i++) most = Math.max(most, this.fit((i / 12) * Math.PI, pitch, d));
      return most;
    }
    const aspect = Math.max(0.3, this.stage.camera.aspect);
    const sy = Math.sin(TANK.round ? 0 : yaw), cy = Math.cos(TANK.round ? 0 : yaw), sp = Math.sin(pitch), cp = Math.cos(pitch); // (a bowl is the same from every side)
    let t = 0;
    for (let i = 0; i < 8; i++) {
      const x = (i & 1 ? 0.5 : -0.5) * TANK.w - _look.x, y = (i & 2 ? TANK.h + TANK.head : 0) - _look.y, z = (i & 4 ? 0.5 : -0.5) * TANK.d - _look.z;
      const back = x * sy + z * cy, near = Math.max(d * 0.25, d - (back * cp + y * sp));
      t = Math.max(t, Math.abs(x * cy - z * sy) / near / aspect / 0.86, Math.abs(y * cp - back * sp) / near / 0.6);
    }
    return 2 * d * t;
  }

  /** what the shot wants: fills `_look` and returns the rest */
  private want() {
    const aspect = Math.max(0.3, this.stage.camera.aspect), H = TANK.h, W = TANK.w, D = TANK.d, S = TANK.sand;
    const p = this.pet, from = this.from, close = from === "close";
    if (this.peekAt) {
      // a long lens: about 7 cm from top to bottom, looking down on the ground
      _look.copy(this.peekAt);
      const side = this.peekSide;
      if (side) return { yaw: 0, pitch: 0.06, span: Math.max(0.55, side.tall * 1.5, (side.wide * 1.15) / aspect), dist: 2.6, range: 0.2, blur: 0.35 };
      return { yaw: 0, pitch: 0.7, span: 0.7, dist: 2.6, range: 0.14, blur: 0.5 };
    }
    if (p) {
      const size = p.model.total;
      // near the bottom the camera looks down a little, near the surface it comes level
      const high = MathUtils.clamp((p.pos.y - S) / (H - S), 0, 1);
      _look.copy(p.pos);
      // room in front of its nose, the way it is swimming
      _look.x += MathUtils.clamp(p.vel.x, -0.6, 0.6) * Math.min(0.5, size * 0.4);
      _look.y = Math.max(_look.y, S + Math.min(0.12, size * 0.3));
      const span = MathUtils.clamp(Math.max(size * 3, (size * 2) / aspect), 0.8, H * 1.25) * (close ? 0.62 : 1);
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
      const level = MathUtils.lerp(0.17, 0.015, high);
      // (from low down it looks up at a pet in open water; one on the bottom has the gravel under it)
      const pitch = from === "top" ? this.rise : from === "low" ? MathUtils.lerp(0, -0.17, high) : level;
      return { yaw: this.round + this.aside, pitch: pitch + this.lift, span, dist: Math.max(2.6, span * 1.5), range: Math.min(0.08, size * 0.12) + size * 0.42, blur: MathUtils.lerp(0.75, 0.4, MathUtils.smoothstep(size, 0.8, 2.2)) };
    }
    const drift = prefs.reducedMotion ? 0 : Math.sin(this.time * 0.13), t = drift * 0.07;
    if (close) {
      _look.set(drift * W * 0.03, S + (H - S) * 0.48, 0);
      return { yaw: t, pitch: this.rise, span: H * 0.62, dist: H * 1.5, range: D * 0.18, blur: 0.5 };
    }
    // the rest take in all of the tank
    const front = this.stage.front, low = from === "low";
    _look.set(0, low ? H * 0.56 : front.target.y, 0);
    const yaw = this.round + this.dragYaw, pitch = this.rise, dist = front.pos.distanceTo(front.target) * this.stand.near;
    const range = 0.4 + (D / 2) * Math.abs(Math.cos(yaw)) + (W / 2) * Math.abs(Math.sin(yaw));
    return { yaw: this.round + t * 0.3, pitch, span: this.fit(this.motion === "turntable" ? null : yaw, pitch, dist) * (low ? 0.9 : 1), dist, range, blur: 0.2 };
  }

  /** leaves, stones and wood between the camera and the pet: swing to a side, or rise, to wherever sees it best */
  private clearView(p: Pet) {
    // (only what stands on the camera's side of the pet, and reaches up to it, can be in the way)
    const round = this.round + this.dragYaw, fx = Math.sin(round), fz = Math.cos(round);
    const near: Cover[] = [];
    for (const o of this.cover()) if (o.y1 > p.pos.y && (o.x - p.pos.x) * fx + (o.z - p.pos.z) * fz + o.r > 0) near.push(o);
    const from = this.from === "top" ? this.rise : 0.1, base = Math.tan(from), body = p.model.total * 0.25;
    const sides = this.motion === "turntable" ? [0] : [0, 0.28, -0.28, 0.5, -0.5]; // (a turntable goes round evenly: it only rises)
    let best = 0, lift = 0, bestCost = 1e9, hidden = 0;
    for (const up of [0, 0.16, 0.34]) {
      const rise = up ? Math.tan(from + up) : base;
      for (const yaw of sides) {
        // (staying put is worth something, so the camera doesn't fidget)
        let cost = Math.abs(yaw) * 0.5 + up * 0.8 + Math.abs(yaw - this.aside) * 0.5 + Math.abs(up - this.lift) * 0.5, behind = 0;
        const sx = Math.sin(yaw + round), sz = Math.cos(yaw + round);
        for (const o of near) {
          const ox = o.x - p.pos.x, oz = o.z - p.pos.z, along = ox * sx + oz * sz;
          if (along < o.r * 0.3) continue; // beside or behind it
          const over = p.pos.y + rise * along; // how high the line of sight passes it
          if (over > o.y1 || over < o.y0) continue;
          const hide = o.r * 0.8 + body - Math.abs(ox * sz - oz * sx);
          if (hide > 0) behind += Math.min(1, hide / (body * 2));
        }
        cost += behind;
        if (cost < bestCost) { bestCost = cost; best = yaw; lift = up; hidden = behind; }
      }
    }
    this.aside = best;
    this.lift = lift;
    this.covered = hidden > 0.6;
  }

  /** call right after the camera rig has placed the camera. Returns what the lens should focus on, or null */
  update(dt: number): Focus | null {
    if (!this.active) return null;
    this.time += dt;
    const glide = this.glide.step(dt);
    if (glide) this.swing(glide.dx, glide.dy);
    const calm = prefs.reducedMotion;
    // (it waits while a drag turns the camera, and goes on from there)
    if (this.on && this.motion === "turntable") this.dragYaw += SPIN * cameraPace() * dt * (1 - this.hand);
    if (this.on && this.motion === "cinematic") this.film += cameraPace() * dt;
    this.k = MathUtils.clamp(this.k + ((this.on ? 1 : -1) * dt) / (calm ? 0.01 : 1.1), 0, 1);
    const cam = this.stage.camera;
    const whole = !this.pet && !this.peekAt && this.from === "front";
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
      const d = _dir.length(), pitch = Math.asin(MathUtils.clamp(_dir.y / d, -1, 1));
      let span = 2 * d * Math.tan(MathUtils.degToRad(this.rig.frontFov / 2));
      if (this.motion === "turntable") span = Math.max(span, this.fit(null, pitch, d)); // (a long tank's corners come nearer as it turns)
      this.ease(dt, { yaw: sway, pitch, span, dist: d, range: 0.4 + (TANK.d / 2) * Math.abs(Math.cos(this.yaw)) + (TANK.w / 2) * Math.abs(Math.sin(this.yaw)), blur: 0.2 }, true);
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
    if (this.k === 0) this.pet = this.peekAt = null;
    cam.getWorldDirection(_dir);
    return { focus: Math.max(0.3, _p.subVectors(_look, cam.position).dot(_dir)), range: MathUtils.lerp(TANK.d / 2 + 0.4, this.range, s), blur: MathUtils.lerp(0.2, this.blur, s) };
  }

  private ease(dt: number, w: { yaw: number; pitch: number; span: number; dist: number; range: number; blur: number }, whole: boolean) {
    // the cinematic motion: a slow arc to either side, rising and sinking, closing in and pulling back, each in its own
    // time so it never quite repeats, with less of the picture sharp
    const f = this.film, film = this.motion === "cinematic";
    let yaw = w.yaw + this.dragYaw + Math.sin(f * 0.17) * 0.42;
    const pitch = MathUtils.clamp(w.pitch + this.dragPitch + Math.sin(f * 0.11) * 0.07, -0.2, DRAG.up);
    const span = w.span * this.zoom * (1 - 0.15 * (1 - Math.cos(f * 0.13)));
    const range = w.range * (film ? 0.6 : 1), blur = w.blur + (film ? 0.2 : 0);
    // past the back, count from the other side: the way home to the front is always the short one
    const turn = TURN * Math.round(yaw / TURN);
    this.dragYaw -= turn;
    this.yaw -= turn;
    yaw -= turn;
    if (this.unwind) this.yaw -= TURN * Math.round((this.yaw - yaw) / TURN);
    this.unwind = false;
    // (pulling back for a wider shot also backs the camera off, so the lens never turns into a wide angle)
    const dist = whole ? w.dist : Math.max(w.dist, span * 1.5);
    if (this.fresh) {
      // starting from the front view: the first shot is there from the beginning, and the blend glides over to it
      this.fresh = false;
      this.look.copy(_look);
      Object.assign(this, { yaw, pitch, span, dist, range, blur });
      return;
    }
    if (prefs.reducedMotion && this.look.distanceToSquared(_look) > 1) this.look.copy(_look); // a cut instead of a sweep
    // (the camera speed sets how soon it is at a new angle; a pet it follows never gets away from it)
    const pace = cameraPace(), on = this.pet || this.peekAt ? 3.2 * Math.max(1, pace) : 1.8 * pace;
    this.look.lerp(_look, 1 - Math.exp(-on * dt));
    const k = 1 - Math.exp(-2.4 * pace * dt), q = 1 - Math.exp(-6 * dt);
    this.hand = Math.max(0, this.hand - dt * 0.8);
    // (without the glide it sticks to the finger, and stops with it)
    const keep = 1 - Math.exp(-(2.4 * pace + (prefs.glide ? 7 : 28) * this.hand) * dt);
    this.yaw += (yaw - this.yaw) * keep;
    this.pitch += (pitch - this.pitch) * keep;
    this.lag.yaw = yaw - this.yaw;
    this.lag.pitch = pitch - this.pitch;
    this.span += (span - this.span) * (this.zoom !== 1 ? q : k);
    this.dist += (dist - this.dist) * k;
    this.range += (range - this.range) * k;
    this.blur += (blur - this.blur) * k;
  }

  /** the camera's distance to the glass, measured the way the front view does it (scene/waterLook.ts: fog starts there) */
  get frontDist() {
    const c = this.stage.camera.position;
    const dx = Math.max(0, Math.abs(c.x) - TANK.w / 2), dy = Math.max(0, c.y - TANK.h), dz = Math.max(0, Math.abs(c.z) - TANK.d / 2);
    return Math.hypot(dx, dy, dz) + TANK.d / 2;
  }
}
