// Input on the tank from outside it: what a tap, drag, hold, pinch or wheel does with each tool (Feed, Clean, Decorate,
// Landscape) or
// with none, in wallpaper mode and on a visit, and the keyboard shortcuts.
import type { GearKey } from "#systems/gearAway";
import type { Layout, PoseWas } from "#game/layout";
import { Box3, MathUtils, Plane, Raycaster, Vector2, Vector3 } from "three";
import { PAY, TANK, bowlRim, catalogById, keepInTank } from "#config";
import { sound } from "#audio";
import type { CameraRig } from "#controls/player";
import type { Bivalve, Pet } from "#entities/pets";
import type { Escapees } from "#game/escapees";
import type { Tank } from "#game/tank";
import type { TankLife } from "#game/tankLife";
import { haptics } from "#haptics";
import type { GearSpot, ItemSave } from "#save";
import { touched } from "#models/touch";
import { layerDef } from "#scene/look";
import { bedMaterial, floorHeight, surfaceMaterial } from "#scene/ground";
import { hangsOnGlass } from "#systems/items";
import type { HandTools } from "#systems/handTools";
import type { NetSystem } from "#systems/net";
import { canTrim, cuttingsFrom, isPlant, PLANT_CUT, TROUBLE_TEXT, troubleAt } from "#systems/plants";
import type { Stage } from "#scene/stage";
import { BendTool } from "./bendTool";
import { $, appSize, type Hud } from "./hud";
import type { LandscapeTool } from "./landscapeTool";
import type { Panels } from "./panels";
import { popupOpen } from "./popups";
import type { TankPip } from "./pip";
import { wipes, type Toolbar } from "./toolbar";
import type { ViewMode } from "./viewMode";
import type { ViewCam } from "#controls/viewMode";
import { WALL_EXIT_MS, WALL_SWIPE_ZONE, type Wallpaper } from "./wallpaper";

const _tank = new Box3();
/** what a tap on the lid may land on: the hood and a little round it */
const _lid = new Box3();

export interface TankInputHost {
  tank: Tank;
  life: TankLife;
  escapees: Escapees;
  stage: Stage;
  rig: CameraRig;
  hud: Hud;
  panels: Panels;
  toolbar: Toolbar;
  landscape: LandscapeTool;
  /** what the player did to the layout, to undo and redo */
  layout: Layout;
  wallpaper: Wallpaper;
  pip: TankPip;
  /** View mode, and the camera it steers */
  viewMode: ViewMode;
  viewCam: ViewCam;
  paused(): boolean;
  setPaused(p: boolean): void;
  /** another player's tank is on screen: look, tap the glass and swim as a pet, nothing more */
  visiting(): boolean;
  earn(cents: number, why: string | null, at: Vector3 | null, sx?: number, sy?: number): void;
  save(): void;
  /** the food stock changed (the counts on the food chips) */
  foodChanged(): void;
  /** put a piece of decor away in the storage */
  storeDecor(uid: number): void;
  /** the 3D net follows the pointer while the Net tool is on */
  net: NetSystem;
  /** ... and so do the sponge, the vacuum and the scissors */
  hands: HandTools;
  enterPlay(f: Pet): void;
  /** a tap on a pearl oyster or mussel: harvest its pearl if it's ready and the shell is open (else it clamps shut) */
  tapShellfish(f: Pet, sx: number, sy: number): void;
  openPip(): void;
  leaveVisit(): void;
}

/** the scrub brush's radius on screen (px) */
const BRUSH_R = 42;
/** screen px of finger travel per pinch while dragging in feed mode */
const FEED_STEP = 34;
/** how steeply the camera must look down (the y of where it points) for a click to aim food on the water */
const AIM_TILT = 0.35;
const UP = new Vector3(0, 1, 0);
/** Decorate: how far the selected item turns per px of a sideways swipe (half a turn in about 300 px) */
const SWIPE_TURN = 0.0105;
/** and per notch of the mouse wheel (5°; a notch scrolls about 100) */
const WHEEL_TURN = MathUtils.degToRad(5) / 100;
/** how long a finger is held on a fish to swim as it */
const HOLD_MS = 420;
/** ms within which a second finger has to follow the first for the two to be a pinch while cleaning */
const PINCH_MS = 250;

/** the key press is typing into a text field */
const typing = (e: KeyboardEvent) => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName ?? "");

export class TankInput {
  /** Decorate tool: the item last tapped or dragged is "selected" for the Store / Remove button, R key and mouse wheel */
  private selected: ItemSave | null = null;
  /** ... or the piece of gear tapped, for its Off button */
  private gear: GearKey | null = null;
  private adjustButtons: HTMLButtonElement[] = [];
  private readonly view = $("view");
  private readonly brush = $("brush");
  private readonly ndc = new Vector2();
  private readonly ray = new Raycaster();
  private readonly dropPlane = new Plane(new Vector3(0, 0, 1), 0);
  private readonly surface = new Plane();
  private readonly look = new Vector3();
  /** the front glass: taps on it knock */
  private readonly glassPlane = new Plane(new Vector3(0, 0, 1), -TANK.d / 2);
  private readonly hit = new Vector3();
  /** the finger (or mouse button) the current gesture follows */
  private readonly press = { swipe: false, turn: false, rotated: false, id: -1, x: 0, y: 0, t: 0, moved: false, dragAcc: 0, lx: 0, ly: 0, timer: 0 as unknown as ReturnType<typeof setTimeout>, consumed: false };
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private pinchDist = 0;
  private lastStir = 0;
  private lastDrop = 0;
  /** cleaning pays in whole amounts: what has built up so far */
  private scrubAcc = 0;
  /** the item being turned smoothly by a swipe or the wheel, and where it stood when the turn began */
  private turning: { it: ItemSave; x: number; z: number; was: PoseWas } | null = null;
  /** the same for a piece of gear (the waterfall), with its saved spot from before */
  private turningGear: { key: GearKey; was?: GearSpot } | null = null;
  /** how the piece being dragged stood before */
  private dragWas: PoseWas | null = null;
  /** the handles on driftwood's branches */
  readonly bender: BendTool;
  private wheelTimer = 0 as unknown as ReturnType<typeof setTimeout>;

