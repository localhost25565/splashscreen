// Heads-up display: money, environment gauges, toasts, floating "+$" text, showing and hiding Play mode's layer.
import { prefs } from "#prefs";
import { sound } from "#audio";
import { Camera, Vector3 } from "three";
import { icon, type IconName } from "./icons";
import { roll } from "./rolling";
import type { Inbox, InboxGo, InboxWhere } from "./inbox";

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Size of the game area in CSS px. Use this, not window.innerWidth/innerHeight (see fitApp). */
export const appSize = { w: window.innerWidth, h: window.innerHeight };

/**
 * Size #app to the viewport the page really has. iOS home-screen apps can report a viewport that is short
 * by the status-bar height right after launch and correct it a moment later, so measure again a few times.
 * (An earlier version stretched #app to the full screen height there, but iOS clips fixed content to the
 * real viewport, which cut the bottom toolbar in half, so we only ever use the real size now.)
 */
export function fitApp() {
  const vv = window.visualViewport;
  const w = Math.round(vv?.width ?? window.innerWidth);
  const h = Math.round(Math.max(vv?.height ?? 0, window.innerHeight));
  appSize.w = sizeWin ? sizeWin.innerWidth : w;
  appSize.h = sizeWin ? sizeWin.innerHeight : h;
  document.documentElement.style.setProperty("--app-h", h + "px");
}

/** the window the tank is drawn in when it isn't this one (picture-in-picture): appSize follows that window instead */
let sizeWin: Window | null = null;
export function sizeFrom(win: Window | null) {
  sizeWin = win;
  fitApp();
}

/** keep the app sized to the viewport as it settles or changes (rotation, returning to the app) */
export function watchViewport(onChange: () => void) {
  let last = "";
  const run = () => {
    fitApp();
    const key = appSize.w + "x" + appSize.h;
    if (key !== last) {
      last = key;
      onChange();
    }
  };
  window.visualViewport?.addEventListener("resize", run);
  window.addEventListener("orientationchange", () => setTimeout(run, 150));
  window.addEventListener("pageshow", run);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && run());
  for (const ms of [100, 400, 1000, 2500]) setTimeout(run, ms);
}

export const fmtMoney = (cents: number) => (cents / 100).toFixed(2);
/** "1 Inhabitant", "3 Inhabitants": how many pets a tank has, wherever that is counted (a line never breaks between the two) */
export const inhabitants = (n: number) => `${n}\u00a0${n === 1 ? "Inhabitant" : "Inhabitants"}`;

export type GaugeLevel = "ok" | "warn" | "bad";
interface Gauge {
  el: HTMLElement;
  bar: HTMLElement;
  val: HTMLElement;
  last: string;
  lastLvl: GaugeLevel;
  /** toast shown when this gauge slips into trouble */
  warning: string;
  lastWarn: number;
}

/** a label over the tank: its place (el), what is written on it, and the timer that ends it */
interface Floater { el: HTMLElement; label: HTMLElement; timer: number }

const _v = new Vector3();

export class Hud {
  private gauges = new Map<string, Gauge>();
  private floaters = $("floaters");
  /** the label that is counting up while you clean */
  private tally: { f: Floater; cents: number } | null = null;
  private toasts = $("toasts");
  private lastCents = -1;
  /** where notify() keeps its messages, and the tank on screen to file them under (set by main) */
  inbox: Inbox | null = null;
  where: () => InboxWhere | null = () => null;
  /** hears the tank's news as it is kept: the field journal writes it down (set by main) */
  onNews: ((msg: string, pet?: number) => void) | null = null;

