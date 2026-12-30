// Pets that swim but would rather walk: the axolotl and the musk turtle. On the bottom they stand on their feet and step
// along it, lying along the slope of the gravel; now and then they push off and swim. They rest for long spells.
import { floorHeight } from "#scene/ground";
import { MathUtils } from "three";
import { TANK } from "#config";
import { Fish } from "#entities/pets/fish";
import type { PetWorld } from "#entities/pets/world";

export abstract class Walker extends Fish {
  /** seconds left resting (still, legs relaxed), and a rest to start once it reaches its spot */
  protected restT = 0;
  protected restPending = 0;
  protected w: PetWorld | null = null;

  /** how fast it walks, compared with how fast it swims */
  protected abstract readonly walkPace: number;

  protected override get excitement() {
    return this.begging || this.feeding ? 1 : 0;
  }

  /** a spot on the gravel is walked to, one above it is swum to; you steer it off the bottom by looking up */
  protected override get grounded() {
    if (this.playerControlled) return this.vel.y < 0.1;
    const t = this.target;
    return t.y < (this.w ? this.w.floorAt(t.x, t.z) : floorHeight(t.x, t.z)) + this.model.down + 0.4 * this.room;
  }

  override think(w: PetWorld) {
    this.w = w;
    super.think(w);
  }

  /** a fright ends a rest */
  protected override interrupt() {
    this.restT = 0;
    this.restPending = 0;
  }

  /** at rest, and close enough to its spot to stay there */
  protected get settled() {
    return this.restT > 0 && this.pos.distanceToSquared(this.target) < 0.36;
  }

  /** count a rest down (or start the one waiting for it to arrive); true while it lies still */
  protected resting(dt: number): boolean {
    // (a little wider than the 0.5 at which a fish moves on to its next spot, so the rest gets to start)
    if (this.restPending > 0 && this.pos.distanceTo(this.target) < 0.55) { this.restT = this.restPending; this.restPending = 0; this.wanderTimer = this.restT; }
    // food wakes it, and so does thin water (it has to go up)
    if (this.begging || this.feeding || (this.w?.oxygen ?? 100) < 30) this.restT = 0;
    if (this.restT <= 0) return false;
    this.restT -= dt;
    // settle the last little way
    if (this.settled) this.pos.y += (this.target.y - this.pos.y) * Math.min(1, dt * 0.8) * (1 - this.stand);
    return true;
  }

  protected override stroke(dt: number) {
    return this.resting(dt) ? 0.03 : MathUtils.lerp(1, this.walkPace, this.stand);
  }

  /** tip the body to lie along the slope it stands on, or by `swimming` (nose down is above 0) off the bottom */
  protected tip(dt: number, swimming: number) {
    const b = this.model.body;
    b.rotation.x = MathUtils.lerp(b.rotation.x, MathUtils.lerp(swimming, this.slope, this.stand), Math.min(1, dt * 4));
  }
}
