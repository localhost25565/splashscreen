// Pearl shellfish: the Akoya pearl oyster and the freshwater mussels. They behave as the real animals do:
//   - The oyster stays where it settles, anchored by its byssus; a mussel lies dug in and now and then ploughs slowly
//     along on its hidden foot, front end first, turning a little as it goes (more often at night).
//   - They gape to filter the water, and snap shut at a knock on the glass nearby, a fright or a tap on the shell,
//     opening again only slowly. Now and then they clap shut for a moment on their own (clearing their gills), and a
//     stressed or ill one stays mostly closed (the model reads uClamp).
//   - A grown, healthy one grows a pearl (see config/pearls.ts): it starts by itself, grows faster the better it's kept
//     (not at all while sick), and the care it gets the whole time sets the pearl's luster. A ready pearl shows in the
//     gape and catches the light; tap the shell while it's open to harvest it (see harvest()). Left in, it keeps
//     growing a little bigger.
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
  /** dropped in from the top: sinking to the gravel */
  private sinking = false;
  /** what the model was last told about the pearl (so it's only told on a change) */
  private shown = "";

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
    this.sinking = this.pos.y > TANK.sand + 0.5;
    // lying with its open side (or a mussel's flank) toward the front glass, more or less
    this.hd = (Math.random() - 0.5) * 1.2 + (this.moves && Math.random() < 0.3 ? Math.PI : 0);
    keepInTank(this.pos, this.pos.y, this.wallMargin);
    this.model.root.quaternion.setFromAxisAngle(_up, this.hd);
  }

  override get rideable() {
    return false;
  }

  override toSave(): FishSave {
    return {
      ...super.toSave(),
      ...(this.pearl ? { pearl: { t: +this.pearl.t.toFixed(4), q: +this.pearl.q.toFixed(3), c: this.pearl.c, sh: this.pearl.sh } } : {}),
      ...(this.pearlRest > 0 ? { pearlRest: Math.round(this.pearlRest) } : {}),
    };
  }

  // ------------------------------------------------------------ frights: it snaps shut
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
    if (this.clapT < 0.8) return 0.85; // a brief clap
    return Math.min(0.8, 0.6 * this.stress);
  }

  // ------------------------------------------------------------ pearls
  /** 0..1 how well it's being kept: happy, healthy and fed */
  private get care() {
    return MathUtils.clamp((this.happiness - 30) / 60, 0, 1) * 0.6 + MathUtils.clamp(this.health / 100, 0, 1) * 0.25 + MathUtils.clamp(this.hunger / 60, 0, 1) * 0.15;
  }

  /** the pearl's size in the model, a share of the shell's length (drawn a little big, so a small one still shows) */
  private pearlSize(g: PearlGrowth) {
    const p = this.def.pearls!;
    const over = MathUtils.clamp(g.t - 1, 0, PEARL_OVERGROW) / PEARL_OVERGROW;
    const mm = ((p.mm[0] + p.mm[1]) / 2) * (1 + 0.2 * over) * MathUtils.clamp(g.t, 0.3, 1);
    return Math.max(0.036, (mm / 2 / (grownCm(this.def.id, 0, null) * 10)) * 1.2);
  }

  private growPearl(dt: number) {
    const p = this.def.pearls;
    if (!p || this.dead || this.grow < 1) return;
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
        this.turn = (Math.random() - 0.5) * 0.02;
      }
      if (this.plowT > 0) {
        // ploughing on its foot: front end first (the model's -X), in little pushes
        this.plowT -= dt;
        if (this.shutT > 0) this.plowT = 0; // startled: it stops and clams up
        const push = 0.6 + 0.4 * Math.sin(w.time * 1.3 + this.seed);
        const v = this.def.crawl!.speed * push * this.computeVigor(w.temp, w.oxygen);
        this.hd += this.turn * dt * 10;
        this.vel.set(-Math.cos(this.hd) * v, 0, Math.sin(this.hd) * v);
        p.addScaledVector(this.vel, dt);
        // ran into the glass: it turns about over the next while
        const m = this.wallMargin;
        if (Math.abs(p.x) > TANK.w / 2 - m - 0.05 || Math.abs(p.z) > TANK.d / 2 - m - 0.05) this.turn = 0.08 * Math.sign(this.turn || 1);
      }
    }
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
    keepInTank(p, floor, this.wallMargin);
    p.y = w.floorAt(p.x, p.z) + 0.01;
    // a mussel rocks a little as it ploughs
    const rock = this.plowT > 0 ? Math.sin(w.time * 1.3 + this.seed) * 0.04 : 0;
    this.model.root.quaternion.setFromAxisAngle(_up, this.hd);
    this.model.root.rotateX(rock);
  }

  /** where its pearl is in the tank (for effects) */
  pearlAt(out = _t) {
    return this.shell.pearlWorld(out);
  }
}
