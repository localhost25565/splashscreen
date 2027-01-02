// View mode, the game's screen: a camera that follows one pet, a card that says what it is doing, a menu of
// actions (Feed, Clean and Decorate; Play mode, following a pet, and the view: a page with a toggle for each camera angle, and
// for each way the camera can move by itself, a tour that looks for whatever is worth seeing among them), and the field
// journal. A tool works from the front view: it is put away as soon as the camera goes somewhere else.
// Nothing in the tank changes: the pets, the clock and the needs carry on as always (or stand still, paused from here: you
// can still look round), and important messages still drop in at the top. Holding the full screen button goes on to
// wallpaper mode, and leaving that comes back here.
//
// The screen: the tank's name top left; the time, the water, the Shop, pause and the settings top right; the bar in
// the middle at the bottom, with the pet being followed (or how to look round, then the way back to the front) to its left, and hiding everything or full
// screen to its right. The settings and the tank's own panel (pets, water, equipment) are the game's usual sheets, dressed
// as dark glass (styles.css) and kept to the side, so the tank stays in view.
import { emptyState } from "./emptyState";
import { tempText } from "./temperature";
import { petTitle } from "#config";
import { ANTS, type AntId } from "#config/ants";
import { CREW, type CrewId } from "#config/crew";
import type { Vector3 } from "three";
import { sound } from "#audio";
import type { Doing, Pet } from "#entities/pets";
import { cameraPace } from "#controls/glide";
import { ANGLES, MOTIONS, type AngleId, type MotionId, type ViewCam } from "#controls/viewMode";
import { activity, worthWatching } from "#game/activity";
import type { FieldNotes } from "#game/fieldNotes";
import { $, fmtMoney, inhabitants } from "./hud";
import { confirmPopup } from "./popups";
import { roll } from "./rolling";
import { icon, iconText, type IconName } from "./icons";
import { messageRows, when, type Inbox, type InboxHost } from "./inbox";
import { HAND_TOOLS, type Tool } from "./toolbar";
import { followOpen } from "./tabbing";
import { WALL_HOLD_MS, type WallpaperFrom } from "./wallpaper";

export interface ViewModeHost {
  /** nothing View mode would interrupt is going on (a pet's-eye view, a visit, wallpaper mode) */
  canEnter(): boolean;
  /** put the tools and any open sheet away, and bring the camera back to the plain front view */
  clear(): void;
  pets(): readonly Pet[];
  tank(): { index: number; name: string };
  lidOn(): boolean;
  toast(msg: string): void;
  /** what the top of the screen says about the tank */
  readout(): { clock: { text: string; night: boolean }; temp: number; clean: number; cents: number; size: string };
  paused(): boolean;
  setPaused(on: boolean): void;
  /** the game's sheet that is open now, if any, and opening one or putting it away */
  sheet(): string | null;
  openSettings(): void;
  /** the Shop, on its pets */
  openShop(): void;
  /** the sheet shows a page reached from another of its pages: go back to that. False when there is none */
  sheetBack(): boolean;
  openTankPage(page: TankPage): void;
  closeSheet(now?: boolean): void;
  /** the tool in hand ("look": none); `setTool` comes back through `toolSet` */
  tool(): Tool;
  setTool(t: Tool): void;
  /** as a tap on its button: on, or off again (the net opens the Shop until it is bought) */
  toggleTool(t: Tool): void;
  /** Play mode: swim as this pet, and come back here afterward */
  swim(p: Pet): void;
  /** start wallpaper mode, with its ripple rolling out from a point of the screen */
  wallpaper(from: WallpaperFrom, x?: number, y?: number): void;
}
/** the pages in the Habitat menu (its buttons' data-page in index.html), and the sheets they open */
export type TankPage = "pets" | "water" | "equipment" | "storage" | "collection" | "tanks" | "friends" | "market";
const TANK_SHEETS = ["tankPanel", "storagePanel", "journalPanel", "playersPanel", "marketPanel"];

/** what the line over the bar says about the tool in hand (Feed shows its foods there instead) */
const TOOL_HINT: Record<Tool, string> = { look: "", feed: "", clean: "", sponge: "", vac: "", move: "Drag to Move, Swipe Beside It to Turn", land: "", net: "Lift It Out of the Water to Empty It", cut: "Tap a Plant Where You Want to Cut It" };
/** how long the tour stays with a subject (s), and with one that is doing something special */
const STAY = 11, STAY_LONG = 17;
/** a new activity has to last this long (s) before the card changes, so it doesn't flicker between two */
const SETTLE = 0.5;

