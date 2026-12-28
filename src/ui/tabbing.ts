// Tab follows what is open. In the page the menus and panels of Watch mode come before or far from the button that opens
// them, so the browser's own order would pass them by: here an open one counts as coming right after its button, and the
// first Tab after it opens goes straight into it. A popup keeps Tab to itself until it is answered. Closing one from the
// keyboard gives focus back to its button (or to what was in focus before the popup).
// With nothing open, Tab is the browser's.
import { popupOpen } from "./popups";

interface Layer { el: HTMLElement; opener: HTMLElement | null; popup?: boolean }

const byId = (id: string) => document.getElementById(id);
const FOCUSABLE = "button, input, select, textarea, a[href], [tabindex]";

const shown = (e: HTMLElement) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
const inside = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) => e.tabIndex >= 0 && !(e as HTMLButtonElement).disabled && shown(e));

/** what was in focus when the popup came up */
let beforePopup: HTMLElement | null = null;

/** what is open right now, the topmost first */
function open(): Layer | null {
  if (popupOpen()) return { el: byId("confirmPopup")!, opener: beforePopup, popup: true };
  if (!document.documentElement.classList.contains("watching")) return null;
  const sheet = document.querySelector<HTMLElement>(".sheet:not(.hidden):not(.closing)");
  if (sheet) return { el: sheet, opener: byId(sheet.id === "settingsPanel" || sheet.id === "debugPanel" ? "watchSettings" : sheet.id === "shop" ? "watchShop" : "watchTank") };
  // (the tool line, with its foods, is opened from the actions)
  for (const [id, by] of [["watchActions", "watchActionsBtn"], ["watchTankMenu", "watchTank"], ["watchNotes", "watchNotesBtn"], ["watchTool", "watchActionsBtn"]]) {
    const el = byId(id)!;
    if (!el.hidden && shown(el)) return { el, opener: byId(by) };
  }
  return null;
}

export function followOpen() {
  /** the layer Tab was last in, and the place in the order it had got to (rows can be redrawn under it) */
  let last: HTMLElement | null = null;
  let at = -1;

  const tab = (e: KeyboardEvent) => {
    const layer = open();
    if (!layer) {
      last = null;
      return;
    }
    const items = inside(layer.el), step = e.shiftKey ? -1 : 1;
    if (!items.length) return;
    const fresh = layer.el !== last;
    last = layer.el;
    let order = items;
    if (!layer.popup) {
      order = inside(byId("watchHud")!).filter((x) => !layer.el.contains(x));
      order.splice(order.indexOf(layer.opener!) + 1, 0, ...items);
    }
    const focus = document.activeElement as HTMLElement | null;
    const here = order.indexOf(focus!);
    let to: number;
    if (here < 0 && !fresh && at >= 0) to = Math.min(at, order.length - 1) + step;
    else if (here < 0 || (fresh && !layer.el.contains(focus))) to = order.indexOf(items[step > 0 ? 0 : items.length - 1]);
    else to = here + step;
    if (layer.popup) to = (to + order.length) % order.length;
    else if (to < 0 || to >= order.length) {
      at = -1;
      return; // past the ends: on to the browser's own buttons
    }
    e.preventDefault();
    e.stopPropagation(); // (on the normal screen Tab opens the tank's panel)
    at = to;
    order[to].focus();
  };

  /** something is about to be done from the keyboard: if that closes what is open, focus goes back to its button */
  const mind = () => {
    const was = open(), focus = document.activeElement as HTMLElement | null;
    setTimeout(() => {
      const now = open();
      if (now?.popup && !was?.popup) beforePopup = focus;
      if (!was || now?.el === was.el || !was.el.contains(focus)) return;
      // (gone for good, not making way for another; a popup sits over what it goes back to)
      if ((!now || was.popup || now.el.id === "watchTool") && was.opener?.isConnected && shown(was.opener)) was.opener.focus({ preventScroll: true });
    });
  };

  window.addEventListener("keydown", (e) => {
    if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) tab(e);
    else if (e.key === "Escape") mind();
  }, true);
  window.addEventListener("click", (e) => { if (!e.detail) mind(); }, true); // (Enter or Space on a button)
}
