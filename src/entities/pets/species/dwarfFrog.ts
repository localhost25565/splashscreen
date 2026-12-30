// African dwarf frog: swims like a fish as far as the game is concerned, but kicks and glides, is nocturnal
// (busy at night, dozing by day), noses along the gravel for food, and kicks up to the surface to gulp air.
// It lives entirely in the water: with a Basking Platform in the tank it now and then rests in the shelter under the
// deck, and never climbs out.
import { floorHeight } from "#scene/ground";
import type { Doing } from "../doing";
import { MathUtils, Vector3 } from "three";
import { TANK } from "#config";
import { Fish } from "#entities/pets/fish";
import type { BaskDeck, PetWorld } from "#entities/pets/world";

const _deck: BaskDeck = { x0: 0, z0: 0, dir: 1, y: 0, len: 1, hw: 0.5 };
/** how far a basking platform's underside is below the top of its deck */
const SLAB = 0.13;

export class DwarfFrog extends Fish {
  protected override get habit(): Doing | null {
    return this.surfaceT > 0 ? "air" : this.sniffT > 0 ? "sniff" : this.restT > 0 ? "rest" : null;
  }
  /** perks up at feeding time (see the rig for how it shows) */
  protected override get excitement() {
    return this.begging || this.feeding ? 1 : 0;
  }

  /** seconds left resting on the bottom or floating at the surface (still, legs relaxed) */
  private restT = 0;
  /** a rest to start once it reaches its spot */
  private restPending = 0;
  /** nose-down foraging along the gravel (seconds left), and the wait before the next one */
  private sniffT = 0;
  private sniffCool = 10 + Math.random() * 20;
  /** position in its kick cycle, 0..1 (a strong push, a long glide, then the legs draw up) */
  private kickP = 0;
  /** coming up for air */
  private surfaceT = 0;
  private surfaceCool = 20 + Math.random() * 30;
  private gulped = false;
  private gulpSpot = new Vector3();
  private w: PetWorld | null = null;

  /** nocturnal: it never "sleeps" at night */
  protected override get sleepsAtNight() {
    return false;
  }
  /** it sits right on the gravel to rest there, and noses about on it */
  protected override get grounded() {
    if (this.playerControlled || (this.restT <= 0 && this.sniffT <= 0)) return false;
    return this.target.y < (this.w?.floorAt(this.target.x, this.target.z) ?? floorHeight(this.target.x, this.target.z)) + this.model.down + 0.4 * this.room;
  }
  /** its legs barely ripple like fins */
  protected override get finAmp() {
    return 0.2;
  }
  protected override cool(dt: number) {
    this.surfaceCool -= dt;
  }
  protected override interrupt() {
    this.surfaceT = 0;
    this.restT = 0;
    this.restPending = 0;
  }

  override think(w: PetWorld) {
    this.w = w;
    super.think(w);
  }

  override pickWander() {
    // a resting frog stays where it is until the rest is over
    if (this.restT > 0 && this.pos.distanceToSquared(this.target) < 0.36) return;
    super.pickWander();
    if (this.playerControlled) return;
    // with a basking platform in the tank, now and then it rests in the shelter just under the deck
    if (Math.random() < 0.12 && this.w && this.w.baskingDeck(this.pos, _deck)) {
      this.target.set(
        _deck.x0 + _deck.dir * _deck.len * MathUtils.randFloat(0.35, 0.75),
        _deck.y - SLAB - this.model.up - 0.05,
        _deck.z0 + (Math.random() - 0.5) * _deck.hw,
      );
      this.restPending = MathUtils.randFloat(15, 35);
      this.wanderTimer = 30;
      return;
    }
    // frogs spend a lot of time doing nothing: resting on the gravel, or hanging at the surface ("zen")
    const floor = floorHeight(this.pos.x, this.pos.z) + this.model.down + 0.1 * this.room;
    const top = TANK.level - this.model.up - 0.15;
    const r = Math.random();
    // nocturnal: by day it mostly dozes (a rest 65% of the time), at night it is busy (15%)
    const rest = this.nightNow ? 0.15 : 0.65;
    if (r < rest) { this.target.y = floor; this.restPending = MathUtils.randFloat(6, 16); this.wanderTimer = 30; }
    else if (r < rest + 0.1) { this.target.y = top; this.restPending = MathUtils.randFloat(5, 10); this.wanderTimer = 30; }
  }

