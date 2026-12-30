// Vivaria: pet vivarium game. Bootstrap + main loop: builds the scene, the tank and the UI, wires them to each
// other, handles input, and runs the frame loop. The rules of the game live in game/ (see wiki/code-layout.md).
import { HandTools } from "#systems/handTools";
import { NetSystem } from "#systems/net";
import { canPay, charge, freeShop } from "#systems/freeShop";
import { ANTS, ANT_SHARE_SIZE, antKind, antsBarPet } from "#config/ants";
import { CREW } from "#config/crew";
import { ECO } from "#config/ecosystem";
import { BalanceCard } from "#ui/balanceCard";
import { tempText } from "#ui/temperature";
import { TROUBLE_TEXT, troubleAt } from "#systems/plants";
import { Box3, Color, MathUtils, MeshBasicMaterial, Vector3 } from "three";
import {
  LIGHT_MOON,
  LIGHT_WHITE,
  MAX_TANKS,
  SPECIES,
  adultLength,
  TANK,
  TANK_SIZES,
  PAY,
  TANK_UPGRADES,
  WATER_NAMES,
  WATER_TANK,
  catalogById,
  extraTankPrice,
  itemMinTank,
  itemWater,
  maxItems,
  tankFull,
  maxPets,
  normalizeVariant,
  pearlFacts,
  pearlTitle,
  petMinTank,
  petTitle,
  petWater,
  randomSeed,
  keepInTank,
  setTankSize,
  tankSize,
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
import type { Bivalve, Pet } from "./entities/pets";
import { collectPearl, pearlPrice, removePearls } from "./game/pearls";
import { CameraRig, BOOST } from "./controls/player";
import { BEAM, createStage, floorHeight } from "./scene/stage";
import { bedExtra, loadGround, regrowGround, saveGround, MATERIALS, bedMaterial } from "./scene/ground";
import { Layout } from "./game/layout";
import { LandscapeTool } from "./ui/landscapeTool";
import { fillWater } from "./scene/water";
import { timeUniform } from "./scene/materials";
import { matShade, blueLight, Environment } from "./systems/environment";
import { NightTint, clockInfo, isShopOpen, midnights, nightAmount, CYCLE } from "./systems/daynight";
import { TankFx } from "./scene/fx";
import { haptics } from "./haptics";
import { graphics } from "./graphics";
import { cleanFish, clearState, defaultState, exportSave, importSave, loadState, newTank, noteJournal, putSave, skipPausedTime, switchTank, writeState, setStock, stockOf, gaveScenery, type FishSave, putInStorage, type GameState, type ItemSave, type TankSave } from "./save";
import { CloudSync, noteSave, type Conflict } from "./net/cloud";
import { $, Hud, fitApp, fmtMoney, sizeFrom, watchViewport, type GaugeLevel } from "./ui/hud";
import { TankPip, pipSupported } from "./ui/pip";
import { FishGlow, type Glower } from "./systems/fishGlow";
import { fishFx } from "./models/fish/swimMaterial";
import { BAG_LITERS, backgroundById, layerDef, substrateById } from "./scene/look";
import { DebugPanel, type DebugHost, type HeldKey } from "./ui/debugPanel";
import { Panels } from "./ui/panels";
import { Journal } from "./ui/journal";
import { choicePopup, popupOpen } from "./ui/popups";
import { veilBoot, veilOpen, veilWipe } from "./ui/veil";
import { holdUpdatesWhile, initUpdates } from "./update";
import { Noclip } from "./controls/noclip";
import { PlayControls } from "./ui/joystick";
import { preventZoom } from "./ui/noZoom";
import { hydrateIcons, icon, type IconName } from "./ui/icons";
import { initSound, sound } from "./audio";
import { ScreenRipple } from "./scene/screenRipple";
import { Multiplayer, petLabel, type MpHost, type PetRef, type VisitedPlayer } from "./net/multiplayer";
import { API_BASE, ApiError, api } from "./net/api";
import { PlayersUi } from "./ui/players";
import { Inbox, type InboxHost } from "./ui/inbox";
import { TankOutliner } from "./scene/tankOutline";
import { WaterLook } from "./scene/waterLook";
import { Lens, type LensSettings } from "./scene/lens";
import { AdaptiveResolution } from "./scene/adaptiveResolution";
import { SettingsButton } from "./ui/settingsButton";
import { roll } from "./ui/rolling";
import { titleCase } from "./ui/text";
import { Toolbar, type Tool } from "./ui/toolbar";
import { TankInput } from "./ui/tankInput";
import { WALL_IDLE_FPS, Wallpaper, type WallAlerts } from "./ui/wallpaper";
import { ViewMode } from "./ui/viewMode";
import { ViewCam } from "./controls/viewMode";
import { FieldNotes } from "./game/fieldNotes";
import { Tank } from "./game/tank";
import { TankLife } from "./game/tankLife";
import { ESCAPE_URGENT, Escapees } from "./game/escapees";
import { filterOutflow } from "#models/gear/filter";
import { AutoFeeder } from "./game/feeder";
import { MidnightPayout } from "./game/payout";
import { catchUpOffline } from "./game/offline";
import { unusedName } from "./game/names";

// ------------------------------------------------------------------ state & world
// the loading screen first, before the tank is built (a no-op in production builds, where the page's inlined boot
// script already put it up; the dev server has no inlined script, so this covers the page as early as it can)
veilBoot();
preventZoom();
fitApp();
hydrateIcons();
initSound();
/** the tank's view: the canvas and its overlays */
const view = $("view");
/** debug panel: how fast the simulation runs (1 = normal; not saved) */
let debugSpeed = 1;
/** debug panel: water readings held still (not saved) */
const debugHeld = new Map<HeldKey, number>();
/** debug panel: frames drawn, and when counting began (0 = not counting) */
let framesDrawn = 0, sampleFrom = 0;
const nightTint = new NightTint(view);
const fishGlow = new FishGlow(view);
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
function setPaused(p: boolean) {
  if (p === paused) return;
  paused = p;
  if (p) {
    state.pausedAt = Date.now();
  } else {
    // pausing freezes every tank, not only the one on screen: the shelf tanks skip the paused time as well
    skipPausedTime(state, Date.now() - (state.pausedAt ?? Date.now()));
    delete state.pausedAt;
  }
  sound.click();
  save();
}
/** the whole game. One object for the whole session: a visit fills it in place with a copy of the other tank */
const state = loadState();
// a game saved while paused opens paused, and the time away doesn't count against the tank
paused = !!state.paused;
loadGround(state.env);
fillWater(state.env, []); // (again once the pets are in: they need water enough)
const stage = createStage(view);
const { scene, camera, renderer } = stage;
const screenRipple = new ScreenRipple(renderer);
/** the showcase look (graphics.showcase): one strong sun, darkness round the tank, and a lens that blurs what is out of focus */
const lens = new Lens(renderer);
const shot: LensSettings = { focus: 10, range: 3, blur: 0, vignette: 0.28, grade: 1, hold: 1, sun: { power: 0, color: new Color(0.75, 0.95, 0.9), dir: stage.sunDir } };
graphics.onShowcase((on) => {
  stage.setShowcase(on);
  if (!on) lens.drop();
});
graphics.onChange((q) => {
  lens.taps = q === "high" ? 56 : 28;
  lens.steps = q === "high" ? 16 : 8;
});
/** draw the tank, through the showcase lens when that look is on */
function drawTank() {
  if (graphics.showcase) lens.render(scene, camera, shot, state.time);
  else renderer.render(scene, camera);
}
/** the tank's background, substrate and frame, from the state */
function applyLook() {
  stage.setBackground(state.look.background);
  stage.setSubstrate(state.look.substrate);
  stage.setFrame(state.look.frame ?? "framed");
}
applyLook();

const env = new Environment(state);
/** the tank on screen: its pets and everything in its water */
const tank = new Tank(state, env, scene);
const { fish, corpses, items } = tank;
// the Tank Light gear: a cool downlight that fades in/out, and keeps the night tint off the tank while on
let lampK = env.lightK(state.time);
/** the tank's outline on screen, for the night tint */
const outliner = new TankOutliner(camera);
let shadeK = 0; // how much the duckweed mat shades the tank right now
const LID_ON = new Color(0xfff0c0);
const lampCol = new Color();
const lampMoon = new Color();
const fx = new TankFx(scene);

const hud = new Hud();
const balanceCard = new BalanceCard();
// important messages are kept in the inbox (on this device), filed under the tank on screen
const inbox = new Inbox();
hud.inbox = inbox;
hud.where = () => (visit ? null : { tank: state.active, name: state.tanks[state.active]?.name ?? "Habitat" });
// the field journal: what the pets were seen doing, and the tank's news (on this device)
const notes = new FieldNotes(() => ({ tank: state.active, name: state.tanks[state.active]?.name ?? "Habitat" }));
hud.onNews = (msg, pet) => { if (!visit) notes.news(msg, [...fish, ...corpses], pet); };
const rig = new CameraRig(stage);
/** View mode's camera: the whole tank, or a pet followed from outside the glass (it takes over from the rig's front view,
 *  which a visit uses) */
const viewCam = new ViewCam(stage, rig, function* () {
  for (const o of items.footprints()) yield { x: o.x, z: o.z, r: o.r * 0.8, y0: o.hangs ? TANK.level - o.h : -0.4, y1: o.hangs ? TANK.level : floorHeight(o.x, o.z) + o.h };
  for (const f of fish) if (f.def.pearls && f !== viewCam.pet) yield { x: f.pos.x, z: f.pos.z, r: f.model.total * 0.5, y0: 0, y1: f.pos.y + f.model.up };
});
const playControls = new PlayControls(view);
// debug: a free-fly camera (switched on from the debug panel) to look around the tank
const noclip = new Noclip(stage, view);

/** snails that climbed out of an open tank and are crawling beside it: tap one to put it back (or it dries out) */
const escapees: Escapees = new Escapees(tank, {
  hud,
  camera,
  rig,
  resume: () => setPaused(false),
  wallpaper: () => wallpaper.active,
  save: () => save(),
});
/** the pets' lives: needs, health, babies, hunts */
const life = new TankLife(tank, {
  hud,
  camera,
  rig,
  playControls,
  visiting: () => !!visit,
  earn,
  save: () => save(),
});

/** load the active tank's world from the save (after catching it up on the time it was away) */
function loadWorld() {
  const away = catchUpOffline(state, env);
  if (away) setTimeout(() => hud.notify(away.msg, away.icon), 600);
  tank.load();
  escapees.load(state.escaped);
}
loadWorld();

/** hair algae grows on the wood and stone as they now stand */
const growOn = () => tank.cleaning.setGround(items.hardPieces());
items.onLayout = growOn;
items.refreshObstacles();

/** a toast about the water's new kind (salt mix went in, or water changes took it out) */
function syncWater() {
  const changed = tank.syncWater();
  if (!changed) return;
  const { water: w, wilt } = changed;
  if (w === "salt") hud.notify(`The water is salty now (SG ${sgText(env.salinity)}): it's a saltwater tank.${wilt ? " Freshwater plants wilt in it." : ""}`, "star");
  else if (w === "fresh") hud.notify(`${state.tanks[state.active]?.name ?? "The habitat"} is fresh water again.${wilt ? " Saltwater plants and corals wilt in it." : ""}`, "star");
  else hud.notify("The water is brackish: too salty for freshwater pets, not salty enough for saltwater ones.", "worried");
}

// ------------------------------------------------------------------ economy
function earn(cents: number, why: string | null, at: Vector3 | null, sx = 0, sy = 0, ic?: IconName) {
  if (cents <= 0 || visit) return; // nothing is earned in someone else's tank
  state.cents += cents;
  state.stats.earned += cents;
  hud.earned(cents, at, camera, sx, sy, !at && !why); // (cleaning gives no reason: it counts up)
  sound.coin();
  haptics.buzz("coin");
  if (why) hud.toast(why, ic);
}

/** the "bought it" sound and buzz (also for a dose given or a plant put back) */
function buyFeedback() {
  sound.buy();
  haptics.buzz("buy");
}

// what the hidden debug panel can do to the game (ui/debugPanel.ts)
const debugHost: DebugHost = {
  tank,
  renderer,
  held: debugHeld,
  save: () => {
    updateFoodChips();
    save();
  },
  toast: (msg) => hud.toast(msg),
  sample(on) {
    // (a frame is drawn in several passes: the counts add up over all of them until they are read)
    const { info } = renderer, now = performance.now(), from = sampleFrom, n = framesDrawn;
    const out = on && from && n ? { fps: (n * 1000) / (now - from), calls: info.render.calls / n, triangles: info.render.triangles / n, ratio: renderer.getPixelRatio() } : null;
    info.autoReset = !on;
    info.reset();
    framesDrawn = 0;
    sampleFrom = on ? now : 0;
    return out;
  },
  setHour(hour) {
    // jump forward to the next time the clock reads this hour, so timers never run backward
    const cycle = state.time - (((state.time % CYCLE) + CYCLE) % CYCLE);
    let t = cycle + (((hour - 6 + 24) % 24) / 24) * CYCLE;
    if (t < state.time) t += CYCLE;
    state.time = t;
    save();
  },
  noclip: () => noclip.enabled,
  setNoclip(on) {
    stepOutOfViewMode();
    noclip.setEnabled(on);
  },
  payoutNow() { state.paidDay = midnights(state.time) - 1; },
  speed: () => debugSpeed,
  setSpeed(k) { debugSpeed = k; },
  spawn({ species, variant, seed, name, count, baby, force }) {
    // the first takes the previewed seed (so a seeded pattern comes out as shown), the rest get their own
    let made = 0, err: string | null = null;
    for (let i = 0; i < count && !err; i++) {
      err = addFish(species, variant, i ? randomSeed() : seed, 0, i === 0 && name ? name : undefined, { grow: baby ? SPECIES[species].breeds?.born ?? 0.3 : 1, force });
      if (!err) made++;
    }
    if (made) {
      sound.welcome();
      if (!err) hud.toast(`Spawned ${made === 1 ? fish[fish.length - 1].name : `${made} pets`}.`, "star");
    }
    return err && made ? `Spawned ${made}: ${err}` : err;
  },
  removePet(f) {
    const i = fish.indexOf(f);
    if (i < 0) return;
    if (viewCam.pet === f) viewCam.tank();
    f.dispose();
    fish.splice(i, 1);
    save();
  },
  restyle(f, variant, seed) {
    const i = fish.indexOf(f);
    if (i < 0) return;
    const followed = viewCam.pet === f;
    const as = { ...f.toSave(), variant, seed };
    f.dispose();
    fish.splice(i, 1);
    const now = tank.spawn(as);
    fish.splice(i, 0, fish.pop()!); // (it keeps its place in the list)
    if (followed) viewCam.follow(now);
    save();
  },
  viewPet(f) {
    panels.close();
    viewMode.tapped(f);
  },
  breedNow: () => life.breedNow(),
  canCarry(f) {
    const b = f.def.breeds;
    return (b?.style === "livebearer" || b?.style === "berried") && (f.sex === null || f.sex === (b.carrier ?? "f"));
  },
  setTankSize(size) {
    if (size === tankSize() || upgrading) return;
    if (paused) setPaused(false); // (as when a bigger tank is bought)
    save();
    // the Shop goes on from this size
    state.gear = state.gear.filter((g) => !TANK_UPGRADES[g]);
    for (const [id, to] of Object.entries(TANK_UPGRADES)) if (sizeAtLeast(size, to)) state.gear.push(id);
    state.tank = size;
    // a smaller tank: what stood outside its glass moves in
    setTankSize(size);
    for (const it of state.items) keepInTank(it, TANK.sand, 0.5);
    rebuildActiveTank();
    backToViewMode();
  },
  exportSave() {
    save();
    return exportSave();
  },
  importSave(raw) {
    const err = importSave(raw);
    if (!err) reloadGame();
    return err;
  },
};

/** a pet bought in the Shop moves into your tank */
function addFish(species: SpeciesId, variant: string, seed: number, price: number, name?: string, debug?: { grow: number; force: boolean }): string | null {
  if (!debug?.force) {
    if (fish.length >= maxPets()) return sound.nope(), "Tank Full";
    if (!freeShop.on && !tankAtLeast(petMinTank(species))) return sound.nope(), `Needs ${tankOrBigger(petMinTank(species))}`;
    if (petWater(species) !== env.water) return sound.nope(), `Needs ${WATER_TANK[petWater(species)]}`;
    // a frog is put straight onto the ground: there has to be some out of the water
    if (SPECIES[species].kind === "frog" && items.shares().land < 0.02) return sound.nope(), "Needs Dry Land";
    const ants = antsBarPet(state.env, tankAtLeast(ANT_SHARE_SIZE));
    if (ants) return sound.nope(), ants;
  } else if (fish.length >= 100) return sound.nope(), "A save holds 100 pets at most."; // (save.ts drops the rest)
  if (!canPay(state, price)) return sound.nope(), "Not Enough";
  charge(state, price);
  const s: FishSave = {
    id: state.nextId++,
    species,
    variant: normalizeVariant(species, variant),
    seed,
    name: name || unusedName(fish),
    since: Date.now(),
    hunger: 70,
    happiness: 70,
    health: 100,
    x: (Math.random() - 0.5) * 2,
    y: TANK.level - 0.6,
    z: TANK.d / 2 - 0.8,
    ...(debug && debug.grow < 1 ? { grow: debug.grow } : {}),
  };
  state.fish.push(s);
  const f = tank.spawn(s);
  if (!debug) {
    sound.welcome();
    hud.toast(`Welcome home, ${f.name} the ${petTitle(species, f.variant)}!`, "star");
  }
  const ratio = env.crowd(tank.envInputs());
  if (ratio > 1 && !debug) hud.notify("The tank is overcrowded! Add plants or a better filter.", "warning");
  save();
  return null;
}

/** what an online call's failure says to the player */
const apiFailure = (e: unknown, fallback: string) => (e instanceof ApiError ? (e.status === 0 ? "Can't reach the server right now." : e.message) : fallback);

/** what the player did to the layout with Landscape and Decorate, to undo and redo */
const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);
const layout = new Layout({
  state,
  items,
  placeBlock: (id, stood) => placeBlock(id, stood),
  refit(what) {
    if (what === "pieces") return tank.refreshPlants();
    if (what === "ground") {
      saveGround(state.env);
      stage.reshape();
      tank.settle();
    }
    if (what !== "gear") fitWater();
    items.rebuildGear();
    items.refreshObstacles();
  },
  changed() {
    const { undo, redo } = layout.next;
    for (const [id, name, what, key] of [["undoBtn", "Undo", undo, isMac ? "⌘Z" : "Ctrl Z"], ["redoBtn", "Redo", redo, isMac ? "⇧⌘Z" : "Ctrl Shift Z"]] as const) {
      const b = $<HTMLButtonElement>(id);
      b.disabled = !what;
      b.dataset.tip = what ? `${name}: ${what}` : name;
      b.dataset.key = key;
      b.setAttribute("aria-label", b.dataset.tip);
    }
  },
});

