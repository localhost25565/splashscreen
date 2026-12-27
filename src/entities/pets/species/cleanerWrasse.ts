// Bluestreak cleaner wrasse: bobs up to one fish after another and picks it over: it hovers by the fish's side for a
// few seconds while the other holds still (see cleanStations in game/tankLife.ts, which makes the client healthier).
import type { Doing } from "../doing";
import { Vector3 } from "three";
import { Fish } from "#entities/pets/fish";
import type { Pet } from "#entities/pets/pet";
import type { PetWorld } from "#entities/pets/world";

const _side = new Vector3();

export class CleanerWrasse extends Fish {
  /** the fish it is cleaning, and for how much longer */
  client: Pet | null = null;
  private cleanT = 0;
  /** which flank it works on (1: the client's left) */
  private flank = 1;
  private cleanCool = 3 + Math.random() * 5;

  protected override get habit(): Doing | null {
    return this.cleanT > 0 && this.client ? "clean" : null;
  }

  protected override cool(dt: number) {
    this.cleanCool -= dt;
  }
  protected override interrupt() {
    this.cleanT = 0;
    this.client = null;
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
    if (this.cleanT > 0 && this.client) {
      const c = this.client;
      if (c.dead || !w.fish.includes(c)) { this.cleanT = 0; this.client = null; return false; }
      this.cleanT -= dt;
      // along the client's flank, close to its skin, working from head to tail
      _side.set(0, 0, 1).applyQuaternion(c.model.root.quaternion);
      const along = Math.sin(this.cleanT * 1.3) * c.radius * 0.6;
      const g = c.model.girth, flat = g !== undefined && g > c.model.up * 1.4;
      // (a flatfish lies on its side: it works over its back)
      const gap = this.flank * (g === undefined ? c.radius * 0.7 + 0.12 : flat ? g * 0.4 : g + (this.model.girth ?? 0) + 0.07);
      const y = flat ? c.model.up + this.model.down + 0.03 : 0;
      this.target.set(c.pos.x + _side.z * gap + _side.x * along, c.pos.y + y + Math.sin(this.cleanT * 3) * Math.max(0.05, c.model.up * 0.2), c.pos.z - _side.x * gap + _side.z * along);
      this.keepTargetInside(w);
      this.paceMul = 1.3;
      if (this.cleanT <= 0) { this.client = null; this.cleanCool = 4 + Math.random() * 6; }
      return true;
    }
    if (this.cleanCool > 0) return false;
    // the nearest fish it hasn't just cleaned
    let best: Pet | null = null, bd = 5 * 5;
    for (const o of w.fish) {
      if (o === this || o.dead || o.def.kind !== "fish" || o.def.id === this.def.id || o.playerControlled) continue;
      const d2 = o.pos.distanceToSquared(this.pos);
      if (d2 < bd) { bd = d2; best = o; }
    }
    this.cleanCool = 3;
    if (!best) return false;
    this.client = best;
    // the flank on its own side, so it needn't swim through or round the other fish
    _side.set(0, 0, 1).applyQuaternion(best.model.root.quaternion);
    this.flank = (this.pos.x - best.pos.x) * _side.z - (this.pos.z - best.pos.z) * _side.x < 0 ? -1 : 1;
    this.cleanT = 4 + Math.random() * 3;
    return true;
  }
}
