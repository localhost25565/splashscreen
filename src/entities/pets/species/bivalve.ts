// Pearl shellfish: the Akoya pearl oyster and the freshwater mussels. They behave as the real animals do:
//   - The oyster stays where it settles, anchored by its byssus; a mussel lies dug in and now and then ploughs slowly
//     along on its foot, front end first, turning a little as it goes (more often at night). Each stroke: the foot
//     reaches out into the gravel, swells its tip to anchor, then contracts and drags the shell after it in a lurch.
//   - They gape to filter the water, and snap shut at a knock on the glass nearby, a fright or a tap on the shell,
//     opening again only slowly. Now and then they clap shut for a moment on their own (clearing their gills), and a
//     stressed or ill one stays mostly closed (the model reads uClamp).
//   - A grown, healthy one grows a pearl (see config/pearls.ts): it starts by itself, grows faster the better it's kept
//     (not at all while sick), and the care it gets the whole time sets the pearl's luster. A ready pearl shows in the
//     gape and catches the light; tap the shell while it's open to harvest it (see harvest()). Left in, it keeps
//     growing a little bigger.
import { floorHeight } from "#scene/ground";
import type { Doing } from "../doing";
import { MathUtils, Vector3 } from "three";
import { PEARL_OVERGROW, PEARL_REST, TANK, keepInTank, pearlMm, sizeFromSeed, startPearl, grownCm, type PearlGrowth, type PearlSave } from "#config";
import { Snail } from "#entities/pets/snail";
import type { PetWorld } from "#entities/pets/world";
import type { FishSave } from "#save";
import type { BivalveModel } from "#models/critters/bivalve";

const _t = new Vector3();
const _up = new Vector3(0, 1, 0);

/** What a tap on the shell came to. */
export type HarvestResult =
  | { kind: "pearl"; pearl: Omit<PearlSave, "id" | "at"> }
  | { kind: "growing"; t: number }
  | { kind: "shut" }
  | { kind: "none"; why: string };

/** how near a pet has to be for a clapping shell to startle it (15 cm) */
const CLAP_REACH = 1.5;

export class Bivalve extends Snail {
  /** the pearl growing inside it, if any */
  pearl: PearlGrowth | null;
  /** seconds before it starts a new pearl (after a harvest) */
  pearlRest: number;
  /** seconds it holds itself shut (after a fright); and the next brief clap */
  private shutT = 0;
  private clapT = 20 + Math.random() * 40;
  /** a mussel's slow trip through the gravel: seconds left ploughing, and seconds until the next */
  private plowT = 0;
  private nextPlow = 30 + Math.random() * 90;
  private turn = 0;
  /** where it is in a stroke of the foot (0..1: reach, anchor, pull), and the foot's reach and anchor */
  private stroke = 0;
  private footExt = 0;
  private footAnchor = 0;
  /** 0..1 how hard it's pulling right now (the shell lurches and dips its nose) */
  private lurch = 0;
  /** dropped in from the top: sinking to the gravel */
  private sinking = false;
  /** what the model was last told about the pearl (so it's only told on a change) */
  private shown = "";

  override get doing(): Doing {
    return this.sick ? "ill" : this.shutT > 0 ? "shut" : this.plowT > 0 ? "plow" : "filter";
  }

  constructor(s: FishSave) {
    super(s);
    this.pearl = s.pearl ? { ...s.pearl } : null;
    this.pearlRest = s.pearlRest ?? 0;
  }

  private get shell() {
    return this.model as BivalveModel;
  }

  /** it never leaves the gravel, and only a mussel moves at all */
  private get moves() {
    return this.def.crawl!.speed > 0;
  }

  protected override place() {
    this.applyGrow();
    this.mode = "floor";
    // dropped in from the top (bought, or moved in): it sinks to the gravel first
    this.sinking = this.pos.y > floorHeight(this.pos.x, this.pos.z) + 0.5;
    // lying with its open side toward the front glass, more or less; a mussel shows a flank, its back end turned a little forward
    this.hd = (Math.random() - 0.5) * 1.2;
    if (this.moves) this.hd = Math.random() < 0.3 ? Math.PI + 0.3 - this.hd : this.hd - 0.3;
    keepInTank(this.pos, this.pos.y, this.wallMargin);
    this.model.root.quaternion.setFromAxisAngle(_up, this.hd);
  }