/** put a piece of the tank's decor away in the stand (shared by all tanks) */
function storeDecor(uid: number) {
  const it = state.items.find((i) => i.uid === uid);
  if (visit || !it) return;
  layout.store(it); // (a dead plant is thrown away)
  tank.refreshPlants();
  haptics.buzz("buy");
  hud.toast(it.dead ? "Cleared away." : `${catalogById(it.id).name} is in storage: Habitat → Storage.`, "storage");
  save();
}

/**
 * A tap on a pearl oyster or mussel whose pearl is ready. Open: the pearl comes out and goes into the Pearl Collection (in
 * the storage). Shut, or closing: the touch only makes it clamp, and a toast says to wait for it to open again.
 */
function tapShellfish(pet: Pet, sx: number, sy: number) {
  const f = pet as Bivalve;
  if (visit) {
    hud.toast(`${f.name}'s pearls are for their owner to harvest.`, "pearl");
    return;
  }
  const r = f.harvest();
  if (r.kind === "pearl") {
    const at = f.pearlAt(new Vector3());
    const { pearl, sold } = collectPearl(state, r.pearl);
    sound.pearl();
    haptics.buzz("buy");
    hud.floatAt(`${pearl.mm.toFixed(1)} mm pearl!`, at, camera, sx, sy);
    hud.notify(`${f.name} gave you a ${pearlTitle(pearl)} (${pearlFacts(pearl)}). It's in your Pearl Collection, in Habitat → Storage: worth $${fmtMoney(pearlPrice(pearl))}.`, "pearl");
    if (sold) earn(sold, "Your Pearl Collection was full: the oldest pearl was sold to make room.", null, sx, sy, "money");
    save();
    return;
  }
  sound.clack();
  haptics.buzz("tap");
  if (r.kind === "shut") hud.toast(`${f.name}'s pearl is ready, but the touch made it clamp shut! Wait for the shell to open again, then tap it once, gently. Knocking on the glass shuts it too.`, "pearl");
}

