// The game as a pretend device runs it: the real save, tank, pets, multiplayer and cloud save, without the picture and the
// menus. It does what main.ts does at a page load and on each frame, in the same order, leaving out what is only drawn or heard.
// (main.ts builds the whole page, so it can't be started here; browser.test.ts runs that one.)
import "./quick";
import { Camera } from "three";
import * as config from "#config";
import { AutoFeeder } from "#game/feeder";
import { createMpHost } from "#game/mpHost";
import { catchUpOffline } from "#game/offline";
import { MidnightPayout } from "#game/payout";
import { Tank } from "#game/tank";
import { TankLife } from "#game/tankLife";
import { api } from "#net/api";
import { CloudSync, noteSave, type Conflict } from "#net/cloud";
import { Multiplayer, type PetRef } from "#net/multiplayer";
import * as saves from "#save";
import type { FishSave, GameState } from "#save";
import * as ground from "#scene/ground";
import { fillWater } from "#scene/water";
import { Environment } from "#systems/environment";
import type { Hud } from "#ui/hud";
import type { CameraRig } from "#controls/player";
import type { PlayControls } from "#ui/joystick";

function start() {
  let resetting = false, paused = false, autoSaving = false;
  let home: GameState | null = null;
  /** what the player was told */
  const messages: string[] = [];
  const say = (msg: string) => void messages.push(msg);

  const state = saves.loadState();
  paused = !!state.paused;
  ground.loadGround(state.env);
  fillWater(state.env, []);
  const env = new Environment(state);
  const tank = new Tank(state, env);
  const { fish, corpses } = tank;

  function save() {
    if (resetting) return;
    if (home) return void (saves.writeState(home), noteSave(autoSaving));
    tank.pack();
    state.paused = paused;
    for (const id of saves.noteJournal(state)) say(`New in your Collection: ${id}!`);
    saves.writeState(state);
    noteSave(autoSaving);
  }
  function loadWorld() {
    const away = catchUpOffline(state, env);
    if (away) say(away.msg);
    tank.load();
  }
  loadWorld();
  tank.items.refreshObstacles();
  function rebuildActiveTank() {
    tank.clear();
    life.reset();
    env.resetBalance();
    config.setTankSize(state.tank ?? "tiny");
    tank.resetWater();
    ground.loadGround(state.env);
    fillWater(state.env, []);
    tank.ripples.resize();
    tank.items.rebuild();
    loadWorld();
    tank.items.refreshObstacles();
    save();
  }

  // ---- the frame's rules, for `play`
  const hud = { toast: say, notify: say, earned() {} } as unknown as Hud;
  const rig = { inPlay: false, fish: null, mode: "front" } as unknown as CameraRig;
  const earn = (cents: number, why: string | null) => {
    if (cents <= 0 || home) return;
    state.cents += cents;
    state.stats.earned += cents;
    if (why) say(why);
  };
  const life = new TankLife(tank, { hud, rig, camera: new Camera(), playControls: { input: {} } as unknown as PlayControls, visiting: () => !!home, earn, save });
  const feeder = new AutoFeeder(tank, { toast: say, stockChanged() {} });
  const payout = new MidnightPayout(tank, { hud, earn, save });
  let saveTimer = 0;
  function frame(dt: number) {
    if (paused) return;
    state.time += dt;
    const { world } = life;
    world.dt = dt;
    world.time = state.time;
    world.temp = state.env.temp;
    world.oxygen = state.env.oxygen;
    env.update(dt, state.time, tank.envInputs());
    tank.syncWater();
    tank.food.update(dt, state.time);
    tank.cleaning.update(dt, state.env.cleanliness, tank.brownShare(), env.algaeStarved(tank.envInputs()));
    tank.breakDown(dt);
    tank.shells.update(dt);
    tank.molts.update(dt);
    tank.crew.update(dt);
    tank.ants.update(dt);
    tank.decayRemains(dt);
    life.update(dt, true);
    tank.burrows.update(dt, fish);
    feeder.update(dt, true, world.night);
    tank.bubbles.update(dt, state.time);
    tank.ripples.update(dt, state.time);
    life.growDuckweed(dt);
    life.growPlants(dt);
    const news = tank.crew.live(dt, env.humidity);
    news.push(...tank.ants.live(dt, env.humidity, fish.length));
    news.forEach(say);
    if (news.length) save();
    tank.silt.update(dt);
    payout.update();
    if ((saveTimer += dt) > 8) {
      saveTimer = 0;
      autoSaving = true;
      save();
      autoSaving = false;
    }
  }

  // ---- multiplayer and the cloud save, wired as in main.ts
  const { mpHost, own, ownPets } = createMpHost({
    state,
    tank,
    visitHome: () => home,
    busy: () => resetting || device.busy,
    save,
    toast: say,
    notify: say,
    refreshHud() {},
    updateFoodChips() {},
    rebuildActiveTank,
  });
  const mp = new Multiplayer(mpHost);
  const conflicts: Conflict[] = [];
  const cloud = new CloudSync({
    player: () => mp.profile,
    save,
    load(text) {
      resetting = true;
      saves.putSave(text);
      location.reload();
    },
    quiet: () => !home && !resetting && !device.busy,
    ask: (c) => (conflicts.push(c), true),
    changed() {},
  });
  mp.cloud = cloud;

  const device = {
    /** in the middle of something (switching tanks, swimming as a pet): the game holds offers back */
    busy: false,
    state, env, tank, life, fish, corpses, mp, cloud, messages, conflicts, save, own, saves, config, ground,
    start: () => mp.start(),
    /** one frame of the game, `dt` seconds long */
    frame,
    /** your living pets, in every tank */
    pets: (): FishSave[] => ownPets().map((p) => p.pet),
    pet(name: string): FishSave {
      const p = ownPets().find((x) => x.pet.name === name);
      if (!p) throw new Error(`No ${name} here. Pets: ${ownPets().map((x) => x.pet.name).join(", ") || "none"}`);
      return p.pet;
    },
    /** put a pet in the tank on screen */
    addPet(p: Partial<FishSave> & { name: string }): FishSave {
      const s: FishSave = { id: state.nextId++, species: "guppy", variant: "", seed: Math.random(), hunger: 80, happiness: 80, health: 100, x: 0, y: 2, z: 0, since: Date.now(), ...p };
      state.fish.push(s);
      const now = tank.spawn(s).toSave();
      save();
      return now;
    },
    /** a pet leaves another way than an offer (sold to the Shop, died and cleared away) */
    /** sell a pet to the Shop, as the game does (main.ts): the reason why not, or null */
    sellPet(name: string): string | null {
      const f = fish.find((x) => x.name === name)!, held = mp.waiting({ id: f.id, species: f.def.id, name });
      if (!held) this.removePet(name);
      return held;
    },
    removePet(name: string) {
      const i = fish.findIndex((f) => f.name === name);
      fish[i].dispose();
      fish.splice(i, 1);
      save();
    },
    addTank(name: string, size: GameState["tank"]) {
      state.tanks.push({ ...saves.newTank(name), tank: size! });
      save();
    },
    goToTank(i: number) {
      save();
      saves.switchTank(state, i);
      rebuildActiveTank();
    },
    setPaused(p: boolean) {
      if (p === paused) return;
      paused = p;
      if (p) state.pausedAt = Date.now();
      else {
        saves.skipPausedTime(state, Date.now() - (state.pausedAt ?? Date.now()));
        delete state.pausedAt;
      }
      save();
    },
    /** visiting a friend sets your own game aside (main.ts, visitTank); leaving puts it back (restoreHome) */
    visit(tanks: saves.TankSave[]) {
      save();
      home = JSON.parse(JSON.stringify(state)) as GameState;
      const c = JSON.parse(JSON.stringify(tanks[0])) as saves.TankSave;
      Object.assign(state, { tank: c.tank, fish: c.fish, items: c.items, gear: c.gear, gearPos: c.gearPos, gearV: c.gearV, env: c.env, escaped: [], savedAt: Date.now() });
      state.look = { ...c.look, owned: state.look.owned };
      rebuildActiveTank();
    },
    leaveVisit() {
      if (!home) return;
      const back = home, { time } = state;
      home = null;
      for (const k of Object.keys(state)) delete (state as unknown as Record<string, unknown>)[k];
      Object.assign(state, back, { time, savedAt: Date.now() });
      rebuildActiveTank();
      mp.kick(500);
    },
    /** Settings, Transfer Code: make one here, use it on another device (main.ts, `transfer`) */
    async makeCode(): Promise<string> {
      save();
      await cloud.upload();
      const bundle = { save: JSON.parse(saves.exportSave()), player: mp.profile, cloud: cloud.bundleInfo() };
      return (await api<{ code: string }>("POST", "/transfer", { body: { data: JSON.stringify(bundle) }, timeout: 30_000 })).code;
    },
    async useCode(code: string) {
      const { data } = await api<{ data: string }>("POST", "/transfer/claim", { body: { code }, timeout: 30_000 });
      const bundle = JSON.parse(data);
      const err = saves.importSave(JSON.stringify(bundle.save));
      if (err) throw new Error(err);
      if (Multiplayer.adopt(bundle.player)) CloudSync.adoptTransfer(bundle.player.id, bundle.cloud);
      resetting = true;
      location.reload();
    },
    ref: (p: FishSave): PetRef => ({ id: p.id, species: p.species, name: p.name, variant: p.variant, seed: p.seed, grow: p.grow }),
  };
  return device;
}

export type Game = ReturnType<typeof start>;
declare const __hand: (start: () => Game) => void;
__hand(start);
