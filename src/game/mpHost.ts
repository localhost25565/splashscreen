// What multiplayer (net/multiplayer.ts) does to your own game: finding, taking and giving pets in any of your tanks, money, and
// gifts from the admin page. It works on the tank on screen (live) and on the tanks on the shelf (their saves), also
// while you visit someone. main.ts makes one; the tests (tests/) make one for each pretend device.
import { cleanFish, type FishSave, type GameState } from "#save";
import { petMinTank, petWater, SPECIES, TANK_SIZES, WATER_NAMES, tankOrBigger, TANK_UPGRADES, catalogById, sgOf, sizeAtLeast, waterKind, type SpeciesId, type TankSize, type WaterKind } from "#config";
import { ANT_SHARE_SIZE, antsBarPet } from "#config/ants";
import type { MpHost, PetRef } from "#net/multiplayer";
import type { IconName } from "#ui/icons";
import { sound } from "#audio";
import { listedPets } from "#systems/listed";
import type { Tank } from "./tank";

/** what it needs from the running game */
export interface MpGame {
  state: GameState;
  /** the tank on screen */
  tank: Tank;
  /** your own game while you visit someone (null: you are home, and `state` is yours) */
  visitHome(): GameState | null;
  /** in the middle of something: offers are applied a little later */
  busy(): boolean;
  save(): void;
  toast(msg: string, ic?: IconName): void;
  notify(msg: string, ic?: IconName): void;
  refreshHud(): void;
  updateFoodChips(): void;
  /** the tank on screen got bigger: build it again */
  rebuildActiveTank(): void;
}

