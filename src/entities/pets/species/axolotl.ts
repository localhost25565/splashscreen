// Axolotl: slow and gentle. It strolls along the bottom and lies about on it for long spells, now and then pushes off and
// glides with its tail to somewhere else, and every minute or two swims up for a gulp of air (it has lungs as well as gills).
import { floorHeight } from "#scene/ground";
import type { Doing } from "../doing";
import { MathUtils, Vector3 } from "three";
import { TANK } from "#config";
import type { PetWorld } from "#entities/pets/world";
import { Walker } from "./walker";

export class Axolotl extends Walker {
  protected readonly walkPace = 0.55;
  /** going up for air: seconds left, the wait before the next time, and where */
  private airT = 0;
  private airCool = 30 + Math.random() * 60;
  private gulped = false;
  private airSpot = new Vector3();

  protected override get habit(): Doing | null {
    return this.airT > 0 ? "air" : this.restT > 0 ? "rest" : null;
  }

  protected override interrupt() {
    super.interrupt();
    this.airT = 0;
  }

  protected override cool(dt: number) {
    this.airCool -= dt;
  }

  override pickWander() {
    if (this.settled) return;
    super.pickWander();
    this.restT = this.restPending = 0;
    if (this.playerControlled) return;
    if (Math.random() < 0.75) {
      // a stroll, more often than not to somewhere it then lies down
      this.target.y = floorHeight(this.target.x, this.target.z) + this.model.down;
      if (Math.random() < 0.65) this.restPending = MathUtils.randFloat(6, 20);
      this.wanderTimer = 30;
    } else {
      // off the bottom, gliding across the tank
      this.target.y = MathUtils.lerp(floorHeight(this.target.x, this.target.z), TANK.level, MathUtils.randFloat(0.35, 0.65));
      this.wanderTimer = 14;
    }
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
    if (this.airT <= 0) {
      if (this.airCool > 0 || this.begging) return false;
      this.airT = 16;
      this.gulped = false;
      this.airSpot.copy(this.pos);
      this.restT = this.restPending = 0;
    }
    this.airT -= dt;
    const top = TANK.level - this.model.up - 0.2;
    this.target.set(this.airSpot.x, top, this.airSpot.z);
    // it rises on a slant, on the way it was facing, as far as there is room
    if (!this.gulped) {
      _ahead.set(0, 0, 1).applyQuaternion(this.model.root.quaternion);
      this.target.x += _ahead.x * 0.8;
      this.target.z += _ahead.z * 0.8;
      this.clearOfGlass(this.target, top);
    }
    this.paceMul = 1.25;
    if (!this.gulped && this.pos.y > top - 0.3) {
      this.gulped = true;
      w.puff(this.pos.x + _ahead.x * this.model.noseZ, this.pos.y, this.pos.z + _ahead.z * this.model.noseZ);
      this.airT = Math.min(this.airT, 0.8); // a moment at the top, then it sinks back
    }
    if (this.airT <= 0) {
      this.airCool = 60 + Math.random() * 80;
      this.pickWander();
      this.target.y = w.floorAt(this.target.x, this.target.z) + this.model.down;
    }
    return true;
  }

  protected override pose(dt: number, sp: number) {
    // (body lengths a second: a baby's legs and tail go quicker than a grown one's at the same speed)
    this.model.animate?.(dt * (1 - 0.6 * this.sleep), Math.min(1.5, sp / this.model.total / 0.35), 1 - this.stand, 0);
    this.tip(dt, MathUtils.clamp(-this.vel.y * 0.7, -0.25, 0.25));
  }
}
const _ahead = new Vector3();
