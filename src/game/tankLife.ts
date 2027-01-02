// Life in the tank, tick by tick: what each pet sees of the tank (PetWorld), its needs, eating, health, sickness and
// dying of neglect; babies, assassin snails, predators and cleaners; and duckweed spreading over the surface.
import { LEAVES } from "#config/visibleLife";
import { GROW_RATE, isPlant, PLANT_DIES, PLANT_FULL, PLANT_WARNS, TROUBLE_TEXT, troubleAt, wiltOf } from "#systems/plants";
import { tankFull } from "#config";
import { growthOn, wildFood } from "#config/ecosystem";
import { MathUtils, Vector3, type Camera } from "three";
import { HUNGER_PACE, PAY, pearlMm, pearlTitle, SG_RANGE, SPECIES, TANK, WATER_NAMES, bowlRadius, catalogById, crossLooks, keepInTank, maxItems, maxPets, mixedTank, petHappyTank, randomSeed, sgText, sizeFromSeed, tankOrBigger, tankSize, tankSteps, type EggSite, type FoodType, type SpeciesId, type WaterKind } from "#config";
import type { Bivalve, Pet, PetWorld } from "#entities/pets";
import { collectPearl } from "./pearls";
import type { BaskDeck } from "#entities/pets/world";
import type { Clutch } from "#systems/eggs";
import { sound } from "#audio";
import type { CameraRig } from "#controls/player";
import type { FishSave } from "#save";
import { layerDef, substrateById } from "#scene/look";
import { bedMaterial, surfaceMaterial } from "#scene/ground";
import { isRestTime } from "#systems/daynight";
import type { Hud } from "#ui/hud";
import { rangeText, tempText } from "#ui/temperature";
import type { IconName } from "#ui/icons";
import type { PlayControls } from "#ui/joystick";
import { nameList, unusedName } from "./names";
import type { Tank } from "./tank";

export interface TankLifeHost {
  hud: Hud;
  /** grazing's quiet "+$" floats above the pet, seen through this camera */
  camera: Camera;
  /** the camera rig and controls: the pet the player is swimming as is theirs to steer */
  rig: CameraRig;
  playControls: PlayControls;
  /** another player's tank is on screen: its pets swim, rest and animate, but nothing in it changes, earns or saves */
  visiting(): boolean;
  earn(cents: number, why: string | null, at: Vector3 | null, sx?: number, sy?: number, ic?: IconName): void;
  save(): void;
}

/** seconds between tries at a baby, and at a hunt (assassin snails, crabs and other predators) */
const BREED_EVERY = 25, HUNT_EVERY = 40;
/** seconds a livebearer mother rests after a brood before she can carry another */
/** what the first young of a species are like, when it isn't just "their colors come in" */
const YOUNG_NOTE: Partial<Record<SpeciesId, string>> = {
  vampireCrab: "The babies are tiny copies of their parents, walking from the start. Give them land and hiding places.",
  cherry: "The shrimplets are tiny copies of their parents, each taking one parent's color. Moss and plants keep them safe.",
  crystal: "The shrimplets are tiny copies of their parents. Crystals are fussy: keep the water spotless while they grow.",
  ghost: "The shrimplets are tiny and glass-clear.",
  crayfish: "The babies are tiny copies of their parents, and hide under plants and decor while they grow.",
  dwarf: "They start out as tadpoles, and grow their legs as they grow up.",
  musk: "Hatchlings are tiny, the size of a coin, and grow slowly into their shells.",
  axolotl: "The larvae are tiny, and grow quickly with plenty of food.",
  seahorse: "The babies are tiny copies of their parents, and drift and hide among plants at first.",
};
/** seconds of double-speed growing one bite of fry food gives a baby, and the most it can bank */
/** how far from its shell a pearl shellfish filters food out of the water (world units) */
const FILTER_REACH = 1.3;
const _filterAt = new Vector3();
const FRY_FOOD_SECS = 20, FRY_FOOD_MAX = 90;
const MOTHER_REST = 150;
/** seconds an egg-laying pair rests after spawning before they can spawn again */
const SPAWN_REST = 240;
const _n = new Vector3();
const _sep = new Vector3();
const _alongA = new Vector3();
const _alongB = new Vector3();
/** what breeding takes, in % (the same numbers show in the Breeding card on a pet's profile; see breedInfo) */
const BREED_HAPPY = 65, BREED_FED = 40, BREED_CLEAN = 60, BREED_HEALTH = 60;
/** pest snails multiply below this cleanliness, or with this many leftovers on the gravel */
const PEST_CLEAN = 70, PEST_LEFTOVERS = 6;

/** one thing a pet needs before it breeds, and whether the tank has it now */
export interface BreedCheck {
  ok: boolean;
  text: string;
}
/** where a pet stands with breeding right now (its profile's Breeding card) */
export interface BreedInfo {
  /** what it is busy with (carrying young, eggs waiting to hatch, resting, still growing), or null */
  now: string | null;
  checks: BreedCheck[];
}
/** cleanliness below which the water itself wears pets down */
const FILTHY = 25;

type LandTrouble = "drowning" | "dry" | "arid" | "cold" | "hot";
const LAND_WARNINGS: Record<LandTrouble, (who: string) => string> = {
  drowning: (who) => `${who} can't get out of the water! Lower the water or build land above it. You have a few minutes.`,
  dry: (who) => `${who} has no water to dip into. Raise the water or dig a pool. You have a few minutes.`,
  arid: (who) => `The air is too dry for ${who}. Put the lid on, or add water and plants. You have a few minutes.`,
  cold: (who) => `It's too cold for ${who}. Turn on a heater. You have a few minutes.`,
  hot: (who) => `It's too hot for ${who}. Turn down the heater, or take the lid off for a while. You have a few minutes.`,
};

export class TankLife {
  /** what the pets can see and do in the tank (dt, time, temp, oxygen are set by the frame loop each frame) */
  readonly world: PetWorld;
  /** pets already told about being hungry (so the hint shows once per hungry spell) */
  private readonly hungerHinted = new Set<number>();
  /** species whose first baby has been explained already */
  private readonly hinted = new Set<SpeciesId>();
  /** other one-time explanations already given ("guppy:mated") */
  private readonly hintedLines = new Set<string>();
  private readonly schoolSum = new Map<SpeciesId, { x: number; y: number; z: number; n: number }>();
  private breedTimer = BREED_EVERY;
  private huntTimer = HUNT_EVERY;
  /** algae grazed off since the last little payout */
  private grazeAcc = 0;
  private coverWarned = false;
  /** how long each land pet has been badly off (pet id -> seconds), and the troubles already warned about */
  private readonly landSecs = new Map<number, number>();
  private readonly landWarned = new Set<string>();
  private readonly nib = new Vector3();
  private readonly fwd = new Vector3();
  private readonly mouth = new Vector3();
  private readonly poopAt = new Vector3();

