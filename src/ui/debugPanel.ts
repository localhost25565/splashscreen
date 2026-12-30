// The hidden Debug panel (ui/settingsButton.ts opens it): five tabs of live controls over the running game.
//
// Every slider, number and switch follows the game while the panel is open (`ticks`, four times a second) except while you
// are using it, so what it shows is always what the game has. Values under "Hold" are put back each frame (see `held`).
import type { WebGLRenderer } from "three";
import { sound } from "#audio";
import {
  CATALOG, EVAP_MAX, SALT_MAX, SPECIES, TANK_SIZES, TANK_UPGRADES,
  gearFits, itemWater, lookParts, petTitle, randomSeed, randomVariant, sgText, tankSize, withLookPart,
  type SpeciesId, type TankSize,
} from "#config";
import type { Pet } from "#entities/pets";
import type { Tank } from "#game/tank";
import { clockInfo, gameHour, GAME_HOUR } from "#systems/daynight";
import { $, fmtMoney } from "./hud";
import { freeShop } from "#systems/freeShop";
import { fillRange, radios, type Panels } from "./panels";
import { confirmPopup } from "./popups";
import { SwipeTabs } from "./swipeTabs";
import { fishThumb, showThumb } from "./thumbs";

/** water readings the panel can hold still */
export type HeldKey = "cleanliness" | "oxygen" | "temp" | "salt";
export interface SpawnOrder {
  species: SpeciesId;
  variant: string;
  /** the first one's pattern; the others get their own */
  seed: number;
  name: string;
  count: number;
  baby: boolean;
  /** leave the tank's size, water and pet limit out of it */
  force: boolean;
}

/** What the panel needs from the running game, beyond the tank itself. */
export interface DebugHost {
  tank: Tank;
  renderer: WebGLRenderer;
  /** water readings kept at a value, whatever the tank does to them (not saved) */
  held: Map<HeldKey, number>;
  save(): void;
  toast(msg: string): void;
  /** frames and draw work since the last call; `null` the first time. `false` stops counting */
  sample(on: boolean): { fps: number; calls: number; triangles: number; ratio: number } | null;
  /** jump forward to the next time the in-game clock reads this hour (0..24) */
  setHour(hour: number): void;
  payoutNow(): void;
  /** free-fly camera: fly through the walls and tank */
  noclip(): boolean;
  setNoclip(on: boolean): void;
  /** simulation speed multiplier (1 = normal; not saved) */
  speed(): number;
  setSpeed(k: number): void;
  /** an error message, or null */
  spawn(o: SpawnOrder): string | null;
  removePet(f: Pet): void;
  /** the same pet with another look or pattern */
  restyle(f: Pet, variant: string, seed: number): void;
  /** View mode, following this pet */
  viewPet(f: Pet): void;
  breedNow(): void;
  /** can this one carry young? */
  canCarry(f: Pet): boolean;
  setTankSize(size: TankSize): void;
  exportSave(): string;
  importSave(raw: string): string | null;
}

const SNAPSHOT_KEY = "vivaria.debugSnapshot";
const SPEEDS = [0.1, 0.25, 0.5, 1, 2, 5, 10];
const SIZES = Object.keys(TANK_SIZES) as TankSize[];
const hourText = (h: number) => clockInfo((((h - 6 + 24) % 24)) * GAME_HOUR + 0.01).text;

interface Range {
  label: string;
  min: number;
  max: number;
  step: number;
  get(): number;
  set(v: number): void;
  unit?: string;
  /** shows this in place of a number you can type */
  text?: (v: number) => string;
  /** only set once the slider is let go */
  late?: boolean;
  /** adds a Hold button for this reading */
  hold?: HeldKey;
  off?: () => boolean;
}

export class DebugPanel {
  private readonly tabs: SwipeTabs;
  private readonly body = $("debugBody");
  /** what follows the game while the open tab shows */
  private ticks: (() => void)[] = [];
  private timer = 0;
  private page = document.createElement("div");
  /** where the next rows go */
  private into: HTMLElement = this.page;
  /** the pet whose controls are open on the Pets tab */
  private petId: number | null = null;
  private pick: { species: SpeciesId; variant: string; seed: number } | null = null;
  private count = 1;
  private baby = false;
  private force = false;

