// The tank on screen: its saved state and water, the pets in it, and the systems that live in its water (plants,
// decor and gear; food; bubbles; surface ripples; silt; algae and waste; empty shells). main.ts builds it once and
// reloads it in place when switching tanks; the other game modules work on it.
import { listedPets } from "#systems/listed";
import { bowlRadius, catalogById, itemWater, keepInTank, setTankWater, TANK, type WaterKind } from "#config";
import { ECO, plantsWanted } from "#config/ecosystem";
import { createPet, type Pet } from "#entities/pets";
import type { FishSave, GameState } from "#save";
import { bedMaterial, floorSlope, glassFloor, surfaceMaterial } from "#scene/ground";
import { layerDef } from "#scene/look";
import { Shown } from "#scene/shown";
import { castShadows, floorHeight } from "#scene/stage";
import { AntSystem } from "#systems/ants";
import { CrewSystem } from "#systems/crew";
import { CleaningSystem, ROT } from "#systems/cleaning";
import type { EnvInputs, Environment } from "#systems/environment";
import { ItemSystem } from "#systems/items";
import { BubbleSystem, FoodSystem } from "#systems/particles";
import { SiltSystem } from "#systems/silt";
import { Trails } from "#systems/trails";
import { RippleSystem } from "#systems/ripples";
import { ShellSystem } from "#systems/shells";
import { EggSystem } from "#systems/eggs";
import { BurrowSystem } from "#systems/burrows";
import { MoltSystem } from "#systems/molts";
import { sound } from "#audio";

/** what holds a burrow: gravel and pebbles fall in */
const HOLDS = ["soil", "sand", "black", "white", "aqua"];
/** the ground a crab needs under it to dig */
const THICK = 0.45;

/** a dead shrimp: the seconds its remains keep fouling the water, and the cleanliness lost at once */
const SHRIMP_DECAY = 120, SHRIMP_HIT = 6;

export type PlantStats = ReturnType<Environment["plantO2"]>;

export class Tank {
  /** the living pets */
  readonly fish: Pet[] = [];
  /** pets that died of neglect: floating until the player taps them away (not part of the living tank) */
  readonly corpses: Pet[] = [];
  /** the pets to show: all of the above, and those that climbed out (game/escapees.ts). A pet leaves it when it is disposed of */
  readonly shown = new Shown<Pet>();
  readonly items: ItemSystem;
  readonly food: FoodSystem;
  readonly bubbles: BubbleSystem;
  readonly silt: SiltSystem;
  readonly ripples: RippleSystem;
  /** what snails leave behind them (only what you see) */
  readonly trails = new Trails();
  readonly cleaning: CleaningSystem;
  /** empty shells left by snails that died: scrub them up like waste */
  readonly shells: ShellSystem;
  /** the burrows crabs dig on land */
  readonly burrows: BurrowSystem;
  /** the shells shrimp have molted out of */
  readonly molts = new MoltSystem();
  /** clutches of eggs laid in the tank (game/tankLife.ts hatches them) */
  readonly crew: CrewSystem;
  readonly eggs: EggSystem;
  readonly ants: AntSystem;
  /** the plants' (and corals') oxygen and counts, cached: refreshPlants() whenever the items change */
  plants: PlantStats;
  /** the water kind the scene was last set up for (syncWater notices when salt mix or a water change turns it) */
  private water: WaterKind;
  private lastPop = 0;
  private readonly envIn: EnvInputs = { bioload: 0, fishCount: 0, plantO2: 0, plantCount: 0, wasteCount: 0, rottingFood: 0, deadFish: 0, surfaceCover: 0, reefO2: 0, wetShare: 0, plantFeed: 0, airLoad: 0, cleaners: 0, colonies: false };

