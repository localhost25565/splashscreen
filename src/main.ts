// Splashscreen: pet fish tank game. Bootstrap + main loop: builds the scene, the tank and the UI, wires them to each
// other, handles input, and runs the frame loop. The rules of the game live in game/ (see wiki/code-layout.md).
import { Color, MathUtils, MeshBasicMaterial, Plane, Raycaster, Vector2, Vector3 } from "three";
import {
  LIGHT_MOON,
  LIGHT_WHITE,
  MAX_TANKS,
  PAY,
  SPECIES,
  TANK,
  TANK_SIZES,
  TANK_UPGRADES,
  WATER_NAMES,
  WATER_TANK,
  catalogById,
  extraTankPrice,
  itemMinTank,
  itemWater,
  maxPets,
  normalizeVariant,
  petMinTank,
  petTitle,
  petWater,
  randomSeed,
  setTankSize,
  sgOf,
  sgText,
  sizeAtLeast,
  tankAtLeast,
  tankOrBigger,
  waterKind,
  type SpeciesId,
  type TankSize,
  type WaterKind,
} from "./config";
import type { Pet } from "./entities/pets";
import { CameraRig, BOOST } from "./controls/player";
import { BEAM, createStage, floorHeight } from "./scene/stage";
import { timeUniform } from "./scene/materials";
import { matShade, blueLight, Environment } from "./systems/environment";
import { NightTint, clockInfo, gameHour, LAMP_DIM, isShopOpen, nextCheckinTime, nightAmount, DAY_SECONDS, NIGHT_SECONDS } from "./systems/daynight";
import { TankFx } from "./scene/fx";
import { haptics } from "./haptics";
import { graphics } from "./graphics";
import { clearState, defaultState, exportSave, grownOnLoad, importSave, loadState, newTank, putSave, skipPausedTime, switchTank, writeState, type FishSave, type GameState, type ItemSave, type TankSave } from "./save";
import { CloudSync, noteSave, type Conflict } from "./net/cloud";
import { $, Hud, fitApp, fmtMoney, appSize, sizeFrom, watchViewport, type GaugeLevel } from "./ui/hud";
import { TankPip, pipSupported } from "./ui/pip";
import { PetStore } from "./store/petStore";
import { FishGlow, type Glower } from "./systems/fishGlow";
import { fishFx } from "./models/fish/swimMaterial";
import { backgroundById, substrateById } from "./scene/look";
import { Panels, choicePopup, confirmPopup, type DebugHost } from "./ui/panels";
import { cropPopup, isPhoto, loadPhoto, photoPopup } from "./ui/photo";
import { bubbleBoot, bubbleOpen, bubbleWipe } from "./ui/bubbleWipe";
import { applyUpdate, holdUpdatesWhile, initUpdates } from "./update";
import { Noclip } from "./controls/noclip";
import { PovControls } from "./ui/joystick";
import { preventZoom } from "./ui/noZoom";
import { hydrateIcons, icon, type IconName } from "./ui/icons";
import { initSound, sound } from "./audio";
import { ScreenRipple } from "./scene/screenRipple";
import { Multiplayer, type MpHost, type PetRef, type VisitedPlayer } from "./net/multiplayer";
import { API_BASE, ApiError, api } from "./net/api";
import { PlayersUi } from "./ui/players";
import { TankOutliner } from "./scene/tankOutline";
import { WaterLook } from "./scene/waterLook";
import { AdaptiveResolution } from "./scene/adaptiveResolution";
import { SettingsButton } from "./ui/settingsButton";
import { Toolbar, type Tool } from "./ui/toolbar";
import { WALL_EXIT_MS, WALL_HOLD_MS, WALL_IDLE_FPS, WALL_SWIPE_ZONE, Wallpaper, type WallAlerts } from "./ui/wallpaper";
import { Tank } from "./game/tank";
import { TankLife } from "./game/tankLife";
import { ESCAPE_URGENT, Escapees } from "./game/escapees";
import { AutoFeeder } from "./game/feeder";
import { ParentsCheckin } from "./game/checkin";
import { catchUpOffline } from "./game/offline";
import { unusedName } from "./game/names";

// ------------------------------------------------------------------ state & world
// the bubble screen first, before the tank is built (a no-op in production builds, where the page's inlined boot
// script already put it up; the dev server has no inlined script, so this covers the page as early as it can)
bubbleBoot();
preventZoom();
fitApp();
hydrateIcons();
initSound();
/** debug panel: how fast the simulation runs (1 = normal; not saved) */
let debugSpeed = 1;
const nightTint = new NightTint($("view"));
const fishGlow = new FishGlow($("view"));
let lastClock = "";
const SUN = `<svg viewBox="0 0 24 24" fill="none" stroke="#f0a020" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5" fill="#ffd84d"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>`;
const MOON = `<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="#8fa3e8" stroke="#5a6bb8" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
/** pause: freezes the whole simulation (fish, hunger, water, timers) until resumed */
let paused = false;
/** set during the regular autosave (cloud sync tells it apart from saves the player's actions cause) */
let autoSaving = false;
/** the tank is being rebuilt behind the bubbles (an upgrade, a switch, a visit): nothing else may start */
let upgrading = false;
/** set while wiping the save: the pagehide save would otherwise write the old tank back */
let resetting = false;
/** visiting another player's tank (multiplayer): the scene shows a copy of theirs, and your own game waits in `home`.
 *  Only looking around and swimming as a pet work; nothing in their tank changes and nothing is saved from it. */
interface Visit { player: VisitedPlayer; tank: number; home: GameState }
let visit: Visit | null = null;
// the frame loop's drawing state (set from here on, by resizes and graphics changes)
let pausedDirty = true;
let pausedDrawT = 0;
const pauseBtn = $("btnPause");
const showPause = () => {
  pauseBtn.innerHTML = icon(paused ? "play" : "pause");
  pauseBtn.classList.toggle("on", paused);
  $("hud2d").classList.toggle("paused", paused);
  pauseBtn.setAttribute("aria-label", paused ? "Resume" : "Pause");
  $("pauseOverlay").classList.toggle("hidden", !paused);
};
showPause();
function setPaused(p: boolean) {
  if (p === paused) return;
  paused = p;
  if (p) {
    panels.close();
    state.pausedAt = Date.now();
  } else {
    // pausing freezes every tank, not only the one on screen: the shelf tanks skip the paused time as well
    skipPausedTime(state, Date.now() - (state.pausedAt ?? Date.now()));
    delete state.pausedAt;
  }
  showPause();
  sound.click();
  save();
}
pauseBtn.addEventListener("click", () => setPaused(true));
// the HUD is hidden while paused: a tap anywhere resumes
$("pauseOverlay").addEventListener("click", () => setPaused(false));
/** the whole game. One object for the whole session: a visit fills it in place with a copy of the other tank */
const state = loadState();
// a game saved while paused opens paused, and the time away doesn't count against the tank
paused = !!state.paused;
showPause();
const stage = createStage($("view"));
const { scene, camera, renderer } = stage;
const screenRipple = new ScreenRipple(renderer);
/** the tank's background, substrate and frame, from the state */
function applyLook() {
  stage.setBackground(state.look.background);
  stage.setSubstrate(state.look.substrate);
  stage.setFrame(state.look.frame ?? "framed");
}
applyLook();
stage.setPhoto(state.photo);

const env = new Environment(state);
/** the tank on screen: its pets and everything in its water */
const tank = new Tank(state, env, scene);
const { fish, corpses, items } = tank;
// the Tank Light gear: a cool downlight that fades in/out, and keeps the night tint off the tank while on
let lampK = env.lightK(state.time);
/** the tank's outline on screen, for the night tint */
const outliner = new TankOutliner(camera);
let shadeK = 0; // how much the duckweed mat shades the tank right now
/** the room's ceiling lamp and screens, 0 off .. 1 on (on 6:30 AM to 11 PM in-game; -1 until the first frame sets it) */
let roomLights = -1;
const roomLightsOn = (hour: number) => hour >= 6.5 && hour < 23;
const LID_ON = new Color(0xfff0c0);
const lampCol = new Color();
const lampMoon = new Color();
const fx = new TankFx(scene);

const hud = new Hud();
const rig = new CameraRig(stage);
const pov = new PovControls($("view"));
// debug: a free-fly camera (switched on from the debug panel) to look around the room and tank
const noclip = new Noclip(stage, $("view"));

/** snails that climbed out of an open tank and are crawling on the sideboard: tap one to put it back (or it dries out) */
const escapees: Escapees = new Escapees(tank, {
  hud,
  camera,
  rig,
  canRescue: () => !paused && toolbar.tool === "look",
  wallpaper: () => wallpaper.active,
  save: () => save(),
});
/** the pets' lives: needs, health, babies, hunts */
const life = new TankLife(tank, {
  hud,
  camera,
  rig,
  pov,
  visiting: () => !!visit,
  earn,
  save: () => save(),
});

/** load the active tank's world from the save (after catching it up on the time it was away) */
function loadWorld() {
  const away = catchUpOffline(state, env);
  if (away) setTimeout(() => hud.toast(away.msg, away.icon), 600);
  tank.load();
  escapees.load(state.escaped);
}
loadWorld();

/** a toast about the water's new kind (salt mix went in, or water changes took it out) */
function syncWater() {
  const changed = tank.syncWater();
  if (!changed) return;
  const { water: w, wilt } = changed;
  if (w === "salt") hud.toast(`The water is salty now (SG ${sgText(env.salinity)}): it's a saltwater tank.${wilt ? " Freshwater plants wilt in it." : ""}`, "star");
  else if (w === "fresh") hud.toast(`${state.tanks[state.active]?.name ?? "The tank"} is fresh water again.${wilt ? " Saltwater plants and corals wilt in it." : ""}`, "star");
  else hud.toast("The water is brackish: too salty for freshwater pets, not salty enough for saltwater ones.", "worried");
}

// ------------------------------------------------------------------ economy
function earn(cents: number, why: string | null, at: Vector3 | null, sx = 0, sy = 0, ic?: IconName) {
  if (cents <= 0 || visit) return; // nothing is earned in someone else's tank
  state.cents += cents;
  state.stats.earned += cents;
  hud.floatAt(`+$${fmtMoney(cents)}`, at, camera, sx, sy);
  sound.coin();
  haptics.buzz("coin");
  if (why) hud.toast(why, ic);
}

/** the "bought it" sound and buzz (also for a dose given or a plant put back) */
function buyFeedback() {
  sound.buy();
  haptics.buzz("buy");
}