  constructor() {
    const g = $("gauges");
    const defs: [string, IconName, string, string][] = [
      ["clean", "sparkle", "Cleanliness", "The water is getting dirty. Wipe the glass with the Sponge and Vacuum up the poop!"],
      ["o2", "bubbles", "Oxygen", "Oxygen is running low. Add plants or an air bubbler."],
      ["temp", "temp", "Temperature", "The water temperature isn't right for your fish."],
      ["humid", "bubbles", "Humidity", "The air is too dry for what lives on land. Put the lid on, run a Mister or Fogger, or add water and plants."],
      ["air", "sprout", "Fresh Air", "The air is getting stale for what lives on land. Add plants to freshen it."],
      ["pop", "fish", "Population", "The tank is overcrowded. Add plants or a filter, or sell a fish."],
      ["food", "feed", "Fullness", "Your fish are getting hungry. Time to feed them!"],
      ["mood", "heart", "Happiness", "Your fish are unhappy. Check the Habitat panel for what they need."],
      ["salt", "salt", "Salinity", "The salinity isn't right for your pets. Check Habitat → Water."],
    ];
    for (const [key, ic, title, warning] of defs) {
      const el = document.createElement("div");
      el.className = "gauge";
      el.dataset.key = key; // (some show on Inhabitants and some on Water: CSS)
      el.dataset.label = title; // shown above the bar in the Habitat panel (CSS)
      el.setAttribute("aria-label", title);
      el.innerHTML = `<i>${icon(ic)}</i><div class="bar"><u></u></div><span></span>`;
      g.appendChild(el);
      this.gauges.set(key, { el, bar: el.querySelector("u")!, val: el.querySelector("span")!, last: "", lastLvl: "ok", warning, lastWarn: -1e9 });
    }
  }

  /** show or hide a gauge (salinity only shows for a tank with salt in it, or saltwater pets) */
  showGauge(key: string, on: boolean) {
    const g = this.gauges.get(key)!;
    if (g.el.hidden === !on) return;
    g.el.hidden = !on;
    if (!on) {
      // hidden gauges raise no alarms: start from calm when it shows again
      g.lastLvl = "ok";
      g.el.classList.remove("warn", "bad");
    }
  }

  setGauge(key: string, frac: number, text: string, lvl: GaugeLevel) {
    const g = this.gauges.get(key)!;
    if (g.last !== text) {
      roll(g.val, text);
      const pct = Math.round(Math.max(0, Math.min(1, frac)) * 100);
      g.bar.style.width = pct + "%";
      g.el.style.setProperty("--p", String(pct)); // (for the dials on Water)
      g.last = text;
    }
    if (g.lastLvl !== lvl) {
      g.el.classList.toggle("warn", lvl === "warn");
      g.el.classList.toggle("bad", lvl === "bad");
      g.lastLvl = lvl;
      // trouble starts: say so with a toast (at most once every 90 s per gauge)
      const now = performance.now();
      if (lvl !== "ok" && now - g.lastWarn > 90000) {
        g.lastWarn = now;
        this.notify(g.warning, lvl === "bad" ? "warning" : "worried", { chore: true });
      }
    }
  }

  setMoney(cents: number) {
    if (cents === this.lastCents) return;
    roll($("shopMoney"), fmtMoney(cents), cents > this.lastCents);
    this.lastCents = cents;
  }

  /** An important message: the toast, plus a copy in the inbox to read again later (deaths, sickness, escapes, babies,
   *  sales and gifts). `anyTank` for news that isn't about the tank on screen (friends, money); `go` puts a button on it;
   *  `chore` is a reminder to do something, which the field journal leaves out. */
  notify(msg: string, ic: IconName = "fish", opts: { anyTank?: boolean; go?: InboxGo; chore?: boolean } = {}) {
    if (!this.toast(msg, ic)) return;
    this.keep(msg, ic, opts);
    if (!opts.anyTank && !opts.chore && typeof opts.go !== "string") this.onNews?.(msg, opts.go?.pet);
  }
  /** into the inbox without a toast (something else on screen already says it, like the wallpaper alerts) */
  keep(msg: string, ic: IconName = "fish", opts: { anyTank?: boolean; go?: InboxGo } = {}) {
    this.inbox?.add(msg, ic, opts.anyTank ? null : this.where(), opts.go);
  }