  /** a mussel moves front end first (the model's -X), so that is the way the player looks */
  override get playYaw() {
    return this.moves ? this.hd - Math.PI / 2 : null;
  }

  /** played: a mussel ploughs the way the player looks while pushed forward; an oyster stays where it is anchored */
  override playCrawl(_moveY: number, yaw: number, _pitch: number, _boost: number, w: PetWorld) {
    if (this.sinking) return this.think(w);
    this.begging = this.sleeping = false;
    this.vel.set(0, 0, 0);
    if (this.moves && _moveY > 0.1 && this.shutT <= 0 && !this.sick) {
      this.plowT = 0.5; // (the foot stays out a moment after letting go)
      const d = yaw + Math.PI / 2 - this.hd;
      this.turn = MathUtils.clamp(Math.atan2(Math.sin(d), Math.cos(d)), -0.8, 0.8);
      this.footStroke(w, w.dt, 2.4); // (hurried along, as the other crawlers are)
    } else if (this.plowT > 0) {
      this.plowT -= w.dt;
    } else this.drawFoot();
    if (this.moves) this.shell.setFoot(this.footExt, this.footAnchor);
    this.settle(w);
  }

  override toSave(): FishSave {
    return {
      ...super.toSave(),
      ...(this.pearl ? { pearl: { t: +this.pearl.t.toFixed(4), q: +this.pearl.q.toFixed(3), c: this.pearl.c, sh: this.pearl.sh } } : {}),
      ...(this.pearlRest > 0 ? { pearlRest: Math.round(this.pearlRest) } : {}),
    };
  }

  // ------------------------------------------------------------ frights: it snaps shut
  override get canShut() {
    return true;
  }
  /** played: the foot comes in and the shell claps to, startling whoever is close; it gapes again by itself */
  override snapShut(w: PetWorld) {
    if (this.dead) return;
    this.shutT = Math.max(this.shutT, 4);
    this.plowT = 0;
    for (const o of w.fish) if (o !== this && o.pos.distanceToSquared(this.pos) < CLAP_REACH * CLAP_REACH) o.scare(this.pos, 0.6 + Math.random() * 0.5);
  }
  override tapGlass(at: Vector3, radius: number) {
    if (this.dead) return;
    const d = this.pos.distanceTo(at);
    if (d < radius) this.shutT = Math.max(this.shutT, 4 + 6 * (1 - d / radius) + Math.random() * 2);
  }
  override scare(_from: Vector3, secs: number) {
    if (!this.dead) this.shutT = Math.max(this.shutT, secs + 3);
  }

  /** how shut it is meant to be, 0 gaping .. 1 shut (the model opens slowly and shuts in a blink) */
  protected override get tuckPose() {
    if (this.shutT > 0) return 1;
    if (this.clapT < 0.8 && this.plowT <= 0) return 0.85; // a brief clap (not with its foot out)
    return Math.min(0.8, 0.6 * this.stress);
  }

  // ------------------------------------------------------------ pearls
  /** 0..1 how well it's being kept: happy, healthy and fed */
  private get care() {
    return MathUtils.clamp((this.happiness - 30) / 60, 0, 1) * 0.6 + MathUtils.clamp(this.health / 100, 0, 1) * 0.25 + MathUtils.clamp(this.hunger / 60, 0, 1) * 0.15;
  }

  /** the pearl's size in the model, a share of the shell's length (drawn a little big, so a small one still shows; the least is as big in every shell) */
  private pearlSize(g: PearlGrowth) {
    const p = this.def.pearls!;
    const over = MathUtils.clamp(g.t - 1, 0, PEARL_OVERGROW) / PEARL_OVERGROW;
    const cm = grownCm(this.def.id, 0, null), least = (0.036 * grownCm("akoya", 0, null)) / cm;
    const mm = ((p.mm[0] + p.mm[1]) / 2) * (1 + 0.2 * over) * MathUtils.clamp(g.t, 0.3, 1);
    return Math.max(least, (mm / 2 / (cm * 10)) * 1.2);
  }