// hidden debug panel actions (see Panels.openDebug)
const debugHost: DebugHost = {
  addMoney(cents) { state.cents += cents; save(); },
  setHour(hour) {
    // jump forward to the next time the clock reads this hour, so timers never run backward
    const CYCLE = DAY_SECONDS + NIGHT_SECONDS;
    const cycle = state.time - (((state.time % CYCLE) + CYCLE) % CYCLE);
    let t = cycle + (((hour - 6 + 24) % 24) / 24) * CYCLE;
    if (t < state.time) t += CYCLE;
    state.time = t;
    state.checkinFrom = t;
    state.checkinAt = nextCheckinTime(t);
    save();
  },
  noclip: () => noclip.enabled,
  setNoclip(on) { noclip.setEnabled(on); },
  checkinNow() { state.checkinAt = state.time; },
  setWater(k, v) { state.env[k] = v; save(); },
  spawn(species, variant, seed, name, count) {
    // the first takes the previewed seed (so a seeded pattern comes out as shown), the rest get their own
    let made = 0, err: string | null = null;
    for (let i = 0; i < count && !err; i++) {
      err = addFish(species, variant, i ? randomSeed() : seed, 0, i === 0 && name ? name : undefined);
      if (!err) made++;
    }
    return err && made ? `Spawned ${made}: ${err}` : err;
  },
  speed: () => debugSpeed,
  setSpeed(k) { debugSpeed = k; },
  healAll() {
    for (const f of fish) if (!f.dead) { f.health = 100; f.sick = false; f.treated = 0; f.hunger = Math.max(f.hunger, 60); f.happiness = Math.max(f.happiness, 60); }
    save();
  },
  makeSick() {
    const f = fish.find((x) => !x.dead && !x.sick);
    if (!f) return "No healthy pet to make sick";
    f.health = 20;
    f.sick = true;
    save();
    return `${f.name} is sick`;
  },
  setNeeds(hunger, happiness) { for (const f of fish) if (!f.dead) { f.hunger = hunger; f.happiness = happiness; } save(); },
};

/** a fish bought in the pet store moves into your tank */
function addFish(species: SpeciesId, variant: string, seed: number, price: number, name?: string): string | null {
  if (fish.length >= maxPets()) return sound.nope(), "Tank full";
  if (!tankAtLeast(petMinTank(species))) return sound.nope(), `Needs ${tankOrBigger(petMinTank(species))}`;
  if (petWater(species) !== env.water) return sound.nope(), `Needs ${WATER_TANK[petWater(species)]}`;
  if (state.cents < price) return sound.nope(), "Not enough";
  state.cents -= price;
  const s: FishSave = {
    id: state.nextId++,
    species,
    variant: normalizeVariant(species, variant),
    seed,
    name: name || unusedName(fish),
    hunger: 70,
    happiness: 70,
    health: 100,
    x: (Math.random() - 0.5) * 2,
    y: TANK.h - 0.6,
    z: TANK.d / 2 - 0.8,
  };
  state.fish.push(s);
  const f = tank.spawn(s);
  sound.welcome();
  hud.toast(`Welcome home, ${f.name} the ${petTitle(species, f.variant)}!`, "star");
  const ratio = env.crowd(tank.envInputs());
  if (ratio > 1) hud.toast("The tank is overcrowded! Add plants or a better filter.", "warning");
  save();
  return null;
}

/** what an online call's failure says to the player */
const apiFailure = (e: unknown, fallback: string) => (e instanceof ApiError ? (e.status === 0 ? "Can't reach the server right now" : e.message) : fallback);

const panels: Panels = new Panels({
  state,
  renderer,
  buyItem(id: string) {
    const c = catalogById(id);
    if (c.extraTank) {
      // a whole new tank: added to the list (it's bought in the Pet Store, so the player goes to it from the My Tanks button)
      const price = extraTankPrice(state.tanks.length);
      if (state.tanks.length >= MAX_TANKS) return sound.nope(), "Owned";
      if (state.cents < price) return sound.nope(), "Not enough";
      state.cents -= price;
      const name = `Tank ${state.tanks.length + 1}`;
      state.tanks.push(newTank(name));
      buyFeedback();
      hud.toast(`Bought ${name}! Go to it from My Tanks, the button under the clock.`, "star");
      save();
      renderTankSwitch();
      return null;
    }
    if (!tankAtLeast(itemMinTank(c))) return sound.nope(), `Needs ${tankOrBigger(itemMinTank(c))}`;
    // plants and reef pieces only live in their own water (gear for salt water can be bought ahead, and waits packed away)
    const iw = itemWater(c);
    if (iw && iw !== env.water && (c.kind === "plant" || c.kind === "decor")) return sound.nope(), `Needs ${WATER_TANK[iw]}`;
    if (state.cents < c.price) return sound.nope(), "Not enough";
    state.cents -= c.price;
    if (c.kind === "food") {
      state.food[c.food!.type] += c.food!.amount;
      updateFoodChips();
    } else if (c.kind === "care") {
      if (c.care!.type === "conditioner") state.conditioner = (state.conditioner ?? 0) + c.care!.amount;
      else if (c.care!.type === "salt") state.saltMix = (state.saltMix ?? 0) + c.care!.amount;
      else state.medicine += c.care!.amount;
    } else if (c.kind === "gear") {
      state.gear.push(id);
      if (TANK_UPGRADES[id]) state.tank = TANK_UPGRADES[id];
      if (id === "lid") state.env.lidOn = true;
      items.rebuildGear();
    } else {
      items.add(id);
      tank.refreshPlants();
    }
    buyFeedback();
    hud.toast(`Bought ${c.name}!`);
    save();
    if (TANK_UPGRADES[id]) {
      // the bigger tank is built in place behind the bubbles (as switching tanks does), and you're back at the tank
      behindBubbles(() => {
        panels.close();
        if (store.isOpen) store.closeNow();
        save(); // the pets as they are now, to come back in the bigger tank
        rebuildActiveTank();
      });
    }
    return null;
  },
  fishList: () => fish.map((f) => ({ id: f.id, name: f.name, species: f.def.id, variant: f.variant, seed: f.seed, hunger: f.hunger, happiness: f.happiness, sick: f.sick, treated: f.treated > 0, treatLeft: f.treated, health: f.health, note: f.note, grow: f.grow })),
  buyMedicine() {
    // through the Pet Store's door, so its opening hours still apply
    openStore();
    if (store.isOpen) panels.openShop(0);
  },
  rename(id, name) {
    const f = fish.find((x) => x.id === id);
    if (!f || !name.trim()) return;
    f.name = name.trim().slice(0, 16);
    hud.toast(`${f.name} loves their new name!`, "heart");
    save();
  },
  treat(id) {
    const f = fish.find((x) => x.id === id);
    if (!f || !f.sick || f.treated > 0) return null;
    if (state.medicine <= 0) return sound.nope(), hud.toast("No medicine left. Buy some in Supplies → Food & Care", "pill"), "No medicine";
    state.medicine--;
    f.treated = 45;
    buyFeedback();
    for (let i = 0; i < 8; i++) tank.bubbles.emit(f.pos.x, f.pos.y, f.pos.z, 0.15, 0.1, 0.8);
    hud.toast(`${f.name} took their medicine. Keep the water good!`, "pill");
    save();
    return null;
  },
  useConditioner() {
    if (!(state.conditioner ?? 0)) return sound.nope(), hud.toast("No water conditioner. Buy some in Supplies → Food & Care", "pill"), "None left";
    state.conditioner!--;
    const e = state.env;
    e.cleanliness = Math.min(100, e.cleanliness + 20);
    e.conditionerT = 180;
    for (let i = 0; i < 18; i++) tank.bubbles.emit((Math.random() - 0.5) * TANK.w * 0.8, TANK.sand + Math.random() * 1.5, (Math.random() - 0.5) * TANK.d * 0.6, 0.06, 0.1, 0.9);
    buyFeedback();
    hud.toast("Water conditioner added. The water sparkles!", "bubbles");
    save();
    return null;
  },
  saltInfo: () => ({ sg: env.salinity, water: env.water, evap: env.evapShare, ato: env.atoActive(), meter: env.has("refractometer") ? 2 : env.has("hydrometer") ? 1 : 0, dosing: (state.env.salt ?? 0) > 0 }),
  useSalt() {
    if (!(state.saltMix ?? 0)) return sound.nope(), hud.toast("No salt mix. Buy some in Supplies → Food & Care", "pill"), "None left";
    const before = env.salinity;
    // a pet that lives in fresh water is in for a shock: say so before the salt goes in
    const fresh = fish.filter((f) => !f.dead && petWater(f.def.id) === "fresh").length;
    state.saltMix!--;
    env.addSalt();
    for (let i = 0; i < 14; i++) tank.bubbles.emit((Math.random() - 0.5) * TANK.w * 0.7, TANK.h - 0.3, (Math.random() - 0.5) * TANK.d * 0.6, 0.05, 0.06, 0.6);
    buyFeedback();
    const meter = env.has("hydrometer");
    const now = meter ? ` SG ${sgText(before)} → ${sgText(env.salinity)}.` : "";
    hud.toast(fresh && before < 1.004 ? `Salt mix added.${now} Careful: your freshwater pets can't live in salt water!` : `Salt mix added.${now}`, fresh ? "warning" : "bubbles");
    syncWater();
    save();
    return null;
  },
  topOff() {
    env.topOff();
    for (let i = 0; i < 10; i++) tank.bubbles.emit((Math.random() - 0.5) * TANK.w * 0.6, TANK.h - 0.2, (Math.random() - 0.5) * TANK.d * 0.5, 0.05, 0.05, 0.5);
    tank.ripples.emit(0, 0, 0.8, 0.5);
    sound.click();
    hud.toast("Topped off with fresh water: the salt stays, so the salinity drops back.", "bubbles");
    save();
  },
  waterChange() {
    env.freshWaterChange();
    for (let i = 0; i < 16; i++) tank.bubbles.emit((Math.random() - 0.5) * TANK.w * 0.8, TANK.sand + Math.random() * 2, (Math.random() - 0.5) * TANK.d * 0.6, 0.06, 0.1, 0.8);
    sound.click();
    hud.toast(env.water === "fresh" ? "Half the water swapped for fresh: it's fresh water now." : "Half the water swapped for fresh: half the salt went with it.", "bubbles");
    syncWater();
    save();
  },
  swimAs(id) {
    const f = fish.find((x) => x.id === id);
    if (f) enterPov(f);
  },
  rehome(id) {
    const i = fish.findIndex((x) => x.id === id);
    if (i < 0) return;
    const f = fish[i];
    f.dispose();
    fish.splice(i, 1);
    // a well-cared-for fish might earn a thank-you gift from the friend; the better its stats, the likelier & bigger
    const condition = f.sick
      ? 0
      : (Math.min(1, f.health / 100) + Math.min(1, f.happiness / 100) + Math.min(1, f.hunger / 50)) / 3;
    const bye = `${f.name} went to live in a friend's tank. Bye ${f.name}!`;
    const chance = Math.max(0, (condition - 0.4) / 0.6); // 0 below 40% condition, 100% at perfect
    if (Math.random() < chance) {
      const gift = Math.max(5, Math.round((f.def.price * (f.bred ? PAY.rehomeBredShare : PAY.rehomeShare) * condition) / 5) * 5);
      earn(gift, `${bye} Their friend gave you a thank-you gift!`, null, window.innerWidth / 2, 80, "money");
    } else {
      hud.toast(bye, "wave");
    }
    save();
  },
  goToTank: (i) => goToTank(i),
  setTankHidden(i, hidden) {
    if (!state.tanks[i]) return;
    if (hidden) state.tanks[i].hidden = true;
    else delete state.tanks[i].hidden;
    save();
    void mp.upload().catch(() => {}); // friends see the change right away
  },
  tankPets(i) {
    const t = state.tanks[i];
    if (!t) return 0;
    // the tank on screen is live: its running pets and the snails out on the sideboard
    if (i === state.active) return fish.length + escapees.count;
    return t.fish.filter((p) => !p.dead).length + (t.escaped?.length ?? 0);
  },
  removeTank(i) {
    const t = state.tanks[i];
    if (!t || state.tanks.length < 2) return "You need at least one tank";
    if (upgrading || resetting || store.isOpen || rig.inPov || visit) return "Try again in a moment";
    if (this.tankPets(i) > 0) return `Move or rehome the pets in ${t.name} first`;
    const name = t.name;
    const drop = () => {
      // (the tank on screen was already switched away from: i is never the active one here)
      state.tanks.splice(i, 1);
      if (state.active > i) state.active--;
      renderTankSwitch();
      save();
      void mp.upload().catch(() => {}); // friends stop seeing it right away
      sound.click();
      hud.toast(`${name} was removed`, "check");
      if (panels.isShown("tanksPanel")) panels.renderTanks();
    };
    if (i !== state.active) {
      save(); // the tank on screen, packed into the list before the list changes
      drop();
      return null;
    }
    // removing the tank you're looking at: move to the one beside it first (behind the bubbles), then remove it
    const to = i > 0 ? i - 1 : 1;
    panels.close();
    behindBubbles(() => {
      swapTank(to);
      drop();
    });
    return null;
  },
  renameTank(i, name) {
    if (!state.tanks[i] || !name.trim()) return;
    state.tanks[i].name = name.trim().slice(0, 16);
    renderTankSwitch();
    save();
  },
  moveToTank(id, to) {
    const t = state.tanks[to];
    const f = fish.find((x) => x.id === id);
    if (!t || to === state.active || !f) return null;
    const size = TANK_SIZES[t.tank];
    if (t.fish.filter((x) => !x.dead).length >= size.maxPets) return sound.nope(), `${t.name} is full`;
    if (!sizeAtLeast(t.tank, petMinTank(f.def.id))) return sound.nope(), `${t.name} is too small for ${f.name}`;
    if (waterKind(sgOf(t.env.salt ?? 0, t.env.evap ?? 0)) !== petWater(f.def.id)) return sound.nope(), `${f.name} needs ${WATER_NAMES[petWater(f.def.id)]}`;
    // it arrives somewhere in the middle of the other tank (that tank may be a different size)
    const s = f.toSave();
    s.x = +((Math.random() - 0.5) * size.w * 0.5).toFixed(2);
    s.y = +(size.h * 0.6).toFixed(2);
    s.z = 0;
    t.fish.push(s);
    f.dispose();
    fish.splice(fish.indexOf(f), 1);
    sound.click();
    hud.toast(`${f.name} moved to ${t.name}!`, "wave");
    save();
    return null;
  },
  envInfo: () => {
    const inp = tank.envInputs();
    return { capacity: env.capacity(inp.plantCount), bioload: inp.bioload, filter: env.filterLevel, plants: inp.plantCount };
  },
  lightInfo: () => {
    const plants = tank.envInputs().plantCount;
    return { spectrum: env.lightSpectrum, excess: env.lightExcess(state.time, plants), wants: env.lightPower * 2.5, plants };
  },
  toast: (msg) => hud.toast(msg),
  // (mp is made further down; these only run once the game is going)
  sync: API_BASE
    ? {
        run: () => mp.syncNow(),
        last: () => mp.lastSync,
        name: () => mp.name,
        cloud: {
          status: () => cloud.status(),
          available: () => cloud.available,
          on: () => cloud.on,
          setOn: (on) => cloud.setOn(on),
          conflict: () => !!cloud.conflict,
          choose: () => cloud.reask(),
        },
      }
    : null,
  transfer: API_BASE
    ? {
        async make() {
          save();
          // with the cloud save on, the code says which cloud revision its game is, so the new device starts in step
          await cloud.upload();
          try {
            const bundle = { save: JSON.parse(exportSave()), player: mp.profile, cloud: cloud.bundleInfo() };
            return await api<{ code: string; minutes: number }>("POST", "/transfer", { body: { data: JSON.stringify(bundle) }, timeout: 30_000 });
          } catch (e) {
            return { error: apiFailure(e, "Couldn't make a code") };
          }
        },
        async use(code) {
          let data: string;
          try {
            data = (await api<{ data: string }>("POST", "/transfer/claim", { body: { code }, timeout: 30_000 })).data;
          } catch (e) {
            return apiFailure(e, "Couldn't use that code");
          }
          // a code made by this version carries the save and the online identity; older exports are the bare save
          let bundle: { save?: unknown; player?: unknown; cloud?: unknown } | null = null;
          try {
            const v = JSON.parse(data);
            if (v && typeof v === "object" && "save" in v) bundle = v;
          } catch {
            /* importSave reports it */
          }
          const err = importSave(bundle ? JSON.stringify(bundle.save) : data);
          if (err) return err;
          if (bundle?.player && Multiplayer.adopt(bundle.player)) {
            // same player on both devices; and the same cloud save, from the revision the code's game was synced at
            CloudSync.adoptTransfer((bundle.player as { id: string }).id, bundle.cloud);
          }
          reloadGame();
          return null;
        },
      }
    : null,
  exportSave() {
    save();
    return exportSave();
  },
  importSave(raw) {
    const err = importSave(raw);
    if (err) return err;
    reloadGame();
    return null;
  },
  resetGame: () => restartGame(),
  buyLook(kind, id) {
    const def = kind === "background" ? backgroundById(id) : substrateById(id);
    if (state.cents < def.price) return "Not enough";
    state.cents -= def.price;
    state.look.owned.push((kind === "background" ? "bg:" : "sub:") + id);
    this.setLook(kind, id);
    hud.toast(`Bought ${def.name}!`);
    return null;
  },
  setLook(kind, id) {
    if (kind === "background") {
      state.look.background = id;
      stage.setBackground(id);
    } else {
      state.look.substrate = id;
      stage.setSubstrate(id);
    }
    save();
  },
  setFrame(style) {
    state.look.frame = style;
    stage.setFrame(style);
    save();
  },
  onChange: () => save(),
});

