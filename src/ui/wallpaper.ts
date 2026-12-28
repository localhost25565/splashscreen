// Wallpaper mode. Hold the tank (Look tool, away from any fish) and the game becomes a live wallpaper: a ripple rolls
// across the screen, the HUD hides, the camera settles on the front view and the page goes full screen. Orbiting and
// zooming are off, but the scrub brush still works. Hold the tank again (or press Esc, or leave full screen) to go back.
// iPhone Safari has no full-screen API for pages, so there it only hides the HUD (the installed app is already full screen).
import { sound } from "#audio";
import { haptics } from "#haptics";
import { prefs } from "#prefs";
import type { GameState } from "#save";
import type { ScreenRipple } from "#scene/screenRipple";
import { $, appSize } from "./hud";
import { icon } from "./icons";
import type { Tool } from "./toolbar";

/** how long the tank is held to enter wallpaper mode, and (Clean tool, in wallpaper mode) to leave it */
export const WALL_HOLD_MS = 650;
export const WALL_EXIT_MS = 800;
/** px from the bottom of the screen where a sideways swipe changes tank (the toolbar's strip) */
export const WALL_SWIPE_ZONE = 140;
// ---- battery saver: in wallpaper mode, while nobody is touching it, draw at 30 fps instead of the screen's full rate.
// Fish move about a pixel per frame, so it's hard to see. Anything you do (a touch, a key, a tank switch, the ripple)
// brings full speed straight back, for 2.5 s after the last of it, so fish reacting to a glass tap stay smooth.
export const WALL_IDLE_FPS = 30;
const WALL_ACTIVE_MS = 2500;

// ---- wallpaper alerts: the HUD is hidden, so anything that needs the player pulses as a marker at the top center.
// Each one appears with a chime and a buzz; tapping it leaves wallpaper mode where the problem can be fixed.
export type WallAlertId = "escape" | "dead" | "sick" | "hungry" | "water";
/** what needs the player right now: each alert off, on, or urgent */
export type WallAlerts = Partial<Record<WallAlertId, boolean | "urgent">>;
interface WallAlertDef { label: string; html: string; color: string; act: (host: WallpaperHost) => void }
const WALL_ALERTS: Record<WallAlertId, WallAlertDef> = {
  // a snail climbed out: the Look tool shows its own marker, which puts it back
  escape: { label: "A pet climbed out of the tank", html: "!", color: "#ff5a5f", act: (h) => h.setTool("look") },
  // a pet died: tap it in the Look tool to say goodbye
  dead: { label: "A pet passed away", html: icon("heartBroken"), color: "#7d8f96", act: (h) => h.setTool("look") },
  // sick: medicine is in Tank → Inhabitants
  sick: { label: "A pet is sick", html: icon("sick"), color: "#2fc27a", act: (h) => h.openTank() },
  hungry: { label: "Your pets are hungry", html: icon("feed"), color: "#ff8a3d", act: (h) => h.setTool("feed") },
  // dirty, airless or the wrong temperature: the Water gauges are in the Tank panel
  water: { label: "The water needs attention", html: icon("bubbles"), color: "#3fa9ff", act: (h) => h.openTank() },
};
const WALL_ORDER: WallAlertId[] = ["escape", "dead", "sick", "hungry", "water"];

export interface WallpaperHost {
  state: GameState;
  /** nothing wallpaper mode would interrupt is going on (a pet's-eye view, a pause, the store, an open sheet, a visit) */
  canEnter(): boolean;
  tool(): Tool;
  setTool(t: Tool): void;
  /** back to the plain front view: no swing round, no zoom */
  resetView(): void;
  /** a finger is on the tank */
  touching(): boolean;
  /** go to tank i, with the ripple rolling out from screen point `at` */
  goToTank(i: number, at: { x: number; y: number }): void;
  storeOpen(): boolean;
  openTank(): void;
  /** what needs the player right now (only asked while in wallpaper mode) */
  alerts(): WallAlerts;
}

/** started from another screen (Watch mode), which the player gets back when they leave: `full` if it was in full screen */
export interface WallpaperFrom { full: boolean; back(): void }

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: (o?: FullscreenOptions) => void };
const fsElement = () => document.fullscreenElement ?? (document as FsDoc).webkitFullscreenElement ?? null;