  constructor(private readonly tank: Tank, private readonly host: TankLifeHost) {
    for (const id of Object.keys(SPECIES) as SpeciesId[]) this.schoolSum.set(id, { x: 0, y: 0, z: 0, n: 0 });
    const { state, items, food, cleaning, bubbles, ripples, fish } = tank;
    const { hud } = host;
    const schoolSum = this.schoolSum;
    const nib = this.nib;
    this.world = {
      temp: 24,
      oxygen: 80,
      dt: 0,
      time: 0,
      obstacles: items.obstacles,
      floorAt: (x, z) => items.surfaceAt(x, z),
      standAt: (x, z) => items.surfaceAt(x, z, true),
      landAt: (x, z) => items.landAt(x, z) + tank.burrows.over(x, z),
      prey: (p, maxD) => {
        // (springtails and ants alike, whichever it happens to spot)
        const tail = tank.crew.prey(p, maxD), ant = tank.ants.prey(p, maxD);
        return tail && ant ? (Math.random() < 0.5 ? tail : ant) : tail ?? ant;
      },
      // (on a visit the frogs only look as if they hunt)
      catchPrey: (prey) => !host.visiting() && (tank.crew.eaten(prey) || tank.ants.eaten(prey)),
      perch: (p, out) => items.perch(p, out),
      breederBox: (out) => items.breederBox(out),
      nearestFood: (p, out, diet, young) => food.nearest(p, out, 7, false, diet, young),
      schoolCenter(species, out) {
        const s = schoolSum.get(species)!;
        if (s.n) out.set(s.x / s.n, s.y / s.n, s.z / s.n);
        return s.n;
      },
      nearestSettled: (p, out) => food.nearest(p, out, 6, true),
      algaeNear: (p, out, wall) => cleaning.nearestAlgaeOn(p, out, wall),
      graze: (p, r) => {
        if (!cleaning.eatAlgae(p, r)) return false;
        state.env.cleanliness = Math.min(100, state.env.cleanliness + cleaning.cleanPerAlgae);
        this.earnGrazed(p);
        return true;
      },
      pickSpot: (out, on) => items.pickSpot(out, on, this.world.time),
      pickSpotBy: (uid, p, out) => items.pickSpotBy(uid, p, out, this.world.time),
      pickStep: (s, facing, reach, out) => items.pickStep(s, facing, reach, out, this.world.time),
      pickAgain: (s) => items.pickAgain(s, this.world.time),
      hairNear: (p, out) => cleaning.hairNear(p, out, 7),
      eatHair: (p, r) => {
        if (!cleaning.eatHair(p, r)) return false;
        state.env.cleanliness = Math.min(100, state.env.cleanliness + cleaning.cleanPerAlgae);
        this.earnGrazed(p);
        return true;
      },
      scrapsNear: (p, out) => cleaning.scrapsNear(p, out, 4),
      burrow: (f, claim) => tank.burrows.of(f.id) ?? (claim && !host.visiting() ? tank.burrows.claim(f.id, f.pos) : null),
      lumpSpot: (b, out) => void tank.burrows.lumpSpot(b, out),
      dumpLump: (b) => {
        if (!host.visiting()) tank.burrows.dump(b);
      },
      shedShell: (f) => tank.molts.add(f),
      moltNear: (p, out) => tank.molts.near(p, out, 5),
      eatMolt: (p, r) => tank.molts.eat(p, r),
      night: false,
      player: null,
      nearestAlgae: (p, out) => cleaning.nearestAlgae(p, out, 7),
      nibbleAlgae: (p) => {
        if (!cleaning.nibbleAlgae(p, 1.2, nib)) return false;
        // a happy little crunch: a few bubbles, and the glass is a touch cleaner
        bubbles.emit(p.x, p.y, p.z, 0.012, 0.02, 0.4);
        state.env.cleanliness = Math.min(100, state.env.cleanliness + cleaning.cleanPerAlgae);
        this.earnGrazed(p);
        return true;
      },
      bubblerSpot(out) {
        const bp = items.bubblerPos();
        if (!bp || !tank.env.bubblerActive()) return false;
        out.copy(bp);
        return true;
      },
      nearestPlant: (p, out) => items.nearestPlant(p, out),
      baskingSpot: (p, out, path) => items.baskingSpot(p, out, path),
      baskingDeck: (p, out) => items.baskingDeck(p, out),
      holdOn: (p, out, how) => items.holdOn(p, out, how),
      nearestFloater: (p, out) => items.nearestFloater(p, out),
      nearestReef: (p, out, what) => items.nearestReef(p, out, what),
      nearestEggs: (p, out, maxD, parent) => {
        const c = tank.eggs.nearest(p, maxD, parent);
        if (!c) return false;
        out.set(c.nx, c.ny, c.nz).multiplyScalar(0.12).add(c.pos);
        return true;
      },
      eatEgg: (f) => this.eatEgg(f),
      fish,
      puff(x, y, z) {
        for (let i = 0; i < 3; i++) bubbles.emit(x, y, z, 0.048, 0.05, 0.5);
        if (y > TANK.level - 0.8) ripples.emit(x, z, 0.45, 0.35); // a gulp at the surface
      },
      nibblePlant: (f, floating) => {
        if (host.visiting()) return; // a visit only looks: nobody's plants get eaten or uprooted
        // a bite: a few leaf bits drift off, now and then it fouls the water, and a well-chewed plant can come up by the roots
        const at = f.bite;
        for (let i = 0; i < 3; i++) bubbles.emit(at.x, at.y, at.z, 0.016, 0.06, 0.3);
        if (Math.random() < 0.15) cleaning.addWaste(at.x, at.y - 0.2, at.z);
        if (floating) {
          // the raft shrinks a little with every bite, and is gone when it's eaten up
          if (items.nibbleFloater(at, 1.2)) {
            tank.refreshPlants();
            hud.toast(`${f.name} ate a whole raft of duckweed.`, "sprout");
            host.save();
          } else tank.refreshPlants();
        } else {
          items.chewNear(at, 0.8);
          const it = Math.random() < 0.04 ? items.uprootNear(at, 0.8) : null;
          if (it) {
            tank.refreshPlants();
            sound.nope();
            hud.notify(`${f.name} chewed a plant loose! Tap it to replant.`, "sprout");
            host.save();
          }
        }
      },
      stirSand: (x, z, r, amount) => {
        tank.silt.emit(x, items.surfaceAt(x, z), z, amount, 0.26, r, 0.5, layerDef(surfaceMaterial(x, z, bedMaterial(state.look.substrate))));
      },
      floorLook: () => substrateById(state.look.substrate),
      digGravel: (f) => {
        if (host.visiting()) return;
        // kicks up sand, leaves extra waste, and now and then digs up a plant
        for (let i = 0; i < 4; i++) bubbles.emit(f.pos.x, f.pos.y, f.pos.z, 0.018, 0.08, 0.3);
        if (Math.random() < 0.22) cleaning.addWaste(f.pos.x, f.pos.y, f.pos.z);
        if (Math.random() < 0.06) {
          const it = items.uprootNear(f.pos, 1.0);
          if (it) {
            tank.refreshPlants();
            sound.nope();
            hud.notify(`${f.name} dug up a plant! Tap it to replant.`, "sprout");
            host.save();
          }
        }
      },
    };
  }

  /** run the breeding check now (the debug handle, for testing) */
  breedNow() {
    this.tryBreed();
  }

  /** a new tank was loaded: hunger hints start afresh */
  reset() {
    this.hungerHinted.clear();
    this.landSecs.clear();
    this.landWarned.clear();
  }

  /** One tick for every pet, then the tank's own events. `live` is false on a visit: needs, babies and hunts stand still. */
  update(dt: number, live: boolean) {
    this.updatePets(dt);
    this.separatePets();
    if (live) this.cleanStations(dt);
    if (live) this.carryBroods(dt);
    if (live) this.tendBreederBox(dt);
    if (live) this.layEggs(dt);
    this.tendEggs(dt, live);
    if (live) this.breedTimer -= dt;
    if (live) this.huntTimer -= dt;
    if (this.breedTimer <= 0) {
      this.breedTimer = BREED_EVERY;
      this.tryBreed();
    }
    if (this.huntTimer <= 0) {
      this.huntTimer = HUNT_EVERY;
      this.tryHunt();
      this.tryPredation();
    }
    for (const f of this.tank.fish) f.holdStill();
  }

  /** A pet ate an algae spot by itself: a little pocket money, saved up and shown as a quiet +$ (no coin sound or
   *  buzz, since grazing goes on all the time) above the pet that finished the batch. */
  private earnGrazed(at: Vector3) {
    if (this.host.visiting()) return;
    const state = this.tank.state;
    this.grazeAcc += PAY.grazed;
    if (this.grazeAcc < 5) return;
    const cents = Math.round(this.grazeAcc);
    this.grazeAcc = 0;
    state.cents += cents;
    state.stats.earned += cents;
    this.host.hud.earned(cents, at, this.host.camera);
  }