/** restart the page on the game that is in storage now (the pagehide save would otherwise write the old tank back) */
function reloadGame() {
  resetting = true;
  location.reload();
}
/** wipe the save and start a new game */
function restartGame() {
  resetting = true;
  clearState();
  writeState(defaultState());
  location.reload();
}
$("btnRestart").addEventListener("click", () => restartGame());

/** run `rebuild` behind the bubble screen; nothing else may start until the bubbles have cleared */
function behindBubbles(rebuild: () => void) {
  upgrading = true;
  void bubbleWipe(rebuild).finally(() => (upgrading = false));
}

// ------------------------------------------------------------------ pet store
const store = new PetStore(
  {
    state,
    buyFish: addFish,
    fishCount: () => fish.length,
    openSupplies: () => panels.openShop(),
    onClose: () => refreshHud(),
    save: () => save(),
  },
  renderer,
);
function openStore() {
  if (rig.inPov || paused || visit) return;
  if (!isShopOpen(state.time)) {
    hud.toast("The Pet Store is closed. It's open 8 AM to 8 PM.", "star");
    return;
  }
  panels.close();
  store.open();
}

new SettingsButton(panels, { busy: () => store.isOpen || rig.inPov, debug: debugHost, toast: (msg) => hud.toast(msg) });
const checkin = new ParentsCheckin(tank, { hud, earn, save: () => save() });
const feeder = new AutoFeeder(tank, { toast: (msg, ic) => hud.toast(msg, ic), stockChanged: () => updateFoodChips() });

// ------------------------------------------------------------------ 2D tools & input
const toolbar = new Toolbar((t) => {
  select(null);
  if (t !== "look") rig.orbitReset(); // the other tools work from the front
});
const setTool = (t: Tool) => toolbar.set(t);
// Move tool: the item last tapped or dragged is "selected" for the Remove button, R key and mouse wheel
let selected: ItemSave | null = null;
function select(it: ItemSave | null) {
  selected = it;
  $("rotateBar").classList.toggle("hidden", toolbar.tool !== "move" || !it);
  ($("delItem") as HTMLButtonElement).disabled = !it;
}
/** sand kicked up at the foot of an item being moved or turned: a bigger, wider cloud for a bigger item (plants also shake loose a few bubbles) */
function stir(p: Vector3 | null, n: number, itemId?: string) {
  if (!p) return;
  const c = itemId ? catalogById(itemId) : null;
  const r = c?.radius ?? 0.3, h = c?.height ?? 0.6;
  // bulk: footprint and height together (a shipwreck ≫ a pebble pile), 1 ≈ a typical item
  const k = MathUtils.clamp(Math.sqrt(r * (0.4 + h * 0.3)) / 0.4, 0.7, 2.4);
  tank.silt.setColor(substrateById(state.look.substrate).a);
  tank.silt.emit(p.x, p.y + 0.05, p.z, Math.round((n + 1) * k), 0.3 * Math.sqrt(k), r * 1.4, 0.6 + 0.4 * k);
  if (c?.kind === "plant") for (let i = 0; i < Math.ceil((n * k) / 2); i++) tank.bubbles.emit(p.x, p.y + 0.3, p.z, 0.03, r * 0.8, 0.35);
}
/** turn an item by 45° steps (+1 = clockwise from above) */
function rotateItem(it: ItemSave, steps: number) {
  items.rotate(it, steps);
  select(it);
  stir(items.posOf(it), 7, it.id);
  haptics.buzz("buy");
  save();
}
$("placeItem").addEventListener("click", () => select(null));
$("delItem").addEventListener("click", () => {
  const it = selected;
  if (!it) return;
  const name = catalogById(it.id).name;
  confirmPopup(`Remove ${name}?`, "It will be taken out of the tank for good (no refund).", "Remove", () => {
    if (selected !== it) return;
    stir(items.posOf(it), 6, it.id);
    items.remove(it.uid);
    select(null);
    tank.refreshPlants();
    haptics.buzz("buy");
    save();
  });
});
$("btnShop").addEventListener("click", () => openStore());
$("btnTank").addEventListener("click", () => (panels.isShown("tankPanel") ? panels.close("tankPanel") : panels.openTank()));
function updateFoodChips() {
  $("flakeCount").textContent = String(state.food.flake);
  $("pelletCount").textContent = String(state.food.pellet);
}
updateFoodChips();
setTool("look");

