// Atlantic pygmy octopus: a crawler that keeps the octopus' hours and moods.
//   - Nocturnal: by day it tucks into a den (at the foot of live rock if there is one) with its arms curled round it,
//     faded to a bumpy, sandy mottle; at night it crawls the sand and the glass and jets off now and then.
//   - A tap on the glass close by, or a fright, sends it off in a jet, mantle first, flushed dark red; a bad scare
//     leaves a cloud of ink behind.
//   - Its skin shows its mood (the model's shader reads these): camouflaged while still, flushed when alarmed, dark
//     clouds passing over it when worked up, pale when stressed or ill.
import { floorHeight } from "#scene/ground";
import type { Doing } from "../doing";
import { MathUtils, Vector3 } from "three";
import { TANK, keepInTank } from "#config";
import { Shrimp } from "#entities/pets/shrimp";
import type { PetWorld } from "#entities/pets/world";
import type { OctopusModel } from "#models/critters/octopus";

const _t = new Vector3();

export class PygmyOctopus extends Shrimp {
  /** seconds left in a jet, and before it can ink again (it only has so much) */
  private jetT = 0;
  private inkCool = 0;
  private camo = 0;
  private flush = 0;
  private pale = 0;

  override get doing(): Doing {
    return this.jetT > 0 && !this.playerControlled ? "jet" : super.doing;
  }

  protected override get nocturnal() {
    return true;
  }
  protected override get tuckPose() {
    return this.sleep;
  }
  protected override get swimPace() {
    return this.jetT > 0 ? 3.4 : 1;
  }

  /** its den: tucked in at the foot of the live rock */
  protected override denSpot(w: PetWorld, out: Vector3) {
    if (!w.nearestReef(this.pos, _t, "rock")) return false;
    out.set(_t.x + (Math.random() - 0.5) * 0.2, 0, _t.z + (Math.random() - 0.5) * 0.2);
    return true;
  }

  override tapGlass(at: Vector3, radius: number) {
    super.tapGlass(at, radius);
    if (this.dead || this.playerControlled || this.sick) return;
    const d = this.pos.distanceTo(at);
    if (d > radius) return;
    // the closer the tap, the likelier it jets off; right beside it, it inks too
    if (Math.random() < 0.3 + 0.55 * (1 - d / radius)) this.jetFrom(at, d < radius * 0.4 && Math.random() < 0.7);
  }

  override scare(from: Vector3, _secs: number) {
    if (this.dead || this.playerControlled) return;
    this.jetFrom(from, true);
  }

  /** played, a dash is a jet that leaves a cloud of ink behind */
  override dashed() {
    (this.model as OctopusModel).ink(this.pos, _t.copy(this.vel).negate());
  }

  /** jet away from `from`, mantle first, now and then leaving a cloud of ink behind */
  private jetFrom(from: Vector3, ink: boolean) {
    _t.subVectors(this.pos, from);
    _t.y = 0;
    if (_t.lengthSq() < 1e-4) _t.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    _t.setLength(MathUtils.randFloat(1.8, 2.8)).add(this.pos);
    _t.y = floorHeight(_t.x, _t.z) + MathUtils.randFloat(0.5, 1.2);
    keepInTank(_t, _t.y, 0.7);
    this.dart(_t, 1.3);
    this.jetT = 1.3;
    if (ink && this.inkCool <= 0) {
      (this.model as OctopusModel).ink(this.pos, _t.sub(this.pos).negate()); // (at what frightened it)
      this.inkCool = 45;
    }
  }

  override tick(dt: number) {
    this.jetT = Math.max(0, this.jetT - dt);
    this.inkCool = Math.max(0, this.inkCool - dt);
    const u = (this.model as OctopusModel).uniforms;
    if (!this.dead) {
      // still on the sand (resting in its den above all), it fades to match; on the move its colors come back
      const still = (this.mode === "floor" || this.mode === "deck") && this.vel.lengthSq() < 0.0004;
      const hide = this.sick ? 0 : Math.max(this.sleep, still ? 0.25 : 0);
      this.camo = MathUtils.damp(this.camo, hide, hide > this.camo ? 0.8 : 4, dt);
      // alarmed (a tap close by, a jet): flushed dark in a blink, fading back over a few seconds
      const alarmed = this.excitement > 0 || this.jetT > 0 ? 1 : 0;
      this.flush = MathUtils.damp(this.flush, alarmed, alarmed ? 10 : 0.8, dt);
      // stressed or unwell: blanched pale
      this.pale = MathUtils.damp(this.pale, Math.max(this.stress, this.sick ? 0.9 : 0), 1, dt);
    }
    u.uCamo.value = this.camo * (1 - this.flush);
    u.uFlush.value = this.flush;
    u.uPale.value = this.pale;
    super.tick(dt);
  }
}
