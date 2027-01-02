// The tools in the Actions menu: Feed / Decorate / Landscape, and the ones you hold in the tank on its Tools page (Sponge,
// Vacuum, Scissors, and Net once bought). They are toggles (tap one to switch it on, tap it again to switch it off; with none on, the
// game is in "look" mode). With Feed the food chooser shows, and with a hand tool the row that swaps it for another.
import type { FoodType } from "#config";
import { $ } from "./hud";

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
    document.querySelectorAll<HTMLButtonElement>("[data-hand]").forEach((b) => b.addEventListener("click", () => this.ready(b.dataset.hand as Tool) && this.set(b.dataset.hand as Tool)));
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
      b.setAttribute("aria-pressed", String(b.dataset.hand === t));
    });
    $("vmToolsBtn").classList.toggle("active", HAND_TOOLS.includes(t));
    $("handChooser").classList.toggle("hidden", !HAND_TOOLS.includes(t));
    $("feedChooser").classList.toggle("hidden", t !== "feed");
    $("brush").classList.toggle("hidden", t !== "clean");
    $("undoBar").classList.toggle("hidden", t !== "move" && t !== "land" && t !== "cut");
    this.onSet(t);
  }

  /** switch `t` on, or off again (back to looking) when it already is */
  toggle(t: Tool) {
    if (!this.ready(t)) return;
    this.set(this.tool === t ? "look" : t);
  }
}