  private updatePets(dt: number) {
    const { tank, world, schoolSum, hungerHinted, fwd, mouth } = this;
    const { state, env, fish, corpses, food, bubbles, ripples } = tank;
    const { hud, rig, playControls } = this.host;
    const visiting = this.host.visiting();
    for (const s of schoolSum.values()) s.x = s.y = s.z = s.n = 0;
    for (const f of fish) {
      const s = schoolSum.get(f.def.id)!;
      s.x += f.pos.x; s.y += f.pos.y; s.z += f.pos.z; s.n++;
    }
    world.night = isRestTime(state.time); // in-game 9pm–7am
    world.player = rig.inPlay && rig.fish && !rig.fish.dead ? rig.fish : null;
    const inp = tank.envInputs();
    const ratio = env.crowd(inp);
    const crowdScore = ratio <= 1 ? 1 : Math.max(0, 1 - (ratio - 1) * 1.5);
    const e = state.env;
    const cleanScore = e.cleanliness / 100;
    const species = Object.fromEntries((Object.keys(SPECIES) as SpeciesId[]).map((id) => [id, 0])) as Record<SpeciesId, number>;
    const males = { ...species };
    for (const f of fish) {
      species[f.def.id]++;
      if (f.sex === "m" && f.grow >= 0.6) males[f.def.id]++;
    }
    // (what lives on land breathes the air, the rest the water)
    const breath = (v: number) => MathUtils.clamp((v - 15) / 45, 0, 1);
    const waterScore = breath(e.oxygen), airScore = breath(e.air ?? 100);

    const dying: Pet[] = [];
    const shares = tank.items.shares();
    const troubles = new Map<LandTrouble, string[]>();
    const huntless: string[] = [];
    const hungryNow: string[] = [];
    for (const f of fish) {
      const controlled = rig.fish === f && (rig.mode === "play" || rig.mode === "toPlay");
      if (controlled) {
        rig.drive(playControls.input, world, (x, y, z) => bubbles.emit(x, y, z, 0.012, 0.07, 0.25));
        f.sleeping = false; // the pet you play is wide awake
      } else f.think(world);
      f.updateSleep(dt);
      f.updateMood(dt);
      if (visiting) {
        // someone else's tank: the pets swim, rest and animate, but their needs, health and waste stand still
        f.tick(dt);
        f.updateTint();
        continue;
      }

      // eating
      // (the pet you're playing gulps anything that touches its mouth or head, even when nearly full)
      // (a hunter of the cleanup crew takes nothing from the Shop)
      if (f.hunger < (controlled ? 100 : 97) && !f.def.prey) {
        fwd.set(0, 0, 1).applyQuaternion(f.model.root.quaternion);
        mouth.copy(f.pos).addScaledVector(fwd, f.model.noseZ * 0.92);
        const r = Math.max(0.12, Math.min(f.model.length * 0.35, 0.3 + f.model.length * 0.08));
        let ate = food.eatAt(mouth, controlled ? r * 1.6 : r, f.model.down + 0.3, f.def.diet, f.young);
        if (!ate && controlled) {
          mouth.copy(f.pos).addScaledVector(fwd, f.model.noseZ * 0.45); // the head
          ate = food.eatAt(mouth, Math.max(0.15, Math.min(f.model.radius * 1.2, 0.5 + f.model.radius * 0.35)), f.model.down + 0.3, f.def.diet, f.young);
        }
        // filter feeders (the pearl shellfish) can't go after food: they draw in whatever drifts or settles near their shell
        if (!ate && f.def.pearls && !f.sick) ate = food.eatAt(_filterAt.copy(f.pos).setY(f.pos.y + 0.3), FILTER_REACH, 0.5, f.def.diet, f.young);
        if (ate) {
          this.onEat(f, ate);
          if (mouth.y > TANK.level - 0.5) ripples.emit(mouth.x, mouth.z, 0.32, 0.4); // snapped it up at the surface
        }
      }

      // stats
      f.tick(dt);
      // (in a balanced tank the little ones find some of their food themselves)
      f.hunger = Math.max(0, f.hunger - f.def.hungerRate * HUNGER_PACE * (f.def.prey || f.def.crawl ? 1 : 1 - wildFood(e.balance, f.def.bioload)) * dt);
      const crawl = f.def.crawl;
      if (crawl) {
        // shrimp & snails graze film off everything: a little free cleaning, and they never starve in a healthy tank
        e.cleanliness = Math.min(100, e.cleanliness + crawl.tidy * env.dilution(tank.plants.count) * dt * (0.4 + 0.6 * f.grow));
        if (f.hunger < 85 && e.cleanliness > 35) f.hunger = Math.min(100, f.hunger + crawl.graze * dt);
      }
      // the wrong salinity drags everything down: a pet in water far from its own can't be happy however well it's kept
      const salty = env.salinityScore(f.def);
      const target = 100 * (0.3 * MathUtils.clamp(f.hunger / 60, 0, 1) + 0.2 * cleanScore + 0.2 * (f.onLand ? airScore : waterScore) + 0.2 * env.tempScore(f.def.tempMin, f.def.tempMax) + 0.1 * crowdScore) * (0.35 + 0.65 * salty);
      this.speciesNeeds(f, species, males, ratio, salty);
      // a fish whose species needs aren't met is less happy (up to 30%)
      f.happiness += (target * (0.7 + 0.3 * f.need) - f.happiness) * Math.min(1, dt * 0.06);
      // trouble drains health gently and in proportion: starving or gasping hurts most, a gloomy mood only a little (a pet takes ~15 min to wear down)
      let drain = 0;
      if (f.hunger <= 0) drain += 0.1;
      if (e.oxygen < 10 && !f.onLand) drain += 0.15;
      // osmotic shock: a freshwater pet in salt water (or the other way round) wears down fast
      if (salty < 0.5) drain += 0.12 * (1 - salty / 0.5);
      if (this.filthyFor(f)) drain += 0.02 + (1 - e.cleanliness / FILTHY) * 0.04;
      if (f.happiness < 30) drain += 0.03 + ((30 - f.happiness) / 30) * 0.04;
      // a land pet with no dry ground, no water or air too dry (or, a frog, too cold or hot): a minute's warning before
      // it starts to hurt
      const need = f.onLand ? f.def.climate : undefined;
      const stuck: LandTrouble | null = !need ? null : shares.land < 0.008 ? "drowning" : need.pool && shares.water < 0.03 ? "dry" : env.humidity < need.humidity ? "arid"
        : need.warmth && e.temp < f.def.tempMin - 1 ? "cold" : need.warmth && e.temp > f.def.tempMax + 1 ? "hot" : null;
      if (stuck) {
        const secs = (this.landSecs.get(f.id) ?? 0) + dt;
        this.landSecs.set(f.id, secs);
        if (secs > 5 && !f.listed) (troubles.get(stuck) ?? troubles.set(stuck, []).get(stuck)!).push(f.name);
        if (secs > 60) drain += stuck === "drowning" ? 0.1 : 0.05;
      } else this.landSecs.delete(f.id);
      const suffering = drain > 0;
      // a sick fish heals slowly in good care, and quickly with medicine
      const mend = f.sick ? (f.treated > 0 ? 0.8 : 0.05) : 0.25;
      if (f.treated > 0) f.treated = Math.max(0, f.treated - dt);
      f.health = MathUtils.clamp(f.health + (suffering ? -drain : mend) * dt, 0, 100);
      f.mendFins(dt, !suffering);
      if (!f.sick && f.health < 30) {
        f.sick = true;
        hud.notify(`${f.name} is sick! Fix the tank, then give medicine (Habitat → Inhabitants).`, "sick", { go: { pet: f.id } });
      } else if (f.sick && f.health > 55) {
        f.sick = false;
        f.treated = 0;
        hud.notify(`${f.name} feels better!`, "happy");
      }
      f.updateTint();
      // a friendly heads-up long before hunger can hurt
      if (f.hunger < 30 && !f.dead && !hungerHinted.has(f.id)) {
        hungerHinted.add(f.id);
        (f.def.prey ? huntless : hungryNow).push(f.name);
      } else if (f.hunger > 55) hungerHinted.delete(f.id);

      // neglect: zero health for a long stretch (with a warning first) is fatal
      if (f.health <= 0 && !controlled) {
        f.critical += dt;
        if (f.critical > 90 && !f.warned) {
          f.warned = true;
          hud.notify(f.def.prey ? `${f.name} is very weak! Add springtails and check the air and warmth, quick!` : `${f.name} is very weak! Feed them and fix the water, quick!`, "warning", { go: { pet: f.id } });
        }
        if (f.critical > 240) dying.push(f);
      } else {
        f.critical = 0;
        f.warned = false;
      }

      // digestion → waste
      for (let i = f.digest.length - 1; i >= 0; i--) {
        f.digest[i] -= dt;
        if (f.digest[i] <= 0) {
          f.digest.splice(i, 1);
          // drop from the fish's tail (nose faces local +z), then sink to the floor
          const poopAt = this.poopAt.set(0, -f.model.down * 0.3, f.model.noseZ - f.model.length * 0.95);
          f.model.root.updateWorldMatrix(true, false);
          f.model.root.localToWorld(poopAt);
          tank.cleaning.addWaste(poopAt.x, poopAt.y, poopAt.z, MathUtils.clamp((f.def.size * sizeFromSeed(f.seed)) / 0.8, 0.55, 1.7), MathUtils.clamp(f.model.length / 0.7, 0.25, 1.9));
        }
      }
      // idle bubbles
      if (f.breathesBubbles && Math.random() < dt * 0.08) bubbles.emit(f.pos.x, f.pos.y + 0.05, f.pos.z, 0.012, 0.02, 0.5);
    }

    if (!visiting) {
      for (const [t, names] of troubles)
        if (!this.landWarned.has(t)) {
          this.landWarned.add(t);
          hud.notify(LAND_WARNINGS[t](nameList(names)), "warning");
        }
      // (a pet that has left the tank doesn't count: the next one in trouble is warned about again)
      if (!fish.some((f) => this.landSecs.has(f.id))) {
        this.landSecs.clear();
        this.landWarned.clear();
      }
    }

    if (!visiting && huntless.length) {
      hud.notify(`${nameList(huntless)} ${huntless.length === 1 ? "is" : "are"} getting hungry. There isn't enough to hunt: add springtails from the Shop.`, "feed");
    }
    if (!visiting && hungryNow.length) {
      hud.notify(`${nameList(hungryNow)} ${hungryNow.length === 1 ? "is" : "are"} getting hungry. Drop in a pinch of food!`, "feed");
    }
    for (const f of dying) {
      fish.splice(fish.indexOf(f), 1);
      sound.nope();
      if (f.remains === "dissolve") {
        tank.shrimpGone(f);
        hud.notify(`${f.name} passed away from neglect. ${f.def.id === "octopus" ? "An octopus breaks" : "Shrimp break"} down fast: the water is getting dirty and algae is spreading.`, "heartBroken");
      } else if (f.remains === "shell") {
        // a pearl oyster or mussel with a pearl ready: it's found in the empty shell (it goes into the Pearl Collection)
        const g = f.def.pearls ? (f as Bivalve).pearl : null;
        const found = g && g.t >= 1 ? collectPearl(tank.state, { sp: f.def.id, c: g.c, sh: g.sh, mm: pearlMm(f.def.pearls!, g, sizeFromSeed(f.seed)), q: +g.q.toFixed(3), from: f.name }).pearl : null;
        tank.dropShell(f);
        hud.notify(`${f.name} passed away from neglect. Their empty shell sank to the gravel: pick it up with the Vacuum.${found ? ` Their ${pearlTitle(found)} was inside: it's in your Pearl Collection.` : ""}`, "heartBroken");
      } else {
        corpses.push(f);
        f.die();
        hud.notify(`${f.name} passed away from neglect. Tap ${f.name} to say goodbye.`, "heartBroken");
      }
      this.host.save();
    }
    // the departed float at the surface; left too long they foul the water
    for (const f of corpses) {
      if (f.netted) continue;
      f.updateDead(world);
      if (f.deadFor > 90 && Math.random() < dt * 0.15) tank.cleaning.addWaste(f.pos.x, f.pos.y - 0.1, f.pos.z);
    }
  }

  /** Say goodbye to a fish that died: remove it from the tank. */
  removeCorpse(f: Pet) {
    const corpses = this.tank.corpses;
    const i = corpses.indexOf(f);
    if (i < 0) return;
    f.dispose();
    corpses.splice(i, 1);
    this.host.hud.toast(`Goodbye ${f.name}. Take better care of the next one!`, "flower");
    this.host.save();
  }

  /** the water is foul enough to hurt this pet (the pest snails that multiply in a dirty tank don't mind) */
  private filthyFor(f: Pet) {
    return this.tank.state.env.cleanliness < FILTHY && f.def.breeds?.when !== "dirty";
  }

  /** What each species needs from the tank (plants, friends, space, no bullies) → f.need 0..1 and a note for the info card. */
  private speciesNeeds(f: Pet, count: Record<SpeciesId, number>, males: Record<SpeciesId, number>, crowd: number, salty = 1) {
    const { state, plants } = this.tank;
    const r = f.def.habitat?.({ count, males, me: f.sex ?? undefined, plants: plants.count, crowd, cleanliness: state.env.cleanliness, corals: plants.corals, anemones: plants.anemones, rock: plants.rock, ...this.tank.items.shares(), humidity: this.tank.env.humidity }) ?? { need: 1, note: null };
    const mix = mixedTank(f.def, count); // bullies and hunters in the same tank (config/species/interactions.ts)
    // a tank smaller than it's happy in: cramped, more so for each size it is short of
    const short = tankSteps(tankSize(), petHappyTank(f.def.id));
    if (short > 0) {
      const cramp = Math.min(0.6, short * 0.3);
      if (cramp > Math.max(1 - r.need, mix.penalty)) { r.note = `Cramped: wants ${tankOrBigger(petHappyTank(f.def.id))}.`; }
      r.need -= cramp;
    }
    f.need = Math.max(0.2, r.need - mix.penalty);
    f.note = f.need < 0.95 ? (mix.note && mix.penalty >= 1 - r.need ? mix.note : r.note ?? mix.note) : null; // whichever problem is the bigger one
    if (f.onLand && !f.note && (state.env.air ?? 100) < 45) f.note = "The air is stale: add plants to freshen it.";
    if (this.filthyFor(f)) f.note = "Suffering: the water is filthy. Scrub the tank.";
    // the wrong water outranks everything else on the card
    if (salty < 0.95) f.note = this.salinityNote(f.def.water ?? "fresh", salty);
  }

  /** what a pet's card says when the salinity is wrong for it */
  private salinityNote(want: WaterKind, salty: number) {
    const sg = this.tank.env.salinity, [lo, hi] = SG_RANGE[want];
    const bad = salty < 0.5;
    if (want === "fresh") return bad ? "Suffering: the water is salty, it needs fresh water." : "The water is a little salty for it.";
    if (sg < lo) return bad ? `Suffering: it needs ${WATER_NAMES[want]} (SG ${sgText(lo)}–${sgText(hi)}).` : "The water isn't quite salty enough: add salt mix.";
    return bad ? "Suffering: the water is far too salty. Top it off or do a fresh water change." : "The water is too salty: top it off with fresh water.";
  }

  /** Gently push overlapping fish apart so bodies don't pass through each other. */
  private separatePets() {
    const fish = this.tank.fish;
    const n = fish.length;
    for (let i = 0; i < n; i++) {
      const a = fish[i];
      for (let j = i + 1; j < n; j++) {
        const b = fish[j];
        // swimmers and crawlers share the tank without shoving each other; crawlers only mind their own surface
        if (a.surface !== b.surface) continue;
        if (a.swims && b.swims && (a.model.length > 1.6 || b.model.length > 1.6)) {
          this.partLong(a, b);
          continue;
        }
        const min = Math.min(a.model.radius, a.radius) * 0.5 + Math.min(b.model.radius, b.radius) * 0.5;
        const dx = b.pos.x - a.pos.x, dy = b.pos.y - a.pos.y, dz = b.pos.z - a.pos.z;
        const d2 = dx * dx + dy * dy * 2 + dz * dz;
        if (d2 >= min * min || d2 < 1e-8) continue;
        const d = Math.sqrt(d2);
        const push = ((min - d) / d) * 0.45;
        // the player's fish doesn't get shoved around; others yield to it
        const wa = a.playerControlled ? 0 : b.playerControlled ? 2 : 1;
        const wb = b.playerControlled ? 0 : a.playerControlled ? 2 : 1;
        a.pos.x -= dx * push * wa; a.pos.y -= dy * push * wa; a.pos.z -= dz * push * wa;
        b.pos.x += dx * push * wb; b.pos.y += dy * push * wb; b.pos.z += dz * push * wb;
      }
    }
    for (const f of fish) f.clampToTank(this.world);
  }

  /** big fish keep apart along the whole of their bodies: each is a line from nose to tail root, as thick as the fish */
  private partLong(a: Pet, b: Pet) {
    const la = a.model.length * 0.42, lb = b.model.length * 0.42, min = 0.05 + (a.model.length + b.model.length) * 0.095;
    _sep.subVectors(a.pos, b.pos);
    if (_sep.lengthSq() > (la + lb + min) ** 2) return;
    _alongA.set(0, 0, 1).applyQuaternion(a.model.root.quaternion);
    _alongB.set(0, 0, 1).applyQuaternion(b.model.root.quaternion);
    // where the two lines come closest
    const ab = _alongA.dot(_alongB), pa = _alongA.dot(_sep), pb = _alongB.dot(_sep), den = 1 - ab * ab;
    let s = den > 1e-4 ? MathUtils.clamp((ab * pb - pa) / den, -la, la) : 0;
    const t = MathUtils.clamp(ab * s + pb, -lb, lb);
    s = MathUtils.clamp(ab * t - pa, -la, la);
    _sep.addScaledVector(_alongA, s).addScaledVector(_alongB, -t);
    const d = _sep.length();
    if (d >= min) return;
    if (d < 1e-3) _sep.set(0, a.id < b.id ? 1 : -1, 0);
    else _sep.divideScalar(d);
    // (up or down more than sideways: that is where there is room; and gently, so neither jumps aside)
    const push = (min - d) * 0.12, whole = a.model.length + b.model.length;
    const wa = a.playerControlled ? 0 : b.playerControlled ? 1 : b.model.length / whole, wb = b.playerControlled ? 0 : a.playerControlled ? 1 : a.model.length / whole;
    a.pos.addScaledVector(_sep, push * wa);
    b.pos.addScaledVector(_sep, -push * wb);
    a.pos.y += Math.sign(_sep.y || 1) * push * 0.4 * wa;
    b.pos.y -= Math.sign(_sep.y || 1) * push * 0.4 * wb;
  }

  private onEat(f: Pet, type: FoodType) {
    const wasHungry = f.hunger < 70;
    f.snap();
    if (type === "brine") {
      // live food for the young: a small bite, but it makes them grow twice as fast for a minute
      f.hunger = Math.min(100, f.hunger + 5);
      f.happiness = Math.min(100, f.happiness + 1);
      f.fedFry = Math.min(FRY_FOOD_MAX, f.fedFry + FRY_FOOD_SECS);
    } else if (type === "flake") {
      f.hunger = Math.min(100, f.hunger + 9);
      f.happiness = Math.min(100, f.happiness + 1);
    } else {
      f.hunger = Math.min(100, f.hunger + 35);
      f.happiness = Math.min(100, f.happiness + 6);
    }
    this.tank.state.stats.fed++;
    if (Math.random() < (type === "pellet" ? 0.8 : 0.3) * f.def.bioload * (f.def.messy ?? 1)) f.digest.push(8 + Math.random() * 10);
    if (wasHungry) this.host.earn(type === "pellet" ? PAY.feedPellet : PAY.feedFlake, null, f.pos);
  }

  // ---- babies & assassin snails
  // Pest snails (ramshorn, trumpet, pond) boom in a dirty or overfed tank; shrimp breed when the tank is clean and
  // everyone is happy; assassin snails keep the pest snails in check. Fish (and the rest) breed as the real animal does:
  // see BreedDef. Livebearers carry their young (guppies; seahorse fathers in a pouch); egg layers spawn in pairs and
  // leave a clutch (systems/eggs.ts) that tank mates pick at unless plants hide it or a parent guards it.

  /** A newborn at `at` (its mother, or its clutch): a baby of `variant`, `grow` of full size. */
  private newborn(species: SpeciesId, at: Vector3, variant: string, grow: number, boxed = false) {
    const { state, fish } = this.tank;
    const crawls = SPECIES[species].kind !== "fish";
    const s: FishSave = {
      ...(boxed ? { box: true } : {}),
      id: state.nextId++,
      species,
      variant,
      seed: randomSeed(),
      grow,
      bred: true,
      since: Date.now(),
      name: unusedName(fish),
      hunger: 80,
      happiness: 75,
      health: 100,
      x: at.x + (Math.random() - 0.5) * 0.3,
      y: at.y - (crawls ? 0 : 0.1),
      z: at.z + (crawls ? 0 : (Math.random() - 0.5) * 0.2),
    };
    state.fish.push(s);
    return this.tank.spawn(s);
  }

  /** a newborn's size, of grown */
  private bornSize(id: SpeciesId) {
    return SPECIES[id].breeds?.born ?? (SPECIES[id].kind === "fish" ? 0.22 : 0.4);
  }

  /** room for one more of a species: the tank's pet limit and the species' own cap */
  private roomFor(id: SpeciesId) {
    const { fish } = this.tank;
    return fish.length < maxPets() && fish.filter((o) => o.def.id === id).length < (SPECIES[id].breeds?.max ?? 0);
  }

  private addBaby(parent: Pet) {
    this.newborn(parent.def.id, parent.pos, parent.variant, this.bornSize(parent.def.id));
    const dirty = parent.def.breeds!.when === "dirty";
    const icon = parent.def.kind === "snail" ? "🐌" : "🦐";
    this.host.hud.notify(
      this.hinted.has(parent.def.id)
        ? `${icon} A baby ${parent.def.name} hatched!`
        : dirty
          ? `🐌 A baby ${parent.def.name} hatched! A messy or overfed tank makes them multiply. An assassin snail keeps them in check.`
          : `${icon} A baby ${parent.def.name} hatched! Happy ${parent.def.name}s in a clean tank make families.`,
    );
    this.hinted.add(parent.def.id);
  }

  /** what a clean-water breeder wants of the tank: its kind happy, fed and warm enough, the water clean */
  private careChecks(id: SpeciesId, mine: Pet[]): BreedCheck[] {
    const { env, state } = this.tank;
    const happy = mine.reduce((a, f) => a + f.happiness, 0) / mine.length;
    const fed = mine.reduce((a, f) => a + f.hunger, 0) / mine.length;
    const { breeds, tempMin, tempMax } = SPECIES[id];
    const clean = breeds?.clean ?? BREED_CLEAN;
    const avg = mine.length > 1 ? " on average" : "";
    // (rounded down, so a number just short of the mark never reads as if it were there)
    return [
      { ok: happy >= BREED_HAPPY, text: `Happiness ${Math.floor(happy)}%${avg} (needs ${BREED_HAPPY}%).` },
      { ok: fed >= BREED_FED, text: `Fullness ${Math.floor(fed)}%${avg} (needs ${BREED_FED}%).` },
      { ok: state.env.cleanliness >= clean, text: `Water ${Math.floor(state.env.cleanliness)}% clean (needs ${clean}%).` },
      { ok: env.tempScore(tempMin, tempMax) >= 1, text: `Water at ${tempText(state.env.temp)} (needs ${rangeText(tempMin, tempMax)}).` },
    ];
  }

  private goodForBabies(id: SpeciesId, mine: Pet[]) {
    return this.careChecks(id, mine).every((c) => c.ok);
  }

  /** dirty water or leftovers: what pest snails multiply in */
  private goodForPests() {
    return this.tank.state.env.cleanliness < PEST_CLEAN || this.tank.food.settledCount() >= PEST_LEFTOVERS;
  }

  /** a species is at its cap (young already on the way count toward it) */
  private atCap(id: SpeciesId, mine: Pet[]) {
    const b = SPECIES[id].breeds!;
    const carrying = mine.filter((f) => f.brood).length + this.tank.eggs.list.filter((c) => c.s === id && !c.def.dud).length;
    return mine.length + carrying * (b.brood?.[0] ?? 1) >= b.max;
  }

  /** crowded fish don't breed */
  private crowded() {
    return this.tank.env.crowd(this.tank.envInputs()) >= 1;
  }

  /** grown, well and out in the tank: fit to be a parent */
  private fitParent(f: Pet) {
    return !f.boxed && f.grow >= 1 && !f.sick && f.health >= BREED_HEALTH;
  }

  /** fit, and not already carrying, spawning or resting (nor being swum as by the player) */
  private readyParent(f: Pet) {
    return this.fitParent(f) && !f.listed && !f.brood && f.broodRest <= 0 && f.spawnT <= 0 && f !== this.host.rig.fish;
  }

  /** how a pet stands with breeding, for its profile: the same rules tryBreed goes by. Null if its young never come here. */
  breedInfo(f: Pet): BreedInfo | null {
    const { fish, eggs } = this.tank;
    const id = f.def.id, b = f.def.breeds;
    if (!b || b.eggs?.dud || f.dead) return null;
    const mine = fish.filter((o) => o.def.id === id && !o.dead);
    const left = (secs: number) => (secs < 60 ? "under a minute" : `about ${Math.round(secs / 60)} min`);

    let now: string | null = null;
    const clutch = eggs.list.find((c) => !c.def.dud && c.s === id && (c.mi === f.id || c.di === f.id));
    if (f.brood) {
      const what = b.style === "berried" ? "Carrying eggs" : "Expecting";
      now = f.sick || f.hunger < 10
        ? `${what}, but on hold until ${f.name} is ${f.sick ? "well again" : "fed"}.`
        : `${what}: ${left((1 - f.brood.t) * (b.gestation ?? 240))} to go.`;
    } else if (clutch) now = `Eggs in the tank: they hatch in ${left((1 - clutch.t) * clutch.def.hatch)}.`;
    else if (f.young) now = `Still growing up (${Math.floor(f.grow * 100)}%): only adults breed.`;
    else if (f.listed) now = `${f.name} is on sale on the Market: no young until it's sold or off sale.`;
    else if (f.broodRest > 0) now = `Resting before the next brood: ${left(f.broodRest)}.`;

    const room: BreedCheck = fish.length >= maxPets()
      ? { ok: false, text: "The tank is full: no room for babies." }
      : this.atCap(id, mine)
        ? { ok: false, text: `At the limit of ${b.max} of this kind (counting young on the way).` }
        : { ok: true, text: `Room for babies (${mine.length} of up to ${b.max} of this kind).` };
    const fit: BreedCheck = f.young
      ? { ok: false, text: `${f.name} is not grown up yet.` }
      : f.sick || (b.when === "clean" && f.health < BREED_HEALTH)
        ? { ok: false, text: `${f.name} is not healthy enough.` }
        : f.listed
          ? { ok: false, text: `${f.name} is on sale on the Market.` }
        : f.boxed
          ? { ok: false, text: `${f.name} is in the Breeder Box: let it out to find a mate.` }
          : { ok: true, text: `${f.name} is grown and healthy.` };

    if (b.when === "dirty") {
      const pests = this.goodForPests();
      return { now, checks: [fit, { ok: pests, text: pests ? "Dirty water or leftover food to feed on." : `Water under ${PEST_CLEAN}% clean, or lots of leftover food.` }, room] };
    }

    const checks = [fit];
    const pair = b.pair ?? "pair";
    if (pair !== "one") {
      const want = pair === "any" ? "" : f.sex === "f" ? "male " : "female ";
      const mates = mine.filter((o) => o !== f && (pair === "any" || o.sex !== f.sex));
      const mate = mates.find((o) => this.readyParent(o)) ?? mates.find((o) => this.fitParent(o));
      checks.push(
        mate
          ? { ok: true, text: `A grown ${want}mate: ${mate.name}.` }
          : { ok: false, text: mates.length ? `Its ${want}mate must be grown, healthy and out of the Breeder Box.` : `Needs a ${want}mate in this tank.` },
      );
    }
    checks.push(...this.careChecks(id, mine));
    if (b.eggs?.site === "deck") {
      const deck = this.world.baskingDeck(f.pos, { x0: 0, z0: 0, dir: 1, y: 0, len: 1, hw: 0.5 });
      checks.push({ ok: deck, text: deck ? "A Basking Platform to lay on." : "Needs a Basking Platform to lay on." });
    }
    checks.push(room.ok && this.crowded() ? { ok: false, text: "The tank is too crowded." } : room);
    return { now, checks };
  }

  private tryBreed() {
    const { fish } = this.tank;
    for (const id of Object.keys(SPECIES) as SpeciesId[]) {
      if (fish.length >= maxPets()) return;
      const b = SPECIES[id].breeds;
      if (!b) continue;
      const mine = fish.filter((f) => f.def.id === id && !f.dead);
      if (!mine.length) continue;
      if (b.style === "livebearer" || b.style === "eggs" || b.style === "berried") {
        this.tryPair(id, mine);
        continue;
      }
      const adults = mine.filter((f) => f.grow >= 1 && !f.sick && !f.listed);
      if (adults.length < b.need || mine.length >= b.max) continue;
      const ok = b.when === "dirty" ? this.goodForPests() : this.goodForBabies(id, mine);
      if (ok && Math.random() < (b.when === "dirty" ? 0.55 : (b.chance ?? 0.3))) this.addBaby(adults[Math.floor(Math.random() * adults.length)]);
    }
  }

  /** A pair (or, for some, any two, or one alone) ready to breed: the right pets, healthy and grown, in a tank fit for babies. */
  private pickPair(id: SpeciesId, mine: Pet[]): { mom: Pet; dad: Pet } | null {
    const b = SPECIES[id].breeds!;
    const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
    const pair = b.pair ?? "pair";
    const ok = mine.filter((f) => this.readyParent(f));
    if (pair === "one") {
      const f = ok.length ? pick(ok) : null;
      return f ? { mom: f, dad: f } : null;
    }
    if (pair === "any") {
      if (ok.length < 2) return null;
      const a = pick(ok);
      return { mom: a, dad: pick(ok.filter((o) => o !== a)) };
    }
    const females = ok.filter((f) => f.sex === "f"), males = ok.filter((f) => f.sex === "m");
    return females.length && males.length ? { mom: pick(females), dad: pick(males) } : null;
  }

  /** livebearers fall pregnant, egg layers spawn: when a pair is ready and the tank is good for it */
  private tryPair(id: SpeciesId, mine: Pet[]) {
    const b = SPECIES[id].breeds!;
    if (this.atCap(id, mine)) return;
    if (!this.goodForBabies(id, mine) || this.crowded() || Math.random() >= (b.chance ?? 0.3)) return;
    const pr = this.pickPair(id, mine);
    if (!pr) return;
    if (b.style === "livebearer" || b.style === "berried") this.conceive(pr.mom, pr.dad);
    else this.spawnEggs(pr.mom, pr.dad);
  }

  // ---- livebearers (guppies; seahorse fathers)
  // The carrier swells as the brood grows (uGravid: a mother's belly and gravid spot, a father seahorse's pouch), then
  // gives birth to young whose looks mix both parents. Grown fish eat newborns in the open, so plants decide how many live.

  private conceive(mom: Pet, dad: Pet) {
    const b = mom.def.breeds!;
    const carrier = b.carrier === "m" ? dad : mom;
    carrier.brood = { t: 0, sire: carrier === mom ? dad.variant : mom.variant };
    const key = `${mom.def.id}:mated`;
    if (!this.hintedLines.has(key)) {
      this.hintedLines.add(key);
      this.host.hud.notify(
        b.style === "berried"
          ? `🦐 ${mom.name} is berried: she carries her eggs under her tail, fanning them with her swimmerets, until the babies hatch. Moss and plants give them somewhere to hide.`
          : carrier === mom
          ? `💕 ${mom.name} is expecting! Watch her belly grow round. Plants give the young somewhere to hide when they come.`
          : `💕 ${mom.name} gave her eggs to ${dad.name}: seahorse fathers carry the young in a pouch. Watch it swell!`,
      );
    }
    this.host.save();
  }

  /** pregnancies move along (paused while ill or starving); a brood that is due is born. Rest after a brood counts down. */
  private carryBroods(dt: number) {
    for (const f of this.tank.fish) {
      if (f.broodRest > 0) f.broodRest = Math.max(0, f.broodRest - dt);
      const br = f.brood;
      if (!br || f.dead) continue;
      if (f.sick || f.hunger < 10) continue;
      br.t = Math.min(1, br.t + dt / (f.def.breeds?.gestation ?? 240));
      if (br.t >= 1) this.giveBirth(f);
    }
  }

  /** how well plants hide young (and eggs among them): 0 = none, up to 0.75 */
  private cover() {
    const { plants, items } = this.tank;
    return Math.min(0.75, plants.count * 0.12 + items.surfaceCover() * 0.08);
  }

  /** the carrier gives birth: the young mix both parents' looks; grown fish snap up some of those with nowhere to hide */
  private giveBirth(parent: Pet) {
    const { fish } = this.tank;
    const b = parent.def.breeds!;
    const other = parent.brood!.sire;
    parent.brood = null;
    parent.broodRest = MOTHER_REST;
    const [lo, hi] = b.brood ?? [2, 4];
    const n = lo + Math.floor(Math.random() * (hi - lo + 1));
    // (newborn shrimp and crayfish drop straight to the gravel: the tank's hunters find them in their own time)
    // (born in the Breeder Box, every one is safe)
    const hungry = b.style !== "berried" && !parent.boxed && fish.some((o) => o !== parent && !o.dead && o.swims && o.grow >= 1 && o.def.id !== "seahorse");
    const lives = hungry ? MathUtils.clamp(0.4 + this.cover(), 0.4, 0.95) : 1;
    let born = 0, eaten = 0;
    const [mom, dad] = parent.sex === "m" ? [other, parent.variant] : [parent.variant, other];
    for (let i = 0; i < n; i++) {
      if (!this.roomFor(parent.def.id)) break;
      if (Math.random() >= lives) { eaten++; continue; }
      this.newborn(parent.def.id, parent.pos, crossLooks(parent.def.id, mom, dad), this.bornSize(parent.def.id), parent.boxed && parent.swims);
      born++;
    }
    if (parent.boxed && born) {
      // one message, not two: the box's own note replaces the usual birth announcement
      this.hinted.add(parent.def.id);
      this.host.hud.notify(`🛟 ${parent.name}'s ${born === 1 ? "baby was" : `${born} babies were`} born in the Breeder Box, all safe. Let ${parent.sex === "m" ? "him" : "her"} out now (from the pet card): parents eat their own fry.`, "heart");
      sound.welcome();
    } else if (b.style === "berried") this.announceYoung(parent.def.id, `${parent.name}'s eggs`, born, eaten, "hatched");
    else this.announceYoung(parent.def.id, parent.name, born, eaten, parent.sex === "m" ? "gave birth (seahorse fathers do)" : "gave birth");
    this.host.save();
  }

  /** seconds until the next look at the Breeder Box (a parent left in with fry may eat one) */
  private boxTimer = 20;

  /**
   * The Breeder Box: fry let themselves out once they are grown or too big for it (the slots open at the bottom, as the
   * real boxes have a release), and now and then a grown fish left in with fry of its own kind eats one, as parents do.
   */
  private tendBreederBox(dt: number) {
    const { fish } = this.tank;
    const grown: string[] = [], big: string[] = [];
    for (const f of fish) {
      if (!f.boxed || f.dead) continue;
      if (f.young && f.fitsBox) this.boxYoung.add(f.id); // (a young axolotl outgrows the box long before it is grown)
      else if (this.boxYoung.delete(f.id) || f.young) {
        f.boxed = false;
        f.pos.y -= 0.6;
        (f.young ? big : grown).push(f.name);
      }
    }
    // (forget fry that were eaten, sold or taken out of the box by hand)
    if (this.boxYoung.size) for (const id of this.boxYoung) if (!fish.some((f) => f.id === id && f.boxed)) this.boxYoung.delete(id);
    // a brood grows up together: one message for all of them
    const who = (l: string[]) => (l.length === 1 ? l[0] : l.length === 2 ? `${l[0]} and ${l[1]}` : `${l.length} young fish`);
    if (grown.length) this.host.hud.notify(`🛟 ${who(grown)} ${grown.length === 1 ? "is" : "are"} grown and swam out of the Breeder Box.`);
    if (big.length) this.host.hud.notify(`🛟 ${who(big)} ${big.length === 1 ? "has" : "have"} outgrown the Breeder Box and swam out.`);
    if (grown.length || big.length) this.host.save();
    this.boxTimer -= dt;
    if (this.boxTimer > 0) return;
    this.boxTimer = 25 + Math.random() * 15;
    for (const f of fish) {
      if (!f.boxed || f.young || f.dead || f.def.kind !== "fish" || Math.random() > 0.35) continue;
      const fry = fish.find((o) => o.boxed && o.young && o.def.id === f.def.id && !o.dead && o !== this.host.rig.fish);
      if (!fry) continue;
      fish.splice(fish.indexOf(fry), 1);
      this.tank.bubbles.emit(fry.pos.x, fry.pos.y, fry.pos.z, 0.012, 0.12, 0.5);
      fry.dispose();
      this.host.hud.notify(`${f.name} ate one of the fry in the Breeder Box! Let the grown fish out once the young are born.`, "worried");
      this.host.save();
      return;
    }
  }
  /** young pets seen in the Breeder Box (they leave it when grown) */
  private readonly boxYoung = new Set<number>();

  /** the toast for young born or hatched: how many, and what ate the rest */
  private announceYoung(id: SpeciesId, who: string, born: number, eaten: number, verb: string) {
    const hint = !this.hinted.has(id);
    this.hinted.add(id);
    const EMOJI: Partial<Record<SpeciesId, string>> = { musk: "🐢", dwarf: "🐸", axolotl: "🦎", seahorse: "🐴" };
    const kind = EMOJI[id] ?? (SPECIES[id].kind === "fish" ? "🐟" : SPECIES[id].kind === "snail" ? "🐌" : "🦐");
    let msg = born ? `${kind} ${who} ${verb}: ${born === 1 ? "one baby" : `${born} babies`}!` : `${kind} ${who} ${verb}, but none of the young made it.`;
    if (eaten) msg += ` ${eaten === 1 ? "One was" : `${eaten} were`} eaten: plants give the young somewhere to hide.`;
    else if (born && hint) msg += ` ${YOUNG_NOTE[id] ?? (SPECIES[id].kind === "fish" ? "Their looks come from both parents: watch their colors come in as they grow." : "Their looks come from both parents.")}`;
    this.host.hud.notify(msg, "heart");
    if (born) sound.welcome();
  }

  // ---- egg layers
  /** spawns that are under way: the pair circles the spot for a few seconds, then the eggs are there */
  private readonly spawns: { mom: Pet; dad: Pet; at: Vector3; n: Vector3; t: number }[] = [];

  /** A pair spawns: find the spot their kind uses, swim there together, and lay a clutch. */
  private spawnEggs(mom: Pet, dad: Pet) {
    const def = mom.def.breeds!.eggs!;
    const at = new Vector3(), n = new Vector3();
    if (!this.eggSpot(def.site, mom, at, n)) {
      // a musk turtle with no dry land: the eggs are dropped in the water, where they can't hatch (as in a real tank)
      if (def.site === "deck") {
        mom.broodRest = MOTHER_REST * 2;
        const key = `${mom.def.id}:nodeck`;
        if (!this.hintedLines.has(key)) {
          this.hintedLines.add(key);
          this.host.hud.notify(`🥚 ${mom.name} dropped her eggs in the water, where they can't hatch. Turtles lay on dry land: a Basking Platform gives her somewhere to dig in.`);
        }
      }
      return;
    }
    // swimmers lay together at the spot; crawlers (snails) and turtles just leave the clutch where they are
    const secs = mom.swims && !mom.def.crawl ? 4 + Math.random() * 2 : 0;
    for (const f of mom === dad ? [mom] : [mom, dad]) {
      f.broodRest = SPAWN_REST;
      if (secs && f.swims) {
        f.spawnT = secs;
        f.spawnSpot.copy(n).multiplyScalar(0.15).add(at);
      }
    }
    this.spawns.push({ mom, dad, at, n, t: secs });
  }

  /** spawns finish: the clutch appears if the pair are still alive */
  private layEggs(dt: number) {
    for (const s of [...this.spawns]) {
      s.t -= dt;
      if (s.t > 0) continue;
      this.spawns.splice(this.spawns.indexOf(s), 1);
      const { mom, dad } = s;
      if (mom.dead || dad.dead || mom.listed || dad.listed || !this.tank.fish.includes(mom)) continue;
      const def = mom.def.breeds!.eggs!;
      const [lo, hi] = def.count;
      const n = lo + Math.floor(Math.random() * (hi - lo + 1));
      this.tank.eggs.add({
        s: mom.def.id, m: mom.variant, d: dad.variant, mi: mom.id, di: dad.id,
        x: s.at.x, y: s.at.y, z: s.at.z, nx: s.n.x, ny: s.n.y, nz: s.n.z, t: 0, n, n0: n, k: randomSeed(),
      });
      const key = `${mom.def.id}:eggs`;
      if (!this.hintedLines.has(key)) {
        this.hintedLines.add(key);
        this.host.hud.notify(this.eggHint(mom, dad), "heart");
      }
      this.host.save();
    }
  }

  /** what the player is told the first time a species lays eggs */
  private eggHint(mom: Pet, dad: Pet) {
    const def = mom.def.breeds!.eggs!;
    const who = mom === dad ? mom.name : `${mom.name} and ${dad.name}`;
    const sp = mom.def.name;
    if (def.dud) return `🥚 ${mom.name} laid little white eggs. Nerite eggs only hatch in brackish water, so these never will: they wear away in time, or scrub them off with the Sponge.`;
    switch (def.site) {
      case "aboveWater": return `🥚 ${mom.name} climbed out and laid a clutch on the glass above the water! Leave it to hatch (the babies drop in), or scrub it off with the Sponge.`;
      case "surface": return `🫧 ${dad.name} built a bubble nest, and ${mom.name} spawned with him under it. He guards the eggs and chases everyone off, her too: move her to another habitat if he gets rough.`;
      case "deck": return `🥚 ${mom.name} dug in on the Basking Platform and laid her eggs. They take a long while to hatch.`;
      case "plants": case "floaters": return `🥚 ${who} scattered eggs in the plants. ${sp}s don't look after their eggs: the more plants, the fewer get eaten.`;
      default: return `🥚 ${who} laid a clutch of eggs${def.guard === "both" ? " and are guarding it together" : def.guard ? `, and ${def.guard === "male" ? dad.name : mom.name} guards it` : ""}. Guarding parents chase other fish away.`;
    }
  }

  /** where a species lays: a spot (written to `at`) and the way out of the surface it is on (`n`); false if there's none */
  private eggSpot(site: EggSite, mom: Pet, at: Vector3, n: Vector3): boolean {
    const w = this.world, p = mom.pos;
    const floorSpot = () => {
      at.set(p.x + (Math.random() - 0.5) * 0.6, 0, p.z + (Math.random() - 0.5) * 0.6);
      keepInTank(at, TANK.sand + 0.2, 0.4);
      at.y = w.floorAt(at.x, at.z) + 0.01;
      n.set(0, 1, 0);
      return true;
    };
    const plantSpot = () => {
      if (!w.nearestPlant(p, at)) return false;
      at.x += (Math.random() - 0.5) * 0.2;
      at.z += (Math.random() - 0.5) * 0.2;
      n.set(Math.random() - 0.5, 0.3, Math.random() - 0.5).normalize();
      return true;
    };
    const decorSide = (base: boolean) => {
      let best: (typeof w.obstacles)[number] | null = null, bd = 1e9;
      for (const o of w.obstacles) {
        const d2 = (o.x - p.x) ** 2 + (o.z - p.z) ** 2;
        if (d2 < bd && o.h > 0.25) { bd = d2; best = o; }
      }
      if (!best) return false;
      const hw = best.hollow;
      if (hw && base) {
        // inside a cave, on its floor
        at.set(hw.x, 0, hw.z);
        at.y = w.floorAt(at.x, at.z) + 0.01;
        n.set(0, 1, 0);
        return true;
      }
      n.set(p.x - best.x, 0, p.z - best.z);
      if (n.lengthSq() < 1e-4) n.set(0, 0, 1);
      n.normalize();
      at.set(best.x + n.x * best.r, 0, best.z + n.z * best.r);
      at.y = base ? w.floorAt(at.x, at.z) + 0.04 : best.base + Math.min(best.h * 0.6, 1.2);
      return true;
    };
    const glass = (y: number) => {
      if (TANK.round) {
        const d = Math.hypot(p.x, p.z) || 1;
        const r = bowlRadius(y) - 0.02;
        at.set((p.x / d) * r, y, (p.z / d) * r);
        n.set(-p.x / d, 0, -p.z / d);
        return true;
      }
      // the nearest pane
      const hw = TANK.w / 2 - 0.02, hd = TANK.d / 2 - 0.02;
      const opts: [number, number, number, number][] = [[hw - p.x, 1, 0, 0], [p.x + hw, -1, 0, 0], [hd - p.z, 0, 0, 1], [p.z + hd, 0, 0, -1]];
      opts.sort((a, b) => a[0] - b[0]);
      const [, sx, , sz] = opts[0];
      at.set(sx ? sx * hw : p.x, y, sz ? sz * hd : p.z);
      keepInTank(at, y, 0.15);
      if (sx) at.x = sx * hw;
      if (sz) at.z = sz * hd;
      n.set(-sx, 0, -sz);
      return true;
    };
    switch (site) {
      case "plants":
        return plantSpot() || floorSpot();
      case "floaters":
        if (w.nearestFloater(p, at)) {
          at.y -= 0.04;
          n.set(0, -1, 0);
          return true;
        }
        return plantSpot() || floorSpot();
      case "surface": {
        // a male betta builds under floating plants if he can, else among a plant's top leaves, else where he is
        if (!w.nearestFloater(p, at) && !w.nearestPlant(p, at)) at.copy(p);
        at.y = TANK.level - 0.03;
        keepInTank(at, at.y, 0.35);
        n.set(0, -1, 0);
        return true;
      }
      case "flat":
        return (Math.random() < 0.6 && plantSpot()) || decorSide(false) || glass(MathUtils.clamp(p.y, TANK.sand + 0.4, TANK.level - 0.4));
      case "cave":
        if (w.nearestReef(p, at, "rock")) {
          at.y = w.floorAt(at.x, at.z) + 0.02;
          n.set(0, 1, 0);
          return true;
        }
        return decorSide(true) || floorSpot();
      case "anemone":
        if (w.nearestReef(p, at, "anemone") || w.nearestReef(p, at, "rock")) {
          // at its foot, under the edge of the tentacles on the side where the pair swims
          const dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz) || 1;
          at.x += (dx / d) * 0.42;
          at.z += (dz / d) * 0.42;
          at.y = w.floorAt(at.x, at.z) + 0.03;
          n.set(0, 1, 0);
          return true;
        }
        return decorSide(false) || floorSpot();
      case "glass":
        return glass(MathUtils.clamp(p.y, TANK.sand + 0.3, TANK.level - 0.3));
      case "aboveWater":
        return glass(TANK.level + Math.min(0.18, TANK.head * 0.4));
      case "gravel":
        return floorSpot();
      case "deck": {
        const deck: BaskDeck = { x0: 0, z0: 0, dir: 1, y: 0, len: 1, hw: 0.5 };
        if (!w.baskingDeck(p, deck)) return false;
        at.set(deck.x0 + deck.dir * deck.len * (0.45 + Math.random() * 0.3), deck.y + 0.005, deck.z0 + (Math.random() - 0.5) * deck.hw);
        n.set(0, 1, 0);
        return true;
      }
    }
  }