/** sell pearls from the collection (one, or a few at once) */
function sellPearls(ids: number[]) {
  if (visit || !ids.length) return;
  const n = ids.length;
  const cents = removePearls(state, ids);
  earn(cents, n === 1 ? "Sold a pearl to the jeweler." : `Sold ${n} pearls to the jeweler.`, null, window.innerWidth / 2, 80, "money");
  save();
}

/** a plant just put in where it can't live: say so at once, while it's easy to fix */
function warnNewPlant(it: ItemSave) {
  const c = catalogById(it.id);
  if (c.kind !== "plant") return;
  const trouble = troubleAt(c, items.plantFoot(it), it.size);
  if (trouble) hud.notify(`Your ${c.name} ${TROUBLE_TEXT[trouble].is}. ${TROUBLE_TEXT[trouble].fix}`, "warning");
}

/** why a piece of stored decor can't go into the tank on screen (the same rules as buying it), or null; `stood`: it stood
 *  in this very tank before, so the tank is big enough */
function placeBlock(id: string, stood = false): string | null {
  const c = catalogById(id);
  if (!stood && !tankAtLeast(itemMinTank(c))) return titleCase(`Needs ${tankOrBigger(itemMinTank(c))}`);
  const water = itemWater(c);
  if (water && water !== env.water) return titleCase(`Needs ${WATER_TANK[water]}`);
  if (tankFull(id, state.items)) return "No Room";
  return null;
}

