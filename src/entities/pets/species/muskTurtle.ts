// Musk turtle: a bottom-walker that rarely leaves the water. It plods along the gravel, rests for long spells,
// and now and then floats up to rest near the surface. With a Basking Platform it walks up its ramp and rests on the deck, half out of the water.
import { floorHeight } from "#scene/ground";
import type { Doing } from "../doing";
import { MathUtils, Quaternion, Vector3 } from "three";
import { TANK } from "#config";
import type { PetWorld } from "#entities/pets/world";
import { Walker } from "./walker";

const _spot = new Vector3();
const _path: Vector3[] = [];
const _round = new Vector3();
const _ahead = new Vector3();
const _up = new Vector3(0, 1, 0);
const _level = new Quaternion();

export class MuskTurtle extends Walker {
  /** a steady, unhurried plod */
  protected readonly walkPace = 0.7;

  protected override get habit(): Doing | null {
    return this.basking ? "bask" : this.restT > 0 ? "rest" : null;
  }
  /** hauled out on a basking platform: the shell sits on the slab, legs splayed and still */
  private basking = false;
  /** 0 not basking, 1 on its way up, 4 resting on the slab, 5 walking back down; bStep is the stair it is heading for (-1: open water off the ramp's foot) */
  private bPhase = 0;
  private bStep = 0;

  /** (the platform has steps of its own to stand on) */
  protected override get grounded() {
    return !this.basking && super.grounded;
  }

  /** (once on its way up it stays the night on the deck) */
  protected override get sleepsAtNight() {
    return !this.basking;
  }

  protected override get finAmp() {
    return 0.1;
  }

  /** on the ramp or the deck the body rises above the water line (its back does already as it feels for the ramp's foot) */
  protected override get surfaceReach() {
    return this.reach;
  }
  private reach = 0;
  /** seconds until it cares to haul out again (someone else's turn) */
  private dry = 0;

  /** a fright ends a rest (the haul-out keeps its own steps) */
  protected override interrupt() {
    if (!this.basking) super.interrupt();
  }

  override think(w: PetWorld) {
    if (this.basking) this.hauloutStep(w);
    // (let go of slowly, so it sinks back under the surface instead of being put there)
    this.reach = this.basking && this.bStep >= 0 ? 0.9 : Math.max(0, this.reach - w.dt * 0.6);
    this.dry -= w.dt;
    super.think(w);
  }

  /** Haul out onto the basking platform: swim round to the foot of the ramp, walk up it, settle on the deck, and later walk back down. */
  private hauloutStep(w: PetWorld) {
    if (this.playerControlled || this.dead || !w.baskingSpot(this.pos, _spot, _path)) { this.endBask(); return; }
    const last = _path.length; // the slab's middle comes after the stairs
    // (it comes up facing the glass: far enough from it for its head)
    _spot.x = Math.sign(_spot.x) * Math.min(Math.abs(_spot.x), TANK.w / 2 - this.model.noseZ - 0.05);
    // off the ramp's foot and lower: it comes and goes that way, never up through the planks from below
    _round.subVectors(_path[0], _path[1]).setY(0).setLength(this.model.radius + 0.3).add(_path[0]);
    _round.y -= this.model.up + 0.3;
    const goal = this.bStep < 0 ? _round : this.bStep >= last ? _spot : _path[this.bStep];
    const y = goal.y + this.model.down, down = this.bPhase === 5;
    this.wanderTimer = 90; // don't wander off mid-haul-out
    this.target.set(goal.x, y, goal.z);
    if (this.bStep >= last && !down) {
      if (this.bPhase < 4 && Math.hypot(this.pos.x - goal.x, this.pos.z - goal.z) < 0.15) { this.bPhase = 4; this.restT = this.restPending; this.restPending = 0; }
      if (this.bPhase === 4) this.pos.y += (y - this.pos.y) * Math.min(1, w.dt * 4); // settle onto the slab
      this.level(w.dt);
    } else if (Math.hypot(this.pos.x - goal.x, this.pos.z - goal.z) < (this.bStep < 0 ? 0.4 : 0.18) && Math.abs(this.pos.y - y) < (this.bStep < 0 ? 0.5 : 0.25)) {
      if (down && this.bStep < 0) { this.endBask(); this.dry = MathUtils.randFloat(60, 150); } // back in open water
      else this.bStep += down ? -1 : 1;
    }
  }

  /** off the ramp and onto the flat of the deck: the shell comes down level */
  private level(dt: number) {
    const q = this.model.root.quaternion;
    _ahead.set(0, 0, 1).applyQuaternion(q);
    _level.setFromAxisAngle(_up, Math.atan2(_ahead.x, _ahead.z));
    q.slerp(_level, Math.min(1, dt * 6));
  }

  private endBask() {
    this.basking = false;
    this.bPhase = 0;
    this.bStep = 0;
    this.restT = 0;
    this.restPending = 0;
    this.wanderTimer = 0;
  }

  override pickWander() {
    if (this.basking && this.bPhase > 0) return; // mid haul-out: keep going (hauloutStep gives up if the platform goes)
    // a resting turtle stays where it is until the rest is over
    if (this.settled) return;
    super.pickWander();
    if (this.playerControlled) return;
    this.restT = 0;
    this.restPending = 0;
    const floor = floorHeight(this.pos.x, this.pos.z) + this.model.down;
    const top = TANK.level - this.model.up - 0.4;
    this.basking = false;
    this.bPhase = 0;
    const r = Math.random();
    // with a basking platform in the tank it is the favorite resting place: haul out and stay a good while
    // (one at a time: the deck is a shell wide)
    if (r < 0.4 && this.dry <= 0 && this.w && !this.w.fish.some((o) => o !== this && o instanceof MuskTurtle && o.basking) && this.w.baskingSpot(this.pos, _spot, _path)) {
      this.basking = true;
      this.bPhase = 1;
      this.bStep = -1;
      this.restPending = MathUtils.randFloat(25, 60); // the rest starts once it is up on the slab
      this.wanderTimer = 90;
    } else if (r < 0.45) { this.target.y = floor; this.restPending = MathUtils.randFloat(8, 24); this.wanderTimer = 40; }
    else if (r < 0.52) { this.target.y = top; this.restPending = MathUtils.randFloat(8, 16); this.wanderTimer = 40; } // a rare rest near the surface
    else this.target.y = floor;
  }

  /** still while resting: up on the deck until it has had enough, elsewhere until something wakes it */
  protected override resting(dt: number) {
    if (!this.basking) return super.resting(dt);
    if (this.restT <= 0) return false;
    this.restT -= dt;
    if (this.restT <= 0) { this.bPhase = 5; this.bStep = _path.length - 1; } // back down the ramp
    return true;
  }

  protected override pose(dt: number, sp: number) {
    // taking it over ends a rest (stroke() doesn't run under player control, so it would never run out)
    if (this.playerControlled && !this.basking) { this.restT = 0; this.restPending = 0; }
    // off the bottom it paddles instead of walking (up the ramp and on the deck it is on its feet again)
    const swim = this.basking && (this.restT > 0 || this.bStep >= 1) ? 0 : 1 - this.stand;
    // (shell lengths a second)
    this.model.animate?.(dt, this.restT > 0 ? 0 : Math.min(1, sp / this.model.length / 0.45), swim, 0);
    this.tip(dt, this.basking ? 0 : -0.12);
  }
}
