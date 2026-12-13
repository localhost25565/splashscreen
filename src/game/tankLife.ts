// Life in the tank, tick by tick: what each pet sees of the tank (PetWorld), its needs, eating, health, sickness and
// dying of neglect; babies, assassin snails, predators and cleaners; and duckweed spreading over the surface.
import { MathUtils, Vector3, type Camera } from "three";
import { HUNGER_PACE, PAY, SG_RANGE, SPECIES, TANK, WATER_NAMES, catalogById, crossLooks, maxItems, maxPets, mixedTank, petHappyTank, randomSeed, sgText, sizeFromSeed, tankOrBigger, tankSize, tankSteps, type FoodType, type SpeciesId, type WaterKind } from "#config";
import type { Pet, PetWorld } from "#entities/pets";
import { sound } from "#audio";
import type { CameraRig } from "#controls/player";
import type { FishSave } from "#save";
import { isRestTime } from "#systems/daynight";
import { fmtMoney, type Hud } from "#ui/hud";
import type { IconName } from "#ui/icons";
import type { PovControls } from "#ui/joystick";
import { nameList, unusedName } from "./names";
import type { Tank } from "./tank";

export interface TankLifeHost {
  hud: Hud;
  /** grazing's quiet "+$" floats above the pet, seen through this camera */
  camera: Camera;
  /** the camera rig and controls: the pet the player is swimming as is theirs to steer */
  rig: CameraRig;
  pov: PovControls;
  /** another player's tank is on screen: its pets swim, rest and animate, but nothing in it changes, earns or saves */
  visiting(): boolean;
  earn(cents: number, why: string | null, at: Vector3 | null, sx?: number, sy?: number, ic?: IconName): void;
  save(): void;
}

/** seconds between tries at a baby, and at a hunt (assassin snails, crabs and other predators) */
const BREED_EVERY = 25, HUNT_EVERY = 40;
/** seconds a livebearer mother rests after a brood before she can carry another */
const MOTHER_REST = 150;
/** cleanliness below which the water itself wears pets down */
const FILTHY = 25;