const panels: Panels = new Panels({
  state,
  renderer,
  placeBlock: (id) => placeBlock(id),
  placeStored(id) {
    const n = state.storage?.[id] ?? 0;
    if (visit || n < 1) return "Not in Storage";
    const block = placeBlock(id);
    if (block) return sound.nope(), block;
    warnNewPlant(layout.place(id));
    tank.refreshPlants();
    haptics.buzz("buy");
    save();
    return null;
  },
  storeDecor: (uid) => storeDecor(uid),
  sellPearls,
  buyPet: (species, variant, seed, price) => addFish(species, variant, seed, price),
  storeOpen: () => isShopOpen(state.time),
  buyItem(id: string) {
    const c = catalogById(id);
    if (c.extraTank) {
      // a whole new tank: added to the list (the player goes to it from Habitat → My Habitats)
      const price = extraTankPrice(state.tanks.length);
      if (state.tanks.length >= MAX_TANKS) return sound.nope(), "Owned";
      if (!canPay(state, price)) return sound.nope(), "Not Enough";
      charge(state, price);
      const name = `Habitat ${state.tanks.length + 1}`;
      state.tanks.push(newTank(name));
      buyFeedback();
      hud.toast(`Bought ${name}! Go to it from Habitat → My Habitats.`, "star");
      save();
      return null;
    }
    if (!freeShop.on && !tankAtLeast(itemMinTank(c))) return sound.nope(), `Needs ${tankOrBigger(itemMinTank(c))}`;
    // plants and reef pieces only live in their own water (gear for salt water can be bought ahead, and waits packed away)
    const iw = itemWater(c);
    if (iw && iw !== env.water && (c.kind === "plant" || c.kind === "decor")) return sound.nope(), `Needs ${WATER_TANK[iw]}`;
    if (!canPay(state, c.price)) return sound.nope(), "Not Enough";
    charge(state, c.price);
    if (c.kind === "food") {
      state.food[c.food!.type] += c.food!.amount;
      updateFoodChips();
    } else if (c.kind === "care") {
      if (c.care!.type === "conditioner") state.conditioner = (state.conditioner ?? 0) + c.care!.amount;
      else if (c.care!.type === "salt") state.saltMix = (state.saltMix ?? 0) + c.care!.amount;
      else state.medicine += c.care!.amount;
    } else if (c.kind === "tool") {
      (state.tools ??= []).push(id);
      showTools();
    } else if (c.kind === "gear") {
      state.gear.push(id);
      if (TANK_UPGRADES[id]) {
        regrowGround(state.env, state.tank ?? "tiny", TANK_UPGRADES[id]);
        state.tank = TANK_UPGRADES[id];
      }
      if (id === "lid") state.env.lidOn = true;
      if (id.startsWith("filter")) state.env.filterOn = true;
      items.rebuildGear();
      // (under a full tank neither has anywhere to run)
      if ((id === "waterfall" || id === "fountain") && TANK.level > TANK.h * 0.6) hud.toast("Lower the water to see it run: Landscape → Water.", "swirl");
      if ((id === "mister" || id === "fogger") && TANK.level > TANK.h * 0.97) hud.toast("It dampens the air for life on land. Lower the water to make some: Landscape → Water.", "bubbles");
    } else {
      warnNewPlant(items.add(id));
      tank.refreshPlants();
    }
    buyFeedback();
    hud.toast(`Bought ${c.name}!`);
    save();
    // the bigger tank is built in place right away, with the Shop left open, so the next size can be bought straight
    // after (the save above holds the pets as they are now, to come back in the bigger tank)
    if (TANK_UPGRADES[id]) {
      if (paused) setPaused(false);
      rebuildActiveTank();
      backToViewMode();
      panels.openShop();
    }
    return null;
  },
  fishList: () => fish.map((f) => ({ id: f.id, name: f.name, species: f.def.id, variant: f.variant, seed: f.seed, hunger: f.hunger, happiness: f.happiness, sick: f.sick, treated: f.treated > 0, treatLeft: f.treated, health: f.health, note: f.note, grow: f.grow, expecting: !!f.brood, bred: f.bred, since: f.since, pearl: f.def.pearls ? (f as Bivalve).pearl : undefined })),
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
    if (state.medicine <= 0) return sound.nope(), hud.toast("No medicine left. Buy some in Shop → Food & Care.", "pill"), "No Medicine";
    state.medicine--;
    f.treated = 45;
    buyFeedback();
    for (let i = 0; i < 8; i++) tank.bubbles.emit(f.pos.x, f.pos.y, f.pos.z, 0.06, 0.1, 0.8);
    hud.toast(`${f.name} took their medicine. Keep the water good!`, "pill");
    save();
    return null;
  },
  useConditioner() {
    if (!(state.conditioner ?? 0)) return sound.nope(), hud.toast("No water conditioner. Buy some in Shop → Food & Care.", "pill"), "None Left";
    state.conditioner!--;
    const e = state.env;
    e.cleanliness = Math.min(100, e.cleanliness + 20);
    e.conditionerT = 180;
    for (let i = 0; i < 18; i++) tank.bubbles.emit((Math.random() - 0.5) * TANK.w * 0.8, TANK.sand + Math.random() * 1.5, (Math.random() - 0.5) * TANK.d * 0.6, 0.024, 0.1, 0.9);
    buyFeedback();
    hud.toast("Water conditioner added. The water sparkles!", "bubbles");
    save();
    return null;
  },
  saltInfo: () => ({ sg: env.salinity, water: env.water, evap: env.evapShare, ato: env.atoActive(), meter: env.has("refractometer") ? 2 : env.has("hydrometer") ? 1 : 0, dosing: (state.env.salt ?? 0) > 0 }),
  useSalt() {
    if (!(state.saltMix ?? 0)) return sound.nope(), hud.toast("No salt mix. Buy some in Shop → Food & Care.", "pill"), "None Left";
    const before = env.salinity;
    // a pet that lives in fresh water is in for a shock: say so before the salt goes in
    const fresh = fish.filter((f) => !f.dead && petWater(f.def.id) === "fresh").length;
    state.saltMix!--;
    env.addSalt();
    for (let i = 0; i < 14; i++) tank.bubbles.emit((Math.random() - 0.5) * TANK.w * 0.7, TANK.level - 0.3, (Math.random() - 0.5) * TANK.d * 0.6, 0.02, 0.06, 0.6);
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
    for (let i = 0; i < 10; i++) tank.bubbles.emit((Math.random() - 0.5) * TANK.w * 0.6, TANK.level - 0.2, (Math.random() - 0.5) * TANK.d * 0.5, 0.02, 0.05, 0.5);
    tank.ripples.emit(0, 0, 0.8, 0.5);
    sound.click();
    hud.toast("Topped off with fresh water: the salt stays, so the salinity drops back.", "bubbles");
    save();
  },
  waterChange() {
    env.freshWaterChange();
    for (let i = 0; i < 16; i++) tank.bubbles.emit((Math.random() - 0.5) * TANK.w * 0.8, TANK.sand + Math.random() * 2, (Math.random() - 0.5) * TANK.d * 0.6, 0.024, 0.1, 0.8);
    sound.click();
    hud.toast(env.water === "fresh" ? "Half the water swapped for fresh: it's fresh water now." : "Half the water swapped for fresh: half the salt went with it.", "bubbles");
    syncWater();
    save();
  },
  swimAs(id) {
    const f = fish.find((x) => x.id === id);
    if (f) enterPlay(f);
  },
  sellPet(id, cents) {
    const i = fish.findIndex((x) => x.id === id);
    if (visit || i < 0 || fish[i].dead) return;
    const f = fish[i];
    f.dispose();
    fish.splice(i, 1);
    earn(cents, `Sold ${f.name} to the Shop. Bye ${f.name}!`, null, window.innerWidth / 2, 80, "money");
    save();
  },
  breedInfo(id) {
    const f = fish.find((x) => x.id === id);
    return f ? life.breedInfo(f) : null;
  },
  breederState(id) {
    const f = fish.find((x) => x.id === id);
    if (!f || f.dead || !tank.items.breederBox(_breeder)) return null;
    if (f.boxed) return "in";
    return breederFits(f) ? "out" : null;
  },
  toggleBreeder(id) {
    const f = fish.find((x) => x.id === id);
    if (!f || !tank.items.breederBox(_breeder)) return "There's no Breeder Box in this tank.";
    if (f.boxed) {
      // out under the box, into the open tank
      f.boxed = false;
      f.pos.set((_breeder.min.x + _breeder.max.x) / 2, _breeder.min.y - 0.35, (_breeder.min.z + _breeder.max.z) / 2);
      hud.toast(`${f.name} is back in the tank.`);
    } else {
      if (!breederFits(f)) return `${f.name} is too big for the Breeder Box.`;
      const grown = fish.filter((o) => o.boxed && !o.young && !o.dead).length;
      if (!f.young && grown >= BREEDER_GROWN) return `The Breeder Box holds ${BREEDER_GROWN} grown fish (and any number of fry).`;
      f.boxed = true;
      _breeder.getCenter(f.pos);
      f.target.copy(f.pos);
      hud.toast(f.brood ? `${f.name} is in the Breeder Box: her young will be born safe. Let her out once they're here, or she may eat them.` : `${f.name} is in the Breeder Box, safe from the tank mates.${f.young ? ` It lets itself out once it's ${breederKind(f) ? "grown" : "too big for it"}.` : ""}`, "heart");
    }
    save();
    return null;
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
    // the tank on screen is live: its running pets and the snails out beside it
    if (i === state.active) return fish.length + escapees.count;
    return t.fish.filter((p) => !p.dead).length + (t.escaped?.length ?? 0);
  },
  removeTank(i) {
    const t = state.tanks[i];
    if (!t || state.tanks.length < 2) return "You need at least one habitat.";
    if (upgrading || resetting || rig.inPlay || visit) return "Try again in a moment.";
    if (this.tankPets(i) > 0) return `Move or sell the pets in ${t.name} first.`;
    const name = t.name;
    const drop = () => {
      // (the tank on screen was already switched away from: i is never the active one here)
      // what was heaped up, planted and placed in it isn't thrown out
      const heaped = bedExtra(t.env, t.tank, bedMaterial(t.look.substrate));
      for (const m of MATERIALS) setStock(state, m, stockOf(state, m) + Math.max(0, heaped[m]));
      for (const it of t.items) if (!it.dead) putInStorage(state, it);
      state.tanks.splice(i, 1);
      notes.tankRemoved(i);
      if (state.active > i) state.active--;
      save();
      void mp.upload().catch(() => {}); // friends stop seeing it right away
      sound.click();
      hud.toast(`${name} was removed.`, "check");
      panels.renderTanks();
    };
    if (i !== state.active) {
      save(); // the tank on screen, packed into the list before the list changes
      drop();
      return null;
    }
    // removing the tank you're looking at: move to the one beside it first (behind the bubbles), then remove it
    const to = i > 0 ? i - 1 : 1;
    panels.close();
    behindVeil(() => {
      swapTank(to);
      drop();
    });
    return null;
  },
  renameTank(i, name) {
    if (!state.tanks[i] || !name.trim()) return;
    state.tanks[i].name = name.trim().slice(0, 16);
    save();
  },
  moveToTank(id, to) {
    const t = state.tanks[to];
    const f = fish.find((x) => x.id === id);
    if (!t || to === state.active || !f) return null;
    const size = TANK_SIZES[t.tank];
    if (t.fish.filter((x) => !x.dead).length >= size.maxPets) return sound.nope(), `${t.name} is full.`;
    if (!sizeAtLeast(t.tank, petMinTank(f.def.id))) return sound.nope(), `${t.name} is too small for ${f.name}.`;
    if (waterKind(sgOf(t.env.salt ?? 0, t.env.evap ?? 0)) !== petWater(f.def.id)) return sound.nope(), `${f.name} needs ${WATER_NAMES[petWater(f.def.id)]}.`;
    if (antsBarPet(t.env, sizeAtLeast(t.tank, ANT_SHARE_SIZE))) return sound.nope(), antKind(t.env) && !ANTS[antKind(t.env)!].peaceful ? `${t.name} has ants that live alone.` : `The ants in ${t.name} need a bigger tank to share.`;
    // it arrives somewhere in the middle of the other tank (that tank may be a different size)
    const s = f.toSave();
    delete s.box; // the Breeder Box stays behind: it arrives in the other tank's open water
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
    return { capacity: env.capacity(inp.plantCount), bioload: inp.bioload, filter: env.filterLevel, plants: inp.plantCount, land: items.shares().land };
  },
  lightInfo: () => {
    const plants = tank.envInputs().plantCount;
    return { spectrum: env.lightSpectrum, excess: env.lightExcess(state.time, plants), wants: env.lightPower * 2.5, plants };
  },
  balanceCard: balanceCard.el,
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
            return { error: apiFailure(e, "Couldn't make a code.") };
          }
        },
        async use(code) {
          let data: string;
          try {
            data = (await api<{ data: string }>("POST", "/transfer/claim", { body: { code }, timeout: 30_000 })).data;
          } catch (e) {
            return apiFailure(e, "Couldn't use that code.");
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
  buySubstrate(id) {
    const def = layerDef(id), m = bedMaterial(def.id);
    if (!canPay(state, def.price)) return sound.nope(), "Not Enough";
    charge(state, def.price);
    setStock(state, m, stockOf(state, m) + BAG_LITERS);
    landscape.refresh();
    buyFeedback();
    hud.toast(`Bought ${BAG_LITERS} L of ${def.name}!`, "check");
    save();
    return null;
  },
  buyCrew(id) {
    const c = CREW[id], crew = tank.crew;
    const trouble = crew.trouble(id, env.humidity);
    if (visit) return "Not Here";
    if (trouble === "salt") return sound.nope(), "Needs Fresh Water";
    if (trouble === "land") return sound.nope(), "Needs Dry Land";
    if (crew.full(id)) return sound.nope(), "Enough Already";
    if (!canPay(state, c.price)) return sound.nope(), "Not Enough";
    charge(state, c.price);
    crew.add(id);
    buyFeedback();
    hud.toast(`${c.plural} are in!${trouble ? " Their air is too dry: put the lid on, or add a Mister or Fogger." : ""}`, "check");
    save();
    return null;
  },
  crew: (id) => ({ count: tank.crew.count(id), full: tank.crew.full(id), trouble: tank.crew.trouble(id, env.humidity) }),
  buyAnts(id) {
    const def = ANTS[id], ants = tank.ants;
    if (visit) return "Not Here";
    if (ants.kind) return sound.nope(), "One Colony to a Tank";
    const trouble = ants.trouble(id, env.humidity, fish.length);
    if (trouble === "salt") return sound.nope(), "Needs Fresh Water";
    if (trouble === "land") return sound.nope(), "Needs Dry Land";
    if (trouble === "soil") return sound.nope(), "Needs Soil or Sand";
    if (trouble === "crowded") return sound.nope(), def.peaceful ? "Needs an Empty or 40 gal Tank" : "Needs a Tank Without Pets";
    if (!canPay(state, def.price)) return sound.nope(), "Not Enough";
    charge(state, def.price);
    ants.found(id);
    buyFeedback();
    hud.toast(`${def.name} moved in!${trouble === "dry" ? " Their air is too dry: put the lid on, or add a Mister or Fogger." : " Watch them dig by the front glass."}`, "check");
    save();
    return null;
  },
  ants: () => {
    const a = tank.ants, id = a.kind;
    return { id, workers: a.workers, food: a.larder, health: a.health, trouble: id ? a.trouble(id, env.humidity, fish.length) : null, check: (k) => a.trouble(k, env.humidity, fish.length) };
  },
  feedAnts() {
    if (visit) return "Not Here";
    const err = tank.ants.feed();
    if (!err) sound.click(), save();
    return err;
  },
  rehomeAnts() {
    if (visit) return;
    tank.ants.rehome();
    save();
  },
  lookAtAnts() {
    const view = tank.ants.nestView();
    if (!view) return;
    panels.close();
    viewMode.peekNest(view, tank.ants.kind!, tank.ants.workers);
  },
  lookAtCrew(id) {
    const at = tank.crew.find(id);
    if (!at) return;
    panels.close();
    viewMode.peek(at, id);
  },
  buyLook(id) {
    const def = backgroundById(id);
    if (!canPay(state, def.price)) return "Not Enough";
    charge(state, def.price);
    state.look.owned.push("bg:" + id);
    this.setLook(id);
    hud.toast(`Bought ${def.name}!`);
    return null;
  },
  setLook(id) {
    state.look.background = id;
    stage.setBackground(id);
    save();
  },
  setFrame(style) {
    state.look.frame = style;
    stage.setFrame(style);
    save();
  },
  onChange: () => save(),
  gearBack() {
    items.rebuildGear();
    items.refreshObstacles();
  },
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
  notes.forget();
  writeState(defaultState());
  location.reload();
}
$("btnRestart").addEventListener("click", () => restartGame());

/** run `rebuild` behind the loading screen; nothing else may start until it has cleared */
function behindVeil(rebuild: () => void) {
  upgrading = true;
  void veilWipe(rebuild).finally(() => (upgrading = false));
}

new SettingsButton(panels, { busy: () => rig.inPlay, debug: new DebugPanel(panels, debugHost), visiting: () => !!visit, toast: (msg) => hud.toast(msg), makeRoom: () => viewMode.makeRoom() });
const payout = new MidnightPayout(tank, { hud, earn, save: () => save() });
const feeder = new AutoFeeder(tank, { toast: (msg, ic) => hud.notify(msg, ic, { go: "supplies" }), stockChanged: () => updateFoodChips() });

// ------------------------------------------------------------------ tools & input
const landscape = new LandscapeTool({
  renderer,
  state,
  stage,
  tank,
  scene,
  hud,
  layout,
  save: () => save(),
  shaped() {
    fitWater();
    items.rebuildGear();
    items.refreshObstacles();
  },
  fitWater: () => fitWater(true),
  openShop: () => panels.openShop("decor"),
});
/** stand the water where the tank's level says, but never below what its pets need (scene/water.ts) */
function fitWater(sliding = false) {
  if (!fillWater(state.env, fish)) return;
  stage.fill();
  tank.settle();
  tank.ripples.resize();
  if (sliding) return; // (building the gear again is slow: once, when the slider is let go)
  items.rebuildGear();
  items.refreshObstacles();
}
/** the lid is off while you landscape or have a tool in the tank: it is out of the way */
function lidShown() {
  return env.lidActive() && toolbar.tool !== "land" && !net.showing && !hands.showing;
}
// (a new pet can need more water than the tank holds)
setInterval(() => fitWater(), 500);
const toolbar = new Toolbar((t) => {
  input.select(null);
  if (t !== "look") rig.orbitReset(); // the other tools work from the front
  landscape.setOn(t === "land"); // cleaning and moving need to reach the gravel
  net.use(t === "net");
  hands.use(t === "sponge" || t === "vac" ? t : null);
  viewMode.toolSet(t);
}, (t) => {
  if (t !== "net" || state.tools?.includes("net")) return true;
  viewMode.makeRoom();
  panels.openShop("tools"); // (no net yet: this is where they are sold)
  return false;
});
/** the sponge and the vacuum of the Tools page (systems/handTools.ts) */
const hands = new HandTools(tank, scene);
/** the 3D net the Net tool steers (systems/net.ts) */
const net = new NetSystem(tank, scene, {
  emptied(amount, at) {
    tank.refreshPlants();
    netPay += amount * PAY.duckweed;
    earn(Math.floor(netPay), null, at);
    netPay %= 1; // the odd part of a cent waits for the next netful
    save();
  },
  cleared() {
    tank.refreshPlants();
    save();
  },
  full: () => hud.toast("The net is full: lift it out of the water to empty it.", "net"),
  scooping: () => sound.scrub(),
  dipped: () => sound.plop(),
});
let netPay = 0;
/** the net can be swapped to once it is bought; until then its row in the Tools page leads to the Shop */
function showTools() {
  const own = !!state.tools?.includes("net");
  $("netChip").classList.toggle("hidden", !own);
  $("netNote").textContent = own ? "Sweep up duckweed, lift out to empty" : `Duckweed · $${(catalogById("net").price / 100).toFixed(2)} in the Shop`;
}
showTools();
const setTool = (t: Tool) => toolbar.set(t);
/** the Breeder Box: a small fish or its fry fits (shrimp, snails, crawlers and big fish don't); a few grown ones at once */
const _breeder = new Box3();
const BREEDER_GROWN = 3;
/** kinds small enough to live in it when grown: up to 8 cm in real life (config/species/lengths.ts) */
const breederKind = (f: Pet) => adultLength(f.def.id) <= 0.8;
const breederFits = (f: Pet) => f.swims && f.def.kind === "fish" && f.def.id !== "musk" && (f.young ? f.fitsBox : breederKind(f));
function updateFoodChips() {
  roll($("flakeCount"), String(state.food.flake));
  roll($("pelletCount"), String(state.food.pellet));
  roll($("brineCount"), String(state.food.brine));
  // the fry food chip only shows once you have some (or it's picked)
  $("brineChip").classList.toggle("hidden", state.food.brine <= 0 && toolbar.foodType !== "brine");
}
updateFoodChips();

// ------------------------------------------------------------------ wallpaper mode (ui/wallpaper.ts)
const wallpaper: Wallpaper = new Wallpaper(view, screenRipple, {
  state,
  canEnter: () => !rig.inPlay && !paused && !panels.isOpen() && !visit && !viewMode.active,
  tool: () => toolbar.tool,
  setTool,
  resetView() {
    rig.orbitReset();
    rig.zoomReset();
  },
  touching: () => input.touching,
  goToTank: (i, at) => goToTank(i, "ripple", at),
  openTank: (tab) => panels.openTankTab(tab),
  alerts: wallAlerts,
});
// ------------------------------------------------------------------ View mode (ui/viewMode.ts)
/** the game is over: the way to start again covers the tank */
let over = false;
/** where the buttons on the journal's messages go */
const inboxHost: Omit<InboxHost, "openPet"> = {
  activeTank: () => state.active,
  petName: (id) => fish.find((f) => f.id === id && !f.dead)?.name ?? null,
  openSupplies() {
    viewMode.makeRoom();
    panels.openShop("food");
  },
  openFriends() {
    viewMode.makeRoom();
    playersUi.open();
  },
};
const viewMode: ViewMode = new ViewMode(viewCam, notes, inbox, inboxHost, {
  canEnter: () => !rig.inPlay && !visit && !upgrading && !resetting && !over && !wallpaper.active && !noclip.enabled && !tankPip.isOpen,
  clear() {
    panels.close();
    setTool("look");
    rig.orbitReset();
    rig.zoomReset();
  },
  toggleTool: (t) => toolbar.toggle(t),
  pets: () => fish,
  toast: (msg) => hud.toast(msg),
  tank: () => ({ index: state.active, name: state.tanks[state.active]?.name ?? "Habitat" }),
  lidOn: () => lidShown(),
  readout: () => ({ clock: clockInfo(state.time), temp: state.env.temp, clean: state.env.cleanliness, cents: state.cents, size: TANK_SIZES[state.tank ?? "tiny"].name }),
  paused: () => paused,
  setPaused,
  sheet: () => panels.shown(),
  openSettings: () => panels.openSettings(),
  openShop: () => panels.openShop("pets"),
  sheetBack: () => panels.shopBack(),
  openTankPage(page) {
    if (page === "storage") panels.openStorage();
    else if (page === "collection") openCollection();
    else if (page === "tanks") panels.openTanks();
    else if (page === "friends") playersUi.open();
    else panels.openTankTab(page === "pets" ? "Inhabitants" : page === "water" ? "Water" : "Equipment");
  },
  closeSheet: (now) => panels.close(undefined, now),
  tool: () => toolbar.tool,
  setTool,
  swim: (p) => enterPlay(p),
  wallpaper(from, x, y) {
    if (paused) setPaused(false); // a wallpaper moves
    wallpaper.enter(x, y, from);
    // (the button held down for it is gone by the time the finger lifts, which is when full screen may be asked for)
    window.addEventListener("pointerup", () => wallpaper.fingerUp(), { once: true, capture: true });
  },
});
/** View mode is the game's screen. What has to leave it (Play mode, a visit, another tank, picture-in-picture, the free
 *  camera) comes back to it, and to the pet that was followed where there is one, as soon as nothing is in the way. */
let viewNext: Pet | null = null;
/** leave View mode for something that comes back to it */
function stepOutOfViewMode(pet: Pet | null = null) {
  if (viewMode.active) viewNext = pet;
  viewMode.exit(true);
}
function backToViewMode() {
  if (!viewMode.canEnter()) return;
  const pet = viewNext;
  viewNext = null;
  viewMode.enter(pet && !pet.dead && fish.includes(pet) ? pet : undefined);
}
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
      if (e.type === "pointerdown" && (e as PointerEvent).button === 0) input.tapGlass((e as PointerEvent).clientX, (e as PointerEvent).clientY);
    };
    for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "wheel", "contextmenu", "dblclick"]) {
      win.document.addEventListener(type, quiet, { capture: true, passive: false });
    }
    win.addEventListener("keydown", (e) => {
      if ((e.key === "/" || e.code === "Escape") && !e.repeat) tankPip.close();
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

// ------------------------------------------------------------------ input on the tank (ui/tankInput.ts)
const input: TankInput = new TankInput({
  tank,
  life,
  escapees,
  stage,
  rig,
  hud,
  panels,
  toolbar,
  landscape,
  layout,
  wallpaper,
  pip: tankPip,
  viewMode,
  viewCam,
  paused: () => paused,
  setPaused,
  visiting: () => !!visit,
  earn,
  save: () => save(),
  foodChanged: () => updateFoodChips(),
  storeDecor,
  net,
  hands,
  enterPlay: (f) => enterPlay(f),
  tapShellfish,
  openPip: () => openPip(),
  leaveVisit: () => leaveVisit(),
});
setTool("look");

function openPip() {
  if (!pipSupported() || rig.inPlay || paused || noclip.enabled || upgrading || resetting) return;
  wallpaper.exit();
  stepOutOfViewMode();
  panels.close();
  setTool("look");
  rig.orbitReset();
  rig.zoomReset();
  void tankPip.open(PIP_W, PIP_H);
}

// ------------------------------------------------------------------ Play mode
function enterPlay(f: Pet) {
  if (rig.inPlay) return;
  if (paused) setPaused(false); // (picked from the tank's panel in a paused tank)
  panels.close();
  const turned = viewMode.active ? viewCam.turned : null;
  stepOutOfViewMode(viewCam.pet === f ? f : null); // (back to following it, if that is what it was)
  if (turned !== null) rig.orbitFrom(turned); // (swoop in from the side the camera was on)
  playControls.reset();
  playControls.enabled = true;
  rig.enter(f);
  hud.show3D(true);
  drawPlay(f);
}
/** the inhabitants that can be played, in the order View mode follows them */
const playable = () => fish.filter((f) => !f.dead);
/** swim on as the next inhabitant, or the one before */
function switchPlay(dir: 1 | -1) {
  if (!playControls.enabled || !rig.fish) return;
  const list = playable(), f = list[(list.indexOf(rig.fish) + dir + list.length) % list.length];
  if (!f || f === rig.fish) return;
  sound.click();
  if (viewNext) viewNext = f; // (View mode was following the one before: it comes back to this one)
  rig.switchTo(f);
  drawPlay(f);
}
/** who the player is swimming as, and what the keys do for them */
function drawPlay(f: Pet) {
  $("playName").textContent = f.name;
  $("playKind").textContent = petTitle(f.def.id, f.variant);
  $("playSci").textContent = f.def.scientific;
  $("playHint").textContent = `Drag to Look Around${f.def.crawl?.speed === 0 ? "" : ` · WASD to ${f.swims ? "Swim" : "Move"}`}${f.canShut ? " · Space to Shut" : f.canBoost ? " · Space to Dash" : ""}${playable().length > 1 ? " · Q and E to Switch" : ""}`;
  const [act, pic] = f.canShut ? (["Shut", "shell"] as const) : (["Dash", "boost"] as const);
  const btn = $("btnAction");
  btn.setAttribute("aria-label", act);
  btn.dataset.tip = act;
  btn.querySelector("span")!.textContent = act;
  btn.querySelector("i")!.innerHTML = icon(pic);
  drawPlayStats();
}
/** Play mode's readings of the pet, as on its card. Each turns red when it is bad: weak, too hungry to dash, unhappy */
function drawPlayStats() {
  const f = rig.fish;
  if (!f) return;
  $("playSwitch").hidden = playable().length < 2; // (nobody to switch to)
  for (const [id, v, low] of [["playHealth", f.health, 25], ["playFed", f.hunger, BOOST.minHunger], ["playMood", f.happiness, 35]] as const) {
    roll($(id).querySelector("b")!, `${Math.round(v)}%`);
    $(id).classList.toggle("low", v < low);
  }
}
function exitPlay() {
  if (!rig.inPlay || rig.mode === "toFront") return;
  playControls.enabled = false;
  playControls.reset();
  rig.exit();
  hud.show3D(false);
  setTool(toolbar.tool);
}
playControls.onExit = exitPlay;
playControls.onSwitch = switchPlay;

// ------------------------------------------------------------------ persistence
function save() {
  if (resetting) return;
  // visiting: the scene holds someone else's tank (never saved); your own game waits in visit.home and is saved from there
  if (visit) return void (writeState(visit.home), noteSave(autoSaving));
  tank.pack();
  state.escaped = escapees.toSave();
  state.paused = paused && !upgrading;
  noteFinds();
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
  if (i === state.active || !state.tanks[i] || upgrading || resetting || rig.inPlay || visit) return;
  if (paused) setPaused(false); // (picked in a paused tank: the paused time ends here for every tank)
  save();
  panels.close();
  sound.click();
  if (via === "ripple") {
    // wallpaper mode: the ripple rolls over the swap, so the screen never goes blank (and full screen stays on)
    swapTank(i);
    wallpaper.ripple(at?.x, at?.y, true);
    return;
  }
  behindVeil(() => swapTank(i));
}

/** Make tank i the active one without reloading the page (time away in the new tank is caught up on load). */
function swapTank(i: number) {
  save(); // the old tank as it is now (it kept running under the bubbles), before it's packed away
  switchTank(state, i);
  rebuildActiveTank();
}

/**
 * Take the current tank's pets, food, waste, algae and shells out of the scene, rebuild the tank for the
 * active tank's size, and load its world from the save. Used for switching tanks and for upgrading to a bigger one.
 */
function rebuildActiveTank() {
  debugHeld.clear(); // (they were held for the old tank's water)
  // (the save must already hold the world to load: save() before any switchTank, since it writes the live pets
  // into whichever tank is active)
  // ---- clear the old tank
  landscape.cancel();
  if (items.dragging) items.endDrag();
  layout.clear();
  input.select(null);
  stepOutOfViewMode();
  notes.reset();
  tank.clear();
  escapees.clear();
  life.reset();
  env.resetBalance();
  inBalance = null;
  // ---- the new size: TANK, the stage, effects and everything placed from the glass
  setTankSize(state.tank ?? "tiny");
  tank.resetWater();
  loadGround(state.env);
  fillWater(state.env, []);
  stage.rebuild();
  applyLook();
  tank.ripples.resize();
  fx.resize();
  outliner.place();
  input.tankChanged();
  net.reset();
  hands.reset();
  items.rebuild();
  // ---- the new tank's world, as a page load would build it
  loadWorld();
  items.refreshObstacles();
  fitWater();
  updateFoodChips();
  lampK = env.lightK(state.time);
  lastLid = lidShown();
  shadeK = 0;
  rig.orbitReset();
  rig.zoomReset();
  onResize();
  if (!visit) refreshHud(); // (its gauge warnings are about your own water, never a visited tank's)
  save();
}


// ------------------------------------------------------------------ Collection (ui/journal.ts)
/** write the pets you have now into the Collection, and say so for a species you never had before */
function noteFinds() {
  for (const id of noteJournal(state)) hud.notify(`New in your Collection: ${SPECIES[id].name}!`, "book");
}
const journal = new Journal({
  state,
  renderer,
  note() {
    if (visit) return; // the scene holds someone else's tank
    tank.pack();
    noteFinds();
  },
});
/** the Collection opens from the Habitat menu */
function openCollection() {
  if (rig.inPlay || upgrading) return;
  panels.openSheet("journalPanel");
  journal.opened();
}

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
  return sizeAtLeast(size, min) && !antsBarPet(e, sizeAtLeast(size, ANT_SHARE_SIZE)) && ownTankPets(i).filter((p) => !p.dead).length < TANK_SIZES[size].maxPets;
}

const mpHost: MpHost = {
  busy: () => upgrading || resetting || rig.inPlay,
  tanks() {
    save(); // packs the tank on screen (or, on a visit, your waiting game) into the tank list
    return own().tanks.filter((t) => !t.hidden); // hidden tanks never leave the device
  },
  photo: () => own().photo, // (for the picture frame, which is not in the game right now)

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
    const s: FishSave = { ...p, id: g.nextId++, since: Date.now(), x: +((Math.random() - 0.5) * size.w * 0.5).toFixed(2), y: +(size.h * 0.75).toFixed(2), z: 0 };
    delete s.dead;
    delete s.box; // it was in the sender's Breeder Box: here it swims free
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
  notify: (msg, ic) => hud.notify(msg, ic, { anyTank: true }),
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
      const live = i === s.active && !visit; // the tank on screen: added to the scene as well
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
            save();
            rebuildActiveTank();
          }
        }
      }
    }
    if (Array.isArray(g.pets)) for (const p of g.pets.slice(0, 30)) {
      const f = cleanFish(p);
      if (f) mpHost.givePet({ ...f, since: Date.now() });
    }
    if (!visit) {
      updateFoodChips();
      refreshHud();
    }
  },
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
  quiet: () => !visit && !upgrading && !resetting && !rig.inPlay && !wallpaper.active && !tankPip.isOpen,
  ask: askCloud,
  changed: () => panels.refreshSync(),
});
mp.cloud = cloud;