/** the host for Multiplayer, and the list of your own pets (the Friends sheet shows it) */
export function createMpHost(game: MpGame) {
  const { state, tank } = game;
  const { fish, items } = tank;
  /** your own game: the live one, or the copy that waits while you visit someone */
  const own = (): GameState => game.visitHome() ?? state;
  /** the saved pets of one of your tanks (the one on screen is live: its saved copy is only fresh after save()) */
  function ownTankPets(i: number): FishSave[] {
    const g = own();
    if (i !== g.active) return g.tanks[i].fish;
    return game.visitHome() ? g.fish : fish.map((f) => f.toSave());
  }
  const ownTankSize = (i: number) => {
    const g = own();
    return TANK_SIZES[i === g.active ? g.tank ?? "tiny" : g.tanks[i].tank];
  };
  const matches = (p: { id: number; species: string; seed?: number }, ref: PetRef) => p.id === ref.id && p.species === ref.species && (ref.seed === undefined || p.seed === ref.seed);
  /** every living pet in your tanks, with the tank it's in */
  function ownPets() {
    const out: { pet: FishSave; tank: number }[] = [];
    own().tanks.forEach((_, i) => {
      for (const pet of ownTankPets(i)) if (!pet.dead) out.push({ pet, tank: i });
    });
    return out;
  }
  /** tank i has room for another pet (of a species that needs at least `min`, when given) */
  function ownRoom(i: number, min: TankSize = "tiny", water?: WaterKind) {
    const g = own();
    const size = i === g.active ? g.tank ?? "tiny" : g.tanks[i].tank;
    const e = i === g.active ? g.env : g.tanks[i].env;
    if (water && waterKind(sgOf(e.salt ?? 0, e.evap ?? 0)) !== water) return false;
    return sizeAtLeast(size, min) && !antsBarPet(e, sizeAtLeast(size, ANT_SHARE_SIZE)) && ownTankPets(i).filter((p) => !p.dead).length < TANK_SIZES[size].maxPets;
  }

  const mpHost: MpHost = {
    busy: () => game.busy(),
    tanks() {
      game.save(); // packs the tank on screen (or, on a visit, your waiting game) into the tank list
      return own().tanks.filter((t) => !t.hidden); // hidden tanks never leave the device
    },
    photo: () => own().photo, // (for the picture frame, which is not in the game right now)

    findPet: (ref) => ownPets().find(({ pet }) => matches(pet, ref))?.pet ?? null,
    takePet(ref) {
      const g = own();
      if (!game.visitHome()) {
        const f = fish.find((x) => matches({ id: x.id, species: x.def.id, seed: x.seed }, ref));
        if (f) {
          const s = f.toSave();
          f.dispose();
          fish.splice(fish.indexOf(f), 1);
          return s;
        }
      }
      for (let i = 0; i < g.tanks.length; i++) {
        if (i === g.active && !game.visitHome()) continue; // handled live above
        const list = i === g.active ? g.fish : g.tanks[i].fish;
        const k = list.findIndex((p) => !p.dead && matches(p, ref));
        if (k >= 0) return list.splice(k, 1)[0];
      }
      return null;
    },
    givePet(p) {
      const g = own();
      // the tank on screen if it has room (and is big enough for this pet), else the first one that does, else the
      // first one with room, else the one on screen anyway
      const known = !!SPECIES[p.species as SpeciesId];
      const min = known ? petMinTank(p.species as SpeciesId) : "tiny";
      const water = known ? petWater(p.species as SpeciesId) : undefined;
      // best: a tank of its own water that's big enough; then one of its water; then any big enough, any with room
      let i = g.active;
      if (!ownRoom(i, min, water)) {
        const order = [(k: number) => ownRoom(k, min, water), (k: number) => ownRoom(k, "tiny", water), (k: number) => ownRoom(k, min), (k: number) => ownRoom(k)];
        for (const ok of order) {
          if (ok(i)) break;
          const j = g.tanks.findIndex((_, k) => ok(k));
          if (j >= 0) { i = j; break; }
        }
      }
      const size = ownTankSize(i);
      const s: FishSave = { ...p, id: g.nextId++, since: Date.now(), x: +((Math.random() - 0.5) * size.w * 0.5).toFixed(2), y: +(size.h * 0.75).toFixed(2), z: 0 };
      delete s.dead;
      delete s.box; // it was in the sender's Breeder Box: here it swims free
      if (i === g.active && !game.visitHome()) {
        state.fish.push(s);
        tank.spawn(s);
        sound.welcome();
      } else (i === g.active ? g.fish : g.tanks[i].fish).push(s);
      return g.tanks[i].name;
    },
    hasRoom: () => own().tanks.some((_, i) => ownRoom(i)),
    pets: () => ownPets().map((p) => p.pet),
    homeFor(species) {
      if (!Object.prototype.hasOwnProperty.call(SPECIES, species)) return "Update the game to buy this pet.";
      const id = species as SpeciesId, min = petMinTank(id), water = petWater(id), tanks = own().tanks.map((_, i) => i);
      if (tanks.some((i) => ownRoom(i, min, water))) return null;
      if (!tanks.some((i) => ownRoom(i, "tiny", water))) return `It needs a habitat with ${WATER_NAMES[water]} and room for one more.`;
      return `It needs ${tankOrBigger(min)} with ${WATER_NAMES[water]} and room for one more.`;
    },
    time: () => state.time,
    locksChanged() {
      if (game.visitHome()) return; // (they are told as the tank comes back)
      const listed = listedPets(state.mpDone);
      for (const f of fish) f.lock(listed.has({ id: f.id, species: f.def.id }));
    },
    money: () => own().cents,
    pay(cents) {
      const g = own();
      g.cents = Math.max(0, g.cents + cents);
      if (cents > 0) g.stats.earned += cents;
      if (!game.visitHome()) game.refreshHud();
    },
    done: () => (own().mpDone ??= []),
    outbox: () => (own().mpOut ??= []),
    save: () => game.save(),
    toast: (msg, ic) => game.toast(msg, ic),
    notify: (msg, ic) => game.notify(msg, ic),
    // admin page (admin/): a gift from it, added like a friend's (remove with the admin page)
    receiveGift(g) {
      const s = own();
      const add = (v: unknown, have: number) => (Number.isInteger(v) ? Math.min(9999, Math.max(0, have + (v as number))) : have);
      if (Number.isInteger(g.cents) && g.cents) mpHost.pay(g.cents!);
      for (const k of ["flake", "pellet", "brine"] as const) s.food[k] = add(g.food?.[k], s.food[k]);
      s.medicine = add(g.medicine, s.medicine);
      if (g.conditioner) s.conditioner = add(g.conditioner, s.conditioner ?? 0);
      if (g.saltMix) s.saltMix = add(g.saltMix, s.saltMix ?? 0);
      const c = g.item ? catalogById(String(g.item.id)) : undefined;
      if (c && !c.extraTank && g.item) {
        const n = Math.max(1, Math.min(50, Math.round(Number(g.item.n) || 1)));
        const i = Number.isInteger(g.item.tank) && s.tanks[g.item.tank] ? g.item.tank : s.active;
        const live = i === s.active && !game.visitHome(); // the tank on screen: added to the scene as well
        const t = i === s.active ? { items: s.items, gear: s.gear, size: s.tank ?? "tiny" } : { items: s.tanks[i].items, gear: s.tanks[i].gear, size: s.tanks[i].tank };
        if (c.kind === "decor" && g.item.storage) {
          const st = (s.storage ??= {});
          st[c.id] = Math.min(9999, (st[c.id] ?? 0) + n);
        } else if (c.kind === "plant" || c.kind === "decor") {
          const size = ownTankSize(i);
          for (let k = 0; k < n; k++) {
            if (live) items.add(c.id);
            else t.items.push({ uid: s.nextId++, id: c.id, x: +((Math.random() - 0.5) * size.w * 0.7).toFixed(2), z: +((Math.random() - 0.5) * size.d * 0.6).toFixed(2), rot: +(Math.random() * 6.28).toFixed(2) });
          }
          if (live) tank.refreshPlants();
        } else if (c.kind === "gear") {
          // with the gear it needs (Lv 3 brings Lv 2 and Lv 1); a tank upgrade only ever makes the tank bigger
          const chain: string[] = [];
          for (let id: string | undefined = c.id; id && !chain.includes(id); id = catalogById(id)?.requires ?? catalogById(id)?.needs) chain.unshift(id);
          let grew = false;
          for (const id of chain) {
            if (!t.gear.includes(id)) t.gear.push(id);
            const up = TANK_UPGRADES[id];
            if (up && !sizeAtLeast(t.size, up)) {
              t.size = up;
              grew = true;
            }
            if (id === "lid" && live) state.env.lidOn = true;
          }
          if (i === s.active) s.tank = t.size;
          else s.tanks[i].tank = t.size;
          if (live) {
            items.rebuildGear();
            if (grew) {
              game.save();
              game.rebuildActiveTank();
            }
          }
        }
      }
      if (Array.isArray(g.pets)) for (const p of g.pets.slice(0, 30)) {
        const f = cleanFish(p);
        if (f) mpHost.givePet({ ...f, since: Date.now() });
      }
      if (!game.visitHome()) {
        game.updateFoodChips();
        game.refreshHud();
      }
    },
  };
  return { mpHost, own, ownPets };
}
