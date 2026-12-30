// The 2D toolbar: Feed / Clean / Move (and Net, once bought) are toggles (tap one to switch it on, tap it again to switch it off; with none on,
// the game is in "look" mode), and the food chooser that shows with Feed.
import type { FoodType } from "#config";
import { $ } from "./hud";

export type Tool = "look" | "feed" | "clean" | "move" | "net";

export class Toolbar {
  tool: Tool = "look";
  foodType: FoodType = "flake";

  /** `onSet` runs after every switch, with the new tool */
  constructor(private readonly onSet: (t: Tool) => void) {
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
    $("feedChooser").classList.toggle("hidden", t !== "feed");
    $("hud2d").classList.toggle("feeding", t === "feed");
    $("hud2d").classList.toggle("look-tool", t === "look");
    $("brush").classList.toggle("hidden", t !== "clean");
    $("hud2d").classList.toggle("moving", t === "move");
    this.onSet(t);
  }

  /** switch `t` on, or off again (back to looking) when it already is */
  toggle(t: Tool) {
    this.set(this.tool === t ? "look" : t);
  }
}