const view = $("view");
const ndc = new Vector2();
const ray = new Raycaster();
const dropPlane = new Plane(new Vector3(0, 0, 1), 0);
/** the front glass: taps on it knock, and hold it for wallpaper mode */
const glassPlane = new Plane(new Vector3(0, 0, 1), -TANK.d / 2);
const _hit = new Vector3();
const _pv = new Vector3();
const brush = $("brush");
const BRUSH_R = 42;

let lastStir = 0;
const press = { swipe: false, rotated: false, id: -1, x: 0, y: 0, t: 0, moved: false, dragAcc: 0, lx: 0, ly: 0, timer: 0 as unknown as ReturnType<typeof setTimeout>, consumed: false };

function toNdc(x: number, y: number) {
  ndc.set((x / appSize.w) * 2 - 1, -(y / appSize.h) * 2 + 1);
  return ndc;
}

function pickFish(x: number, y: number): Pet | null {
  let best: Pet | null = null, bestD = 1e9;
  const pxPerUnit = appSize.h / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.position.distanceTo(stage.front.target));
  for (const f of [...fish, ...corpses]) {
    _pv.copy(f.pos).project(camera);
    const sx = (_pv.x * 0.5 + 0.5) * appSize.w, sy = (-_pv.y * 0.5 + 0.5) * appSize.h;
    const d = Math.hypot(sx - x, sy - y);
    const r = Math.max(30, f.model.length * pxPerUnit * 0.75);
    if (d < r && d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

/** a tap on the glass: nearby fish flick away or glance at it */
function tapGlass(x: number, y: number) {
  ray.setFromCamera(toNdc(x, y), camera);
  if (!ray.ray.intersectPlane(glassPlane, _hit)) return;
  for (const f of fish) f.tapGlass(_hit, 2.6);
  tank.bubbles.emit(_hit.x, _hit.y, _hit.z - 0.15, 0.02, 0.15, 0.4);
}

/** screen px of finger travel per pinch while dragging in feed mode */
const FEED_STEP = 34;
let lastDrop = 0;
function dropFood(x: number, y: number, dragging = false) {
  const foodType = toolbar.foodType;
  const now = performance.now();
  if (!dragging && now - lastDrop < 130) return; // double-tap / mash guard: don't waste a pinch
  if (state.food[foodType] <= 0) {
    hud.toast(foodType === "flake" ? "Out of flakes! Buy more in Supplies → Food & Care" : "Out of pellets! Buy more in Supplies → Food & Care", "shop");
    return;
  }
  ray.setFromCamera(toNdc(x, y), camera);
  if (!ray.ray.intersectPlane(dropPlane, _hit)) return;
  if (_hit.y < TANK.sand - 0.5 || _hit.y > TANK.h + 1.5 || Math.abs(_hit.x) > TANK.w / 2 + 0.3) return;
  lastDrop = now;
  if (tank.food.room(foodType) < 1) {
    // (the water already holds as much food as it can: a pinch now would vanish but still cost one)
    hud.toast("There's plenty of food in the water already!");
    return;
  }
  state.food[foodType]--;
  sound.plop();
  updateFoodChips();
  const dz = (Math.random() - 0.3) * TANK.d * 0.5;
  tank.food.drop(foodType, _hit.x, dz);
  tank.ripples.emit(_hit.x, dz, 0.6, 0.5);
  for (const f of fish) f.notice(_hit.x, dz); // nearby fish drift over to look, even when not hungry
}

let scrubAcc = 0;
/** cleaning pays out in whole amounts: once a few cents have built up */
function payScrubbed(x: number, y: number) {
  if (scrubAcc < 5) return;
  earn(Math.round(scrubAcc), null, null, x, y - 30);
  scrubAcc = 0;
}
function scrubAt(x: number, y: number) {
  const { cleaning, shells } = tank;
  const r = cleaning.scrub(x, y, BRUSH_R, camera, appSize.w, appSize.h);
  const sh = shells.scrub(x, y, BRUSH_R, camera, appSize.w, appSize.h);
  const sk = items.skim(x, y, BRUSH_R, camera, appSize.w, appSize.h);
  if (sk.touched) {
    tank.refreshPlants();
    sound.scrub();
    if (sk.removed) save();
    // skimming duckweed pays a little, in proportion to how much came off
    scrubAcc += sk.amount * PAY.duckweed;
    payScrubbed(x, y);
  }
  if (!r.algae && !r.waste && !sh) return;
  const e = state.env;
  e.cleanliness = Math.min(100, e.cleanliness + r.algaeK * cleaning.cleanPerAlgae + r.wasteK * 1.2 + sh * 3);
  state.stats.scrubbed += r.algae + r.waste + sh;
  sound.scrub();
  scrubAcc += r.algaeK * PAY.algae + r.wasteK * PAY.waste + sh * PAY.shell; // bigger spots / poops pay more
  if (sh) save();
  payScrubbed(x, y);
  if (Math.random() < 0.6) {
    ray.setFromCamera(toNdc(x, y), camera);
    if (ray.ray.intersectPlane(dropPlane, _hit)) tank.bubbles.emit(_hit.x, Math.max(_hit.y, TANK.sand + 0.2), TANK.d / 2 - 0.2, 0.04, 0.3, 0.6);
  }
}

function moveBrush(x: number, y: number) {
  brush.style.transform = `translate(${x}px, ${y}px)`;
}

const pointers = new Map<number, { x: number; y: number }>();
let pinchDist = 0;
function pinchGap() {
  const [a, b] = [...pointers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}
view.addEventListener("pointerdown", (e) => {
  if (paused) return;
  if (rig.inPov || panels.isOpen()) {
    if (panels.isOpen() && !rig.inPov) panels.close();
    return;
  }
  // a second finger starts a pinch zoom (and cancels whatever the first finger was doing)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    view.setPointerCapture(e.pointerId);
    clearTimeout(press.timer);
    press.consumed = true;
    if (items.dragging) items.endDrag();
    pinchDist = pinchGap();
    return;
  }
  if (press.id !== -1) return;
  view.setPointerCapture(e.pointerId);
  Object.assign(press, { swipe: false, rotated: false, id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false, consumed: false, dragAcc: 0, lx: e.clientX, ly: e.clientY });
  const tool = toolbar.tool;
  // a snail that climbed out of the tank: tap it to put it back (Look tool only)
  const esc = tool === "look" ? escapees.pick(e.clientX, e.clientY) : null;
  if (esc) {
    press.consumed = true;
    escapees.rescue(esc);
    return;
  }
  if (wallpaper.active) wallpaper.poke();
  // wallpaper mode: a sideways swipe along the bottom strip (where the toolbar usually is) goes to the next tank
  if (wallpaper.active && state.tanks.length > 1 && e.clientY > appSize.h - WALL_SWIPE_ZONE) press.swipe = true;
  if (tool === "clean") {
    if (!press.swipe) {
      moveBrush(e.clientX, e.clientY);
      scrubAt(e.clientX, e.clientY);
    }
    // wallpaper mode: scrubbing works as normal, a tap knocks on the glass, holding still leaves
    if (wallpaper.active) {
      if (!press.swipe) view.classList.add("wall-touch");
      press.timer = setTimeout(() => {
        if (press.id === -1 || press.moved || pointers.size > 1) return;
        press.consumed = true;
        wallpaper.exit(press.x, press.y);
      }, WALL_EXIT_MS);
    }
  } else if (tool === "move") {
    if (items.beginDrag(toNdc(e.clientX, e.clientY), camera, e.clientY)) {
      press.consumed = true;
      const d = items.dragging!;
      if (!d.gear) {
        // the first touch only selects a plant or decoration (no turn yet); taps after that turn it
        press.rotated = selected !== d.it; // this press just selected it: its release must not turn it
        select(d.it as ItemSave);
      }
    }
  } else {
    // long-press a fish to swim as it; keep holding the tank away from any fish for wallpaper mode
    press.timer = setTimeout(() => {
      if (press.id === -1 || press.moved) return;
      const f = pickFish(press.x, press.y);
      if (f) {
        press.consumed = true;
        if (f.dead) { if (!visit) life.removeCorpse(f); }
        else enterPov(f);
      } else if (visit) {
        // a visit: no photo frame or wallpaper mode
      } else if (tool === "look" && onPhoto(press.x, press.y)) {
        press.consumed = true;
        haptics.buzz("tap");
        openPhotoPopup();
      } else if (tool === "look" && onTank(press.x, press.y)) {
        press.timer = setTimeout(() => {
          if (press.id === -1 || press.moved || pointers.size > 1) return;
          press.consumed = true;
          wallpaper.enter(press.x, press.y);
        }, WALL_HOLD_MS - 420);
      }
    }, 420);
  }
});

view.addEventListener("pointermove", (e) => {
  if (rig.inPov) return;
  const tool = toolbar.tool;
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size >= 2) {
    // pinch: fingers apart zoom in, together zoom out
    const d = pinchGap();
    if (pinchDist > 8 && d > 8 && !wallpaper.active) rig.zoomBy(pinchDist / d); // wallpaper mode stays on the front view
    pinchDist = d;
    return;
  }
  if (e.pointerId === press.id && press.swipe) {
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press.moved = true;
    return; // a tank swipe: no scrubbing
  }
  if (tool === "clean") moveBrush(e.clientX, e.clientY);
  if (e.pointerId !== press.id) return;
  const wasMoved = press.moved;
  if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press.moved = true;
  if (tool === "feed" && press.moved) {
    // dragging sprinkles a trail of food: one pinch every FEED_STEP px, each costing food, so a long drag overfeeds
    if (!wasMoved) dropFood(press.x, press.y, true);
    press.dragAcc += Math.hypot(e.clientX - press.lx, e.clientY - press.ly);
    while (press.dragAcc >= FEED_STEP) {
      press.dragAcc -= FEED_STEP;
      dropFood(e.clientX, e.clientY, true);
    }
  }
  // Look tool: drag the water to swing round the tank. With the lid on you can swing round the sides and peek a little
  // from above, but not look down through the hood (lid off: full top view)
  if (tool === "look" && press.moved && !press.consumed) rig.orbitBy(e.clientX - press.lx, e.clientY - press.ly, env.lidActive() ? 0.3 : undefined);
  press.lx = e.clientX;
  press.ly = e.clientY;
  if (tool === "clean") scrubAt(e.clientX, e.clientY);
  else if (tool === "move" && items.dragging && press.moved) {
    items.drag(toNdc(e.clientX, e.clientY), camera, e.clientY);
    const now = performance.now();
    if (now - lastStir > 70) {
      lastStir = now;
      const d = items.dragging;
      // only things that rest on the gravel kick up sand: the feeder, filter, heater and chiller hang on the back glass or rim
      if (!d.gear || d.gear.free) stir(d.mesh.position, 2, d.gear ? undefined : (d.it as ItemSave).id);
    }
  }
});

const endPress = (e: PointerEvent) => {
  pointers.delete(e.pointerId);
  if (e.type === "pointerup") wallpaper.fingerUp();
  pinchDist = 0;
  if (e.pointerId !== press.id) return;
  clearTimeout(press.timer);
  press.id = -1;
  const tool = toolbar.tool;
  if (wallpaper.active) {
    wallpaper.poke(); // (the fish may still be reacting to the touch)
    view.classList.remove("wall-touch");
    if (press.swipe) {
      const dx = e.clientX - press.x, dy = e.clientY - press.y;
      if (e.type === "pointerup" && !press.consumed && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) wallpaper.stepTank(dx < 0 ? 1 : -1, e.clientX, e.clientY);
      return;
    }
    // a tap (no drag, no hold) knocks on the glass: nearby fish dart off or come to look
    if (e.type === "pointerup" && !press.moved && !press.consumed && tool === "clean") tapGlass(e.clientX, e.clientY);
    return;
  }
  if (tool === "look" && press.moved && !press.consumed && !rig.inPov) rig.orbitRelease(); // a light peek springs back, a hard drag stays
  // Look tool: tap the top of the tank, by the lid, to put the lid on or take it off
  if (tool === "look" && !press.moved && !press.consumed && !rig.inPov && env.has("lid") && !visit) {
    ray.setFromCamera(toNdc(e.clientX, e.clientY), camera);
    if (ray.intersectObject(stage.lidHit).length) {
      state.env.lidOn = !env.lidActive();
      hud.toast(state.env.lidOn ? "Lid on: keeps the heat in and snails from climbing out" : "Lid off: look in from the side and top");
      save();
      return;
    }
  }
  if (tool === "move") {
    const dragged = items.dragging;
    if (dragged) items.endDrag();
    // a tap anywhere in the tank (on an item or not) turns the selected item one step clockwise
    if (!press.moved && !press.rotated && selected && !dragged?.gear) rotateItem(selected, 1);
    else if (dragged) save();
    return;
  }
  if (press.consumed || press.moved || rig.inPov) return;
  if (tool === "look") {
    const f = pickFish(e.clientX, e.clientY);
    if (f?.dead) { if (!visit) life.removeCorpse(f); }
    else if (f) enterPov(f);
    else if (visit) tapGlass(e.clientX, e.clientY);
    else {
      // tap a plant a goldfish dug up to replant it
      const hit = items.pick(toNdc(e.clientX, e.clientY), camera);
      if (hit?.it.up) {
        items.replant(hit.it);
        tank.refreshPlants();
        buyFeedback();
        hud.toast("Replanted!", "sprout");
        save();
      } else tapGlass(e.clientX, e.clientY);
    }
  } else if (tool === "feed" && e.type === "pointerup") {
    dropFood(e.clientX, e.clientY);
  }
};
view.addEventListener("pointerup", endPress);
view.addEventListener("pointercancel", endPress);
view.addEventListener("contextmenu", (e) => e.preventDefault());

// mouse wheel over an item turns it, one 45° step per notch (trackpad scrolling is accumulated)
let wheelAcc = 0, wheelTimer = 0 as unknown as ReturnType<typeof setTimeout>;
view.addEventListener("wheel", (e) => {
  if (wallpaper.active) return void e.preventDefault(); // no zooming in wallpaper mode
  if (paused || rig.inPov || panels.isOpen() || items.dragging) return;
  const moving = toolbar.tool === "move" && !e.ctrlKey;
  const hit = moving ? items.pick(toNdc(e.clientX, e.clientY), camera) : null;
  const target = moving ? hit?.it ?? selected : null;
  if (!target) {
    // otherwise the wheel (or a trackpad pinch, which arrives as ctrl + wheel) zooms the tank
    e.preventDefault();
    const dy = e.deltaMode === 0 ? e.deltaY : e.deltaY * 40;
    rig.zoomBy(Math.exp(dy * (e.ctrlKey ? 0.01 : 0.0015)));
    return;
  }
  e.preventDefault();
  if (hit) select(hit.it);
  wheelAcc += e.deltaMode === 0 ? e.deltaY : e.deltaY * 40;
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(() => (wheelAcc = 0), 250);
  if (Math.abs(wheelAcc) >= 50) {
    rotateItem(target, Math.sign(wheelAcc));
    wheelAcc = 0;
  }
}, { passive: false });

/** the key press is typing into a text field */
const typing = (e: KeyboardEvent) => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName ?? "");
// keyboard shortcuts in 2D
window.addEventListener("keydown", (e) => {
  // P: the tank floats in its own window (desktop Chrome / Edge), and P again brings it back
  if (tankPip.isOpen) {
    if (e.code === "KeyP" && !e.repeat) tankPip.close();
    return; // the page only says where the tank went
  }
  if (e.code === "KeyP" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e)) return openPip();
  if (paused) {
    if (e.code === "Escape") setPaused(false);
    return;
  }
  if (wallpaper.active) {
    wallpaper.poke();
    if (e.code === "Escape") wallpaper.exit();
    else if ((e.code === "KeyA" || e.code === "ArrowLeft") && !e.repeat) wallpaper.stepTank(-1);
    else if ((e.code === "KeyD" || e.code === "ArrowRight") && !e.repeat) wallpaper.stepTank(1);
    return;
  }
  if (store.isOpen || noclip.enabled) return; // WASD etc. fly the free camera instead
  if (rig.inPov || (e.target as HTMLElement)?.tagName === "INPUT") return;
  if (visit) {
    // a visit has no tools, shop or tank sheets: Esc closes a sheet, or goes home
    if (e.code === "Escape") {
      if (panels.isOpen()) panels.close();
      else leaveVisit();
    }
    return;
  }
  const map: Record<string, Tool> = { Digit1: "feed", Digit2: "clean", Digit3: "move" };
  if (map[e.code]) toolbar.toggle(map[e.code]);
  else if (e.code === "Escape" && toolbar.tool !== "look") setTool("look");
  if (e.code === "KeyS") openStore();
  if (e.code === "Tab") { e.preventDefault(); panels.openTank(); }
  if (e.code === "Escape") panels.close();
});

