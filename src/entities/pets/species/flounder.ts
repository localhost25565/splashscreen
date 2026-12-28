// Peacock flounder: a flatfish that spends most of its time lying still on the bottom. It comes down with a shuffle that
// throws sand over its back and the edge of its fins, and in seconds its colors turn into those of the bottom it lies on;
// only its eyes still move. Then it lifts off and glides away low to a new spot (now and then a little higher), its own
// colors coming back. It keeps to its own business: no playing at the bubbler, no grazing the glass, no trailing after the
// player's fish. At night it simply lies on the bottom.
// (Its body is lowered onto the bottom and follows its rise and fall; rigs/flounder.ts does the rest.)
import { floorHeight } from "#scene/ground";
import type { Doing } from "../doing";
import { MathUtils, Vector3 } from "three";
import { TANK } from "#config";
import { Fish } from "#entities/pets/fish";
import type { PetWorld } from "#entities/pets/world";
import { matchFloor, type FlounderUniforms } from "#models/fish/rigs/flounder";

const _fwd = new Vector3(), _side = new Vector3();

export class Flounder extends Fish {
  /** seconds left lying still on the sand, and a rest to start on arrival */
  private restT = 0;
  private restPending = 0;
  /** 0..1 how far it has settled down onto the sand (body lowered and leveled) */
  private settle = 0;
  /** 0..1 how far its colors have turned into those of the bottom, how much sand lies on it, and seconds of shuffling left */
  private camo = 0;
  private dust = 0;
  private shuffle = 0;
  private lying = false;
  /** which substrate its skin knows */
  private bed = "";
  private w: PetWorld | null = null;

  protected override get habit(): Doing | null {
    return this.restT > 0 ? "camo" : null;
  }

  protected override get sleepsAtNight() {
    return false; // it just lies on the sand, as by day
  }

  protected override get excitement() {
    return this.feeding ? 0.6 : super.excitement;
  }

  protected override interrupt() {
    this.restT = 0;
    this.restPending = 0;
  }

  /** its own wandering: lie still, then glide to another spot (this keeps it from the usual idle play too) */
  protected override speciesLife(w: PetWorld): boolean {
    this.w = w;
    if (this.restT > 0) return true;
    if (this.wanderTimer <= 0 || (this.restPending <= 0 && this.pos.distanceToSquared(this.target) < 0.25)) this.pickWander();
    return true;
  }

  override pickWander() {
    super.pickWander();
    if (this.playerControlled) return;
    this.restT = 0;
    this.restPending = 0;
    const floor = floorHeight(this.pos.x, this.pos.z) + this.model.down + 0.2;
    if (Math.random() < 0.8) {
      // a new spot on the sand, to lie on for a good while: the clearest of a few, so no rock or plant stands on it
      if (this.w) {
        let best = -1;
        for (let i = 0; i < 14; i++) {
          _side.set((Math.random() - 0.5) * (TANK.w - this.model.length), 0, (Math.random() - 0.5) * (TANK.d - this.model.length));
          const clear = this.clearance(this.w, _side) + 0.12 * Math.random();
          if (clear > best) { best = clear; this.target.copy(_side); }
        }
      }
      this.target.y = floor;
      this.restPending = MathUtils.randFloat(12, 40);
      this.wanderTimer = 30;
    } else this.target.y = floor + MathUtils.randFloat(0.3, 0.8); // a glide a little higher
    if (this.w) this.keepTargetInside(this.w);
  }

  /** how much of the bottom round a spot is free (0..1: all of the room it takes up) */
  private clearance(w: PetWorld, p: Vector3) {
    const need = this.model.length * 0.5;
    let free = need;
    for (const o of w.obstacles) free = Math.min(free, Math.hypot(p.x - o.x, p.z - o.z) - o.r);
    for (const f of w.fish) if (f !== this && f instanceof Flounder) free = Math.min(free, Math.hypot(p.x - f.pos.x, p.z - f.pos.z) - need);
    return free / need;
  }

  /** a smooth glide, and still while lying on the sand */
  protected override stroke(dt: number) {
    if (this.restPending > 0 && this.pos.distanceTo(this.target) < 0.5) { this.restT = this.restPending; this.restPending = 0; this.wanderTimer = this.restT; }
    // food or thin water gets it up
    if (this.begging || this.feeding || (this.w?.oxygen ?? 100) < 30) this.restT = 0;
    if (this.restT > 0) {
      this.restT -= dt;
      return 0.02;
    }
    return 1;
  }

