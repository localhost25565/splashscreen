// Guppy: playful and zippy. Darts off in quick bursts; males court the females all day long, swinging round in front
// of them with their fins spread. A heavily pregnant female slows down and keeps low, and the fry hide in the plants
// (or under floating ones) until they are big enough to join in.
import type { Doing } from "../doing";
import { Vector3 } from "three";
import { Fish } from "#entities/pets/fish";
import type { Pet } from "#entities/pets/pet";
import type { PetWorld } from "#entities/pets/world";

const _spot = new Vector3();

export class Guppy extends Fish {
  private dartT = 0;
  private dartCool = 4 + Math.random() * 8;
  /** courting: a male follows a female and swings round in front of her, fins spread */
  private courtT = 0;
  private courtCool = 3 + Math.random() * 6;
  private courting: Pet | null = null;
  private hideCool = 0;

  protected override get habit(): Doing | null {
    return this.grow < 0.6 ? "hide" : this.courtT > 0 ? "court" : this.dartT > 0 ? "dart" : this.brood && this.brood.t > 0.6 ? "heavy" : null;
  }

  /** a newborn that still hides in the plants */
  private get small() {
    return this.grow < 0.6;
  }
  /** far enough along that she swims heavily */
  private get heavy() {
    return !!this.brood && this.brood.t > 0.6;
  }

  protected override cool(dt: number) {
    this.dartCool -= dt;
    this.courtCool -= dt;
    this.hideCool -= dt;
  }

  protected override get excitement(): number {
    return this.courtT > 0 ? 0.9 : super.excitement;
  }

  protected override interrupt() {
    this.courtT = 0;
    this.dartT = 0;
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
    if (this.small) return this.hide(w);
    if (this.courtT > 0 && this.court(w, dt)) return true;
    if (this.heavy) {
      // heavy with fry: no darting about, a slow swim low in the tank near cover
      this.paceMul = 0.65;
      if (this.wanderTimer <= 0 || this.pos.distanceToSquared(this.target) < 0.25) {
        this.pickWander();
        if (w.nearestPlant(this.pos, _spot) && Math.random() < 0.6) this.target.set(_spot.x + (Math.random() - 0.5) * 0.8, this.target.y, _spot.z + (Math.random() - 0.5) * 0.6);
        this.target.y = Math.min(this.target.y, w.floorAt(this.target.x, this.target.z) + 1.4);
        this.keepTargetInside(w);
      }
      return true;
    }
    if (this.dartT > 0) {
      this.dartT -= dt;
      this.paceMul = 2.2;
      return true;
    }
    if (this.dartCool <= 0) {
      this.dartT = 0.7 + Math.random() * 0.5;
      this.dartCool = 5 + Math.random() * 9;
      const a = Math.random() * Math.PI * 2;
      this.target.set(this.pos.x + Math.cos(a) * 1.8, this.pos.y + (Math.random() - 0.5) * 0.8, this.pos.z + Math.sin(a) * 1.8);
      this.keepTargetInside(w);
      this.paceMul = 2.2;
      return true;
    }
    // a grown male courts any grown female he finds
    if (this.sex === "m" && this.grow >= 1 && this.courtCool <= 0 && Math.random() < dt * 0.5) {
      const her = this.nearestGuppy(w, 3.2, (o) => o.sex === "f");
      this.courtCool = 6 + Math.random() * 8;
      if (her) {
        this.courting = her;
        this.courtT = 3 + Math.random() * 3;
        return this.court(w, dt);
      }
    }
    if (this.chaseCool <= 0 && Math.random() < dt * 0.3) {
      const mate = this.nearestGuppy(w, 2.6, () => true);
      if (mate) { this.startChase(mate, false); return true; }
    }
    return false;
  }

  /** nearest grown guppy (fry don't play), with a filter */
  private nearestGuppy(w: PetWorld, maxD: number, ok: (o: Pet) => boolean): Pet | null {
    let best: Pet | null = null, bd = maxD * maxD;
    for (const o of w.fish) {
      if (o === this || o.dead || o.def.id !== this.def.id || o.grow < 1 || !ok(o)) continue;
      const d2 = o.pos.distanceToSquared(this.pos);
      if (d2 < bd) { bd = d2; best = o; }
    }
    return best;
  }

  /** follow her and swing round in front of her, side on, fins spread (the guppy's courtship display) */
  private court(w: PetWorld, dt: number): boolean {
    const her = this.courting;
    if (!her || her.dead || !w.fish.includes(her)) {
      this.courtT = 0;
      return false;
    }
    this.courtT -= dt;
    // a spot just ahead of her and off to one side, swinging from side to side
    const sway = Math.sin(w.time * 2.2 + this.beatSeed * 6) * 0.35;
    _spot.copy(her.vel);
    if (_spot.lengthSq() < 1e-4) _spot.set(0, 0, 1).applyQuaternion(her.model.root.quaternion);
    _spot.y = 0;
    _spot.normalize();
    this.target.set(her.pos.x + _spot.x * 0.35 - _spot.z * sway, her.pos.y + 0.05, her.pos.z + _spot.z * 0.35 + _spot.x * sway);
    this.keepTargetInside(w);
    this.paceMul = 1.5;
    return true;
  }

  /** fry: keep to the plants (or under floating ones), close to the bottom or the surface, out of the open water */
  private hide(w: PetWorld): boolean {
    this.paceMul = 0.7;
    if (this.hideCool > 0 && this.pos.distanceToSquared(this.target) > 0.04) return true;
    this.hideCool = 2 + Math.random() * 3;
    if (w.nearestPlant(this.pos, _spot)) this.target.set(_spot.x + (Math.random() - 0.5) * 0.5, _spot.y + (Math.random() - 0.3) * 0.5, _spot.z + (Math.random() - 0.5) * 0.4);
    else if (w.nearestFloater(this.pos, _spot)) this.target.set(_spot.x + (Math.random() - 0.5) * 0.5, _spot.y - 0.15 - Math.random() * 0.2, _spot.z + (Math.random() - 0.5) * 0.4);
    else {
      // nowhere to hide: hug a corner low down
      this.pickWander();
      this.target.y = w.floorAt(this.target.x, this.target.z) + 0.3;
    }
    this.keepTargetInside(w);
    return true;
  }
}
