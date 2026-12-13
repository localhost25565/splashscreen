// Seahorse: a poor swimmer that drifts upright, steered by its fluttering dorsal fin, and spends most of its time with
// its tail wrapped round coral or a plant. It stays upright when it rises or sinks (it doesn't tip nose-up like a fish).
import { MathUtils, Vector3 } from "three";
import { Fish } from "#entities/pets/fish";
import type { PetWorld } from "#entities/pets/world";

const _hold = new Vector3();
const _fwd = new Vector3();

export class Seahorse extends Fish {
  private holdT = 0;
  private holdPending = 0;
  private w: PetWorld | null = null;

  protected override speciesLife(w: PetWorld): boolean {
    this.w = w;
    return false;
  }

  override pickWander() {
    super.pickWander();
    if (this.playerControlled || !this.w) return;
    // usually: drift over to a coral or plant and hitch on
    if (Math.random() < 0.7 && (this.w.nearestReef(this.pos, _hold, "coral") || this.w.nearestPlant(this.pos, _hold))) {
      this.target.set(_hold.x + (Math.random() - 0.5) * 0.35, _hold.y - 0.1 + Math.random() * 0.25, _hold.z + 0.15 + Math.random() * 0.15);
      this.keepTargetInside(this.w);
      this.holdPending = 15 + Math.random() * 30;
      this.wanderTimer = 60;
    }
  }

  protected override stroke(dt: number) {
    if (this.holdPending > 0 && this.pos.distanceTo(this.target) < 0.2) { this.holdT = this.holdPending; this.holdPending = 0; this.wanderTimer = this.holdT; }
    if (this.holdT > 0) {
      this.holdT -= dt;
      return 0;
    }
    return 1;
  }

  protected override pose(dt: number, sp: number) {
    const m = this.model;
    m.animate?.(dt, this.holdT > 0 ? 0 : Math.min(1, sp / 0.25), 0, 0);
    // undo the root's nose-up / nose-down pitch so it stays upright
    _fwd.set(0, 0, 1).applyQuaternion(m.root.quaternion);
    m.body.rotation.x += Math.asin(MathUtils.clamp(_fwd.y, -1, 1));
  }
}
