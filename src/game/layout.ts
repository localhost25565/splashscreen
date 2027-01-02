// What the player did to the tank's layout with the Landscape and Decorate tools, step by step, to undo and redo it.
//
// A step holds what changed, not a picture of the whole tank, and undoing it changes only that back. So whatever went on
// meanwhile stays: plants keep what they grew, pets, water readings, nests and the clock are left alone, and what was
// bought since is still there. Soil, stored pieces and cuttings move back between the tank and the stock with each step, so
// nothing is made or lost. Where the world no longer allows a step (no room, the plant died), that step is dropped and the
// player is told; the stock stays as it is.
//
// Kept for the tank on screen only, and never saved: another tank, a bigger one or a reload starts afresh.
import { catalogById } from "#config";
import { putInStorage, setStock, stockOf, takeFromStorage, type GameState, type GearSpot, type ItemSave } from "#save";
import { applyGround, copyGround, groundSince, MATERIALS, type GroundChange, type GroundCopy, type Material } from "#scene/ground";
import { isAway, setAway, type GearKey } from "#systems/gearAway";
import { ItemSystem, type Pose } from "#systems/items";
import { PLANT_FULL } from "#systems/plants";

/** how many steps are remembered */
const LIMIT = 100;

type Spot = GearSpot;
type Step = { name: string } & (
  | { kind: "ground"; change: GroundChange; stock: [Material, number][] }
  | { kind: "level"; from?: number; to?: number }
  | { kind: "pose"; uid: number; from: Pose; to: Pose; under: number[]; over: number[] }
  /** a piece went out of the tank (`out`) or came into it; `it`: as it was when it was last taken out */
  | { kind: "piece"; out: boolean; it: ItemSave; dead: boolean; order: number[]; /** the size it is remembered at in the storage (a cutting has none) */ kept?: number; cutting: boolean }
  | { kind: "trim"; uid: number; from: number; to: number; cuttings: number }
  | { kind: "gear"; key: string; from?: Spot; to: Spot }
  | { kind: "away"; key: GearKey }
);

/** the ground and the stock as a stroke of the brush began */
export interface GroundWas {
  ground: GroundCopy;
  stock: number[];
}
/** how a piece stood before it is moved or turned */
export interface PoseWas {
  it: ItemSave;
  pose: Pose;
  order: number[];
}

export interface LayoutHost {
  state: GameState;
  items: ItemSystem;
  /** why a piece can't go into the tank now ("No Room"), or null; `stood`: it stood in this tank before */
  placeBlock(id: string, stood: boolean): string | null;
  /** fit the tank to what a step changed */
  refit(what: "ground" | "water" | "gear" | "pieces"): void;
  /** there is something else to undo or redo */
  changed(): void;
}

/** a step wasn't possible any more: what to tell the player */
class Blocked {
  constructor(readonly why: string) {}
}

export class Layout {
  private done: Step[] = [];
  private undone: Step[] = [];

  constructor(private readonly host: LayoutHost) {}

  /** what the next undo and redo would do ("Dig", "Move"), or null */
  get next(): { undo: string | null; redo: string | null } {
    return { undo: this.done.at(-1)?.name ?? null, redo: this.undone.at(-1)?.name ?? null };
  }

  clear() {
    this.done = [];
    this.undone = [];
    this.host.changed();
  }

  private add(step: Step) {
    this.done.push(step);
    if (this.done.length > LIMIT) this.done.shift();
    this.undone = [];
    this.host.changed();
  }

  // ------------------------------------------------------------ what the tools report
  groundWas(): GroundWas {
    return { ground: copyGround(), stock: MATERIALS.map((m) => stockOf(this.host.state, m)) };
  }
  /** a stroke of the brush is over */
  shaped(name: string, was: GroundWas) {
    const change = groundSince(was.ground);
    if (!change.length) return;
    const stock = MATERIALS.map((m, i): [Material, number] => [m, stockOf(this.host.state, m) - was.stock[i]]);
    this.add({ kind: "ground", name, change, stock: stock.filter(([, n]) => n) });
  }

