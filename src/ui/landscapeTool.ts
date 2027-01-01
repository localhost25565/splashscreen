// The Landscape tool: hold or drag on the ground to raise, dig or smooth it (scene/ground.ts). Raising lays soil or
// another substrate from the player's stock and digging puts it back. Where that leaves the ground too steep it slides down
// by itself, also for a moment after you let go; reshaping what they own is free. Input arrives from tankInput.ts.
import type { WebGLRenderer } from "three";
import { BufferAttribute, BufferGeometry, LineBasicMaterial, LineLoop, MathUtils, Plane, Raycaster, Vector2, Vector3 } from "three";
import { TANK, keepInTank } from "#config";
import { shareOf, waterNeed } from "#scene/water";
import { sound } from "#audio";
import type { GroundWas, Layout } from "#game/layout";
import type { Tank } from "#game/tank";
import { setStock, stockOf, type GameState } from "#save";
import { bedMaterial, floorHeight, MATERIALS, saveGround, sculpt, slide, slideAll, surfaceMaterial, type Material, type SculptMode, type Slid } from "#scene/ground";
import { LAYABLE, layerDef } from "#scene/look";
import { showSubstrate } from "./thumbs";
import type { Stage } from "#scene/stage";
import { $, appSize, type Hud } from "./hud";

export interface LandscapeHost {
  renderer: WebGLRenderer;
  state: GameState;
  stage: Stage;
  tank: Tank;
  hud: Hud;
  /** each stroke and each change of the water level is a step to undo */
  layout: Layout;
  save(): void;
  /** a stroke is over: fit what was built round the old ground to the new */
  shaped(): void;
  /** stand the water where the tank's level now says (the gear and what stands round it wait for shaped()) */
  fitWater(): void;
  /** the Shop's page with the substrates */
  openShop(): void;
}

/** how fast the middle of the brush rises or sinks (units a second) */
const RATE = 0.9;
/** the bed is refitted at most this often (s) */
const EVERY = 0.045;
/** how fast too steep ground slides: rounds of slide() a second */
const SLIDE = 55;
const RING = 64;
const STROKES: Record<SculptMode, string> = { raise: "Raise", dig: "Dig", smooth: "Smooth" };
/** what each step of the Strength slider multiplies the rate by */
const POWER = [0.5, 1, 2, 3, 4.5];
/** the brush as the player set it: its size (percent) and strength (step), kept on this device */
const BRUSH_KEY = "vivaria.brush.v1";
function savedBrush(): { size: number; power: number } {
  try {
    const b = JSON.parse(localStorage.getItem(BRUSH_KEY) ?? "{}");
    return { size: MathUtils.clamp(+b.size || 100, 50, 250), power: MathUtils.clamp(Math.round(+b.power || 3), 1, POWER.length) };
  } catch {
    return { size: 100, power: 3 };
  }
}

/** liters as shown: "None", "2.4 L", "31 L" (under a tenth of a liter is none) */
export const liters = (l: number) => (l + 1e-6 < 0.1 ? "None" : `${l >= 10 ? Math.floor(l) : Math.floor(l * 10 + 1e-6) / 10} L`);

export class LandscapeTool {
  private mode: SculptMode = "raise";
  /** what Raise lays; null once it runs out, until the player picks another */
  private material: Material | null = "sand";
  /** each substrate's picture, drawn once */
  readonly ring: LineLoop;
  private readonly ray = new Raycaster();
  private readonly ndc = new Vector2();
  private readonly plane = new Plane(new Vector3(0, 1, 0), 0);
  private readonly point = new Vector3();
  /** where on the screen the brush is */
  private readonly screen = { x: 0, y: 0 };
  private readonly brush = savedBrush();
  private stroke = false;
  /** let go, but the ground is still sliding */
  private sliding = false;
  private props: (x: number, z: number) => number = () => -Infinity;
  /** the ground and stock as the stroke began, and what it does */
  private was: GroundWas | null = null;
  private did = "";
  /** the saved water level before the slider was touched, while it is being set */
  private levelWas: { level?: number } | null = null;
  private changed = false;
  private warned = false;
  private warnedWater = false;
  private last = 0;
  private dust = 0;
  /** how long the last refit of the ground took (s): a slow phone gets the rest of each step to draw */
  private cost = 0;

