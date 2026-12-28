// Egg clutches in the tank: where they were laid, how far along they are, how many are left. Tank mates nibble at
// them (Fish.eggRaid), guarding parents chase them off, and game/tankLife.ts hatches them. Eggs that never hatch
// here (a nerite's) wear away on their own after a while, and the Clean tool scrubs any clutch off.
import { floorHeight } from "#scene/ground";
import { Camera, Group, Vector3 } from "three";
import { SPECIES, type EggDef, type SpeciesId } from "#config";
import { buildEggs, disposeEggs, showEggs, type EggModel } from "#models/eggs";

export interface EggSave {
  /** species */
  s: SpeciesId;
  /** the mother's and the father's looks (the young mix them) */
  m: string;
  d: string;
  /** the parents (they guard the eggs, and leave them alone) */
  mi?: number;
  di?: number;
  x: number;
  y: number;
  z: number;
  /** the way out of the surface they're stuck to */
  nx: number;
  ny: number;
  nz: number;
  /** 0..1 of the way to hatching (or, for eggs that never hatch, to wearing away) */
  t: number;
  /** eggs left */
  n: number;
  /** eggs laid (the model keeps its layout) */
  n0: number;
  /** layout seed */
  k: number;
}

export interface Clutch extends EggSave {
  model: EggModel;
  def: EggDef;
  readonly pos: Vector3;
  /** where a guarding parent hovers (just off the eggs) */
  guard?: Vector3;
}

/** seconds eggs that never hatch take to wear away */
const DUD_LIFE = 900;

const _v = new Vector3();

export class EggSystem {
  readonly group = new Group();
  readonly list: Clutch[] = [];

  get count() {
    return this.list.length;
  }

  /** lay a clutch (or bring a saved one back) */
  add(s: EggSave): Clutch | null {
    const def = SPECIES[s.s]?.breeds?.eggs;
    if (!def) return null;
    const normal = new Vector3(s.nx, s.ny, s.nz);
    if (normal.lengthSq() < 1e-6) normal.set(0, 1, 0);
    normal.normalize();
    const model = buildEggs(def, s.n0, s.k, normal);
    model.root.position.set(s.x, s.y, s.z);
    this.group.add(model.root);
    const c: Clutch = { ...s, model, def, pos: model.root.position };
    showEggs(model, c.n, c.t);
    this.list.push(c);
    return c;
  }

  /**
   * Eggs develop. Returns the clutches that hatched this tick (the caller brings out the young and removes them);
   * eggs that never hatch fade and go on their own.
   */
  update(dt: number, live: boolean): Clutch[] {
    const out: Clutch[] = [];
    for (const c of [...this.list]) {
      if (live) c.t = Math.min(1, c.t + dt / (c.def.dud ? DUD_LIFE : c.def.hatch));
      if (c.def.dud) {
        showEggs(c.model, c.n, 0, Math.min(1, (1 - c.t) * 6));
        if (c.t >= 1) this.remove(c);
      } else {
        showEggs(c.model, c.n, c.t);
        if (c.t >= 1) out.push(c);
      }
      // a bubble nest rides the little waves at the top
      if (c.model.bubbles) c.model.bubbles.position.y = Math.sin(performance.now() / 900 + c.k) * 0.006;
    }
    return out;
  }

  /** the ground changed shape (by a little at a time): clutches lying on it go with it, and none ends up buried */
  settle() {
    for (const c of this.list) {
      const floor = floorHeight(c.pos.x, c.pos.z);
      if (c.pos.y < floor || (c.ny > 0.7 && c.pos.y - floor < 0.25)) c.y = c.pos.y = floor + 0.01;
    }
  }

  /** one egg eaten; the clutch goes when none are left */
  eatOne(c: Clutch) {
    c.n--;
    if (c.n <= 0) this.remove(c);
    else showEggs(c.model, c.n, c.t);
  }

  /** the nearest clutch with eggs worth eating (not a pet's own: `parent` leaves its eggs alone), or null */
  nearest(p: Vector3, maxD: number, parent?: number): Clutch | null {
    let best: Clutch | null = null, bd = maxD * maxD;
    for (const c of this.list) {
      if (c.def.dud || c.def.site === "aboveWater" || c.def.site === "deck" || c.mi === parent || c.di === parent) continue;
      const d2 = c.pos.distanceToSquared(p);
      if (d2 < bd) { bd = d2; best = c; }
    }
    return best;
  }

  remove(c: Clutch) {
    const i = this.list.indexOf(c);
    if (i >= 0) this.list.splice(i, 1);
    disposeEggs(c.model);
  }

  /** scrub off clutches under a screen point; returns how many */
  scrub(px: number, py: number, radius: number, camera: Camera, w: number, h: number) {
    let n = 0;
    for (const c of [...this.list]) {
      _v.copy(c.pos).project(camera);
      const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h;
      const rr = radius + 22;
      if ((sx - px) ** 2 + (sy - py) ** 2 < rr * rr) {
        this.remove(c);
        n++;
      }
    }
    return n;
  }

  toSave(): EggSave[] {
    return this.list.map((c) => ({
      s: c.s, m: c.m, d: c.d,
      ...(c.mi !== undefined ? { mi: c.mi } : {}),
      ...(c.di !== undefined ? { di: c.di } : {}),
      x: +c.x.toFixed(3), y: +c.y.toFixed(3), z: +c.z.toFixed(3),
      nx: +c.nx.toFixed(3), ny: +c.ny.toFixed(3), nz: +c.nz.toFixed(3),
      t: +c.t.toFixed(4), n: c.n, n0: c.n0, k: c.k,
    }));
  }

  clear() {
    for (const c of [...this.list]) this.remove(c);
  }
}
