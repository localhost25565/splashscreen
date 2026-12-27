// Watch mode: the HUD makes way for a camera that follows one pet, a card that says what it is doing, a menu of views
// (follow a pet, parts of the tank, and an auto tour that looks for whatever is worth seeing), and the field journal.
// Nothing in the tank changes: the pets, the clock and the needs carry on as always (or stand still, paused from here: you
// can still look round), and important messages still drop in at the top. Holding the full screen button goes on to
// wallpaper mode, and leaving that comes back here.
//
// The screen: the tank's name top left; the time, the water, pause, the settings and the way back top right; the bar in
// the middle at the bottom, with the pet being followed (or how to look round, then the way back to the front) to its left, and hiding everything or full
// screen to its right. The settings and the tank's own panel (pets, water, equipment) are the game's usual sheets, dressed
// as dark glass (styles.css) and kept to the side, so the tank stays in view.
import { petTitle, type WaterKind } from "#config";
import { sound } from "#audio";
import type { Doing, Pet } from "#entities/pets";
import { VIEWS, type ViewId, type WatchCam } from "#controls/watch";
import { activity, worthWatching } from "#game/activity";
import type { FieldNotes } from "#game/fieldNotes";
import { $ } from "./hud";
import { icon } from "./icons";
import { when } from "./inbox";
import { WALL_HOLD_MS, type WallpaperFrom } from "./wallpaper";

export interface WatchHost {
  /** nothing Watch mode would interrupt is going on (a pet's-eye view, a pause, the store, a visit, wallpaper mode) */
  canEnter(): boolean;
  /** put the tools and any open sheet away, and bring the camera back to the plain front view */
  clear(): void;
  pets(): readonly Pet[];
  tank(): { index: number; name: string };
  lidOn(): boolean;
  /** what the top of the screen says about the tank */
  readout(): { clock: { text: string; night: boolean }; temp: number; clean: number; water: WaterKind; size: string };
  paused(): boolean;
  setPaused(on: boolean): void;
  /** the game's sheet that is open now, if any, and opening one or putting it away */
  sheet(): string | null;
  openSheet(id: WatchSheet): void;
  closeSheet(now?: boolean): void;
  /** start wallpaper mode, with its ripple rolling out from a point of the screen */
  wallpaper(from: WallpaperFrom, x?: number, y?: number): void;
}
/** the sheets with a button of their own here */
type WatchSheet = "tankPanel" | "settingsPanel";
const SHEET_BTNS: Record<WatchSheet, string> = { tankPanel: "watchTank", settingsPanel: "watchSettings" };

const WATER: Record<WaterKind, string> = { fresh: "Freshwater", brackish: "Brackish", salt: "Saltwater" };

/** how long the auto tour stays with a subject (s), and with one that is doing something special */
const STAY = 11, STAY_LONG = 17;
/** a new activity has to last this long (s) before the card changes, so it doesn't flicker between two */
const SETTLE = 0.5;

const fsDoc = document as Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
const fsRoot = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
/** (iPhone Safari has no full screen for pages: there the button starts wallpaper mode, which hides everything else) */
const canFullscreen = !!(fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen);
const inFullscreen = () => !!(fsDoc.fullscreenElement ?? fsDoc.webkitFullscreenElement);

export class Watch {
  private on = false;
  private tour = false;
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
  /** when the journal was last read: a dot on its button says there are newer notes */
  private readAt = Date.now();

  private readonly card = $("watchCard");
  private readonly views = $("watchViews");
  private readonly notesPanel = $("watchNotes");