export class TankLife {
  /** what the pets can see and do in the tank (dt, time, temp, oxygen are set by the frame loop each frame) */
  readonly world: PetWorld;
  /** pets already told about being hungry (so the hint shows once per hungry spell) */
  private readonly hungerHinted = new Set<number>();
  /** species whose first baby has been explained already */
  private readonly hinted = new Set<SpeciesId>();
  /** other one-time explanations already given ("guppy:mated") */
  private readonly hintedLines = new Set<string>();
  /** livebearer mothers resting after a brood: pet id → seconds left before she can carry another */
  private readonly resting = new Map<number, number>();
  private readonly schoolSum = new Map<SpeciesId, { x: number; y: number; z: number; n: number }>();
  private breedTimer = BREED_EVERY;
  private huntTimer = HUNT_EVERY;
  /** algae grazed off since the last little payout */
  private grazeAcc = 0;
  private coverWarned = false;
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
      nearestFood: (p, out, diet) => food.nearest(p, out, 7, false, diet),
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
      night: false,
      player: null,
      nearestAlgae: (p, out) => cleaning.nearestAlgae(p, out, 7),
      nibbleAlgae: (p) => {
        if (!cleaning.nibbleAlgae(p, 1.2, nib)) return false;
        // a happy little crunch: a few bubbles, and the glass is a touch cleaner
        bubbles.emit(p.x, p.y, p.z, 0.03, 0.02, 0.4);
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
      nearestFloater: (p, out) => items.nearestFloater(p, out),
      nearestReef: (p, out, what) => items.nearestReef(p, out, what),
      fish,
      puff(x, y, z) {
        for (let i = 0; i < 3; i++) bubbles.emit(x, y, z, 0.12, 0.05, 0.5);
        if (y > TANK.h - 0.8) ripples.emit(x, z, 0.45, 0.35); // a gulp at the surface
      },
      nibblePlant: (f, floating) => {
        if (host.visiting()) return; // a visit only looks: nobody's plants get eaten or uprooted
        // a bite: a few leaf bits drift off, now and then it fouls the water, and a well-chewed plant can come up by the roots
        for (let i = 0; i < 3; i++) bubbles.emit(f.pos.x, f.pos.y, f.pos.z, 0.04, 0.06, 0.3);
        if (Math.random() < 0.15) cleaning.addWaste(f.pos.x, f.pos.y - 0.2, f.pos.z);
        if (floating) {
          // the raft shrinks a little with every bite, and is gone when it's eaten up
          if (items.nibbleFloater(f.pos, 1.2)) {
            tank.refreshPlants();
            hud.toast(`${f.name} ate a whole raft of duckweed.`, "sprout");
            host.save();
          } else tank.refreshPlants();
        } else if (Math.random() < 0.04) {
          const it = items.uprootNear(f.pos, 0.8);
          if (it) {
            tank.refreshPlants();
            sound.nope();
            hud.toast(`${f.name} chewed a plant loose! Tap it to replant.`, "sprout");
            host.save();
          }
        }
      },
      digGravel: (f) => {
        if (host.visiting()) return;
        // kicks up sand, leaves extra waste, and now and then digs up a plant
        for (let i = 0; i < 4; i++) bubbles.emit(f.pos.x, f.pos.y, f.pos.z, 0.045, 0.08, 0.3);
        if (Math.random() < 0.22) cleaning.addWaste(f.pos.x, f.pos.y, f.pos.z);
        if (Math.random() < 0.06) {
          const it = items.uprootNear(f.pos, 1.0);
          if (it) {
            tank.refreshPlants();
            sound.nope();
            hud.toast(`${f.name} dug up a plant! Tap it to replant.`, "sprout");
            host.save();
          }
        }
      },
    };
  }

  /** a new tank was loaded: hunger hints start afresh */
  reset() {
    this.hungerHinted.clear();
  }

  /** One tick for every pet, then the tank's own events. `live` is false on a visit: needs, babies and hunts stand still. */
  update(dt: number, live: boolean) {
    this.updatePets(dt);
    this.separatePets();
    if (live) this.cleanStations(dt);
    if (live) this.carryBroods(dt);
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
    this.host.hud.floatAt(`+$${fmtMoney(cents)}`, at, this.host.camera);
  }

  private updatePets(dt: number) {
    const { tank, world, schoolSum, hungerHinted, fwd, mouth } = this;
    const { state, env, fish, corpses, food, bubbles, ripples } = tank;
    const { hud, rig, pov } = this.host;
    const visiting = this.host.visiting();
    for (const s of schoolSum.values()) s.x = s.y = s.z = s.n = 0;
    for (const f of fish) {
      const s = schoolSum.get(f.def.id)!;
      s.x += f.pos.x; s.y += f.pos.y; s.z += f.pos.z; s.n++;
    }
    world.night = isRestTime(state.time); // in-game 9pm–7am
    world.player = rig.inPov && rig.fish && !rig.fish.dead ? rig.fish : null;
    const inp = tank.envInputs();
    const ratio = env.crowd(inp);
    const crowdScore = ratio <= 1 ? 1 : Math.max(0, 1 - (ratio - 1) * 1.5);
    const e = state.env;
    const cleanScore = e.cleanliness / 100;
    const species = Object.fromEntries((Object.keys(SPECIES) as SpeciesId[]).map((id) => [id, 0])) as Record<SpeciesId, number>;
    for (const f of fish) species[f.def.id]++;
    const o2Score = MathUtils.clamp((e.oxygen - 15) / 45, 0, 1);

    const dying: Pet[] = [];
    const hungryNow: string[] = [];
    for (const f of fish) {
      const controlled = rig.fish === f && (rig.mode === "pov" || rig.mode === "toPov");
      if (controlled) {
        rig.drive(pov.input, world, (x, y, z) => bubbles.emit(x, y, z, 0.03, 0.07, 0.25));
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
      if (f.hunger < (controlled ? 100 : 97)) {
        fwd.set(0, 0, 1).applyQuaternion(f.model.root.quaternion);
        mouth.copy(f.pos).addScaledVector(fwd, f.model.noseZ * 0.92);
        const r = Math.max(0.2, f.model.length * 0.35);
        let ate = food.eatAt(mouth, controlled ? r * 1.6 : r, f.model.down + 0.3, f.def.diet);
        if (!ate && controlled) {
          mouth.copy(f.pos).addScaledVector(fwd, f.model.noseZ * 0.45); // the head
          ate = food.eatAt(mouth, Math.max(0.25, f.model.radius * 1.2), f.model.down + 0.3, f.def.diet);
        }
        if (ate) {
          this.onEat(f, ate);
          if (mouth.y > TANK.h - 0.5) ripples.emit(mouth.x, mouth.z, 0.32, 0.4); // snapped it up at the surface
        }
      }

      // stats
      f.tick(dt);
      f.hunger = Math.max(0, f.hunger - f.def.hungerRate * HUNGER_PACE * dt);
      const crawl = f.def.crawl;
      if (crawl) {
        // shrimp & snails graze film off everything: a little free cleaning, and they never starve in a healthy tank
        e.cleanliness = Math.min(100, e.cleanliness + crawl.tidy * env.dilution(tank.plants.count) * dt * (0.4 + 0.6 * f.grow));
        if (f.hunger < 85 && e.cleanliness > 35) f.hunger = Math.min(100, f.hunger + crawl.graze * dt);
      }
      // the wrong salinity drags everything down: a pet in water far from its own can't be happy however well it's kept
      const salty = env.salinityScore(f.def);
      const target = 100 * (0.3 * MathUtils.clamp(f.hunger / 60, 0, 1) + 0.2 * cleanScore + 0.2 * o2Score + 0.2 * env.tempScore(f.def.tempMin, f.def.tempMax) + 0.1 * crowdScore) * (0.35 + 0.65 * salty);
      this.speciesNeeds(f, species, ratio, salty);
      // a fish whose species needs aren't met is less happy (up to 30%)
      f.happiness += (target * (0.7 + 0.3 * f.need) - f.happiness) * Math.min(1, dt * 0.06);
      // trouble drains health gently and in proportion: starving or gasping hurts most, a gloomy mood only a little (a pet takes ~15 min to wear down)
      let drain = 0;
      if (f.hunger <= 0) drain += 0.1;
      if (e.oxygen < 10) drain += 0.15;
      // osmotic shock: a freshwater pet in salt water (or the other way round) wears down fast
      if (salty < 0.5) drain += 0.12 * (1 - salty / 0.5);
      if (this.filthyFor(f)) drain += 0.02 + (1 - e.cleanliness / FILTHY) * 0.04;
      if (f.happiness < 30) drain += 0.03 + ((30 - f.happiness) / 30) * 0.04;
      const suffering = drain > 0;
      // a sick fish heals slowly in good care, and quickly with medicine
      const mend = f.sick ? (f.treated > 0 ? 0.8 : 0.05) : 0.25;
      if (f.treated > 0) f.treated = Math.max(0, f.treated - dt);
      f.health = MathUtils.clamp(f.health + (suffering ? -drain : mend) * dt, 0, 100);
      if (!f.sick && f.health < 30) {
        f.sick = true;
        hud.toast(`${f.name} is sick! Fix the tank, then give medicine (Tank → Pets).`, "sick");
      } else if (f.sick && f.health > 55) {
        f.sick = false;
        f.treated = 0;
        hud.toast(`${f.name} feels better!`, "happy");
      }
      f.updateTint();
      // a friendly heads-up long before hunger can hurt
      if (f.hunger < 30 && !f.dead && !hungerHinted.has(f.id)) {
        hungerHinted.add(f.id);
        hungryNow.push(f.name);
      } else if (f.hunger > 55) hungerHinted.delete(f.id);

      // neglect: zero health for a long stretch (with a warning first) is fatal
      if (f.health <= 0 && !controlled) {
        f.critical += dt;
        if (f.critical > 90 && !f.warned) {
          f.warned = true;
          hud.toast(`${f.name} is very weak! Feed them and fix the water, quick!`, "warning");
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
          tank.cleaning.addWaste(poopAt.x, poopAt.y, poopAt.z, MathUtils.clamp((f.def.size * sizeFromSeed(f.seed)) / 0.8, 0.55, 1.7));
        }
      }
      // idle bubbles
      if (f.breathesBubbles && Math.random() < dt * 0.08) bubbles.emit(f.pos.x, f.pos.y + 0.05, f.pos.z, 0.03, 0.02, 0.5);
    }

    if (!visiting && hungryNow.length) {
      hud.toast(`${nameList(hungryNow)} ${hungryNow.length === 1 ? "is" : "are"} getting hungry. Drop in a pinch of food!`, "feed");
    }
    for (const f of dying) {
      fish.splice(fish.indexOf(f), 1);
      sound.nope();
      if (f.remains === "dissolve") {
        tank.shrimpGone(f);
        hud.toast(`${f.name} passed away from neglect. Shrimp break down fast: the water is getting dirty and algae is spreading.`, "heartBroken");
      } else if (f.remains === "shell") {
        tank.dropShell(f);
        hud.toast(`${f.name} passed away from neglect. Their empty shell sank to the gravel: scrub it up with the cleaning tool.`, "heartBroken");
      } else {
        corpses.push(f);
        f.die();
        hud.toast(`${f.name} passed away from neglect. Tap ${f.name} to say goodbye.`, "heartBroken");
      }
      this.host.save();
    }
    // the departed float at the surface; left too long they foul the water
    for (const f of corpses) {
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
  private speciesNeeds(f: Pet, count: Record<SpeciesId, number>, crowd: number, salty = 1) {
    const { state, plants } = this.tank;
    const r = f.def.habitat?.({ count, plants: plants.count, crowd, cleanliness: state.env.cleanliness, corals: plants.corals, anemones: plants.anemones, rock: plants.rock }) ?? { need: 1, note: null };
    const mix = mixedTank(f.def, count); // bullies and hunters in the same tank (config/species/interactions.ts)
    // a tank smaller than it's happy in: cramped, more so for each size it is short of
    const short = tankSteps(tankSize(), petHappyTank(f.def.id));
    if (short > 0) {
      const cramp = Math.min(0.6, short * 0.3);
      if (cramp > Math.max(1 - r.need, mix.penalty)) { r.note = `Cramped: wants ${tankOrBigger(petHappyTank(f.def.id))}`; }
      r.need -= cramp;
    }
    f.need = Math.max(0.2, r.need - mix.penalty);
    f.note = f.need < 0.95 ? (mix.note && mix.penalty >= 1 - r.need ? mix.note : r.note ?? mix.note) : null; // whichever problem is the bigger one
    if (this.filthyFor(f)) f.note = "Suffering: the water is filthy. Scrub the tank";
    // the wrong water outranks everything else on the card
    if (salty < 0.95) f.note = this.salinityNote(f.def.water ?? "fresh", salty);
  }

  /** what a pet's card says when the salinity is wrong for it */
  private salinityNote(want: WaterKind, salty: number) {
    const sg = this.tank.env.salinity, [lo, hi] = SG_RANGE[want];
    const bad = salty < 0.5;
    if (want === "fresh") return bad ? "Suffering: the water is salty, it needs fresh water" : "The water is a little salty for it";
    if (sg < lo) return bad ? `Suffering: it needs ${WATER_NAMES[want]} (SG ${sgText(lo)}–${sgText(hi)})` : "The water isn't quite salty enough: add salt mix";
    return bad ? "Suffering: the water is far too salty. Top it off or do a fresh water change" : "The water is too salty: top it off with fresh water";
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
        const min = (a.model.radius + b.model.radius) * 0.5;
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

  private onEat(f: Pet, type: FoodType) {
    const wasHungry = f.hunger < 70;
    if (type === "flake") {
      f.hunger = Math.min(100, f.hunger + 9);
      f.happiness = Math.min(100, f.happiness + 1);
    } else {
      f.hunger = Math.min(100, f.hunger + 35);
      f.happiness = Math.min(100, f.happiness + 6);
    }
    this.tank.state.stats.fed++;
    if (Math.random() < (type === "flake" ? 0.3 : 0.8) * f.def.bioload * (f.def.messy ?? 1)) f.digest.push(8 + Math.random() * 10);
    if (wasHungry) this.host.earn(type === "flake" ? PAY.feedFlake : PAY.feedPellet, null, f.pos);
  }

  // ---- babies & assassin snails
  // Pest snails (ramshorn, trumpet, pond) boom in a dirty or overfed tank; cherry shrimp breed when
  // the tank is clean and everyone is happy; assassin snails keep the pest snails in check.

  /** A newborn next to its mother (or its one parent): a baby of `variant`, `grow` of full size. */
  private newborn(parent: Pet, variant: string, grow: number) {
    const { state, fish } = this.tank;
    const s: FishSave = {
      id: state.nextId++,
      species: parent.def.id,
      variant,
      seed: randomSeed(),
      grow,
      bred: true,
      name: unusedName(fish),
      hunger: 80,
      happiness: 75,
      health: 100,
      x: parent.pos.x + (Math.random() - 0.5) * 0.3,
      y: parent.pos.y - (parent.swims ? 0.1 : 0),
      z: parent.pos.z + (parent.swims ? (Math.random() - 0.5) * 0.2 : 0),
    };
    state.fish.push(s);
    return this.tank.spawn(s);
  }

  private addBaby(parent: Pet) {
    this.newborn(parent, parent.variant, 0.4);
    const dirty = parent.def.breeds!.when === "dirty";
    this.host.hud.toast(
      this.hinted.has(parent.def.id)
        ? `${dirty ? "🐌" : "🦐"} A baby ${parent.def.name} hatched!`
        : dirty
          ? `🐌 A baby ${parent.def.name} hatched! A messy or overfed tank makes them multiply. An assassin snail keeps them in check.`
          : `🦐 A baby ${parent.def.name} hatched! Happy shrimp in a clean tank make families.`,
    );
    this.hinted.add(parent.def.id);
  }

  /** the tank suits a clean-water breeder right now: its kind happy, fed and warm enough, the water clean */
  private goodForBabies(id: SpeciesId, mine: Pet[]) {
    const { env, state } = this.tank;
    const happy = mine.reduce((a, f) => a + f.happiness, 0) / mine.length;
    const fed = mine.reduce((a, f) => a + f.hunger, 0) / mine.length;
    return happy >= 65 && fed >= 40 && state.env.cleanliness >= 60 && env.tempScore(SPECIES[id].tempMin, SPECIES[id].tempMax) >= 1;
  }

  private tryBreed() {
    const { state, fish, food } = this.tank;
    const e = state.env;
    for (const id of Object.keys(SPECIES) as SpeciesId[]) {
      if (fish.length >= maxPets()) return;
      const b = SPECIES[id].breeds;
      if (!b) continue;
      const mine = fish.filter((f) => f.def.id === id && !f.dead);
      if (!mine.length) continue;
      if (b.style === "livebearer") {
        this.tryMate(id, mine);
        continue;
      }
      const adults = mine.filter((f) => f.grow >= 1 && !f.sick);
      if (adults.length < b.need || mine.length >= b.max) continue;
      let ok: boolean;
      if (b.when === "dirty") ok = e.cleanliness < 70 || food.settledCount() >= 6;
      else ok = this.goodForBabies(id, mine);
      if (ok && Math.random() < (b.when === "dirty" ? 0.55 : 0.3)) this.addBaby(adults[Math.floor(Math.random() * adults.length)]);
    }
  }

  // ---- livebearers (guppies)
  // A grown, healthy female with a grown male in a clean, happy tank may fall pregnant. She carries the brood for the
  // species' gestation (her belly swells and the gravid spot darkens: see uGravid), then drops a few live fry whose
  // looks mix hers and the father's. Grown fish eat newborn fry they find in the open, so plants decide how many live.

  /** a grown, healthy female in a tank fit for babies may fall pregnant by one of the grown males */
  private tryMate(id: SpeciesId, mine: Pet[]) {
    const b = SPECIES[id].breeds!;
    const ready = (f: Pet) => f.grow >= 1 && !f.sick && f.health >= 60;
    const males = mine.filter((f) => f.sex === "m" && ready(f));
    const females = mine.filter((f) => f.sex === "f" && ready(f) && !f.brood && !this.resting.has(f.id));
    const carrying = mine.filter((f) => f.brood).length;
    // fry already on the way count toward the species' cap
    if (!males.length || !females.length || mine.length + carrying * (b.brood?.[0] ?? 1) >= b.max) return;
    // crowded fish don't breed
    if (!this.goodForBabies(id, mine) || this.tank.env.crowd(this.tank.envInputs()) >= 1 || Math.random() >= 0.3) return;
    const mom = females[Math.floor(Math.random() * females.length)];
    const dad = males[Math.floor(Math.random() * males.length)];
    mom.brood = { t: 0, sire: dad.variant };
    const key = `${id}:mated`;
    if (!this.hintedLines.has(key)) {
      this.hintedLines.add(key);
      this.host.hud.toast(`💕 ${mom.name} is expecting! Watch her belly grow round. Plants give the fry somewhere to hide when they come.`);
    }
    this.host.save();
  }

  /** pregnancies move along (paused while she is ill or starving); a brood that is due is born */
  private carryBroods(dt: number) {
    for (const [id, left] of this.resting) {
      if (left <= dt) this.resting.delete(id);
      else this.resting.set(id, left - dt);
    }
    for (const f of this.tank.fish) {
      const br = f.brood;
      if (!br || f.dead) continue;
      if (f.sick || f.hunger < 10) continue;
      br.t = Math.min(1, br.t + dt / (f.def.breeds?.gestation ?? 240));
      if (br.t >= 1) this.giveBirth(f);
    }
  }

  /** she drops her fry: their looks mix both parents; grown fish snap up some of those with nowhere to hide */
  private giveBirth(mom: Pet) {
    const { fish, plants, items } = this.tank;
    const b = mom.def.breeds!;
    const sire = mom.brood!.sire;
    mom.brood = null;
    this.resting.set(mom.id, MOTHER_REST);
    const [lo, hi] = b.brood ?? [2, 4];
    const n = lo + Math.floor(Math.random() * (hi - lo + 1));
    // cover: rooted plants and floating ones (fry hide right under the surface too)
    const cover = plants.count + Math.round(items.surfaceCover());
    const hungry = fish.some((o) => o !== mom && !o.dead && o.swims && o.grow >= 1);
    const lives = hungry ? MathUtils.clamp(0.4 + 0.15 * cover, 0.4, 0.95) : 1;
    let born = 0, eaten = 0;
    for (let i = 0; i < n; i++) {
      if (fish.length >= maxPets() || fish.filter((o) => o.def.id === mom.def.id).length >= b.max) break;
      if (Math.random() >= lives) { eaten++; continue; }
      this.newborn(mom, crossLooks(mom.def.id, mom.variant, sire), 0.22);
      born++;
    }
    const name = mom.name;
    const hint = !this.hinted.has(mom.def.id);
    this.hinted.add(mom.def.id);
    let msg = born ? `🐟 ${name} had ${born === 1 ? "a baby" : `${born} babies`}!` : `🐟 ${name} gave birth, but none of the fry made it.`;
    if (eaten) msg += ` ${eaten === 1 ? "One was" : `${eaten} were`} eaten: ${cover ? "more plants" : "plants"} give fry somewhere to hide.`;
    else if (born && hint) msg += " Their looks mix both parents: watch their colors come in as they grow.";
    this.host.hud.toast(msg);
    if (born) sound.welcome();
    this.host.save();
  }

  private tryHunt() {
    const { tank } = this;
    const fish = tank.fish;
    const hunters = fish.filter((f) => f.def.hunts && !f.sick && f.grow >= 1);
    if (!hunters.length) return;
    const prey = fish.filter((f) => f.def.kind === "snail" && f.def.breeds?.when === "dirty" && f !== this.host.rig.fish).sort((a, b) => a.grow - b.grow);
    if (!prey.length) return;
    const hunter = hunters[Math.floor(Math.random() * hunters.length)];
    if (hunter.hunger > 85 && Math.random() < 0.6) return; // full up
    const victim = prey[0];
    fish.splice(fish.indexOf(victim), 1);
    tank.bubbles.emit(victim.pos.x, victim.pos.y + 0.1, victim.pos.z, 0.03, 0.15, 0.6);
    tank.dropShell(victim);
    hunter.hunger = Math.min(100, hunter.hunger + 30);
    this.host.hud.toast(`🐌 ${hunter.name} the assassin snail ate a ${victim.def.name}!`);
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
      const by = cleaners.some((c) => c.pos.distanceToSquared(f.pos) < (c.radius + f.radius + 0.35) ** 2);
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
        if (v === rig.fish) return false; // the pet you're swimming as is safe (as from dying and climbing out)
        const d = v.def;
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
        bubbles.emit(victim.pos.x, victim.pos.y, victim.pos.z, 0.03, 0.12, 0.5);
        hud.toast(`🦞 ${who} nipped ${victim.name}!`, "sick");
      } else {
        fish.splice(fish.indexOf(victim), 1);
        bubbles.emit(victim.pos.x, victim.pos.y + 0.1, victim.pos.z, 0.03, 0.15, 0.6);
        if (victim.remains === "shell") tank.dropShell(victim);
        else victim.dispose();
        hunter.hunger = Math.min(100, hunter.hunger + 30);
        hud.toast(`${hunter.def.id === "mantis" ? "🦐" : hunter.def.kind === "shrimp" ? "🦀" : "🐟"} ${who} ${pr.verb ?? "caught"} ${victim.name} the ${victim.def.name.toLowerCase()}!`, "sick");
      }
      this.host.save();
    }
  }

  /** duckweed grows faster in clean, lit water, buds new rafts, and smothers the surface when left alone */
  growDuckweed(dt: number) {
    const { tank } = this;
    const { state, env, items } = tank;
    if (!state.items.some((it) => catalogById(it.id).floating)) return;
    const rate = (0.4 + 0.6 * (state.env.cleanliness / 100)) * (1 + 0.25 * env.lightPower * env.lightK(state.time));
    const born = items.growFloaters(dt, rate, 6, maxItems());
    if (born) {
      tank.refreshPlants();
      tank.ripples.emit(born.x, born.z, 0.4, 0.3);
      this.host.save();
    }
    const cover = items.surfaceCover();
    if (cover > 3.2 && !this.coverWarned) {
      this.coverWarned = true;
      this.host.hud.toast("Duckweed is covering the surface and blocking air. Skim it with the Clean tool!", "sprout");
    } else if (cover < 2.4) this.coverWarned = false;
    // sizes feed the oxygen total, so keep it fresh now and then
    if (Math.random() < dt * 0.2) tank.refreshPlants();
  }
}
