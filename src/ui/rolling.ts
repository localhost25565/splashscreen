// Numbers that change on screen roll to their new value: only the digits that differ move, up when the number grows and
// down when it falls, while the rest stands still. It is plain text again as soon as it has settled, so nothing is left
// on the page between changes. With Reduce Motion on, or out of sight, the new number is simply there.
import { prefs } from "#prefs";

/** how long a digit takes (ms; the same time as the roll… animations in styles.css). Shorter than a minute of the game's clock */
const TIME = 380;
const running = new WeakMap<HTMLElement, { box: HTMLElement; next: string | null; up?: boolean }>();

const isDigit = (c: string) => c >= "0" && c <= "9";
/** the first number in a text, to know which way it went */
const value = (t: string) => parseFloat(/-?\d[\d.]*/.exec(t)?.[0] ?? "0");

/** Put a text with a number in it on the page, rolling from what is there now. `up`: which way it goes, when the number
 *  itself doesn't tell (a clock always goes up, also from 12:59 to 1:00). */
export function roll(el: HTMLElement, text: string, up?: boolean) {
  const run = running.get(el);
  // still rolling: it goes on to the newest value from there
  if (run && run.box.parentElement === el) return void ((run.next = text), (run.up = up));
  const was = el.textContent ?? "";
  if (was === text) return;
  const box = /\d/.test(was) && !prefs.reducedMotion && !document.hidden && el.offsetParent ? digits(was, text) : null;
  if (!box) return void (el.textContent = text);
  box.classList.toggle("down", !(up ?? value(text) >= value(was)));
  el.replaceChildren(box);
  const state = { box, next: null as string | null, up };
  running.set(el, state);
  setTimeout(() => {
    running.delete(el);
    if (box.parentElement !== el) return; // (something else was written there meanwhile)
    el.textContent = text;
    if (state.next !== null) roll(el, state.next, state.up);
  }, TIME);
}

/** the new text, each changed digit with the old one under it (lined up from the end, so "9:59 AM" meets "10:00 AM");
 *  null when it is the words that changed */
function digits(was: string, text: string): HTMLElement | null {
  const a = [...was], b = [...text], n = Math.max(a.length, b.length);
  const box = document.createElement("roll-box");
  let still = "", words = 0;
  const settle = () => {
    if (still) box.append(still);
    still = "";
  };
  for (let i = 0; i < n; i++) {
    const old = a[i - (n - a.length)], now = b[i - (n - b.length)];
    if (old === now) {
      still += now;
      continue;
    }
    if (!/[\d.,:]/.test(old ?? now) || !/[\d.,:]/.test(now ?? old)) if (++words > 1) return null;
    settle();
    const cell = document.createElement("roll-digit");
    if (old !== undefined) cell.dataset.old = old;
    if (now !== undefined) cell.appendChild(document.createElement("roll-new")).textContent = now;
    // a digit more or less than before: the text makes room for it, or closes up
    if (old === undefined && isDigit(now)) cell.className = "grow";
    if (now === undefined) cell.className = "shrink";
    box.append(cell);
  }
  settle();
  return box;
}

/** a label that ends in a number ("Medicine: 3"), as HTML: `key` names the number for keepNumbers(). One piece, so a row
 *  that spaces out its parts keeps the two together */
export const counted = (label: string, key: string, n: number | string, unit = "") =>
  `<roll-text>${label} <roll-num data-roll="${key}">${Math.trunc(Number(n)) || 0}${unit}</roll-num></roll-text>`;

/** For a page that is built again when something on it changes: call this before, and what it returns once the new page
 *  is in. Everything marked `data-roll="name"` then moves on from what the old page showed: a number rolls, and a bar's
 *  fill (an <i>) grows or shrinks. */
export function keepNumbers(root: HTMLElement): () => void {
  const read = (el: HTMLElement) => (el.tagName === "I" ? el.style.width : el.textContent ?? "");
  const all = () => root.querySelectorAll<HTMLElement>("[data-roll]");
  const was = new Map<string, string>();
  for (const el of all()) was.set(el.dataset.roll!, read(el));
  return () => {
    for (const el of all()) {
      const old = was.get(el.dataset.roll!), now = read(el);
      if (old === undefined || old === now) continue;
      if (el.tagName === "I") {
        el.style.width = old;
        void el.offsetWidth; // (it has to be drawn at the old width once, or there is nothing to move from)
        el.style.width = now;
      } else {
        el.textContent = old;
        roll(el, now);
      }
    }
  };
}