// ------------------------------------------------------------------ wallpaper mode (ui/wallpaper.ts)
const wallpaper: Wallpaper = new Wallpaper(view, screenRipple, {
  state,
  canEnter: () => !rig.inPov && !paused && !store.isOpen && !panels.isOpen() && !visit,
  tool: () => toolbar.tool,
  setTool,
  resetView() {
    rig.orbitReset();
    rig.zoomReset();
  },
  touching: () => press.id !== -1,
  goToTank: (i, at) => goToTank(i, "ripple", at),
  storeOpen: () => store.isOpen,
  openTank: () => panels.openTank(),
  alerts: wallAlerts,
});
/** what needs the player while the HUD is hidden in wallpaper mode */
function wallAlerts(): WallAlerts {
  const e = state.env;
  let worstTemp = 1;
  for (const f of fish) if (!f.dead) worstTemp = Math.min(worstTemp, env.tempScore(f.def.tempMin, f.def.tempMax));
  const living = fish.filter((f) => !f.dead);
  const out = escapees.list;
  return {
    escape: out.length ? (out.some((x) => x.left < ESCAPE_URGENT) ? "urgent" : true) : false,
    dead: corpses.length > 0,
    sick: living.some((f) => f.sick) ? (living.some((f) => f.sick && f.health < 15) ? "urgent" : true) : false,
    // the same line the "getting hungry" toast uses
    hungry: living.some((f) => f.hunger < 30) ? (living.some((f) => f.hunger < 10) ? "urgent" : true) : false,
    // the same lines that turn the Water gauges red
    water: e.cleanliness < 40 || e.oxygen < 30 || worstTemp < 0.6 ? (e.cleanliness < 20 || e.oxygen < 15 ? "urgent" : true) : false,
  };
}

function onPhoto(x: number, y: number) {
  ray.setFromCamera(toNdc(x, y), camera);
  return ray.intersectObject(stage.photoHit).length > 0;
}

/** hold the sideboard frame: put your own picture in it, or bring the fish drawing back */
function openPhotoPopup() {
  const set = (url: string | undefined) => {
    state.photo = url;
    stage.setPhoto(url);
    save();
  };
  photoPopup(
    !!state.photo,
    (file) => {
      const failed = () => hud.toast("That picture couldn't be used. Try another one.", "warning");
      loadPhoto(file).then(
        (img) =>
          cropPopup(img, (url) => {
            if (!isPhoto(url)) return failed();
            set(url);
            hud.toast("Your picture is in the frame!", "star");
          }),
        failed,
      );
    },
    () => set(undefined),
  );
}

function onTank(x: number, y: number) {
  ray.setFromCamera(toNdc(x, y), camera);
  if (!ray.ray.intersectPlane(glassPlane, _hit)) return false;
  return Math.abs(_hit.x) <= TANK.w / 2 + 0.2 && _hit.y >= -0.3 && _hit.y <= TANK.h + TANK.head;
}

// ------------------------------------------------------------------ picture-in-picture (desktop Chrome / Edge)
// P floats the tank in a small window above every other app. The canvas and its overlays move into that window and
// the game keeps running in it (its frames come from that window, so they don't stop when this tab is in the
// background). There it is only watched: a click knocks on the glass, and P, Esc or the window's own close button bring
// it back. This page shows a note in its place until then.
const PIP_W = 520, PIP_H = 360;
const pipNote = $("pipNote");
const tankPip = new TankPip(view, {
  opened(win) {
    sizeFrom(win); // taps and the camera's shape follow the floating window
    document.documentElement.classList.add("pip");
    pipNote.classList.remove("hidden");
    win.addEventListener("resize", onResize);
    // the page's own handlers on the tank (tools, holding, swiping into a fish) never see the window's pointer
    const quiet = (e: Event) => {
      e.stopPropagation();
      if (e.type === "wheel" || e.type === "contextmenu") e.preventDefault();
      if (e.type === "pointerdown" && (e as PointerEvent).button === 0) tapGlass((e as PointerEvent).clientX, (e as PointerEvent).clientY);
    };
    for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "wheel", "contextmenu", "dblclick"]) {
      win.document.addEventListener(type, quiet, { capture: true, passive: false });
    }
    win.addEventListener("keydown", (e) => {
      if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) tankPip.close();
    });
    onResize();
    loopIn(win);
  },
  closed() {
    sizeFrom(null);
    document.documentElement.classList.remove("pip");
    pipNote.classList.add("hidden");
    onResize();
    loopIn(window);
  },
});
pipNote.addEventListener("click", () => tankPip.close());
holdUpdatesWhile(() => tankPip.isOpen); // a new build waits until the tank is back in the page

