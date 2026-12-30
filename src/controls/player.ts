// Camera rig (2D front view <-> 3D fish Play mode) and the player swim controller.
import { floorHeight } from "#scene/ground";
import { Euler, MathUtils, Quaternion, Vector3 } from "three";
import { TANK, keepInTank } from "#config";
import type { Pet, PetWorld } from "#entities/pets";
import type { Stage } from "#scene/stage";
import { Glide, dragGain } from "./glide";

export interface PlayerInput {
  moveX: number; // turn (-1 left .. 1 right)
  moveY: number; // forward (-1 back .. 1 forward)
  /** a finger / mouse is dragging the view, or it still glides from that: hold the current tilt */
  looking: boolean;
  lookX: number; // accumulated drag deltas (px) consumed each frame
  lookY: number;
  action: boolean; // the action button: an edge-triggered request to dash
}

/** dashing burns energy: a fish below `minHunger` (hungry) is too weak to dash, and each dash costs `hungerCost` */
export const BOOST = { duration: 0.85, cooldown: 3.2, mult: 2.6, minHunger: 35, hungerCost: 6 };

const _fwd = new Vector3();
const _camPos = new Vector3();
const _camLook = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _e = new Euler(0, 0, 0, "YXZ");
const _q = new Quaternion();
const _desired = new Vector3();
const _front = new Vector3();

/** how far the look-mode orbit may go, and how far a drag has to go before the view stays there (otherwise it springs back) */
/** front-view zoom limits (multiples of the fitted camera distance) */
const ZOOM = { min: 0.3, max: 1.5 };
const ORBIT = { maxPitch: 1.35, stayYaw: 0.75, stayPitch: 0.6 * 1.35 };

export class CameraRig {
  mode: "front" | "toPlay" | "play" | "toFront" = "front";
  t = 0; // 0 front .. 1 Play mode
  fish: Pet | null = null;
  yaw = 0;
  pitch = 0;
  boostTime = 0;
  boostCooldown = 0;
  /** on the way from one pet to another (1 .. 0): the camera sets off gently, then keeps up as closely as ever */
  private over = 0;
  /** Look-mode orbit (lid off): yaw swings round the tank, pitch lifts the camera toward the top view. */
  /** the front view's field of view */
  get frontFov() {
    return this.stage.front.fov;
  }
  /** the front camera's distance from the tank's middle */
  frontDist = 0;
  orbitYaw = 0;
  orbitPitch = 0;
  private orbitYawT = 0;
  private orbitPitchT = 0;
  private orbitHeld = false;
  /** how high the last drag could lift it */
  private orbitTop = ORBIT.maxPitch;
  /** a quick drag carries on for a moment after the finger lifts */
  private readonly glide = new Glide();
  /** camera distance multiplier for the front view: below 1 is zoomed in, above 1 zoomed out (mouse wheel / pinch) */
  zoom = 1;
  private zoomT = 1;
  private lookPos = new Vector3();
  private smoothCam = new Vector3();
  private smoothLook = new Vector3();

  constructor(private stage: Stage) {}

  get inPlay() {
    return this.mode !== "front";
  }

  /** start from this far round the tank, and swing to the front from there */
  orbitFrom(yaw: number) {
    this.orbitYaw = yaw;
    this.orbitYawT = 0;
  }

  /** the camera is (or is staying) away from the front view */
  get orbited() {
    return Math.abs(this.orbitYawT) > 0.02 || this.orbitPitchT > 0.02 || Math.abs(this.orbitYaw) > 0.05 || this.orbitPitch > 0.05;
  }

  /** a finger drag while looking round the tank: dx / dy are pixels */
  orbitBy(dx: number, dy: number, maxPitch = ORBIT.maxPitch) {
    this.orbitHeld = true;
    this.orbitTop = maxPitch;
    this.glide.track(dx, dy);
    this.orbitTurn(dx, dy);
  }
  private orbitTurn(dx: number, dy: number) {
    const per = 0.006 * dragGain();
    this.orbitYawT -= dx * per; // all the way round
    // past the back, count from the other side: the way home to the front is always the short one
    const turn = Math.PI * 2 * Math.round(this.orbitYawT / (Math.PI * 2));
    this.orbitYawT -= turn;
    this.orbitYaw -= turn;
    this.orbitPitchT = MathUtils.clamp(this.orbitPitchT + dy * per, 0, this.orbitTop);
  }

  /** a finger is on the view: it stops gliding. Returns true if it was still clearly turning */
  orbitHold(): boolean {
    return this.glide.stop();
  }

  /** zoom the front view by a factor (< 1 in, > 1 out); eases to the new distance */
  zoomBy(factor: number) {
    this.zoomT = MathUtils.clamp(this.zoomT * factor, ZOOM.min, ZOOM.max);
  }

