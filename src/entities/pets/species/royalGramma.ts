// Royal gramma: keeps to the rocks. It hangs at the mouth of a ledge, turning so its belly faces the nearest rock,
// which under an overhang means hanging upside down.
import type { Doing } from "../doing";
import { MathUtils, Vector3 } from "three";
import { Fish } from "#entities/pets/fish";
import type { PetWorld } from "#entities/pets/world";

const _rock = new Vector3();

export class RoyalGramma extends Fish {
  private ledgeT = 0;
  private ledgeCool = Math.random() * 5;
  private flip = 0;
  private flipped = false;
  /** the roll this pose added last frame (the shared bank easing carries part of it over) */
  private rolled = 0;

  protected override get habit(): Doing | null {
    return this.ledgeT > 0 ? "ledge" : null;
  }

  protected override cool(dt: number) {
    this.ledgeCool -= dt;
  }
  protected override interrupt() {
    this.ledgeT = 0;
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
    if (this.ledgeT > 0) {
      this.ledgeT -= dt;
      this.paceMul = 0.35;
      if (this.ledgeT <= 0) { this.ledgeCool = 6 + Math.random() * 10; this.flipped = false; }
      return true;
    }
    if (this.ledgeCool <= 0 && w.nearestReef(this.pos, _rock, "rock")) {
      // the mouth of a ledge: low down, just in front of the rock
      this.ledgeT = 10 + Math.random() * 15;
      this.target.set(_rock.x + (Math.random() - 0.5) * 0.6, _rock.y + 0.05 + Math.random() * 0.25, _rock.z + 0.1);
      this.keepTargetInside(w);
      this.flipped = Math.random() < 0.45;
      return true;
    }
    return false;
  }

  protected override pose(dt: number) {
    // under a ledge: roll over and hang upside down, once it has settled
    const settled = this.ledgeT > 0 && this.flipped && this.pos.distanceTo(this.target) < 0.3 && !this.sick;
    this.flip = MathUtils.damp(this.flip, settled ? 1 : 0, 2.5, dt);
    const roll = Math.PI * 0.92 * this.flip;
    // integrate() eased rotation.z toward the bank from last frame's value, which held last frame's roll: take out
    // the part of it that carried over, then add this frame's
    this.model.body.rotation.z += roll - this.rolled * (1 - Math.min(1, dt * 4));
    this.rolled = roll;
  }
}
