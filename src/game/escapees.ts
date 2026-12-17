// Snails (and octopuses) that climbed out of an open tank: they crawl slowly along the sideboard with a "!" marker above them. Tap one
// (Look tool) to put it back, or it dries out. A lid keeps them in.
import { MathUtils, Vector3, type PerspectiveCamera } from "three";
import { TANK, type SpeciesId } from "#config";
import { sound } from "#audio";
import type { CameraRig } from "#controls/player";
import { Critter, createPet } from "#entities/pets";
import { haptics } from "#haptics";
import type { GameState } from "#save";
import { castShadows } from "#scene/stage";
import { $, appSize, type Hud } from "#ui/hud";
import type { Tank } from "./tank";

export interface Escapee {
  f: Critter;
  /** seconds before it dries out */
  left: number;
  spot: Vector3;
  face: number;
  mark: HTMLElement;
}

export interface EscapeesHost {
  hud: Hud;
  camera: PerspectiveCamera;
  /** the pet the player is swimming as (it never climbs out), and whether a pet's-eye view is up (the markers hide) */
  rig: CameraRig;
  /** a tap on a marker puts its snail back (not while paused, and only with the Look tool) */
  canRescue(): boolean;
  /** wallpaper mode: its own alert says a snail climbed out, so no toast */
  wallpaper(): boolean;
  save(): void;
}

/** the pets that really do climb out of open tanks, and how much likelier than a snail (an octopus is famous for it) */
const ESCAPERS = new Map<SpeciesId, number>([["nerite", 1], ["mystery", 1], ["octopus", 2]]);
/** top of the sideboard the tank stands on */
const SIDEBOARD_Y = -0.33;
/** seconds out of the water before the marker turns urgent */
export const ESCAPE_URGENT = 45;

export class Escapees {
  /** the snails out on the sideboard right now */
  readonly list: Escapee[] = [];
  private cool = 25;
  private readonly pv = new Vector3();

  constructor(private readonly tank: Tank, private readonly host: EscapeesHost) {}

  get count() {
    return this.list.length;
  }

  /** the snails that were out when the active tank was saved */
  load(saved: GameState["escaped"]) {
    for (const e of saved ?? []) {
      const f = createPet(e.s) as Critter; // only crawlers climb out
      castShadows(f.model.root);
      this.tank.scene.add(f.model.root);
      this.add(f, e.x, e.z, e.face, Math.max(60, e.left));
    }
  }

  toSave(): GameState["escaped"] {
    return this.list.map((e) => ({ s: e.f.toSave(), left: +e.left.toFixed(1), x: +e.spot.x.toFixed(2), z: +e.spot.z.toFixed(2), face: +e.face.toFixed(2) }));
  }

  /** take them all away (before another tank is loaded) */
  clear() {
    for (const e of this.list) {
      e.mark.remove();
      e.f.dispose();
    }
    this.list.length = 0;
  }