  /** the finger lifted: a light peek springs back to the front, a hard drag (or a quick one that glides that far) stays where it comes to rest (drag back toward the middle to return). Returns true if it stays. */
  orbitRelease(): boolean {
    this.glide.release();
    const { x, y } = this.glide.left, per = 0.006 * dragGain();
    const yaw = this.orbitYawT - x * per, pitch = Math.min(this.orbitPitchT + y * per, this.orbitTop);
    const stays = Math.abs(yaw - Math.PI * 2 * Math.round(yaw / (Math.PI * 2))) > ORBIT.stayYaw || pitch > ORBIT.stayPitch;
    if (!stays) this.orbitReset(); // (else it goes on keeping up closely, and stops where the drag or its glide does)
    return stays;
  }

  /** ease back to the fitted zoom */
  zoomReset() {
    this.zoomT = 1;
  }

  /** ease back to the front view */
  orbitReset() {
    this.glide.stop();
    this.orbitHeld = false;
    this.orbitYawT = 0;
    this.orbitPitchT = 0;
  }

  /** the front camera, swung round the tank by the current orbit */
  private frontPos(out: Vector3) {
    const fr = this.stage.front;
    _a.subVectors(fr.pos, fr.target);
    const r = _a.length() * this.zoom;
    const p0 = Math.atan2(_a.y, Math.hypot(_a.x, _a.z));
    const p = Math.min(p0 + this.orbitPitch, 1.5);
    const dx = Math.sin(this.orbitYaw) * Math.cos(p), dy = Math.sin(p), dz = Math.cos(this.orbitYaw) * Math.cos(p);
    this.frontDist = r;
    return out.set(fr.target.x + dx * r, fr.target.y + dy * r, fr.target.z + dz * r);
  }

  enter(f: Pet) {
    this.take(f);
    this.over = 0;
    this.mode = "toPlay";
    this.orbitReset(); // swoop in from wherever the camera is: it eases back to the front as it goes
    this.playPose(this.smoothCam, this.smoothLook);
  }

  /** swim on as another pet: the one before is let go, and the camera glides over to this one */
  switchTo(f: Pet) {
    if (this.fish) this.fish.playerControlled = false;
    this.take(f);
    this.over = 1;
  }

  private take(f: Pet) {
    this.fish = f;
    f.playerControlled = true;
    // start with the fish's current heading
    _fwd.set(0, 0, 1).applyQuaternion(f.model.root.quaternion);
    this.yaw = Math.atan2(_fwd.x, _fwd.z);
    // a critter on the glass faces up, so the heading says nothing: face the glass it is stuck to
    if (!f.swims && Math.hypot(_fwd.x, _fwd.z) < 0.05 && Math.abs(f.pos.z) > TANK.d / 2 - 0.1) this.yaw = f.pos.z < 0 ? Math.PI : 0;
    this.yaw = f.playYaw ?? this.yaw;
    this.pitch = 0;
    this.boostTime = this.boostCooldown = 0;
  }

  exit() {
    if (!this.fish) return;
    this.mode = "toFront";
  }

  /** Over-the-shoulder pose behind the controlled fish. */
  private playPose(pos: Vector3, look: Vector3) {
    const f = this.fish!;
    _fwd.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    const near = f.room, back = 0.15 + 0.65 * near + f.model.total * 1.3;
    pos.copy(f.pos).addScaledVector(_fwd, -back);
    pos.y += 0.32 * near + f.model.length * 0.3;
    // keep the camera inside the water
    const m = 0.08;
    pos.y = MathUtils.clamp(pos.y, floorHeight(pos.x, pos.z) + 0.1 + 0.15 * near, TANK.level - 0.08);
    keepInTank(pos, pos.y, m);
    look.copy(f.pos).addScaledVector(_fwd, 0.7 + 1.5 * near);
  }

  /** set when a dash was refused because the fish is too hungry (main shows a hint, then clears it) */
  boostDenied = false;
  private trailAcc = 0;