  /** the water level was set; `from`: the saved level before */
  leveled(from: number | undefined) {
    const to = this.host.state.env.level;
    if ((from ?? 1) !== (to ?? 1)) this.add({ kind: "level", name: "Water Level", from, to });
  }

  poseWas(it: ItemSave): PoseWas {
    return { it, pose: ItemSystem.poseOf(it), order: this.host.items.order() };
  }
  /** a piece was moved, turned, tipped or sunk */
  posed(name: string, was: PoseWas) {
    const to = ItemSystem.poseOf(was.it), from = was.pose, over = this.host.items.order();
    // (a touch that only picked it up may have rounded its place)
    if (near(from, to) && over.every((u, i) => u === was.order[i])) return;
    this.add({ kind: "pose", name, uid: was.it.uid, from, to, under: was.order, over });
  }

  /** put a piece away in the storage (a dead plant is thrown away) */
  store(it: ItemSave) {
    const step: Step & { kind: "piece" } = { kind: "piece", name: it.dead ? "Clear Away" : "Store", out: true, it, dead: !!it.dead, order: [], cutting: false };
    this.takeOut(step, it);
    this.add(step);
  }

  /** put a stored piece in the tank */
  place(id: string): ItemSave {
    const { state, items } = this.host;
    const size = takeFromStorage(state, id), it = items.add(id, size);
    this.add({ kind: "piece", name: "Place", out: false, it: { ...it }, dead: false, order: [], cutting: size === undefined && catalogById(id).kind === "plant" });
    return it;
  }

  /** cut a plant back (to size `to`); its cuttings go into the storage. Returns how many, or null if it is too small */
  trim(it: ItemSave, to?: number): number | null {
    const from = it.size ?? 1, n = this.host.items.trim(it, to);
    if (n === null) return null;
    this.stow(it.id, n);
    this.add({ kind: "trim", name: catalogById(it.id).trim ?? "Trim", uid: it.uid, from, to: it.size!, cuttings: n });
    return n;
  }

  /** a piece of gear was dragged or turned; `from`: its saved spot before */
  gearMoved(key: string, from: Spot | undefined, to: Spot, name = "Move") {
    this.add({ kind: "gear", name, key, from, to: { ...to } });
  }

  /** take a piece of gear out of the tank and turn it off */
  turnOff(key: GearKey) {
    setAway(this.host.state.env, key, true);
    this.host.refit("gear");
    this.add({ kind: "away", name: "Turn Off", key });
  }

  // ------------------------------------------------------------ back and forth
  /** undo the last step, or redo the last one undone. Returns what to tell the player when it couldn't be done, else null */
  step(back: boolean): string | null {
    const from = back ? this.done : this.undone, to = back ? this.undone : this.done;
    let why: string | null = null;
    // (a step that no longer changes anything, like moving a plant that has been eaten, is passed over)
    for (let s = from.pop(); s; s = from.pop()) {
      const r = this.apply(s, back);
      if (r === false) continue;
      if (r === true) to.push(s);
      else why = r.why;
      break;
    }
    this.host.changed();
    return why;
  }

  private find(uid: number) {
    return this.host.state.items.find((i) => i.uid === uid);
  }