  /** a fish snaps at eggs near it: among dense plants it may not find them; a nest's eggs are tucked in the bubbles */
  private eatEgg(f: Pet): boolean {
    if (this.host.visiting()) return false;
    const c = this.tank.eggs.nearest(f.pos, f.radius * 0.5 + 0.75 * f.room, f.id);
    if (!c) return false;
    const hidden = c.def.site === "plants" || c.def.site === "floaters" ? this.cover() : c.def.site === "surface" ? 0.4 : 0;
    if (Math.random() < hidden) return false;
    this.tank.eggs.eatOne(c);
    this.tank.bubbles.emit(c.x, c.y, c.z, 0.012, 0.02, 0.3);
    const key = `${c.s}:eaten`;
    if (!this.hintedLines.has(key)) {
      this.hintedLines.add(key);
      const g = c.def.guard;
      this.host.hud.notify(`🥚 ${f.name} is eating the ${SPECIES[c.s].name}'s eggs! ${g ? "The parents try to chase it off." : "Lots of plants hide them better."}`, "worried");
    }
    return true;
  }

  /** clutches develop and hatch; their parents guard them while they last */
  private tendEggs(dt: number, live: boolean) {
    const { fish, eggs } = this.tank;
    for (const f of fish) f.guardSpot = null;
    for (const c of eggs.list) {
      const g = c.def.guard;
      if (!g) continue;
      const ids = g === "both" ? [c.mi, c.di] : [g === "male" ? c.di : c.mi];
      for (const id of ids) {
        const pf = fish.find((o) => o.id === id && !o.dead);
        if (!pf || pf.spawnT > 0) continue;
        pf.guardSpot = c.guard ??= new Vector3().set(c.nx, c.ny, c.nz).multiplyScalar(0.2).add(c.pos);
        pf.guardMate = g === "both" ? (id === c.mi ? c.di ?? -1 : c.mi ?? -1) : -1;
      }
    }
    for (const c of eggs.update(dt, live)) this.hatch(c);
  }

