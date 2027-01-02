// A button over the bar that says what is picked (the tool in hand, the food, what Landscape does), and the menu it opens to
// pick another. The rows are in index.html: an icon, a name with what it is for, and maybe a count (a <b>), which the button
// shows too: its own <b> is filled in by whoever counts.
import { $ } from "./hud";
import { icon, type IconName } from "./icons";

export class PickMenu {
  private readonly button: HTMLElement;
  private readonly list: HTMLElement;
  private readonly rows: HTMLButtonElement[];

  /** `id`: what the ids of its button and its menu start with ("hand": #handButton, #handMenu); `label`: what is picked
   *  ("Tool"); `onPick`: a row was pressed (show it with `show`) */
  constructor(id: string, private readonly label: string, onPick: (row: HTMLButtonElement) => void) {
    this.button = $(`${id}Button`);
    this.list = $(`${id}Menu`);
    this.rows = [...this.list.querySelectorAll<HTMLButtonElement>("button")];
    for (const b of this.rows) b.addEventListener("click", () => {
      this.open(false);
      onPick(b);
    });
    this.button.addEventListener("click", () => this.open(!this.isOpen));
    this.list.addEventListener("keydown", (e) => this.key(e));
    // a press anywhere else closes it; on the tank it does only that (the scissors would cut what is under it)
    window.addEventListener("pointerdown", (e) => {
      const at = e.target as Element;
      if (!this.isOpen || this.list.contains(at) || this.button.contains(at)) return;
      this.open(false);
      if (at.closest?.("#view")) e.stopPropagation();
    }, true);
  }

  /** this row is the one picked */
  show(row: HTMLElement | undefined) {
    for (const b of this.rows) {
      b.classList.toggle("active", b === row);
      b.setAttribute("aria-checked", String(b === row));
    }
    if (!row) return;
    const name = row.querySelector("span")!.firstChild!.textContent!.trim();
    this.button.innerHTML = `${icon(row.querySelector<HTMLElement>("i")!.dataset.icon as IconName)}<span>${name}</span>${row.querySelector(":scope > b") ? "<b></b>" : ""}${icon("caret", "caret")}`;
    this.button.setAttribute("aria-description", this.label);
  }

  private get isOpen() {
    return !this.list.classList.contains("hidden");
  }
  open(open: boolean) {
    if (open === this.isOpen) return;
    const back = !open && this.list.contains(document.activeElement);
    this.list.classList.toggle("hidden", !open);
    this.button.setAttribute("aria-expanded", String(open));
    if (open) this.rows.find((b) => b.classList.contains("active"))?.focus({ preventScroll: true });
    else if (back) this.button.focus({ preventScroll: true });
  }

  /** the arrows go through the open menu, and Escape closes only that */
  private key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const rows = this.rows.filter((b) => !b.classList.contains("hidden")), at = rows.indexOf(document.activeElement as HTMLButtonElement), n = rows.length;
    const to = { ArrowDown: (at + 1) % n, ArrowUp: (Math.max(at, 0) + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) rows[to].focus({ preventScroll: true });
    else if (e.key === "Escape") this.open(false);
    else {
      if (e.key === "Tab") this.open(false);
      // (Enter and Space press the row: the game has its own use for them)
      if (e.key === "Enter" || e.key === " ") e.stopPropagation();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  }
}