/** another device saved newer progress while this one has progress of its own: the player picks one whole game */
function askCloud(c: Conflict): boolean {
  if (popupOpen()) return false; // (asked once that popup is gone)
  const ago = (t: number) => {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? "Just Now" : m < 60 ? `${m} Min Ago` : m < 48 * 60 ? `${Math.round(m / 60)} Hr Ago` : new Date(t).toLocaleDateString();
  };
  const what = (s: Conflict["mine"]) => (s ? `$${fmtMoney(s.cents)} · ${s.pets} ${s.pets === 1 ? "Pet" : "Pets"} · ${s.tanks} ${s.tanks === 1 ? "Habitat" : "Habitats"}` : "");
  const other = c.remote.deviceLabel || "your other device";
  choicePopup(
    "Which Game Do You Want?",
    `You played on ${other} too, and both games have progress the other doesn't. Pick the one to keep: it becomes your game on every device. Gifts, sales and trades from either one still count.`,
    [
      { label: "Use This Device", sub: `${what(c.mine)} · Played Here ${ago(c.mine?.savedAt ?? Date.now())}` },
      c.theirs
        ? { label: "Use the Other Device", sub: `${what(c.theirs)} · Saved on ${titleCase(other)} ${ago(Date.parse(c.remote.updatedAt) || c.theirs.savedAt)}` }
        : { label: "Use the Other Device", sub: "It needs a newer version of the game: Settings → Check for Updates.", disabled: true },
    ],
    (k) => void cloud.choose(k === 0 ? "mine" : "theirs").then(() => mp.kick(500)),
    "Decide Later",
  );
  return true;
}