  /** a clutch hatches: as many young as there is room for come out (the rest of the eggs were duds) */
  private hatch(c: Clutch) {
    const { eggs } = this.tank;
    const b = SPECIES[c.s].breeds!;
    const most = b.brood ? b.brood[0] + Math.floor(Math.random() * (b.brood[1] - b.brood[0] + 1)) : c.n;
    const n = Math.min(c.n, most);
    const at = c.pos.clone();
    // babies hatched above the water drop in; turtles hatch on the deck and slip into the water
    if (c.def.site === "aboveWater" || c.def.site === "deck") at.y = TANK.level - 0.35;
    else at.addScaledVector(_n.set(c.nx, c.ny, c.nz), 0.1);
    keepInTank(at, at.y, 0.3);
    let born = 0;
    for (let i = 0; i < n && this.roomFor(c.s); i++) {
      this.newborn(c.s, at, crossLooks(c.s, c.m, c.d), this.bornSize(c.s));
      born++;
    }
    eggs.remove(c);
    const mom = this.tank.fish.find((o) => o.id === c.mi)?.name;
    this.announceYoung(c.s, mom ? `${mom}'s eggs` : `The ${SPECIES[c.s].name} eggs`, born, 0, "hatched");
    this.host.save();
  }

  private tryHunt() {
    const { tank } = this;
    const fish = tank.fish;
    const hunters = fish.filter((f) => f.def.hunts && !f.sick && f.grow >= 1);
    if (!hunters.length) return;
    const prey = fish.filter((f) => f.def.kind === "snail" && f.def.breeds?.when === "dirty" && !f.listed && f !== this.host.rig.fish).sort((a, b) => a.grow - b.grow);
    if (!prey.length) return;
    const hunter = hunters[Math.floor(Math.random() * hunters.length)];
    if (hunter.hunger > 85 && Math.random() < 0.6) return; // full up
    const victim = prey[0];
    fish.splice(fish.indexOf(victim), 1);
    tank.bubbles.emit(victim.pos.x, victim.pos.y + 0.1, victim.pos.z, 0.012, 0.15, 0.6);
    tank.dropShell(victim);
    hunter.hunger = Math.min(100, hunter.hunger + 30);
    this.host.hud.notify(`🐌 ${hunter.name} the assassin snail ate a ${victim.def.name}!`);
    this.host.save();
  }

