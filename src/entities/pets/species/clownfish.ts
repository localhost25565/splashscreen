// Ocellaris clownfish: lives in its anemone. With one in the tank it rarely strays far: it wriggles down into the
// tentacles, hovers over them and darts out a little way to look around. Without one it just wanders, close to the
// bottom half of the tank.
import type { Doing } from "../doing";
import { Vector3 } from "three";
import { Fish } from "#entities/pets/fish";
import { floorHeight } from "#scene/stage";
import type { PetWorld } from "#entities/pets/world";

const _host = new Vector3(), _den = new Vector3(), _at = new Vector3();

export class Clownfish extends Fish {
  /** seconds left of the current spell at home, and the pause before the next one */
  private homeT = 0;
  private homeCool = Math.random() * 4;
  private hop = 0;

  /** its anemone's tentacles part for it, so it can sink in among them where other fish keep above */
  protected override ground(w: PetWorld, x: number, z: number) {
    const host = w.nearestReef(_at.set(x, 0, z), _den, "anemone") && (_den.x - x) ** 2 + (_den.z - z) ** 2 < 0.6;
    return host ? floorHeight(x, z) - 0.05 : super.ground(w, x, z);
  }

  protected override get habit(): Doing | null {
    return this.homeT > 0 ? "home" : null;
  }

  protected override cool(dt: number) {
    this.homeCool -= dt;
  }
  protected override interrupt() {
    this.homeT = 0;
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
    if (this.homeT > 0) {
      if (!w.nearestReef(this.pos, _host, "anemone")) { this.homeT = 0; return false; }
      this.homeT -= dt;
      this.hop -= dt;
      if (this.hop <= 0) {
        // nestle into the tentacles, or hang just over them
        this.hop = 1.2 + Math.random() * 2;
        const deep = Math.random() < 0.5;
        this.target.set(_host.x + (Math.random() - 0.5) * 0.5, _host.y + (deep ? -0.14 : 0.1 + Math.random() * 0.35), _host.z + (Math.random() - 0.5) * 0.4);
        this.keepTargetInside(w);
      }
      this.paceMul = 0.6;
      if (this.homeT <= 0) this.homeCool = 4 + Math.random() * 6;
      return true;
    }
    // most of its time is spent at home, a short trip out now and then
    if (this.homeCool <= 0 && w.nearestReef(this.pos, _host, "anemone")) {
      this.homeT = 12 + Math.random() * 20;
      this.hop = 0;
      return true;
    }
    return false;
  }
}