const fsDoc = document as Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
const fsRoot = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
/** (iPhone Safari has no full screen for pages: there the button starts wallpaper mode, which hides everything else) */
const canFullscreen = !!(fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen);
const inFullscreen = () => !!(fsDoc.fullscreenElement ?? fsDoc.webkitFullscreenElement);

export class ViewMode {
  private on = false;
  private hidden = false;
  private ownsFs = false;
  private tourLeft = 0;
  private stops = 0;
  private recent: number[] = [];
  /** the activity on the card, and the one waiting to replace it */
  private shown: Doing | null = null;
  private next: Doing | null = null;
  private nextFor = 0;
  private tick = 0;
  private cardKey = "";
  private topKey = "";
  /** when the pet notes were last read: a dot that pulses on the Journal button says there are newer ones, or unread messages */
  private readAt = Date.now();
  /** the journal's page: the inbox's messages, or what the pets were seen doing */
  private page: "messages" | "pets" = "pets";
  /** messages that were unread when the journal opened: they stay marked until it closes */
  private fresh = new Set<number>();

  private readonly card = $("viewCard");
  private readonly actions = $("viewActions");
  private readonly tankMenu = $("viewTankMenu");
  private readonly notesPanel = $("viewNotes");
  /** F goes down, and a hold that is called off (holdFull) */
  private pressFull = () => {};
  private dropFull = () => {};

  constructor(private readonly cam: ViewCam, private readonly notes: FieldNotes, private readonly inbox: Inbox, private readonly messages: Omit<InboxHost, "openPet">, private readonly host: ViewModeHost) {
    const tap = (id: string, f: () => void) =>
      $(id).addEventListener("click", () => {
        sound.click();
        f();
      });
    tap("wcPrev", () => this.step(-1));
    tap("wcNext", () => this.step(1));
    tap("wcClose", () => this.follow(null));
    tap("viewFront", () => {
      this.setMotion(null);
      this.cam.front();
      this.drawCard();
    });
    const shut = () => this.shut();
    tap("viewFollow", () => {
      const p = this.cam.pet;
      if (!p) this.step(1);
      else if (this.touring) { // stay with the pet the tour is at
        this.endTour();
        this.follow(p);
      }
      shut();
    });
    tap("viewActionsBtn", () => this.toggleActions());
    tap("vmViewBtn", () => this.turnPage("vmView"));
    tap("vmBack", () => this.turnPage("vmMain"));
    tap("vmToolsBtn", () => this.turnPage("vmTools"));
    tap("vmToolsBack", () => this.turnPage("vmMain"));
    tap("viewToolDone", () => this.host.setTool("look"));
    tap("viewSwim", () => {
      // the pet on the card, else the best one there is
      const all = this.living(), p = this.cam.pet ?? this.pick(all) ?? all[0];
      shut();
      if (p) this.host.swim(p);
    });
    tap("wcPlay", () => {
      const p = this.followed;
      shut();
      if (p) this.host.swim(p);
    });
    tap("viewNotesBtn", () => this.toggleNotes());
    tap("wnClose", () => this.toggleNotes(false));
    tap("wnMessagesTab", () => this.turnTo("messages"));
    tap("wnPetsTab", () => this.turnTo("pets"));
    tap("wnClear", () => this.askClear());
    tap("viewShop", () => this.toggleShop());
    tap("viewTank", () => this.toggleTank());
    for (const b of this.tankMenu.querySelectorAll<HTMLElement>("[data-page]")) b.addEventListener("click", () => {
      sound.click();
      this.toggleNotes(false); // (closes this menu too)
      this.host.openTankPage(b.dataset.page as TankPage);
      this.drawTop();
    });
    // (the settings button is ui/settingsButton.ts, with the debug panel behind it)
    tap("viewHide", () => this.setHidden(true));
    this.holdFull($("viewFull"));
    followOpen();
    $("viewPause").addEventListener("click", () => this.pause()); // (pausing clicks by itself)
    $("viewHint").textContent = matchMedia("(pointer: coarse)").matches ? "Drag to Look Around · Pinch to Zoom" : "Drag to Look Around · Scroll to Zoom";
    if (!canFullscreen) {
      $("viewFull").dataset.tip = "Wallpaper Mode";
      delete $("viewFull").dataset.note;
      $("viewFull").setAttribute("aria-label", "Wallpaper Mode");
    }
    // the view's toggles: a picture shows an angle at a glance, a motion only has its name. The menu stays open: an angle and a motion go together, and the tank shows what they do
    const toggle = (box: string, pic: IconName | undefined, name: string, f: () => void) => {
      const b = document.createElement("button");
      b.innerHTML = iconText(pic, name);
      b.addEventListener("click", () => {
        sound.click();
        f();
      });
      return $(box).appendChild(b);
    };
    for (const a of ANGLES) toggle("vmAngles", a.icon, a.name, () => this.turn(a.id)).dataset.angle = a.id;
    for (const m of MOTIONS) {
      const b = toggle("vmMotions", undefined, m.name, () => this.setMotion(this.cam.motion === m.id ? null : m.id));
      Object.assign(b.dataset, { motion: m.id, tip: m.name, note: m.note });
    }
    const news = () => {
      if (!this.on) return;
      if (!this.notesPanel.hidden) this.drawNotes();
      this.drawNew();
    };
    notes.onChange(news);
    inbox.onChange(news);
    const fs = () => $("viewFull").classList.toggle("on", inFullscreen());
    document.addEventListener("fullscreenchange", fs);
    document.addEventListener("webkitfullscreenchange", fs);
  }