  constructor(private readonly cam: WatchCam, private readonly notes: FieldNotes, private readonly host: WatchHost) {
    const tap = (id: string, f: () => void) =>
      $(id).addEventListener("click", () => {
        sound.click();
        f();
      });
    $("btnWatch").innerHTML = icon("look");
    tap("btnWatch", () => this.enter());
    tap("watchExit", () => this.exit());
    tap("wcPrev", () => this.step(-1));
    tap("wcNext", () => this.step(1));
    tap("wcClose", () => this.show("whole"));
    tap("watchFront", () => {
      this.setTour(false);
      this.cam.front();
      this.drawCard();
    });
    const shut = () => this.toggle(this.views, "watchViewsBtn", false);
    tap("watchFollow", () => {
      if (!this.cam.pet) this.step(1);
      shut();
    });
    tap("watchViewsBtn", () => {
      this.host.closeSheet();
      this.toggle(this.views, "watchViewsBtn");
    });
    tap("watchTour", () => {
      this.setTour(!this.tour);
      shut();
    });
    tap("watchNotesBtn", () => this.toggleNotes());
    tap("wnClose", () => this.toggleNotes(false));
    tap("watchTank", () => this.toggleSheet("tankPanel"));
    tap("watchSettings", () => this.toggleSheet("settingsPanel"));
    tap("watchHide", () => this.setHidden(true));
    this.holdFull($("watchFull"));
    $("watchPause").addEventListener("click", () => this.pause()); // (pausing clicks by itself)
    $("watchHint").querySelector("span")!.textContent = matchMedia("(pointer: coarse)").matches ? "Drag to look around · Pinch to zoom" : "Drag to look around · Scroll to zoom";
    if (!canFullscreen) {
      $("watchFull").title = "Wallpaper mode";
      $("watchFull").setAttribute("aria-label", "Wallpaper mode");
    }
    for (const v of VIEWS) {
      const b = document.createElement("button");
      b.dataset.view = v.id;
      b.textContent = v.name;
      b.addEventListener("click", () => {
        sound.click();
        this.setTour(false);
        this.show(v.id);
        shut();
      });
      this.views.appendChild(b);
    }
    notes.onChange(() => {
      if (!this.on) return;
      if (!this.notesPanel.hidden) this.drawNotes();
      this.drawNew();
    });
    const fs = () => $("watchFull").classList.toggle("on", inFullscreen());
    document.addEventListener("fullscreenchange", fs);
    document.addEventListener("webkitfullscreenchange", fs);
  }

  /** in Watch mode now */
  get active() {
    return this.on;
  }

  enter(p?: Pet) {
    if (this.on || !this.host.canEnter()) return;
    this.host.clear();
    this.on = true;
    this.setHidden(false);
    this.setTour(false);
    this.recent = [];
    $("watchHud").classList.remove("hidden");
    document.documentElement.classList.add("watching");
    this.topKey = "";
    this.drawTop();
    this.drawNew();
    if (p) this.follow(p);
    else this.follow(this.pick() ?? null);
  }

  /** leave: the camera eases back to the front, or jumps there when the tank is about to change */
  exit(now = false) {
    if (now) this.cam.stop(true);
    if (!this.on) return;
    this.on = false;
    this.tour = false;
    this.cam.stop(now);
    this.toggle(this.views, "watchViewsBtn", false);
    this.toggleNotes(false);
    this.host.closeSheet(true); // (at once: it would turn back into a light sheet on its way out)
    $("watchHud").classList.add("hidden");
    document.documentElement.classList.remove("watching", "watch-bare", "watch-paused");
    if (this.ownsFs && inFullscreen()) void (fsDoc.exitFullscreen?.() ?? fsDoc.webkitExitFullscreen?.());
    this.ownsFs = false;
  }

