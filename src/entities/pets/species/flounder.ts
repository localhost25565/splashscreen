// Peacock flounder: a flatfish that spends most of its time lying still on the sand, its colors fading to match it,
// then glides off low over the bottom to a new spot (now and then a little higher). It keeps to its own business: no
// playing at the bubbler, no grazing the glass, no trailing after the player's fish. At night it simply lies on the
// sand. Lying down, its body is lowered onto the sand and leveled; the rig ripples its fins and swivels its eyes.
import { MathUtils, Vector3 } from "three";
import { TANK } from "#config";
import { Fish } from "#entities/pets/fish";
import type { PetWorld } from "#entities/pets/world";
import type { FlounderUniforms } from "#models/fish/rigs/flounder";

const _fwd = new Vector3();

export class Flounder extends Fish {
  /** seconds left lying still on the sand, and a rest to start on arrival */
  private restT = 0;
  private restPending = 0;
  /** 0..1 how far it has settled down onto the sand (body lowered and leveled) */
  private settle = 0;
  private camo = 0;
  private w: PetWorld | null = null;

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
    const floor = TANK.sand + this.model.down + 0.2;
    if (Math.random() < 0.8) {
      // a new spot on the sand, to lie on for a good while
      this.target.y = floor;
      this.restPending = MathUtils.randFloat(12, 40);
      this.wanderTimer = 30;
    } else this.target.y = floor + MathUtils.randFloat(0.3, 0.8); // a glide a little higher
    if (this.w) this.keepTargetInside(this.w);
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
    // it floats up from where its body was drawn, belly up
    this.model.body.position.y = 0;
    this.model.body.rotation.x = 0;
  }

  protected override pose(dt: number, sp: number) {
    if (this.playerControlled) { this.restT = 0; this.restPending = 0; }
    const m = this.model, s = m.root.scale.y;
    const floor = this.w ? this.w.floorAt(this.pos.x, this.pos.z) : TANK.sand;
    const resting = this.restT > 0;
    // near the bottom it lies on the sand (hovering just over it while it glides along)
    const near = MathUtils.smoothstep(this.pos.y - floor, 0.75, 0.3);
    this.settle = MathUtils.damp(this.settle, near, 3, dt);
    const lift = resting ? 0 : 0.03 + 0.05 * Math.min(1, sp / 0.4);
    m.body.position.y = this.settle * ((floor - this.pos.y) / s + 0.03 + lift);
    // level out on the sand (the root tips nose up or down as it rises and sinks), and hardly bank
    _fwd.set(0, 0, 1).applyQuaternion(m.root.quaternion);
    m.body.rotation.x = Math.asin(MathUtils.clamp(_fwd.y, -1, 1)) * this.settle;
    m.body.rotation.z = this.sick ? 0.25 : this.bank * 0.3 * (1 - this.settle);
    // lying still, its colors fade to match the sand; moving off, they come back quickly
    this.camo = MathUtils.damp(this.camo, resting && !this.sick ? 1 : 0, resting ? 0.5 : 3, dt);
    (m.uniforms as FlounderUniforms).uCamo.value = this.camo;
    m.animate?.(dt, resting ? 0 : Math.min(1, sp / 0.5), 0, 0);
  }
}