  /** nothing is in the way of it */
  canEnter() {
    return !this.on && this.host.canEnter();
  }
  /** in View mode now */
  get active() {
    return this.on;
  }

  enter(p?: Pet) {
    if (this.on || !this.host.canEnter()) return;
    this.host.clear();
    this.on = true;
    this.setHidden(false);
    this.setMotion(null);
    this.cam.angle = "front";
    this.recent = [];
    $("viewHud").classList.remove("hidden");
    document.documentElement.classList.add("viewing");
    this.topKey = "";
    this.drawTop();
    this.drawNew();
    this.follow(p ?? null); // (it opens on the front view: a pet is followed only once the player picks one)
  }

  /** leave: the camera eases back to the front, or jumps there when the tank is about to change */
  exit(now = false) {
    if (now) this.cam.stop(true);
    if (!this.on) return;
    this.on = false;
    this.dropFull();
    this.setMotion(null);
    this.cam.stop(now);
    this.shut();
    this.host.setTool("look");
    this.cam.steady = false;
    $("viewTool").hidden = true;
    this.toggleNotes(false);
    this.host.closeSheet(true);
    $("viewHud").classList.add("hidden");
    document.documentElement.classList.remove("viewing", "view-bare", "view-paused", "view-tool");
    if (this.ownsFs && inFullscreen()) void (fsDoc.exitFullscreen?.() ?? fsDoc.webkitExitFullscreen?.());
    this.ownsFs = false;
  }