  constructor(private readonly host: TankInputHost) {
    const { tank } = host;
    this.bender = new BendTool(host);
    tank.items.onLand = (p, id) => this.stir(p, 5, id);
    host.hands.onSnip = (it, at) => this.snip(it, at);
    $("placeItem").addEventListener("click", () => this.select(null));
    $("delItem").addEventListener("click", () => {
      const it = this.selected;
      if (!it) return;
      // nothing is lost: it goes into storage, so there's nothing to confirm
      this.stir(tank.items.posOf(it), 6, it.id);
      host.storeDecor(it.uid);
      this.select(null);
    });
    $("undoBtn").addEventListener("click", () => this.step(true));
    $("redoBtn").addEventListener("click", () => this.step(false));
    $("gearOff").addEventListener("click", () => {
      if (this.gear) this.turnOff(this.gear);
    });
    $("adjustButton").addEventListener("click", () => this.adjusting(!this.adjustOpen));
    $("bendItem").addEventListener("click", () => {
      this.showOption("Bend");
      this.adjusting(false); // (out of the way of the handles)
    });
    // a press beside the Adjust buttons puts them away (on the tank: see down). Undo goes along with them
    window.addEventListener("pointerdown", (e) => {
      if (!(e.target as Element).closest?.("#view, #adjustMenu, #adjustButton, #undoBar")) this.adjusting(false);
    });
    this.adjustButtons = [...document.querySelectorAll<HTMLButtonElement>("[data-adjust]")];
    for (const b of this.adjustButtons) b.addEventListener("click", () => this.adjust(b.dataset.adjust as "tx" | "tz" | "sink", Number(b.dataset.step)));
    const view = this.view;
    view.addEventListener("pointerdown", (e) => this.down(e));
    view.addEventListener("pointermove", (e) => this.move(e));
    const up = (e: PointerEvent) => this.up(e);
    view.addEventListener("pointerup", up);
    view.addEventListener("pointercancel", up);
    view.addEventListener("pointerleave", () => host.landscape.hide());
    view.addEventListener("contextmenu", (e) => e.preventDefault());
    view.addEventListener("wheel", (e) => this.wheel(e), { passive: false });
    window.addEventListener("keydown", (e) => this.key(e));
  }

  /** a finger is on the tank */
  get touching() {
    return this.press.id !== -1;
  }

  /** View mode with no tool in hand: gestures steer its camera, and a tap tends to
   *  what needs a hand, or picks a pet to follow */
  private get viewing() {
    return this.host.viewMode.active && this.host.toolbar.tool === "look";
  }

  /** the tank was rebuilt at another size: the glass moved */
  tankChanged() {
    this.glassPlane.constant = -TANK.d / 2;
  }

  /** Decorate's Adjust: the buttons that lean, tip, sink, lift and bend the selected piece */
  private get adjustOpen() {
    return !$("adjustMenu").classList.contains("hidden");
  }
  /** the option used last: its name is on the button, and it is marked in the row */
  private option = "Lean";
  private showOption(name = this.option) {
    // (most pieces can't be bent)
    this.option = name === "Bend" && $("bendItem").classList.contains("hidden") ? "Lean" : name;
    $("adjustButton").querySelector("span")!.textContent = this.option;
    $("adjustButton").setAttribute("aria-label", `Adjust: ${this.option}`);
    for (const b of this.adjustButtons) b.classList.toggle("active", b.textContent === this.option);
  }
  private adjusting(open: boolean) {
    $("adjustMenu").classList.toggle("hidden", !open);
    $("adjustButton").setAttribute("aria-expanded", String(open));
  }

  select(it: ItemSave | null, gear: GearKey | null = null) {
    if (!it || it !== this.selected) this.adjusting(false);
    this.selected = it;
    this.bender.select(this.host.toolbar.tool === "move" ? it : null);
    this.gear = gear;
    const decorating = this.host.toolbar.tool === "move";
    $("rotateBar").classList.toggle("hidden", !decorating || (!it && !gear));
    $("delItem").classList.toggle("hidden", !!gear);
    $("gearOff").classList.toggle("hidden", !gear);
    const del = $("delItem") as HTMLButtonElement;
    del.disabled = !it;
    $("delLabel").textContent = it?.dead ? "Clear Away" : "Store";
    del.setAttribute("aria-label", $("delLabel").textContent!);
    const c = it ? catalogById(it.id) : null;
    // (what floats or hangs on the glass can't be tipped or sunk)
    const fixed = !it || hangsOnGlass(it.id) || !!catalogById(it.id).floating;
    for (const b of this.adjustButtons) b.classList.toggle("hidden", fixed);
    $("adjustButton").classList.toggle("hidden", fixed);
    this.showOption();
  }

  /** the Scissors closed at `at`, on this plant (or on nothing) */
  private snip(it: ItemSave | null, at: Vector3) {
    const { tank, hud } = this.host, { items } = tank;
    sound.snip();
    if (!it || this.host.visiting() || !tank.state.items.includes(it)) return;
    const c = catalogById(it.id);
    if (canTrim(it)) return this.cutBack(it, items.cutSize(it, at));
    if (it.dead) hud.toast(`This ${c.name} died. Clear it away with Decorate.`, "warning");
    else if (c.floating) hud.toast(`The Net scoops up ${c.name}.`, "net");
    else if (it.up) hud.toast(`This ${c.name} was dug up. Plant it again first.`, "warning");
    else hud.toast(`This ${c.name} is too small to cut. Let it grow.`, "sprout");
  }

  /** cut a plant back to size `to`: pieces of leaf come off, and its cuttings go into the storage */
  private cutBack(it: ItemSave, to: number) {
    const { tank, hud, hands } = this.host, c = catalogById(it.id), from = it.size ?? 1;
    const bits = tank.items.cutOff(it, to, 8 + Math.round((from - to) * 16));
    const n = this.host.layout.trim(it, to);
    if (n === null) return;
    hands.clippings.drop(bits);
    tank.refreshPlants();
    if (to === PLANT_CUT) this.stir(tank.items.posOf(it), 4, it.id);
    haptics.buzz("tap");
    if (n) hud.toast(`${n} ${c.name} ${n === 1 ? "cutting is" : "cuttings are"} in storage: Habitat → Storage.`, "sprout");
    else if (to === PLANT_CUT && !cuttingsFrom(from, to)) hud.toast("Cut back. Let it grow bigger to get cuttings.", "sprout");
    this.host.save();
  }

