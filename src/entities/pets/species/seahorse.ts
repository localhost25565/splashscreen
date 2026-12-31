// Seahorse: a poor swimmer that drifts upright, pushed by its fluttering back fin, and spends most of its time holding on:
// it picks a free branch of a coral or a blade of a plant, comes up beside it with its belly toward it, winds its tail round
// it and hangs there, swaying, for a good while (all night, after dark). With nothing it can go round (mushroom corals, a
// bare tank) it hovers low instead, its tail curled up.
// It stays upright when it rises or sinks (it doesn't tip nose-up like a fish).
import type { Doing } from "../doing";
import { MathUtils, Quaternion, Vector3 } from "three";
import { keepInTank } from "#config";
import { Fish } from "#entities/pets/fish";
import type { Hold, Obstacle, PetWorld } from "#entities/pets/world";
import { HOLD, type SeahorseUniforms } from "#models/fish/rigs/seahorse";

const _hold = new Vector3(), _fwd = new Vector3(), _up = new Vector3(0, 1, 0), _spot = new Vector3(), _q = new Quaternion();

export class Seahorse extends Fish {
  /** seconds left holding on, and how long it means to once it gets there */
  private holdT = 0;
  private holdPending = 0;
  /** what it holds, or is on its way to (null: nothing with a stem, only a place to hover at) */
  private hold: Hold | null = null;
  private readonly own: Hold = { uid: 0, n: 0, at: new Vector3(), up: new Vector3(0, 1, 0), r: 0.03, out: new Vector3(0, 0, 1) };
  private hovers = false;
  /** 0..1 how far its tail has wound round it */
  private grip = 0;
  /** something in the tank has a stem for it */
  private stems = false;
  private stemsT = 0;
  private w: PetWorld | null = null;

  protected override get habit(): Doing | null {
    return this.holdT > 0 ? "hold" : null;
  }
  override get holds() {
    return this.hold?.uid;
  }
  /** after dark it sleeps holding on, instead of settling down among the plants */
  protected override get sleepsAtNight() {
    return !this.stems;
  }
  protected override interrupt() {
    this.letGo();
  }
  private letGo() {
    this.hovers = false;
    this.holdT = 0;
    this.holdPending = 0;
    this.hold = null;
  }

  protected override cool(dt: number) {
    this.stemsT -= dt;
  }
  protected override speciesLife(w: PetWorld): boolean {
    this.w = w;
    if (this.stemsT <= 0) {
      this.stemsT = 2;
      if (!this.hold) this.stems = w.holdOn(this.pos, this.own, "near");
    }
    // on its way to a stem, holding on, or hovering over its spot: nothing else to do
    return this.wanderTimer > 0 && (this.hovers || (!!this.hold && (this.holdT > 0 || this.holdPending > 0)));
  }

  /** where the middle of its body belongs when it holds on */
  private station(h: Hold, out: Vector3) {
    const s = this.model.root.scale.y;
    out.copy(h.at).addScaledVector(h.out, HOLD.ahead * s + h.r * 0.5);
    out.y += HOLD.below * s;
    if (this.w) out.y = Math.max(out.y, this.w.floorAt(out.x, out.z) + 0.27 * s);
    return out;
  }

  override pickWander() {
    super.pickWander();
    this.letGo();
    if (this.playerControlled || !this.w) return;
    const w = this.w;
    if (Math.random() < (w.night ? 1 : 0.75) && this.findStem(w)) {
      this.stems = true;
      this.hold = this.own;
      this.station(this.own, this.target);
      this.holdPending = (w.night ? 60 : 20) + Math.random() * 40;
      this.wanderTimer = 60;
    } else if (Math.random() < 0.7 && (w.nearestReef(this.pos, _hold, "coral") || w.nearestPlant(this.pos, _hold))) {
      // nothing to go round: hang about over a low coral
      this.target.set(_hold.x + (Math.random() - 0.5) * 0.35, _hold.y + this.model.down * 0.9 + Math.random() * 0.15, _hold.z + Math.random() * 0.15);
      this.keepTargetInside(w);
      this.hovers = true;
      this.wanderTimer = 12 + Math.random() * 20;
    }
  }

  /** a stem to hold on to, clear of the other seahorses; false when there is none */
  private findStem(w: PetWorld) {
    const how = Math.random() < 0.5 ? "near" : "any";
    for (let i = 0; i < 8; i++) {
      if (!w.holdOn(this.pos, this.own, how)) return false;
      this.station(this.own, _spot);
      if (w.fish.every((f) => f === this || !(f instanceof Seahorse) || (f.hold ? f.station(f.hold, _hold) : f.pos).distanceTo(_spot) > 0.5)) break;
    }
    return true;
  }

