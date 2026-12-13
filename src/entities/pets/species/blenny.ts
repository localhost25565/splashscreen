// Bicolor blenny: a bottom fish with no swim bladder. It hops from perch to perch (a rock, else the gravel), props
// itself on its fins and sits there looking about, now and then grazing film algae off the glass.
// (Perches are picked in pickWander, so it needs to have seen the tank once: `w` is kept from speciesLife.)
import { MathUtils, Vector3 } from "three";
import { TANK } from "#config";
import { Fish } from "#entities/pets/fish";
import type { PetWorld } from "#entities/pets/world";

const _rock = new Vector3();

export class Blenny extends Fish {
  /** sitting on a perch (seconds left), or about to once it gets there */
  private perchT = 0;
  private perchPending = 0;
  private look = 0;
  private w: PetWorld | null = null;

  protected override speciesLife(w: PetWorld): boolean {
    this.w = w; // (perches are chosen in pickWander; it grazes glass algae with every fish's idle nibbling)
    return false;
  }

  override pickWander() {
    super.pickWander();
    if (this.playerControlled || !this.w) return;
    const w = this.w;
    // a perch: the top of a rock when there is one, else a spot on the gravel
    if (Math.random() < 0.65 && w.nearestReef(this.pos, _rock, "rock")) {
      const top = _rock.y + 0.45 + Math.random() * 0.3;
      this.target.set(_rock.x + (Math.random() - 0.5) * 0.5, top, _rock.z - 0.15 + Math.random() * 0.3);
    } else {
      this.target.y = TANK.sand;
    }
    this.keepTargetInside(w);
    this.target.y = Math.max(w.floorAt(this.target.x, this.target.z) + this.model.down + 0.02, Math.min(this.target.y, TANK.h * 0.5));
    this.perchPending = 6 + Math.random() * 14;
    this.wanderTimer = 30;
  }

  /** short hops, then sitting still */
  protected override stroke(dt: number) {
    if (this.perchPending > 0 && this.pos.distanceTo(this.target) < 0.25) { this.perchT = this.perchPending; this.perchPending = 0; this.wanderTimer = this.perchT; }
    if (this.perchT > 0) {
      this.perchT -= dt;
      return 0.02;
    }
    return 1.2;
  }

  protected override pose(dt: number) {
    // perched: turn its head to look about, tail fin still
    if (this.perchT > 0 && !this.playerControlled) {
      this.look += dt;
      this.model.body.rotation.y = MathUtils.damp(this.model.body.rotation.y, Math.sin(this.look * 0.7) * 0.35, 3, dt);
      this.model.uniforms.uAmp.value *= 0.3;
    } else this.model.body.rotation.y = MathUtils.damp(this.model.body.rotation.y, 0, 4, dt);
  }
}