  /** say what is wrong with a plant that was just picked */
  private checkPlant(it: ItemSave) {
    if (!isPlant(it)) return;
    const c = catalogById(it.id), trouble = it.dead ? null : troubleAt(c, this.host.tank.items.plantFoot(it), it.size);
    if (it.dead) this.host.hud.toast(`This ${c.name} died.`, "warning");
    else if (trouble) this.host.hud.toast(`${c.name} ${TROUBLE_TEXT[trouble].is}. ${TROUBLE_TEXT[trouble].fix}`, "warning");
  }

  /** take a piece of gear out of the tank and turn it off (Habitat → Equipment puts it back) */
  private turnOff(key: GearKey) {
    this.host.layout.turnOff(key);
    sound.click();
    haptics.buzz("tap");
    this.select(null);
    this.host.save();
  }

  /** lean, tip or sink the selected item by a step */
  private adjust(what: "tx" | "tz" | "sink", steps: number) {
    const it = this.selected;
    if (!it) return;
    this.endTurn();
    const { items } = this.host.tank, was = this.host.layout.poseWas(it), name = what === "tz" ? "Lean" : what === "tx" ? "Tip" : steps > 0 ? "Sink" : "Lift";
    this.showOption(name);
    if (!items.adjust(it, what, steps)) return;
    this.host.layout.posed(name, was);
    this.stir(items.posOf(it), 3, it.id);
    haptics.buzz("tap");
    this.host.save();
  }

  /** undo the last thing done to the layout, or redo it (the buttons, Ctrl+Z and Ctrl+Shift+Z) */
  private step(back: boolean) {
    const { host } = this;
    if (this.press.id !== -1 || this.bender.busy || host.visiting()) return; // (a finger or button is still at it)
    this.endTurn();
    host.landscape.finish();
    const { next } = host.layout;
    if (!(back ? next.undo : next.redo)) return;
    const why = host.layout.step(back), it = this.selected;
    host.landscape.sync();
    // (the piece in hand may be gone, or be another size)
    if (it) this.select(host.tank.state.items.includes(it) ? it : null);
    if (why) {
      sound.nope();
      host.hud.toast(why, "warning");
    } else {
      sound.click();
      haptics.buzz("tap");
    }
    host.save();
  }

  /** let go of what is being dragged */
  private endDrag() {
    const { tank, layout } = this.host, d = tank.items.dragging, was = this.dragWas;
    this.dragWas = null;
    if (!d) return;
    tank.items.endDrag();
    if (was) layout.posed("Move", was);
    else if (d.gear && Math.hypot(d.it.x - d.gear.x, d.it.z - d.gear.z) > 0.01) layout.gearMoved(d.gear.key, d.gear.was, d.it);
  }

  /** a tap on the glass: nearby fish flick away or glance at it */
  tapGlass(x: number, y: number) {
    const { ray, hit } = this;
    ray.setFromCamera(this.toNdc(x, y), this.host.stage.camera);
    if (!ray.ray.intersectPlane(this.glassPlane, hit)) return;
    for (const f of this.host.tank.fish) f.tapGlass(hit, 2.6);
    this.host.tank.bubbles.emit(hit.x, hit.y, hit.z - 0.15, 0.008, 0.15, 0.4);
  }

  /** screen point (x, y) is over the tank, from whatever side it is seen */
  private overTank(x: number, y: number) {
    this.ray.setFromCamera(this.toNdc(x, y), this.host.stage.camera);
    _tank.min.set(-TANK.w / 2, 0, -TANK.d / 2);
    _tank.max.set(TANK.w / 2, TANK.h + TANK.head, TANK.d / 2);
    return this.ray.ray.intersectsBox(_tank);
  }
  /** the brush at screen point (x, y) reaches the tank: a stroke may start a little off the glass */
  private brushOnTank(x: number, y: number) {
    const r = BRUSH_R, d = r * Math.SQRT1_2;
    return [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [d, d], [-d, d], [d, -d], [-d, -d]].some(([dx, dy]) => this.overTank(x + dx, y + dy));
  }

  private toNdc(x: number, y: number) {
    return this.ndc.set((x / appSize.w) * 2 - 1, -(y / appSize.h) * 2 + 1);
  }

  /** sand kicked up at the foot of an item being moved or turned: a bigger, wider cloud for a bigger item (plants also shake loose a few bubbles) */
  private stir(p: Vector3 | null, n: number, itemId?: string) {
    if (!p) return;
    const { tank } = this.host;
    const c = itemId ? catalogById(itemId) : null;
    // (pieces at the water line kick up no sand: floating plants, and the basking platform and breeder box on the glass)
    if (itemId && (c?.floating || hangsOnGlass(itemId))) return;
    if (p.y - floorHeight(p.x, p.z) > 0.3) return; // (it lies on stones: there's no sand there)
    const r = c?.radius ?? 0.3, h = c?.height ?? 0.6;
    // bulk: footprint and height together (a shipwreck ≫ a pebble pile), 1 ≈ a typical item
    const k = MathUtils.clamp(Math.sqrt(r * (0.4 + h * 0.3)) / 0.4, 0.7, 2.4);
    const of = layerDef(surfaceMaterial(p.x, p.z, bedMaterial(tank.state.look.substrate)));
    tank.silt.emit(p.x, p.y + 0.05, p.z, Math.round((n + 1) * k), 0.3 * Math.sqrt(k), r * 1.4, 0.6 + 0.4 * k, of);
    if (c?.kind === "plant") for (let i = 0; i < Math.ceil((n * k) / 2); i++) tank.bubbles.emit(p.x, p.y + 0.3, p.z, 0.012, r * 0.8, 0.35);
  }

  /** turn an item by 45° steps (+1 = clockwise from above) */
  private rotateItem(it: ItemSave, steps: number) {
    const { items } = this.host.tank;
    const was = this.host.layout.poseWas(it);
    items.rotate(it, steps);
    this.host.layout.posed("Turn", was);
    this.select(it);
    this.stir(items.posOf(it), 7, it.id);
    haptics.buzz("buy");
    this.host.save();
  }