  /** (it comes right up to the branch, past the coral's outer column) */
  protected override ignores(o: Obstacle) {
    return !!this.hold && Math.hypot(o.x - this.hold.at.x, o.z - this.hold.at.z) < o.r + 0.9;
  }

  /** it can come down low beside what it holds: its tail is round the stem then, not hanging under it */
  protected override ground(w: PetWorld, x: number, z: number) {
    return super.ground(w, x, z) - this.low * 0.26 * this.model.root.scale.y;
  }
  private low = 0;
  /** which way it faced a moment ago: it comes round slowly, never in a snap */
  private readonly faced = new Quaternion();
  private began = false;

  protected override stroke(dt: number) {
    if (this.hold && (this.feeding || this.begging || (this.w?.oxygen ?? 100) < 30)) this.letGo();
    if (this.holdPending > 0 && this.pos.distanceTo(this.station(this.own, _spot)) < 0.16) {
      this.holdT = this.holdPending;
      this.holdPending = 0;
      this.wanderTimer = this.holdT + 1;
    }
    if (this.holdT > 0) {
      this.holdT -= dt;
      if (this.nightNow) this.sleeping = true;
      if (this.holdT <= 0) this.letGo();
      return 0;
    }
    return 1;
  }

  override die(instant = false) {
    super.die(instant);
    this.letGo();
    // its tail comes off what it held, and hangs in its own curl from here on
    (this.model.uniforms as SeahorseUniforms).uGrip.value = this.grip = 0;
    this.model.animate?.(0, 0, 0, 0);
  }

  protected override pose(dt: number, sp: number) {
    const m = this.model, u = m.uniforms as SeahorseUniforms, s = m.root.scale.y;
    if (this.playerControlled) this.letGo();
    // the coral was moved or taken away
    if (this.hold && this.w && !this.w.holdOn(this.pos, this.own, "again")) this.letGo();
    // (the dev gallery holds it still with nothing there)
    const on = this.holdT > 0 && !!this.hold;
    if (on) {
      // it keeps its place beside the stem, facing it, however the water moves it
      const k = 1 - Math.exp(-2.2 * dt);
      this.pos.lerp(this.station(this.own, _spot), k);
      keepInTank(this.pos, this.pos.y, 0.12);
      this.vel.multiplyScalar(1 - k);
      _q.setFromAxisAngle(_up, Math.atan2(-this.own.out.x, -this.own.out.z));
      m.root.quaternion.slerp(_q, k);
      const near = this.pos.distanceTo(_spot) < 0.12 && m.root.quaternion.angleTo(_q) < 0.35;
      this.grip = Math.min(1, this.grip + (near ? dt / 1.6 : 0));
    } else this.grip = Math.max(0, this.grip - dt / 0.7);
    if (this.began && !this.playerControlled) m.root.quaternion.copy(this.faced.rotateTowards(m.root.quaternion, 2.2 * dt));
    else this.faced.copy(m.root.quaternion);
    this.began = true;
    u.uGrip.value = MathUtils.smoothstep(this.grip, 0, 1);
    const beside = this.hold ? 1 - MathUtils.smoothstep(Math.hypot(this.pos.x - this.own.at.x, this.pos.z - this.own.at.z), 0.35, 0.9) : 0;
    this.low = MathUtils.damp(this.low, beside, 2, dt);
    // close to the bottom it draws its tail up under it
    const gap = this.w ? (this.pos.y - this.w.floorAt(this.pos.x, this.pos.z)) / s : 1;
    u.uTuck.value = MathUtils.damp(u.uTuck.value, 1 - MathUtils.smoothstep(gap, 0.24, 0.42), 4, dt);

    m.animate?.(dt, this.holdT > 0 ? 0 : Math.min(1, sp / 0.25), 0, 0);
    // undo the root's nose-up / nose-down pitch so it stays upright
    _fwd.set(0, 0, 1).applyQuaternion(m.root.quaternion);
    m.body.rotation.x += Math.asin(MathUtils.clamp(_fwd.y, -1, 1));
    if (this.grip > 0) {
      // the stem, as its body sees it
      m.root.updateWorldMatrix(true, false);
      m.body.updateWorldMatrix(false, false);
      u.uStem.value.copy(this.own.at);
      m.body.worldToLocal(u.uStem.value);
      u.uStemDir.value.copy(this.own.up).applyQuaternion(_q.copy(m.root.quaternion).multiply(m.body.quaternion).invert()).normalize();
      u.uStemR.value = this.own.r / s;
    }
  }
}