function openPip() {
  if (!pipSupported() || rig.inPov || paused || store.isOpen || noclip.enabled || upgrading || resetting) return;
  wallpaper.exit();
  panels.close();
  setTool("look");
  rig.orbitReset();
  rig.zoomReset();
  void tankPip.open(PIP_W, PIP_H);
}

// ------------------------------------------------------------------ POV mode
function enterPov(f: Pet) {
  if (rig.inPov || paused) return;
  if (!f.rideable) {
    hud.toast(`${f.name} is too tiny to control. Try a bamboo or vampire shrimp, or a mystery snail! 🦐🐌`);
    return;
  }
  panels.close();
  pov.reset();
  pov.enabled = true;
  rig.enter(f);
  hud.show3D(true);
  $("fcName").textContent = f.name;
  $("fcSpecies").textContent = petTitle(f.def.id, f.variant);
  $("fcSci").textContent = f.def.scientific;
}
function exitPov() {
  if (!rig.inPov || rig.mode === "toFront") return;
  pov.enabled = false;
  pov.reset();
  rig.exit();
  hud.show3D(false);
  setTool(toolbar.tool);
}
pov.onExit = exitPov;

// ------------------------------------------------------------------ persistence
function save() {
  if (resetting) return;
  // visiting: the scene holds someone else's tank (never saved); your own game waits in visit.home and is saved from there
  if (visit) return void (writeState(visit.home), noteSave(autoSaving));
  tank.pack();
  state.escaped = escapees.toSave();
  state.paused = paused && !upgrading;
  writeState(state);
  noteSave(autoSaving);
}
// ------------------------------------------------------------------ several tanks
/** a pet is still alive in one of the tanks on the shelf (so an empty active tank isn't game over) */
function otherTanksAlive() {
  return state.tanks.some((t, i) => i !== state.active && (t.fish.some((f) => !f.dead) || !!t.escaped?.length));
}
/** switch to another tank: save, swap and rebuild the scene behind the bubbles (or, in wallpaper mode, a ripple) */
function goToTank(i: number, via: "bubbles" | "ripple" = "bubbles", at?: { x: number; y: number }) {
  if (i === state.active || !state.tanks[i] || upgrading || resetting || store.isOpen || rig.inPov || visit) return;
  save();
  panels.close();
  sound.click();
  if (via === "ripple") {
    // wallpaper mode: the ripple rolls over the swap, so the screen never goes blank (and full screen stays on)
    swapTank(i);
    wallpaper.ripple(at?.x, at?.y, true);
    return;
  }
  behindBubbles(() => swapTank(i));
}

/** Make tank i the active one without reloading the page (time away in the new tank is caught up on load). */
function swapTank(i: number) {
  save(); // the old tank as it is now (it kept running under the bubbles), before it's packed away
  switchTank(state, i);
  rebuildActiveTank();
}

/**
 * Take the current tank's pets, food, waste, algae and shells out of the scene, rebuild the room and tank for the
 * active tank's size, and load its world from the save. Used for switching tanks and for upgrading to a bigger one.
 */
function rebuildActiveTank() {
  // (the save must already hold the world to load: save() before any switchTank, since it writes the live pets
  // into whichever tank is active)
  // ---- clear the old tank
  if (items.dragging) items.endDrag();
  select(null);
  tank.clear();
  escapees.clear();
  life.reset();
  // ---- the new size: TANK, the stage, effects and everything placed from the glass
  setTankSize(state.tank ?? "tiny");
  tank.resetWater();
  stage.rebuild();
  applyLook();
  tank.ripples.resize();
  fx.resize();
  outliner.place();
  glassPlane.constant = -TANK.d / 2;
  items.rebuild();
  // ---- the new tank's world, as a page load would build it
  loadWorld();
  updateFoodChips();
  lampK = env.lightK(state.time);
  lastLid = env.lidActive();
  shadeK = 0;
  rig.orbitReset();
  rig.zoomReset();
  onResize();
  renderTankSwitch();
  if (!visit) refreshHud(); // (its gauge warnings are about your own water, never a visited tank's)
  save();
}

/** the My Tanks button under the clock (icon only; its label names the tank you're looking at); it opens the My Tanks list */
function renderTankSwitch() {
  const label = `My tanks (now: ${state.tanks[state.active].name})`;
  $("btnTanks").setAttribute("aria-label", label);
}
$("btnTanks").addEventListener("click", () => {
  if (store.isOpen || rig.inPov || upgrading) return;
  sound.unlock();
  sound.click();
  if (panels.isShown("tanksPanel")) panels.close("tanksPanel");
  else panels.openTanks();
});
renderTankSwitch();

// ------------------------------------------------------------------ multiplayer: visits, gifts and trades
// (net/multiplayer.ts talks to the server; ui/players.ts draws the Players sheet and the visit bar)

/** your own game: the live one, or the copy that waits while you visit someone */
const own = (): GameState => visit?.home ?? state;
/** the saved pets of one of your tanks (the one on screen is live: its saved copy is only fresh after save()) */
function ownTankPets(i: number): FishSave[] {
  const g = own();
  if (i !== g.active) return g.tanks[i].fish;
  return visit ? g.fish : fish.map((f) => f.toSave());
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
  return sizeAtLeast(size, min) && ownTankPets(i).filter((p) => !p.dead).length < TANK_SIZES[size].maxPets;
}

const mpHost: MpHost = {
  busy: () => upgrading || resetting || rig.inPov,
  tanks() {
    save(); // packs the tank on screen (or, on a visit, your waiting game) into the tank list
    return own().tanks.filter((t) => !t.hidden); // hidden tanks never leave the device
  },
  photo: () => own().photo, // shown in your frame to friends who visit

  findPet: (ref) => ownPets().find(({ pet }) => matches(pet, ref))?.pet ?? null,
  takePet(ref) {
    const g = own();
    if (!visit) {
      const f = fish.find((x) => matches({ id: x.id, species: x.def.id, seed: x.seed }, ref));
      if (f) {
        const s = f.toSave();
        f.dispose();
        fish.splice(fish.indexOf(f), 1);
        return s;
      }
    }
    for (let i = 0; i < g.tanks.length; i++) {
      if (i === g.active && !visit) continue; // handled live above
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
    const s: FishSave = { ...p, id: g.nextId++, x: +((Math.random() - 0.5) * size.w * 0.5).toFixed(2), y: +(size.h * 0.75).toFixed(2), z: 0 };
    delete s.dead;
    if (i === g.active && !visit) {
      state.fish.push(s);
      tank.spawn(s);
      sound.welcome();
    } else (i === g.active ? g.fish : g.tanks[i].fish).push(s);
    return g.tanks[i].name;
  },
  hasRoom: () => own().tanks.some((_, i) => ownRoom(i)),
  money: () => own().cents,
  pay(cents) {
    const g = own();
    g.cents = Math.max(0, g.cents + cents);
    if (cents > 0) g.stats.earned += cents;
    if (!visit) refreshHud();
  },
  done: () => (own().mpDone ??= []),
  outbox: () => (own().mpOut ??= []),
  save: () => save(),
  toast: (msg, ic) => hud.toast(msg, ic),
};
const mp = new Multiplayer(mpHost);

// ------------------------------------------------------------------ cloud save (net/cloud.ts)
const cloud: CloudSync = new CloudSync({
  player: () => mp.profile,
  save: () => save(),
  load(text) {
    // another device's game (sanitized): restart on it, behind the usual boot bubbles
    resetting = true; // the pagehide save would otherwise write this game back
    putSave(text);
    location.reload();
  },
  // (nor while the tank is a wallpaper or floats in its own window: a reload would end either; it waits until then)
  quiet: () => !visit && !upgrading && !resetting && !rig.inPov && !store.isOpen && !wallpaper.active && !tankPip.isOpen,
  ask: askCloud,
  changed: () => panels.refreshSync(),
});
mp.cloud = cloud;

/** another device saved newer progress while this one has progress of its own: the player picks one whole game */
function askCloud(c: Conflict): boolean {
  if (document.getElementById("confirmPopup")) return false; // (asked once that popup is gone)
  const ago = (t: number) => {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString();
  };
  const what = (s: Conflict["mine"]) => (s ? `$${fmtMoney(s.cents)} · ${s.pets} ${s.pets === 1 ? "pet" : "pets"} · ${s.tanks} ${s.tanks === 1 ? "tank" : "tanks"}` : "");
  const other = c.remote.deviceLabel || "your other device";
  choicePopup(
    "Which game do you want?",
    `You played on ${other} too, and both games have progress the other doesn't. Pick the one to keep: it becomes your game on every device. Gifts, sales and trades from either one still count.`,
    [
      { label: "Use this device", sub: `${what(c.mine)} · played here ${ago(c.mine?.savedAt ?? Date.now())}` },
      c.theirs
        ? { label: "Use the other device", sub: `${what(c.theirs)} · saved on ${other} ${ago(Date.parse(c.remote.updatedAt) || c.theirs.savedAt)}` }
        : { label: "Use the other device", sub: "It needs a newer version of the game: Settings → Check for updates", disabled: true },
    ],
    (k) => void cloud.choose(k === 0 ? "mine" : "theirs").then(() => mp.kick(500)),
    "Decide later",
  );
  return true;
}

/** Show one of another player's tanks. The first time, your own game is saved and set aside until you leave. */
function visitTank(player: VisitedPlayer, i: number) {
  const t = player.tanks[i];
  if (!t || upgrading || resetting || store.isOpen || rig.inPov || paused) return;
  wallpaper.exit();
  panels.close();
  if (!visit) setTool("look");
  behindBubbles(() => {
    if (!visit) {
      save(); // your tank as it is now (it kept running under the bubbles)
      visit = { player, tank: i, home: JSON.parse(JSON.stringify(state)) as GameState };
    } else Object.assign(visit, { player, tank: i });
    try {
      // the scene is built from the flat tank fields, as for your own tanks: they now hold a copy of theirs
      const c = JSON.parse(JSON.stringify(t)) as TankSave;
      Object.assign(state, { tank: c.tank, fish: c.fish, items: c.items, gear: c.gear, gearPos: c.gearPos, gearV: c.gearV, env: c.env, escaped: [], savedAt: Date.now() });
      state.look = { ...c.look, owned: state.look.owned };
      $("app").classList.add("visiting");
      stage.setPhoto(player.photo); // their picture in the frame (or the fish drawing)
      rebuildActiveTank();
      playersUi.showVisit(visit);
    } catch (err) {
      // a tank this game can't show: straight back home rather than a half-built copy of theirs
      console.error(err);
      restoreHome();
      hud.toast(`Couldn't show ${player.name}'s tank`);
    }
  });
}

/** put your own game back after a visit, exactly as you left it (time away on a visit counts like a pause) */
function restoreHome() {
  if (!visit) return;
  const home = visit.home;
  const time = state.time; // the room's clock kept going
  visit = null;
  for (const k of Object.keys(state)) delete (state as unknown as Record<string, unknown>)[k];
  Object.assign(state, home, { time, savedAt: Date.now() });
  $("app").classList.remove("visiting");
  playersUi.showVisit(null);
  stage.setPhoto(state.photo); // your own picture back in the frame
  rebuildActiveTank();
  setTool("look");
  mp.kick(500); // offers that arrived during the visit
}

/** Go home: your own game comes back exactly as you left it (time away on a visit counts like a pause). */
function leaveVisit() {
  if (!visit || upgrading) return;
  if (rig.inPov) return exitPov();
  panels.close();
  behindBubbles(restoreHome);
}

const playersUi = new PlayersUi(mp, panels, {
  renderer,
  myPets: () => ownPets().map(({ pet, tank }) => ({ pet, tank: own().tanks[tank].name })),
  visiting: () => (visit ? { player: visit.player, tank: visit.tank } : null),
  visit: visitTank,
  leaveVisit,
  canOpen: () => !store.isOpen && !rig.inPov && !upgrading && !paused && !wallpaper.active,
  toast: (msg, ic) => hud.toast(msg, ic),
});
mp.onChange = () => playersUi.refreshButton();
mp.start();

let saveTimer = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) save();
});
window.addEventListener("pagehide", save);
initUpdates(save); // new builds switch on at start-up or when the app is backgrounded, never mid-play (also while paused or shopping)