  /**
   * Cleaners (a cleaner shrimp's station, a cleaner wrasse's visits): every fish close to one has parasites and dead
   * skin picked off, so it slowly gets healthier and calmer. Each fish counts once, however many cleaners are by it.
   */
  private cleanStations(dt: number) {
    const fish = this.tank.fish;
    const cleaners = fish.filter((c) => c.def.cleaner && !c.dead && !c.sick);
    if (!cleaners.length) return;
    for (const f of fish) {
      if (f.dead || f.def.kind !== "fish" || f.def.cleaner) continue;
      const by = cleaners.some((c) => c.pos.distanceToSquared(f.pos) < (c.radius + f.radius + 0.35 * f.room) ** 2);
      if (!by) continue;
      f.health = Math.min(100, f.health + dt * 0.8);
      f.happiness = Math.min(100, f.happiness + dt * 0.4);
    }
  }

  /** Crabs and crayfish prey on tank mates now and then (what each may catch is its `predator` data). */
  private tryPredation() {
    const { tank } = this;
    const { fish, bubbles } = tank;
    const { hud, rig } = this.host;
    for (const hunter of [...fish]) {
      const pr = hunter.def.predator;
      if (!pr || hunter.dead || hunter.sick || hunter.grow < 1 || !fish.includes(hunter)) continue;
      if (hunter.hunger > 85 && Math.random() < 0.6) continue; // full up
      if (Math.random() > pr.chance) continue;
      const prey = fish.filter((v) => {
        if (v === hunter || v.dead || (v.def.predator && v.def.kind === "shrimp")) return false; // (crabs and crayfish stay out of each other's way)
        if (v.listed) return false; // on sale: the server holds it for a buyer
        if (v === rig.fish) return false; // the pet you're swimming as is safe (as from dying and climbing out)
        if (v.boxed !== hunter.boxed) return false; // the Breeder Box's walls are between them
        const d = v.def;
        // big shellfish shut too tight for a crab or a turtle: only the reef's shell crackers (octopus, mantis shrimp,
        // pufferfish) get into a pearl oyster
        if (d.pearls) return !!pr.snails && hunter.def.water === "salt";
        if (d.kind === "snail") return !!pr.snails && v.remains === "shell"; // (nothing eats a sea star)
        if (d.kind === "shrimp") return pr.shrimp === "any" || (pr.shrimp === "small" && (v.grow < 1 || d.size <= 0.3)) || (pr.shrimp === "baby" && v.grow < 1);
        if (pr.fish === "fry") return v.grow < 1;
        if (pr.fish === "slow") return d.speed <= 0.6 && d.bioload <= 0.6 || d.depth[1] <= 0.4 && d.bioload <= 0.6;
        if (pr.fish === "nip") return d.speed <= 0.6 && d.depth[0] >= 0.15;
        // a lionfish swallows any fish under about half its own length
        if (pr.fish === "small") return d.id !== hunter.def.id && !d.predator && v.def.size * v.grow <= hunter.def.size * 0.55;
        return false;
      }).sort((a, b) => a.grow - b.grow || a.def.bioload - b.def.bioload);
      const victim = prey[0];
      if (!victim) continue;
      const who = `${hunter.name} the ${hunter.def.name.toLowerCase()}`;
      if (pr.fish === "nip" && victim.def.kind === "fish") {
        // only a nip: it hurts and upsets the fish but doesn't kill it
        victim.health = Math.max(5, victim.health - 15);
        victim.happiness = Math.max(0, victim.happiness - 20);
        victim.tearFins(15);
        bubbles.emit(victim.pos.x, victim.pos.y, victim.pos.z, 0.012, 0.12, 0.5);
        hud.notify(`🦞 ${who} nipped ${victim.name}!`, "sick");
      } else {
        fish.splice(fish.indexOf(victim), 1);
        bubbles.emit(victim.pos.x, victim.pos.y + 0.1, victim.pos.z, 0.012, 0.15, 0.6);
        if (victim.remains === "shell") tank.dropShell(victim);
        else victim.dispose();
        hunter.hunger = Math.min(100, hunter.hunger + 30);
        hud.notify(`${hunter.def.id === "octopus" ? "🐙" : hunter.def.id === "mantis" ? "🦐" : hunter.def.kind === "shrimp" ? "🦀" : "🐟"} ${who} ${pr.verb ?? "caught"} ${victim.name} the ${victim.def.name.toLowerCase()}!`, "sick");
      }
      this.host.save();
    }
  }

