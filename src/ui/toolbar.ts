// The tools in the Actions menu: Feed / Decorate / Landscape, and the ones you hold in the tank on its Tools page (Sponge,
// Vacuum, Scissors, and Net once bought). They are toggles (tap one to switch it on, tap it again to switch it off; with none on, the
// game is in "look" mode). With Feed the food chooser shows, and with a hand tool a button
// with its name, whose menu swaps it for another.
import type { FoodType } from "#config";
import { $ } from "./hud";
import { icon, type IconName } from "./icons";

export type Tool = "look" | "feed" | "clean" | "sponge" | "vac" | "net" | "cut" | "move" | "land";
/** the tools of the Tools page, held in the tank in 3D */
export const HAND_TOOLS: Tool[] = ["sponge", "vac", "net", "cut"];
/** it cleans under the pointer: the sponge takes algae, the vacuum waste, and "clean" (wallpaper mode's brush) both */
export const wipes = (t: Tool) => t === "clean" || t === "sponge" || t === "vac";

export class Toolbar {
  tool: Tool = "look";
  foodType: FoodType = "flake";

  /** `onSet` runs after every switch, with the new tool; `ready` says whether a tool can be used (it may do something else
   *  about it when not) */
  constructor(private readonly onSet: (t: Tool) => void, private readonly ready: (t: Tool) => boolean = () => true) {
    document.querySelectorAll<HTMLButtonElement>("[data-hand]").forEach((b) => b.addEventListener("click", () => {
      this.menu(false);
      if (b.dataset.hand !== this.tool && this.ready(b.dataset.hand as Tool)) this.set(b.dataset.hand as Tool);
    }));
    $("handButton").addEventListener("click", () => this.menu(!this.menuOpen));
    $("handChooser").addEventListener("keydown", (e) => this.menuKey(e));
    // a press anywhere else closes the menu; on the tank it does only that (the scissors would cut what is under it)
    window.addEventListener("pointerdown", (e) => {
      const at = e.target as Element;
      if (!this.menuOpen || at.closest?.("#handChooser")) return;
      this.menu(false);
      if (at.closest?.("#view")) e.stopPropagation();
    }, true);
    document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => b.addEventListener("click", () => this.toggle(b.dataset.tool as Tool)));
    document.querySelectorAll<HTMLButtonElement>("[data-food]").forEach((b) =>
      b.addEventListener("click", () => {
        this.foodType = b.dataset.food as FoodType;
        document.querySelectorAll<HTMLButtonElement>("[data-food]").forEach((x) => x.classList.toggle("active", x === b));
      }),
    );
  }

  set(t: Tool) {
    this.tool = t;
    document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => b.classList.toggle("active", b.dataset.tool === t));
    document.querySelectorAll<HTMLButtonElement>("[data-hand]").forEach((b) => {
      b.classList.toggle("active", b.dataset.hand === t);
      b.setAttribute("aria-checked", String(b.dataset.hand === t));
      if (b.dataset.hand !== t) return;
      const name = b.querySelector("span")!.firstChild!.textContent!.trim();
      $("handButton").innerHTML = `${icon(b.querySelector<HTMLElement>("i")!.dataset.icon as IconName)}<span>${name}</span>${icon("caret", "caret")}`;
      $("handButton").setAttribute("aria-label", `Tool: ${name}`);
    });
    this.menu(false);
    $("vmToolsBtn").classList.toggle("active", HAND_TOOLS.includes(t));
    $("handChooser").classList.toggle("hidden", !HAND_TOOLS.includes(t));
    $("feedChooser").classList.toggle("hidden", t !== "feed");
    $("brush").classList.toggle("hidden", t !== "clean");
    $("undoBar").classList.toggle("hidden", t !== "move" && t !== "land" && t !== "cut");
    this.onSet(t);
  }

  private get menuOpen() {
    return !$("handMenu").classList.contains("hidden");
  }
  private menu(open: boolean) {
    if (open === this.menuOpen) return;
    const back = !open && $("handMenu").contains(document.activeElement);
    $("handMenu").classList.toggle("hidden", !open);
    $("handButton").setAttribute("aria-expanded", String(open));
    if (open) document.querySelector<HTMLElement>("#handMenu .active")?.focus({ preventScroll: true });
    else if (back) $("handButton").focus({ preventScroll: true });
  }
  /** the arrows go through the open menu, and Escape closes only that */
  private menuKey(e: KeyboardEvent) {
    if (!this.menuOpen || e.ctrlKey || e.metaKey || e.altKey) return;
    const rows = [...document.querySelectorAll<HTMLElement>("[data-hand]")], at = rows.indexOf(document.activeElement as HTMLElement), n = rows.length;
    const to = { ArrowDown: (at + 1) % n, ArrowUp: (Math.max(at, 0) + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) rows[to].focus({ preventScroll: true });
    else if (e.key === "Escape") this.menu(false);
    else {
      if (e.key === "Tab") this.menu(false);
      // (Enter and Space press the row: the game has its own use for them)
      if (e.key === "Enter" || e.key === " ") e.stopPropagation();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  }

  /** switch `t` on, or off again (back to looking) when it already is */
  toggle(t: Tool) {
    if (!this.ready(t)) return;
    this.set(this.tool === t ? "look" : t);
  }
}