  private growPearl(dt: number) {
    const p = this.def.pearls;
    if (!p || this.dead || this.grow < 1 || this.listed) return;
    const care = this.care;
    if (!this.pearl) {
      this.pearlRest = Math.max(0, this.pearlRest - dt);
      if (this.pearlRest <= 0 && !this.sick && care > 0.35) this.pearl = startPearl(p, care);
      return;
    }
    if (this.sick || care < 0.25) return; // a struggling shellfish lays down no nacre
    const g = this.pearl;
    const rate = 0.35 + 0.65 * care;
    g.t = Math.min(1 + PEARL_OVERGROW, g.t + (dt * rate) / p.grows);
    // the luster follows the care it gets while it grows (most of all lately: the outer layers are what shine)
    g.q = MathUtils.clamp(g.q + (care - g.q) * Math.min(1, dt / (p.grows * 0.4)), 0, 1);
  }

  /** 0..1 of the way to a ready pearl (null: none growing) */
  get pearlProgress() {
    return this.pearl ? Math.min(1, this.pearl.t) : null;
  }
  get pearlReady() {
    return !!this.pearl && this.pearl.t >= 1;
  }

  /**
   * A tap on the shell. Open with a ready pearl: the pearl comes out (it rises from the gape), and the shell shuts for a
   * while and rests before it starts another. Otherwise it only startles it shut, and says why there's nothing yet.
   */
  harvest(): HarvestResult {
    if (this.dead) return { kind: "none", why: "gone" };
    const ready = this.pearlReady;
    if (ready && this.shell.openness > 0.35) {
      const g = this.pearl!;
      const pearl = { sp: this.def.id, c: g.c, sh: g.sh, mm: pearlMm(this.def.pearls!, g, sizeFromSeed(this.seed)), q: +g.q.toFixed(3), from: this.name };
      this.shell.harvest();
      this.pearl = null;
      this.pearlRest = PEARL_REST;
      this.shutT = 5; // (held open while the pearl rises, then it clamps shut)
      this.happiness = Math.max(0, this.happiness - 4);
      return { kind: "pearl", pearl };
    }
    // touched: it clamps shut
    this.shutT = Math.max(this.shutT, 5 + Math.random() * 3);
    if (ready) return { kind: "shut" };
    if (this.pearl) return { kind: "growing", t: this.pearl.t };
    if (this.grow < 1) return { kind: "none", why: "young" };
    if (this.sick) return { kind: "none", why: "sick" };
    return { kind: "none", why: this.pearlRest > 0 ? "rest" : "care" };
  }

  // ------------------------------------------------------------ life
  override tick(dt: number) {
    this.growUp(dt);
    this.shutT = Math.max(0, this.shutT - dt);
    this.clapT -= dt;
    if (this.clapT < 0) this.clapT = 25 + Math.random() * 50;
    this.growPearl(dt);
    // the model shows the pearl once it's ready
    const g = this.pearl;
    const key = g ? `${g.c}:${g.sh}:${g.t >= 1}:${this.pearlSize(g).toFixed(3)}` : "";
    if (key !== this.shown) {
      this.shown = key;
      this.shell.setPearl(g ? { c: g.c, sh: g.sh, ready: g.t >= 1, size: this.pearlSize(g) } : null);
    }
    this.model.animate?.(dt, this.plowT > 0 ? 1 : 0, 0, this.tuckPose);
  }

  override think(w: PetWorld) {
    const dt = w.dt, p = this.pos;
    this.begging = false;
    this.sleeping = false;
    const floor = w.floorAt(p.x, p.z);
    if (this.sinking) {
      // drifting down to the gravel, tumbling a little
      p.y -= dt * 0.6;
      if (p.y <= floor + 0.01) this.sinking = false;
      this.model.root.quaternion.setFromAxisAngle(_up, this.hd += dt * 0.8);
      this.vel.set(0, -0.6, 0);
      return;
    }
    this.vel.set(0, 0, 0);
    if (this.moves && !this.dead) {
      this.nextPlow -= dt * (w.night ? 1.8 : 1);
      if (this.plowT <= 0 && this.nextPlow <= 0 && this.shutT <= 0 && !this.sick) {
        this.plowT = 20 + Math.random() * 40;
        this.nextPlow = 90 + Math.random() * 180;
        this.turn = (Math.random() - 0.5) * 0.3;
      }
      if (this.plowT > 0) {
        this.plowT -= dt;
        if (this.shutT > 0) this.plowT = 0; // startled: it stops, draws its foot in and clams up
        this.footStroke(w, dt);
      } else this.drawFoot();
      this.shell.setFoot(this.footExt, this.footAnchor);
    }
    this.settle(w);
  }