  private add(f: Critter, x: number, z: number, face: number, left: number) {
    const mark = document.createElement("div");
    mark.className = "escape-mark";
    mark.textContent = "!";
    $("hud2d").appendChild(mark);
    f.model.root.quaternion.identity();
    const e: Escapee = { f, left, spot: new Vector3(x, SIDEBOARD_Y + 0.01, z), face, mark };
    // the marker is a button too: when the snail is off-screen (the other tools sit in the front view) it stays on the edge of the screen
    mark.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      if (this.host.canRescue() && this.list.includes(e)) this.rescue(e);
    });
    this.list.push(e);
    return e;
  }

  /** a snail climbs out over the top of the open tank */
  letEscape(f: Critter) {
    const { fish } = this.tank;
    fish.splice(fish.indexOf(f), 1);
    f.sleeping = false;
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side * (TANK.w / 2 + (side > 0 ? 1.95 : 0.9) + Math.random() * 0.7); // the picture frame stands on the right
    const z = 0.1 + Math.random() * (TANK.d / 2 - 0.3);
    this.add(f, x, z, Math.random() * 6.28, 150);
    // in wallpaper mode the pulsing marker at the top center says it (and plays the sound): no toast to pop up later
    const msg = `${f.name} the ${f.def.name.toLowerCase()} climbed out of the open tank! Switch to the Look tool and tap ${f.name} to put them back.`;
    if (!this.host.wallpaper()) {
      this.host.hud.notify(msg, "warning");
      sound.notify();
    } else this.host.hud.keep(msg, "warning"); // still in the inbox for later
    this.host.save();
  }

  /** put a snail back in the water */
  rescue(e: Escapee) {
    const { list } = this;
    const { fish, ripples, bubbles } = this.tank;
    list.splice(list.indexOf(e), 1);
    e.mark.remove();
    const f = e.f;
    const x = (Math.random() - 0.5) * TANK.w * 0.6, z = (Math.random() - 0.5) * TANK.d * 0.4;
    f.dropIn(x, z);
    f.happiness = Math.max(0, f.happiness - 8);
    fish.push(f);
    ripples.emit(x, z, 0.6, 0.5);
    for (let i = 0; i < 4; i++) bubbles.emit(x, TANK.h - 0.3, z, 0.05, 0.2, 0.6);
    sound.plop();
    haptics.buzz("buy");
    this.host.hud.toast(`${f.name} is back in the tank. Phew!`, "fish");
    this.host.save();
  }

  /** the snail under a tap at screen point (x, y), if any */
  pick(x: number, y: number): Escapee | null {
    const { pv } = this;
    let best: Escapee | null = null, bestD = 1e9;
    for (const e of this.list) {
      pv.copy(e.spot).project(this.host.camera);
      const sx = (pv.x * 0.5 + 0.5) * appSize.w, sy = (-pv.y * 0.5 + 0.5) * appSize.h;
      const d = Math.hypot(sx - x, sy - (y + 14)); // a bit generous: they're small
      if (d < 44 && d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  update(dt: number) {
    const { state, env, fish } = this.tank;
    const { list } = this;
    // an open tank: a snail that likes to climb may go over the top (more often when the water is dirty)
    this.cool -= dt;
    if (this.cool <= 0) {
      this.cool = 20;
      if (!env.lidActive()) {
        const p = state.env.cleanliness < 50 ? 0.12 : 0.06;
        const f = fish.find((x) => x instanceof Critter && ESCAPERS.has(x.def.id) && !x.dead && !x.sick && x.grow >= 1 && this.host.rig.fish !== x && Math.random() < p * ESCAPERS.get(x.def.id)!);
        if (f) this.letEscape(f as Critter);
      }
    }
    // out of the water: crawl slowly along the sideboard, and dry out if nobody puts them back
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      e.left -= dt;
      if (e.left <= 0) {
        e.mark.remove();
        list.splice(i, 1);
        e.f.dispose();
        this.host.hud.notify(`${e.f.name} dried out on the sideboard. An open tank is risky: a lid keeps them in.`, "sick");
        this.host.save();
        continue;
      }
      e.face += (Math.random() - 0.5) * dt * 1.2;
      const side = Math.sign(e.spot.x) || 1;
      e.spot.x += Math.sin(e.face) * 0.05 * dt;
      e.spot.z += Math.cos(e.face) * 0.05 * dt;
      e.spot.x = side * MathUtils.clamp(Math.abs(e.spot.x), TANK.w / 2 + 0.6, TANK.w / 2 + 2.4);
      e.spot.z = MathUtils.clamp(e.spot.z, 0, TANK.d / 2 - 0.1);
      e.f.model.root.position.copy(e.spot);
      e.f.model.root.rotation.set(0, e.face, 0);
      e.f.model.animate?.(dt, 0.7, 0, 0);
    }
  }

  /** keep each "!" marker above its snail (every frame) */
  placeMarks() {
    const { pv } = this;
    for (const e of this.list) {
      pv.set(e.spot.x, e.spot.y + 0.5, e.spot.z).project(this.host.camera);
      const off = this.host.rig.inPov;
      e.mark.style.display = off ? "none" : "";
      let sx = (pv.x * 0.5 + 0.5) * appSize.w, sy = (-pv.y * 0.5 + 0.5) * appSize.h;
      if (pv.z > 1) { sx = appSize.w - sx; sy = appSize.h - sy; } // behind the camera: mirror it so it still points the right way
      // off-screen (a phone's front view is narrower than the sideboard): park the marker on the nearest screen edge
      sx = MathUtils.clamp(sx, 24, appSize.w - 24);
      sy = MathUtils.clamp(sy, 100, appSize.h - 130);
      e.mark.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`;
      e.mark.classList.toggle("urgent", e.left < ESCAPE_URGENT);
    }
  }

  /** the markers hide while the tank is off screen (the Pet Store) */
  hideMarks() {
    for (const e of this.list) e.mark.style.display = "none";
  }
}
