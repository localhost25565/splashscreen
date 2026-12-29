// Poison dart frog: lives on land. It sits up and looks about, walks with its feet set down one after another, hops now
// and then (and up onto stones and wood), and hunts the springtails of the cleanup crew by sight: it walks up to one,
// patters a toe, leans in and flicks out its tongue. It is about by day and sleeps at night by a plant. A poor swimmer:
// in deep water it paddles for the nearest dry spot. (Its pose is drawn by models/fish/rigs/dartFrog.ts.)
import { Matrix4, MathUtils, Quaternion, Vector3 } from "three";
import { TANK, keepInTank } from "#config";
import { CYCLE, FLOOR, SNOUT } from "#models/fish/rigs/dartFrog";
import { floorHeight } from "#scene/ground";
import type { Doing } from "../doing";
import { Pet } from "../pet";
import type { Obstacle, PetWorld, Prey } from "../world";

const { clamp } = MathUtils;
const PI = Math.PI;
const wrap = (a: number) => (a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** water deeper than this is out of its depth (world units; 1 = 10 cm) */
const WADE = 0.1;
/** how far it walks in a second, and how far and high a hop takes it */
const WALK = 0.22, HOP_FAR = 0.55, HOP_SECS = 0.34;
/** what one springtail fills it up by */
const BITE = 1.8;

const _spot = new Vector3(), _to = new Vector3(), _n = new Vector3(), _f = new Vector3(), _x = new Vector3(), _m = new Matrix4(), _q = new Quaternion();

export class DartFrog extends Pet {
  private hd = Math.random() * PI * 2;
  private goal = new Vector3();
  /** what it is about: looking about, going somewhere, after a springtail, bound for bed */
  private task: "sit" | "go" | "hunt" | "bed" = "sit";
  private rest = rand(1, 4);
  private stuck = 0;
  private huntCool = rand(3, 8);
  private prey: Prey | null = null;
  /** seconds into a strike (below 0: not striking) */
  private strike = -1;
  /** a hop under way: 0..1, from and to */
  private hopT = 0;
  private readonly from = new Vector3();
  private readonly into = new Vector3();
  /** paddling in water too deep for it */
  private afloat = false;
  private alarm = 0;
  /** where it was a frame ago, for how fast it walks */
  private readonly was = new Vector3();
  /** just put in (or the tank was reshaped): find dry ground first */
  private settle = true;

  override get surface(): string {
    return "floor";
  }
  override get remains() {
    return "corpse" as const;
  }
  override get doing(): Doing {
    if (this.playerControlled || this.sick) return super.doing;
    if (this.sleeping) return "sleep";
    if (this.strike >= 0 || this.task === "hunt") return "stalk";
    if (this.hopT > 0) return "leap";
    if (this.task === "bed") return "tuck";
    return this.task === "go" ? "wander" : "watch";
  }
  protected override get excitement() {
    return this.alarm > 0 || this.strike >= 0 || this.task === "hunt" ? 1 : 0;
  }
  override get wallMargin() {
    return this.model.length * 0.7;
  }
  override get playYaw() {
    return this.hd;
  }

  protected place() {
    this.applyGrow();
    this.settle = true;
    keepInTank(this.pos, TANK.sand, this.wallMargin);
    this.pos.y = floorHeight(this.pos.x, this.pos.z) + this.model.down;
    this.was.copy(this.pos);
    this.orient(1, null);
  }

  override tapGlass(at: Vector3, radius: number) {
    if (!this.dead && !this.playerControlled && this.pos.distanceTo(at) < radius) this.scare(at, 2);
  }
  override scare(from: Vector3, secs: number) {
    if (this.dead || this.playerControlled || this.afloat) return;
    this.alarm = secs;
    this.task = "go";
    this.strike = -1;
    this.prey = null;
    this.goal.set(this.pos.x * 2 - from.x, 0, this.pos.z * 2 - from.z);
    keepInTank(this.goal, TANK.sand, this.wallMargin);
    this.hd = Math.atan2(this.goal.x - this.pos.x, this.goal.z - this.pos.z);
  }

  override tick(dt: number) {
    this.growUp(dt);
    const p = this.model.frog!, moved = Math.hypot(this.pos.x - this.was.x, this.pos.z - this.was.z), world = CYCLE * this.model.root.scale.x;
    this.was.copy(this.pos);
    const walking = !this.hopT && !this.afloat && moved > dt * 0.03 && moved < 0.2;
    if (walking) p.step = (p.step + moved / world) % 1;
    p.walk += ((walking ? 1 : 0) - p.walk) * Math.min(1, dt * 8);
    p.hop = this.hopT;
    p.swim += ((this.afloat ? 1 : 0) - p.swim) * Math.min(1, dt * 4);
    p.sleep = this.sleep;
    p.limp = 0;
    this.animateStrike(dt);
    this.model.animate?.(dt, p.walk, p.swim);
  }

  // ------------------------------------------------------------ the strike
  /** how far ahead of its middle its tongue can take something */
  private get reach() {
    return this.model.noseZ + 0.3 * this.model.length;
  }

  private animateStrike(dt: number) {
    const p = this.model.frog!;
    if (this.strike < 0) {
      p.tap = p.tongue = 0;
      p.lunge *= Math.max(0, 1 - dt * 10);
      p.blink = Math.max(0, p.blink - dt * 4);
      return;
    }
    this.strike += dt;
    const s = this.strike;
    // it patters a toe, leans in, the tongue is out and back in a blink, and it swallows with its eyes
    p.tap = s < 0.8 ? 1 : 0;
    p.lunge = s < 0.8 ? 0 : s < 0.9 ? (s - 0.8) * 10 : Math.max(0, 1 - (s - 1) * 4);
    p.tongue = s < 0.84 ? 0 : s < 0.9 ? (s - 0.84) / 0.06 : Math.max(0, 1 - (s - 0.9) / 0.07);
    p.blink = s < 1 ? 0 : Math.max(0, Math.sin(Math.min(1, (s - 1) / 0.45) * PI));
  }

  private stepStrike(w: PetWorld) {
    const p = this.model.frog!, prey = this.prey;
    if (prey) {
      const d = Math.hypot(prey.pos.x - this.pos.x, prey.pos.z - this.pos.z);
      // the tongue goes exactly as far as the springtail is (in the rig's units, from the mouth)
      p.reach = Math.max(0.05, d / this.model.root.scale.x - SNOUT);
      if (this.strike >= 0.9) {
        if (d < this.reach * 1.3 && w.catchPrey(prey)) this.hunger = Math.min(100, this.hunger + BITE);
        this.prey = null;
      }
    }
    if (this.strike > 1.5) {
      this.strike = -1;
      this.task = "sit";
      this.rest = rand(0.6, 2);
    }
  }

  // ------------------------------------------------------------ the ground
  private depth(w: PetWorld, x: number, z: number) {
    return TANK.level - w.landAt(x, z);
  }

  /** a dry spot, near `from` if `near` says how near, else anywhere */
  private drySpot(w: PetWorld, out: Vector3, near = 0): boolean {
    const m = this.wallMargin;
    for (let i = 0; i < 60; i++) {
      if (near && i < 40) out.set(this.pos.x + rand(-near, near), 0, this.pos.z + rand(-near, near));
      else out.set(rand(-1, 1) * (TANK.w / 2 - m), 0, rand(-1, 1) * (TANK.d / 2 - m));
      keepInTank(out, TANK.sand, m);
      if (this.depth(w, out.x, out.z) <= 0 && !this.walled(w, out.x, out.z)) return true;
    }
    return false;
  }

  /** an ornament or plant pot it has to go round (stones and wood it climbs) */
  private walled(w: PetWorld, x: number, z: number): Obstacle | null {
    const pr = this.model.length * 0.3;
    for (const o of w.obstacles) if (!o.hard && !o.walk && !o.hollow && (x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + pr) ** 2) return o;
    return null;
  }

  private startHop(w: PetWorld, x: number, z: number): boolean {
    _spot.set(x, 0, z);
    keepInTank(_spot, TANK.sand, this.wallMargin);
    const y = w.landAt(_spot.x, _spot.z);
    if (TANK.level - y > WADE || y - (this.pos.y - this.model.down) > 0.45 || this.walled(w, _spot.x, _spot.z)) return false;
    this.from.copy(this.pos);
    this.into.set(_spot.x, y + this.model.down, _spot.z);
    this.hd = Math.atan2(this.into.x - this.from.x, this.into.z - this.from.z);
    this.hopT = 0.001;
    return true;
  }

  private stepHop(dt: number) {
    this.hopT += dt / HOP_SECS;
    const t = Math.min(1, this.hopT);
    // (it leaves the ground once its legs have pushed off)
    const k = clamp((t - 0.12) / 0.8, 0, 1);
    this.pos.lerpVectors(this.from, this.into, k);
    this.pos.y += Math.sin(k * PI) * (0.1 + Math.max(0, this.into.y - this.from.y) * 0.5);
    this.was.copy(this.pos);
    if (t >= 1) {
      this.hopT = 0;
      this.pos.copy(this.into);
    }
  }

  private choose(w: PetWorld) {
    this.stuck = 0;
    if (this.drySpot(w, this.goal, Math.random() < 0.7 ? 1.2 : 0)) this.task = "go";
    else this.rest = rand(1, 3);
  }

  // ------------------------------------------------------------ autonomous behavior
  override think(w: PetWorld) {
    const dt = w.dt, p = this.pos;
    if (this.settle) {
      this.settle = false;
      if (this.depth(w, p.x, p.z) > WADE && this.drySpot(w, _spot, 1.5)) p.set(_spot.x, 0, _spot.z);
      p.y = Math.max(w.landAt(p.x, p.z), TANK.level - 0.05) + this.model.down;
      p.y = this.depth(w, p.x, p.z) > WADE ? p.y : w.landAt(p.x, p.z) + this.model.down;
      this.was.copy(p);
    }
    this.sleeping = false;
    this.begging = false;
    this.alarm = Math.max(0, this.alarm - dt);
    this.huntCool -= dt;
    const vig = this.computeVigor(w.temp, w.oxygen);
    if (this.hopT) {
      this.stepHop(dt);
      this.orient(dt, w);
      return;
    }
    this.afloat = this.depth(w, p.x, p.z) > WADE;
    if (this.afloat) {
      this.paddle(w, vig);
      return;
    }
    if (this.strike >= 0) {
      this.stepStrike(w);
      this.keepDown(w, p.x, p.z);
      this.orient(dt, w);
      return;
    }
    const night = w.night && !this.sick && this.hunger > 25;
    if (night) {
      if (this.task !== "bed" && this.task !== "sit") this.task = "sit";
      if (this.task === "sit" && !this.tucked) {
        // a damp corner by a plant to sleep in
        if (w.nearestPlant(p, _to)) this.goal.set(_to.x + rand(-0.3, 0.3), 0, _to.z + rand(-0.3, 0.3));
        else this.goal.copy(p);
        keepInTank(this.goal, TANK.sand, this.wallMargin);
        if (this.depth(w, this.goal.x, this.goal.z) > 0) this.goal.copy(p);
        this.task = "bed";
        this.stuck = 0;
      }
    } else this.tucked = false;

    // ---- something to eat: it sees it, and goes after it
    if (!night && this.alarm <= 0 && this.task !== "hunt" && this.huntCool <= 0 && this.hunger < 95 && !this.sick) {
      this.prey = w.prey(p, 2.5);
      if (this.prey) {
        this.task = "hunt";
        this.stuck = 0;
      }
      // hungry, it is soon after another; well fed, it takes its time
      this.huntCool = this.hunger < 60 ? rand(5, 10) : rand(15, 30);
    }

    if (this.task === "sit") {
      this.sleeping = night;
      this.rest -= dt;
      // now and then it turns a little to look another way
      if (!night && Math.random() < dt * 0.25) this.turnTo = this.hd + rand(-0.9, 0.9);
      if (this.turnTo !== null) {
        const d = wrap(this.turnTo - this.hd);
        this.hd += clamp(d, -2 * dt, 2 * dt);
        if (Math.abs(d) < 0.05) this.turnTo = null;
      }
      if (this.rest <= 0 && !night) {
        this.rest = rand(2, 9);
        this.choose(w);
      }
    } else this.walk(w, vig);
    this.keepDown(w, p.x, p.z);
    this.orient(dt, w);
  }

  private turnTo: number | null = null;
  /** asleep in its spot for the night */
  private tucked = false;

  private walk(w: PetWorld, vig: number) {
    const dt = w.dt, p = this.pos, hunting = this.task === "hunt";
    let gx = this.goal.x, gz = this.goal.z;
    if (hunting) {
      if (!this.prey?.alive()) return this.giveUp();
      gx = this.prey.pos.x;
      gz = this.prey.pos.z;
    }
    const dx = gx - p.x, dz = gz - p.z, dist = Math.hypot(dx, dz);
    const diff = wrap(Math.atan2(dx, dz) - this.hd);
    this.hd += clamp(diff, -this.def.turn * dt, this.def.turn * dt);
    if (hunting && dist < this.reach) {
      if (Math.abs(diff) < 0.2) this.strike = 0;
      return;
    }
    if (dist < 0.08) {
      if (this.task === "bed") this.tucked = true;
      this.task = "sit";
      if (!this.tucked) this.rest = rand(2, 9);
      return;
    }
    if (Math.abs(diff) > 0.8) return; // turning round first
    // a longer way, now and then (and away from a fright), in hops
    const hop = this.alarm > 0 ? 1 : hunting ? 0 : Math.random() < dt * 0.5 ? 1 : 0;
    if (hop && dist > HOP_FAR && this.startHop(w, p.x + Math.sin(this.hd) * HOP_FAR, p.z + Math.cos(this.hd) * HOP_FAR)) return;
    const v = WALK * vig * Math.min(1, dist / 0.15 + 0.3);
    const x = p.x + Math.sin(this.hd) * v * dt, z = p.z + Math.cos(this.hd) * v * dt;
    // what lies just ahead: deep water turns it back, a wall of stone or wood it hops up onto
    const ahead = this.model.length * 0.6, ax = p.x + Math.sin(this.hd) * ahead, az = p.z + Math.cos(this.hd) * ahead;
    const rise = w.landAt(ax, az) - (p.y - this.model.down);
    if (rise > 0.12 && this.startHop(w, ax, az)) return;
    const wall = this.walled(w, x, z);
    if (this.depth(w, ax, az) > WADE || wall || rise > 0.45) {
      if (wall) {
        // round it
        const away = Math.atan2(p.x - wall.x, p.z - wall.z);
        p.x += Math.sin(away) * v * dt;
        p.z += Math.cos(away) * v * dt;
        this.hd += (wrap(away + (PI / 2) * (wrap(this.hd - away) > 0 ? 1 : -1) - this.hd) > 0 ? 1 : -1) * 3 * dt;
      }
      this.stuck += dt * 2;
    } else {
      p.x = x;
      p.z = z;
      this.stuck += dt * 0.08;
    }
    keepInTank(p, TANK.sand, this.wallMargin);
    if (this.stuck > 2) this.giveUp();
  }

  private giveUp() {
    this.task = "sit";
    this.prey = null;
    this.rest = rand(0.5, 2);
    this.stuck = 0;
  }

  /** out of its depth: it floats with its head out and kicks for the nearest dry spot */
  private paddle(w: PetWorld, vig: number) {
    const dt = w.dt, p = this.pos;
    this.task = "sit";
    this.strike = -1;
    this.prey = null;
    if (this.depth(w, this.goal.x, this.goal.z) > 0 || Math.hypot(this.goal.x - p.x, this.goal.z - p.z) < 0.1) this.drySpot(w, this.goal);
    const diff = wrap(Math.atan2(this.goal.x - p.x, this.goal.z - p.z) - this.hd);
    this.hd += clamp(diff, -2 * dt, 2 * dt);
    // (kick, drift, kick)
    const v = 0.14 * vig * (0.6 + 0.6 * Math.max(0, Math.sin(w.time * 7)));
    p.x += Math.sin(this.hd) * v * dt;
    p.z += Math.cos(this.hd) * v * dt;
    keepInTank(p, TANK.level, this.wallMargin);
    const top = TANK.level - 0.03;
    p.y += (top - p.y) * Math.min(1, dt * 2);
    this.orient(dt, w);
  }

  /** follow the ground up and down without popping onto it */
  private keepDown(w: PetWorld, x: number, z: number) {
    const to = w.landAt(x, z) + this.model.down;
    this.pos.y += clamp(to - this.pos.y, -1.5 * w.dt, 1.5 * w.dt);
  }

  private orient(dt: number, w: PetWorld | null) {
    const p = this.pos, e = 0.1, h = (x: number, z: number) => (w ? w.landAt(x, z) : floorHeight(x, z));
    if (this.hopT || this.afloat) _n.set(0, 1, 0);
    else {
      _n.set(-(h(p.x + e, p.z) - h(p.x - e, p.z)) / (2 * e), 1, -(h(p.x, p.z + e) - h(p.x, p.z - e)) / (2 * e)).normalize();
      if (_n.y < 0.75) _n.setY(0.75).normalize();
    }
    _f.set(Math.sin(this.hd), 0, Math.cos(this.hd));
    _f.addScaledVector(_n, -_f.dot(_n)).normalize();
    _x.crossVectors(_n, _f);
    _q.setFromRotationMatrix(_m.makeBasis(_x, _n, _f));
    if (dt >= 1) this.model.root.quaternion.copy(_q);
    else this.model.root.quaternion.slerp(_q, Math.min(1, dt * 8));
  }

  override clampToTank(w?: PetWorld) {
    if (this.hopT) return;
    keepInTank(this.pos, TANK.sand, this.wallMargin);
    if (!w) this.pos.y = Math.max(this.pos.y, floorHeight(this.pos.x, this.pos.z) + this.model.down * 0.6);
  }

  // ------------------------------------------------------------ player control
  override playCrawl(moveY: number, yaw: number, _pitch: number, boost: number, w: PetWorld) {
    const dt = w.dt, p = this.pos, vig = this.computeVigor(w.temp, w.oxygen);
    this.sleeping = false;
    this.task = "sit";
    this.settle = false;
    this.huntCool -= dt;
    if (this.hopT) {
      this.stepHop(dt);
      this.orient(dt, w);
      return;
    }
    this.afloat = this.depth(w, p.x, p.z) > WADE;
    if (this.strike >= 0) {
      this.stepStrike(w);
      this.task = "sit";
    } else {
      this.hd = yaw;
      if (boost > 1 && this.startHop(w, p.x + Math.sin(yaw) * HOP_FAR, p.z + Math.cos(yaw) * HOP_FAR)) return;
      const v = WALK * 2 * vig * Math.max(-0.4, moveY);
      const x = p.x + Math.sin(yaw) * v * dt, z = p.z + Math.cos(yaw) * v * dt;
      if (!this.walled(w, x, z)) {
        p.x = x;
        p.z = z;
      }
      keepInTank(p, TANK.sand, this.wallMargin);
      // a springtail right in front of it: it takes it
      const prey = this.huntCool <= 0 && this.hunger < 99 ? w.prey(p, this.reach) : null;
      if (prey && Math.abs(wrap(Math.atan2(prey.pos.x - p.x, prey.pos.z - p.z) - yaw)) < 0.5) {
        this.prey = prey;
        this.strike = 0.6;
        this.huntCool = 2;
      }
    }
    if (this.afloat) p.y += (TANK.level - 0.03 - p.y) * Math.min(1, dt * 2);
    else this.keepDown(w, p.x, p.z);
    this.orient(dt, w);
  }

  // ------------------------------------------------------------ death: it lies where it was, on its back
  override die(instant = false) {
    const y = this.pos.y;
    super.die(instant);
    this.hopT = 0;
    this.strike = -1;
    this.lie();
    if (instant) {
      this.pos.y = floorHeight(this.pos.x, this.pos.z) + FLOOR * this.model.root.scale.x * 0.6;
      this.updatePose(0);
    } else this.pos.y = y;
  }

  private lie() {
    const p = this.model.frog!;
    p.walk = p.hop = p.tap = p.tongue = p.lunge = p.swim = p.sleep = 0;
    p.limp = 1;
  }

  private updatePose(dt: number) {
    this.model.animate?.(dt, 0, 0);
  }

  override updateDead(w: PetWorld) {
    const y = this.pos.y;
    super.updateDead(w);
    // (not buoyant like a fish: it lies on the ground, or floats if it died in deep water)
    const rest = Math.max(w.landAt(this.pos.x, this.pos.z) + FLOOR * this.model.root.scale.x * 0.6, this.depth(w, this.pos.x, this.pos.z) > WADE ? TANK.level - 0.03 : 0);
    this.pos.y = y + clamp(rest - y, -0.6 * w.dt, 0.3 * w.dt);
    this.lie();
    this.updatePose(0);
  }
}
