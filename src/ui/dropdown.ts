// A dropdown in the game's own look, in place of the browser's <select>: a button showing what is picked, and a list
// (with group headings) that drops over the panel. Used by the debug panel.
// Focus stays on the button: arrows, Home, End and typing a name move through the open list, Enter or Space picks, and
// Escape closes it. A pick sends a bubbling "change" event, as a select does.
import { sound } from "#audio";
import { icon } from "./icons";

/** the list's options under their headings ("" shows no heading) */
export type DropGroups = Record<string, [id: string, name: string][]>;

const CHEV = `<svg class="ic chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 9.5l5.5 5.5 5.5-5.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
/** space kept between the list, its button and the edges of the screen (px) */
const GAP = 6;
const MAX_H = 320;
let made = 0;

export class Dropdown {
  readonly el = document.createElement("button");
  private readonly words = document.createElement("span");
  private readonly id = `drop${++made}`;
  private readonly options: { id: string; name: string }[] = [];
  private picked = 0;
  /** the open list, its rows, and the row the keys are on */
  private list: HTMLElement | null = null;
  private rows: HTMLElement[] = [];
  private at = 0;
  private typed = "";
  private typedAt = 0;
  private watch = 0;

  constructor(private readonly label: string, private readonly groups: DropGroups, value?: string) {
    for (const g of Object.values(groups)) for (const [id, name] of g) this.options.push({ id, name });
    const { el } = this;
    el.type = "button";
    el.className = "dbg-select drop";
    el.setAttribute("role", "combobox");
    el.setAttribute("aria-haspopup", "listbox");
    el.setAttribute("aria-expanded", "false");
    el.setAttribute("aria-controls", this.id);
    this.words.className = "cut";
    el.append(this.words);
    el.insertAdjacentHTML("beforeend", CHEV);
    this.value = value ?? this.options[0]?.id ?? "";
    el.addEventListener("click", () => {
      sound.click();
      if (this.list) this.close();
      else this.open();
    });
    el.addEventListener("keydown", (e) => this.key(e));
    el.addEventListener("keyup", (e) => { if (e.key === " " && this.spaced) { this.spaced = false; e.preventDefault(); } });
    el.addEventListener("blur", () => this.close());
  }
  /** Space picked a row: letting it go must not press the button again */
  private spaced = false;

  get value() {
    return this.options[this.picked]?.id ?? "";
  }
  set value(id: string) {
    this.picked = Math.max(0, this.options.findIndex((o) => o.id === id));
    const name = this.options[this.picked]?.name ?? "";
    this.words.textContent = name;
    this.el.setAttribute("aria-label", `${this.label}: ${name}`);
  }

  private open() {
    const list = document.createElement("div");
    list.className = "drop-list";
    list.id = this.id;
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", this.label);
    this.rows = [];
    for (const [title, items] of Object.entries(this.groups)) {
      if (!items.length) continue;
      const g = document.createElement("div");
      g.setAttribute("role", "group");
      if (title) {
        const h = document.createElement("small");
        h.textContent = title;
        g.setAttribute("aria-label", title);
        g.append(h);
      }
      for (const [, name] of items) {
        const i = this.rows.length, r = document.createElement("div");
        r.id = `${this.id}-${i}`;
        r.className = "drop-row";
        r.setAttribute("role", "option");
        r.setAttribute("aria-selected", String(i === this.picked));
        r.innerHTML = `<span></span>${i === this.picked ? icon("check") : ""}`;
        r.firstElementChild!.textContent = name;
        r.addEventListener("click", () => this.pick(i));
        r.addEventListener("pointermove", (e) => e.pointerType === "mouse" && this.at !== i && this.go(i, false));
        this.rows.push(r);
        g.append(r);
      }
      list.append(g);
    }
    list.addEventListener("mousedown", (e) => e.preventDefault()); // (focus stays on the button)
    this.list = list;
    document.getElementById("app")!.append(list);
    this.place();
    this.el.setAttribute("aria-expanded", "true");
    this.go(this.picked);
    window.addEventListener("pointerdown", this.outside, true);
    window.addEventListener("scroll", this.outside, true);
    window.addEventListener("resize", this.close);
    // (the panel can be redrawn or closed under it)
    this.watch = window.setInterval(() => { if (!this.el.isConnected || !this.el.getClientRects().length) this.close(); }, 200);
  }

  /** under the button, or over it where there is more room */
  private place() {
    const list = this.list!, app = document.getElementById("app")!.getBoundingClientRect(), b = this.el.getBoundingClientRect();
    const below = app.bottom - b.bottom - GAP * 2, above = b.top - app.top - GAP * 2;
    const want = Math.min(MAX_H, list.scrollHeight + 2), up = below < want && above > below;
    list.style.maxHeight = `${Math.min(MAX_H, up ? above : below)}px`;
    list.style.left = `${b.left - app.left}px`;
    list.style.width = `${b.width}px`;
    if (up) list.style.bottom = `${app.bottom - b.top + GAP}px`;
    else list.style.top = `${b.bottom - app.top + GAP}px`;
  }

  private readonly outside = (e: Event) => {
    const t = e.target as Node;
    if (!this.list?.contains(t) && !this.el.contains(t)) this.close();
  };

  private readonly close = () => {
    if (!this.list) return;
    clearInterval(this.watch);
    window.removeEventListener("pointerdown", this.outside, true);
    window.removeEventListener("scroll", this.outside, true);
    window.removeEventListener("resize", this.close);
    this.list.remove();
    this.list = null;
    this.rows = [];
    this.el.setAttribute("aria-expanded", "false");
    this.el.removeAttribute("aria-activedescendant");
  };

  private go(i: number, scroll = true) {
    this.rows[this.at]?.classList.remove("at");
    this.at = Math.min(this.rows.length - 1, Math.max(0, i));
    const r = this.rows[this.at];
    if (!r) return;
    r.classList.add("at");
    this.el.setAttribute("aria-activedescendant", r.id);
    if (!scroll) return;
    // (by hand: scrollIntoView would move the panel behind it too)
    const list = this.list!, box = list.getBoundingClientRect(), b = r.getBoundingClientRect();
    if (b.top < box.top + 30) list.scrollTop -= box.top + 30 - b.top; // (clear of the heading that stays at the top)
    else if (b.bottom > box.bottom - GAP) list.scrollTop += b.bottom - box.bottom + GAP;
  }

  private pick(i: number) {
    const { id } = this.options[i], changed = i !== this.picked;
    sound.click();
    this.close();
    if (!changed) return;
    this.value = id;
    this.el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  private key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!this.list) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      e.stopPropagation();
      return this.open();
    }
    if (e.key === "Tab") return this.close();
    e.stopPropagation(); // (the open list keeps the keys: none of them is a game shortcut, and Escape closes only the list)
    const to = { ArrowDown: this.at + 1, ArrowUp: this.at - 1, Home: 0, End: this.rows.length - 1, PageDown: this.at + 6, PageUp: this.at - 6 }[e.key];
    if (to !== undefined) this.go(to);
    else if (e.key === "Escape") this.close();
    else if (e.key === "Enter" || (e.key === " " && !this.typing())) {
      this.spaced = e.key === " ";
      this.pick(this.at);
    } else if (e.key.length === 1) this.find(e.key);
    else return;
    e.preventDefault();
  }

  /** a name is being typed: a space belongs to it */
  private typing() {
    return !!this.typed && performance.now() - this.typedAt < 700;
  }
  /** on to the option that starts with what was typed (the same letter again: the next one) */
  private find(k: string) {
    this.typed = (this.typing() ? this.typed : "") + k.toLowerCase();
    this.typedAt = performance.now();
    const again = [...this.typed].every((c) => c === this.typed[0]);
    const text = again ? this.typed[0] : this.typed, n = this.options.length;
    for (let j = again ? 1 : 0; j <= n; j++) {
      const i = (this.at + j) % n;
      if (this.options[i].name.toLowerCase().startsWith(text)) return this.go(i);
    }
  }
}
