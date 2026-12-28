// The Settings buttons (the game's and the Watch screen's, which work alike), and the hidden debug mode behind them.
//
// Holding either button for 4 s toggles debug mode (the click after the hold is swallowed). While it's on, the buttons are
// red: a single tap still opens Settings, a double tap (or the Ctrl key by itself) opens the debug panel. It survives reloads in this browser tab
// (handy while the dev server reloads on every edit) and is gone once the tab is closed.
import { sound } from "#audio";
import { haptics } from "#haptics";
import { $ } from "./hud";
import { icon } from "./icons";
import type { DebugPanel } from "./debugPanel";
import type { Panels } from "./panels";
import { popupOpen } from "./popups";

const DEBUG_KEY = "vivaria.debug";
/** how long the button is held to switch debug mode on or off */
const HOLD_MS = 4000;
/** how long a single tap waits for a second one (only in debug mode; otherwise Settings opens at once) */
const DOUBLE_TAP_MS = 280;

export interface SettingsButtonHost {
  /** the store or a pet's-eye view is up: the button does nothing */
  busy(): boolean;
  debug: DebugPanel;
  /** in someone else's tank: nothing in it may change */
  visiting(): boolean;
  toast(msg: string): void;
  /** a sheet is about to open: whatever is in its place goes away (Watch mode's journal and actions) */
  makeRoom(): void;
}

export class SettingsButton {
  private debugMode = false;
  private holdTimer = 0;
  private heldOpen = false;
  private tapTimer = 0;
  private readonly btns = [$("btnSettings"), $("watchSettings")];

  constructor(private readonly panels: Panels, private readonly host: SettingsButtonHost) {
    $("btnSettings").innerHTML = icon("gear");
    try { this.setDebugMode(sessionStorage.getItem(DEBUG_KEY) === "1"); } catch { /* private mode */ }
    const cancelHold = () => clearTimeout(this.holdTimer);
    for (const btn of this.btns) {
      btn.addEventListener("pointerdown", () => this.startHold());
      for (const ev of ["pointerup", "pointerleave", "pointercancel"]) btn.addEventListener(ev, cancelHold);
      btn.addEventListener("contextmenu", (e) => e.preventDefault());
      btn.addEventListener("click", () => this.tap());
    }
    this.ctrlKey();
  }

  /** debug mode: Ctrl pressed and let go by itself opens the debug panel, or closes it. (Not as part of Ctrl+C, a Ctrl+click
   *  or zooming with Ctrl and the wheel) */
  private ctrlKey() {
    let alone = false;
    const other = () => (alone = false);
    window.addEventListener("keydown", (e) => {
      if (e.key !== "Control") other();
      else if (!e.repeat) alone = !e.shiftKey && !e.altKey && !e.metaKey;
    }, true);
    window.addEventListener("keyup", (e) => {
      if (e.key !== "Control" || !alone) return;
      alone = false;
      if (!this.debugMode || this.host.busy() || popupOpen()) return;
      sound.click();
      if (this.host.debug.isOpen) this.host.debug.close();
      else this.openDebug();
    }, true);
    window.addEventListener("pointerdown", other, true);
    window.addEventListener("wheel", other, { capture: true, passive: true });
    window.addEventListener("blur", other);
  }

  private setDebugMode(on: boolean) {
    this.debugMode = on;
    for (const b of this.btns) b.classList.toggle("debug", on);
    try { if (on) sessionStorage.setItem(DEBUG_KEY, "1"); else sessionStorage.removeItem(DEBUG_KEY); } catch { /* private mode */ }
  }

  private startHold() {
    const { panels, host } = this;
    this.heldOpen = false;
    clearTimeout(this.holdTimer);
    this.holdTimer = window.setTimeout(() => {
      if (host.busy()) return;
      this.heldOpen = true;
      clearTimeout(this.tapTimer);
      this.tapTimer = 0;
      sound.unlock();
      haptics.buzz("tap");
      this.setDebugMode(!this.debugMode);
      if (this.debugMode) this.openDebug();
      else { panels.close(); host.toast("Debug mode off."); }
    }, HOLD_MS);
  }

  private openSettings() {
    this.host.makeRoom();
    this.panels.openSettings();
  }
  private openDebug() {
    if (this.host.visiting()) return this.host.toast("The debug panel only works in your own tanks.");
    this.host.makeRoom();
    this.host.debug.open();
  }

  private tap() {
    const { panels, host } = this;
    if (this.heldOpen) { this.heldOpen = false; return; }
    if (host.busy()) return;
    sound.unlock();
    // a second tap on the button closes the sheet it opened
    if (panels.isShown("settingsPanel")) return panels.close("settingsPanel");
    if (host.debug.isOpen) return host.debug.close();
    if (!this.debugMode) return this.openSettings();
    if (this.tapTimer) {
      // second tap in time: the debug panel
      clearTimeout(this.tapTimer);
      this.tapTimer = 0;
      this.openDebug();
    } else this.tapTimer = window.setTimeout(() => { this.tapTimer = 0; this.openSettings(); }, DOUBLE_TAP_MS);
  }
}