  override die(instant = false) {
    super.die(instant);
    // it floats up from where its body was drawn, belly up, its colors gone back to its own
    this.model.body.position.y = 0;
    this.model.body.rotation.x = 0;
    const u = this.model.uniforms as FlounderUniforms;
    u.uCamo.value = u.uDust.value = u.uLie.value = 0;
  }

  /** how high the bottom lies `z` ahead of its middle and `x` to its left (its own units), against its middle */
  private rise(z: number, x: number, s: number, floor: number) {
    if (!this.w) return 0;
    const px = this.pos.x + (_fwd.x * z + _side.x * x) * s, pz = this.pos.z + (_fwd.z * z + _side.z * x) * s;
    return MathUtils.clamp((this.w.floorAt(px, pz) - floor) / s, -0.12, 0.12);
  }

  protected override pose(dt: number, sp: number) {
    if (this.playerControlled) { this.restT = 0; this.restPending = 0; }
    const m = this.model, s = m.root.scale.y, u = m.uniforms as FlounderUniforms;
    const floor = this.w ? this.w.floorAt(this.pos.x, this.pos.z) : floorHeight(this.pos.x, this.pos.z);
    const resting = this.restT > 0;
    // near the bottom it lies on the sand (hovering just over it while it glides along); come to rest, it goes all the way down
    const gap = this.pos.y - floor, near = 1 - (resting ? MathUtils.smoothstep(gap, 1, 1.6) : MathUtils.smoothstep(gap, 0.3, 0.75));
    this.settle = MathUtils.damp(this.settle, near, 3, dt);

    // touching down: a quick shuffle that buries its edge; lifting off, the sand slides away
    const down = resting && this.settle > 0.85 && sp < 0.4;
    if (down !== this.lying) {
      this.lying = down;
      if (down) this.shuffle = 0.9;
      if (this.w) this.w.stirSand(this.pos.x, this.pos.z, 0.42 * s, down ? 14 : 8);
    }
    this.shuffle = Math.max(0, this.shuffle - dt);
    const lift = down ? 0 : 0.05 + 0.05 * Math.min(1, sp / 0.4);
    m.body.position.y = this.settle * ((floor - this.pos.y) / s - 0.004 + lift);
    // level out on the sand (the root tips nose up or down as it rises and sinks), and hardly bank
    _fwd.set(0, 0, 1).applyQuaternion(m.root.quaternion);
    m.body.rotation.x = Math.asin(MathUtils.clamp(_fwd.y, -1, 1)) * this.settle;
    m.body.rotation.z = (this.sick && !down ? 0.25 : this.bank * 0.3) * (1 - this.settle);

    // it lies along the bottom's own shape
    u.uLie.value = MathUtils.damp(u.uLie.value, down ? 1 : 0, 5, dt);
    if (this.settle > 0.01) {
      _fwd.y = 0;
      _fwd.normalize();
      _side.set(_fwd.z, 0, -_fwd.x);
      const a = this.rise(0.36, 0, s, floor), b = this.rise(-0.36, 0, s, floor), c = this.rise(0, 0.28, s, floor), d = this.rise(0, -0.28, s, floor);
      const k = 1 - Math.exp(-6 * dt), l = u.uLay.value;
      l.x += ((a - b) / 0.72 - l.x) * k;
      l.y += ((a + b) / 0.26 - l.y) * k;
      l.z += ((c - d) / 0.56 - l.z) * k;
      l.w += ((c + d) / 0.157 - l.w) * k;
    }

    // lying still, its colors turn into those of the bottom; moving off, they come back quickly
    // (a new substrate: they let go of the old one first)
    const bed = this.w?.floorLook();
    if (bed && bed.id !== this.bed && this.camo < 0.05) {
      matchFloor(u, bed, s);
      this.bed = bed.id;
    }
    const match = resting && !this.sick && bed?.id === this.bed;
    this.camo = MathUtils.damp(this.camo, match ? 1 : 0, match ? 0.5 : 3, dt);
    this.dust = MathUtils.damp(this.dust, down ? 1 : 0, down ? 2.4 : 5, dt);
    u.uCamo.value = this.camo;
    u.uDust.value = this.dust;
    m.animate?.(dt, this.shuffle > 0 ? 1 : resting ? 0 : Math.min(1, sp / 0.5), 0, 0);
  }
}
