// The tools in the Actions menu: Feed / Decorate / Landscape, and the ones you hold in the tank on its Tools page (Sponge,
// Vacuum, and the Net and Scissors once bought). They are toggles (tap one to switch it on, tap it again to switch it off; with none on, the
// game is in "look" mode). With Feed and with a hand tool, a button
// shows the food or the tool, whose menu swaps it for another (pickMenu.ts).
import type { FoodType } from "#config";
import { $ } from "./hud";
import { PickMenu } from "./pickMenu";

export type Tool = "look" | "feed" | "clean" | "sponge" | "vac" | "net" | "cut" | "move" | "land";
/** the tools of the Tools page, held in the tank in 3D */
export const HAND_TOOLS: Tool[] = ["sponge", "vac", "net", "cut"];
/** it cleans under the pointer: the sponge takes algae, the vacuum waste, and "clean" (wallpaper mode's brush) both */
export const wipes = (t: Tool) => t === "clean" || t === "sponge" || t === "vac";

export class Toolbar {
  tool: Tool = "look";
  foodType: FoodType = "flake";
  /** another food was picked */
  onFood = () => {};
  private readonly hands = new PickMenu("hand", "Tool", (b) => {
    if (b.dataset.hand !== this.tool && this.ready(b.dataset.hand as Tool)) this.set(b.dataset.hand as Tool);
  });
  private readonly foods = new PickMenu("food", "Food", (b) => {
    this.foodType = b.dataset.food as FoodType;
    this.foods.show(b);
    this.onFood();
  });

  /** `onSet` runs after every switch, with the new tool; `ready` says whether a tool can be used (it may do something else
   *  about it when not) */
  constructor(private readonly onSet: (t: Tool) => void, private readonly ready: (t: Tool) => boolean = () => true) {
    document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => b.addEventListener("click", () => this.toggle(b.dataset.tool as Tool)));
    this.foods.show(document.querySelector<HTMLElement>('[data-food="flake"]')!);
  }

  set(t: Tool) {
    this.tool = t;
    document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => b.classList.toggle("active", b.dataset.tool === t));
    this.hands.show(document.querySelector<HTMLElement>(`[data-hand="${t}"]`) ?? undefined);
    this.hands.open(false);
    this.foods.open(false);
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