  // ------------------------------------------------------------ the tools
  /** a tool was picked up or put away */
  /** the Landscape tool has the camera looking down */
  private sculpting = false;
  toolSet(t: Tool) {
    if (!this.on) return;
    const using = t !== "look";
    this.cam.steady = using;
    $("viewTool").hidden = !using;
    $("viewToolHint").textContent = TOOL_HINT[t];
    document.documentElement.classList.toggle("view-tool", using);
    if (using) {
      if (this.host.paused()) this.host.setPaused(false); // (nothing sinks or scrubs off in a tank that stands still)
      this.setHidden(false);
      this.setMotion(null);
      this.toggleNotes(false);
      this.host.closeSheet();
      this.cam.front();
      if (t === "land") this.cam.above(); // (the ground has to be seen to be shaped)
    } else if (this.sculpting) this.cam.front();
    this.sculpting = t === "land";
    if (using || $("vmView").hidden) this.shut(); // (put away by one of the view's toggles: they stay)
    this.drawCard();
  }
  private putAway() {
    if (this.host.tool() !== "look") this.host.setTool("look");
  }
  /** close the menus over the bar */
  shut() {
    this.toggle(this.actions, "viewActionsBtn", false);
    this.toggleTank(false);
  }
  /** the actions; an open sheet, the journal and the Habitat menu make way for them */
  private toggleActions() {
    if (this.hidden) this.setHidden(false); // (the key, with the controls hidden)
    this.host.closeSheet();
    this.closeNotes();
    this.turnPage("vmMain");
    this.toggleTank(false);
    this.toggle(this.actions, "viewActionsBtn");
  }
  /** the Habitat menu; an open sheet and the journal make way for it */
  private toggleTank(open = !!this.tankMenu.hidden) {
    if (open) {
      this.shut();
      this.host.closeSheet();
      this.closeNotes();
    }
    this.toggle(this.tankMenu, "viewTank", open);
    this.markSheets();
  }
  /** the buttons of what is open: the Tank button stays lit while one of its pages shows */
  private markSheets() {
    const sheet = this.host.sheet();
    $("viewTank").classList.toggle("on", !this.tankMenu.hidden || (!!sheet && TANK_SHEETS.includes(sheet)));
    $("viewShop").classList.toggle("on", sheet === "shop");
    $("viewShop").setAttribute("aria-expanded", String(sheet === "shop"));
    $("viewSettings").classList.toggle("on", sheet === "settingsPanel" || sheet === "debugPanel");
    $("viewSettings").setAttribute("aria-expanded", String(sheet === "settingsPanel"));
  }
  /** the menu's page: its first one, View or Tools */
  private turnPage(to: "vmMain" | "vmView" | "vmTools") {
    const had = this.actions.contains(document.activeElement), from = $("vmTools").hidden ? "vmViewBtn" : "vmToolsBtn";
    for (const id of ["vmMain", "vmView", "vmTools"]) $(id).hidden = id !== to;
    if (had) $(to === "vmView" ? "vmBack" : to === "vmTools" ? "vmToolsBack" : from).focus({ preventScroll: true });
  }
  /** the 2 key: the Tools page, or the tool in hand goes away */
  private toolsKey() {
    if (HAND_TOOLS.includes(this.host.tool())) return this.host.setTool("look");
    if (!this.actions.hidden && !$("vmTools").hidden) return this.shut();
    if (this.actions.hidden) this.toggleActions();
    this.turnPage("vmTools");
  }