  /** turn an item smoothly by `angle` (radians, + = its near side goes right), until endTurn() */
  private turnItem(it: ItemSave, angle: number) {
    const { items } = this.host.tank;
    if (this.turning?.it !== it) {
      this.endTurn();
      this.turning = { it, x: it.x, z: it.z, was: this.host.layout.poseWas(it) };
    }
    if (!items.turn(it, angle, this.turning!)) {
      this.turning = null;
      return;
    }
    const now = performance.now();
    if (now - this.lastStir > 400) { // (seldom: a cloud of sand would hide what is being aimed)
      this.lastStir = now;
      this.stir(items.posOf(it), 1, it.id);
    }
  }

  private endTurn() {
    clearTimeout(this.wheelTimer);
    if (this.turningGear) {
      const { key, was } = this.turningGear;
      this.turningGear = null;
      this.gearTurned(key, was);
    }
    if (!this.turning) return;
    this.host.tank.items.turned(this.turning.it);
    this.host.layout.posed("Turn", this.turning.was);
    this.turning = null;
    this.host.save();
  }

  /** turn a piece of gear by 45° steps, as rotateItem does */
  private rotateGear(key: GearKey, steps: number) {
    const { items } = this.host.tank, was = this.gearSpot(key);
    if (!items.rotateGear(key, steps)) return;
    this.gearTurned(key, was);
    this.stir(items.gearMesh(key)!.position, 7);
    haptics.buzz("buy");
  }

  /** turn a piece of gear smoothly, until endTurn() */
  private turnGear(key: GearKey, angle: number) {
    if (this.turningGear?.key !== key) {
      this.endTurn();
      this.turningGear = { key, was: this.gearSpot(key) };
    }
    this.host.tank.items.turnGear(key, angle);
  }

  private gearSpot(key: GearKey): GearSpot | undefined {
    const spot = this.host.tank.state.gearPos?.[key];
    return spot && { ...spot };
  }

  private gearTurned(key: GearKey, was?: GearSpot) {
    const now = this.host.tank.state.gearPos?.[key];
    if (!now || now.rot === was?.rot) return;
    this.host.layout.gearMoved(key, was, now, "Turn");
    this.host.save();
  }

  /** the pet (living or not) under screen point (x, y), if any: the tap has to land on it */
  private pickFish(x: number, y: number): Pet | null {
    const { stage, tank } = this.host;
    this.ray.setFromCamera(this.toNdc(x, y), stage.camera);
    let best: Pet | null = null, bestD = Infinity;
    for (const f of [...tank.fish, ...tank.corpses]) {
      const d = touched(f.model, this.ray, !f.swims);
      if (d !== null && d < bestD) {
        bestD = d;
        best = f;
      }
    }
    return best;
  }

  private dropFood(x: number, y: number, dragging = false) {
    const { ray, hit } = this;
    const { tank, hud } = this.host;
    const state = tank.state;
    const foodType = this.host.toolbar.foodType;
    const now = performance.now();
    if (!dragging && now - this.lastDrop < 130) return; // double-tap / mash guard: don't waste a pinch
    if (state.food[foodType] <= 0) {
      hud.toast(`Out of ${foodType === "flake" ? "flakes" : foodType === "pellet" ? "pellets" : "fry food"}! Buy more in Shop → Food & Care.`, "shop");
      return;
    }
    ray.setFromCamera(this.toNdc(x, y), this.host.stage.camera);
    // looking down into the tank, the pinch goes in where the click is on the water; from the front, a click can't say
    // how far back, so that is left to chance
    let aimed = false;
    const above = this.host.stage.camera.getWorldDirection(this.look).y < -AIM_TILT;
    // a bowl is narrower at the top than the water: from above, only a click through its opening gets food in
    if (above && TANK.round && ray.ray.intersectPlane(this.surface.set(UP, -(TANK.h + TANK.head)), hit) && Math.hypot(hit.x, hit.z) > bowlRim()) return;
    if (above && ray.ray.intersectPlane(this.surface.set(UP, -TANK.level), hit)) {
      const at = keepInTank({ x: hit.x, z: hit.z }, TANK.level, 0);
      aimed = Math.hypot(at.x - hit.x, at.z - hit.z) < 1e-6;
    }
    if (!aimed) {
      if (!ray.ray.intersectPlane(this.dropPlane, hit)) return;
      if (hit.y < -0.2 || hit.y > TANK.h + 1.5 || Math.abs(hit.x) > TANK.w / 2 + 0.3) return;
    }
    this.lastDrop = now;
    if (tank.food.room(foodType) < 1) {
      // (the water already holds as much food as it can: a pinch now would vanish but still cost one)
      hud.toast("There's plenty of food in the water already!");
      return;
    }
    state.food[foodType]--;
    sound.plop();
    this.host.foodChanged();
    let dx = hit.x, dz = aimed ? hit.z : (Math.random() - 0.3) * TANK.d * 0.5;
    if (TANK.round && !aimed) {
      // (left to chance, it still falls in through the opening)
      const k = Math.min(1, (bowlRim() * 0.8) / Math.hypot(dx, dz));
      dx *= k;
      dz *= k;
    }
    tank.food.drop(foodType, dx, dz, aimed || TANK.round);
    tank.ripples.emit(dx, dz, 0.6, 0.5);
    for (const f of tank.fish) f.notice(dx, dz); // nearby fish drift over to look, even when not hungry
  }

  /** cleaning pays out in whole amounts: once a few cents have built up */
  private payScrubbed(x: number, y: number) {
    if (this.scrubAcc < 5) return;
    this.host.earn(Math.round(this.scrubAcc), null, null, x, y - 30);
    this.scrubAcc = 0;
  }