  constructor(private readonly host: LandscapeHost) {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(RING * 3), 3));
    this.ring = new LineLoop(g, new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false, fog: false }));
    this.ring.renderOrder = 10;
    this.ring.frustumCulled = false;
    this.ring.visible = false;
    const chips = document.querySelectorAll<HTMLButtonElement>("[data-sculpt]");
    chips.forEach((b) =>
      b.addEventListener("click", () => {
        this.mode = b.dataset.sculpt as SculptMode;
        chips.forEach((x) => {
          x.classList.toggle("active", x === b);
          x.setAttribute("aria-pressed", String(x === b));
        });
      }),
    );
    for (const def of LAYABLE) {
      const b = document.createElement("button");
      b.dataset.lay = def.id;
      b.innerHTML = `<img alt=""><span></span><b></b>`;
      this.swatch(b.querySelector("img")!, def.id);
      b.querySelector("span")!.textContent = def.name;
      b.addEventListener("click", () => {
        const id = def.id as Material;
        if (liters(stockOf(host.state, id)) === "None") {
          sound.nope();
          return host.hud.toast(`No ${def.name} yet. Buy a bag in the Shop.`, "shop");
        }
        this.lay(id);
        this.tuck();
      });
      $("matList").appendChild(b);
    }
    $("matButton").addEventListener("click", () => this.menu($("matMenu").classList.contains("hidden")));
    $("soilStock").addEventListener("click", () => {
      this.menu(false);
      host.openShop();
    });
    document.querySelector("#landSide .side-close")!.addEventListener("click", () => this.menu(false));
    $("subTab").addEventListener("click", () => this.tab(false));
    $("waterTab").addEventListener("click", () => this.tab(true));
    // a tap anywhere else puts the brush's pop-up away (the Substrate & Water drawer stays while you work: ×; on a phone see tuck())
    window.addEventListener("pointerdown", (e) => {
      const at = e.target as Element;
      if (!at.closest?.("#brushMenu, #brushButton")) this.brushMenu(false);
    });
    $("brushButton").addEventListener("click", () => this.brushMenu($("brushMenu").classList.contains("hidden")));
    for (const [id, key] of [["brushSize", "size"], ["brushPower", "power"]] as const) {
      const input = $<HTMLInputElement>(id);
      input.value = String(this.brush[key]);
      input.addEventListener("input", () => {
        this.brush[key] = +input.value;
        this.showBrush();
      });
      input.addEventListener("change", () => {
        try {
          localStorage.setItem(BRUSH_KEY, JSON.stringify(this.brush));
        } catch {
          /* private mode */
        }
      });
    }
    this.showBrush();
    const range = $<HTMLInputElement>("waterRange");
    range.addEventListener("input", () => this.setWater(+range.value / 100));
    range.addEventListener("change", () => this.waterSet());
    for (const [id, share] of [["waterDrain", 0], ["waterFill", 1]] as const)
      $(id).addEventListener("click", () => {
        this.setWater(share);
        this.waterSet();
      });
  }

  /** pick what to lay, which means laying it: Raise */
  lay(id: Material) {
    this.material = id;
    document.querySelector<HTMLButtonElement>('[data-sculpt="raise"]')!.click();
    this.refresh();
  }

  private showBrush() {
    $("brushSizeShare").textContent = `${this.brush.size}%`;
    $("brushPowerShare").textContent = `${this.brush.power} of ${POWER.length}`;
    for (const id of ["brushSize", "brushPower"]) {
      const r = $<HTMLInputElement>(id);
      r.style.setProperty("--fill", `${((+r.value - +r.min) / (+r.max - +r.min)) * 100}%`);
    }
  }

  private brushMenu(open: boolean) {
    $("brushMenu").classList.toggle("hidden", !open);
    $("brushButton").setAttribute("aria-expanded", String(open));
  }

  private swatch(img: HTMLImageElement, id: string) {
    showSubstrate(img, this.host.renderer, bedMaterial(id));
  }

  /** the side button (with what is laid now) and its panel's list of substrates. Run out, and it lets go */
  refresh() {
    const { state } = this.host;
    if (this.material && liters(stockOf(state, this.material)) === "None") this.material = null;
    const m = this.material;
    $("matSwatch").hidden = !m;
    if (m) this.swatch($<HTMLImageElement>("matSwatch"), m);
    for (const b of $("matList").querySelectorAll<HTMLButtonElement>("button")) {
      const id = b.dataset.lay as Material, have = stockOf(state, id);
      b.classList.toggle("active", id === m);
      b.classList.toggle("none", liters(have) === "None");
      b.setAttribute("aria-pressed", String(id === m));
      b.querySelector("b")!.textContent = liters(have);
    }
  }

  /** set the water to `share` of a full tank, or as low as its pets can live in */
  private setWater(share: number) {
    const { state, tank, hud } = this.host;
    const least = shareOf(waterNeed(tank.fish));
    if (share < least - 0.005) {
      if (!this.warnedWater) {
        this.warnedWater = true;
        sound.nope();
        hud.toast("Your pets need this much water. Move them to another habitat to drain it further.");
      }
      share = least;
    } else this.warnedWater = false;
    this.levelWas ??= { level: state.env.level };
    state.env.level = +share.toFixed(3);
    this.host.fitWater();
    this.showWater();
  }

  /** the slider is let go, or a button set the level */
  private waterSet() {
    const was = this.levelWas;
    this.levelWas = null;
    this.host.shaped();
    if (was) this.host.layout.leveled(was.level);
    this.host.save();
  }

  /** nothing may be half done when a step is undone or redone */
  finish() {
    this.end();
    this.finishSlide();
    if (this.levelWas) this.waterSet();
  }

  /** a step was undone or redone: show the stock and the water as they are now */
  sync() {
    this.refresh();
    this.showWater();
    this.ring.visible = false;
  }

  private showWater() {
    const share = shareOf(TANK.level), text = share >= 0.995 ? "Full" : share <= 0.005 ? "Dry" : `${Math.round(share * 100)}%`;
    $("waterShare").textContent = text;
    const range = $<HTMLInputElement>("waterRange");
    range.value = String(Math.round(share * 100));
    range.style.setProperty("--fill", `${share * 100}%`);
  }

  /** which of the panel's two tabs shows */
  private tab(water: boolean) {
    $("subTab").setAttribute("aria-selected", String(!water));
    $("waterTab").setAttribute("aria-selected", String(water));
    $("subPane").classList.toggle("off", water);
    $("waterMenu").classList.toggle("off", !water);
  }

  private menu(open: boolean) {
    $("matMenu").classList.toggle("hidden", !open);
    $("matButton").setAttribute("aria-expanded", String(open));
    this.warnedWater = false;
    if (open) {
      this.refresh();
      this.showWater();
    }
  }

  setOn(on: boolean) {
    $("landChooser").classList.toggle("hidden", !on);
    $("landSide").classList.toggle("hidden", !on);
    this.menu(false);
    this.brushMenu(false);
    if (on) this.refresh();
    else this.cancel();
  }

  private get radius() {
    return (MathUtils.clamp(TANK.w * 0.11, 0.45, 1.1) * this.brush.size) / 100;
  }

  /** the spot on the ground under screen point (x, y), or null */
  onGround(x: number, y: number) {
    return !!this.spot(x, y);
  }

  private spot(x: number, y: number): Vector3 | null {
    const { stage } = this.host;
    this.ray.setFromCamera(this.ndc.set((x / appSize.w) * 2 - 1, -(y / appSize.h) * 2 + 1), stage.camera);
    const hit = this.ray.intersectObject(stage.floorMesh, false)[0];
    if (hit) return this.point.copy(hit.point);
    // (beside the floor, at the glass or just off it: the nearest edge of the bed)
    this.plane.constant = -TANK.sand;
    if (!this.ray.ray.intersectPlane(this.plane, this.point)) return null;
    if (Math.abs(this.point.x) > TANK.w / 2 + 0.4 || Math.abs(this.point.z) > TANK.d / 2 + 0.4) return null;
    return keepInTank(this.point, TANK.sand, 0.02);
  }

  private drawRing(at: Vector3 | null) {
    this.ring.visible = !!at;
    if (!at) return;
    const pos = this.ring.geometry.getAttribute("position") as BufferAttribute, r = this.radius * 0.75, p = { x: 0, z: 0 };
    for (let i = 0; i < RING; i++) {
      const a = (i / RING) * Math.PI * 2;
      p.x = at.x + Math.sin(a) * r;
      p.z = at.z + Math.cos(a) * r;
      keepInTank(p, floorHeight(p.x, p.z), 0.02);
      pos.setXYZ(i, p.x, floorHeight(p.x, p.z) + 0.04, p.z);
    }
    pos.needsUpdate = true;
  }

  /** a phone has no room to work beside the panel: it puts itself away once you've picked, or touch the tank */
  private tuck() {
    if (matchMedia("(max-width: 699px), (max-height: 500px)").matches) this.menu(false);
  }

  start(x: number, y: number) {
    this.finishSlide();
    this.tuck();
    this.brushMenu(false);
    this.props = this.host.tank.items.props();
    Object.assign(this.screen, { x, y });
    this.stroke = true;
    this.was = this.host.layout.groundWas();
    this.did = STROKES[this.mode];
    this.changed = this.warned = false;
    this.last = performance.now() - EVERY * 1000;
    this.tick();
  }

  /** the pointer moved: with the button or finger down it works there, otherwise the ring only follows */
  move(x: number, y: number) {
    Object.assign(this.screen, { x, y });
    if (!this.stroke) this.drawRing(this.spot(x, y));
  }

  private readonly tick = () => {
    if (!this.stroke && !this.sliding) return;
    requestAnimationFrame(this.tick);
    const now = performance.now(), dt = (now - this.last) / 1000;
    if (dt < Math.max(EVERY, this.cost * 2)) return;
    this.last = now;
    this.dust += dt;
    const worked = this.stroke && this.work(Math.min(dt, 0.1)), slid = this.slip(slide(Math.ceil(Math.min(dt, 0.1) * SLIDE), ...this.floor, this.props));
    if (worked || slid) {
      saveGround(this.host.state.env);
      this.host.stage.reshape();
      this.host.tank.settle();
      this.cost = (performance.now() - now) / 1000;
      this.refresh();
      if (this.stroke) this.drawRing(this.spot(this.screen.x, this.screen.y));
    } else if (this.sliding) this.done();
  };

  /** what slide() needs to know of the tank */
  private get floor() {
    const { state } = this.host;
    return [state.tank ?? "tiny", bedMaterial(state.look.substrate)] as const;
  }

  /** the ground slid: keep the stock right, and puff up a little of it */
  private slip(s: Slid | null) {
    if (!s) return false;
    const { state, tank } = this.host;
    for (const m of MATERIALS) if (Math.abs(s.added[m]) > 5e-4) setStock(state, m, stockOf(state, m) - s.added[m]);
    if (s.moved > 0.012 && this.dust > 0.2) {
      this.dust = 0;
      tank.silt.emit(s.x, floorHeight(s.x, s.z) + 0.05, s.z, 3, 0.2, 0.3, 0.5, layerDef(surfaceMaterial(s.x, s.z, this.floor[1])));
    }
    return true;
  }

  /** the ground lies still again after a stroke: that is one step to undo */
  private done() {
    this.sliding = false;
    this.host.shaped();
    if (this.was) this.host.layout.shaped(this.did, this.was);
    this.host.save();
  }

  /** let it come to rest at once */
  private finishSlide() {
    if (!this.sliding) return;
    if (this.slip(slideAll(...this.floor, this.props))) {
      saveGround(this.host.state.env);
      this.host.stage.reshape();
      this.host.tank.settle();
      this.refresh();
    }
    this.done();
  }

  /** one touch of the brush; whether it moved anything */
  private work(dt: number): boolean {
    const { tank, state, hud } = this.host;
    const at = this.spot(this.screen.x, this.screen.y);
    if (!at) return this.drawRing(null), false;
    const material = this.material, spare = material ? stockOf(state, material) : 0;
    if (this.mode === "raise" && !material) {
      if (!this.warned) {
        this.warned = true;
        sound.nope();
        hud.toast("Choose a substrate to lay. Buy a bag in the Shop, or dig some up.", "shop");
      }
      return this.drawRing(at), false;
    }
    const added = sculpt(at.x, at.z, this.radius, this.mode, RATE * POWER[this.brush.power - 1] * dt, material ?? "sand", spare, state.tank ?? "tiny", bedMaterial(state.look.substrate));
    if (!added) return this.drawRing(at), false; // (nothing there to move: no puff of sand either)
    for (const m of MATERIALS) if (added[m]) setStock(state, m, stockOf(state, m) - added[m]);
    this.changed = true;
    if (this.dust > 0.25) {
      this.dust = 0;
      // (laying throws up what is poured; digging and smoothing, what is on top)
      const of = layerDef(this.mode === "raise" && material ? material : surfaceMaterial(at.x, at.z, bedMaterial(state.look.substrate)));
      tank.silt.emit(at.x, floorHeight(at.x, at.z) + 0.05, at.z, 3, 0.25, this.radius * 0.5, 0.6, of);
    }
    return true;
  }

  end() {
    if (!this.stroke) return;
    this.stroke = false;
    this.sliding = this.changed; // (done() when it lies still)
  }

  hide() {
    if (!this.stroke) this.ring.visible = false;
  }

  /** the tool is put away, or the tank is about to change */
  cancel() {
    this.finish();
    this.ring.visible = false;
  }
}