  /** plants grow, spread and suffer (systems/plants.ts), a step a second */
  growPlants(dt: number) {
    if ((this.plantClock += dt) < 1) return;
    const step = this.plantClock;
    this.plantClock = 0;
    const { tank } = this;
    const { state, env, items, hud } = { ...tank, hud: this.host.hud };
    const rate = GROW_RATE * growthOn(state.env.nutrients) * (0.5 + 0.5 * (state.env.cleanliness / 100)) * (1 + 0.4 * env.lightPower * env.lightK(state.time));
    let changed = false;
    for (const it of [...state.items]) {
      if (!isPlant(it) || it.dead) continue;
      const c = catalogById(it.id), trouble = troubleAt(c, items.plantFoot(it), it.size, env.humidity), was = it.ill ?? 0, look = wiltOf(it);
      if (trouble) {
        it.ill = Math.min(PLANT_DIES, was + step);
        const key = `${it.uid}:${it.ill >= PLANT_WARNS[1] ? 2 : 1}`;
        if (it.ill >= PLANT_DIES) {
          it.dead = true;
          delete it.ill;
          changed = true;
          hud.notify(`Your ${c.name} died. Clear it away in Decorate.`, "warning");
        } else if (it.ill >= PLANT_WARNS[0] && !this.plantWarned.has(key)) {
          this.plantWarned.add(key);
          const t = TROUBLE_TEXT[trouble], mins = Math.max(1, Math.round((PLANT_DIES - it.ill) / 60));
          hud.notify(`Your ${c.name} ${t.is}. ${t.fix} It has about ${mins} min.`, "warning");
        }
      } else {
        if (was) {
          it.ill = was - step * 4 > 0 ? was - step * 4 : undefined;
          if (!it.ill) for (const n of [1, 2]) this.plantWarned.delete(`${it.uid}:${n}`);
        }
        if (it.chewed) it.chewed = it.chewed > LEAVES.heal * step ? +(it.chewed - LEAVES.heal * step).toFixed(4) : undefined;
        if (!it.up && !c.floating && !was) {
          const size = it.size ?? 1;
          if (size < PLANT_FULL) {
            it.size = +Math.min(PLANT_FULL, size + rate * step).toFixed(4);
            items.dress(it);
          } else if (c.spreads && Math.random() < step / 120 && !tankFull(it.id, state.items) && state.items.filter((o) => o.id === it.id).length < 6 && items.spread(it)) {
            changed = true;
            hud.notify(`Your ${c.name} put out a young plant.`, "sprout");
          }
        }
      }
      items.dress(it); // (the water may have risen over it or left it dry)
      if (wiltOf(it) !== look) {
        changed = true;
      }
    }
    // growth and trouble feed the oxygen total
    if (changed || Math.random() < 0.1) tank.refreshPlants();
    if (changed) this.host.save();
  }