  private scrubAt(x: number, y: number) {
    const { tank, stage } = this.host;
    const { state, cleaning, shells } = tank;
    const camera = stage.camera;
    // the sponge takes what sticks, the vacuum what lies about; wallpaper mode's brush takes both
    const tool = this.host.toolbar.tool, wipe = tool !== "vac", suck = tool !== "sponge";
    const r = cleaning.scrub(x, y, BRUSH_R, camera, appSize.w, appSize.h, tool === "vac" ? "waste" : tool === "sponge" ? "algae" : "all", (wx, wy, wz, k) => this.host.hands.suck(wx, wy, wz, k));
    const sh = suck ? shells.scrub(x, y, BRUSH_R, camera, appSize.w, appSize.h) : 0;
    // eggs scrub off too (unwanted snail eggs, nerite dots); no pay for them
    if (wipe && tank.eggs.scrub(x, y, BRUSH_R, camera, appSize.w, appSize.h)) {
      sound.scrub();
      this.host.save();
    }
    // dead leaves sweep up too
    if (suck && tank.crew.scrub(x, y, BRUSH_R, camera, appSize.w, appSize.h)) {
      sound.scrub();
      this.host.save();
    }
    if (suck && tank.molts.scrub(x, y, BRUSH_R, camera, appSize.w, appSize.h)) sound.scrub();
    if (!r.algae && !r.waste && !sh) return;
    const e = state.env;
    e.cleanliness = Math.min(100, e.cleanliness + r.algaeK * cleaning.cleanPerAlgae + r.wasteK * 1.2 + sh * 3);
    state.stats.scrubbed += r.algae + r.waste + sh;
    sound.scrub();
    this.scrubAcc += r.algaeK * PAY.algae + r.wasteK * PAY.waste + sh * PAY.shell; // bigger spots / poops pay more
    if (sh) this.host.save();
    this.payScrubbed(x, y);
    if (Math.random() < 0.6) {
      const { ray, hit } = this;
      ray.setFromCamera(this.toNdc(x, y), camera);
      if (ray.ray.intersectPlane(this.dropPlane, hit)) tank.bubbles.emit(hit.x, Math.max(hit.y, TANK.sand + 0.2), TANK.d / 2 - 0.2, 0.016, 0.3, 0.6);
    }
  }

  private moveBrush(x: number, y: number) {
    this.brush.style.transform = `translate(${x}px, ${y}px)`;
    const { tank, stage, toolbar, hands } = this.host;
    if (toolbar.tool === "clean") return;
    // (the sponge reaches for the algae under it, wherever in the tank that is)
    const algae = toolbar.tool === "sponge" ? tank.cleaning.under(x, y, BRUSH_R, stage.camera, appSize.w, appSize.h, this.hit) : null;
    hands.pointTo(this.toNdc(x, y), algae);
  }

  private steerNet(e: PointerEvent) {
    // a finger would hide the net: it rides a little above it
    this.host.net.pointTo(this.toNdc(e.clientX, e.clientY - (e.pointerType === "touch" ? 46 : 0)));
  }