/** Show one of another player's tanks. The first time, your own game is saved and set aside until you leave. */
function visitTank(player: VisitedPlayer, i: number) {
  const t = player.tanks[i];
  if (!t || upgrading || resetting || rig.inPlay) return;
  if (paused) setPaused(false);
  wallpaper.exit();
  panels.close();
  if (!visit) setTool("look");
  behindVeil(() => {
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
      rebuildActiveTank();
      // View mode is left for a visit, but not its look: the visit's bar, sheets and popups wear it too
      document.documentElement.classList.add("viewing");
      playersUi.showVisit(visit);
    } catch (err) {
      // a tank this game can't show: straight back home rather than a half-built copy of theirs
      console.error(err);
      restoreHome();
      hud.toast(`Couldn't show ${player.name}'s habitat.`);
    }
  });
}

/** put your own game back after a visit, exactly as you left it (time away on a visit counts like a pause) */
function restoreHome() {
  if (!visit) return;
  const home = visit.home;
  const time = state.time; // the clock kept going
  visit = null;
  for (const k of Object.keys(state)) delete (state as unknown as Record<string, unknown>)[k];
  Object.assign(state, home, { time, savedAt: Date.now() });
  $("app").classList.remove("visiting");
  document.documentElement.classList.remove("viewing");
  playersUi.showVisit(null);
  showTools();
  rebuildActiveTank();
  setTool("look");
  mp.kick(500); // offers that arrived during the visit
}