  /** between trips the foot is drawn back in */
  private drawFoot() {
    this.footExt = this.footAnchor = this.lurch = this.stroke = 0;
  }

  /** where it lies on the gravel, clear of decor and inside the glass */
  private settle(w: PetWorld) {
    const p = this.pos;
    // nudged out of decor and plants
    for (const o of w.obstacles) {
      if (o.walk) continue;
      const dx = p.x - o.x, dz = p.z - o.z, rr = o.r + this.model.length * 0.35;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 0.001;
        p.x = o.x + (dx / d) * rr;
        p.z = o.z + (dz / d) * rr;
      }
    }
    keepInTank(p, w.floorAt(p.x, p.z), this.wallMargin);
    p.y = w.floorAt(p.x, p.z) + 0.01;
    // pulled along, it dips its front end toward the foot and rocks a little from side to side
    this.model.root.quaternion.setFromAxisAngle(_up, this.hd);
    this.model.root.rotateZ(0.07 * this.lurch);
    this.model.root.rotateX(0.035 * this.lurch * Math.sin(this.seed * 7 + this.stroke * 3));
  }

  /**
   * One stroke of the foot, as a real mussel ploughs: reach out into the gravel (the shell still), swell the tip into an
   * anchor, then contract, dragging the shell forward just as far as the foot draws in (the anchored tip stays put).
   * A stroke takes 6–18 s, slower when it's cold or the water's poor; on average it covers the species' crawl speed.
   */
  private footStroke(w: PetWorld, dt: number, hurry = 1) {
    const p = this.pos;
    const reach = this.shell.footReach * this.model.root.scale.x;
    const vigor = Math.max(0.3, this.computeVigor(w.temp, w.oxygen));
    // each stroke gains the foot's pull, 65% of its reach
    const period = MathUtils.clamp((reach * 0.65) / (this.def.crawl!.speed * vigor * hurry), 6 / hurry, 18);
    const was = this.footExt;
    this.stroke += dt / period;
    if (this.stroke >= 1) {
      this.stroke -= 1;
      // a new heading now and then, mostly ahead
      if (Math.random() < 0.35) this.turn = (Math.random() - 0.5) * 0.3;
    }
    const f = this.stroke;
    const sm = MathUtils.smoothstep;
    if (f < 0.5) {
      // (from drawn in, on the first stroke, the model eases it out)
      this.footExt = 0.35 + 0.65 * sm(f, 0, 0.5);
      this.footAnchor = 0;
      this.lurch = 0;
    } else if (f < 0.65) {
      this.footExt = 1;
      this.footAnchor = sm(f, 0.5, 0.65);
      this.lurch = 0;
    } else {
      this.footExt = 1 - 0.65 * sm(f, 0.65, 1);
      this.footAnchor = 1 - sm(f, 0.92, 1);
      this.lurch = Math.sin(Math.PI * sm(f, 0.65, 1));
    }
    // the pull: the shell follows the foot in (front end first: the model's -X)
    const pulled = f >= 0.65 ? Math.max(0, was - this.footExt) * reach : 0;
    if (pulled > 0) {
      this.hd += this.turn * (pulled / reach);
      const fx = -Math.cos(this.hd), fz = Math.sin(this.hd);
      p.x += fx * pulled;
      p.z += fz * pulled;
      this.vel.set(fx, 0, fz).multiplyScalar(pulled / Math.max(dt, 1e-3));
      // ran into the glass: it turns about over the next strokes
      const m = this.wallMargin;
      if (Math.abs(p.x) > TANK.w / 2 - m - 0.05 || Math.abs(p.z) > TANK.d / 2 - m - 0.05) this.turn = 0.8 * Math.sign(this.turn || 1);
    }
  }

  /** where its pearl is in the tank (for effects) */
  pearlAt(out = _t) {
    return this.shell.pearlWorld(out);
  }
}
