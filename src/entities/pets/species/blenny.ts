// Bicolor blenny: a bottom fish with no swim bladder. It hops from perch to perch (the top of a live rock, else the
// gravel), props itself on its thin fins with its head up and sits there looking about, now and then grazing film algae
// off the glass. It goes by the rock's real shape, so it sits right on the stone.
// (Perches are picked in pickWander, so it needs to have seen the tank once: `w` is kept from speciesLife.)
import { floorHeight } from "#scene/ground";
import type { Doing } from "../doing";
import { MathUtils, type Vector3 } from "three";
import { TANK } from "#config";
import { Fish } from "#entities/pets/fish";
import type { Obstacle, PetWorld } from "#entities/pets/world";

export class Blenny extends Fish {
  /** sitting on a perch (seconds left), or about to once it gets there */
  protected perchT = 0;
  private perchPending = 0;
  protected look = 0;
  private w: PetWorld | null = null;

  /** how long it sits on a perch, seconds */
  protected get stay() {
    return 6 + Math.random() * 14;
  }
  /** how far from its perch it comes down onto its fins and goes along the bottom from there */
  protected get landing() {
    return 0.4;
  }

  protected override get habit(): Doing | null {
    return this.perchT > 0 ? "perch" : null;
  }
  protected override interrupt() {
    this.perchT = 0;
    this.perchPending = 0;
  }

  protected override speciesLife(w: PetWorld): boolean {
    this.w = w; // (perches are chosen in pickWander; it grazes glass algae with every fish's idle nibbling)
    return false;
  }

  protected override ground(w: PetWorld, x: number, z: number) {
    return w.standAt(x, z) - 0.3 * this.model.down * this.stand; // (its weight folds the fins under it)
  }
  protected override ignores(o: Obstacle) {
    return !!o.rock;
  }
  protected override get grounded() {
    if (this.playerControlled) return false;
    return this.perchT > 0 || (this.perchPending > 0 && Math.hypot(this.pos.x - this.target.x, this.pos.z - this.target.z) < this.landing);
  }

  override pickWander() {
    super.pickWander();
    if (this.playerControlled || !this.w) return;
    const w = this.w, t = this.target;
    // a perch: the top of a rock when there is one, else a spot on the gravel
    if (Math.random() < 0.65) w.perch(this.pos, t);
    t.y = floorHeight(t.x, t.z);
    this.keepTargetInside(w);
    t.y = this.ground(w, t.x, t.z) + this.model.down + 0.02;
    this.perchPending = this.stay;
    this.wanderTimer = 30;
  }

  /** short hops, then sitting still */
  protected override stroke(dt: number): number {
    if (this.feeding || this.begging) { this.interrupt(); return 1.2; } // food: off the perch at once
    if (this.perchPending > 0 && this.pos.distanceTo(this.target) < 0.25) { this.perchT = this.perchPending; this.perchPending = 0; this.wanderTimer = this.perchT; }
    if (this.perchT > 0) {
      this.perchT -= dt;
      return 0.02;
    }
    return 1.2;
  }

  /** the rock rises ahead: swim up over it instead of into it */
  override avoid(w: PetWorld, desired: Vector3, speed: number) {
    super.avoid(w, desired, speed);
    const h = Math.hypot(desired.x, desired.z), p = this.pos;
    if (h < 0.02) return;
    for (const reach of [0.35, 0.7]) {
      const d = (reach * this.model.length) / h, rise = this.ground(w, p.x + desired.x * d, p.z + desired.z * d) + this.model.down - p.y;
      if (rise <= 0.03) continue;
      const k = Math.min(1, rise / 0.25);
      desired.x *= 1 - 0.8 * k;
      desired.z *= 1 - 0.8 * k;
      desired.y = Math.max(desired.y, speed * (0.4 + 0.8 * k));
      return;
    }
  }

  /** where the rock is steep it is lifted over the edge gently, not all at once */
  override clampToTank(w?: PetWorld) {
    const y = this.pos.y;
    super.clampToTank(w);
    if (w && this.stand < 1) this.pos.y = Math.min(this.pos.y, y + w.dt * 1.6);
  }

  protected override pose(dt: number) {
    const b = this.model.body, perched = this.perchT > 0 && !this.playerControlled;
    // it lies along the slope it sits on, propped up on its fins
    b.rotation.x = MathUtils.damp(b.rotation.x, this.stand * (this.slope * 0.65 - 0.08) + (perched ? this.nod(dt) : 0), 5, dt);
    // perched: turn its head to look about, tail fin still
    if (perched) {
      this.look += dt;
      b.rotation.y = MathUtils.damp(b.rotation.y, Math.sin(this.look * 0.7) * 0.35, 3, dt);
      this.model.uniforms.uAmp.value *= 0.3;
    } else b.rotation.y = MathUtils.damp(b.rotation.y, 0, 4, dt);
  }
  /** how far it dips its nose while perched */
  protected nod(_dt: number) {
    return 0;
  }
}
