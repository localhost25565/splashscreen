// The Settings button, and the hidden debug mode behind it.
//
// Holding the button for 4 s toggles debug mode (the click after the hold is swallowed). While it's on, the button is
// red: a single tap still opens Settings, a double tap opens the debug panel. It survives reloads in this browser tab
// (handy while the dev server reloads on every edit) and is gone once the tab is closed.
import { sound } from "../audio";
import { haptics } from "../haptics";
import { $ } from "./hud";
import { icon } from "./icons";
import type { DebugHost, Panels } from "./panels";

const DEBUG_KEY = "splashscreen.debug";
/** how long the button is held to switch debug mode on or off */
const HOLD_MS = 4000;
/** how long a single tap waits for a second one (only in debug mode; otherwise Settings opens at once) */
const DOUBLE_TAP_MS = 280;

export interface SettingsButtonHost {
  /** the store or a pet's-eye view is up: the button does nothing */
  busy(): boolean;
  /** what the debug panel can do */
  debug: DebugHost;
  toast(msg: string): void;
}

export class SettingsButton {
  private debugMode = false;
  private holdTimer = 0;
  private heldOpen = false;
  private tapTimer = 0;
  private readonly btn = $("btnSettings");

  constructor(private readonly panels: Panels, private readonly host: SettingsButtonHost) {
    const btn = this.btn;
    btn.innerHTML = icon("gear");
    try { this.setDebugMode(sessionStorage.getItem(DEBUG_KEY) === "1"); } catch { /* private mode */ }
    btn.addEventListener("pointerdown", () => this.startHold());
    const cancelHold = () => clearTimeout(this.holdTimer);
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) btn.addEventListener(ev, cancelHold);
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
    btn.addEventListener("click", () => this.tap());
  }

  private setDebugMode(on: boolean) {
    this.debugMode = on;
    this.btn.classList.toggle("debug", on);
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
      if (this.debugMode) panels.openDebug(host.debug);
      else { panels.close(); host.toast("Debug mode off"); }
    }, HOLD_MS);
  }

  private tap() {
    const { panels, host } = this;
    if (this.heldOpen) { this.heldOpen = false; return; }
    if (host.busy()) return;
    sound.unlock();
    // a second tap on the button closes the sheet it opened
    if (panels.isShown("settingsPanel")) return panels.close("settingsPanel");
    if (!this.debugMode) return panels.openSettings();
    if (this.tapTimer) {
      // second tap in time: the debug panel
      clearTimeout(this.tapTimer);
      this.tapTimer = 0;
      panels.openDebug(host.debug);
    } else this.tapTimer = window.setTimeout(() => { this.tapTimer = 0; panels.openSettings(); }, DOUBLE_TAP_MS);
  }
}
