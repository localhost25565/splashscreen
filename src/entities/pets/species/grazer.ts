// Saltwater grazers and pickers: the blue tang grazes Caulerpa and algae as it swims its laps; the longnose
// butterflyfish picks at the live rock with its snout.
import { Vector3 } from "three";
import { Fish } from "#entities/pets/fish";
import type { PetWorld } from "#entities/pets/world";

const _rock = new Vector3();

export class BlueTang extends Fish {
  protected override speciesLife(w: PetWorld, dt: number): boolean {
    return this.nibbleRoutine(w, dt, false, 25, 30);
  }
}

export class Butterflyfish extends Fish {
  private pickT = 0;
  private pickCool = 5 + Math.random() * 10;
  private hop = 0;

  protected override cool(dt: number) {
    this.pickCool -= dt;
  }
  protected override interrupt() {
    this.pickT = 0;
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
    if (this.pickT > 0) {
      this.pickT -= dt;
      this.hop -= dt;
      if (this.hop <= 0) {
        // nose into another crevice
        this.hop = 1.5 + Math.random() * 1.5;
        this.target.set(_rock.x + (Math.random() - 0.5) * 0.9, _rock.y + 0.2 + Math.random() * 0.6, _rock.z + 0.35);
        this.keepTargetInside(w);
      }
      this.paceMul = 0.45;
      if (this.pickT <= 0) this.pickCool = 12 + Math.random() * 14;
      return true;
    }
    if (this.pickCool <= 0 && w.nearestReef(this.pos, _rock, "rock")) {
      this.pickT = 8 + Math.random() * 8;
      this.hop = 0;
      return true;
    }
    return false;
  }
}