  // ------------------------------------------------------------ what to look at
  private living() {
    return this.host.pets().filter((p) => !p.dead);
  }
  /** follow this pet (null: nobody there, so the whole tank) */
  private follow(p: Pet | null) {
    if (!p) return this.show("whole");
    this.cam.follow(p);
    this.recent = [p.id, ...this.recent.filter((x) => x !== p.id)].slice(0, 4);
    this.shown = this.next = null;
    this.drawCard();
  }
  private show(v: ViewId) {
    // (the lid is a hood: there is no looking down through it)
    this.cam.show(v === "above" && this.host.lidOn() ? "surface" : v);
    this.drawCard();
  }
  /** the player chose a pet by tapping it */
  tapped(p: Pet | null) {
    if (this.hidden) return this.setHidden(false);
    this.toggle(this.views, "watchViewsBtn", false);
    if (!p || p.dead) return;
    sound.click();
    this.setTour(false);
    this.follow(p);
  }
  private step(dir: 1 | -1) {
    const list = this.living();
    if (!list.length) return this.show("whole");
    const at = this.cam.pet ? list.indexOf(this.cam.pet) : dir > 0 ? -1 : 0;
    this.setTour(false);
    this.follow(list[(at + dir + list.length) % list.length]);
  }
  /** the pet most worth a visit right now: something special going on counts most, then one not seen lately */
  private pick(): Pet | null {
    let best: Pet | null = null, bestScore = -1e9;
    for (const p of this.living()) {
      const seen = this.recent.indexOf(p.id);
      const score = worthWatching(p.doing) * 1.2 + Math.random() * 2.5 - (seen >= 0 ? 7 - seen : 0);
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  private setTour(on: boolean) {
    this.tour = on;
    this.stops = 0;
    this.tourLeft = on ? 0.2 : 0;
    $("watchTour").classList.toggle("on", on);
    $("watchTour").setAttribute("aria-pressed", String(on));
    $("watchTouring").hidden = !on;
  }
  private nextStop() {
    this.stops++;
    this.tourLeft = STAY;
    const p = this.pick();
    // every fourth stop takes in a part of the tank
    if (!p || this.stops % 4 === 0) {
      const all = VIEWS.filter((v) => v.id !== (this.cam.pet ? "" : this.cam.view) && (v.id !== "above" || !this.host.lidOn()));
      return this.show(all[Math.floor(Math.random() * all.length)].id);
    }
    if (worthWatching(p.doing) >= 4) this.tourLeft = STAY_LONG;
    this.follow(p);
  }

  update(dt: number) {
    if (!this.on) return;
    this.drawTop();
    this.drawAway();
    const p = this.cam.pet;
    // the pet is gone (sold, moved out, passed away): on to the next one
    if (p && (p.dead || !this.host.pets().includes(p))) return this.follow(this.pick());
    if (this.tour && (this.tourLeft -= dt) <= 0) this.nextStop();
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
    const temp = r.temp.toFixed(1), clean = Math.round(r.clean), sheet = this.host.sheet();
    const key = [name, r.clock.text, r.clock.night, temp, clean, r.water, r.size, paused, sheet].join();
    if (key === this.topKey) return;
    this.topKey = key;
    for (const [id, btn] of Object.entries(SHEET_BTNS)) {
      $(btn).classList.toggle("on", id === sheet);
      $(btn).setAttribute("aria-expanded", String(id === sheet));
    }
    this.frame();
    const put = (id: string, text: string) => ($(id).querySelector("b")!.textContent = text);
    $("watchName").textContent = name;
    $("watchWater").textContent = WATER[r.water];
    $("watchSize").textContent = r.size;
    put("wsTime", r.clock.text);
    $("wsTime").querySelector("i")!.innerHTML = icon(r.clock.night ? "moon" : "sun");
    put("wsTemp", `${temp} °C`);
    put("wsClean", `${clean}%`);
    // (the same line that turns the Water gauge red)
    $("wsClean").classList.toggle("low", r.clean < 40);
    const b = $("watchPause");
    b.innerHTML = icon(paused ? "play" : "pause");
    b.classList.toggle("on", paused);
    b.setAttribute("aria-label", paused ? "Resume" : "Pause");
    b.title = paused ? "Resume (K)" : "Pause (K)";
    document.documentElement.classList.toggle("watch-paused", paused);
  }
  /** once the camera has left the front view, how to look round makes way for the button back to it (the card of a pet
   *  being followed has a button of its own) */
  private drawAway() {
    const away = this.cam.away && !this.cam.pet;
    if ($("watchFront").hidden === !away) return;
    $("watchFront").hidden = !away;
    $("watchHint").hidden = away;
  }
  /** the dot on the Journal button */
  private drawNew() {
    if (!this.notesPanel.hidden) this.readAt = Date.now();
    $("watchNew").hidden = !this.notes.of(this.host.tank().index).some((n) => n.at > this.readAt);
  }
  private pause() {
    this.host.setPaused(!this.host.paused());
    this.drawTop();
  }

  private drawCard() {
    const p = this.cam.pet;
    this.card.hidden = !p;
    this.drawAway();
    this.frame();
    $("watchFollow").classList.toggle("on", !!p);
    $("watchFollow").setAttribute("aria-pressed", String(!!p));
    for (const b of this.views.querySelectorAll<HTMLElement>("[data-view]")) b.classList.toggle("on", !p && b.dataset.view === this.cam.view);
    $("watchPlace").textContent = p ? "" : VIEWS.find((v) => v.id === this.cam.view)!.name;
    if (!p) return void (this.cardKey = "");
    const list = this.living();
    this.shown ??= p.doing;
    const at = list.indexOf(p) + 1;
    const key = [p.id, p.name, p.variant, this.shown, at, list.length].join();
    if (key === this.cardKey) return; // nothing new to say
    this.cardKey = key;
    const a = activity(p, this.shown);
    $("wcCount").textContent = `${at} / ${list.length}`;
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
    this.toggle(this.notesPanel, "watchNotesBtn", open);
    this.toggle(this.views, "watchViewsBtn", false);
    if (open) this.drawNotes();
    this.drawNew();
    this.frame();
  }
  /** the settings and the tank's panel take the journal's place: one of them at a time */
  private toggleSheet(id: WatchSheet) {
    if (this.host.sheet() === id) this.host.closeSheet();
    else {
      this.toggleNotes(false);
      this.host.openSheet(id);
    }
    this.drawTop();
  }

  private drawNotes() {
    const { index, name } = this.host.tank();
    const pets = this.living();
    $("wnTank").textContent = `${name} · ${pets.length} ${pets.length === 1 ? "pet" : "pets"}`;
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
        this.setTour(false);
        this.follow(p);
      });
      rows.push(row);
    }
    if (!rows.length) {
      const none = document.createElement("p");
      none.className = "wn-none";
      none.textContent = "Nothing noted yet. Watch for a while: what your pets get up to is written down here.";
      rows.push(none);
    }
    $("wnList").replaceChildren(...rows);
  }

  private setHidden(on: boolean) {
    this.hidden = on;
    document.documentElement.classList.toggle("watch-bare", on);
    if (on) {
      this.toggle(this.views, "watchViewsBtn", false);
      this.toggleNotes(false);
      this.host.closeSheet();
    }
  }
  /** the full screen button: a tap turns full screen on or off, holding it starts wallpaper mode (as holding the tank does
   *  outside Watch mode) */
  private holdFull(b: HTMLElement) {
    let timer = 0, held = false;
    const stop = () => {
      clearTimeout(timer);
      b.classList.remove("holding");
    };
    b.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      held = false;
      b.classList.add("holding");
      timer = window.setTimeout(() => {
        stop();
        held = true;
        this.toWallpaper(e.clientX, e.clientY);
      }, WALL_HOLD_MS);
    });
    for (const t of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(t, stop);
    b.addEventListener("contextmenu", (e) => e.preventDefault()); // (a long press on Android)
    b.addEventListener("click", (e) => {
      if (held && e.detail) return; // the end of a hold
      sound.click();
      this.fullscreen();
    });
  }
  /** make way for wallpaper mode, and come back to the same pet (and to full screen) when it is left */
  private toWallpaper(x?: number, y?: number) {
    const p = this.cam.pet, owned = this.ownsFs, full = owned && inFullscreen();
    this.ownsFs = false; // (full screen stays on)
    this.exit();
    this.host.wallpaper({
      full,
      back: () => {
        this.enter(p && this.host.pets().includes(p) ? p : undefined);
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

  /** keyboard shortcuts while watching */
  key(e: KeyboardEvent) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    // Enter and Space press the button in focus; everything else is a shortcut
    switch (e.code) {
      case "Escape":
        if (this.hidden) return this.setHidden(false);
        if (this.host.sheet()) return this.host.closeSheet();
        if (!this.notesPanel.hidden) return this.toggleNotes(false);
        if (!this.views.hidden) return this.toggle(this.views, "watchViewsBtn", false);
        return this.exit();
      case "KeyV": return this.exit();
      case "ArrowLeft": case "KeyA": return this.step(-1);
      case "ArrowRight": case "KeyD": return this.step(1);
      case "KeyT": return this.setTour(!this.tour);
      case "KeyJ": return this.toggleNotes();
      case "KeyE": return this.toggleSheet("tankPanel");
      case "KeyS": return this.toggleSheet("settingsPanel");
      case "KeyK": return this.pause();
      case "KeyH": return this.setHidden(!this.hidden);
      case "KeyF": return this.fullscreen();
    }
  }
}