  /** kicks and glides: a strong push, then a long drift (and still while resting) */
  protected override stroke(dt: number) {
    // (a little wider than the 0.5 at which a fish moves on to its next spot, so the rest gets to start)
    if (this.restPending > 0 && this.pos.distanceTo(this.target) < 0.55) { this.restT = this.restPending; this.restPending = 0; this.wanderTimer = this.restT; }
    // food wakes it, and so does thin water (it has to go up)
    if (this.begging || this.feeding || (this.w?.oxygen ?? 100) < 30) this.restT = 0;
    if (this.restT > 0) {
      this.restT -= dt;
      // drift the last little way in: up under the deck, or down onto the gravel
      if (this.pos.distanceToSquared(this.target) < 0.36) this.pos.lerp(this.target, Math.min(1, dt * 0.8));
      return 0.04;
    }
    this.kickP = (this.kickP + dt * 0.7) % 1;
    const p = this.kickP;
    return p < 0.16 ? 0.1 + 2.4 * Math.sin((p / 0.16) * Math.PI) : 0.08;
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
    this.sniffCool -= dt;
    // coming up for air: frogs have lungs, so every minute or so one kicks to the surface, gulps and sinks back
    if (this.surfaceT > 0) {
      this.surfaceT -= dt;
      this.restT = 0; this.restPending = 0; this.sniffT = 0;
      this.target.set(this.gulpSpot.x, TANK.level - this.model.up - 0.2, this.gulpSpot.z);
      this.paceMul = 1.3;
      if (!this.gulped && this.pos.y > TANK.level - this.model.up - 0.5) {
        this.gulped = true;
        w.puff(this.pos.x, this.pos.y, this.pos.z);
        this.surfaceT = Math.min(this.surfaceT, 1.6); // a moment at the top, then back down
      }
      if (this.surfaceT <= 0) {
        this.surfaceCool = 40 + Math.random() * 50;
        this.pickWander();
        this.target.y = w.floorAt(this.target.x, this.target.z) + this.model.down + 0.1 * this.room;
      }
      return true;
    }
    if (this.surfaceCool <= 0 && !this.begging) {
      this.surfaceT = 14;
      this.gulped = false;
      this.gulpSpot.set(this.pos.x, 0, this.pos.z);
      // no air under a basking platform's deck: come out to the side of it first
      if (w.baskingDeck(this.pos, _deck) && (this.pos.x - _deck.x0) * _deck.dir < _deck.len && Math.abs(this.pos.z - _deck.z0) < _deck.hw + 0.2)
        this.gulpSpot.z = _deck.z0 + (_deck.z0 > 0 ? -1 : 1) * (_deck.hw + 0.35);
      return true;
    }
    // sniffing about: they find food by smell and touch, so they nose slowly along the bottom
    if (this.sniffT > 0) {
      this.sniffT -= dt;
      if (this.wanderTimer <= 0 || this.pos.distanceToSquared(this.target) < 0.04) {
        this.target.set(this.pos.x + (Math.random() - 0.5) * 1.4, 0, this.pos.z + (Math.random() - 0.5) * 0.9);
        this.keepTargetInside(w);
        this.target.y = w.floorAt(this.target.x, this.target.z) + this.model.down;
        this.wanderTimer = 1.5 + Math.random() * 1.5;
      }
      this.paceMul = 0.6;
      return true;
    }
    if (this.sniffCool <= 0 && this.restT <= 0 && this.restPending <= 0 && Math.random() < dt * (this.nightNow ? 0.3 : 0.1)) {
      this.sniffT = 8 + Math.random() * 6;
      this.sniffCool = 25 + Math.random() * 30;
      this.wanderTimer = 0;
      return true;
    }
    return false;
  }

  /** a kicking frog tips its nose up; gliding, it levels out */
  protected override pose(dt: number, sp: number) {
    const m = this.model;
    // under player control stroke() isn't running, so drive the kick cycle from the swim speed: kicking faster the
    // faster you go, treading water when you stop
    if (this.playerControlled) {
      this.restT = this.restPending = 0; // taking it over ends a rest (stroke() doesn't run to count it down)
      if (sp > 0.15) this.kickP = (this.kickP + dt * (0.7 + sp * 0.9)) % 1;
      else this.kickP = 0.85; // stopped: coiled, ready to kick again
      m.animate?.(dt, sp > 0.15 ? this.kickP : -1, 0, 0);
    } else m.animate?.(dt, this.restT > 0 && sp < 0.15 ? -1 : this.kickP, 0, this.stand);
    m.body.rotation.x = MathUtils.lerp(m.body.rotation.x, this.sniffT > 0 ? 0.22 + this.slope * this.stand : MathUtils.lerp(-0.3 * Math.min(1, sp / 0.6) * (1 - this.sleep), this.slope, this.stand), Math.min(1, dt * 4));
  }
}
