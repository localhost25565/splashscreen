// Heads-up display: money, environment gauges, toasts, floating "+$" text, 2D/3D layer switching.
import { prefs } from "#prefs";
import { sound } from "#audio";
import { Camera, Vector3 } from "three";
import { icon, iconText, type IconName } from "./icons";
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

/** The allowance pill: exact up to 999.99, then short (1k, 1.5k, 12.3k, 150k, 1.25M), never wider than "999.99".
 *  Rounds down, so it never shows more than you have. */
export function fmtMoneyShort(cents: number) {
  const v = Math.max(0, cents) / 100;
  if (v < 1000) return v.toFixed(2);
  const short = (n: number, unit: string) => {
    const d = n < 10 ? 2 : n < 100 ? 1 : 0;
    const f = 10 ** d;
    return String(Math.floor(n * f) / f) + unit; // 1.5k, not 1.50k
  };
  return v < 1e6 ? short(v / 1e3, "k") : v < 1e9 ? short(v / 1e6, "M") : short(v / 1e9, "B");
}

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

const _v = new Vector3();

export class Hud {
  private gauges = new Map<string, Gauge>();
  private moneyEl = $("moneyVal");
  private moneyPill = $("money");
  private floaters = $("floaters");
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
      ["clean", "sparkle", "Cleanliness", "The water is getting dirty. Scrub the glass and pick up poop!"],
      ["o2", "bubbles", "Oxygen", "Oxygen is running low. Add plants or an air bubbler."],
      ["temp", "temp", "Temperature", "The water temperature isn't right for your fish."],
      ["pop", "fish", "Population", "The tank is overcrowded. Add plants or a filter, or sell a fish."],
      ["food", "feed", "Fullness", "Your fish are getting hungry. Time to feed them!"],
      ["mood", "heart", "Happiness", "Your fish are unhappy. Check the Tank panel for what they need."],
      ["salt", "salt", "Salinity", "The salinity isn't right for your pets. Check Tank → Water."],
    ];
    for (const [key, ic, title, warning] of defs) {
      const el = document.createElement("div");
      el.className = "gauge";
      el.dataset.key = key; // (Watch mode shows some on Inhabitants and some on Water: CSS)
      el.dataset.label = title; // shown above the bar in the Tank panel (CSS)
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
      g.el.style.setProperty("--p", String(pct)); // (for the dials on Water in Watch mode)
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
    if (cents !== this.lastCents) {
      if (cents > this.lastCents && this.lastCents >= 0) {
        this.moneyPill.classList.remove("bump");
        void this.moneyPill.offsetWidth;
        this.moneyPill.classList.add("bump");
      }
      roll(this.moneyEl, fmtMoneyShort(cents), cents > this.lastCents);
      this.moneyPill.setAttribute("aria-label", "Allowance: $" + fmtMoney(cents) + ". Open the Shop");
      roll($("shopMoney"), fmtMoney(cents), cents > this.lastCents);
      this.lastCents = cents;
    }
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

  /** Floating "+$0.20" at a world position (or screen point). */
  /** set while the home tank is simulated off screen (Pet Store open): its "+$" pop-ups aren't drawn over the store */
  offstage = false;
  /** drop any "+$" still floating (the screen is switching to the store) */
  clearFloaters() {
    this.floaters.replaceChildren();
  }

  floatAt(text: string, world: Vector3 | null, camera: Camera, sx = 0, sy = 0, color?: string) {
    if (this.offstage) return;
    if (world) {
      _v.copy(world).project(camera);
      if (_v.z > 1) return;
      sx = (_v.x * 0.5 + 0.5) * appSize.w;
      sy = (-_v.y * 0.5 + 0.5) * appSize.h;
    }
    const el = document.createElement("div");
    el.className = "floater";
    el.textContent = text;
    if (color) el.style.color = color;
    this.floaters.appendChild(el);
    // reduced motion: the +$ fades in and out where it is instead of popping and floating up
    const still = `translate(${sx}px, ${sy - 20}px) translate(-50%, -50%)`;
    const anim = el.animate(
      prefs.reducedMotion
        ? [{ transform: still, opacity: 0 }, { transform: still, opacity: 1, offset: 0.2 }, { transform: still, opacity: 0 }]
        : [
        { transform: `translate(${sx}px, ${sy}px) translate(-50%, -50%) scale(0.7)`, opacity: 0 },
        { transform: `translate(${sx}px, ${sy - 20}px) translate(-50%, -50%) scale(1.1)`, opacity: 1, offset: 0.2 },
        { transform: `translate(${sx}px, ${sy - 70}px) translate(-50%, -50%) scale(1)`, opacity: 0 },
          ],
      { duration: 1200, easing: "ease-out" },
    );
    anim.onfinish = () => el.remove();
    if (this.floaters.children.length > 24) this.floaters.firstChild!.remove();
  }

  show3D(on: boolean) {
    $("hud2d").classList.toggle("hidden", on);
    $("hud3d").classList.toggle("hidden", !on);
  }

  private lastHint = "";
  hint(text: string, ic?: IconName) {
    const key = (ic ?? "") + "|" + text;
    if (this.lastHint === key) return;
    this.lastHint = key;
    $("hint").innerHTML = iconText(ic, text);
  }
}