  // ------------------------------------------------------------ what to look at
  private living() {
    return this.host.pets().filter((p) => !p.dead);
  }
  /** follow this pet (null: nobody, so the tank) */
  private follow(p: Pet | null) {
    if (!p) return this.showTank();
    this.putAway();
    this.cam.follow(p);
    this.recent = [p.id, ...this.recent.filter((x) => x !== p.id)].slice(0, 4);
    this.shown = this.next = null;
    this.drawCard();
  }
  /** the tank, from the angle that was picked (or another, for a stop of the tour) */
  private showTank(from?: AngleId) {
    this.putAway();
    this.cam.tank(from);
    this.drawCard();
  }
  /** look from another angle: at the pet being followed, or the tank. A motion goes on from there */
  private turn(a: AngleId) {
    this.putAway();
    this.cam.turn(a);
    this.drawCard();
  }
  /** bring the controls back; false when they weren't hidden */
  wake(): boolean {
    if (!this.hidden) return false;
    this.setHidden(false);
    return true;
  }
  /** the player looked closely at one of the cleanup crew */
  peek(at: Vector3, id: CrewId) {
    this.shut();
    sound.click();
    this.endTour();
    this.showTank();
    this.cam.peek(at);
    this.drawCard();
    this.host.toast(`${CREW[id].plural} · ${CREW[id].cm < 1 ? `${CREW[id].cm * 10} mm` : `${CREW[id].cm} cm`} · Zoom for a Closer Look`);
  }
  /** the player looked closely at the ants' nest, from the side */
  peekNest(view: { at: Vector3; wide: number; tall: number }, id: AntId, workers: number) {
    this.closeIn(view.at, view);
    this.host.toast(`${ANTS[id].name} · Queen and ${workers} Workers`);
  }
  /** ... or at one of them out on the ground */
  peekAnt(at: Vector3, id: AntId, workers: number) {
    this.closeIn(at);
    this.host.toast(`${ANTS[id].name} · Queen and ${workers} Workers`);
  }
  private closeIn(at: Vector3, side?: { wide: number; tall: number }) {
    this.shut();
    sound.click();
    this.endTour();
    this.showTank();
    this.cam.peek(at, side);
    this.drawCard();
  }
  /** the player chose a pet by tapping it */
  tapped(p: Pet) {
    this.shut();
    if (p.dead) return;
    sound.click();
    this.endTour();
    this.follow(p);
  }
  private step(dir: 1 | -1) {
    const list = this.living();
    if (!list.length) return this.showTank();
    if (this.followed && list.length < 2) return; // (no other pet to go to: the card has no arrows either)
    const at = this.cam.pet ? list.indexOf(this.cam.pet) : dir > 0 ? -1 : 0;
    this.endTour();
    this.follow(list[(at + dir + list.length) % list.length]);
  }
  /** the pet most worth a visit right now: something special going on counts most, then one not seen lately */
  private pick(from = this.living()): Pet | null {
    let best: Pet | null = null, bestScore = -1e9;
    for (const p of from) {
      const seen = this.recent.indexOf(p.id);
      const score = worthWatching(p.doing) * 1.2 + Math.random() * 2.5 - (seen >= 0 ? 7 - seen : 0);
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  /** have the camera move by itself (null: it rests) */
  private setMotion(m: MotionId | null) {
    if (m) this.putAway();
    const left = this.touring && m !== "tour";
    this.cam.move(m);
    this.stops = 0;
    this.tourLeft = m === "tour" ? 0.2 : 0;
    if (!this.on) return this.drawView();
    if (left) this.cam.tank(); // (the pet it was at was the tour's pick, not the player's: back to the tank)
    this.drawCard();
  }
  /** the pet the player is following: what the card is about (the tour goes from pet to pet without it) */
  private get followed(): Pet | null {
    return this.touring ? null : this.cam.pet;
  }
  private get touring() {
    return this.cam.motion === "tour";
  }
  /** the player picked a pet: the tour is over (the other motions go on, round that pet) */
  private endTour() {
    if (this.touring) this.setMotion(null);
  }
  private nextStop() {
    this.stops++;
    this.tourLeft = STAY;
    const p = this.pick();
    // every fourth stop is the tank itself, from another angle (not from above with the lid on: that is all hood)
    if (!p || this.stops % 4 === 0) {
      const all = ANGLES.filter((a) => a.id !== this.cam.from && !(a.id === "top" && this.cam.lid));
      return this.showTank(all[Math.floor(Math.random() * all.length)].id);
    }
    if (worthWatching(p.doing) >= 4) this.tourLeft = STAY_LONG;
    this.follow(p);
  }

  update(dt: number) {
    if (!this.on) return;
    this.cam.lid = this.host.lidOn();
    this.drawTop();
    this.drawAway();
    const p = this.cam.pet;
    // the pet is gone (sold, moved out, passed away): back to the whole tank (a tour goes on to the next one)
    if (p && (p.dead || !this.host.pets().includes(p))) return this.follow(this.touring ? this.pick() : null);
    // (a pet that is hiding is soon left in peace)
    if (this.touring && (this.tourLeft -= dt * cameraPace() * (p && this.cam.covered ? 3 : 1)) <= 0) this.nextStop();
    this.tick -= dt;
    if (!p || this.tick > 0) return;
    this.tick = 0.15;
    const d = p.doing;
    if (d === this.shown) this.next = null;
    else if (d !== this.next) {
      this.next = d;
      this.nextFor = 0;
    } else if ((this.nextFor += 0.15) >= SETTLE) {
      this.shown = d;
      this.next = null;
    }
    this.drawCard();
  }

  // ------------------------------------------------------------ the top of the screen, the card, the menus
  private drawTop() {
    const r = this.host.readout(), paused = this.host.paused(), { name } = this.host.tank();
    const temp = tempText(r.temp, " "), clean = Math.round(r.clean), sheet = this.host.sheet();
    const key = [name, r.clock.text, r.clock.night, temp, clean, r.cents, r.size, paused, sheet].join();
    this.markSheets();
    if (key === this.topKey) return;
    this.topKey = key;
    this.frame();
    const put = (id: string, text: string, up?: boolean) => roll($(id).querySelector("b")!, text, up);
    $("viewName").textContent = name;
    $("viewSize").textContent = r.size;
    put("vmTime", r.clock.text, true);
    put("vmTemp", temp);
    put("vmClean", `${clean}% Clean`);
    put("viewShop", `$${fmtMoney(r.cents)}`);
    // (the same line that turns the Water gauge red)
    $("vmClean").classList.toggle("low", r.clean < 40);
    const b = $("viewPause");
    b.innerHTML = icon(paused ? "play" : "pause");
    b.classList.toggle("on", paused);
    b.setAttribute("aria-label", paused ? "Resume" : "Pause");
    b.dataset.tip = paused ? "Resume" : "Pause";
    document.documentElement.classList.toggle("view-paused", paused);
  }
  /** once the camera has left the front view, how to look round makes way for the button back to it (the card of a pet
   *  being followed has a button of its own) */
  private drawAway() {
    const away = this.cam.away && !this.followed, hint = !away && this.host.tool() === "look";
    if ($("viewFront").hidden === !away && $("viewHint").hidden === !hint) return;
    $("viewFront").hidden = !away;
    $("viewHint").hidden = !hint;
  }
  /** the dot on the Journal button, there (and pulsing) for as long as there is something to read: an unread message, or a
   *  new note about this tank's pets. With the journal open, a message that comes in marks its tab instead */
  private drawNew() {
    if (!this.notesPanel.hidden) this.readAt = Date.now();
    const open = !this.notesPanel.hidden, unread = this.inbox.unread > 0;
    $("wnUnread").hidden = !unread;
    $("viewNew").hidden = open || !(unread || this.notes.of(this.host.tank().index).some((n) => n.at > this.readAt));
  }
  private pause() {
    if (!this.host.paused()) this.putAway();
    this.host.setPaused(!this.host.paused());
    this.drawTop();
  }

  /** the View page's toggles, and what shows that one of them is on: its tile in the actions, and the dot on their button
   *  while the camera moves by itself */
  private drawView() {
    const { angle, motion } = this.cam;
    for (const b of $("vmView").querySelectorAll<HTMLElement>(".vm-toggles button")) {
      const on = b.dataset.angle === angle || (!!motion && b.dataset.motion === motion);
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    }
    $("vmViewBtn").classList.toggle("on", angle !== "front" || !!motion);
    $("viewTouring").hidden = !motion;
  }
  private drawCard() {
    const p = this.followed;
    this.card.hidden = !p;
    this.drawAway();
    this.frame();
    ($("viewSwim") as HTMLButtonElement).disabled = ($("viewFollow") as HTMLButtonElement).disabled = !this.living().length;
    $("viewFollow").classList.toggle("on", !!p);
    $("viewFollow").setAttribute("aria-pressed", String(!!p));
    this.drawView();
    if (!p) return void (this.cardKey = "");
    const play = $("wcPlay"), label = `Play as ${p.name}`;
    if (play.textContent !== label) play.textContent = label;
    const list = this.living();
    $("wcPrev").hidden = $("wcNext").hidden = list.length < 2;
    this.shown ??= p.doing;
    const at = list.indexOf(p) + 1;
    const key = [p.id, p.name, p.variant, this.shown, at, list.length].join();
    if (key === this.cardKey) return; // nothing new to say
    this.cardKey = key;
    const a = activity(p, this.shown);
    roll($("wcCount"), `${at} / ${list.length}`);
    $("wcName").textContent = p.name;
    $("wcKind").textContent = petTitle(p.def.id, p.variant);
    $("wcSci").textContent = p.def.scientific;
    $("wcDoing").textContent = a.title;
    $("wcText").textContent = a.text;
  }

  /** the pet is framed in what the card, the journal and an open sheet leave free: beside them, or above them on a phone */
  private frame() {
    const sheet = this.host.sheet();
    let left = 0, right = 0, low = 0;
    for (const el of [this.card, this.notesPanel, sheet && $(sheet)]) {
      if (!el || !el.offsetWidth) continue; // not showing
      const { offsetLeft: x, offsetWidth: w, offsetHeight: h } = el;
      if (w > innerWidth * 0.8) low = Math.max(low, h / innerHeight);
      else if (el === this.card) left = (x + w) / innerWidth;
      else right = 1 - x / innerWidth;
    }
    const push = (v: number) => Math.min(0.22, Math.max(0, v - 0.26));
    this.cam.inset.x = push(left) - push(right);
    this.cam.inset.y = low * 0.42;
  }

  private toggle(el: HTMLElement, btn: string, open = !!el.hidden) {
    el.hidden = !open;
    $(btn).classList.toggle("on", open);
    $(btn).setAttribute("aria-expanded", String(open));
  }
  private toggleNotes(open = !!this.notesPanel.hidden) {
    if (open) this.host.closeSheet();
    this.toggle(this.notesPanel, "viewNotesBtn", open);
    this.shut();
    this.fresh.clear();
    // (it opens on the messages while there are unread ones)
    if (open) this.turnTo(this.inbox.unread ? "messages" : "pets");
    this.drawNew();
    this.frame();
  }
  private closeNotes() {
    if (!this.notesPanel.hidden) this.toggleNotes(false);
  }
  /** a sheet is opening: the journal and the actions make way */
  makeRoom() {
    if (this.on) this.toggleNotes(false);
  }
  /** the Shop, over the tank, on its pets */
  private toggleShop() {
    if (this.hidden) this.setHidden(false);
    if (this.host.sheet() === "shop") this.host.closeSheet();
    else {
      this.toggleNotes(false);
      this.host.openShop();
    }
    this.drawTop();
  }
  /** the settings take the journal's place: one of them at a time */
  private toggleSettings() {
    if (this.host.sheet() === "settingsPanel") this.host.closeSheet();
    else {
      this.toggleNotes(false);
      this.host.openSettings();
    }
    this.drawTop();
  }

  /** open the journal's other page */
  private turnTo(page: "messages" | "pets") {
    this.page = page;
    for (const [id, p] of [["wnMessagesTab", "messages"], ["wnPetsTab", "pets"]]) {
      $(id).classList.toggle("on", p === page);
      $(id).setAttribute("aria-selected", String(p === page));
    }
    this.drawNotes();
    this.drawNew();
    $("wnList").scrollTop = 0;
  }
  /** the trash can: delete everything on the open page, once that is confirmed */
  private askClear() {
    const { index, name } = this.host.tank();
    if (this.page === "messages") confirmPopup("Delete All Messages?", "This can't be undone.", "Delete All", () => this.inbox.clear());
    else confirmPopup("Delete All Notes?", `This deletes every note from ${name}. It can't be undone.`, "Delete All", () => this.notes.clear(index));
  }
  private drawNotes() {
    const { index, name } = this.host.tank();
    const pets = this.living();
    $("wnTankName").textContent = name;
    roll($("wnCount"), ` · ${inhabitants(pets.length)}`);
    const msgs = this.page === "messages", del = $("wnClear"), label = msgs ? "Delete All Messages" : "Delete All Notes";
    del.hidden = !(msgs ? this.inbox.entries : this.notes.of(index)).length;
    del.setAttribute("aria-label", label);
    del.dataset.tip = label;
    if (this.page === "messages") {
      for (const e of this.inbox.entries) if (!e.read) this.fresh.add(e.id);
      $("wnList").replaceChildren(messageRows(this.inbox, this.fresh, {
        ...this.messages,
        openPet: (id) => { // (followed here, instead of its card in the Habitat sheet)
          const p = pets.find((x) => x.id === id);
          if (!p) return;
          this.endTour();
          this.follow(p);
        },
      }));
      this.inbox.markAllRead(); // seen as they arrive
      return;
    }
    const list = this.notes.of(index);
    const now = Date.now();
    const rows: HTMLElement[] = [];
    for (const e of list) {
      const p = e.pet === undefined ? undefined : pets.find((x) => x.id === e.pet);
      // a note about a pet that is here can be tapped to go and see it
      const row = document.createElement(p ? "button" : "div");
      row.className = "wn-row";
      const t = document.createElement("time");
      t.textContent = when(e.at, now);
      const s = document.createElement("span");
      s.textContent = e.text;
      row.append(t, s);
      if (p) row.addEventListener("click", () => {
        sound.click();
        this.endTour();
        this.follow(p);
      });
      const del = document.createElement("button");
      del.className = "ib-del";
      del.setAttribute("aria-label", "Delete Note");
      del.dataset.tip = "";
      del.innerHTML = icon("close");
      del.addEventListener("click", () => {
        sound.click();
        this.notes.remove(e.id);
      });
      const item = document.createElement("div"); // (a button can't hold another: they sit side by side)
      item.className = "wn-item";
      item.append(row, del);
      rows.push(item);
    }
    if (!rows.length) {
      rows.push(emptyState("No Notes Yet", "Watch for a while: what your pets get up to is written down here."));
    }
    $("wnList").replaceChildren(...rows);
  }

  private setHidden(on: boolean) {
    this.hidden = on;
    document.documentElement.classList.toggle("view-bare", on);
    if (on) {
      this.putAway(); // (a tap brings the controls back)
      this.shut();
      this.toggleNotes(false);
      this.host.closeSheet();
    }
  }
  /** the full screen button, and its key F: a tap turns full screen on or off, holding starts wallpaper mode */
  private holdFull(b: HTMLElement) {
    let timer = 0, held = false, key = false;
    b.style.setProperty("--hold", WALL_HOLD_MS + "ms"); // (the ring that fills round its border)
    const stop = () => {
      clearTimeout(timer);
      key = false;
      b.classList.remove("holding");
    };
    const start = (x?: number, y?: number) => {
      stop();
      held = false;
      b.classList.add("holding");
      timer = window.setTimeout(() => {
        stop();
        held = true;
        this.toWallpaper(x, y);
      }, WALL_HOLD_MS);
    };
    b.addEventListener("pointerdown", (e) => {
      if (e.button === 0) start(e.clientX, e.clientY);
    });
    for (const t of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(t, () => { if (!key) stop(); });
    b.addEventListener("contextmenu", (e) => e.preventDefault()); // (a long press on Android)
    b.addEventListener("click", (e) => {
      if (held && e.detail) return; // the end of a hold
      sound.click();
      this.fullscreen();
    });
    this.pressFull = () => {
      start(); // (no place on the screen: wallpaper mode takes that for a key, and goes full screen at once)
      key = true;
    };
    window.addEventListener("keyup", (e) => {
      if (e.code !== "KeyF" || !key) return;
      stop();
      this.fullscreen();
    });
    window.addEventListener("blur", stop); // (the key may be let go where the page can't see it)
    this.dropFull = stop;
  }
  /** make way for wallpaper mode, and come back to the same pet (and to full screen) when it is left */
  toWallpaper(x?: number, y?: number) {
    const p = this.followed, owned = this.ownsFs, full = owned && inFullscreen();
    this.ownsFs = false; // (full screen stays on)
    this.exit();
    this.host.wallpaper({
      full,
      back: (plain) => {
        this.enter(!plain && p && this.host.pets().includes(p) ? p : undefined);
        this.ownsFs = this.on && full && inFullscreen();
      },
    }, x, y);
  }
  private fullscreen() {
    if (!canFullscreen) return this.toWallpaper();
    if (inFullscreen()) return void (fsDoc.exitFullscreen?.() ?? fsDoc.webkitExitFullscreen?.());
    this.ownsFs = true;
    if (fsRoot.requestFullscreen) void fsRoot.requestFullscreen().catch(() => (this.ownsFs = false));
    else fsRoot.webkitRequestFullscreen?.();
  }

  /** Space presses Front View while that button shows. A button reached with Tab keeps its Space; one that only has the
   *  focus because it was clicked (an angle, say) does not */
  private spaceFront(e: KeyboardEvent) {
    const front = $("viewFront");
    if (this.hidden || !front.checkVisibility({ visibilityProperty: true })) return;
    const focus = document.activeElement as HTMLElement | null;
    if (focus?.matches(":focus-visible")) return;
    e.preventDefault();
    focus?.blur(); // (or letting go of the key would press it again)
    front.click();
  }

  /** keyboard shortcuts in View mode */
  key(e: KeyboardEvent) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    // Enter and Space press the button in focus (but see Space below); everything else is a shortcut
    switch (e.code) {
      case "Space": return this.spaceFront(e);
      case "Escape":
        if (this.hidden) return this.setHidden(false);
        if (this.host.sheet()) return void (this.host.sheetBack() || this.host.closeSheet());
        if (!this.notesPanel.hidden) return this.toggleNotes(false);
        if (!this.tankMenu.hidden) return this.shut();
        if (!this.actions.hidden) return $("vmMain").hidden ? this.turnPage("vmMain") : this.shut();
        return this.putAway();
      case "Digit1": return this.host.setTool(this.host.tool() === "feed" ? "look" : "feed");
      case "Digit2": return this.toolsKey();
      case "Digit3": return this.host.setTool(this.host.tool() === "move" ? "look" : "move");
      case "Digit4": return this.host.setTool(this.host.tool() === "land" ? "look" : "land");
      case "Digit5": return this.host.toggleTool("sponge");
      case "Digit6": return this.host.toggleTool("vac");
      case "Digit7": return this.host.toggleTool("net");
      case "Digit8": return this.host.toggleTool("cut");
      case "ArrowLeft": return this.step(-1);
      case "ArrowRight": return this.step(1);
      case "KeyA": return this.toggleActions();
      case "KeyJ": return this.toggleNotes();
      case "KeyE": return this.toggleTank();
      case "KeyS": return this.toggleSettings();
      case "KeyB": return this.toggleShop();
      case "KeyP": return this.pause();
      case "KeyH": return this.setHidden(!this.hidden);
      case "KeyF": return this.pressFull();
    }
  }
}
