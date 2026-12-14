// Price tags over the pets that are up for sale in a tank you're visiting: each follows its pet as it swims, and
// tapping one offers to buy that pet. Just above the tank, under the HUD and every panel (like the "+$" pop-ups).
import { Box3, Vector3, type Camera } from "three";
import type { Pet } from "#entities/pets";
import { appSize } from "./hud";
import { iconText } from "./icons";

const _v = new Vector3();
const _box = new Box3();

export class SaleTags {
  private layer: HTMLDivElement;
  private tags = new Map<number, HTMLButtonElement>();

  /** `onTap`: a tag was tapped (the pet's id) */
  constructor(private onTap: (petId: number) => void) {
    this.layer = document.createElement("div");
    this.layer.id = "saleTags";
    this.layer.className = "layer";
    document.getElementById("floaters")!.after(this.layer);
  }

  /**
   * Every frame: `prices` maps the pets for sale to their price text (null or empty: no tags, e.g. at home or while
   * swimming as a pet). Pets that aren't swimming (dead, or out of view behind the camera) get none.
   */
  update(fish: readonly Pet[], camera: Camera, prices: ReadonlyMap<number, string> | null) {
    const seen = new Set<number>();
    if (prices?.size) {
      for (const f of fish) {
        const price = prices.get(f.id);
        if (price === undefined || f.dead) continue;
        // just over the top of it as it is posed now (tilted, nose up, big or tiny), above its middle
        _box.setFromObject(f.model.root);
        _v.set(f.pos.x, _box.max.y + 0.04, f.pos.z);
        _v.project(camera);
        if (_v.z > 1 || Math.abs(_v.x) > 1.2 || Math.abs(_v.y) > 1.2) continue;
        seen.add(f.id);
        let tag = this.tags.get(f.id);
        if (!tag) {
          tag = document.createElement("button");
          tag.className = "sale-tag";
          const id = f.id;
          tag.addEventListener("click", () => this.onTap(id));
          this.layer.appendChild(tag);
          this.tags.set(f.id, tag);
        }
        const html = iconText("money", price);
        if (tag.dataset.price !== price) {
          tag.dataset.price = price;
          tag.innerHTML = html;
        }
        const x = (_v.x * 0.5 + 0.5) * appSize.w, y = (-_v.y * 0.5 + 0.5) * appSize.h;
        tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      }
    }
    for (const [id, tag] of this.tags) {
      if (seen.has(id)) continue;
      tag.remove();
      this.tags.delete(id);
    }
  }
}