/** Go home: your own game comes back exactly as you left it (time away on a visit counts like a pause). */
function leaveVisit() {
  if (!visit || upgrading) return;
  if (rig.inPlay) return exitPlay();
  panels.close();
  behindVeil(restoreHome);
}

const playersUi = new PlayersUi(mp, panels, {
  renderer,
  myPets: () => ownPets().map(({ pet, tank }) => ({ pet, tank: own().tanks[tank].name })),
  visiting: () => (visit ? { player: visit.player, tank: visit.tank } : null),
  visit: visitTank,
  leaveVisit,
  toast: (msg, ic) => hud.toast(msg, ic),
});
mp.onChange = () => {
  playersUi.refreshButton();
  // a friend's offer waiting for an answer: one message in the inbox (the Friends badge counts them too)
  for (const o of mp.incoming) {
    if (!inbox.firstTime("offer:" + o.id)) continue;
    const pet = `${o.pet.name} the ${petLabel(o.pet)}`;
    const msg =
      o.kind === "gift" ? `${o.from.name} wants to give you ${pet}!`
      : o.kind === "sale" ? `${o.from.name} offers you ${pet} for $${fmtMoney(o.price ?? 0)}.`
      : `${o.from.name} offers to trade ${pet} for one of your pets.`;
    hud.notify(`${msg} Open Friends → Offers to answer.`, o.kind === "gift" ? "gift" : o.kind === "sale" ? "money" : "swap", { anyTank: true, go: "friends" });
  }
};
mp.start();

let saveTimer = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) save();
});
window.addEventListener("pagehide", save);
initUpdates(save); // new builds switch on at start-up or when the app is backgrounded, never mid-play

// ------------------------------------------------------------------ HUD refresh
let hudTimer = 0;
const actionRing = $("actionRing") as unknown as SVGCircleElement;
const actionBtn = $("btnAction");
let lastActionState = "";

/** the tank on screen has reached its balance (null: not known yet) */
let inBalance: boolean | null = null;

function refreshHud() {
  const e = state.env;
  const inp = tank.envInputs();
  const lvl = (v: number, bad: number, warn: number): GaugeLevel => (v < bad ? "bad" : v < warn ? "warn" : "ok");
  hud.setGauge("clean", e.cleanliness / 100, `${Math.round(e.cleanliness)}%`, lvl(e.cleanliness, 40, 65));
  hud.setGauge("o2", e.oxygen / 100, `${Math.round(e.oxygen)}%`, lvl(e.oxygen, 30, 55));
  let worst = 1;
  for (const f of fish) worst = Math.min(worst, env.tempScore(f.def.tempMin, f.def.tempMax));
  const arrow = env.heaterActive() ? "↑" : env.chillerActive() ? "↓" : "";
  hud.setGauge("temp", (e.temp - 14) / 20, `${tempText(e.temp)}${arrow}`, worst < 0.6 ? "bad" : worst < 1 ? "warn" : "ok");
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
  // the air's damp matters to what lives above the water
  const onLand = fish.some((f) => f.onLand), humidPlants = state.items.some((it) => !it.up && !!catalogById(it.id).humid);
  hud.showGauge("humid", onLand || humidPlants || TANK.level < TANK.h * 0.97);
  const damp = env.humidity, least = onLand ? 75 : humidPlants ? 55 : 0;
  hud.setGauge("humid", damp / 100, `${Math.round(damp)}%`, damp >= least ? "ok" : onLand && damp < 65 ? "bad" : "warn");
  hud.showGauge("air", onLand);
  if (onLand) hud.setGauge("air", (e.air ?? 100) / 100, `${Math.round(e.air ?? 100)}%`, (e.air ?? 100) < 45 ? "warn" : "ok");
  balanceCard.show(env.balance, e.nutrients ?? 0);
  // news once it gets there; again only after it has properly slipped
  if (env.balance) {
    const score = env.balance.score;
    if (inBalance === null) inBalance = score >= ECO.balanced - 5;
    else if (inBalance && score < ECO.selfFrom + 10) inBalance = false;
    else if (!inBalance && score >= ECO.balanced) {
      inBalance = true;
      hud.notify("Your tank is in balance! Plants, animals and cleaners keep each other going, so it needs little care.", "sprout");
    }
  }
  hud.showGauge("salt", salty);
  if (salty) {
    let worstSalt = 1;
    for (const f of fish) if (!f.dead) worstSalt = Math.min(worstSalt, env.salinityScore(f.def));
    const sg = env.salinity, meter = env.has("hydrometer");
    hud.setGauge("salt", (sg - 1) / 0.03, meter ? sgText(sg) : "?", worstSalt < 0.6 ? "bad" : worstSalt < 1 ? "warn" : "ok");
  }
  hud.setMoney(state.cents);
}

let lastDashNope = -99;
function refreshAction() {
  const cd = rig.boostCooldown / BOOST.cooldown;
  actionRing.style.strokeDashoffset = String(cd); // (the ring is 1 long: full when it can dash again)
  // snails can't dash, and have nothing else to do: no action button while playing as one (a mussel or oyster can shut)
  actionBtn.classList.toggle("hidden", rig.fish?.canBoost === false && !rig.fish.canShut);
  const tired = !!rig.fish?.canBoost && rig.fish.hunger < BOOST.minHunger;
  if (rig.boostDenied) {
    rig.boostDenied = false;
    if (state.time - lastDashNope > 3) {
      lastDashNope = state.time;
      sound.nope();
    }
    hud.toast(`${rig.fish?.name ?? "Your fish"} is too hungry to dash! Feed them first.`, "fish");
  }
  actionBtn.toggleAttribute("disabled", tired);
  actionBtn.classList.toggle("tired", tired);
  const st = rig.boostTime > 0 ? "active" : cd > 0 ? "cooling" : "ready";
  if (st !== lastActionState) {
    if (st === "active") sound.whoosh();
    actionBtn.classList.toggle("active", st === "active");
    actionBtn.classList.toggle("cooling", st === "cooling");
    lastActionState = st;
  }
}

// ------------------------------------------------------------------ water look (scene/waterLook.ts)
const waterLook = new WaterLook(stage);

// ------------------------------------------------------------------ resize & adaptive resolution
function onResize() {
  fitApp();
  stage.resize();
}
window.addEventListener("resize", onResize);
watchViewport(onResize);
onResize();
const resolution = new AdaptiveResolution(stage, () => hud.toast("Switched graphics to Low to keep things smooth.", "sparkle"));

