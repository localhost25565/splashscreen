// Decorate, Bend: a round handle at the tip of each main branch of the selected driftwood. Drag one and the branch follows;
// the arrow keys nudge the handle in focus. Each pull is one step to undo. The bending itself: models/decor/bendWood.ts.
import { Plane, Raycaster, Vector2, Vector3 } from "three";
import { haptics } from "#haptics";
import { TANK, keepInTank } from "#config";
import type { Layout, PoseWas } from "#game/layout";
import type { Tank } from "#game/tank";
import { BENDABLE } from "#models/decor/bendWood";
import type { ItemSave } from "#save";
import { floorHeight } from "#scene/ground";
import type { Stage } from "#scene/stage";
import { $, appSize } from "./hud";

export interface BendHost {
  stage: Stage;
  tank: Tank;
  layout: Layout;
  save(): void;
}
/** how far an arrow key pulls a tip, in pixels */
const NUDGE = 14;

export class BendTool {
  private it: ItemSave | null = null;
  private readonly dots: HTMLButtonElement[] = [];
  private pull: { k: number; id: number; was: PoseWas; dx: number; dy: number } | null = null;
  private readonly ray = new Raycaster();
  private readonly ndc = new Vector2();
  private readonly plane = new Plane();
  private readonly look = new Vector3();
  private readonly to = new Vector3();
  private readonly p = new Vector3();

  constructor(private readonly host: BendHost) {
    $("bendItem").addEventListener("click", () => this.show(this.it ? null : this.selected));
  }

  private selected: ItemSave | null = null;
  /** another piece is selected (or none): its button shows if it can be bent, and the handles go */
  select(it: ItemSave | null) {
    const can = !!it && BENDABLE.has(it.id) && !it.up;
    $("bendItem").classList.toggle("hidden", !can);
    if (this.it !== it) this.show(null);
    this.selected = can ? it : null;
  }
  /** a branch is being pulled */
  get busy() {
    return !!this.pull;
  }

  private show(it: ItemSave | null) {
    this.end();
    this.it = it;
    $("bendItem").classList.toggle("active", !!it);
    $("adjustButton").classList.toggle("active", !!it); // (Bend itself may be out of sight)
    $("bendItem").setAttribute("aria-pressed", String(!!it));
    for (const d of this.dots) d.remove();
    this.dots.length = 0;
    if (!it) return;
    this.host.tank.items.bendTips(it).forEach((_, k) => {
      const d = document.createElement("button");
      d.className = "bend-dot";
      d.setAttribute("aria-label", `Branch ${k + 1}: drag it, or use the arrow keys`);
      d.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || this.pull) return;
        const r = d.getBoundingClientRect();
        d.setPointerCapture(e.pointerId);
        this.pull = { k, id: e.pointerId, was: this.host.layout.poseWas(it), dx: r.x + r.width / 2 - e.clientX, dy: r.y + r.height / 2 - e.clientY };
        d.classList.add("held");
        haptics.buzz("tap");
      });
      d.addEventListener("pointermove", (e) => {
        if (this.pull?.id === e.pointerId && this.pull.k === k) this.drag(k, e.clientX + this.pull.dx, e.clientY + this.pull.dy);
      });
      for (const up of ["pointerup", "pointercancel", "lostpointercapture"] as const) d.addEventListener(up, () => this.end());
      d.addEventListener("keydown", (e) => {
        const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!way || this.pull) return;
        e.preventDefault();
        e.stopPropagation();
        const s = this.onScreen(this.host.tank.items.bendTips(it)[k]);
        this.pull = { k, id: -1, was: this.host.layout.poseWas(it), dx: 0, dy: 0 };
        this.drag(k, s.x + way[0] * NUDGE, s.y + way[1] * NUDGE);
        this.end();
      });
      $("bends").appendChild(d);
      this.dots.push(d);
    });
    this.place();
  }

  private onScreen(at: Vector3) {
    const p = this.p.copy(at).project(this.host.stage.camera);
    return { x: (p.x * 0.5 + 0.5) * appSize.w, y: (-p.y * 0.5 + 0.5) * appSize.h, seen: p.z < 1 };
  }

  /** pull the tip of branch `k` to screen point (x, y), as far from the eye as it is, and never into the ground or the glass */
  private drag(k: number, x: number, y: number) {
    const { stage, tank } = this.host, it = this.it, tip = it && tank.items.bendTips(it)[k];
    if (!it || !tip) return;
    this.plane.setFromNormalAndCoplanarPoint(stage.camera.getWorldDirection(this.look), tip);
    this.ray.setFromCamera(this.ndc.set((x / appSize.w) * 2 - 1, 1 - (y / appSize.h) * 2), stage.camera);
    const to = this.ray.ray.intersectPlane(this.plane, this.to);
    if (!to) return;
    keepInTank(to, Math.min(TANK.h, Math.max(TANK.sand, to.y)), 0.12);
    to.y = Math.min(TANK.h + TANK.head - 0.1, Math.max(floorHeight(to.x, to.z) - 0.1, to.y));
    tank.items.bendTo(it, k, to);
    this.place();
  }

  /** let go of the branch */
  private end() {
    const { pull, it } = this;
    if (!pull) return;
    this.pull = null;
    this.dots[pull.k]?.classList.remove("held");
    if (!it) return;
    const { tank, layout } = this.host;
    if ((it.bend ?? []).join() === (pull.was.pose.bend ?? []).join()) return;
    tank.items.endBend(it);
    layout.posed("Bend", pull.was);
    this.host.save();
  }

  /** keep the handles on the tips (every frame) */
  place() {
    if (!this.it) return;
    const tips = this.host.tank.items.bendTips(this.it);
    if (tips.length !== this.dots.length) return this.show(null);
    tips.forEach((t, k) => {
      const { x, y, seen } = this.onScreen(t), d = this.dots[k];
      d.style.visibility = seen ? "" : "hidden";
      d.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    });
  }
}