// ------------------------------------------------------------------ HUD refresh
let hudTimer = 0;
const boostRing = $("boostRing") as unknown as SVGCircleElement;
const boostBtn = $("btnBoost");
let lastBoostState = "";

function refreshHud() {
  const e = state.env;
  const inp = tank.envInputs();
  const lvl = (v: number, bad: number, warn: number): GaugeLevel => (v < bad ? "bad" : v < warn ? "warn" : "ok");
  hud.setGauge("clean", e.cleanliness / 100, `${Math.round(e.cleanliness)}%`, lvl(e.cleanliness, 40, 65));
  hud.setGauge("o2", e.oxygen / 100, `${Math.round(e.oxygen)}%`, lvl(e.oxygen, 30, 55));
  let worst = 1;
  for (const f of fish) worst = Math.min(worst, env.tempScore(f.def.tempMin, f.def.tempMax));
  const arrow = env.heaterActive() ? "↑" : env.chillerActive() ? "↓" : "";
  hud.setGauge("temp", (e.temp - 14) / 20, `${e.temp.toFixed(1)}°${arrow}`, worst < 0.6 ? "bad" : worst < 1 ? "warn" : "ok");
  const cap = env.capacity(inp.plantCount);
  const ratio = inp.bioload / cap;
  hud.setGauge("pop", ratio, `${inp.bioload.toFixed(1)}/${cap.toFixed(0)}`, ratio > 1.25 ? "bad" : ratio > 1 ? "warn" : "ok");
  let hunger = 0, happy = 0;
  for (const f of fish) { hunger += f.hunger; happy += f.happiness; }
  const n = Math.max(1, fish.length);
  hud.setGauge("food", hunger / n / 100, `${Math.round(hunger / n)}%`, lvl(hunger / n, 25, 45));
  hud.setGauge("mood", happy / n / 100, `${Math.round(happy / n)}%`, lvl(happy / n, 35, 55));
  // salinity: only for a tank with salt in it (or saltwater pets in fresh water); a hydrometer reads the number
  const salty = (e.salt ?? 0) > 0 || fish.some((f) => petWater(f.def.id) !== "fresh");
  hud.showGauge("salt", salty);
  if (salty) {
    let worstSalt = 1;
    for (const f of fish) if (!f.dead) worstSalt = Math.min(worstSalt, env.salinityScore(f.def));
    const sg = env.salinity, meter = env.has("hydrometer");
    hud.setGauge("salt", (sg - 1) / 0.03, meter ? sgText(sg) : "?", worstSalt < 0.6 ? "bad" : worstSalt < 1 ? "warn" : "ok");
  }
  hud.setMoney(state.cents, checkin.progress());
  if (rig.fish) {
    ($("fcHunger") as HTMLElement).style.width = rig.fish.hunger + "%";
    ($("fcHappy") as HTMLElement).style.width = rig.fish.happiness + "%";
  }
}

let lastDashNope = -99;
function refreshBoost() {
  const cd = rig.boostCooldown / BOOST.cooldown;
  boostRing.style.strokeDashoffset = String(100.5 * cd);
  // snails can't dash: no button while playing as one
  boostBtn.classList.toggle("hidden", rig.fish?.canBoost === false);
  const tired = !!rig.fish && rig.fish.hunger < BOOST.minHunger;
  if (rig.boostDenied) {
    rig.boostDenied = false;
    if (state.time - lastDashNope > 3) {
      lastDashNope = state.time;
      sound.nope();
    }
    hud.toast(`${rig.fish?.name ?? "Your fish"} is too hungry to dash! Feed them first.`, "fish");
  }
  boostBtn.toggleAttribute("disabled", tired);
  boostBtn.classList.toggle("tired", tired);
  const st = rig.boostTime > 0 ? "active" : cd > 0 ? "cooling" : "ready";
  if (st !== lastBoostState) {
    if (st === "active") sound.whoosh();
    boostBtn.classList.toggle("active", st === "active");
    boostBtn.classList.toggle("cooling", st === "cooling");
    lastBoostState = st;
  }
}

// ------------------------------------------------------------------ water look (scene/waterLook.ts)
const waterLook = new WaterLook(stage);

// ------------------------------------------------------------------ resize & adaptive resolution
function onResize() {
  pausedDirty = true;
  fitApp();
  stage.resize();
  store.resize();
}
window.addEventListener("resize", onResize);
watchViewport(onResize);
onResize();
const resolution = new AdaptiveResolution(stage, () => hud.toast("Switched graphics to Low to keep things smooth", "sparkle"));
graphics.onChange(() => (pausedDirty = true));

// ------------------------------------------------------------------ main loop
let last = performance.now();
let bubblerAcc = 0, filterAcc = 0, simAcc = 0, surfTick = false;
let lastLid = true, storeWasOpen = false;
/** while the Pet Store is open the home tank is off screen: silence its sounds and buzzes and skip its "+$" pop-ups */
function setTankOffstage(on: boolean) {
  sound.hushed = on;
  haptics.hushed = on;
  hud.offstage = on;
}