  private toastAt = new Map<string, number>();
  /** A notification banner: drops in from the top like a phone notification, newest on top (max 3).
   *  Tap it or flick it up to dismiss; it leaves on its own after a few seconds. Quick feedback only: anything the
   *  player shouldn't miss goes through notify(). False when it was skipped as a repeat. */
  toast(msg: string, ic: IconName = "fish"): boolean {
    // the same message again within 3 s is spam (held key, mashed button): ignore it
    const now = performance.now();
    if (now - (this.toastAt.get(msg) ?? -1e9) < 3000) return false;
    // (only recent messages matter for skipping repeats: forget the rest, so a long session doesn't keep every one)
    if (this.toastAt.size > 50) for (const [m, t] of this.toastAt) if (now - t >= 3000) this.toastAt.delete(m);
    this.toastAt.set(msg, now);
    sound.notify();
    const n = document.createElement("div");
    n.className = "toast";
    n.innerHTML = `<div class="toast-ic">${icon(ic)}</div><div class="toast-txt"><p></p></div>`;
    n.querySelector("p")!.textContent = msg;
    // tint the icon tile with the icon's own color
    const tone = /--tone:([^;"]+)/.exec(icon(ic))?.[1];
    if (tone) n.style.setProperty("--tone", tone);
    this.toasts.prepend(n);
    while (this.toasts.children.length > 3) this.toasts.lastElementChild!.remove();

    let gone = false;
    const dismiss = () => {
      if (gone) return;
      gone = true;
      n.style.transition = "transform 0.22s ease-in, opacity 0.22s ease-in";
      n.style.transform = "translateY(-120%)";
      n.style.opacity = "0";
      setTimeout(() => n.remove(), 230);
    };
    let timer = setTimeout(dismiss, 4200);
    // drag up to dismiss (down just stretches a little); a plain tap dismisses too
    let pid = -1, y0 = 0, dy = 0;
    n.addEventListener("pointerdown", (e) => {
      pid = e.pointerId;
      y0 = e.clientY;
      dy = 0;
      clearTimeout(timer);
      n.setPointerCapture(pid);
      n.style.transition = "none";
    });
    n.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pid) return;
      dy = e.clientY - y0;
      n.style.transform = `translateY(${dy < 0 ? dy : dy * 0.25}px)`;
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      pid = -1;
      if (dy < -25 || Math.abs(dy) < 6) return dismiss();
      n.style.transition = "transform 0.4s var(--spring-snappy)"; // let go: it springs back into place
      n.style.transform = "";
      timer = setTimeout(dismiss, 2500);
    };
    n.addEventListener("pointerup", end);
    n.addEventListener("pointercancel", end);
    return true;
  }

  /** A small glass label ("5.2 mm pearl!") that comes up at a world position (or screen point), stays a moment and lifts away. */
  floatAt(text: string, world: Vector3 | null, camera: Camera, sx = 0, sy = 0) {
    if (world) {
      _v.copy(world).project(camera);
      if (_v.z > 1) return null;
      sx = (_v.x * 0.5 + 0.5) * appSize.w;
      sy = (-_v.y * 0.5 + 0.5) * appSize.h;
    }
    const el = document.createElement("div");
    el.className = "floater";
    const label = document.createElement("span");
    label.textContent = text;
    el.appendChild(label);
    this.floaters.appendChild(el);
    const f: Floater = { el, label, timer: 0 };
    this.placeFloater(f, sx, sy);
    this.holdFloater(f);
    if (this.floaters.children.length > 24) this.floaters.firstChild!.remove();
    return f;
  }

  /** Money earned: "+$0.20" where it was earned, and the balance glows. With `tally` (cleaning, which pays a few cents at a
   *  time) one label keeps count and follows the hand, instead of a new one for every payment. */
  earned(cents: number, world: Vector3 | null, camera: Camera, sx = 0, sy = 0, tally = false) {
    const run = this.tally;
    if (tally && run?.f.el.isConnected && !run.f.el.classList.contains("gone")) {
      run.cents += cents;
      roll(run.f.label, `+$${fmtMoney(run.cents)}`);
      this.placeFloater(run.f, sx, sy);
      this.holdFloater(run.f);
    } else {
      const f = this.floatAt(`+$${fmtMoney(cents)}`, world, camera, sx, sy);
      if (tally && f) this.tally = { f, cents };
    }
    if (prefs.reducedMotion) return;
    $("viewShop").querySelector("b")!.animate([{ color: "#ffe0a6", textShadow: "0 0 14px rgba(219, 153, 66, 0.9)" }, {}], { duration: 900, easing: "ease-out" });
  }

  /** above the point, and never off the screen */
  private placeFloater(f: Floater, sx: number, sy: number) {
    const x = Math.max(48, Math.min(appSize.w - 48, sx)), y = Math.max(28, sy - 30);
    f.el.style.transform = `translate(${x}px, ${y}px)`;
  }

  /** (another) moment on screen, then it goes */
  private holdFloater(f: Floater) {
    clearTimeout(f.timer);
    f.timer = window.setTimeout(() => {
      f.el.classList.add("gone");
      setTimeout(() => f.el.remove(), 350);
    }, 1100);
  }

  show3D(on: boolean) {
    $("hudPlay").classList.toggle("hidden", !on);
  }
}