  private plantClock = 0;
  private readonly plantWarned = new Set<string>();

  /** duckweed grows faster in clean, lit water, buds new rafts, and smothers the surface when left alone */
  growDuckweed(dt: number) {
    const { tank } = this;
    const { state, env, items } = tank;
    if (!state.items.some((it) => catalogById(it.id).floating)) return;
    const rate = growthOn(state.env.nutrients) * (0.4 + 0.6 * (state.env.cleanliness / 100)) * (1 + 0.25 * env.lightPower * env.lightK(state.time));
    const born = items.growFloaters(dt, rate, 6, maxItems());
    if (born) {
      tank.refreshPlants();
      tank.ripples.emit(born.x, born.z, 0.4, 0.3);
      this.host.save();
    }
    const cover = items.surfaceCover();
    if (cover > 3.2 && !this.coverWarned) {
      this.coverWarned = true;
      this.host.hud.notify(`Duckweed is covering the surface and blocking air. ${state.tools?.includes("net") ? "Scoop some out with the Net!" : "A net from Shop → Tools scoops it out."}`, "sprout");
    } else if (cover < 2.4) this.coverWarned = false;
    // sizes feed the oxygen total, so keep it fresh now and then
    if (Math.random() < dt * 0.2) tank.refreshPlants();
  }
}