/** the cheapest pet in the store (prices are fixed), for the game-over check every frame */
const CHEAPEST_PET = Math.min(...Object.values(SPECIES).map((d) => d.price));
/** glow tetras to glow at night: the list and its entries are reused each frame rather than made anew */
const glowList: Glower[] = [];
function glowers() {
  let n = 0;
  for (const f of fish) {
    if (f.def.id !== "glow" || f.dead) continue;
    const g = (glowList[n] ??= { body: f.model.body, pos: f.pos, radius: 0 });
    g.body = f.model.body;
    g.pos = f.pos;
    g.radius = f.model.total * 0.5;
    n++;
  }
  glowList.length = n;
  return glowList;
}
/** how much the glow tetras' glow shows above the night tint (0..1), set each tick for the frame's drawing */
let glowStrength = 0;
/** the window whose frames drive the game: this one, or the picture-in-picture window while the tank is in it */
let loopWin: Window = window;
let loopId = 0;
function nextFrame() {
  loopId = loopWin.requestAnimationFrame(frame);
}
function loopIn(win: Window) {
  try {
    loopWin.cancelAnimationFrame(loopId);
  } catch { /* that window is already closing */ }
  loopWin = win;
  nextFrame();
}
/** the tank can be seen: this tab is showing, or the tank floats in its own window */
const tankShown = () => (tankPip.win ? !tankPip.win.document.hidden : !document.hidden);
function frame() {
  // (this page's clock: another window's frame times count from when that window opened)
  const now = performance.now();
  nextFrame();
  // wallpaper battery saver: idle on battery, run every other 60 Hz frame (skipped time is added to the next dt)
  const capped = wallpaper.idleCapped(now);
  if (capped && now - last < 1000 / WALL_IDLE_FPS - 4) return;
  const rawDt = (now - last) / 1000;
  last = now;
  const frameDt = Math.min(0.05, rawDt);
  let dt = frameDt;
  // (not while capped: 30 fps on purpose must not look like a slow device and cost resolution or quality)
  if (tankShown() && !capped) resolution.update(Math.min(rawDt, 0.1), state.time);

  if (paused) {
    applyUpdate(); // nobody is playing: a downloaded new version can switch on now
    simAcc = 0;
    sound.setAmbience(false, false);
    // nothing moves while paused, so the frame is only drawn again when something changed (a resize, a graphics
    // setting), plus every 0.5 s as a safety net, instead of up to 120 times a second
    pausedDrawT -= frameDt;
    if (pausedDirty || pausedDrawT <= 0) {
      pausedDirty = false;
      pausedDrawT = 0.5;
      renderer.render(scene, camera);
    }
    return;
  }
  pausedDirty = true; // the first paused frame is drawn right away
  // while the store is open the home tank is off screen: simulate it at ~5 Hz (one heavy tick would otherwise hitch every few frames on 120/144 Hz screens), only animate/draw the store
  if (store.isOpen) {
    applyUpdate(); // shopping, not playing: a downloaded new version can switch on now
    sound.setAmbience(false, false); // the home tank is off screen
    if (!storeWasOpen) {
      hud.clearFloaters(); // a "+$" from just before going in shouldn't float over the store
      fishGlow.hide();
    }
    storeWasOpen = true;
    simAcc += frameDt;
    timeUniform.value = state.time + simAcc; // keep plant sway etc. smooth between sim ticks
    if (simAcc < 0.2) {
      store.update(frameDt);
      renderer.render(store.scene, store.camera);
      return;
    }
    dt = Math.min(0.25, simAcc);
    simAcc = 0;
  } else {
    simAcc = 0;
    storeWasOpen = false;
  }
  // the home tank keeps living while you shop, but you can't hear, feel or see it from there
  setTankOffstage(store.isOpen);

  dt *= debugSpeed; // debug panel: fast-forward the whole simulation
  state.time += dt;
  timeUniform.value = state.time;
  const world = life.world;
  world.dt = dt;
  world.time = state.time;
  world.temp = state.env.temp;
  world.oxygen = state.env.oxygen;

  // a visited tank is only shown: its water, pets and timers stand still and nothing is saved or paid
  const live = !visit;
  if (live) {
    env.update(dt, state.time, tank.envInputs());
    syncWater();
  }
  // the lid: shown only when it's bought and switched on. With it on you can swing round the sides but not look down through it.
  const lidOn = env.lidActive();
  stage.setLid(lidOn);
  if (lidOn !== lastLid) {
    lastLid = lidOn;
    if (lidOn) rig.orbitReset(); // a view from above the hood would look down through it
  }
  // moonlight mode (Lv 3): whenever auto mode switches the light off it glows a dim blue instead,
  // on the same timer, so daylight and moonlight crossfade
  const dayK = env.lightK(state.time), moonMix = env.moonK(state.time);
  lampK += (dayK + moonMix * env.moonPower - lampK) * Math.min(1, dt * 3);
  const lampPower = MathUtils.lerp(env.lightPower, 0.35, moonMix);
  const lampColor = lampCol.setHex(env.lightColor).lerp(lampMoon.setHex(LIGHT_MOON), moonMix).getHex();
  // the glow lights the water only (additive, hottest under the bar): strength follows brightness
  // a thick mat of duckweed shades the water: the lamp's beam, glow and light shafts all weaken under it
  shadeK += (matShade(items.surfaceCover()) - shadeK) * Math.min(1, dt * 1.5);
  const lampShown = lampPower * (1 - shadeK);
  stage.setShadows(lampK * lampShown > 0.02);
  stage.setBeamSpot(env.lightSpotX, env.lightSpotZ, env.lightWidth);
  items.setLightBarZ(BEAM.pos.z - 0.2);
  stage.setLightRig(lampColor, lampK * lampShown);
  fishFx.light.value = Math.min(1, lampK * lampShown);
  // fluorescence needs blue light more than bright light: even faint moonlight sets it off
  const fluo = blueLight(lampColor) * Math.min(1, lampK / 0.25) * (1 - shadeK);
  fishFx.blue.value = fluo;
  fishFx.time.value = state.time;
  // the lid strip and the light bar's face glow in the light's color (warm white when it is the plain white light)
  LID_ON.setHex(lampColor === LIGHT_WHITE ? 0xfff0c0 : lampColor);
  (stage.lidStrip.material as MeshBasicMaterial).color.setHex(0x2a3840).lerp(LID_ON, lampK);
  items.setLightGlow(lampColor, lampK, lampShown);
  // the room's own lamp and screens follow the clock (off 11 PM to 6:30 AM), switching over quickly
  const hour = gameHour(state.time), lightsTo = roomLightsOn(hour) ? 1 : 0;
  roomLights = roomLights < 0 ? lightsTo : roomLights + (lightsTo - roomLights) * Math.min(1, dt * 5);
  stage.setRoomTime(hour, nightAmount(state.time), roomLights, state.time);
  // keep the room dark at night (only the water glows), but while its lamp is on in the evening it is half as dark and lamp-warm
  // (the Tank Light alone keeps a little of the room in view; the lamp lights it properly)
  const tankDim = 1 - Math.min(0.2, lampK * 0.2 * lampPower);
  const nightDim = MathUtils.lerp(tankDim, LAMP_DIM, roomLights);
  // a tank light is steady: while it shines, the tank keeps its daytime look and only the room goes dark
  const tankLit = Math.min(1, lampK);
  const dn = nightTint.update(state.time, nightDim, tankLit, tankLit > 0.004 ? outliner.outline() : null, roomLights);
  const ck = clockInfo(state.time);
  // fluorescent fish glow in the dark: a glow above the night tint (a white Tank Light, when it shines, already lights
  // them; under blue light the fish themselves fluoresce, so the glow is fainter)
  glowStrength = nightAmount(state.time) * MathUtils.lerp(1 - tankLit, 0.45, fluo);
  if (ck.text !== lastClock) {
    lastClock = ck.text;
    $("btnShop").classList.toggle("closed", !isShopOpen(state.time));
    $("clockText").textContent = ck.text;
    $("clockIcon").innerHTML = ck.night ? MOON : SUN;
  }
  if (dn === "dusk" && live) hud.toast("Night falls over the tank. Sweet dreams, fish!", "star");
  else if (dn === "dawn" && live) hud.toast("Good morning! The sun is up.", "star");
  tank.food.update(dt, state.time);
  tank.cleaning.update(dt, state.env.cleanliness, tank.brownShare());
  tank.shells.update(dt);
  tank.decayRemains(dt);
  pov.poll();
  if (!rig.inPov || rig.mode === "toFront") pov.input.boost = false;
  life.update(dt, live);

  // bubbler + filter outflow bubbles
  const bp = items.bubblerPos();
  if (bp && env.bubblerActive()) {
    bubblerAcc += dt * 22;
    while (bubblerAcc > 1) {
      bubblerAcc--;
      tank.bubbles.emit(bp.x, bp.y + 0.18, bp.z, 0.055, 0.3, 1);
    }
  }
  const fp = items.filterPos();
  if (fp) filterAcc += dt * (2 + env.filterLevel * 2);
  while (fp && filterAcc > 1) {
    filterAcc--;
    tank.bubbles.emit(fp.x - 0.1, TANK.h - 0.9 * (0.9 + env.filterLevel * 0.2), fp.z + 0.3, 0.03, 0.2, 0.8);
  }
  if (live) escapees.update(dt);
  feeder.update(dt, live, world.night);
  tank.bubbles.update(dt, state.time);
  tank.ripples.update(dt, state.time);
  if (live) life.growDuckweed(dt);
  sound.setAmbience(!store.isOpen && !!fp, !store.isOpen && !!bp && env.bubblerActive());
  tank.silt.update(dt);
  items.updateFloaters(state.time); // duckweed rides the same waves
  if (graphics.high || ((surfTick = !surfTick))) stage.updateSurface(state.time); // Low: ripple at half rate

  // parents' check-in: random visits between 8 AM and 8 PM in-game
  if (live) checkin.update();

  // game over: nothing alive, the dead cleared out, and too little money for even the cheapest fish
  if (live && !fish.length && !corpses.length && !escapees.count && state.cents < CHEAPEST_PET && !otherTanksAlive()) {
    wallpaper.exit();
    $("gameOver").classList.remove("hidden");
  }

  rig.update(dt);
  noclip.update(dt);
  waterLook.update(dt, {
    cleanliness: state.env.cleanliness,
    brownShare: tank.brownShare(),
    night: nightAmount(state.time),
    roomLights,
    roomShade: nightTint.roomShade,
    blend: rig.blend,
    frontDist: rig.frontDist,
    orbited: rig.orbited,
    noclip: noclip.enabled,
  });
  fx.update(dt, state.time, fish, { lamp: Math.min(1.3, lampK * lampShown), color: lampColor, night: nightAmount(state.time) * (1 - tankLit), dirt: Math.pow(1 - state.env.cleanliness / 100, 1.3) });

  hudTimer -= dt;
  if (hudTimer <= 0) {
    hudTimer = 0.25;
    if (live) refreshHud();
  }
  if (rig.inPov) refreshBoost();

  saveTimer += dt;
  if (saveTimer > 8) {
    saveTimer = 0;
    autoSaving = true;
    save();
    autoSaving = false;
  }

  setTankOffstage(false); // the store's own sounds (and anything the player does) play as normal
  if (store.isOpen) {
    store.update(frameDt);
    renderer.render(store.scene, store.camera);
  } else {
    escapees.placeMarks();
    if (live) wallpaper.updateAlerts(frameDt);
    fishGlow.draw(renderer, scene, camera, glowers(), glowStrength);
    screenRipple.render(scene, camera, frameDt);
  }
  if (store.isOpen) escapees.hideMarks();
}

// debug hook for automated checks: dev server and SPLASH_DEV=1 builds only, compiled out of production
if (process.env.NODE_ENV !== "production") {
  (window as unknown as { __game: unknown }).__game = {
    spawnFish: (s: FishSave) => tank.spawn(s),
    state,
    fish,
    rig,
    enterPov,
    exitPov,
    noclip,
    setTool,
    food: tank.food,
    cleaning: tank.cleaning,
    shells: tank.shells,
    items,
    sound,
    ripples: tank.ripples,
    escaped: escapees.list,
    letEscape: (f: Parameters<Escapees["letEscape"]>[0]) => escapees.letEscape(f),
    floorHeight,
    camera,
    enterWallpaper: (x?: number, y?: number) => wallpaper.enter(x, y),
    exitWallpaper: (x?: number, y?: number) => wallpaper.exit(x, y),
    goToTank,
    wallStepTank: (dir: 1 | -1, x?: number, y?: number) => wallpaper.stepTank(dir, x, y),
    newTank,
    TANK,
    scene,
    panels,
    store,
    corpses,
    mp,
    cloud,
    save,
    playersUi,
    visitTank,
    leaveVisit,
    get visit() { return visit; },
    get tool() { return toolbar.tool; },
    get capped() { return wallpaper.idleCapped(performance.now()); },
  };
}

requestAnimationFrame(() => {
  last = performance.now();
  frame();
  (window as unknown as { __booted: boolean }).__booted = true;
  document.documentElement.classList.add("booted");
  try { sessionStorage.removeItem("splashscreen.reloaded"); } catch { /* private mode */ }
  // lift the loading screen once a couple of frames have really been drawn (shaders compiled, tank visible):
  // the page has been under a screen of bubbles since it first loaded: pop them to show the tank
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      void bubbleOpen();
      const from = cloud.takeLoaded();
      if (from) setTimeout(() => hud.toast(`Picked up your game from ${from}`, "cloudSync"), 700);
      // MIGRATION (remove after 2027-01-01, see README: Temporary code to remove):
      // a save from before the Bowl: its Tiny Tank was made a Small Tank (save.ts loadState). Say so once.
      if (grownOnLoad.length) {
        const which = grownOnLoad.length === 1 ? `Your Tiny Tank "${grownOnLoad[0]}" is` : `Your ${grownOnLoad.length} Tiny Tanks are`;
        setTimeout(() => hud.toast(`${which} now a 15 gal Small Tank, free! New tanks start as a round 5 gal Bowl.`, "aquarium"), from ? 4200 : 1200);
      }
      // first start: ask for a player name (it can wait: "Later" plays on without one)
      if (mp.needsName) setTimeout(() => !document.getElementById("confirmPopup") && playersUi.askName(true), 900);
    }),
  );
});