  /** Player swimming. Called instead of fish.think() while in Play mode. */
  drive(inp: PlayerInput, w: PetWorld, emitBubble: (x: number, y: number, z: number) => void) {
    const f = this.fish!;
    const dt = w.dt;
    const gain = dragGain(); // (the drag only: the keys and the joystick steer the pet, not the camera)
    this.yaw -= inp.moveX * 2.2 * dt + inp.lookX * 0.005 * gain;
    this.pitch = MathUtils.clamp(this.pitch - inp.lookY * 0.004 * gain, -0.9, 0.9);
    // ease pitch back toward level once you let go of the view
    if (!inp.looking) this.pitch *= 1 - Math.min(1, dt * 0.8);
    inp.lookX = 0;
    inp.lookY = 0;

    // a mussel or an oyster claps shut instead of dashing: it costs no hunger
    if (f.canShut && inp.action && this.boostCooldown <= 0) {
      f.snapShut(w);
      this.boostCooldown = BOOST.cooldown;
    }
    // snails plod: they have no dash at all (the action button is hidden for them, unless they can shut)
    if (!f.canBoost) inp.action = false;
    if (inp.action && this.boostCooldown <= 0) {
      if (f.hunger < BOOST.minHunger) this.boostDenied = true;
      else {
        this.boostTime = BOOST.duration;
        this.boostCooldown = BOOST.cooldown;
        f.hunger = Math.max(0, f.hunger - BOOST.hungerCost);
        f.dashed();
      }
    }
    inp.action = false;
    this.boostTime = Math.max(0, this.boostTime - dt);
    this.boostCooldown = Math.max(0, this.boostCooldown - dt);

    // shrimp & snails crawl (or hop-swim) instead of swimming freely
    if (!f.swims) {
      f.playCrawl(inp.moveY, this.yaw, this.pitch, this.boostTime > 0 ? BOOST.mult : 1, w);
      if (this.boostTime > 0) {
        _a.copy(f.pos).addScaledVector(_fwd.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), -f.model.total * 0.6);
        _a.y += 0.05;
        emitBubble(_a.x, _a.y, _a.z);
      }
      return;
    }
    const base = Math.max(1.1, f.def.speed * 2) * f.computeVigor(w.temp, w.oxygen);
    const boosting = this.boostTime > 0;
    const speed = base * (boosting ? BOOST.mult : 1);
    _fwd.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    _desired.copy(_fwd).multiplyScalar(speed * Math.max(-0.4, inp.moveY));
    f.vel.lerp(_desired, Math.min(1, dt * (boosting ? 6 : 3)));
    f.integrate(w);
    // orient to the player's heading, even when idle
    _e.set(-this.pitch * 0.8, this.yaw, 0);
    _q.setFromEuler(_e);
    f.model.root.quaternion.slerp(_q, Math.min(1, (dt * 8) / Math.max(1, Math.sqrt(f.model.length / 1.3)))); // (a big fish comes round more slowly)

    if (boosting) {
      // trail from the tail, pushed slightly below the camera's line of sight
      _a.copy(f.pos).addScaledVector(_fwd, -f.model.total * 0.7);
      _a.y -= 0.12;
      // a steady stream of small bubbles (rate by time, not by frame) with a little spread along the wake
      this.trailAcc += dt * 38;
      while (this.trailAcc >= 1) {
        this.trailAcc -= 1;
        const k = Math.random() * speed * dt * 1.5;
        emitBubble(_a.x - _fwd.x * k, _a.y - _fwd.y * k, _a.z - _fwd.z * k);
      }
    }
  }

  update(dt: number) {
    const cam = this.stage.camera;
    const fr = this.stage.front;
    if (this.mode === "toPlay") {
      this.t = Math.min(1, this.t + dt / 0.9);
      if (this.t >= 1) this.mode = "play";
    } else if (this.mode === "toFront") {
      this.t = Math.max(0, this.t - dt / 0.8);
      if (this.t <= 0) {
        this.mode = "front";
        if (this.fish) this.fish.playerControlled = false;
        this.fish = null;
      }
    }

    const on = this.glide.step(dt);
    if (on) this.orbitTurn(on.dx, on.dy);
    // ease the orbit toward its target (closely while a finger turns it, gently on the way back to the front)
    this.zoom += (this.zoomT - this.zoom) * Math.min(1, dt * 12);
    const ok = Math.min(1, dt * (this.orbitHeld ? 22 : 7));
    this.orbitYaw += (this.orbitYawT - this.orbitYaw) * ok;
    this.orbitPitch += (this.orbitPitchT - this.orbitPitch) * ok;
    this.frontPos(_front);

    if (this.mode === "front" || !this.fish) {
      cam.position.copy(_front);
      cam.fov = this.frontFov;
      cam.near = 1;
      cam.far = 200;
      cam.lookAt(fr.target);
      cam.updateProjectionMatrix();
      return;
    }
    this.playPose(_a, _b);
    this.over = Math.max(0, this.over - dt / 0.8);
    const keep = dt * (1 - 0.85 * this.over);
    this.smoothCam.lerp(_a, Math.min(1, keep * 6));
    this.smoothLook.lerp(_b, Math.min(1, keep * 8));
    const s = this.t * this.t * (3 - 2 * this.t); // smoothstep
    _camPos.lerpVectors(_front, this.smoothCam, s);
    _camLook.lerpVectors(fr.target, this.smoothLook, s);
    this.lookPos.copy(_camLook);
    cam.position.copy(_camPos);
    // the fish-cam fov is vertical: on a tall phone screen that would be a narrow, zoomed-in slice, so widen it
    // until the horizontal view matches a desktop window (capped so it does not fish-eye)
    const playFov = Math.min(100, 2 * MathUtils.radToDeg(Math.atan(Math.tan(MathUtils.degToRad(34)) * Math.max(1, 1.5 / cam.aspect))));
    cam.fov = MathUtils.lerp(this.frontFov, playFov + (this.boostTime > 0 ? 8 : 0), s);
    cam.near = MathUtils.lerp(1, 0.05, s);
    cam.lookAt(this.lookPos);
    cam.updateProjectionMatrix();
  }

  /** 0..1 how far into Play mode we are (for fog / HUD fades) */
  get blend() {
    const t = this.t;
    return t * t * (3 - 2 * t);
  }
}