  private pinchGap() {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  /** the tank (its glass, from the gravel up to the rim) is under screen point (x, y) */
  private onTank(x: number, y: number) {
    const { ray, hit } = this;
    ray.setFromCamera(this.toNdc(x, y), this.host.stage.camera);
    if (!ray.ray.intersectPlane(this.glassPlane, hit)) return false;
    return Math.abs(hit.x) <= TANK.w / 2 + 0.2 && hit.y >= -0.3 && hit.y <= TANK.h + TANK.head;
  }

  /** the lid, or the rim it goes on, is under screen point (x, y) */
  private onLid(x: number, y: number) {
    const { host, ray, hit } = this, { camera } = host.stage, top = TANK.h + TANK.head, env = host.tank.env;
    if (host.visiting() || !env.has("lid")) return false;
    ray.setFromCamera(this.toNdc(x, y), camera);
    _lid.min.set(-TANK.w / 2 - 0.4, top + 0.05, -TANK.d / 2 - 0.4);
    _lid.max.set(TANK.w / 2 + 0.4, top + 1.05, TANK.d / 2 + 0.4);
    if (!ray.ray.intersectsBox(_lid)) return false;
    // through the open top, or up through the water, the tap was meant for what is in the tank
    if (camera.position.y > top && env.lidActive()) return true;
    const through = ray.ray.intersectPlane(this.surface.set(UP, -top), hit);
    return !(through && Math.abs(hit.x) < TANK.w / 2 - 0.12 && Math.abs(hit.z) < TANK.d / 2 - 0.12); // (0.12: the rim)
  }

  /** a tap on the top of the tank puts the lid on or takes it off */
  private tapLid() {
    const { host } = this;
    host.tank.state.env.lidOn = !host.tank.env.lidActive();
    sound.click(); // (no message: it would come up right over the lid, in the way of the next tap)
    host.save();
    if (host.panels.isShown("tankPanel")) host.panels.renderTank(); // (its tile in Equipment)
  }

  /** a tap in View mode (`f`: the pet under it) */
  private tapped(x: number, y: number, f: Pet | null) {
    const { host } = this;
    if (host.viewMode.wake()) return; // (the controls were hidden: the tap brings them back)
    if (this.tend(x, y, f)) return;
    // (looking down on the hood, it hides the pets under it)
    const lid = this.onLid(x, y);
    if (lid && (!f || (host.stage.camera.position.y > TANK.h + TANK.head && host.tank.env.lidActive()))) return this.tapLid();
    if (f) return host.viewMode.tapped(f);
    // a tap on a springtail or an isopod looks at it closely
    const bug = host.tank.crew.pick(x, y, 22, host.stage.camera, appSize.w, appSize.h);
    if (bug) return host.viewMode.peek(bug.pos, bug.id);
    // ... and on the ants or their nest, at those
    const { ants } = host.tank, ant = ants.pick(x, y, 22, host.stage.camera, appSize.w, appSize.h);
    if (ant === "nest") host.viewMode.peekNest(ants.nestView()!, ants.kind!, ants.workers);
    else if (ant) host.viewMode.peekAnt(ant.ant, ants.kind!, ants.workers);
    else if (!host.paused() && host.stage.camera.position.z > TANK.d / 2 && this.onTank(x, y)) this.tapGlass(x, y);
  }

  /** a tap on something that needs a hand: a pet that climbed out goes back in, a dead one is taken out, a ready pearl is
   *  harvested and an uprooted plant is planted again. False when there is nothing like that here */
  private tend(x: number, y: number, f: Pet | null): boolean {
    const { host } = this;
    const { tank, escapees } = host;
    const out = f ? null : escapees.pick(x, y);
    const pearl = !!f && !f.dead && !!f.def.pearls && (f as Bivalve).pearlReady;
    // (a dug-up plant floats about in front of the pets: it goes before one that is only there to follow)
    const plant = out || f?.dead || pearl ? null : tank.items.pick(this.toNdc(x, y), host.stage.camera)?.it;
    if (!out && !f?.dead && !pearl && !plant?.up) return false;
    if (host.paused()) host.setPaused(false); // (as when a tool is picked up)
    if (out) escapees.rescue(out);
    else if (f?.dead) host.life.removeCorpse(f);
    else if (f && pearl) host.tapShellfish(f, x, y);
    else if (plant) {
      tank.items.replant(plant);
      tank.refreshPlants();
      sound.buy();
      haptics.buzz("buy");
      host.hud.toast("Replanted!", "sprout");
      host.save();
    }
    return true;
  }

  private down(e: PointerEvent) {
    const { press, pointers, view, host } = this;
    const { rig, panels, wallpaper, tank } = host;
    const { items } = tank;
    const camera = host.stage.camera;
    if (rig.inPlay || panels.isOpen()) {
      if (panels.isOpen() && !rig.inPlay) panels.close();
      return;
    }
    // a touch stops a view that is still gliding from the last swipe (and is that, not a tap on what is under it)
    const caught = host.viewMode.active ? host.viewCam.hold() : rig.orbitHold();
    // while cleaning, only two fingers put down together pinch: a thumb or palm that touches the screen during a stroke
    // must not zoom the tank away from under the brush. (After one that just rests there, the new finger has the brush.)
    if (press.id !== -1 && wipes(host.toolbar.tool) && pointers.size === 1 && (press.moved ? !press.turn : e.timeStamp - press.t > PINCH_MS)) {
      if (press.moved) return;
      clearTimeout(press.timer);
      pointers.clear();
      press.id = -1;
    }
    // a second finger starts a pinch zoom (and cancels whatever the first finger was doing)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      view.setPointerCapture(e.pointerId);
      clearTimeout(press.timer);
      press.consumed = true;
      press.rotated = true; // (letting go of a pinch is no tap: it must not turn the selected item)
      this.endTurn();
      this.endDrag();
      host.landscape.cancel();
      host.hands.hold(false);
      this.pinchDist = this.pinchGap();
      return;
    }
    if (press.id !== -1) return;
    this.endTurn();
    const adjusting = this.adjustOpen;
    this.adjusting(false);
    view.setPointerCapture(e.pointerId);
    if (host.viewMode.active) host.viewMode.shut();
    if (this.viewing) {
      Object.assign(press, { swipe: false, rotated: false, turn: false, id: e.pointerId, x: e.clientX, y: e.clientY, moved: caught, consumed: false, lx: e.clientX, ly: e.clientY });
      return;
    }
    Object.assign(press, { swipe: false, rotated: false, turn: false, id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, moved: caught, consumed: false, dragAcc: 0, lx: e.clientX, ly: e.clientY });
    const tool = host.toolbar.tool;
    if (wallpaper.active) wallpaper.poke();
    // wallpaper mode: a sideways swipe along the bottom strip (where the toolbar usually is) goes to the next tank
    if (wallpaper.active && tank.state.tanks.length > 1 && e.clientY > appSize.h - WALL_SWIPE_ZONE) press.swipe = true;
    // Feed and Clean: the right button, or a drag from beside the tank, turns the view (Landscape and Decorate, below)
    if ((tool === "feed" || wipes(tool)) && !wallpaper.active && (e.button !== 0 || !(wipes(tool) ? this.brushOnTank(e.clientX, e.clientY) : this.overTank(e.clientX, e.clientY)))) {
      press.turn = true;
    } else if (wipes(tool)) {
      if (!press.swipe) {
        host.hands.hold(true);
        this.moveBrush(e.clientX, e.clientY);
        this.scrubAt(e.clientX, e.clientY);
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
    } else if (tool === "net") {
      // the right button turns the view, and so does a drag that starts beside the tank
      press.turn = e.button !== 0 || !this.overTank(e.clientX, e.clientY);
      if (!press.turn) this.steerNet(e);
    } else if (tool === "cut") {
      press.turn = e.button !== 0 || !this.overTank(e.clientX, e.clientY);
      if (!press.turn) {
        host.hands.hold(true);
        host.hands.pointTo(this.toNdc(e.clientX, e.clientY), null);
      }
    } else if (tool === "land") {
      // on the ground it shapes; beside the tank, or with the right button, a drag turns the view
      press.turn = e.button !== 0 || !host.landscape.onGround(e.clientX, e.clientY);
      if (!press.turn) host.landscape.start(e.clientX, e.clientY);
    } else if (tool === "move") {
      // the right button turns the view, and so does a drag that starts on nothing (with a piece selected, a swipe inside
      // the tank turns the piece, so the view turns from beside it)
      if (e.button !== 0) press.turn = press.rotated = true;
      else if (items.beginDrag(this.toNdc(e.clientX, e.clientY), camera, e.clientY)) {
        press.consumed = true;
        const d = items.dragging!;
        this.dragWas = d.gear ? null : host.layout.poseWas(d.it as ItemSave);
        if (d.gear) {
          const key = d.mesh.userData.gear as GearKey;
          press.rotated = this.gear !== key;
          this.select(null, key);
        } else {
          // the first touch only selects a plant or decoration (no turn yet); taps after that turn it
          press.rotated = this.selected !== d.it; // this press just selected it: its release must not turn it
          if (press.rotated) this.checkPlant(d.it as ItemSave);
          this.select(d.it as ItemSave);
        }
      } else press.turn = (!this.selected && !this.gear) || !this.overTank(e.clientX, e.clientY);
      if (adjusting) press.rotated = true; // (a tap that closes Adjust does not turn the piece too)
    } else {
      // long-press a fish to swim as it
      press.timer = setTimeout(() => {
        if (press.id === -1 || press.moved) return;
        const f = this.pickFish(press.x, press.y);
        if (!f || f.dead) return;
        press.consumed = true;
        if (f.def.pearls) host.tapShellfish(f, press.x, press.y);
        else host.enterPlay(f);
      }, HOLD_MS);
    }
  }

  private move(e: PointerEvent) {
    const { press, pointers, host } = this;
    const { rig, wallpaper, tank } = host;
    const { items } = tank;
    if (rig.inPlay) return;
    const tool = host.toolbar.tool;
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      // pinch: fingers apart zoom in, together zoom out
      const d = this.pinchGap();
      if (this.pinchDist > 8 && d > 8 && !wallpaper.active) (host.viewMode.active ? host.viewCam : rig).zoomBy(this.pinchDist / d); // wallpaper mode stays on the front view
      this.pinchDist = d;
      return;
    }
    if (this.viewing) {
      if (e.pointerId !== press.id || press.consumed) return;
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press.moved = true;
      if (press.moved) host.viewCam.dragBy(e.clientX - press.lx, e.clientY - press.ly);
      press.lx = e.clientX;
      press.ly = e.clientY;
      return;
    }
    if (e.pointerId === press.id && press.turn) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press.moved = true;
      const dx = e.clientX - press.lx, dy = e.clientY - press.ly;
      if (host.viewMode.active) host.viewCam.dragBy(dx, dy);
      else rig.orbitBy(dx, dy, tank.env.lidActive() ? 0.3 : undefined);
      press.lx = e.clientX;
      press.ly = e.clientY;
      return;
    }
    if (tool === "land") return host.landscape.move(e.clientX, e.clientY);
    if (tool === "net" && (press.id === -1 || e.pointerId === press.id)) this.steerNet(e); // (a mouse steers it without a button held)
    if (tool === "cut" && (press.id === -1 || e.pointerId === press.id)) host.hands.pointTo(this.toNdc(e.clientX, e.clientY), null);
    if (e.pointerId === press.id && press.swipe) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press.moved = true;
      return; // a tank swipe: no scrubbing
    }
    if (wipes(tool) && (press.id === -1 || e.pointerId === press.id)) this.moveBrush(e.clientX, e.clientY);
    if (e.pointerId !== press.id) return;
    const wasMoved = press.moved;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press.moved = true;
    if (tool === "feed" && press.moved) {
      // dragging sprinkles a trail of food: one pinch every FEED_STEP px, each costing food, so a long drag overfeeds
      if (!wasMoved) this.dropFood(press.x, press.y, true);
      press.dragAcc += Math.hypot(e.clientX - press.lx, e.clientY - press.ly);
      while (press.dragAcc >= FEED_STEP) {
        press.dragAcc -= FEED_STEP;
        this.dropFood(e.clientX, e.clientY, true);
      }
    }
    // on a visit: drag the water to swing round the tank. With the lid on you can swing round the sides and peek a little
    // from above, but not look down through the hood (lid off: full top view)
    if (tool === "look" && press.moved && !press.consumed) rig.orbitBy(e.clientX - press.lx, e.clientY - press.ly, tank.env.lidActive() ? 0.3 : undefined);
    const dx = e.clientX - press.lx;
    press.lx = e.clientX;
    press.ly = e.clientY;
    if (wipes(tool)) this.scrubAt(e.clientX, e.clientY);
    else if (tool === "move" && !items.dragging && press.moved && !press.consumed && this.selected) {
      // a sideways swipe on an empty spot turns the selected item: its near side goes along with the finger
      this.turnItem(this.selected, dx * SWIPE_TURN);
    } else if (tool === "move" && !items.dragging && press.moved && !press.consumed && this.gear) {
      this.turnGear(this.gear, dx * SWIPE_TURN);
    } else if (tool === "move" && items.dragging && press.moved) {
      items.drag(this.toNdc(e.clientX, e.clientY), host.stage.camera, e.clientY);
      const now = performance.now();
      if (now - this.lastStir > 70) {
        this.lastStir = now;
        const d = items.dragging;
        // only things that rest on the gravel kick up sand: the feeder, filter, heater and chiller hang on the back glass or rim
        if (!d.gear || d.gear.free) this.stir(d.mesh.position, 2, d.gear ? undefined : (d.it as ItemSave).id);
      }
    }
  }

  private up(e: PointerEvent) {
    const { press, pointers, view, host } = this;
    const { rig, wallpaper, tank } = host;
    const { items } = tank;
    pointers.delete(e.pointerId);
    if (e.type === "pointerup") wallpaper.fingerUp();
    this.pinchDist = 0;
    if (e.pointerId !== press.id) return;
    clearTimeout(press.timer);
    press.id = -1;
    host.hands.hold(false);
    this.endTurn();
    if (this.viewing) {
      if (e.type !== "pointerup" || press.consumed) return;
      if (press.moved) host.viewCam.dragEnd();
      else this.tapped(e.clientX, e.clientY, this.pickFish(e.clientX, e.clientY));
      return;
    }
    const tool = host.toolbar.tool;
    if (press.turn && press.moved) {
      if (host.viewMode.active) host.viewCam.dragEnd();
      else rig.orbitRelease();
    }
    if (wallpaper.active) {
      wallpaper.poke(); // (the fish may still be reacting to the touch)
      view.classList.remove("wall-touch");
      if (press.swipe) {
        const dx = e.clientX - press.x, dy = e.clientY - press.y;
        if (e.type === "pointerup" && !press.consumed && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) wallpaper.stepTank(dx < 0 ? 1 : -1, e.clientX, e.clientY);
        return;
      }
      // a tap (no drag, no hold) knocks on the glass: nearby fish dart off or come to look
      if (e.type === "pointerup" && !press.moved && !press.consumed && tool === "clean") this.tapGlass(e.clientX, e.clientY);
      return;
    }
    if (tool === "look" && press.moved && !press.consumed && !rig.inPlay) {
      if (e.type !== "pointerup") rig.orbitHold(); // (the browser took the touch away: that is no swipe)
      rig.orbitRelease(); // a light peek springs back, a hard drag stays
    }
    if (tool === "land") {
      host.landscape.end();
      if (e.pointerType !== "mouse") host.landscape.hide();
      return;
    }
    if (tool === "move") {
      const dragged = items.dragging;
      this.endDrag();
      // a tap anywhere in the tank (on an item or not) turns the selected item one step clockwise
      const tap = !press.moved && !press.rotated;
      if (tap && this.selected && !dragged?.gear) this.rotateItem(this.selected, 1);
      else {
        if (dragged) host.save();
        if (tap && this.gear) this.rotateGear(this.gear, 1);
      }
      return;
    }
    if (tool === "cut") {
      // (a drag aims the scissors: they cut where it ends)
      if (e.type === "pointerup" && !press.consumed && !press.turn) host.hands.snip(this.toNdc(e.clientX, e.clientY));
      return;
    }
    if (press.consumed || press.moved || rig.inPlay) return;
    if (tool === "look") {
      if (!host.visiting()) return;
      const f = this.pickFish(e.clientX, e.clientY);
      if (!f) this.tapGlass(e.clientX, e.clientY);
      else if (f.dead) return;
      else if (f.def.pearls) host.tapShellfish(f, e.clientX, e.clientY);
      else host.enterPlay(f);
    } else if (tool === "feed" && e.type === "pointerup" && !press.turn) {
      this.dropFood(e.clientX, e.clientY);
    }
  }

  /** mouse wheel over an item turns it, 5° per notch (smoothly on a trackpad); otherwise it zooms */
  private wheel(e: WheelEvent) {
    const { host } = this;
    const { rig, panels, tank } = host;
    const { items } = tank;
    if (host.wallpaper.active) return void e.preventDefault(); // no zooming in wallpaper mode
    if (this.viewing) {
      e.preventDefault();
      host.viewCam.zoomBy(Math.exp((e.deltaMode === 0 ? e.deltaY : e.deltaY * 40) * (e.ctrlKey ? 0.01 : 0.0015)));
      return;
    }
    if (rig.inPlay || panels.isOpen() || items.dragging) return;
    const moving = host.toolbar.tool === "move" && !e.ctrlKey;
    const hit = moving ? items.pick(this.toNdc(e.clientX, e.clientY), host.stage.camera) : null;
    const over = moving && !hit ? (items.pickGear(this.toNdc(e.clientX, e.clientY), host.stage.camera)?.key as GearKey | undefined) : undefined;
    // (while the wheel keeps turning a piece it stays with that one, whatever comes under the pointer)
    const gear = !moving || this.turning ? null : this.turningGear?.key ?? (over && items.turns(over) ? over : hit ? null : this.gear);
    const target = moving && !(gear && items.turns(gear)) ? this.turning?.it ?? hit?.it ?? this.selected : null;
    const angle = -(e.deltaMode === 0 ? e.deltaY : e.deltaY * 40) * WHEEL_TURN;
    if (gear && items.turns(gear)) {
      e.preventDefault();
      if (this.press.id !== -1) return;
      if (gear !== this.gear) this.select(null, gear);
      this.turnGear(gear, angle);
      clearTimeout(this.wheelTimer);
      this.wheelTimer = setTimeout(() => this.endTurn(), 250);
      return;
    }
    if (!target) {
      // otherwise the wheel (or a trackpad pinch, which arrives as ctrl + wheel) zooms the tank
      e.preventDefault();
      const dy = e.deltaMode === 0 ? e.deltaY : e.deltaY * 40;
      (host.viewMode.active ? host.viewCam : rig).zoomBy(Math.exp(dy * (e.ctrlKey ? 0.01 : 0.0015)));
      return;
    }
    e.preventDefault();
    if (this.press.id !== -1) return; // (a finger or button is already turning it)
    if (target !== this.selected) this.select(target);
    this.turnItem(target, angle);
    clearTimeout(this.wheelTimer);
    this.wheelTimer = setTimeout(() => this.endTurn(), 250);
  }

  /** keyboard shortcuts */
  private key(e: KeyboardEvent) {
    const { host } = this;
    const { pip, wallpaper, panels, toolbar } = host;
    // /: the tank floats in its own window (desktop Chrome / Edge), and / again brings it back (by what the key types: it
    // sits elsewhere on other keyboards)
    if (pip.isOpen) {
      if (e.key === "/" && !e.repeat) pip.close();
      return; // the page only says where the tank went
    }
    if (e.key === "/" && !e.repeat && !e.ctrlKey && !e.metaKey && !typing(e)) return host.openPip();
    // Ctrl or Cmd + Z: undo with Landscape, Decorate or the Scissors in hand; with Shift (or Ctrl + Y), redo. By the letter, which sits
    // elsewhere on other keyboards. (A slider that was just set keeps the focus: it has no undo of its own.)
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (toolbar.tool === "move" || toolbar.tool === "land" || toolbar.tool === "cut") && (!typing(e) || (e.target as HTMLInputElement).type === "range") && !popupOpen() && !panels.isOpen()) {
      const letter = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : e.code.replace(/^Key/, "").toLowerCase();
      if (letter === "z" || (letter === "y" && !e.shiftKey)) {
        e.preventDefault();
        if (!host.paused()) this.step(letter === "z" && !e.shiftKey);
        return;
      }
    }
    // R: the item (or waterfall) selected with Decorate turns a step
    if (e.code === "KeyR" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e) && toolbar.tool === "move" && (this.selected || this.gear) && this.press.id === -1 && !host.paused() && !popupOpen() && !panels.isOpen()) {
      this.endTurn();
      if (this.selected) return this.rotateItem(this.selected, 1);
      return this.rotateGear(this.gear!, 1);
    }
    // T and Y: the selected item leans and tips a step; the down and up arrows sink it and lift it
    const change = ({ KeyT: ["tz", 1], KeyY: ["tx", 1], ArrowDown: ["sink", 1], ArrowUp: ["sink", -1] } as const)[e.code as "KeyT"];
    if (change && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e) && toolbar.tool === "move" && this.selected && this.press.id === -1 && !host.paused() && !popupOpen() && !panels.isOpen()) {
      e.preventDefault();
      return this.adjust(change[0], change[1]);
    }
    // Escape puts the Adjust buttons away first
    if (e.code === "Escape" && this.adjustOpen && !popupOpen() && !panels.isOpen()) return this.adjusting(false);
    // G: handles to bend the selected driftwood
    if (e.code === "KeyG" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e) && toolbar.tool === "move" && this.selected && this.press.id === -1 && !host.paused() && !popupOpen() && !panels.isOpen()) return $("bendItem").click();
    // (also while paused: you can still look round. An open popup, a slider or a text field keeps its own keys)
    if (host.viewMode.active) {
      if (!popupOpen() && !e.defaultPrevented && (e.code === "Escape" || !typing(e))) host.viewMode.key(e);
      return;
    }
    if (wallpaper.active) {
      wallpaper.poke();
      if (e.code === "Escape") wallpaper.exit();
      else if ((e.code === "KeyA" || e.code === "ArrowLeft") && !e.repeat) wallpaper.stepTank(-1);
      else if ((e.code === "KeyD" || e.code === "ArrowRight") && !e.repeat) wallpaper.stepTank(1);
      return;
    }
    // a visit has no tools, shop or tank sheets: Esc closes a sheet, or goes home
    if (e.code !== "Escape" || !host.visiting() || host.rig.inPlay || typing(e)) return;
    if (panels.isOpen()) panels.close();
    else host.leaveVisit();
  }
}