  constructor(readonly state: GameState, readonly env: Environment) {
    setTankWater(env.water); // before the gear is set up: salt-water gear only works in a salty tank
    this.water = env.water;
    const items = (this.items = new ItemSystem(state));
    const food = (this.food = new FoodSystem());
    const bubbles = (this.bubbles = new BubbleSystem());
    const silt = (this.silt = new SiltSystem());
    const ripples = (this.ripples = new RippleSystem());
    ripples.field.solid = () => items.throughWater();
    items.onStanding = () => ripples.field.reset();
    // a bubble reaching the top leaves a faint ring and the odd tiny pop
    bubbles.onSurface = (x, z, r) => {
      const now = performance.now();
      if (now - this.lastPop < 140 || Math.random() > (r > 0.09 ? 0.9 : 0.18)) return;
      this.lastPop = now;
      ripples.emit(x, z, 0.16 + r * 2.4, 0.2);
      sound.pop(r);
    };
    const cleaning = (this.cleaning = new CleaningSystem());
    const shells = (this.shells = new ShellSystem());
    const eggs = (this.eggs = new EggSystem());
    const crew = (this.crew = new CrewSystem(state, items, cleaning));
    const ants = (this.ants = new AntSystem(state, items, food));
    this.burrows = new BurrowSystem({
      floor: floorHeight,
      slope: floorSlope,
      level: () => TANK.level,
      room: () => ({ x: TANK.round ? bowlRadius(TANK.level) : TANK.w / 2, z: TANK.d / 2, round: TANK.round }),
      mud(x, z) {
        const m = surfaceMaterial(x, z, bedMaterial(state.look.substrate));
        return HOLDS.includes(m) && floorHeight(x, z) - glassFloor() > THICK ? layerDef(m).skirtBottom : null;
      },
      bare(x, z, r) {
        for (let i = 0; i < 9; i++) {
          const a = (i * Math.PI) / 4, k = i < 8 ? r : 0, px = x + Math.sin(a) * k, pz = z + Math.cos(a) * k;
          if (items.landAt(px, pz) - floorHeight(px, pz) > 0.015) return false;
        }
        const door = ants.door;
        if (door && Math.hypot(door.x - x, door.z - z) < r + 0.3) return false;
        return !items.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r) && !state.items.some((it) => Math.hypot(it.x - x, it.z - z) < r + 0.05);
      },
    });
    food.onRot = (x, z) => cleaning.addWaste(x, floorHeight(x, z) + 0.05, z, ROT);
    this.plants = env.plantO2(state.items);
  }

  /** put a pet in the tank (a dead one floats with the corpses) */
  spawn(s: FishSave): Pet {
    const f = createPet(s);
    f.lock(listedPets(this.state.mpDone).has(s));
    (f.dead ? this.corpses : this.fish).push(f);
    this.show(f);
    return f;
  }

  /** let a pet be seen, until it is disposed of */
  show(f: Pet) {
    castShadows(f.model.root);
    f.onGone = () => this.shown.remove(f);
    this.shown.add(f);
  }

  /** a random spot in the open water */
  somewhere(): { x: number; y: number; z: number } {
    const y = TANK.sand + (TANK.level - TANK.sand) * (0.3 + Math.random() * 0.5);
    const at = keepInTank({ x: (Math.random() - 0.5) * TANK.w, z: (Math.random() - 0.5) * TANK.d }, y, TANK.margin);
    return { x: at.x, y, z: at.z };
  }

  refreshPlants() {
    this.plants = this.env.plantO2(this.state.items);
  }

  /** what the water simulation needs to know about the tank this tick (one object, reused) */
  envInputs(): EnvInputs {
    const { envIn, plants } = this;
    let b = 0, air = 0, tidy = 0;
    for (const f of this.fish) {
      b += f.bioload;
      if (f.onLand) air += f.bioload;
      tidy += (f.def.crawl?.tidy ?? 0) * (0.4 + 0.6 * f.grow);
    }
    this.grazers = tidy;
    envIn.airLoad = air;
    envIn.plantFeed = plants.feed;
    envIn.cleaners = tidy + this.crew.appetite();
    envIn.colonies = !!this.crew.appetite() || !!this.ants.kind;
    envIn.bioload = b;
    envIn.fishCount = this.fish.length;
    envIn.plantO2 = plants.o2;
    envIn.plantCount = plants.count;
    envIn.wetShare = this.items.shares().water;
    envIn.reefO2 = plants.reefO2;
    envIn.surfaceCover = this.items.surfaceCover();
    envIn.wasteCount = this.cleaning.waste + this.shells.count * 2; // a shell fouls the water like a couple of poops
    envIn.rottingFood = this.food.settledCount();
    envIn.deadFish = this.corpses.length + (this.state.env.decay?.length ?? 0); // shrimp breaking down count like a floating corpse
    return envIn;
  }

  /** what the snails, shrimp and crabs pick over together (their `tidy`) */
  private grazers = 0;
  private rotClock = 0;
  /** droppings under water rot away among the plants' roots, faster where snails and shrimp pick them over, and what is
   *  left of them is plant food (those on dry land are the cleanup crew's) */
  breakDown(dt: number) {
    if ((this.rotClock += dt) < 1) return;
    const step = this.rotClock, e = this.state.env;
    this.rotClock = 0;
    const roots = Math.min(1.5, this.plants.feed / plantsWanted());
    const gone = this.cleaning.rot((roots * ECO.rotByRoots + this.grazers * ECO.rotByGrazers) * step);
    if (gone) e.nutrients = Math.min(100, (e.nutrients ?? ECO.nutrients) + gone * this.env.dilution(this.plants.count));
  }

  /** Share of new algae that is brown diatoms: overfeeding (food rotting on the gravel) pushes it up, too much light for the plants pushes green up */
  brownShare(plants = this.plants.count) {
    const green = 0.25 + this.env.lightExcess(this.state.time, plants) * 0.9;
    const brown = 0.25 + this.food.settledCount() * 0.35;
    return brown / (green + brown);
  }

  /** A snail died: its soft body is gone and the empty shell sinks to the gravel (`settle`: it is lying there already). */
  dropShell(f: Pet, settle = false) {
    const k = f.model.root.scale.x;
    if (settle) this.shells.load({ s: f.def.id, v: f.variant, x: f.pos.x, z: f.pos.z, k, r: Math.random() * 6.28 });
    else this.shells.add(f.def.id, f.variant, f.pos.x, f.pos.y + 0.1, f.pos.z, k);
    f.dispose();
  }

  /** A shrimp died: it vanishes in a puff, and its remains foul the water for a while (so algae spreads). */
  shrimpGone(f: Pet) {
    for (let i = 0; i < 6; i++) this.bubbles.emit(f.pos.x, f.pos.y + 0.05, f.pos.z, 0.01, 0.12, 0.4);
    f.dispose();
    this.state.env.cleanliness = Math.max(0, this.state.env.cleanliness - SHRIMP_HIT);
    (this.state.env.decay ??= []).push(SHRIMP_DECAY);
  }

  /** dead shrimps' remains break down, unseen */
  decayRemains(dt: number) {
    const decay = this.state.env.decay;
    if (decay?.length) {
      for (let i = decay.length - 1; i >= 0; i--) if ((decay[i] -= dt) <= 0) decay.splice(i, 1);
    }
  }

  /**
   * The water turned another kind since the scene was set up (salt mix went in, or water changes took it out):
   * salt-water gear sets up or packs away and plants of the other water stop counting. Returns the new kind, and
   * whether any plant is now in the wrong water; null when nothing changed.
   */
  syncWater(): { water: WaterKind; wilt: boolean } | null {
    const w = this.env.water;
    if (w === this.water) return null;
    this.water = w;
    setTankWater(w);
    this.items.rebuildGear();
    this.refreshPlants();
    const wilt = this.state.items.some((it) => catalogById(it.id).kind === "plant" && itemWater(catalogById(it.id)) !== w);
    return { water: w, wilt };
  }

  /** set the scene up for the water the (newly loaded) tank holds */
  resetWater() {
    setTankWater(this.env.water);
    this.water = this.env.water;
  }

  /** the ground changed shape (scene/ground.ts): move what lies on it */
  settle() {
    this.items.settle();
    this.food.settle();
    this.cleaning.settle();
    this.shells.settle();
    this.burrows.settle();
    this.eggs.settle();
  }

  /** the active tank's pets, waste, shells, food and algae from the save, as a page load builds them */
  load() {
    const { state, cleaning, food } = this;
    for (const s of state.fish) this.spawn(s);
    const w = state.env.waste;
    for (let i = 0; i + 1 < w.length; i += 2) cleaning.addWaste(w[i], floorHeight(w[i], w[i + 1]) + 0.03, w[i + 1], state.env.wasteK?.[i / 2] ?? 1);
    for (const sh of state.env.shells ?? []) this.shells.load(sh);
    this.burrows.load(state.env.burrows ?? []);
    for (const c of state.env.eggs ?? []) this.eggs.add(c);
    // food survives a reload; after a real break (a minute or more) it has all sunk, and some will have rotted into waste
    const away = state.paused ? 0 : Math.max(0, (Date.now() - state.savedAt) / 1000);
    food.load(state.env.food ?? [], away >= 60 ? away : 0);
    // older saves: a snail that died floats like a fish; leave its shell on the gravel instead (a dead shrimp is long gone)
    for (const f of [...this.corpses]) if (f.remains !== "corpse") {
      this.corpses.splice(this.corpses.indexOf(f), 1);
      if (f.remains === "shell") this.dropShell(f, true);
      else f.dispose();
    }
    // saved algae comes back exactly as it was; syncAlgae only tops up what the water has grown while away
    cleaning.load(state.env.algae ?? []);
    cleaning.syncAlgae(state.env.cleanliness, this.brownShare(this.env.plantO2(state.items).count));
    this.refreshPlants();
  }

  /** take everything that lives in the water out of the scene (before loading another tank into it) */
  clear() {
    for (const f of this.fish) f.dispose();
    for (const f of this.corpses) f.dispose();
    this.fish.length = this.corpses.length = 0;
    this.trails.reset();
    this.molts.clear();
    this.burrows.clear();
    this.food.clear();
    this.bubbles.clear();
    this.silt.clear();
    this.cleaning.clear();
    this.shells.clear();
    this.eggs.clear();
    this.crew.clear();
    this.ants.clear();
  }

  /** write the live pets, waste, algae, shells and food back into the state, ready to save */
  pack() {
    const { state, cleaning } = this;
    state.fish = [...this.fish, ...this.corpses].map((f) => f.toSave());
    state.env.waste = cleaning.wastePositions();
    state.env.wasteK = cleaning.wasteSizes();
    state.env.algae = cleaning.toSave();
    state.env.shells = this.shells.toSave();
    state.env.burrows = this.burrows.toSave();
    state.env.eggs = this.eggs.toSave();
    state.env.food = this.food.toSave();
  }
}