// ------------------------------------------------------------------ main loop
let last = performance.now();
const _outflow = new Vector3();
let bubblerAcc = 0, filterAcc = 0, surfTick = false;
let lastLid = true;
/** the cheapest pet in the Shop (prices are fixed), for the game-over check every frame */
const CHEAPEST_PET = Math.min(...Object.values(SPECIES).map((d) => d.price));
/** glow tetras and GFP axolotls to glow at night: the list and its entries are reused each frame rather than made anew */
const glowList: Glower[] = [];
function glowers() {
  let n = 0;
  for (const f of fish) {
    if ((f.def.id !== "glow" && !(f.def.id === "axolotl" && f.variant.startsWith("gfp-"))) || f.dead) continue;
    const g = (glowList[n] ??= { body: f.model.body, pos: f.pos, radius: 0 });
    g.body = f.model.body;
    g.pos = f.pos;
    g.radius = f.model.total * 0.5;
    n++;
  }
  glowList.length = n;
  items.glowers(glowList);
  return glowList;
}
/** how much the glow tetras' glow shows above the night tint (0..1), set each tick for the frame's drawing */
let glowStrength = 0;
/** the night, as the last tick left it: how dark it is round the tank, and how far the Tank Light keeps the tank lit */
const dusk = { room: 1, tank: 0 };
/** lay the night over the picture (the tank's outline on screen follows the camera, so also while paused) */
function drawNight() {
  // (up close with View mode's camera your eyes get used to the dark: the night is a good deal less deep)
  // (and the showcase look, dark all round, keeps its nights lighter too, so the tank can still be read)
  const used = (1 - 0.42 * viewCam.blend) * (graphics.showcase ? 0.72 : 1), tintLit = 1 - (1 - dusk.tank) * used;
  return nightTint.update(state.time, dusk.room * used, tintLit, tintLit > 0.004 ? outliner.outline() : null);
}
/** place the camera, set the lens, and give the water its look from there. `dt` is 0 while the tank stands still */
function aimCamera(dt: number, frameDt: number) {
  rig.update(dt || frameDt);
  document.documentElement.classList.toggle("in-play", rig.inPlay); // Play mode's look, until the camera is back out of the water
  backToViewMode();
  // View mode's camera takes over from the front view. The lens keeps the tank sharp
  viewMode.update(frameDt);
  const seen = noclip.enabled || rig.inPlay ? null : viewCam.update(frameDt);
  const swung = Math.abs(Math.sin(rig.orbitYaw));
  shot.focus = seen?.focus ?? rig.frontDist;
  shot.range = seen?.range ?? 0.4 + (TANK.d / 2) * (1 - swung) + (TANK.w / 2) * swung + (TANK.h / 2) * Math.min(1, rig.orbitPitch);
  shot.blur = seen?.blur ?? (noclip.enabled ? 0 : 0.2 * (1 - rig.blend));
  shot.hold = 1 - rig.blend;
  noclip.update(dt);
  waterLook.update(dt, {
    cleanliness: state.env.cleanliness,
    brownShare: tank.brownShare(),
    night: nightAmount(state.time),
    blend: rig.blend,
    frontDist: seen ? viewCam.frontDist : rig.frontDist,
    noclip: noclip.enabled,
    showcase: graphics.showcase,
  });
}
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
  framesDrawn++;
  const frameDt = Math.min(0.05, rawDt);
  // (not while capped: 30 fps on purpose must not look like a slow device and cost resolution or quality)
  if (tankShown() && !capped) resolution.update(Math.min(rawDt, 0.1), state.time);

  if (paused) {
    // the tank stands still, but you can still look round it, follow a pet or change the view
    sound.setAmbience(false, false);
    drawNight();
    aimCamera(0, frameDt);
    fishGlow.draw(renderer, scene, camera, glowers(), glowStrength);
    escapees.placeMarks();
    drawTank();
    return;
  }

  const dt = frameDt * debugSpeed; // debug panel: fast-forward the whole simulation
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
    for (const [k, v] of debugHeld) state.env[k] = v;
    syncWater();
  }
  // the lid: shown only when it's bought and switched on. With it on you can swing round the sides but not look down through it.
  const lidOn = lidShown();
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
  stage.setNight(nightAmount(state.time));
  // it stays dark round the tank at night (the Tank Light alone keeps a little of it in view)
  dusk.room = 1 - Math.min(0.2, lampK * 0.2 * lampPower);
  // a tank light is steady: while it shines, the tank keeps its daytime look and only what is round it goes dark
  const tankLit = (dusk.tank = Math.min(1, lampK));
  const dn = drawNight();
  // fluorescent fish glow in the dark: a glow above the night tint (a white Tank Light, when it shines, already lights
  // them; under blue light the fish themselves fluoresce, so the glow is fainter)
  glowStrength = nightAmount(state.time) * MathUtils.lerp(1 - tankLit, 0.45, fluo) * (1 - 0.55 * viewCam.blend); // (close up it is a halo, so the fish itself still shows)
  if (dn === "dusk" && live) {
    hud.toast("Night falls over the tank. Sweet dreams, fish!", "star");
    notes.add("Night fell over the tank.");
  } else if (dn === "dawn" && live) {
    hud.toast("Good morning! The sun is up.", "star");
    notes.add("The sun came up.");
  }
  tank.food.update(dt, state.time);
  tank.cleaning.update(dt, state.env.cleanliness, tank.brownShare(), live ? env.algaeStarved(tank.envInputs()) : 0);
  if (live) tank.breakDown(dt);
  tank.shells.update(dt);
  tank.crew.update(dt);
  tank.ants.update(dt);
  tank.decayRemains(dt);
  playControls.poll(frameDt);
  if (!rig.inPlay || rig.mode === "toFront") playControls.input.action = false;
  life.update(dt, live);

  // bubbler + filter outflow bubbles
  const bp = items.bubblerPos();
  if (bp && env.bubblerActive()) {
    bubblerAcc += dt * 180; // (an air stone gives off a dense column of them)
    while (bubblerAcc > 1) {
      bubblerAcc--;
      tank.bubbles.emit(bp.x, bp.y + 0.18, bp.z, 0.011, 0.3, 1);
    }
  }
  const fp = items.filterPos();
  if (fp && env.filterLevel) filterAcc += dt * (12 + env.filterLevel * 12); // (none while it is switched off)
  while (fp && filterAcc > 1) {
    filterAcc--;
    const out = filterOutflow(_outflow).add(fp); // (from the spout, just under the surface)
    tank.bubbles.emit(out.x + (Math.random() - 0.5) * 0.15, out.y - 0.04, out.z, 0.006, 0.2, 0.8);
  }
  // the pump's waterfall and fountain: rings and the odd bubble where they meet the pool
  const flowing = items.updateFlow(dt, (x, z) => {
    tank.ripples.emit(x, z, 0.28, 0.3);
    if (Math.random() < 0.35) tank.bubbles.emit(x, TANK.level - 0.12, z, 0.007, 0.1, 0.5);
  });
  items.updateMist(dt, env.misterActive(), env.foggerActive(), (x, z) => tank.ripples.emit(x, z, 0.12, 0.12));
  if (live) escapees.update(dt);
  feeder.update(dt, live, world.night);
  tank.bubbles.update(dt, state.time);
  tank.ripples.update(dt, state.time);
  if (live) {
    life.growDuckweed(dt);
    life.growPlants(dt);
    const news = tank.crew.live(dt, env.humidity);
    news.push(...tank.ants.live(dt, env.humidity, fish.length));
    for (const msg of news) hud.notify(msg, "sprout");
    if (news.length) save();
  }
  sound.setAmbience(!!fp, (!!bp && env.bubblerActive()) || flowing);
  tank.silt.update(dt);
  net.update(dt, state.time, camera);
  hands.update(dt, state.time, camera);
  items.updateFloaters(state.time); // duckweed rides the same waves
  if (graphics.high || ((surfTick = !surfTick))) stage.updateSurface(state.time); // Low: ripple at half rate

  // the day's money, as the clock passes 12 AM
  if (live) payout.update();

  // game over: nothing alive, the dead cleared out, and too little money for even the cheapest fish
  if (live && !over && !fish.length && !corpses.length && !escapees.count && !tank.ants.kind && state.cents < CHEAPEST_PET && !otherTanksAlive()) {
    over = true;
    wallpaper.exit();
    viewMode.exit();
    $("gameOver").classList.remove("hidden");
  }

  aimCamera(dt, frameDt);
  if (live) notes.update(dt, fish);
  // the sun's shafts: gone at night, lost in murky water, and faint while the Tank Light's own beam shines
  shot.sun.power = 0.3 * (1 - 0.92 * nightAmount(state.time)) * (1 - 0.6 * Math.min(1, lampK)) * Math.pow(state.env.cleanliness / 100, 0.8) * (1 - 0.8 * waterLook.fromAbove);
  fx.update(dt, state.time, fish, { lamp: Math.min(1.3, lampK * lampShown), color: lampColor, night: nightAmount(state.time) * (1 - tankLit), dirt: Math.pow(1 - state.env.cleanliness / 100, 1.3) });

  hudTimer -= dt;
  if (hudTimer <= 0) {
    hudTimer = 0.25;
    if (live) refreshHud();
    drawPlayStats();
  }
  if (rig.inPlay) refreshAction();

  saveTimer += dt;
  if (saveTimer > 8) {
    saveTimer = 0;
    autoSaving = true;
    save();
    autoSaving = false;
  }

  escapees.placeMarks();
  if (live) wallpaper.updateAlerts(frameDt);
  fishGlow.draw(renderer, scene, camera, glowers(), glowStrength);
  screenRipple.render(drawTank, frameDt);
}

// debug hook for automated checks: dev server and VIVARIA_DEV=1 builds only, compiled out of production
if (process.env.NODE_ENV !== "production") {
  (window as unknown as { __game: unknown }).__game = {
    spawnFish: (s: FishSave) => tank.spawn(s),
    hud,
    inbox,
    state,
    fish,
    rig,
    enterPlay,
    exitPlay,
    noclip,
    setTool,
    layout,
    food: tank.food,
    cleaning: tank.cleaning,
    crew: tank.crew,
    ants: tank.ants,
    shells: tank.shells,
    eggs: tank.eggs,
    life,
    env,
    /** fast-forward: the whole game `k` times as fast */
    setSpeed: (k: number) => (debugSpeed = k),
    items,
    sound,
    net,
    hands,
    ripples: tank.ripples,
    escaped: escapees.list,
    letEscape: (f: Parameters<Escapees["letEscape"]>[0]) => escapees.letEscape(f),
    floorHeight,
    camera,
    enterWallpaper: (x?: number, y?: number) => viewMode.toWallpaper(x, y),
    exitWallpaper: (x?: number, y?: number) => wallpaper.exit(x, y),
    goToTank,
    viewMode,
    viewCam,
    notes,
    /** ms per frame for the drawing alone, `n` frames back to back (for checks: the frame rate depends on the window) */
    drawTime(n = 40) {
      const gl = renderer.getContext(), px = new Uint8Array(4);
      const done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // (waits for the graphics card)
      for (let i = 0; i < 10; i++) drawTank();
      done();
      const t = performance.now();
      for (let i = 0; i < n; i++) drawTank();
      done();
      return +((performance.now() - t) / n).toFixed(2);
    },
    wallStepTank: (dir: 1 | -1, x?: number, y?: number) => wallpaper.stepTank(dir, x, y),
    newTank,
    TANK,
    scene,
    panels,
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
  try { sessionStorage.removeItem("vivaria.reloaded"); } catch { /* private mode */ }
  // lift the loading screen once a couple of frames have really been drawn (shaders compiled, tank visible):
  // the page has been covered since it first loaded
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      void veilOpen();
      const from = cloud.takeLoaded();
      if (from) setTimeout(() => hud.toast(`Picked up your game from ${from}.`, "cloudSync"), 700);
      // MIGRATION (remove at version 4.0.0, see README: Temporary code to remove): say where the scenery went
      if (gaveScenery) hud.notify("The automatic scenery is gone, so everything in your tank is yours to move. Matching stones, wood and plants are waiting free in Habitat → Storage.", "storage");
      // first start: ask for a player name (it can wait: "Later" plays on without one)
      if (mp.needsName) setTimeout(() => !popupOpen() && playersUi.askName(true), 900);
    }),
  );
});
