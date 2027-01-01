// Shrimp and snails: pets that crawl on the gravel and the glass instead of swimming.
//   floor  - walking on the gravel (grazing, looking for food)
//   front / back - stuck to the front or back glass, scraping up algae
//   swim   - a short shrimp swim (or the plop down to the gravel after being dropped in)
//   on     - a shrimp on a plant, stone or wood, picking over it point by point (or a filter feeder holding its fans out there)
//   burrow - a crab down in the burrow it digs, or looking out of it
//   wall / deck - on a day out to a Basking Platform: up the end glass beside it, then wandering on its deck
// They share the Pet stats (hunger, happiness, sickness) so the rest of the game needs no special cases.
// Shrimp and Snail (species/) add what differs between the two.
import { draft, keepWet, wet } from "#scene/water";
import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { TANK, bowlRadius, glassZ, keepInTank, randomInTank } from "#config";
import { DEEP, LUMPS, SPELL } from "#config/burrows";
import { floorHeight } from "#scene/stage";
import type { Doing } from "./doing";
import { Pet } from "./pet";
import { type BaskDeck, type Burrow, hollowCollide, inRoom, isUnder, type Obstacle, type PetWorld, type PickSpot } from "./world";

export type CrawlMode = "burrow" | "floor" | "front" | "back" | "swim" | "on" | "wall" | "deck";
type Task = "den" | "haul" | "shell" | "perch" | "leave" | "wander" | "food" | "graze" | "climb" | "descend" | "tuck" | "bask";

/** feet rest this far off the glass */
const SKIN = 0.012;
// the glass the crawlers climb, at (x, y): flat panes on a tank, the curve of the bowl (read live: the tank size can
// change without a reload)
const frontZ = (x = 0, y = TANK.sand) => glassZ(1, x, y, SKIN);
const backZ = (x = 0, y = TANK.sand) => glassZ(-1, x, y, SKIN);
/** how far a crawler on the glass may go along it at height y, keeping `m` from the side panes or the bowl's curve */
const glassHalf = (y: number, m: number) => (TANK.round ? Math.max(0, bowlRadius(y) - m) : TANK.w / 2 - m);
/** close to the glass all round the bowl (a tank's front and back panes are just the z) */
const nearBowlGlass = (p: Vector3, gap: number) => TANK.round && Math.hypot(p.x, p.z) > bowlRadius(p.y) - gap;
const PI = Math.PI;

const _f = new Vector3();
const _n = new Vector3();
const _x = new Vector3();
const _t = new Vector3();
const _d = new Vector3();
const _was = new Vector3();
const _way = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _e = new Euler(0, 0, 0, "YXZ");
const _deck: BaskDeck = { x0: 0, z0: 0, dir: 1, y: 0, len: 1, hw: 0.5 };

/** seconds between molts, grown and young: shrimp molt every three or four weeks, the young every week or so */
const MOLT = [900, 1500] as const, MOLT_YOUNG = [240, 420] as const;
/** seconds it takes to get out of the old shell (the last of them the flick that frees it), and how long the new one stays soft */
const SHED = 5, FLICK = 0.6, SOFT = 75;