export class Wallpaper {
  private on = false;
  private prevTool: Tool = "look";
  /** waiting for the finger to lift so full screen can be requested */
  private fsPending = false;
  /** full screen was turned on by wallpaper mode, so leaving one leaves the other */
  private ownsFs = false;
  /** where it was started from, when that isn't the plain tank */
  private from: WallpaperFrom | null = null;
  private activeUntil = 0;
  private switchAt = 0;
  private hintTimer = 0;
  private readonly hint = $("wallHint");
  private clockTimer = 0;
  private readonly alertEls = new Map<WallAlertId, HTMLButtonElement>();
  private readonly alertOn = new Set<WallAlertId>();
  private alertTimer = 0;
  private wakeLock: WakeLockSentinel | null = null;
  private wakeAsking = false;

  constructor(private readonly view: HTMLElement, private readonly screenRipple: ScreenRipple, private readonly host: WallpaperHost) {
    const wallAlerts = $("wallAlerts");
    for (const id of WALL_ORDER) {
      const d = WALL_ALERTS[id];
      const b = document.createElement("button");
      b.className = "wall-alert hidden";
      b.dataset.alert = id;
      b.style.setProperty("--c", d.color);
      b.setAttribute("aria-label", `${d.label}: tap to leave wallpaper mode`);
      b.innerHTML = d.html;
      b.addEventListener("pointerdown", (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
        if (!this.on) return;
        const r = b.getBoundingClientRect();
        this.from = null; // to where the problem can be fixed, not back to Watch mode
        this.exit(r.left + r.width / 2, r.top + r.height / 2);
        d.act(host);
      });
      wallAlerts.appendChild(b);
      this.alertEls.set(id, b);
    }
    // keep the screen awake while it's a wallpaper: the browser drops the lock whenever the page is hidden, so it's
    // asked for again when the page comes back
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) void this.holdWake();
    });
    const onFullscreenChange = () => {
      if (fsElement()) {
        if (this.on) this.ownsFs = true;
      } else if (this.on && this.ownsFs) {
        this.ownsFs = false; // the player left full screen (Esc, a swipe, the back button): leave wallpaper mode too
        this.exit();
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
  }

  /** in wallpaper mode now */
  get active() {
    return this.on;
  }

  /** something happened in wallpaper mode: full frame rate for a while */
  poke() {
    this.activeUntil = performance.now() + WALL_ACTIVE_MS;
  }

  /** the battery saver's 30 fps applies to this frame: wallpaper mode, nobody touching it, nothing going on */
  idleCapped(now: number) {
    return this.on && !this.host.touching() && now > this.activeUntil && !this.screenRipple.active && !document.hidden;
  }

  /** a finger lifted: the "user gesture" a browser needs before it allows full screen (on touch screens the hold itself
   *  doesn't count), so wallpaper mode asks for it here */
  fingerUp() {
    if (this.fsPending) this.requestFullscreen();
  }

  /** go to the next (1) or previous (-1) tank, wrapping round, with a ripple instead of the bubbles */
  stepTank(dir: 1 | -1, x?: number, y?: number) {
    const { state } = this.host;
    const n = state.tanks.length;
    const now = performance.now();
    if (!this.on || n < 2 || now - this.switchAt < 700) return;
    this.switchAt = now;
    this.poke();
    const i = (state.active + dir + n) % n;
    this.host.goToTank(i, x === undefined ? { x: dir > 0 ? appSize.w * 0.85 : appSize.w * 0.15, y: appSize.h / 2 } : { x, y: y ?? appSize.h / 2 });
    haptics.buzz("tap");
    // name the tank for a moment, in the hint pill
    this.showHint(`${state.tanks[state.active].name} · ${state.active + 1} of ${n}`, 1800);
  }

  /** the ripple that rolls across the screen as wallpaper mode starts or ends (or the tank changes in it) */
  ripple(x: number | undefined, y: number | undefined, entering: boolean) {
    if (prefs.reducedMotion) return;
    this.screenRipple.play(x ?? appSize.w / 2, y ?? appSize.h / 2, appSize.w, appSize.h, entering);
  }

  enter(x?: number, y?: number, from?: WallpaperFrom) {
    if (this.on || !this.host.canEnter()) return;
    this.on = true;
    this.from = from ?? null;
    this.ownsFs = !!from?.full;
    this.prevTool = this.host.tool();
    this.host.setTool("clean");
    this.host.resetView();
    document.documentElement.classList.add("wallpaper");
    this.drawClock();
    this.clockTimer = window.setInterval(() => this.drawClock(), 1000);
    this.ripple(x, y, true);
    sound.wallEnter();
    haptics.buzz("tap");
    this.fsPending = true;
    if (x === undefined) this.requestFullscreen(); // from a key press, which already counts as a gesture
    void this.holdWake();
    this.alertTimer = 0;
    this.showHint(this.host.state.tanks.length > 1 ? "Hold to leave · swipe the bottom or A/D for other tanks" : "Hold the tank to leave wallpaper mode", 3200);
  }

  exit(x?: number, y?: number) {
    if (!this.on) return;
    this.on = false;
    this.fsPending = false;
    const { from } = this;
    this.from = null;
    clearInterval(this.clockTimer);
    this.dropWake();
    this.view.classList.remove("wall-touch");
    clearTimeout(this.hintTimer);
    this.hint.classList.remove("show");
    document.documentElement.classList.remove("wallpaper");
    this.host.setTool(this.prevTool);
    this.ripple(x, y, false);
    sound.wallExit();
    haptics.buzz("tap");
    if (this.ownsFs && fsElement() && !from?.full) {
      const d = document as FsDoc;
      try {
        if (d.exitFullscreen) void d.exitFullscreen().catch(() => {});
        else d.webkitExitFullscreen?.();
      } catch { /* already out */ }
    }
    this.ownsFs = false;
    from?.back();
  }

  /** the alert markers, checked four times a second (`dt`: this frame's seconds) */
  updateAlerts(dt: number) {
    if (!this.on || this.host.storeOpen()) {
      if (this.alertOn.size) {
        for (const b of this.alertEls.values()) b.classList.add("hidden");
        this.alertOn.clear();
      }
      return;
    }
    this.alertTimer -= dt;
    if (this.alertTimer > 0) return;
    this.alertTimer = 0.25;
    const now = this.host.alerts();
    let fresh = false;
    for (const id of WALL_ORDER) {
      const v = now[id] ?? false;
      const b = this.alertEls.get(id)!;
      if (v && !this.alertOn.has(id)) {
        this.alertOn.add(id);
        fresh = true;
      } else if (!v) this.alertOn.delete(id);
      b.classList.toggle("hidden", !v);
      b.classList.toggle("urgent", v === "urgent");
    }
    if (fresh) {
      sound.notify();
      haptics.buzz("tap");
    }
  }

  private showHint(text: string, ms: number) {
    clearTimeout(this.hintTimer);
    this.hint.textContent = text;
    this.hint.classList.add("show");
    this.hintTimer = window.setTimeout(() => this.hint.classList.remove("show"), ms);
  }

  /** the wallpaper clock: the device's real time and date (Settings shows, hides and places it) */
  private drawClock() {
    const now = new Date();
    // "9:05 PM": the digits big, AM/PM small beside them
    const [digits, half] = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).split(/\s/);
    const small = document.createElement("small");
    small.textContent = half;
    $("wallTime").replaceChildren(digits, small);
    $("wallDate").textContent = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  }

  private requestFullscreen() {
    this.fsPending = false;
    if (!this.on || fsElement()) return; // already full screen (or the installed app, which has no browser bar)
    const el = document.documentElement as FsEl;
    try {
      if (el.requestFullscreen) void el.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
      else el.webkitRequestFullscreen?.();
    } catch { /* not allowed here: wallpaper mode still hides the HUD */ }
  }

  /** keep the screen awake (the Screen Wake Lock API) */
  private async holdWake() {
    if (!this.on || this.wakeLock || this.wakeAsking || document.hidden || !("wakeLock" in navigator)) return;
    this.wakeAsking = true;
    try {
      const lock = await navigator.wakeLock.request("screen");
      if (!this.on) void lock.release().catch(() => {}); // left while the request was in flight
      else {
        this.wakeLock = lock;
        lock.addEventListener("release", () => { if (this.wakeLock === lock) this.wakeLock = null; });
      }
    } catch { /* not allowed (low battery, no permission): the screen just sleeps as usual */ }
    this.wakeAsking = false;
  }

  private dropWake() {
    const lock = this.wakeLock;
    this.wakeLock = null;
    if (lock) void lock.release().catch(() => {});
  }
}