  /** true: done; false: there was nothing to do */
  private apply(s: Step, back: boolean): boolean | Blocked {
    const { state, items, refit } = this.host;
    switch (s.kind) {
      case "ground": {
        const now = s.stock.map(([m, n]) => [m, stockOf(state, m) + (back ? -n : n)] as const);
        if (now.some(([, n]) => n < -0.0005)) {
          // (can't happen while only these steps use the stock; the older ones would not fit this ground either)
          this.done = [];
          this.undone = [];
          return new Blocked("That soil has been used since.");
        }
        for (const [m, n] of now) setStock(state, m, n);
        applyGround(s.change, back ? "from" : "to");
        refit("ground");
        return true;
      }
      case "level": {
        const to = back ? s.from : s.to;
        if (to === undefined) delete state.env.level;
        else state.env.level = to;
        refit("water");
        return true;
      }
      case "pose": {
        const it = this.find(s.uid);
        if (!it) return false;
        items.repose(it, back ? s.from : s.to, back ? s.under : s.over);
        refit("pieces");
        return true;
      }
      case "piece":
        return s.out === back ? this.bringBack(s) : this.takeOutAgain(s);
      case "trim": {
        const it = this.find(s.uid);
        if (!it) return false;
        const c = catalogById(it.id);
        if (it.dead) return new Blocked(`The ${c.name} has died since.`);
        if (back) {
          if ((state.storage?.[it.id] ?? 0) < s.cuttings) return new Blocked("Those cuttings have been used since.");
          this.stow(it.id, -s.cuttings);
          // (what it has grown since the cut stays)
          const size = it.size ?? 1;
          items.resize(it, size === s.to ? s.from : Math.min(Math.max(s.from, PLANT_FULL), s.from + Math.max(0, size - s.to)));
        } else {
          const from = it.size ?? 1, n = items.trim(it, s.to);
          if (n === null) return false;
          this.stow(it.id, n);
          Object.assign(s, { from, to: it.size!, cuttings: n });
        }
        refit("pieces");
        return true;
      }
      case "gear": {
        const to = back ? s.from : s.to;
        if (to) (state.gearPos ??= {})[s.key] = { ...to };
        else delete state.gearPos?.[s.key];
        refit("gear");
        return true;
      }
      case "away":
        if (isAway(state.env, s.key) !== back) return false; // (switched in Habitat → Equipment since)
        setAway(state.env, s.key, !back);
        refit("gear");
        return true;
    }
  }

  /** put `n` cuttings into the storage, or take them out */
  private stow(id: string, n: number) {
    if (!n) return;
    const store = (this.host.state.storage ??= {}), left = (store[id] ?? 0) + n;
    if (left > 0) store[id] = left;
    else delete store[id];
  }

  /** out of the tank and into the storage */
  private takeOut(s: Step & { kind: "piece" }, it: ItemSave) {
    const { state, items } = this.host;
    s.order = items.order();
    // (a cutting that hasn't grown is still a cutting)
    s.cutting &&= it.size === s.it.size;
    s.it = { ...it };
    delete s.kept;
    items.remove(it.uid);
    if (s.dead) return;
    if (s.cutting) this.stow(it.id, 1);
    else {
      putInStorage(state, it);
      if (catalogById(it.id).kind === "plant") s.kept = it.size ?? 1;
    }
  }

  private takeOutAgain(s: Step & { kind: "piece" }): boolean | Blocked {
    const it = this.find(s.it.uid);
    if (!it) return false;
    if (it.dead && !s.dead) return new Blocked(`The ${catalogById(it.id).name} has died since. You can clear it away.`);
    this.takeOut(s, it);
    this.host.refit("pieces");
    return true;
  }

  private bringBack(s: Step & { kind: "piece" }): boolean | Blocked {
    const { state, items, placeBlock, refit } = this.host, { id } = s.it, name = catalogById(id).name;
    if (this.find(s.it.uid)) return false;
    if (!s.dead && !state.storage?.[id]) return new Blocked(`Your stored ${name} has been used since.`);
    const block = placeBlock(id, true);
    if (block) return new Blocked(block === "No Room" ? `There's no room for the ${name} now.${s.dead ? "" : " It stays in storage."}` : `The ${name} can't go back in now (${block}). It stays in storage.`);
    if (!s.dead) {
      this.stow(id, -1);
      const sizes = state.storedSizes?.[id], i = s.kept === undefined ? -1 : (sizes?.lastIndexOf(s.kept) ?? -1);
      if (i >= 0) sizes!.splice(i, 1);
    }
    items.putBack({ ...s.it }, s.order);
    refit("pieces");
    return true;
  }
}

/** two poses that are the same but for rounding */
function near(a: Pose, b: Pose) {
  const turn = Math.abs(a.rot - b.rot) % (Math.PI * 2);
  return Math.abs(a.x - b.x) < 0.006 && Math.abs(a.z - b.z) < 0.006 && Math.min(turn, Math.PI * 2 - turn) < 2e-4 && (a.tx ?? 0) === (b.tx ?? 0) && (a.tz ?? 0) === (b.tz ?? 0) && (a.sink ?? 0) === (b.sink ?? 0) && !a.lie === !b.lie && (a.bend ?? []).join() === (b.bend ?? []).join();
}