  constructor(private readonly panels: Panels, private readonly h: DebugHost) {
    this.tabs = new SwipeTabs($("debugTabs"), this.body, [["Game", "clock"], ["Water", "bubbles"], ["Pets", "fish"], ["Spawn", "sparkle"], ["Items", "wrench"]], () => this.render());
    // typing and arrow keys in the panel are not game shortcuts (Escape still closes it)
    this.body.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" && (e.target as HTMLElement).matches("input, select")) e.stopPropagation();
    });
  }

  get isOpen() {
    return this.panels.isShown("debugPanel");
  }
  open() {
    this.panels.openSheet("debugPanel");
    this.render();
    clearInterval(this.timer);
    this.timer = window.setInterval(() => {
      if (this.isOpen) return this.tick();
      clearInterval(this.timer);
      this.h.sample(false);
    }, 250);
  }
  close() {
    this.panels.close("debugPanel");
  }

  private tick() {
    for (const t of this.ticks) t();
  }
  private render() {
    const y = this.body.scrollTop;
    this.tabs.sync();
    this.ticks = [];
    this.into = this.page = document.createElement("div");
    [this.game, this.water, this.pets, this.spawner, this.items][this.tabs.index].call(this);
    this.body.replaceChildren(this.page);
    this.body.scrollTop = y;
    this.tick();
  }

  // ------------------------------------------------------------ building blocks
  private el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = text;
    return e;
  }
  /** a titled card; the rows that follow go in it */
  private group(title: string) {
    const g = this.el("div", "tgroup dbg-group");
    g.append(this.el("h4", "", title));
    this.page.append(g);
    this.into = g;
    return g;
  }
  private note(text: string) {
    this.into.append(this.el("p", "dbg-note", text));
  }
  private button(label: string, fn: () => void, cls = "ghost") {
    const b = this.el("button", `btn ${cls}`, label);
    b.addEventListener("click", () => {
      sound.click();
      fn();
      this.tick();
    });
    return b;
  }
  private buttons(...list: [label: string, fn: () => void, cls?: string][]) {
    const box = this.el("div", "dbg-btns");
    box.append(...list.map(([l, fn, cls]) => this.button(l, fn, cls)));
    this.into.append(box);
    return box;
  }
  /** something to do to the tank, saved right after */
  private act(fn: () => void) {
    return () => {
      fn();
      this.h.save();
    };
  }
  private seg(label: string, names: string[], cur: number, pick: (i: number) => void) {
    const box = this.el("div", "seg");
    box.setAttribute("role", "radiogroup");
    box.setAttribute("aria-label", label);
    radios(box, names, cur, (i) => {
      sound.click();
      pick(i);
    });
    this.into.append(box);
    return box;
  }
  private toggle(label: string, get: () => boolean, set: (on: boolean) => void, sub?: () => string) {
    const r = this.el("div", "row"), words = this.el("div"), t = this.el("button", "toggle"), small = this.el("small");
    words.append(this.el("label", "", label), small);
    t.setAttribute("role", "switch");
    t.setAttribute("aria-label", label);
    const show = () => {
      t.classList.toggle("on", get());
      t.setAttribute("aria-checked", String(get()));
      small.textContent = sub?.() ?? "";
      small.hidden = !small.textContent;
    };
    t.addEventListener("click", () => {
      sound.click();
      set(!get());
      show();
    });
    r.append(words, t);
    this.into.append(r);
    this.ticks.push(show);
  }
  /** a number to type or step up and down */
  private counter(label: string, get: () => number, set: (v: number) => void, step = 1, unit = "") {
    const r = this.el("div", "row dbg-counter"), box = this.el("div", "dbg-step");
    const input = this.numberInput(label, get, (v) => {
      set(Math.max(0, v));
      this.h.save();
    });
    input.min = "0";
    input.step = "any";
    const by = (n: number) => {
      set(Math.max(0, get() + n));
      this.h.save();
    };
    const less = this.button("−", () => by(-step)), more = this.button("+", () => by(step));
    less.setAttribute("aria-label", `Less ${label}`);
    more.setAttribute("aria-label", `More ${label}`);
    box.append(less, input, more);
    r.append(this.el("label", "", unit ? `${label} (${unit})` : label), box);
    this.into.append(r);
  }
  private numberInput(label: string, get: () => number, set: (v: number) => void) {
    const n = this.el("input", "dbg-num");
    n.type = "number";
    n.inputMode = "decimal";
    n.setAttribute("aria-label", label);
    n.addEventListener("change", () => {
      if (n.value.trim() && Number.isFinite(+n.value)) set(+n.value);
      n.blur();
      this.tick();
    });
    n.addEventListener("keydown", (e) => e.key === "Enter" && n.blur());
    this.ticks.push(() => {
      if (document.activeElement !== n) n.value = String(get());
    });
    return n;
  }
  private range(o: Range) {
    const { held } = this.h;
    const r = this.el("div", "dbg-range"), head = this.el("div", "dbg-range-head"), s = this.el("input");
    const places = (String(o.step).split(".")[1] ?? "").length;
    const read = () => +o.get().toFixed(places);
    const put = (v: number) => {
      const x = Math.min(o.max, Math.max(o.min, v));
      o.set(x);
      if (o.hold && held.has(o.hold)) held.set(o.hold, this.h.tank.state.env[o.hold] ?? 0);
    };
    s.type = "range";
    s.min = String(o.min);
    s.max = String(o.max);
    s.step = String(o.step);
    s.value = String(read());
    s.setAttribute("aria-label", o.label);
    fillRange(s);
    head.append(this.el("label", "", o.label));
    if (o.hold) {
      const key = o.hold, b = this.el("button", "dbg-hold", "Hold");
      b.setAttribute("aria-label", `Hold ${o.label}`);
      b.addEventListener("click", () => {
        sound.click();
        if (!held.delete(key)) held.set(key, this.h.tank.state.env[key] ?? 0);
        this.tick();
      });
      this.ticks.push(() => {
        b.classList.toggle("on", held.has(key));
        b.setAttribute("aria-pressed", String(held.has(key)));
      });
      head.append(b);
    }
    let out: HTMLElement | null = null;
    if (o.text) head.append((out = this.el("b", "dbg-val")));
    else {
      const n = this.numberInput(o.label, read, (v) => {
        put(v);
        this.h.save();
      });
      n.min = s.min;
      n.max = s.max;
      n.step = s.step;
      head.append(n, this.el("span", "dbg-unit", o.unit ?? ""));
    }
    let using = false;
    s.addEventListener("input", () => {
      using = true;
      if (out) out.textContent = o.text!(+s.value);
      if (!o.late) put(+s.value);
      this.tick();
    });
    s.addEventListener("change", () => {
      if (o.late) put(+s.value);
      using = false;
      this.h.save();
      this.tick();
    });
    this.ticks.push(() => {
      s.disabled = !!o.off?.();
      if (using) return;
      s.value = String(read());
      s.style.setProperty("--fill", `${((+s.value - o.min) / (o.max - o.min)) * 100}%`);
      if (out) out.textContent = o.text!(o.get());
    });
    r.append(head, s);
    this.into.append(r);
  }
  private tiles(names: string[]) {
    const box = this.el("div", "dbg-tiles");
    const out = names.map((n) => {
      const t = this.el("div"), b = this.el("b", "", "–");
      t.append(b, this.el("small", "", n));
      box.append(t);
      return b;
    });
    this.into.append(box);
    return out;
  }
  private select(label: string, groups: Record<string, [id: string, name: string][]>) {
    const s = this.el("select", "dbg-select");
    s.setAttribute("aria-label", label);
    for (const [name, list] of Object.entries(groups)) {
      if (!list.length) continue;
      const g = this.el("optgroup");
      g.label = name;
      g.append(...list.map(([id, n]) => new Option(n, id)));
      s.append(g);
    }
    return s;
  }
  /** one list per part of a look (a betta's tail, pattern, color) */
  private lookEditor(species: SpeciesId, variant: string, change: (variant: string) => void) {
    const box = this.el("div", "dbg-parts");
    for (const part of lookParts(species, variant)) {
      const lab = this.el("label", "dbg-part"), sel = this.el("select", "dbg-select");
      lab.append(this.el("span", "", part.label), sel);
      for (const o of part.options) sel.add(new Option(o.name, o.id));
      sel.value = part.value;
      sel.addEventListener("change", () => change(withLookPart(species, variant, part.key, sel.value)));
      box.append(lab);
    }
    return box;
  }

  // ------------------------------------------------------------ Game
  private game() {
    const { h } = this, { state } = h.tank;
    this.group("Performance");
    const [fps, calls, tris, ratio] = this.tiles(["FPS", "Draw Calls", "Triangles", "Resolution"]);
    let n = 0;
    this.ticks.push(() => {
      if (n++ % 4) return; // (once a second: it is an average)
      const s = h.sample(true);
      if (!s) return;
      fps.textContent = String(Math.round(s.fps));
      calls.textContent = String(Math.round(s.calls));
      tris.textContent = s.triangles >= 1e6 ? `${(s.triangles / 1e6).toFixed(2)}M` : `${Math.round(s.triangles / 1000)}k`;
      ratio.textContent = `${s.ratio.toFixed(2)}×`;
    });

    this.group("Time");
    // (in minutes, so it reaches every minute up to 11:59 PM; the hundredth keeps rounding off the minute before)
    this.range({ label: "Time of Day", min: 0, max: 24 * 60 - 1, step: 1, get: () => Math.floor(gameHour(state.time) * 60 + 0.01), set: (v) => h.setHour((v + 0.01) / 60), text: (v) => hourText(v / 60), late: true });
    this.buttons(["Dawn", () => h.setHour(5)], ["Morning", () => h.setHour(8)], ["Noon", () => h.setHour(12)], ["Dusk", () => h.setHour(19)], ["Night", () => h.setHour(22)]);
    this.into.append(this.el("label", "dbg-label", "Game Speed"));
    this.seg("Game Speed", SPEEDS.map((k) => `${k}×`), SPEEDS.indexOf(h.speed()), (i) => h.setSpeed(SPEEDS[i]));
    this.note("The clock only jumps forward. Speed goes back to 1× when the page reloads.");

    this.group("Money");
    this.counter("Balance", () => +fmtMoney(state.cents).replace(/,/g, ""), (v) => (state.cents = Math.round(v * 100)), 10, "$");
    const pay = (d: number) => this.act(() => (state.cents += d * 100));
    this.toggle("Infinite Money", () => freeShop.on, (on) => (freeShop.on = on), () => "Buy anything, in the Shop or from a player: nothing is taken from the balance, and tank size, needed gear and pet hours don't matter. Off again when the page reloads.");
    this.buttons(["+$100", pay(100)], ["+$1,000", pay(1000)], ["Midnight Payout Now", () => h.payoutNow()]);

    this.group("Camera");
    this.toggle("Free-Fly Camera", () => h.noclip(), (on) => {
      h.setNoclip(on);
      if (on) this.close(); // out of the way, to fly
    }, () => "Fly anywhere, also through the glass.");

    this.group("Snapshot");
    const when = this.el("p", "dbg-note");
    const read = (): { at: number; save: string } | null => {
      try { return JSON.parse(sessionStorage.getItem(SNAPSHOT_KEY) ?? "null"); } catch { return null; }
    };
    const box = this.buttons(["Take Snapshot", () => {
      try {
        sessionStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ at: Date.now(), save: h.exportSave() }));
        h.toast("Snapshot taken.");
      } catch {
        h.toast("There's no room for a snapshot in this browser.");
      }
      show();
    }], ["Go Back to It", () => {
      const s = read();
      if (!s) return;
      confirmPopup("Go Back to the Snapshot", "Everything since then is lost, in all your tanks. The page reloads.", "Go Back", () => {
        const err = h.importSave(s.save);
        if (err) h.toast(err);
      });
    }]);
    const show = () => {
      const s = read();
      (box.lastElementChild as HTMLButtonElement).disabled = !s;
      when.textContent = s ? `Taken at ${new Date(s.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}. It lasts until this browser tab is closed.` : "Keep the whole game as it is now, try things out, then go back to it.";
    };
    show();
    this.into.append(when);
  }

  // ------------------------------------------------------------ Water
  private water() {
    const { h } = this, { tank } = h, e = tank.state.env;
    this.group("Readings");
    this.range({ label: "Cleanliness", min: 0, max: 100, step: 1, unit: "%", hold: "cleanliness", get: () => e.cleanliness, set: (v) => (e.cleanliness = v) });
    this.range({ label: "Oxygen", min: 0, max: 100, step: 1, unit: "%", hold: "oxygen", get: () => e.oxygen, set: (v) => (e.oxygen = v) });
    this.range({ label: "Temperature", min: 14, max: 34, step: 0.1, unit: "°C", hold: "temp", get: () => e.temp, set: (v) => (e.temp = v) });
    this.range({ label: "Salinity", min: 1, max: 1 + SALT_MAX, step: 0.001, unit: "SG", hold: "salt", get: () => tank.env.salinity, set: (v) => { e.salt = +(v - 1).toFixed(4); e.evap = 0; } });
    this.range({ label: "Evaporated", min: 0, max: EVAP_MAX * 100, step: 0.5, unit: "%", off: () => !(e.salt ?? 0), get: () => (e.evap ?? 0) * 100, set: (v) => (e.evap = (e.salt ?? 0) > 0 ? v / 100 : 0) });
    this.range({ label: "Plant Food", min: 0, max: 100, step: 1, unit: "", get: () => e.nutrients ?? 0, set: (v) => (e.nutrients = v) });
    this.range({ label: "Balance", min: 0, max: 100, step: 1, unit: "%", get: () => e.balance ?? 0, set: (v) => (e.balance = v) });
    this.note("Hold keeps a reading where it is, until you let go or reload.");

    this.group("Set All at Once");
    const all = (clean: number, o2: number, temp: number, salt?: number) => this.act(() => {
      h.held.clear();
      Object.assign(e, { cleanliness: clean, oxygen: o2, temp });
      if (salt !== undefined) Object.assign(e, { salt, evap: 0 });
    });
    this.buttons(
      ["Fresh Water", all(100, 100, 25, 0)], [`Sea Water (SG ${sgText(1.024)})`, all(100, 100, 25, 0.024)],
      ["Filthy", all(10, e.oxygen, e.temp)], ["Airless", all(e.cleanliness, 5, e.temp)], ["Cold", all(e.cleanliness, e.oxygen, 16)], ["Hot", all(e.cleanliness, e.oxygen, 33)],
    );

    this.group("Mess");
    const [algae, waste, food] = this.tiles(["Algae Spots", "Waste", "Settled Food"]);
    this.ticks.push(() => {
      algae.textContent = String(tank.cleaning.algae);
      waste.textContent = String(tank.cleaning.waste);
      food.textContent = String(tank.food.settledCount());
    });
    this.buttons(
      ["Add Waste", this.act(() => {
        for (let i = 0; i < 10; i++) {
          const p = tank.somewhere();
          tank.cleaning.addWaste(p.x, p.y, p.z);
        }
      })],
      ["Grow Algae", this.act(() => tank.cleaning.growAlgae(10, tank.brownShare()))],
      ["Clean It All Up", this.act(() => {
        tank.cleaning.wipe();
        tank.shells.clear();
        tank.food.clear();
        e.decay = [];
        e.cleanliness = 100;
        if (h.held.has("cleanliness")) h.held.set("cleanliness", 100);
      })],
    );
    this.note("Algae grows back by itself while the water is dirty.");
  }

  // ------------------------------------------------------------ Pets
  private pets() {
    const { h } = this, { tank } = h, { fish } = tank;
    const each = (fn: (f: Pet) => void) => this.act(() => fish.forEach(fn));
    this.group("Everyone");
    this.buttons(
      ["Heal", each((f) => this.heal(f))], ["Fill Up", each((f) => { f.hunger = f.happiness = 100; })], ["Starve", each((f) => { f.hunger = 5; f.happiness = 40; })],
      ["Make Sick", each((f) => this.sicken(f))], ["Grow Up", each((f) => f.setGrow(1))],
      ["Try to Breed", () => h.breedNow()],
      ["Hatch Eggs", () => {
        if (!tank.eggs.count) h.toast("There are no eggs in this tank.");
        for (const c of tank.eggs.list) if (!c.def.dud) c.t = 1;
      }],
    );
    this.note("Breeding still needs a pair, a healthy tank and some luck.");

    const ids = () => fish.map((f) => f.id).join();
    const drawn = ids();
    this.ticks.push(() => ids() !== drawn && this.render());
    this.group(`In This Tank (${fish.length})`);
    if (!fish.length) this.note("No pets yet. Add some on the Spawn tab.");
    const list = this.into;
    for (const f of fish) {
      const open = f.id === this.petId;
      const b = this.el("button", "dbg-pet"), img = this.el("img"), words = this.el("span"), stat = this.el("small", "dbg-pet-stat");
      img.alt = "";
      showThumb(img, fishThumb(h.renderer, f.def.id, f.variant, true, f.seed));
      words.append(this.el("b", "", f.name), this.el("small", "", petTitle(f.def.id, f.variant)));
      b.append(img, words, stat);
      b.setAttribute("aria-expanded", String(open));
      b.addEventListener("click", () => {
        sound.click();
        this.petId = open ? null : f.id;
        this.render();
      });
      this.ticks.push(() => {
        stat.textContent = f.sick ? "Sick" : f.brood ? "Expecting" : f.grow < 1 ? "Growing" : `${Math.round(f.health)}% Health`;
        stat.classList.toggle("bad", f.sick);
      });
      list.append(b);
      if (open) {
        this.into = this.el("div", "dbg-pet-body");
        this.petControls(f);
        list.append(this.into);
        this.into = list;
      }
    }
  }
  private heal(f: Pet) {
    f.health = 100;
    f.sick = false;
    f.treated = f.critical = 0;
    f.hunger = Math.max(f.hunger, 60);
    f.happiness = Math.max(f.happiness, 60);
  }
  private sicken(f: Pet) {
    f.health = Math.min(f.health, 20);
    f.sick = true;
  }
  private petControls(f: Pet) {
    const { h } = this;
    const pct = (label: string, get: () => number, set: (v: number) => void, min = 0) => this.range({ label, min, max: 100, step: 1, unit: "%", get, set });
    pct("Health", () => f.health, (v) => (f.health = v));
    pct("Food", () => f.hunger, (v) => (f.hunger = v));
    pct("Happiness", () => f.happiness, (v) => (f.happiness = v));
    pct("Growth", () => f.grow * 100, (v) => f.setGrow(v / 100), 20);
    if (h.canCarry(f)) pct("Expecting", () => (f.brood?.t ?? 0) * 100, (v) => {
      if (!v) f.brood = null;
      else if (f.brood) f.brood.t = v / 100;
      else f.brood = { t: v / 100, sire: f.variant };
    });
    const pearl = (f as Pet & { pearl?: { t: number } | null }).pearl;
    if (pearl) pct("Pearl", () => pearl.t * 100, (v) => (pearl.t = v / 100));
    const parts = this.lookEditor(f.def.id, f.variant, (v) => h.restyle(f, v, f.seed));
    // (a pet with a new look is a new model under the same id: draw its card again)
    parts.addEventListener("change", () => this.render());
    if (parts.childElementCount) this.into.append(parts);
    this.buttons(
      ["View", () => h.viewPet(f)],
      ["Heal", this.act(() => this.heal(f))],
      ["Make Sick", this.act(() => this.sicken(f))],
      ["New Pattern", () => { h.restyle(f, f.variant, randomSeed()); this.render(); }],
      ["Duplicate", () => {
        const err = h.spawn({ species: f.def.id, variant: f.variant, seed: f.seed, name: "", count: 1, baby: f.grow < 1, force: true });
        if (err) h.toast(err);
      }],
      // (no health and long past saving: the game does the rest, as it does for a neglected pet)
      ["Let Die", () => { f.sick = f.warned = true; f.health = -100; f.critical = 1e6; }, "danger"],
      ["Remove", () => h.removePet(f), "danger"],
    );
  }

  // ------------------------------------------------------------ Spawn
  private spawner() {
    const { h } = this;
    const pick = (this.pick ??= (() => {
      const species = Object.keys(SPECIES)[0] as SpeciesId;
      return { species, variant: randomVariant(species), seed: randomSeed() };
    })());
    this.group("Pet");
    const top = this.el("div", "dbg-preview"), img = this.el("img"), words = this.el("div");
    img.alt = "";
    showThumb(img, fishThumb(h.renderer, pick.species, pick.variant, true, pick.seed));
    words.append(this.el("b", "", petTitle(pick.species, pick.variant)), this.el("small", "", `${pick.variant} · seed ${pick.seed}`));
    top.append(img, words);
    const sp = this.select("Species", speciesGroups());
    sp.value = pick.species;
    sp.addEventListener("change", () => {
      pick.species = sp.value as SpeciesId;
      pick.variant = randomVariant(pick.species);
      this.render();
    });
    this.into.append(top, sp, this.lookEditor(pick.species, pick.variant, (v) => { pick.variant = v; this.render(); }));
    this.buttons(["Random Look", () => { pick.variant = randomVariant(pick.species); pick.seed = randomSeed(); this.render(); }], ["New Pattern", () => { pick.seed = randomSeed(); this.render(); }]);

    this.group("How");
    const name = this.el("input", "dbg-select");
    name.type = "text";
    name.maxLength = 16;
    name.placeholder = "Name (Random If Empty)";
    name.setAttribute("aria-label", "Name");
    this.into.append(name);
    const counts = [1, 3, 5, 10];
    this.seg("How Many", counts.map((n) => `${n}×`), counts.indexOf(this.count), (i) => (this.count = counts[i]));
    this.seg("Age", ["Grown", "Baby"], +this.baby, (i) => (this.baby = !!i));
    this.toggle("Ignore the Rules", () => this.force, (on) => (this.force = on), () => "Any pet, whatever the tank's size, water and pet limit.");
    const go = this.button("Spawn", () => {
      const err = h.spawn({ ...pick, name: name.value.trim(), count: this.count, baby: this.baby, force: this.force });
      if (err) h.toast(err);
      pick.seed = randomSeed(); // the next one gets its own pattern
      this.render();
    }, "primary dbg-go");
    this.into.append(go);
  }

  // ------------------------------------------------------------ Items
  private items() {
    const { h } = this, { tank } = h, { state } = tank;
    this.group("Tank Size");
    this.seg("Tank Size", SIZES.map((s) => TANK_SIZES[s].name.replace(" Tank", "")), SIZES.indexOf(tankSize()), (i) => {
      h.setTankSize(SIZES[i]);
      this.open();
    });

    this.group("Plants and Decor");
    const all = (kind: string) => CATALOG.filter((c) => c.kind === kind).map((c): [string, string] => [c.id, c.name]);
    const sel = this.select("Item", { Plants: all("plant"), Decor: all("decor") });
    this.into.append(sel);
    this.buttons(["Add to Tank", this.act(() => {
      tank.items.add(sel.value);
      tank.refreshPlants();
    }), "primary"], ["Remove All", () => {
      if (!state.items.length) return h.toast("There's nothing to remove.");
      confirmPopup("Remove All", "Every plant and piece of decor in this tank is gone for good.", "Remove", this.act(() => {
        for (const it of [...state.items]) tank.items.remove(it.uid);
        tank.refreshPlants();
      }));
    }, "danger"]);
    const [placed] = this.tiles(["In This Tank"]);
    this.ticks.push(() => (placed.textContent = String(state.items.length)));

    this.group("Supplies");
    this.counter("Flakes", () => state.food.flake, (v) => (state.food.flake = Math.round(v)), 10);
    this.counter("Pellets", () => state.food.pellet, (v) => (state.food.pellet = Math.round(v)), 10);
    this.counter("Baby Brine Shrimp", () => state.food.brine, (v) => (state.food.brine = Math.round(v)), 10);
    this.counter("Medicine", () => state.medicine, (v) => (state.medicine = Math.round(v)));
    this.counter("Water Conditioner", () => state.conditioner ?? 0, (v) => (state.conditioner = Math.round(v)));
    this.counter("Salt Mix", () => state.saltMix ?? 0, (v) => (state.saltMix = Math.round(v)));

    this.group("Gear");
    const gear = CATALOG.filter((c) => c.kind === "gear" && !c.extraTank && !TANK_UPGRADES[c.id]);
    const own = (ids: string[], on: boolean) => {
      state.gear = [...state.gear.filter((g) => !ids.includes(g)), ...(on ? ids : [])];
      if (on && ids.includes("lid")) state.env.lidOn = true;
      tank.items.rebuildGear();
      h.save();
    };
    const ids = gear.map((c) => c.id);
    this.buttons(["Own All", () => own(ids, true)], ["Own None", () => own(ids, false)]);
    for (const c of gear) {
      this.toggle(c.name, () => state.gear.includes(c.id), (on) => own([c.id], on), () => {
        const water = itemWater(c);
        if (!state.gear.includes(c.id) || gearFits(c.id)) return "";
        return water && water !== tank.env.water ? "Packed away: it's for other water." : "Packed away: it doesn't fit this tank.";
      });
    }
  }
}

/** every species, by kind */
function speciesGroups() {
  const out: Record<string, [string, string][]> = {};
  for (const [id, def] of Object.entries(SPECIES)) {
    const label = def.water === "salt" ? "Saltwater" : def.kind === "fish" ? "Fish" : def.kind === "shrimp" ? "Shrimp & Crabs" : "Snails";
    (out[label] ??= []).push([id, def.name]);
  }
  return out;
}