const wrap = (a: number) => (a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a);
const newSpot = (): PickSpot => ({ uid: 0, n: 0, plant: false, at: new Vector3(), out: new Vector3(0, 1, 0) });
const _spot = newSpot();
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export abstract class Critter extends Pet {
  mode: CrawlMode = "floor";
  /** floor: heading about Y (0 = +Z). glass: angle in the glass plane (0 = +X, π/2 = up) */
  hd = Math.random() * PI * 2;
  private goal = new Vector3();
  private task: Task = "wander";
  private rest = 0;
  private stay = 0;
  private swimLeft = 0;
  private scan = 0;
  private stuck = 0;
  private moveAmt = 0;
  /** seconds left alarmed after a tap on the glass nearby */
  private alarmT = 0;
  private swimAmt = 0;
  /** the world as last seen (pickGoal runs outside think) */
  private pw: PetWorld | null = null;
  /** the Basking Platform it is heading for / is on, which side of the deck (z) it climbs by, and seconds left on the deck */
  private deck: BaskDeck = { x0: 0, z0: 0, dir: 1, y: 0, len: 1, hw: 0.5 };
  private baskSign = 1;
  private baskLeft = 0;
  private wallUp = true;
  /** on a plant, stone or wood: the point it is at or on its way to, the one it came from, and how far along it is (0..1) */
  private spot = newSpot();
  private from = newSpot();
  private along = 1;
  /** the way its head points there */
  private ahead = new Vector3(0, 0, 1);
  /** the item it is on, on its way to or just leaving: it goes by its real surface, not the round columns others keep clear of */
  private off = 0;

  /** shrimp: seconds until it molts, seconds left of getting out of the old shell, and until the new one is hard */
  private moltIn = rand(0.05, 1) * MOLT[1];
  private shed = 0;
  private soft = 0;

  /** crabs: their burrow, how far down it they are (0 out .. 1 below), the lumps still to carry out before a break, the
   *  seconds left at what they do down there, and whether they hold a lump */
  private hole: Burrow | null = null;
  private sunk = 0;
  /** how far it is tipped onto its side to slip down (0 level .. 1) */
  private tip = 0;
  private spell = 0;
  private below = 0;
  private load = false;
  override carries(out: Vector3) {
    if (!this.load) return false;
    // (held against its front, between the claws)
    out.set(0, 0, 1).applyQuaternion(this.model.root.quaternion).multiplyScalar(this.model.noseZ * 1.05).add(this.pos);
    out.y += this.model.up * 0.42;
    return true;
  }

  protected place() {
    this.applyGrow();
    // where was it? (saves only keep x / y / z)
    const floor = floorHeight(this.pos.x, this.pos.z);
    if (this.pos.y > floor + 0.45) {
      if (nearBowlGlass(this.pos, 0.3)) this.mode = this.pos.z >= 0 ? "front" : "back";
      else if (this.pos.z > frontZ(this.pos.x, this.pos.y) - 0.25) this.mode = "front";
      else if (this.pos.z < backZ(this.pos.x, this.pos.y) + 0.25) this.mode = "back";
      else this.mode = "swim"; // dropped in from the top: plops to the gravel
    }
    if (this.def.land) this.mode = "floor";
    if (this.mode === "swim") this.swimLeft = 0;
    this.hd = this.mode === "front" || this.mode === "back" ? PI / 2 : this.hd;
    this.clampToTank();
    this.pickGoal();
    this.model.root.quaternion.identity();
    this.orient(1, null);
  }

  override get doing(): Doing {
    if (this.playerControlled || this.sick) return super.doing;
    if (this.shed > 0) return "molt";
    if (this.alarmT > 0) return "alarm";
    if (this.load) return "haul";
    if (this.mode === "burrow") return this.spell > 0 ? "dig" : "den";
    if (this.soft > 0) return "soft";
    if (this.task === "shell") return "shell";
    if (this.task === "food") return "feed";
    if (this.sleeping) return "sleep";
    if (this.task === "tuck") return "tuck";
    if (this.mode === "deck" || this.mode === "wall") return "deck";
    if (this.mode === "on") return this.def.crawl!.perch === "fans" ? "comb" : this.spot.plant ? "browse" : "scour";
    if (this.mode === "swim") return "hop";
    if (this.mode === "front" || this.mode === "back") return this.task === "graze" ? "algae" : "climb";
    return this.rest > 0 ? "graze" : "wander";
  }

  /** crawlers only bump into others on the same surface (gravel, front glass, back glass, open water) */
  override get surface(): string {
    return this.mode === "on" || this.mode === "burrow" ? this.mode + this.id : this.mode; // (on a leaf it holds its own place: nobody shoves it off)
  }
  /** the plant it sits on doesn't bend away from under it */
  override get holds() {
    return this.mode === "on" ? this.spot.uid : undefined;
  }
  /** pulls into its shell to sleep (snails) */
  protected get withdraws() {
    return false;
  }
  /** rests by day and is up and about at night (the octopus) */
  protected get nocturnal() {
    return false;
  }
  /** how far the model tucks in (0..1): a snail withdrawing into its shell, partly when ill or stressed, or for a moment when alarmed */
  protected get tuckPose() {
    const u = this.model.uniforms;
    return this.withdraws ? Math.max(this.sleep, 0.55 * u.uClamp.value, 0.8 * u.uFlare.value) : 0;
  }
  /** walks sideways (crabs): the way it faces is a quarter turn from the way it goes */
  private get sideways() {
    return !!this.def.crawl!.sideways;
  }
  /** a crab's body: which way it faces, kept as it changes course, and which side leads (1 its left, +X; -1 its right) */
  private faces = new Vector3();
  private leads = 1;
  /** where it was when it stepped from one surface to another, less where it is now: the body crosses over smoothly */
  private step = new Vector3();
  /** off in a dart: it finishes that even at its hour of rest */
  private darting = false;
  /** speed multiplier while swimming (an octopus' jet) */
  protected get swimPace() {
    return 1;
  }
  /** a spot of its own to rest in, if it has one (an octopus' den under the rock); else the usual quiet corner */
  protected denSpot(_w: PetWorld, _out: Vector3): boolean {
    return false;
  }
  /** off in a short swim to `to`, starting now (from the gravel or the glass) */
  protected dart(to: Vector3, secs: number) {
    this.darting = true;
    this.mode = "swim";
    this.swimLeft = secs;
    this.goal.copy(to);
    this.task = "wander";
    this.rest = 0;
    this.stuck = 0;
  }

  /** put back in the tank from the top: plops down to the gravel */
  dropIn(x: number, z: number) {
    this.mode = "swim";
    this.swimLeft = 0;
    this.pos.set(x, TANK.level - 0.2, z);
    this.vel.set(0, 0, 0);
    this.clampToTank();
    this.pos.y = TANK.level - 0.2;
    this.pickGoal();
  }

  protected override get excitement() {
    return this.alarmT > 0 ? 1 : 0;
  }
  /** a tap on the glass close by: crabs raise their claws, snails duck into their shells */
  override tapGlass(at: Vector3, radius: number) {
    if (!this.dead && !this.playerControlled && this.pos.distanceTo(at) < radius) this.alarmT = 2.5;
  }

  /** a fright close by (a shell clapping shut) puts it on its guard */
  override scare(_from: Vector3, _secs: number) {
    if (!this.dead && !this.playerControlled) this.alarmT = 2.5;
  }

  /** babies grow up in about three minutes; legs and feelers move */
  override tick(dt: number) {
    this.growUp(dt);
    const c = this.def.crawl!;
    const sp = this.vel.length();
    this.moveAmt += ((sp > 0.005 ? Math.min(1, sp / (c.speed * 1.6)) : 0) - this.moveAmt) * Math.min(1, dt * 5);
    this.swimAmt += ((this.mode === "swim" ? 1 : 0) - this.swimAmt) * Math.min(1, dt * 4);
    // asleep: feelers and legs barely stir (snails withdraw into their shell: tuckPose)
    this.alarmT = Math.max(0, this.alarmT - dt);
    this.model.animate?.(dt * (1 - 0.75 * this.sleep), this.sideways ? this.moveAmt * this.leads : this.moveAmt, this.swimAmt, this.tuckPose);
  }

  override get wallMargin() {
    // (a crab's legs reach well past its shell)
    return Math.max(0.1, this.sideways ? this.model.radius : this.model.length * 0.55);
  }

  // ------------------------------------------------------------ placement
  private floorAt(w: PetWorld | null, x: number, z: number) {
    return !w || this.off ? floorHeight(x, z) : this.def.land ? w.landAt(x, z) : w.floorAt(x, z);
  }

  protected override ground(w: PetWorld, x: number, z: number) {
    return this.off ? floorHeight(x, z) : super.ground(w, x, z);
  }
  protected override ignores(o: Obstacle) {
    return !!this.off && o.uid === this.off;
  }
  /** clear of the piece it left: from now on it keeps out of it like everyone else */
  private clearOff(w: PetWorld) {
    if (!this.off || this.mode === "on" || (this.mode === "swim" && (this.task === "perch" || this.task === "leave"))) return;
    const p = this.pos, pr = this.model.length * 0.3;
    for (const o of w.obstacles) if (o.uid === this.off && p.y < o.base + o.h + 0.1 && Math.hypot(p.x - o.x, p.z - o.z) < o.r + pr) return;
    this.off = 0;
  }

  /** x of the end glass the deck hangs on (feet rest on it) */
  private glassX() {
    return -this.deck.dir * (TANK.w / 2 - SKIN);
  }

  override clampToTank(w?: PetWorld) {
    const p = this.pos;
    const m = this.wallMargin;
    // the water keeps it in: off a pane over dry ground it drops to the floor, and walking it stops at the shore
    if ((this.mode === "front" || this.mode === "back" || this.mode === "wall") && !wet(p.x, p.z, draft(this.model))) this.mode = "floor";
    if (!this.def.land && (this.mode === "floor" || this.mode === "swim") && keepWet(p, draft(this.model))) this.stuck += 0.05;
    if (this.mode !== "wall" && this.mode !== "deck" && this.mode !== "front" && this.mode !== "back") p.x = MathUtils.clamp(p.x, -TANK.w / 2 + m, TANK.w / 2 - m);
    const edge = TANK.d / 2 - m;
    const fl = this.floorAt(w ?? null, p.x, p.z);
    switch (this.mode) {
      case "floor":
        p.z = MathUtils.clamp(p.z, -edge, edge);
        keepInTank(p, this.floorAt(w ?? null, p.x, p.z), m); // (the bowl: inside its circle at the gravel)
        // (a land pet walks up and down stones and wood rather than popping onto them)
        if (this.def.land && w) p.y += MathUtils.clamp(this.floorAt(w, p.x, p.z) + 0.01 - p.y, -1.2 * w.dt, 1.2 * w.dt);
        else p.y = this.floorAt(w ?? null, p.x, p.z) + 0.01;
        break;
      case "front":
      case "back": {
        // on the glass: up to just under the water line, along it as far as the side panes or the bowl's curve
        p.y = MathUtils.clamp(p.y, fl + 0.02, TANK.level - 0.6);
        const half = glassHalf(p.y, m);
        p.x = MathUtils.clamp(p.x, -half, half);
        p.z = this.mode === "front" ? frontZ(p.x, p.y) : backZ(p.x, p.y);
        break;
      }
      case "wall":
        p.x = this.glassX();
        p.z = MathUtils.clamp(p.z, -edge, edge);
        p.y = MathUtils.clamp(p.y, fl + 0.02, Math.max(TANK.level - 0.3, this.deck.y + 0.03)); // high enough to step onto the deck
        break;
      case "on":
      case "burrow":
        break; // (its place is a point on the piece: see perched)
      case "deck":
        p.y = this.deck.y + 0.01;
        break;
      default:
        p.z = MathUtils.clamp(p.z, -edge, edge);
        p.y = MathUtils.clamp(p.y, this.floorAt(w ?? null, p.x, p.z) + 0.01, TANK.level - 0.35);
        keepInTank(p, p.y, m);
    }
  }

  /** hard push out of decor and plants standing on the gravel */
  private collide(w: PetWorld) {
    if (this.mode === "front" || this.mode === "back" || this.mode === "wall" || this.mode === "deck" || this.mode === "on" || this.mode === "burrow") return;
    const p = this.pos, pr = this.model.length * 0.3;
    for (const o of w.obstacles) {
      if (this.ignores(o)) continue;
      if (this.mode === "swim" && p.y > o.base + o.h + 0.1) continue;
      if (this.def.land && (o.hard || o.walk)) continue; // climbs over it
      if (o.walk && this.mode === "floor") continue; // crawls up over it (the floor rises under it)
      if (isUnder(o, p, pr) || (o.hollow && hollowCollide(o, p, pr))) continue;
      const dx = p.x - o.x, dz = p.z - o.z;
      const rr = o.r + pr;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        const dd = Math.sqrt(d2) || 0.001;
        p.x = o.x + (dx / dd) * rr;
        p.z = o.z + (dz / dd) * rr;
        this.stuck += 0.05;
      }
    }
  }

  // ------------------------------------------------------------ orientation: feet on the surface
  private orient(dt: number, w: PetWorld | null) {
    const p = this.pos;
    if (this.mode === "wall") {
      // on the end glass: the back faces into the tank, the head points the way it is going (up, down or along)
      _n.set(this.deck.dir, 0, 0);
      _f.set(0, Math.sin(this.hd), Math.cos(this.hd));
    } else if (this.mode === "on") {
      // feet on the leaf or the wood, whichever way that faces
      const k = this.along;
      _n.copy(this.from.out).multiplyScalar(1 - k).addScaledVector(this.spot.out, k);
      if (_n.lengthSq() < 1e-4) _n.copy(this.spot.out);
      _n.normalize();
      _f.copy(this.ahead);
      if (Math.abs(_f.dot(_n)) > 0.98) _f.set(_n.y, -_n.x, 0.1);
    } else if (this.mode === "floor" || this.mode === "swim" || this.mode === "deck" || this.mode === "burrow") {
      if (this.mode !== "floor") {
        _n.set(0, 1, 0);
      } else {
        // lean with the slope of the gravel
        const e = 0.15;
        const h = (x: number, z: number) => this.floorAt(w, x, z);
        _n.set(-(h(p.x + e, p.z) - h(p.x - e, p.z)) / (2 * e), 1, -(h(p.x, p.z + e) - h(p.x, p.z - e)) / (2 * e)).normalize();
        if (_n.y < 0.5) _n.setY(0.5).normalize(); // (at the foot of a stone's steep side)
      }
      _f.set(Math.sin(this.hd), 0, Math.cos(this.hd));
    } else {
      // on the glass: the back faces into the tank, the foot is on the glass (you see the underside from the front)
      if (TANK.round) _n.set(-p.x, TANK.cy - p.y, -p.z).normalize(); // the bowl's glass faces the middle of the ball
      else _n.set(0, 0, this.mode === "front" ? -1 : 1);
      _f.set(Math.cos(this.hd), Math.sin(this.hd), 0);
    }
    _f.addScaledVector(_n, -_f.dot(_n)).normalize();
    _x.crossVectors(_n, _f);
    if (this.sideways) this.sidle(dt);
    if (this.mode === "burrow" && this.tip > 0) {
      // into the ground edge first, the side that leads going down
      const a = this.tip * 0.95 * this.leads;
      _t.copy(_x);
      _x.multiplyScalar(Math.cos(a)).addScaledVector(_n, -Math.sin(a));
      _n.multiplyScalar(Math.cos(a)).addScaledVector(_t, Math.sin(a));
    }
    _m.makeBasis(_x, _n, _f);
    _q.setFromRotationMatrix(_m);
    const root = this.model.root;
    if (dt >= 1) root.quaternion.copy(_q);
    else root.quaternion.slerp(_q, Math.min(1, (dt * 7) / Math.max(1, Math.sqrt(this.model.length / 0.5))));
  }

  /**
   * Turn a crab's body so that one side leads: whichever is nearer the way it is off to, so it changes course without
   * turning round. (_f the way it goes, _n up, _x its left; they come out as the body's own.)
   */
  private sidle(dt: number) {
    const b = this.faces;
    b.addScaledVector(_n, -b.dot(_n));
    if (b.lengthSq() < 1e-4) b.copy(_x);
    b.normalize();
    let off = Math.atan2(b.dot(_x), b.dot(_f));
    // (facing right along its way or straight back, it keeps to the side it was leading with)
    if (Math.abs(Math.sin(off)) > 0.25) this.leads = off > 0 ? -1 : 1;
    const want = (-this.leads * PI) / 2, turn = this.moveAmt * this.def.crawl!.turn * dt;
    off = dt >= 1 ? want : off + MathUtils.clamp(wrap(want - off), -turn, turn);
    b.copy(_f).multiplyScalar(Math.cos(off)).addScaledVector(_x, Math.sin(off));
    _f.copy(b);
    _x.crossVectors(_n, _f);
  }

  // ------------------------------------------------------------ goals
  private pickGoal(allowHop = true, allowPerch = allowHop) {
    const c = this.def.crawl!;
    const edge = TANK.d / 2 - this.wallMargin;
    if (this.mode !== "floor") return;
    const w = this.pw;
    // a day out: up the end glass onto a Basking Platform
    const under = !!this.def.land && !!w && TANK.level - w.landAt(this.pos.x, this.pos.z) > 0.15;
    if (allowHop && c.bask && w && (!w.night || this.def.land) && this.hunger > 60 && Math.random() < (under ? 0.6 : 0.12) && w.baskingDeck(this.pos, this.deck)) {
      this.baskSign = this.deck.z0 > 0 ? -1 : 1;
      this.goal.set(this.glassX() + this.deck.dir * this.wallMargin, 0, MathUtils.clamp(this.deck.z0 + this.baskSign * (this.deck.hw + 0.12), -edge, edge));
      this.task = "bask";
      this.stuck = 0;
      return;
    }
    if (this.def.land && w) {
      this.landGoal(w, under);
      return;
    }
    if (allowPerch && c.perch && w && !w.night && !this.boxed && Math.random() < (c.perch === "fans" ? 0.45 : this.young ? 0.5 : 0.35) && this.findSpot(w)) return;
    if (c.perch === "pick" && w && Math.random() < 0.7 && w.moltNear(this.pos, _t)) {
      this.goal.set(_t.x, 0, _t.z);
      this.task = "shell";
      this.stuck = 0;
      return;
    }
    const r = Math.random();
    if (r < c.climb) {
      // walk to the front or back glass and climb it
      const wall = Math.random() < 0.7 ? 1 : -1;
      if (TANK.round) {
        // the bowl: somewhere round its front or back, where the gravel meets the glass
        const x = rand(-1, 1) * glassHalf(TANK.sand, 0.6), y = floorHeight(x, wall * glassZ(wall, x, TANK.sand, this.wallMargin));
        this.goal.set(x, 0, glassZ(wall, x, y, this.wallMargin));
      } else this.goal.set(rand(-TANK.w / 2 + 0.6, TANK.w / 2 - 0.6), 0, wall * edge);
      this.task = "climb";
    } else if (allowHop && r < c.climb + c.hop) {
      // a short swim
      this.mode = "swim";
      this.swimLeft = rand(2, 5);
      this.goal.set(rand(-TANK.w / 2 + 0.8, TANK.w / 2 - 0.8), rand(TANK.sand + 0.8, TANK.level * 0.7), rand(-edge, edge));
      this.goal.y = Math.max(this.goal.y, floorHeight(this.goal.x, this.goal.z) + 0.4);
      if (TANK.round) randomInTank(this.goal, this.goal.y, 0.8);
      this.task = "wander";
    } else if (c.perch === "pick" && w && Math.random() < 0.5 && w.scrapsNear(this.pos, _t)) {
      // over to some droppings or old food, to pick through them
      this.goal.set(_t.x, 0, _t.z);
      keepInTank(this.goal, floorHeight(_t.x, _t.z), this.wallMargin);
      this.task = "wander";
    } else {
      this.goal.set(rand(-TANK.w / 2 + 0.5, TANK.w / 2 - 0.5), 0, rand(-edge, edge));
      if (TANK.round) randomInTank(this.goal, floorHeight(this.goal.x, this.goal.z), Math.max(0.5, this.wallMargin));
      this.task = "wander";
    }
    this.stuck = 0;
  }

  // ------------------------------------------------------------ on plants, wood and stone
  /** Choose a spot on a plant, stone or wood and set off for it. Pickers go for hair algae first, then for company; the
   *  young keep to the plants, and filter feeders look for a high seat. */
  private findSpot(w: PetWorld): boolean {
    const fans = this.def.crawl!.perch === "fans", p = this.pos, room = this.model.length * 0.7;
    const taken = (at: Vector3) => w.fish.some((o) => o.id !== this.id && o instanceof Critter && (o.mode === "on" || o.task === "perch") && o.spot.at.distanceTo(at) < room);
    let uid = 0;
    if (!fans && Math.random() < 0.6 && (uid = w.hairNear(p, _t)) && w.pickSpotBy(uid, _t, _spot) && !taken(_spot.at)) this.takeSpot(_spot);
    else {
      let top = -Infinity;
      for (let i = 0; i < 8; i++) {
        if (!w.pickSpot(_spot, fans ? "hard" : this.young ? "plants" : "any")) break;
        if (taken(_spot.at)) continue;
        let score = Math.random() - 0.15 * _spot.at.distanceTo(p) + 0.3 * _spot.out.y;
        if (fans) score += (1.5 * (_spot.at.y - TANK.sand)) / Math.max(1, TANK.level - TANK.sand);
        else for (const o of w.fish) if (o.id !== this.id && o instanceof Critter && o.mode === "on" && o.def.crawl!.perch === "pick" && o.pos.distanceTo(_spot.at) < 0.8) score += 0.25;
        if (score <= top) continue;
        top = score;
        this.takeSpot(_spot);
      }
      if (top === -Infinity) return false;
    }
    // a short swim over, to come down on it from outside
    this.off = this.spot.uid;
    this.mode = "swim";
    this.swimLeft = 12;
    this.task = "perch";
    this.goal.copy(this.spot.at).addScaledVector(this.spot.out, 0.2);
    this.goal.y += 0.1;
    this.stuck = 0;
    return true;
  }
  private takeSpot(s: PickSpot) {
    const t = this.spot;
    t.uid = s.uid;
    t.n = s.n;
    t.plant = s.plant;
    t.at.copy(s.at);
    t.out.copy(s.out);
  }
  /** on its way to the spot; true once it takes hold */
  private alight(w: PetWorld): boolean {
    const s = this.spot;
    if (!w.pickAgain(s)) {
      this.task = "wander";
      this.swimLeft = 0;
      return false;
    }
    this.goal.copy(s.at).addScaledVector(s.out, 0.2);
    this.goal.y += 0.1;
    if (this.pos.distanceTo(s.at) > 0.4) return false;
    this.mode = "on";
    this.task = "graze";
    // (it comes from the open water: no point on the piece to follow)
    this.from.uid = 0;
    this.from.at.copy(this.pos);
    this.from.out.set(0, 1, 0);
    this.along = 0;
    this.rest = 0;
    this.ahead.set(Math.sin(this.hd), 0, Math.cos(this.hd));
    this.stay = this.def.crawl!.perch === "fans" ? rand(60, 150) : rand(25, 65);
    this.vel.set(0, 0, 0);
    return true;
  }
  /** let go and paddle clear of the piece, then sink to the bottom */
  private letGo(w: PetWorld) {
    const p = this.pos, dir = _d.copy(this.spot.out).setY(0);
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.hd), 0, Math.cos(this.hd));
    dir.normalize();
    // (out the side that leads off soonest, the way it faces outward if that is as good)
    let far = Infinity;
    const x = dir.x, z = dir.z;
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4, dx = x * Math.cos(a) - z * Math.sin(a), dz = x * Math.sin(a) + z * Math.cos(a);
      let d = 0.3;
      for (; d < 4; d += 0.2) if (!w.obstacles.some((o) => o.uid === this.spot.uid && Math.hypot(p.x + dx * d - o.x, p.z + dz * d - o.z) < o.r + this.model.length * 0.5)) break;
      _t.set(p.x + dx * d, p.y, p.z + dz * d);
      keepInTank(_t, p.y, 0.3);
      if (Math.hypot(_t.x - p.x - dx * d, _t.z - p.z - dz * d) > 0.05) d += 5; // (the glass is in the way)
      if (d >= far - 0.25) continue;
      far = d;
      this.goal.copy(_t);
    }
    this.goal.y = MathUtils.clamp(p.y + 0.1, floorHeight(this.goal.x, this.goal.z) + 0.3, TANK.level - 0.5);
    this.off = this.spot.uid;
    this.mode = "swim";
    this.swimLeft = 6;
    this.task = "leave";
    this.rest = 0;
    this.hd = Math.atan2(this.goal.x - p.x, this.goal.z - p.z);
  }
  /** on a plant, stone or wood: it picks at one point, shuffles on to the next, and eats the hair algae it comes to */
  private perched(w: PetWorld, speed: number, turn: number) {
    const dt = w.dt, s = this.spot, a = this.from, c = this.def.crawl!;
    _was.copy(s.at);
    // (gone, out of the water, or carried off by the player)
    if (!w.pickAgain(s) || s.at.distanceTo(_was) > 0.25) return this.letGo(w);
    if (a.uid && !w.pickAgain(a)) a.uid = 0;
    this.stay -= dt;
    if (this.along < 1) {
      const way = Math.max(0.02, a.at.distanceTo(s.at)), pace = a.uid ? speed * 0.7 : 0.7;
      this.along = Math.min(1, this.along + (pace * dt) / way);
      _t.subVectors(s.at, a.at);
      // (down through the water it keeps the way it was heading)
      if (a.uid) {
        this.ahead.lerp(_t.normalize(), Math.min(1, turn * dt)).normalize();
        this.vel.copy(_t).multiplyScalar(pace);
      }
      if (this.along >= 1) {
        this.vel.set(0, 0, 0);
        this.rest = c.perch === "fans" ? rand(20, 60) : rand(1.5, 5);
        if (c.perch === "pick" && w.eatHair(s.at, 0.3)) {
          this.hunger = Math.min(100, this.hunger + 6);
          this.rest = 2.5;
        }
      }
    } else {
      this.vel.set(0, 0, 0);
      this.rest -= dt;
      if (this.stay <= 0) return this.letGo(w);
      if (this.rest <= 0) {
        if (w.pickStep(s, this.ahead, Math.max(0.16, this.model.length * 0.8), _spot)) {
          a.uid = s.uid;
          a.n = s.n;
          a.plant = s.plant;
          a.at.copy(s.at);
          a.out.copy(s.out);
          this.takeSpot(_spot);
          this.along = 0;
        } else this.rest = rand(2, 5);
      }
    }
    this.pos.lerpVectors(a.at, s.at, this.along).addScaledVector(s.out, 0.01 * this.along);
  }

  /**
   * Shrimp: now and then it outgrows its shell. It stands still and strains until that splits behind the head, flicks out
   * of it backward, and hides until the new one is hard. True while it is busy getting out. A berried female waits: her
   * eggs hang on the old shell.
   */
  private molts(w: PetWorld): boolean {
    const dt = w.dt, p = this.pos;
    this.soft = Math.max(0, this.soft - dt);
    if (this.shed <= 0) {
      if ((this.moltIn -= dt) > 0 || this.mode !== "floor" || this.off || w.night || this.sick || this.boxed || this.brood || this.alarmT > 0 || this.hunger < 45) return false;
      this.shed = SHED;
    }
    const was = this.shed;
    this.shed = Math.max(0, was - dt);
    this.vel.set(0, 0, 0);
    // (it hunches and strains, harder and harder)
    const strain = Math.sin(this.shed * 5) ** 2 * (1 - this.shed / SHED);
    this.model.body.rotation.x = this.shed > FLICK ? 0.16 * strain : 0;
    if (was > FLICK && this.shed <= FLICK) w.shedShell(this);
    if (this.shed <= FLICK) {
      const v = 1.5 * (this.shed / FLICK);
      this.vel.set(-Math.sin(this.hd) * v, 0, -Math.cos(this.hd) * v);
      p.addScaledVector(this.vel, dt);
      this.collide(w);
    }
    this.clampToTank(w);
    this.orient(dt, w);
    if (this.shed <= 0) {
      this.moltIn = this.young ? rand(...MOLT_YOUNG) : rand(...MOLT);
      this.soft = SOFT;
      this.tuckSpot(w, this.goal);
      this.task = "tuck";
      this.rest = this.stuck = 0;
    }
    return true;
  }

  /** A land pet's next spot: mostly dry ground, stone or wood, now and then the shallows to wet its gills. One under
   *  deep water heads for land. */
  private landGoal(w: PetWorld, under: boolean) {
    const c = this.def.crawl!;
    if (c.digs && !under && !this.boxed && this.grow > 0.7) {
      const own = w.burrow(this);
      if (Math.random() < (own ? (own.dug < LUMPS ? 0.55 : 0.3) : 0.4) && this.toBurrow(w)) return;
    }
    const soak = Math.random() < (under ? 0.1 : 0.3), m = this.wallMargin;
    for (let i = 0; i < 40; i++) {
      const x = rand(-1, 1) * (TANK.w / 2 - m), z = rand(-1, 1) * (TANK.d / 2 - m);
      this.goal.set(x, 0, z);
      keepInTank(this.goal, TANK.sand, m);
      const depth = TANK.level - w.landAt(this.goal.x, this.goal.z);
      if (soak ? depth > 0.02 && depth < 0.3 : depth < 0) break;
    }
    this.task = "wander";
    this.stuck = 0;
  }

  /** off to its burrow (or to begin one): to dig until it is done, then to rest in it. False when there is nowhere to dig */
  private toBurrow(w: PetWorld): boolean {
    const b = (this.hole = w.burrow(this, true));
    if (!b) return false;
    this.spell = b.dug < LUMPS ? Math.round(rand(...SPELL)) : 0;
    this.goal.set(b.x, 0, b.z);
    this.task = "den";
    this.stuck = 0;
    return true;
  }
  /**
   * Down in its burrow. Digging: it scrapes below for a few seconds, comes up with a lump and carries that to the heap
   * (walkFloor), again and again. Resting: out of sight for a while, then half out at the mouth, looking about.
   */
  private burrowing(w: PetWorld, vig: number) {
    const dt = w.dt, b = this.hole, p = this.pos;
    if (!b || w.burrow(this) !== b) {
      // (it fell in, or the player changed the ground)
      this.outOfBurrow();
      return;
    }
    const deep = Math.min(0.1 + (DEEP * b.dug) / LUMPS, this.model.length * 0.55 + 0.16), digs = this.spell > 0 && b.dug < LUMPS, resting = !digs && this.below > 0;
    this.below -= dt * (digs ? vig : 1);
    if (this.alarmT > 0) this.below = Math.max(this.below, 7);
    // (the last of its rest it spends looking out)
    const looks = resting && this.below < 22 && this.alarmT <= 0, want = (digs ? this.below > 0 : resting && !looks) ? 1 : looks ? (this.model.up * 0.62) / deep : 0;
    // (edge first on the way down and up; level to look out, its eyes just over the rim)
    const over = looks && this.sunk < 0.6 ? 0 : Math.min(1, this.sunk * 1.6);
    this.tip += MathUtils.clamp(over - this.tip, -dt * 1.5, dt * 1.5);
    this.sunk += MathUtils.clamp(want - this.sunk, -dt * 0.9, dt * (this.alarmT > 0 ? 3 : 0.9));
    // (it rocks as it scrapes)
    const rock = digs && this.sunk > 0.9 ? 0.012 * Math.sin(w.time * 9) : 0;
    const k = Math.min(1, dt * 4);
    p.x += (b.x + rock - p.x) * k;
    p.z += (b.z - p.z) * k;
    p.y = b.y + 0.01 - deep * this.sunk;
    this.vel.set(0, 0, 0);
    if (this.below > 0 || this.sunk > 0.02) return;
    this.outOfBurrow();
    if (digs) {
      this.load = true;
      w.lumpSpot(b, this.goal);
      this.task = "haul";
      this.stuck = 0;
    } else this.pickGoal();
  }
  private outOfBurrow() {
    this.mode = "floor";
    this.task = "wander";
    this.sunk = this.tip = this.below = 0;
    this.rest = 0;
  }

  /** Somewhere quiet on the gravel for the night: at the foot of the nearest plant or beside decor, else a back corner. */
  private tuckSpot(w: PetWorld, out: Vector3) {
    const p = this.pos;
    let bd = 1e9;
    const a = Math.random() * PI * 2;
    if (this.denSpot(w, out)) {
      keepInTank(out, floorHeight(out.x, out.z), this.wallMargin);
      return;
    }
    if (w.nearestPlant(p, _t)) {
      out.set(_t.x + Math.sin(a) * 0.25, 0, _t.z + Math.cos(a) * 0.25);
      bd = (_t.x - p.x) ** 2 + (_t.z - p.z) ** 2;
    }
    for (const o of w.obstacles) {
      const d2 = (o.x - p.x) ** 2 + (o.z - p.z) ** 2;
      if (d2 >= bd) continue;
      bd = d2;
      // snug against the side facing us
      const l = Math.sqrt(d2) || 1, r = o.r + this.model.length * 0.3 + 0.06;
      out.set(o.x + ((p.x - o.x) / l) * r, 0, o.z + ((p.z - o.z) / l) * r);
    }
    if (bd === 1e9) {
      const m = this.wallMargin + 0.1;
      out.set(Math.sign(p.x || 1) * (TANK.w / 2 - m - Math.random() * 0.4), 0, -(TANK.d / 2 - m));
    }
    keepInTank(out, floorHeight(out.x, out.z), this.wallMargin);
  }

  private glassGoal(w: PetWorld) {
    const wall: 1 | -1 = this.mode === "front" ? 1 : -1;
    const z = wall > 0 ? frontZ(this.pos.x, this.pos.y) : backZ(this.pos.x, this.pos.y);
    if (this.def.crawl!.climb > 0 && w.algaeNear(this.pos, _t, wall)) {
      this.goal.set(_t.x, _t.y, z);
      this.task = "graze";
    } else {
      const y = rand(TANK.sand + 0.6, TANK.level * 0.75);
      this.goal.set(rand(-1, 1) * glassHalf(y, 0.6), y, z);
      this.task = "wander";
    }
  }

  private land() {
    this.darting = false;
    this.mode = "floor";
    this.task = "wander";
    this.pickGoal(false); // just landed: no hopping right away
    this.rest = rand(0.4, 1.2);
  }

  // ------------------------------------------------------------ autonomous behavior
  override think(w: PetWorld) {
    const was = this.mode;
    _was.copy(this.pos);
    this.live(w);
    this.carry(w.dt, was);
  }

  /** stepped from the gravel onto the glass, or back: the body follows over a moment instead of jumping there */
  private carry(dt: number, was: CrawlMode) {
    const s = this.step, { root, body } = this.model;
    if (this.mode !== was && this.mode !== "swim" && was !== "swim") s.add(_was).sub(this.pos);
    if (s.lengthSq() === 0) return;
    s.multiplyScalar(Math.max(0, 1 - dt * 3.5));
    if (s.lengthSq() < 1e-6) s.set(0, 0, 0);
    body.position.copy(s).applyQuaternion(_q.copy(root.quaternion).invert()).divideScalar(root.scale.x);
  }

  private live(w: PetWorld) {
    const dt = w.dt;
    this.pw = w;
    const c = this.def.crawl!;
    this.begging = false;
    this.sleeping = false;
    const vig = this.computeVigor(w.temp, w.oxygen);
    this.scan -= dt;
    this.clearOff(w);
    // night (9 PM-7 AM): off the glass, no swimming about, slow down and tuck in somewhere quiet. Only real hunger wakes them.
    // (a nocturnal one does all that by day instead)
    // (a land crab is about at dusk and through the night as well as by day, so it never tucks in)
    if (c.perch && this.molts(w)) return;
    const night = !this.def.land && (this.nocturnal ? !w.night : w.night) && !this.sick;
    const hungry = night || this.soft > 0 ? 40 : 75;

    if (this.mode === "swim") {
      if (night && this.task !== "food" && !this.darting) this.swimLeft = Math.min(this.swimLeft, 0); // drift back down
      this.thinkSwim(w, vig);
      return;
    }
    if (this.mode === "on") {
      const food = this.scan <= 0 && this.hunger < hungry && w.nearestSettled(this.pos, _t);
      if (this.scan <= 0) this.scan = 0.6;
      // off it at night, for a meal, when startled, or put in the Breeder Box
      if (night || food || this.alarmT > 0 || this.boxed) this.letGo(w);
      else this.perched(w, c.speed * vig, c.turn);
      this.clampToTank(w);
      if (this.mode === "on") this.orient(dt, w);
      return;
    }
    if (this.mode === "burrow") {
      if (this.hunger < 60 && this.scan <= 0 && this.alarmT <= 0 && w.nearestSettled(this.pos, _t)) this.spell = this.below = 0;
      if (this.scan <= 0) this.scan = 0.6;
      this.burrowing(w, vig);
      this.clampToTank(w);
      this.orient(dt, w);
      return;
    }
    // a fright near its burrow: down it goes
    if (c.digs && this.alarmT > 0 && this.mode === "floor" && this.task !== "den") {
      const b = w.burrow(this);
      if (b && b.dug > LUMPS / 3 && Math.hypot(b.x - this.pos.x, b.z - this.pos.z) < 1.5) {
        this.load = false;
        this.toBurrow(w);
        this.spell = this.rest = 0;
      }
    }
    if (this.rest > 0) {
      this.rest -= dt;
      this.vel.multiplyScalar(0.8);
      this.sleeping = this.task === "tuck" && (night || this.soft <= 0);
      this.orient(dt, w);
      return;
    }
    const speed = c.speed * vig * (night ? 0.5 : 1) * (this.task === "den" && this.alarmT > 0 ? 3.5 : 1);
    const turn = c.turn * (0.5 + 0.5 * vig);
    if (night && this.task !== "food") {
      if (this.mode !== "floor") this.stay = 0; // climb down off the glass
      else if (this.task !== "tuck") {
        this.tuckSpot(w, this.goal);
        this.task = "tuck";
        this.stuck = 0;
      }
    } else if (!night && this.task === "tuck" && this.soft <= 0) {
      // morning: up and about
      this.task = "wander";
      this.pickGoal();
    }

    // hungry: head for food on the gravel (or swim up to floating food, shrimp)
    if (this.scan <= 0) {
      this.scan = 0.6;
      if (!this.load && this.hunger < hungry && w.nearestSettled(this.pos, _t)) {
        if (this.mode === "floor") {
          this.goal.set(_t.x, 0, _t.z);
          // (a crab comes up beside its food: it is the mouth that has to get there)
          if (this.sideways) this.goal.addScaledVector(this.faces, -this.model.noseZ * 0.92).setY(0);
          this.task = "food";
        } else if (this.mode === "wall" || this.mode === "deck") this.baskLeft = 0; // off the platform
        else this.stay = 0; // glass: go down
      } else if (!night && this.hunger < 65 && c.hop > 0 && this.mode === "floor" && w.nearestFood(this.pos, _t, undefined, this.young) && this.pos.distanceTo(_t) < 3.5) {
        this.mode = "swim";
        this.swimLeft = 4;
        this.goal.copy(_t);
        this.task = "food";
      } else if (this.task === "food") {
        this.task = "wander";
        this.rest = rand(0.3, 1);
      }
    }

    if (this.mode === "wall" || this.mode === "deck") {
      // the platform is gone (or moved to another glass), or it is night / mealtime: leave
      if (!w.baskingDeck(this.pos, _deck) || _deck.dir !== this.deck.dir || Math.abs(_deck.z0 - this.deck.z0) > 0.3) { this.mode = "swim"; this.swimLeft = 0; this.task = "wander"; return; }
      this.deck.y = _deck.y;
      if (night || this.hunger < 50) this.baskLeft = 0;
      if (this.mode === "wall") this.walkWall(w, speed, turn);
      else this.walkDeck(w, speed, turn);
    } else if (this.mode === "floor") this.walkFloor(w, speed, turn);
    else this.walkGlass(w, speed, turn);
    this.collide(w);
    this.clampToTank(w);
    this.orient(dt, w);
  }

  /** Where to walk to now: its goal, or first the doorway when it is in a hollow hideout and the goal is outside. */
  private way(w: PetWorld): Vector3 {
    const p = this.pos, pr = this.model.length * 0.3;
    for (const o of w.obstacles) {
      const h = o.hollow;
      if (!h || inRoom(o, this.goal.x, this.goal.z, p.y)) continue;
      const rx = p.x - h.x, rz = p.z - h.z;
      const along = rx * h.dx + rz * h.dz, across = Math.abs(rx * h.dz - rz * h.dx);
      // (clear of the front of its wall, or as far as the glass allows)
      _way.set(h.dx, 0, h.dz).multiplyScalar(o.r + (o.x - h.x) * h.dx + (o.z - h.z) * h.dz + pr + 0.06).add(_t.set(h.x, 0, h.z));
      keepInTank(_way, floorHeight(_way.x, _way.z), this.wallMargin);
      const clear = Math.max(h.r, (_way.x - h.x) * h.dx + (_way.z - h.z) * h.dz);
      if (along > clear - 0.05 || !(inRoom(o, p.x, p.z, p.y) || (along > 0 && across < h.w))) continue;
      // over to the doorway, then straight out
      const ahead = across > Math.max(0.02, h.w - pr * 0.6) * 0.6 ? Math.max(h.r * 0.5, along) : clear;
      return _way.set(h.x + h.dx * ahead, 0, h.z + h.dz * ahead);
    }
    return this.goal;
  }

  private walkFloor(w: PetWorld, speed: number, turn: number) {
    const dt = w.dt, p = this.pos, way = this.way(w), there = way === this.goal;
    const dx = way.x - p.x, dz = way.z - p.z;
    const dist = Math.hypot(dx, dz);
    // (its load is held out in front: it stops short of the heap)
    const arrived = there && (this.task === "haul" ? dist < this.model.noseZ + 0.05 : this.task === "climb" ? dist < 0.12 : dist < 0.1);
    if (arrived) {
      if (this.task === "den") {
        // (down it, to dig or to rest)
        this.mode = "burrow";
        this.sunk = 0;
        this.below = this.spell > 0 ? rand(3, 6) : rand(35, 80);
      } else if (this.task === "haul") {
        // the lump goes on the heap, and back for the next
        this.load = false;
        if (this.hole && w.burrow(this) === this.hole) {
          w.dumpLump(this.hole);
          this.spell--;
          this.task = "den";
          this.goal.set(this.hole.x, 0, this.hole.z);
          if (this.hole.dug >= LUMPS) this.spell = 0;
          else if (this.spell <= 0) this.pickGoal();
        } else this.pickGoal();
        this.rest = rand(0.5, 1.1);
      } else if (this.task === "climb") {
        // up the glass
        this.mode = this.goal.z > 0 ? "front" : "back";
        this.hd = PI / 2;
        this.stay = rand(10, 24);
        this.glassGoal(w);
      } else if (this.task === "bask") {
        // at the foot of the end glass beside the deck: up it goes
        this.mode = "wall";
        this.wallUp = true;
        this.baskLeft = rand(25, 50);
        this.hd = PI / 2;
        this.pos.x = this.glassX();
        this.task = "wander";
      } else if (this.task === "shell") {
        // the old shell, its own or another's: pulled apart for the minerals
        if (w.eatMolt(p, 0.3)) {
          this.hunger = Math.min(100, this.hunger + 3);
          this.rest = rand(4, 8);
        } else this.pickGoal();
      } else if (this.task === "tuck") {
        this.rest = rand(8, 16); // asleep in its spot (it may shuffle a little in between)
        this.goal.x += rand(-0.08, 0.08);
        this.goal.z += rand(-0.08, 0.08);
      } else {
        this.rest = this.task === "food" ? 0.6 : rand(0.8, 3); // munch the food / graze the gravel
        this.pickGoal();
      }
      this.vel.set(0, 0, 0);
      return;
    }
    const want = Math.atan2(dx, dz);
    const diff = wrap(want - this.hd);
    this.hd += MathUtils.clamp(diff, -turn * dt, turn * dt);
    const v = speed * Math.max(0, Math.cos(diff)) * Math.min(1, dist / 0.2 + 0.25);
    this.vel.set(Math.sin(this.hd) * v, 0, Math.cos(this.hd) * v);
    p.addScaledVector(this.vel, dt);
    this.stuck += dt * (v < speed * 0.2 ? 0.5 : 0);
    if (this.stuck > 2.5) {
      this.stuck = 0;
      this.load = false;
      this.pickGoal();
    }
  }

  /** Up (or down) the end glass beside the deck, then on or off the deck's edge. */
  private walkWall(w: PetWorld, speed: number, turn: number) {
    const dt = w.dt, p = this.pos, d = this.deck;
    if (this.baskLeft <= 0) this.wallUp = false;
    const zEdge = MathUtils.clamp(d.z0 + this.baskSign * (d.hw + 0.12), -TANK.d / 2 + 0.3, TANK.d / 2 - 0.3);
    const ty = this.wallUp ? d.y : this.floorAt(w, p.x, p.z) + 0.01;
    const dz = zEdge - p.z, dy = ty - p.y;
    const dist = Math.hypot(dz, dy);
    if (this.wallUp ? dist < 0.08 : p.y <= ty + 0.08) {
      if (this.wallUp) {
        // step off the glass onto the deck's side edge
        this.mode = "deck";
        p.x = d.x0 + d.dir * 0.25;
        p.z = d.z0 + this.baskSign * (d.hw - 0.12);
        p.y = d.y + 0.01;
        this.hd = d.dir > 0 ? PI / 2 : -PI / 2; // heading into the tank
        this.goal.set(p.x + d.dir * 0.4, p.y, d.z0);
        this.rest = rand(0.5, 1.5);
      } else {
        this.mode = "floor";
        this.hd = d.dir > 0 ? PI / 2 : -PI / 2; // heading into the tank
        this.task = "wander";
        this.pickGoal(false);
        this.rest = rand(0.5, 1.5);
      }
      this.vel.set(0, 0, 0);
      return;
    }
    const want = Math.atan2(dy, dz);
    const diff = wrap(want - this.hd);
    this.hd += MathUtils.clamp(diff, -turn * dt, turn * dt);
    const v = speed * 1.5 * Math.max(0, Math.cos(diff)) * Math.min(1, dist / 0.2 + 0.25);
    this.vel.set(0, Math.sin(this.hd) * v, Math.cos(this.hd) * v);
    p.y += this.vel.y * dt;
    p.z += this.vel.z * dt;
  }

  /** Wandering about on the deck, resting here and there, until it is time to go back down. */
  private walkDeck(w: PetWorld, speed: number, turn: number) {
    const dt = w.dt, p = this.pos, d = this.deck;
    this.baskLeft -= dt;
    const inside = d.hw - 0.12;
    // time to go (or night): head for the edge it came up by, then down the glass
    if (this.baskLeft <= 0) {
      this.goal.set(d.x0 + d.dir * 0.25, p.y, d.z0 + this.baskSign * inside);
      const left = Math.hypot(this.goal.x - p.x, this.goal.z - p.z);
      if (left < 0.1) {
        this.mode = "wall";
        this.wallUp = false;
        this.hd = -PI / 2;
        p.x = this.glassX();
        p.z = d.z0 + this.baskSign * (d.hw + 0.12);
        this.vel.set(0, 0, 0);
        return;
      }
    } else if (Math.hypot(this.goal.x - p.x, this.goal.z - p.z) < 0.1) {
      this.rest = rand(2, 7);
      this.goal.set(d.x0 + d.dir * rand(0.3, d.len - 0.3), p.y, d.z0 + rand(-inside, inside));
      this.vel.set(0, 0, 0);
      return;
    }
    const dx = this.goal.x - p.x, dz = this.goal.z - p.z;
    const dist = Math.hypot(dx, dz);
    const diff = wrap(Math.atan2(dx, dz) - this.hd);
    this.hd += MathUtils.clamp(diff, -turn * dt, turn * dt);
    const v = speed * Math.max(0, Math.cos(diff)) * Math.min(1, dist / 0.2 + 0.25);
    this.vel.set(Math.sin(this.hd) * v, 0, Math.cos(this.hd) * v);
    p.addScaledVector(this.vel, dt);
    // stay on the turf
    p.x = MathUtils.clamp(p.x, Math.min(d.x0 + d.dir * 0.12, d.x0 + d.dir * (d.len - 0.15)), Math.max(d.x0 + d.dir * 0.12, d.x0 + d.dir * (d.len - 0.15)));
    p.z = MathUtils.clamp(p.z, d.z0 - inside, d.z0 + inside);
  }

  private walkGlass(w: PetWorld, speed: number, turn: number) {
    const dt = w.dt, p = this.pos;
    const front = this.mode === "front";
    this.stay -= dt;
    const dx = this.goal.x - p.x, dy = this.goal.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (this.task !== "descend" && this.stay <= 0) {
      this.task = "descend";
      this.goal.set(p.x, 0, front ? frontZ(p.x, p.y) : backZ(p.x, p.y));
    }
    if (this.task === "descend") {
      this.goal.y = this.floorAt(w, p.x, p.z) + 0.01;
      if (p.y <= this.goal.y + 0.1) {
        // back onto the gravel, heading into the tank
        this.mode = "floor";
        this.hd = front ? PI : 0;
        this.task = "wander";
        this.pickGoal(true, false);
        this.rest = rand(0.3, 1);
        return;
      }
    } else if (dist < 0.1) {
      if (this.task === "graze" && w.graze(p, 0.4)) {
        this.hunger = Math.min(100, this.hunger + 6);
        this.rest = 1.2; // munch
      } else this.rest = rand(0.5, 2);
      this.glassGoal(w);
      this.vel.set(0, 0, 0);
      return;
    }
    const want = Math.atan2(this.goal.y - p.y, this.goal.x - p.x);
    const diff = wrap(want - this.hd);
    this.hd += MathUtils.clamp(diff, -turn * dt, turn * dt);
    const v = speed * Math.max(0, Math.cos(diff)) * Math.min(1, Math.hypot(this.goal.x - p.x, this.goal.y - p.y) / 0.2 + 0.25);
    this.vel.set(Math.cos(this.hd) * v, Math.sin(this.hd) * v, 0);
    p.x += this.vel.x * dt;
    p.y += this.vel.y * dt;
  }

  private thinkSwim(w: PetWorld, vig: number) {
    const dt = w.dt, d = this.def, p = this.pos;
    this.swimLeft -= dt;
    const floor = this.floorAt(w, p.x, p.z);
    const canSwim = d.crawl!.hop > 0;
    let speed = d.speed * vig * this.swimPace;
    if (!canSwim || this.swimLeft <= 0) {
      // drift down to the gravel, still heading the way it was going
      if (p.y <= floor + 0.04) {
        this.vel.set(0, 0, 0);
        this.land();
        return;
      }
      _d.set(Math.sin(this.hd) * speed * 0.25, -0.55, Math.cos(this.hd) * speed * 0.25);
    } else {
      if (this.task === "perch" && this.alight(w)) return;
      if (this.task === "food") {
        if (this.hunger > 90 || !w.nearestFood(p, _t, undefined, this.young)) this.swimLeft = Math.min(this.swimLeft, 0.5);
        else this.goal.copy(_t);
        speed *= 1.5;
      }
      _d.subVectors(this.goal, p);
      const dist = _d.length();
      if (dist < 0.2 && this.task === "leave") this.swimLeft = 0;
      else if (dist < 0.2 && this.task !== "food" && this.task !== "perch") {
        this.goal.set(rand(-TANK.w / 2 + 0.8, TANK.w / 2 - 0.8), rand(TANK.sand + 0.8, TANK.level * 0.7), rand(-TANK.d / 2 + 0.5, TANK.d / 2 - 0.5));
        if (TANK.round) randomInTank(this.goal, this.goal.y, 0.6);
      }
      if (dist > 1e-4) _d.multiplyScalar(Math.min(speed, dist * 1.2 + 0.1) / dist);
      this.avoid(w, _d, speed);
    }
    this.vel.lerp(_d, Math.min(1, 3 * Math.max(1, this.swimPace) * dt));
    if (Math.hypot(this.vel.x, this.vel.z) > 0.03) this.hd = Math.atan2(this.vel.x, this.vel.z);
    this.integrate(w); // moves, collides, faces its heading
    this.collide(w);
  }

  // ------------------------------------------------------------ player control (big shrimp & snails)
  /** `boost` is the speed multiplier (1 normally, more while boosting) */
  override playCrawl(moveY: number, yaw: number, pitch: number, boost: number, w: PetWorld) {
    const was = this.mode;
    _was.copy(this.pos);
    this.steer(moveY, yaw, pitch, boost, w);
    this.carry(w.dt, was);
  }

  private steer(moveY: number, yaw: number, pitch: number, boost: number, w: PetWorld) {
    const dt = w.dt, c = this.def.crawl!, p = this.pos;
    const vig = this.computeVigor(w.temp, w.oxygen);
    this.rest = 0;
    const boosting = boost > 1;
    if (this.mode === "on") this.letGo(w);
    if (this.mode === "burrow") this.outOfBurrow();
    this.load = false;
    if (this.shed > 0) this.shed = this.model.body.rotation.x = 0;
    if (this.task === "perch" || this.task === "leave") this.task = "wander";
    this.clearOff(w);
    if (this.mode === "wall" || this.mode === "deck") {
      // taken over mid-trip: drop down to the gravel
      this.mode = "floor";
      p.y = this.floorAt(w, p.x, p.z);
      this.vel.set(0, 0, 0);
    }
    const mv = Math.max(-0.4, moveY);
    const onGlass = this.mode === "front" || this.mode === "back";
    if (onGlass && c.climb > 0 && !boosting) {
      // crawling on the glass: steer in the plane of the glass (turn = sideways, look up/down or turn round = up/down)
      const front = this.mode === "front";
      this.hd = front ? PI / 2 - yaw : yaw - PI / 2;
      const sp = c.speed * 2.4 * vig * boost;
      _d.set(Math.cos(this.hd) * sp * mv, Math.sin(this.hd) * sp * mv, 0);
      this.vel.lerp(_d, Math.min(1, dt * 5));
      p.x += this.vel.x * dt;
      p.y += this.vel.y * dt;
      if (p.y <= this.floorAt(w, p.x, p.z) + 0.05 && this.vel.y < 0) {
        // back down onto the gravel
        this.mode = "floor";
        this.vel.set(0, 0, 0);
        p.z += front ? -0.05 : 0.05;
      }
      this.clampToTank(w);
      this.orient(dt, w);
      return;
    }
    if (onGlass) {
      this.mode = "floor"; // peel off the glass
      p.y = this.floorAt(w, p.x, p.z);
    }
    // walk into the front or back glass and keep going: up the wall
    if (this.mode === "floor" && c.climb > 0 && mv > 0.1) {
      const edge = TANK.d / 2 - this.wallMargin;
      if (TANK.round) {
        // the bowl: at its edge and heading out of the middle (front half or back half)
        const out = p.x * Math.sin(yaw) + p.z * Math.cos(yaw) > 0;
        if (nearBowlGlass(p, this.wallMargin + 0.05) && out) this.mode = p.z >= 0 ? "front" : "back";
      } else if (p.z >= edge - 0.03 && Math.cos(yaw) > 0.3) this.mode = "front";
      else if (p.z <= -edge + 0.03 && Math.cos(yaw) < -0.3) this.mode = "back";
      if (this.mode === "front" || this.mode === "back") {
        this.vel.set(0, 0, 0);
        this.clampToTank(w);
        this.orient(dt, w);
        return;
      }
    }
    // shrimp: push forward while looking up, or flick the tail (boost), to swim
    if (c.hop > 0 && this.mode === "floor" && (boosting || (moveY > 0.2 && pitch > 0.3))) this.mode = "swim";
    if (this.mode === "swim") {
      _f.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      const sp = Math.max(0.9, this.def.speed * 1.8) * vig * boost;
      _d.copy(_f).multiplyScalar(sp * mv);
      if (!(mv > 0.1 && pitch > -0.2)) _d.y -= 0.5; // sink when not paddling up
      this.vel.lerp(_d, Math.min(1, dt * (boosting ? 6 : 3)));
      this.integrate(w);
      this.collide(w);
      _e.set(-pitch * 0.8, yaw, 0);
      _q.setFromEuler(_e);
      this.model.root.quaternion.slerp(_q, Math.min(1, dt * 8));
      this.hd = yaw;
      if (p.y <= this.floorAt(w, p.x, p.z) + 0.04 && this.vel.y <= 0.05) {
        this.mode = "floor";
        this.vel.y = 0;
      }
      return;
    }
    this.hd = yaw;
    // snails plod; shrimp scuttle
    const sp = (c.hop > 0 ? Math.max(0.4, c.speed * 3.2) : c.speed * 2.4) * vig * boost;
    _d.set(Math.sin(yaw) * sp * mv, 0, Math.cos(yaw) * sp * mv);
    this.vel.lerp(_d, Math.min(1, dt * 5));
    p.addScaledVector(this.vel, dt);
    this.collide(w);
    this.clampToTank(w);
    this.orient(dt, w);
  }
}
