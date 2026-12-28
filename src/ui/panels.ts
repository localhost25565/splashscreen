// Supplies sheet (plants, decor, gear, food) + Tank sheet.
// Fish are bought by browsing the pet store tanks (store/petStore.ts).
import type { WebGLRenderer } from "three";
import {
  CATALOG,
  PEARL_COLORS,
  lusterOf,
  pearlFacts,
  pearlTitle,
  pearlValue,
  LIGHT_COLORS,
  LIGHT_LEVELS,
  MOON_LEVELS,
  LIGHT_WHITE,
  maxItems,
  tankAtLeast,
  tankLabel,
  sizeAtLeast,
  tankOrBigger,
  gearFits,
  itemMinTank,
  itemHappyTank,
  petMinTank,
  petHappyTank,
  tankSize,
  MAX_TANKS,
  extraTankPrice,
  CARE,
  SPECIES,
  TANK,
  TANK_SIZES,
  TANK_UPGRADES,
  catalogById,
  lookParts,
  petSellPrice,
  petTitle,
  randomSeed,
  randomVariant,
  withLookPart,
  sexOf,
  grownCm,
  biggestCm,
  cmText,
  itemWater,
  tankWater,
  pptOf,
  sgText,
  petWater,
  SG_RANGE,
  SG_TARGET,
  EVAP_MAX,
  WATER_NAMES,
  WATER_TANK,
  sgOf,
  waterKind,
  type CatalogItem,
  type SpeciesId,
  type WaterKind,
} from "#config";
import type { GameState } from "#save";
import { $, fmtMoney, inhabitants } from "./hud";
import { BEAM_RANGE, lightBarLength } from "#scene/stage";
import { BACKGROUNDS, SUBSTRATES, backgroundTexture, substrateThumb } from "#scene/look";
import { fishThumb, itemThumb, showThumb, type Thumb } from "./thumbs";
import { icon, iconLine, iconText, type IconName } from "./icons";
import { counted, keepNumbers, roll } from "./rolling";
import { titleCase } from "./text";
import { SwipeTabs, swipeBack } from "./swipeTabs";
import { graphics, type GfxMode } from "#graphics";
import { haptics } from "#haptics";
import { CAMERA_SPEEDS, CLOCK_SPOTS, prefs } from "#prefs";
import { sound } from "#audio";
import { SOUNDSCAPE_IDS, SOUNDSCAPES } from "#soundscapes";
import { choicePopup, confirmPopup } from "./popups";

export interface PanelHost {
  state: GameState;
  renderer: WebGLRenderer;
  buyItem(id: string): string | null;
  /** why this stored decor can't go into the tank on screen right now, or null */
  placeBlock(id: string): string | null;
  /** take one out of storage into the tank; an error message, or null */
  placeStored(id: string): string | null;
  /** put a piece of the tank's decor away in storage */
  storeDecor(uid: number): void;
  /** sell pearls from the Pearl Collection (paid at once) */
  sellPearls(ids: number[]): void;
  fishList(): { id: number; name: string; species: SpeciesId; variant: string; seed: number; hunger: number; happiness: number; sick: boolean; treated: boolean; treatLeft: number; health: number; note: string | null; grow?: number; expecting?: boolean; bred?: boolean; since?: number; pearl?: { t: number; q: number } | null }[];
  /** open the Pet Store's Supplies on Food & Care (if the store is open) */
  buyMedicine(): void;
  /** to the Pet Store, open on Supplies → Gear */
  buyGear(): void;
  swimAs(id: number): void;
  /** sell a pet to the Pet Store for `cents` (petSellPrice, as the player was shown it) */
  sellPet(id: number, cents: number): void;
  /** the Breeder Box for this pet: "in" it, "out" of it (and it could go in), or null (no box, or it can't use one) */
  breederState(id: number): "in" | "out" | null;
  /** move a pet into the Breeder Box or let it out; an error message, or null */
  toggleBreeder(id: number): string | null;
  /** move a pet into another of the player's tanks; returns an error message, or null */
  moveToTank(id: number, tank: number): string | null;
  /** go to another tank (saves, swaps and reloads behind the loading screen) */
  goToTank(tank: number): void;
  renameTank(tank: number, name: string): void;
  /** open the Collection (every species, found or not; ui/journal.ts) from the Inhabitants tab */
  openCollection(): void;
  rename(id: number, name: string): void;
  treat(id: number): string | null;
  useConditioner(): string | null;
  /** salt water (see config/water.ts): the salinity and how far the water level has dropped */
  saltInfo(): { sg: number; water: WaterKind; evap: number; ato: boolean; meter: 0 | 1 | 2; dosing: boolean };
  /** pour in a dose of salt mix; an error message, or null */
  useSalt(): string | null;
  /** top the water back up with fresh water */
  topOff(): void;
  /** swap half the water for fresh water (halves the salt) */
  waterChange(): void;
  envInfo(): { capacity: number; bioload: number; filter: number; plants: number };
  /** Tank Light: how well plants use its color (1 = white), and how many more plants it wants than the tank has */
  lightInfo(): { spectrum: number; excess: number; wants: number; plants: number };
  resetGame(): void;
  /** show or hide one of your tanks from friends (online play only) */
  setTankHidden(tank: number, hidden: boolean): void;
  /** how many pets tank i still holds (in the water, or escaped from the tank): it can't be removed until none */
  tankPets(tank: number): number;
  /** remove tank i for good (with its plants, decor and gear). Null when done, else why not */
  removeTank(tank: number): string | null;
  /** Settings → Sync now (null when this copy of the game has no online server) */
  sync: null | {
    run(): Promise<string | null>;
    last(): number;
    name(): string | null;
    /** cloud save: the same game on every device signed in as this player */
    cloud: {
      /** a line about where it stands (synced when, off, another device newer) */
      status(): string;
      /** there is an online player to sync as */
      available(): boolean;
      on(): boolean;
      setOn(on: boolean): void;
      /** another device saved newer progress and the player hasn't chosen yet */
      conflict(): boolean;
      /** ask again which game to keep */
      choose(): void;
    };
  };
  /** Settings → Transfer code (null when this copy of the game has no online server) */
  transfer: null | {
    /** upload the save; the code to type on the other device, or an error message */
    make(): Promise<{ code: string; minutes: number } | { error: string }>;
    /** fetch the save behind a code and load it (the page reloads); null on success, else why not */
    use(code: string): Promise<string | null>;
  };
  toast(msg: string): void;
  /** the saved game as text */
  exportSave(): string;
  /** replace the saved game with imported text and reload; returns an error message, or null */
  importSave(raw: string): string | null;
  setLook(kind: "background" | "substrate", id: string): void;
  buyLook(kind: "background" | "substrate", id: string): string | null;
  setFrame(style: "framed" | "glass"): void;
  /** fill the tank with scenery around the player's things, or leave it open */
  setScape(style: "lush" | "open"): void;
  onChange(): void;
}

/** Hidden debug panel (hold the Settings button for 4 s): everything it can do to the running game. */
export interface DebugHost {
  addMoney(cents: number): void;
  /** jump forward to the next time the in-game clock reads this hour (0..24) */
  setHour(hour: number): void;
  checkinNow(): void;
  /** free-fly camera: fly through the walls and tank (WASD, Space/E up, Shift/Q down, drag to look, R resets) */
  noclip(): boolean;
  setNoclip(on: boolean): void;
  setWater(k: "cleanliness" | "oxygen" | "temp" | "salt" | "evap", value: number): void;
  /** add `count` pets of one look (the first with `seed` and `name`, if given); an error message, or null */
  spawn(species: SpeciesId, variant: string, seed: number, name: string, count: number): string | null;
  /** simulation speed multiplier (1 = normal) */
  speed(): number;
  setSpeed(k: number): void;
  healAll(): void;
  makeSick(): string | null;
  setNeeds(hunger: number, happiness: number): void;
}

type Tab = "food" | "decor" | "gear";
// three groups, side by side in a fixed row: what your pets need, how the tank looks, and the equipment
const TABS: [Tab, string, IconName][] = [
  ["food", "Food & Care", "feed"],
  ["decor", "Decor", "plant"],
  ["gear", "Gear", "wrench"],
];
const SWIPE_HINT_KEY = "vivaria.swipeHint";
const SHOP_FOLD_KEY = "vivaria.shopFolded";
/**
 * Gear grouped into upgrade chains by `requires` (Lv 1 → Lv 2 → Lv 3, Small → Medium → Large Tank), in catalog order;
 * gear outside any chain is a chain of one.
 */
function upgradeChains(gear: CatalogItem[]): CatalogItem[][] {
  const next = new Map<string, CatalogItem>();
  for (const c of gear) if (c.requires) next.set(c.requires, c);
  const out: CatalogItem[][] = [];
  for (const c of gear) {
    if (c.requires && gear.some((x) => x.id === c.requires)) continue; // a later level: it joins its first level's chain
    const chain = [c];
    for (let n = next.get(c.id); n; n = next.get(n.id)) chain.push(n);
    out.push(chain);
  }
  return out;
}
/** a list of strings kept on this device under `key` (empty when there is none, or it can't be read) */
function readList(key: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
/** every sheet (a full page on phones, a side panel that pulls out into one on desktop); only one is open at a time */
const SHEETS = ["shop", "tankPanel", "settingsPanel", "playersPanel", "journalPanel", "storagePanel", "inboxPanel"] as const;
/** which sheets were left as full pages (desktop), saved on the device so each opens at the size you left it */
const PAGES_KEY = "vivaria.pages.v1";
const fullPages = new Set<string>(readList(PAGES_KEY));
function rememberPage(id: string, on: boolean) {
  if (on) fullPages.add(id);
  else fullPages.delete(id);
  try {
    localStorage.setItem(PAGES_KEY, JSON.stringify([...fullPages]));
  } catch {
    /* private mode: remembered until the page reloads */
  }
}
/** make a sheet a full page or a side panel, and name its grip for what a click does next */
function showAsPage(sheet: HTMLElement, on: boolean) {
  sheet.classList.toggle("page", on);
  sheet.querySelector(".sheet-grip")?.setAttribute("aria-label", on ? "Shrink to a Side Panel" : "Expand to Full Screen");
}
// Tank: how the water is doing, the equipment, and your pets
const TANK_TABS: [string, IconName][] = [
  ["Inhabitants", "fish"],
  ["Water", "bubbles"],
  ["Equipment", "wrench"],
];

export class Panels {
  private shopTabs: SwipeTabs;
  private tankTabs: SwipeTabs;
  /** redraws the open Settings page's graphics choice (one listener for every time Settings is drawn) */
  private gfxSync: (() => void) | null = null;
  private syncShow: (() => void) | null = null;
  /** the cloud save's status changed: redraw it if Settings is open */
  refreshSync() {
    this.syncShow?.();
  }
  /** the pet whose profile page shows on the Tank sheet (in place of its tabs), or null for the tabs */
  private profilePet: number | null = null;
  /** the My Aquariums list shows on the Tank sheet (in place of its tabs), opened from the tank's name in the header */
  private tanksPage = false;
  /** the Tank sheet shows a page reached from somewhere else (a pet's profile or My Aquariums) instead of its tabs */
  private get subPage() {
    return this.profilePet !== null || (this.tanksPage && !this.solo);
  }
  /** in Watch mode Inhabitants, Water, Equipment and My tanks are panels of their own, each opened from the Tank menu: no tabs,
   *  and a layout made for that one thing. Outside it they are the tabs of one Tank sheet */
  private get solo() {
    return document.documentElement.classList.contains("watching");
  }
  /** the HUD's gauge grid: lives on the Water tab, detached while another tab shows */
  private gaugesEl = $("gauges");
  constructor(private host: PanelHost) {
    document.querySelectorAll<HTMLButtonElement>("[data-close]").forEach((b) =>
      b.addEventListener("click", () => this.close(b.dataset.close!)),
    );
    for (const id of SHEETS) this.pullable($(id), id);
    this.shopTabs = new SwipeTabs($("shopTabs"), $("shopGrid"), TABS.map(([, l, ic]) => [l, ic]), () => this.renderShop());
    this.tankTabs = new SwipeTabs($("tankTabs"), $("tankBody"), TANK_TABS, () => this.renderTank());
    this.tankTabs.enabled = () => !this.subPage && !this.solo; // a pet's profile or My Aquariums swipes back to the tabs instead
    $("tankBack").innerHTML = CHEV_LEFT;
    $("tankBack").addEventListener("click", () => this.back());
    // the tank's name in the header opens My Aquariums: every tank, to go to one, rename or remove it
    $("tankSwitch").insertAdjacentHTML("beforeend", CHEV_DOWN);
    $("tankSwitch").addEventListener("click", () => {
      sound.click();
      this.showTanks(true);
    });
    $("tankCollection").addEventListener("click", () => {
      sound.click();
      this.host.openCollection();
    });
    // on a pet's profile the header is its name, with a pencil beside it to rename it
    $("tankRename").innerHTML = icon("pencil");
    $("tankRename").addEventListener("click", () => {
      const f = this.host.fishList().find((p) => p.id === this.profilePet);
      if (!f) return;
      confirmPopup("Rename Pet", `What should ${f.name} be called?`, "Save", (n) => {
        this.host.rename(f.id, n);
        this.renderTank();
      }, f.name, false);
    });
    swipeBack($("tankBody"), () => this.subPage, (dx) => this.back(dx));
    graphics.onChange(() => this.gfxSync?.());
  }

  private get tab(): Tab {
    return TABS[this.shopTabs.index][0];
  }

  /** first time Supplies opens on this device: nudge the grid sideways with a "swipe" tip */
  private swipeHint() {
    try {
      if (localStorage.getItem(SWIPE_HINT_KEY)) return;
      localStorage.setItem(SWIPE_HINT_KEY, "1");
    } catch {
      return;
    }
    const sheet = $("shop");
    const tip = document.createElement("div");
    tip.className = "swipe-tip";
    tip.innerHTML = iconText("wave", "Swipe to Switch Tabs");
    sheet.appendChild(tip);
    setTimeout(() => $("shopGrid").querySelector(".grid")?.classList.add("nudge"), 350);
    setTimeout(() => tip.classList.add("out"), 3200);
    setTimeout(() => tip.remove(), 3700);
  }

  /**
   * Pulling a sheet by its header (or, on desktop, the grip on its left edge).
   * Phones: it's a full page; pull it down to close it.
   * Desktop: it opens as a side panel. Pull it left (or click its grip) to make it a full page, pull it right to turn
   * it back into a panel, and from the panel pull right again to close it.
   */
  private pullable(sheet: HTMLElement, id: string) {
    const side = matchMedia("(min-width: 700px) and (pointer: fine)");
    const grip = document.createElement("button");
    grip.className = "sheet-grip";
    sheet.appendChild(grip);
    const setPage = (on: boolean) => {
      showAsPage(sheet, on);
      rememberPage(id, on);
    };
    setPage(fullPages.has(id));
    // the keyboard's way in (pointer presses are handled below, and their click has a detail)
    grip.addEventListener("click", (e) => { if (e.detail === 0) setPage(!sheet.classList.contains("page")); });

    let pid = -1, wide = false, x0 = 0, y0 = 0, d = 0, t0 = 0, w0 = 0, panelW = 0, pageW = 0, onGrip = false, moved = false;
    sheet.addEventListener("pointerdown", (e) => {
      if (pid !== -1 || e.button !== 0) return;
      if (side.matches && document.documentElement.classList.contains("watching")) return; // there it has one size and place
      const t = e.target as HTMLElement;
      onGrip = t === grip;
      if (!onGrip && (!t.closest(".sheet-head") || t.closest("button"))) return;
      pid = e.pointerId;
      wide = side.matches;
      x0 = e.clientX;
      y0 = e.clientY;
      d = 0;
      moved = false;
      t0 = e.timeStamp;
      sheet.setPointerCapture(pid);
    });
    sheet.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pid) return;
      d = wide ? e.clientX - x0 : e.clientY - y0; // + is toward closed
      if (!moved) {
        if (Math.abs(d) < 6) return;
        moved = true;
        sheet.style.animation = "none";
        sheet.style.transition = "none";
        if (wide) {
          const was = sheet.classList.contains("page");
          w0 = sheet.offsetWidth;
          sheet.classList.remove("page");
          panelW = sheet.offsetWidth;
          sheet.classList.add("page");
          pageW = sheet.offsetWidth;
          sheet.classList.toggle("page", was);
          sheet.style.width = w0 + "px";
        }
      }
      if (!wide) {
        sheet.style.transform = `translateY(${Math.max(0, d)}px)`;
        return;
      }
      const w = Math.min(pageW, w0 - d);
      sheet.style.width = Math.max(panelW, w) + "px";
      sheet.style.transform = w < panelW ? `translateX(${panelW - w}px)` : ""; // narrower than a panel: slide away
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      pid = -1;
      const up = e.type === "pointerup";
      if (!moved) {
        if (up && onGrip) setPage(!sheet.classList.contains("page"));
        return;
      }
      const v = d / Math.max(1, e.timeStamp - t0); // px per ms, + is toward closed
      const w = w0 - d;
      const page = sheet.classList.contains("page");
      let to: "page" | "panel" | "close" | "stay" = "stay";
      if (up && !wide && ((v > 0.6 && d > 80) || d > sheet.offsetHeight * 0.3)) to = "close";
      else if (up && wide) {
        if (v < -0.5) to = "page";
        else if (v > 0.6 && d > 60) to = page && w > panelW * 0.8 ? "panel" : "close";
        else if (w < panelW - 110) to = "close";
        else to = w > panelW + (pageW - panelW) * (page ? 0.7 : 0.25) ? "page" : "panel";
      }

      sheet.style.transition = "";
      if (to === "close") {
        sheet.style.transition = "transform 0.18s ease-out";
        sheet.style.transform = wide ? "translateX(100%)" : "translateY(100%)";
        this.closeTimers.set(id, window.setTimeout(() => {
          this.close(id, true);
          sheet.style.transform = sheet.style.transition = sheet.style.animation = sheet.style.width = "";
        }, 170));
        return;
      }
      sheet.style.transition = "width 0.4s var(--spring-smooth), transform 0.4s var(--spring-smooth)";
      void sheet.offsetWidth;
      if (to !== "stay") setPage(to === "page");
      sheet.style.transform = sheet.style.width = ""; // glides to the class's width
      // the slide-in animation stays off while the sheet is open: turning it back on now would replay it (a flash).
      // close() clears it, so the next open slides in as usual.
    };
    sheet.addEventListener("pointerup", end);
    sheet.addEventListener("pointercancel", end);
  }

  isOpen() {
    return SHEETS.some((id) => this.isShown(id));
  }

  /** the sheet that is showing, if any */
  shown() {
    return SHEETS.find((id) => this.isShown(id)) ?? null;
  }

  /** this sheet is showing (not hidden, not sliding out) */
  isShown(id: (typeof SHEETS)[number]) {
    const c = $(id).classList;
    return !c.contains("hidden") && !c.contains("closing");
  }

  private closeTimers = new Map<string, number>();

  /** hide a sheet; unless `instant`, it plays its slide-out first */
  close(id?: string, instant = false) {
    for (const k of SHEETS) {
      if (id && id !== k) continue;
      const el = $(k);
      if (el.classList.contains("hidden")) continue;
      clearTimeout(this.closeTimers.get(k));
      const done = () => {
        el.classList.remove("closing");
        el.classList.add("hidden");
        el.style.animation = el.style.transition = ""; // re-arm the slide-in (switched off while dragging) for the next open
      };
      if (instant) { done(); continue; } // with Reduce Motion the slide-out is a quick dissolve (styles.css)
      el.style.animation = "";
      el.classList.add("closing");
      this.closeTimers.set(k, window.setTimeout(done, 200));
    }
  }

  /** show a sheet, canceling any slide-out in flight. Only one sheet is open at a time: any other one goes away at once
   *  (no slide-out, so the two never show on top of each other) */
  private reveal(id: string) {
    for (const k of SHEETS) if (k !== id) this.close(k, true);
    clearTimeout(this.closeTimers.get(id));
    const el = $(id);
    el.classList.remove("closing");
    // a fresh open takes the size it was left at, and drops anything a drag left behind
    if (el.classList.contains("hidden")) showAsPage(el, fullPages.has(id));
    el.style.transform = el.style.width = "";
    if (el.classList.contains("hidden")) el.classList.remove("hidden");
    // how wide this browser's scrollbar is (0 where it floats over the page): the right margin makes room for it
    const body = el.querySelector<HTMLElement>(".sheet-body")!;
    el.style.setProperty("--bar", `${body.offsetWidth - body.clientWidth}px`);
  }

  /** show a sheet whose contents another module draws (the Players sheet, ui/players.ts) */
  openSheet(id: (typeof SHEETS)[number]) {
    this.reveal(id);
  }

  /** the storage (from Tank → Equipment): decor put away, shared by all tanks, and the decor this tank has out */
  openStorage() {
    this.reveal("storagePanel");
    this.renderStorage();
  }

  renderStorage() {
    const s = this.host.state;
    const grid = document.createElement("div");
    grid.className = "grid shop-grid";
    const used = s.items.length, max = maxItems();
    const room = document.createElement("div");
    room.className = "shop-room" + (used >= max ? " full" : "");
    room.innerHTML = `<span>${iconText("aquarium", "Room in This Tank")}</span><b data-roll="room"></b><div class="bar"><i data-roll="roomBar"></i></div>`;
    room.querySelector("b")!.textContent = `${used} / ${max}`;
    room.querySelector<HTMLElement>(".bar i")!.style.width = `${Math.min(100, (used / max) * 100)}%`;
    grid.appendChild(room);

    // a heading over its cards, or over a line saying why there are none
    const section = (ic: IconName, title: string, cards: HTMLElement[], empty: string) => {
      const sec = document.createElement("section");
      const h = document.createElement("div");
      h.className = "shop-section";
      h.innerHTML = `${iconText(ic, title)}<small></small>`;
      h.querySelector("small")!.textContent = String(cards.length);
      const inner = document.createElement("div");
      inner.className = "shop-sec-grid";
      if (cards.length) inner.append(...cards);
      else {
        const note = document.createElement("p");
        note.className = "shop-note";
        note.textContent = empty;
        inner.appendChild(note);
      }
      sec.append(h, inner);
      grid.appendChild(sec);
    };
    const card = (c: CatalogItem, count: number, label: string, block: string | null, act: () => void) => {
      const el = document.createElement("div");
      el.className = "card shop-card";
      el.innerHTML = `<div class="stage"><img class="thumb" alt=""><span class="have"></span></div><div class="info"><h3></h3></div><button class="buy use"></button>`;
      showThumb(el.querySelector("img")!, itemThumb(this.host.renderer, c.id));
      const have = el.querySelector<HTMLElement>(".have")!;
      have.textContent = `× ${count}`;
      have.dataset.roll = `${label}:${c.id}`;
      el.querySelector("h3")!.textContent = c.name;
      const b = el.querySelector("button")!;
      b.textContent = block ?? label;
      if (block) {
        b.disabled = true;
        b.classList.add("blocked");
      }
      b.addEventListener("click", () => {
        sound.click();
        act();
        this.renderStorage();
      });
      return el;
    };
    const decor = CATALOG.filter((c) => c.kind === "decor");
    const stored = decor.flatMap((c) => {
      const n = s.storage?.[c.id] ?? 0;
      return n ? [card(c, n, "Put in Tank", this.host.placeBlock(c.id), () => {
        const err = this.host.placeStored(c.id);
        if (err) this.host.toast(err);
      })] : [];
    });
    const out = decor.flatMap((c) => {
      const mine = s.items.filter((it) => it.id === c.id);
      return mine.length ? [card(c, mine.length, "Store", null, () => this.host.storeDecor(mine[mine.length - 1].uid))] : [];
    });
    // the Pearl Collection: each pearl (a pearly ball drawn in CSS, its size, shape and luster) to keep or sell
    const pearls = [...(s.pearls ?? [])].reverse(); // newest first
    const worth = (p: (typeof pearls)[number]) => pearlValue(p, SPECIES[p.sp]?.pearls);
    const pearlCards = pearls.map((p) => {
      const el = document.createElement("div");
      el.className = "card shop-card pearl-card";
      el.innerHTML = `<div class="stage pearl-stage"><span class="pearl-gem"></span><span class="have"></span></div><div class="info"><h3></h3><small class="need"></small><small class="need from"></small></div><button class="buy"></button>`;
      const c = PEARL_COLORS[p.c];
      const gem = el.querySelector<HTMLElement>(".pearl-gem")!;
      gem.classList.add(`sh-${p.sh}`, `lu-${lusterOf(p.q).name.toLowerCase()}`);
      gem.style.setProperty("--pc", `#${c.hex.toString(16).padStart(6, "0")}`);
      gem.style.setProperty("--pg", `#${c.glow.toString(16).padStart(6, "0")}`);
      // bigger pearls look bigger
      gem.style.setProperty("--ps", String(Math.min(1.25, Math.max(0.55, p.mm / 8))));
      el.querySelector(".have")!.textContent = `${p.mm.toFixed(1)} mm`;
      el.querySelector("h3")!.textContent = pearlTitle(p);
      el.querySelector(".need")!.textContent = pearlFacts(p).split(" · ")[1];
      el.querySelector(".from")!.textContent = `From ${p.from} the ${SPECIES[p.sp]?.name ?? "shellfish"}`;
      const b = el.querySelector("button")!;
      b.innerHTML = `${icon("money")} Sell $${fmtMoney(worth(p))}`;
      b.addEventListener("click", () => {
        sound.click();
        this.host.sellPearls([p.id]);
        this.renderStorage();
      });
      return el;
    });
    const pearlSection = () => {
      section("pearl", "Pearl Collection", pearlCards, "No pearls yet. Pearl oysters and freshwater mussels (Pet Store) grow them: when one's ready it glints in the open shell. Tap the shell gently while it's open to harvest it.");
      if (pearls.length < 2) return;
      // sell the lot at once
      const total = pearls.reduce((a, p) => a + worth(p), 0);
      const all = document.createElement("button");
      all.className = "btn pearl-sell-all";
      all.innerHTML = `${icon("money")} Sell All ${pearls.length} · $${fmtMoney(total)}`;
      all.addEventListener("click", () => {
        confirmPopup(`Sell All ${pearls.length} Pearls?`, `The jeweler pays $${fmtMoney(total)} for the whole collection.`, "Sell All", () => {
          this.host.sellPearls(pearls.map((p) => p.id));
          this.renderStorage();
        });
      });
      grid.lastElementChild!.querySelector(".shop-section")!.appendChild(all);
    };
    if (pearls.length) pearlSection();
    section("storage", "In Storage", stored, "Nothing put away yet. Decor you store here can go into any of your tanks.");
    section("decor", "In This Tank", out, "This tank has no decor out.");
    if (!pearls.length) pearlSection();
    const body = $("storageBody");
    const y = body.scrollTop, moveOn = keepNumbers(body);
    body.replaceChildren(grid);
    body.scrollTop = y;
    moveOn();
  }

  /** the Supplies sheet (plants, decor, gear, food); fish are bought in the pet store */
  openShop(tab?: number) {
    if (tab !== undefined) this.shopTabs.index = tab;
    this.reveal("shop");
    this.renderShop();
    this.swipeHint();
  }

  /** the Tank sheet open on one pet's card (from a message in the inbox) */
  openPet(id: number) {
    this.openTank();
    this.showPet(id);
  }

  /** the Tank sheet open on one of its tabs */
  openTankTab(tab: "Inhabitants" | "Water" | "Equipment") {
    this.tankTabs.index = TANK_TABS.findIndex(([t]) => t === tab);
    this.openTank();
    $("tankBody").scrollTop = 0;
  }

  /** the Tank sheet open on My Aquariums */
  openTanks() {
    this.openTank();
    this.showTanks(true);
  }

  /** redraw My Aquariums if it is showing (a tank was bought, removed or renamed) */
  renderTanks() {
    if (this.tanksPage && this.isShown("tankPanel")) this.renderTank();
  }

  /** the My Aquariums page: every tank the player owns, go to one, rename or remove it, or hide it from friends */
  private tanksList(body: HTMLElement) {
    const s = this.host.state;
    const thumb = { tiny: "tankExtra", small: "tankS", medium: "tankM", large: "tankL" } as const;
    s.tanks.forEach((t, i) => {
      const here = i === s.active;
      // the tank you're looking at is live: its pets and items are the running ones, not the saved copy
      const pets = here ? this.host.fishList().length : t.fish.filter((f) => !f.dead).length;
      const items = here ? s.items.length : t.items.length;
      const size = TANK_SIZES[here ? s.tank ?? "tiny" : t.tank];
      const away = Math.max(0, Math.round((Date.now() - t.savedAt) / 60000));
      const card = document.createElement("div");
      card.className = "tank-card mine" + (here ? " here" : "");
      // a big picture; the name with the tank's size under it; how full it is (pets, plants & decor) as meters; a footer
      // with when it was last visited (or the Here badge) and the friends switch
      card.innerHTML = `<div class="tc-pic"><img alt=""></div>`
        + `<div class="tc-main"><h3><span></span><button class="tc-rename" aria-label="Rename">${icon("pencil")}</button></h3>`
        + `<small class="tc-size"></small><div class="tc-meters"><div class="tc-meter tc-pets" data-word="Pets">${icon("fish")}<span></span><i><b></b></i></div>`
        + `<div class="tc-meter tc-items" data-word="Plants &amp; Decor">${icon("plant")}<span></span><i><b></b></i></div></div>`
        + `<div class="tc-foot"><small class="tc-when"></small></div></div>`;
      showThumb(card.querySelector("img")!, itemThumb(this.host.renderer, thumb[here ? s.tank ?? "tiny" : t.tank]));
      card.querySelector("h3 span")!.textContent = t.name;
      card.querySelector(".tc-size")!.textContent = size.name;
      const meter = (sel: string, n: number, max: number, label: string) => {
        const m = card.querySelector<HTMLElement>(sel)!;
        m.querySelector("span")!.textContent = `${n}/${max}`;
        m.querySelector("b")!.style.width = `${Math.min(100, (n / Math.max(1, max)) * 100)}%`;
        m.classList.toggle("full", n >= max);
        m.setAttribute("aria-label", `${n} of ${max} ${label}`);
        m.title = `${n} of ${max} ${label}`;
      };
      meter(".tc-pets", pets, size.maxPets, "Inhabitants");
      meter(".tc-items", items, size.maxItems, "plants & decor");
      // the tank you're in has its "Here" badge instead
      // online play: whether friends can see this tank (tap to switch)
      if (this.host.sync) {
        const share = document.createElement("button");
        share.className = "tc-share" + (t.hidden ? " off" : "");
        share.innerHTML = iconText(t.hidden ? "eyeOff" : "look", t.hidden ? "Hidden from Friends" : "Friends Can See It");
        share.setAttribute("aria-pressed", String(!t.hidden));
        share.addEventListener("click", (e) => {
          e.stopPropagation();
          sound.click();
          this.host.setTankHidden(i, !t.hidden);
          this.host.toast(t.hidden ? `${t.name} is hidden from friends.` : `Friends can see ${t.name} again.`);
          this.renderTank();
        });
        card.querySelector(".tc-foot")!.appendChild(share);
      }
      if (!here) card.querySelector(".tc-when")!.textContent = away < 1 ? "Visited Just Now" : away < 60 ? `Visited ${away} Min Ago` : `Visited ${Math.floor(away / 60)} Hr Ago`;
      // with more than one tank, any of them can be removed (typing its name to confirm); one with pets can't until
      // they are moved to another tank or sold
      if (s.tanks.length > 1) {
        const del = document.createElement("button");
        del.className = "tc-remove";
        del.setAttribute("aria-label", `Remove ${t.name}`);
        del.innerHTML = icon("trash");
        del.addEventListener("click", (e) => {
          e.stopPropagation();
          const n = this.host.tankPets(i);
          if (n > 0) {
            sound.nope();
            this.host.toast(`${t.name} still has ${inhabitants(n)}: move ${n === 1 ? "it" : "them"} to another tank or sell ${n === 1 ? "it" : "them"} first.`);
            return;
          }
          confirmPopup(
            `Remove ${t.name}?`,
            `It goes for good, with its plants, decor and gear. This can't be undone. Type the tank's name to confirm.`,
            "Remove",
            () => {
              const err = this.host.removeTank(i);
              if (err) this.host.toast(err);
              else this.renderTank();
            },
            undefined,
            true,
            t.name,
          );
        });
        card.querySelector("h3")!.appendChild(del);
      }
      card.querySelector(".tc-rename")!.addEventListener("click", (e) => {
        e.stopPropagation();
        confirmPopup("Rename Tank", "What should this tank be called?", "Save", (n) => {
          this.host.renameTank(i, n);
          this.renderTank();
        }, t.name, false);
      });
      if (here) {
        const tag = document.createElement("span");
        tag.className = "tc-here";
        tag.innerHTML = iconText("check", "You're Here");
        card.querySelector(".tc-when")!.replaceWith(tag);
      } else {
        // the whole row switches to this tank
        card.classList.add("go");
        card.setAttribute("role", "button");
        card.tabIndex = 0;
        card.setAttribute("aria-label", `Go to ${t.name}`);
        card.addEventListener("click", () => this.host.goToTank(i));
        card.addEventListener("keydown", (e) => {
          if (e.target === card && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            this.host.goToTank(i);
          }
        });
      }
      body.appendChild(card);
    });
    const foot = document.createElement("p");
    foot.className = "tanks-foot";
    foot.textContent = s.tanks.length < MAX_TANKS
      ? `You have ${s.tanks.length} of ${MAX_TANKS} tanks. Get another one in Supplies → Gear (Extra Tank). Only the tank you're looking at runs; the others count time away.`
      : `You have all ${MAX_TANKS} tanks. Only the tank you're looking at runs; the others count time away.`;
    body.appendChild(foot);
  }

  openSettings() {
    this.reveal("settingsPanel");
    this.renderSettings();
  }

  /** the hidden debug panel: shown in the Settings sheet */
  openDebug(d: DebugHost) {
    this.close();
    this.reveal("settingsPanel");
    $("settingsPanel").querySelector("h2")!.textContent = "Debug";
    const body = $("settingsBody");
    body.innerHTML = "";
    const section = (title: string, buttons: [string, () => void][], extra?: HTMLElement) => {
      const r = document.createElement("div");
      r.className = "row stack";
      r.innerHTML = `<div class="row-head"><div><label></label></div></div><div class="dbg-btns"></div>`;
      r.querySelector("label")!.textContent = title;
      const box = r.querySelector(".dbg-btns")!;
      for (const [label, fn] of buttons) {
        const b = document.createElement("button");
        b.className = "btn ghost";
        b.textContent = label;
        b.addEventListener("click", () => { fn(); sound.click(); });
        box.appendChild(b);
      }
      if (extra) box.appendChild(extra);
      body.appendChild(r);
    };
    const say = (m: string | null) => m && this.host.toast(m);
    section("Money", [["+$1", () => d.addMoney(100)], ["+$10", () => d.addMoney(1000)], ["+$100", () => d.addMoney(10000)], ["+$1000", () => d.addMoney(100000)]]);
    section("Time of Day", [
      ["Morning 6 AM", () => d.setHour(6)], ["Noon 12 PM", () => d.setHour(12)], ["Dusk 7 PM", () => d.setHour(19)],
      ["Night 10 PM", () => d.setHour(22)], ["Dawn 5 AM", () => d.setHour(5)], ["Parent Check-In Now", () => d.checkinNow()],
    ]);
    const fly = document.createElement("button");
    fly.className = "btn ghost";
    const showFly = () => { fly.textContent = d.noclip() ? "Noclip Fly: ON (Tap to Stop)" : "Noclip Fly Camera"; };
    showFly();
    fly.addEventListener("click", () => {
      const on = !d.noclip();
      d.setNoclip(on);
      sound.click();
      if (on) this.close(); // get the panel out of the way to fly
      else showFly();
    });
    section("Camera", [], fly);
    section("Water", [
      ["Clean 100%", () => d.setWater("cleanliness", 100)], ["Dirty 15%", () => d.setWater("cleanliness", 15)],
      ["Oxygen 100", () => d.setWater("oxygen", 100)], ["Oxygen 15", () => d.setWater("oxygen", 15)],
      ["Cold 16°C", () => d.setWater("temp", 16)], ["Warm 25°C", () => d.setWater("temp", 25)], ["Hot 33°C", () => d.setWater("temp", 33)],
      ["Sea Water", () => { d.setWater("salt", 0.024); d.setWater("evap", 0); }], ["Fresh Water", () => { d.setWater("salt", 0); d.setWater("evap", 0); }],
    ]);
    // game speed: fast-forward hunger, water, growth and the clock
    const spd = document.createElement("div");
    spd.className = "seg";
    spd.setAttribute("role", "radiogroup");
    spd.setAttribute("aria-label", "Game Speed");
    for (const k of [1, 2, 5, 10]) {
      const b = document.createElement("button");
      b.textContent = k + "×";
      b.setAttribute("role", "radio");
      const mark = () => spd.querySelectorAll("button").forEach((x) => {
        const on = x.textContent === d.speed() + "×";
        x.classList.toggle("on", on);
        x.setAttribute("aria-checked", String(on));
      });
      b.addEventListener("click", () => { d.setSpeed(k); mark(); sound.click(); });
      spd.appendChild(b);
      queueMicrotask(mark);
    }
    spd.style.width = "100%";
    section("Game Speed", [], spd);
    section("Pets", [
      ["Heal Everyone", () => d.healAll()], ["Make One Sick", () => say(d.makeSick())],
      ["Starve All", () => d.setNeeds(5, 40)], ["Fill All Up", () => d.setNeeds(100, 100)],
    ]);
    body.appendChild(this.debugSpawner(d, say));
  }

  /** debug: spawn any species with exactly the look you pick, part by part, with a live preview */
  private spawnPick: { species: SpeciesId; variant: string; seed: number } | null = null;
  private debugSpawner(d: DebugHost, say: (m: string | null) => void) {
    const r = document.createElement("div");
    r.className = "row stack dbg-spawner";
    r.innerHTML = `<div class="row-head"><div><label>Spawn a Pet</label><small>Pick a species and its look part by part.</small></div></div>
      <div class="dbg-preview"><img alt=""><div><b class="dbg-title"></b><small class="dbg-seed"></small></div></div>
      <select class="dbg-select dbg-species" aria-label="Species"></select>
      <div class="dbg-parts"></div>
      <div class="dbg-btns"><button class="btn ghost dbg-random">Random Look</button><button class="btn ghost dbg-reseed">New Seed</button></div>
      <input class="dbg-select dbg-name" type="text" maxlength="24" placeholder="Name (Random If Empty)" aria-label="Name">
      <div class="dbg-spawn"><div class="seg dbg-count" role="radiogroup" aria-label="How Many"></div><button class="btn primary dbg-go">Spawn</button></div>`;
    const q = <T extends HTMLElement>(sel: string) => r.querySelector<T>(sel)!;
    const spSel = q<HTMLSelectElement>(".dbg-species");
    const partsEl = q(".dbg-parts");
    const img = q<HTMLImageElement>(".dbg-preview img");
    // species, grouped by kind
    const groups: Record<string, HTMLOptGroupElement> = {};
    for (const [id, def] of Object.entries(SPECIES)) {
      const label = def.water === "salt" ? "Saltwater" : def.kind === "fish" ? "Fish" : def.kind === "shrimp" ? "Shrimp & Crabs" : "Snails";
      if (!groups[label]) { groups[label] = document.createElement("optgroup"); groups[label].label = label; spSel.appendChild(groups[label]); }
      groups[label].appendChild(new Option(def.name, id));
    }
    // remember the last pick while the panel is reopened
    const pick = (this.spawnPick ??= { species: spSel.value as SpeciesId, variant: "", seed: randomSeed() });
    if (!pick.variant) pick.variant = randomVariant(pick.species);
    spSel.value = pick.species;
    let count = 1;
    const draw = () => {
      showThumb(img, fishThumb(this.host.renderer, pick.species, pick.variant, true, pick.seed));
      q(".dbg-title").textContent = petTitle(pick.species, pick.variant);
      q(".dbg-seed").textContent = `${pick.variant} · seed ${pick.seed}`;
      partsEl.replaceChildren();
      for (const part of lookParts(pick.species, pick.variant)) {
        const lab = document.createElement("label");
        lab.className = "dbg-part";
        lab.innerHTML = `<span></span><select class="dbg-select"></select>`;
        lab.querySelector("span")!.textContent = part.label;
        const sel = lab.querySelector("select")!;
        for (const o of part.options) sel.add(new Option(o.name, o.id));
        sel.value = part.value;
        sel.addEventListener("change", () => { pick.variant = withLookPart(pick.species, pick.variant, part.key, sel.value); draw(); });
        partsEl.appendChild(lab);
      }
    };
    spSel.addEventListener("change", () => {
      pick.species = spSel.value as SpeciesId;
      pick.variant = randomVariant(pick.species);
      draw();
    });
    q(".dbg-random").addEventListener("click", () => { pick.variant = randomVariant(pick.species); pick.seed = randomSeed(); draw(); sound.click(); });
    q(".dbg-reseed").addEventListener("click", () => { pick.seed = randomSeed(); draw(); sound.click(); });
    const counts = [1, 3, 5];
    radios(q(".dbg-count"), counts.map((n) => "×" + n), counts.indexOf(count), (i) => (count = counts[i]));
    const nameIn = q<HTMLInputElement>(".dbg-name");
    q(".dbg-go").addEventListener("click", () => {
      say(d.spawn(pick.species, pick.variant, pick.seed, nameIn.value.trim(), count));
      sound.click();
      nameIn.value = "";
      pick.seed = randomSeed(); // the next one gets its own pattern
      draw();
    });
    draw();
    return r;
  }

  /** Settings sheet: titled cards (Display, Controls, Sound, Saves and updates), then Start Over in a card of its own */
  renderSettings() {
    $("settingsPanel").querySelector("h2")!.textContent = "Settings";
    const body = $("settingsBody");
    body.innerHTML = "";
    /** where the next rows go: the open group's card */
    let into: HTMLElement = body;
    const group = (ic: IconName, title: string) => {
      into = document.createElement("div");
      into.className = "tgroup";
      into.innerHTML = `<h4>${iconText(ic, title)}</h4>`;
      body.appendChild(into);
    };
    const audioRow = (ic: IconName, label: string, sub: string, onKey: "music" | "sfx", volKey: "musicVol" | "sfxVol", switched?: (on: boolean) => void) => {
      const cur = sound.settings;
      const r = document.createElement("div");
      // title + switch on one line, the description under it, then a full-width volume slider
      r.className = "row stack audio";
      r.innerHTML = `<div class="row-head"><div><label></label><small></small></div><button class="toggle"></button></div><input type="range" min="0" max="100" step="5">`;
      r.querySelector("label")!.innerHTML = iconText(ic, label);
      r.querySelector("small")!.textContent = sub;
      const t = r.querySelector<HTMLButtonElement>("button")!;
      const v = r.querySelector<HTMLInputElement>("input")!;
      t.classList.toggle("on", cur[onKey]);
      v.value = String(Math.round(cur[volKey] * 100));
      fillRange(v);
      v.disabled = !cur[onKey];
      t.addEventListener("click", () => {
        const on = !t.classList.contains("on");
        t.classList.toggle("on", on);
        v.disabled = !on;
        sound.unlock();
        sound.setPref(onKey === "music" ? { music: on } : { sfx: on });
        switched?.(on);
      });
      v.addEventListener("input", () => sound.setPref(volKey === "musicVol" ? { musicVol: +v.value / 100 } : { sfxVol: +v.value / 100 }));
      v.addEventListener("change", () => sound.click());
      into.appendChild(r);
    };
    group("screen", "Display");
    // graphics quality: Low is light on phones, High adds light shafts, motes, caustics and rim-lit fish
    const gr = document.createElement("div");
    gr.className = "row stack";
    gr.innerHTML = `<div><label></label><small></small></div><div class="seg" role="radiogroup" aria-label="Graphics Quality"></div>`;
    gr.querySelector("label")!.innerHTML = iconText("sparkle", "Graphics");
    const sub = gr.querySelector("small")!;
    const seg = gr.querySelector(".seg")!;
    const SUBS = {
      auto: "Picks for your device and drops to Low if the game gets slow",
      low: "Light and smooth: best for phones and older devices",
      high: "Prettier water: light shafts, floating motes, sharper caustics",
    };
    const sync = () => {
      sub.textContent = `${SUBS[graphics.mode]}${graphics.mode === "auto" ? ` (now ${graphics.high ? "High" : "Low"})` : ""}.`;
      seg.querySelectorAll("button").forEach((b) => {
        const on = b.dataset.q === graphics.mode;
        b.classList.toggle("on", on);
        b.setAttribute("aria-checked", String(on));
      });
    };
    for (const [q, label] of [["auto", "Auto"], ["low", "Low"], ["high", "High"]] as [GfxMode, string][]) {
      const b = document.createElement("button");
      b.dataset.q = q;
      b.textContent = label;
      b.setAttribute("role", "radio");
      b.addEventListener("click", () => {
        graphics.setMode(q);
        sound.click();
        sync();
      });
      seg.appendChild(b);
    }
    sync();
    this.gfxSync = () => seg.isConnected && sync();
    into.appendChild(gr);
    // on/off rows. Returns what shows the switch on or off, for one that another setting can change
    const switchRow = (ic: IconName, label: string, sub: string, value: boolean, set: (on: boolean) => void, disabled = false) => {
      const h = document.createElement("div");
      h.className = "row";
      h.innerHTML = `<div style="flex:1"><label></label><small></small></div><button class="toggle" role="switch"></button>`;
      h.querySelector("label")!.innerHTML = iconText(ic, label);
      h.querySelector("small")!.textContent = sub;
      const t = h.querySelector<HTMLButtonElement>("button")!;
      t.setAttribute("aria-label", label);
      const show = (on: boolean) => {
        t.classList.toggle("on", on);
        t.setAttribute("aria-checked", String(on));
      };
      show(value && !disabled);
      t.disabled = disabled;
      t.addEventListener("click", () => {
        const on = !t.classList.contains("on");
        show(on);
        set(on);
      });
      into.appendChild(h);
      return show;
    };
    switchRow("look", "Showcase Look", "Darkness round the tank, sunlight with real shadows, scenery and a camera lens. Off: the plain, evenly lit tank.", graphics.showcase, (on) => {
      graphics.setShowcase(on);
      sound.click();
    });
    switchRow("calm", "Reduce Motion", "Fewer animations: panels and banners appear at once, and loading is a plain fade.", prefs.reducedMotion, (on) => {
      prefs.setReducedMotion(on);
      showGlide(prefs.glide); // (until it's set by hand, the glide goes with this)
    });
    const spot = document.createElement("div");
    spot.className = "row stack";
    spot.innerHTML = `<div><label></label><small>Where the time and date sit on the screen.</small></div><div class="spot-grid" role="radiogroup" aria-label="Clock Position"></div>`;
    spot.querySelector("label")!.innerHTML = iconText("move", "Clock Position");
    spot.hidden = !prefs.wallClock;
    const grid = spot.querySelector(".spot-grid")!;
    const syncSpot = () =>
      grid.querySelectorAll("button").forEach((b) => {
        const on = b.dataset.spot === prefs.wallClockSpot;
        b.classList.toggle("on", on);
        b.setAttribute("aria-checked", String(on));
      });
    for (const p of CLOCK_SPOTS) {
      const b = document.createElement("button");
      b.dataset.spot = p;
      b.setAttribute("role", "radio");
      b.setAttribute("aria-label", titleCase(p));
      b.addEventListener("click", () => {
        prefs.setWallClockSpot(p);
        sound.click();
        syncSpot();
      });
      grid.appendChild(b);
    }
    syncSpot();
    switchRow("clock", "Wallpaper Clock", "Show the time and date in wallpaper mode.", prefs.wallClock, (on) => {
      prefs.setWallClock(on);
      spot.hidden = !on;
    });
    into.appendChild(spot);
    // how the camera answers a drag, the phone's buzz and (touch screens) the left-handed 3D layout
    group("wave", "Controls");
    const speed = document.createElement("div");
    speed.className = "row stack";
    speed.innerHTML = `<div><label></label><small>How fast the view turns when you drag it, and how fast it moves by itself in Watch mode.</small></div><div class="seg" role="radiogroup" aria-label="Camera Speed"></div>`;
    speed.querySelector("label")!.innerHTML = iconText("camera", "Camera Speed");
    const speeds = { slow: "Slow", normal: "Normal", fast: "Fast" };
    radios(speed.querySelector(".seg")!, CAMERA_SPEEDS.map((v) => speeds[v]), CAMERA_SPEEDS.indexOf(prefs.cameraSpeed), (i) => {
      prefs.setCameraSpeed(CAMERA_SPEEDS[i]);
      sound.click();
    });
    into.appendChild(speed);
    const showGlide = switchRow("glide", "Glide After Move/Swipe", "After a quick move or swipe the view keeps turning for a moment, then eases to a stop.", prefs.glide, (on) => prefs.setGlide(on));
    switchRow("swap", "Invert Camera", "The view turns the opposite way to your drag.", prefs.invertCamera, (on) => prefs.setInvertCamera(on));
    switchRow(
      "vibrate",
      "Haptics",
      haptics.supported ? "A short buzz when you feed, buy or earn." : "This browser can't vibrate.",
      haptics.enabled,
      (on) => haptics.set(on),
      !haptics.supported,
    );
    if (!matchMedia("(pointer: fine)").matches) {
      switchRow("joystick", "Controls on the Left", "Fish cam: action and exit buttons on the left, joystick on the right.", prefs.leftHanded, (on) => prefs.setLeftHanded(on));
    }
    group("soundOn", "Sound");
    // what plays behind the game (only shown while the music is on)
    const scapes = document.createElement("div");
    scapes.className = "row stack";
    scapes.innerHTML = `<div><label></label><small></small></div><div class="scape-grid" role="radiogroup" aria-label="Soundscape"></div>`;
    scapes.querySelector("label")!.innerHTML = iconText("sprout", "Soundscape");
    scapes.hidden = !sound.settings.music;
    const tiles = scapes.querySelector(".scape-grid")!;
    const syncScapes = () => {
      const id = sound.settings.soundscape;
      scapes.querySelector("small")!.textContent = SOUNDSCAPES[id].about;
      markRadios(tiles, SOUNDSCAPE_IDS.indexOf(id));
    };
    for (const id of SOUNDSCAPE_IDS) {
      const b = document.createElement("button");
      b.setAttribute("role", "radio");
      b.innerHTML = `${icon(SOUNDSCAPES[id].icon)}<span>${SOUNDSCAPES[id].name}</span>`;
      b.addEventListener("click", () => {
        sound.unlock();
        sound.setPref({ soundscape: id });
        syncScapes();
      });
      tiles.appendChild(b);
    }
    syncScapes();
    audioRow("music", "Music", "Soft music or nature sounds in the background.", "music", "musicVol", (on) => (scapes.hidden = !on));
    into.appendChild(scapes);
    audioRow("bubbles", "Sound Effects", "Splashes, coins and clicks.", "sfx", "sfxVol");
    group("storage", "Saves and Updates");
    for (const r of [this.updateRow(), this.syncRow(), this.dataRow(), this.transferRow()]) if (r) into.appendChild(r);
    const zone = document.createElement("div");
    zone.className = "danger-zone";
    zone.innerHTML = `<h3></h3><p>Erases all your tanks, fish, decorations, supplies, money and progress, then starts a brand new tank with the beginner kit. This can't be undone, and music, sound and graphics settings are kept.</p><button class="btn danger big"></button>`;
    zone.querySelector("h3")!.innerHTML = iconText("alert", "Start Over");
    if (this.host.sync?.cloud.on()) zone.querySelector("p")!.textContent += " Your other devices start over too: they play this same game.";
    const reset = zone.querySelector<HTMLButtonElement>("button")!;
    reset.textContent = "Start Over";
    reset.addEventListener("click", () => {
      confirmPopup("Reset Tank?", "Everything will be erased and you'll start a brand new tank.", "Reset", () => this.host.resetGame());
    });
    body.appendChild(zone);
  }

  /** Settings → Online: send your tanks and your cloud save now and fetch the latest offers; switch the cloud save
   *  on or off, see when it last synced, and choose a game when another device saved newer progress */
  private syncRow() {
    const sync = this.host.sync;
    if (!sync) return null;
    const cloud = sync.cloud;
    const r = document.createElement("div");
    r.className = "row stack";
    r.innerHTML = `<div class="row-head"><div style="flex:1;min-width:0"><label></label><small class="who"></small></div><button class="btn ghost" data-act="sync">Sync Now</button></div>
      <div class="row-head"><div style="flex:1;min-width:0"><label class="sub-label">Same Game on All Your Devices</label><small class="cloud"></small></div><button class="toggle" role="switch" aria-label="Same Game on All Your Devices"></button></div>
      <div class="data-btns" hidden><button class="btn primary" data-act="choose">Choose a Game</button></div>`;
    r.querySelector("label")!.innerHTML = iconText("players", "Online");
    const who = r.querySelector<HTMLElement>("small.who")!;
    const line = r.querySelector<HTMLElement>("small.cloud")!;
    const btn = r.querySelector<HTMLButtonElement>('[data-act="sync"]')!;
    const toggle = r.querySelector<HTMLButtonElement>(".toggle")!;
    const choose = r.querySelector<HTMLButtonElement>('[data-act="choose"]')!;
    const show = () => {
      const last = sync.last(), name = sync.name();
      const ago = last ? Math.round((Date.now() - last) / 60000) : -1;
      who.textContent = (name ? `Playing as ${name}. ` : "") + (last ? `Tanks and offers synced ${ago < 1 ? "just now" : `${ago} min ago`}.` : "Your tanks sync every few minutes while you play.");
      line.textContent = cloud.status();
      const on = cloud.on();
      toggle.classList.toggle("on", on);
      toggle.setAttribute("aria-checked", String(on));
      toggle.disabled = !cloud.available();
      choose.parentElement!.hidden = !cloud.conflict();
    };
    this.syncShow = () => r.isConnected && show();
    show();
    toggle.addEventListener("click", () => {
      sound.click();
      cloud.setOn(!cloud.on());
      show();
      if (cloud.on()) void sync.run().then(show); // check the cloud right away
    });
    choose.addEventListener("click", () => {
      sound.click();
      cloud.choose();
    });
    btn.addEventListener("click", async () => {
      sound.click();
      btn.disabled = true;
      btn.textContent = "Syncing…";
      const err = await sync.run();
      btn.disabled = false;
      btn.textContent = "Sync Now";
      if (!r.isConnected) return;
      show();
      this.host.toast(err ?? (cloud.on() ? "Synced: your game, tanks and offers are up to date." : "Synced: your tanks and offers are up to date."));
    });
    return r;
  }

  /** Settings → Saved data: Export downloads the save as a file, Import loads one back. */
  private dataRow() {
    const r = document.createElement("div");
    r.className = "row stack";
    r.innerHTML = `<div><label></label><small>Keep a copy of your whole game, every tank included, in a file. Load it here or on another device to carry on. Loading replaces the game you have now.</small></div><div class="data-btns"><button class="btn ghost" data-act="export">Save Backup</button><button class="btn ghost" data-act="import">Load Backup</button></div><input type="file" accept=".json,application/json" hidden>`;
    r.querySelector("label")!.innerHTML = iconText("database", "Backup");
    const say = (m: string) => this.host.toast(m);
    const file = r.querySelector<HTMLInputElement>('input[type="file"]')!;
    r.querySelector('[data-act="export"]')!.addEventListener("click", () => {
      sound.click();
      const url = URL.createObjectURL(new Blob([this.host.exportSave()], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `vivaria-save-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      say("Saved data downloaded.");
    });
    r.querySelector('[data-act="import"]')!.addEventListener("click", () => {
      sound.click();
      file.value = "";
      file.click();
    });
    file.addEventListener("change", async () => {
      const f = file.files?.[0];
      if (!f) return;
      let text = "";
      try {
        text = await f.text();
      } catch {
        return say("Couldn't read that file.");
      }
      confirmPopup("Import Saved Data?", `This replaces your current tank with the data in ${f.name}.`, "Import", () => {
        const err = this.host.importSave(text);
        if (err) say(err);
      });
    });
    return r;
  }

  /** Settings → Transfer: a short one-time code carries the whole game to another device. */
  private transferRow() {
    const t = this.host.transfer;
    if (!t) return null;
    const r = document.createElement("div");
    r.className = "row stack";
    r.innerHTML = `<div><label></label><small>Sign another device in as you: make a code here, then type it on the other device. It carries your whole game and your player name; after that the two devices keep playing the same game by themselves (Same game on all your devices, above). A code works once and runs out after 15 minutes. Entering one replaces the game on that device.</small></div><div class="data-btns"><button class="btn ghost" data-act="make">Make Code</button></div><div class="data-btns"><input type="text" maxlength="7" placeholder="ABC123" autocapitalize="characters" autocomplete="off" spellcheck="false" style="flex:1;min-width:0;text-transform:uppercase;letter-spacing:.12em"><button class="btn ghost" data-act="use">Use Code</button></div>`;
    r.querySelector("label")!.innerHTML = iconText("cloudSync", "Transfer Code");
    const make = r.querySelector<HTMLButtonElement>('[data-act="make"]')!;
    const use = r.querySelector<HTMLButtonElement>('[data-act="use"]')!;
    const input = r.querySelector<HTMLInputElement>("input")!;
    make.addEventListener("click", async () => {
      sound.click();
      make.disabled = true;
      make.textContent = "Making…";
      const res = await t.make();
      make.disabled = false;
      make.textContent = "Make Code";
      if (!r.isConnected) return;
      if ("error" in res) return this.host.toast(res.error);
      confirmPopup("Your Transfer Code", `${res.code}. Type it on your other device within ${res.minutes} minutes (Settings → Transfer code). It works once.`, "Done", () => {});
    });
    const go = () => {
      const code = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (code.length !== 6) return this.host.toast("Codes have 6 letters and numbers.");
      confirmPopup("Use This Code?", "This replaces the game on this device with the one the code carries.", "Load It", async () => {
        use.disabled = true;
        const err = await t.use(code);
        use.disabled = false;
        if (err) this.host.toast(err);
      });
    };
    use.addEventListener("click", () => {
      sound.click();
      go();
    });
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());
    return r;
  }

  /** Settings → Updates: one button that reloads the game, picking up any new version. */
  private updateRow() {
    const r = document.createElement("div");
    r.className = "row update-row";
    r.innerHTML = `<div style="flex:1;min-width:0"><label></label><small>Reload the game to get the newest content.</small></div><button class="btn ghost">Check for Updates</button>`;
    r.querySelector("label")!.innerHTML = iconText("cloudSync", "Updates");
    const btn = r.querySelector<HTMLButtonElement>("button")!;
    btn.addEventListener("click", async () => {
      sound.click();
      btn.disabled = true;
      btn.textContent = "Updating…";
      // fetch any new files, then reload into them (the game saves on the way out)
      try { await (await navigator.serviceWorker?.getRegistration())?.update(); } catch { /* offline: just reload */ }
      location.reload();
    });
    return r;
  }

  openTank() {
    this.profilePet = null; // the Tank sheet always opens on its tabs
    this.tanksPage = false;
    this.reveal("tankPanel");
    this.renderTank();
  }

  // ------------------------------------------------------------ shop
  /** the card the last purchase came from: it pops once the page is redrawn */
  private justBought: string | null = null;
  /** Supplies sections folded shut ("tab:Title"), remembered on this device */
  private shopFolded = new Set<string>(readList(SHOP_FOLD_KEY));

  renderShop() {
    const s = this.host.state;
    this.shopTabs.sync();
    const grid = document.createElement("div");
    grid.className = "grid shop-grid";
    /** where the next cards go: the open section's own grid */
    let into: HTMLElement = grid;
    // a section: a heading you can tap to fold it away (remembered per device), over its own grid of cards
    const section = (ic: IconName, title: string) => {
      const key = `${this.tab}:${title}`;
      const sec = document.createElement("section");
      sec.className = "shop-sec" + (this.shopFolded.has(key) ? " folded" : "");
      const h = document.createElement("button");
      h.className = "shop-section";
      h.setAttribute("aria-expanded", String(!this.shopFolded.has(key)));
      h.innerHTML = `${iconText(ic, title)}<small></small><svg class="chev" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9.5l6 6 6-6"/></svg>`;
      const body = document.createElement("div");
      body.className = "shop-sec-body";
      const inner = document.createElement("div");
      inner.className = "shop-sec-grid";
      body.appendChild(inner);
      h.addEventListener("click", () => {
        const fold = !this.shopFolded.has(key);
        if (fold) this.shopFolded.add(key);
        else this.shopFolded.delete(key);
        sec.classList.toggle("folded", fold);
        h.setAttribute("aria-expanded", String(!fold));
        try {
          localStorage.setItem(SHOP_FOLD_KEY, JSON.stringify([...this.shopFolded]));
        } catch {}
      });
      sec.append(h, body);
      grid.appendChild(sec);
      into = inner;
    };
    /** fill in each section's count once its cards are in */
    const counts = () => {
      for (const sec of grid.querySelectorAll(".shop-sec")) sec.querySelector("small")!.textContent = String(sec.querySelectorAll(".shop-sec-grid > :not(.shop-note)").length);
    };
    const of = (kinds: string[]) => CATALOG.filter((x) => kinds.includes(x.kind));
    const items = (list: CatalogItem[]) => {
      for (const c of list) into.appendChild(this.itemCard(c));
    };
    const looks = (bg: boolean) => {
      for (const d of bg ? BACKGROUNDS : SUBSTRATES) {
        const key = (bg ? "bg:" : "sub:") + d.id;
        const owned = s.look.owned.includes(key);
        // a bowl is clear all round: backdrops can be bought (for a box tank) but not put up in it
        const inUse = (bg ? s.look.background : s.look.substrate) === d.id && !(bg && TANK.round);
        const noBack = bg && TANK.round;
        const img = bg ? (backgroundTexture(d.id).image as HTMLCanvasElement).toDataURL() : substrateThumb(d as (typeof SUBSTRATES)[number]);
        const kind = bg ? "background" : "substrate";
        const el = this.card({
          key,
          tone: "look",
          img,
          name: d.name,
          blurb: d.blurb,
          price: d.price,
          block: inUse ? "In Use" : noBack && owned ? "Not for a Bowl" : null,
          ribbon: inUse ? "In Use" : owned ? "Owned" : undefined,
          action: owned && !inUse && !noBack ? "Use" : undefined,
          buy: () => (owned ? (this.host.setLook(kind, d.id), null) : this.host.buyLook(kind, d.id)),
        });
        el.classList.add("look");
        into.appendChild(el);
      }
    };
    if (this.tab === "food") {
      section("feed", "Food");
      items(of(["food"]));
      section("pill", "Care");
      items(of(["care"]));
    } else if (this.tab === "gear") {
      // what you can still buy first; what you have already sinks to the bottom
      // leveled gear (Lv 1 → 2 → 3, tank sizes) is one card that turns into the next upgrade as you buy each level
      const shop: HTMLElement[] = [], have: HTMLElement[] = [];
      for (const chain of upgradeChains(of(["gear"]))) {
        if (chain.length > 1) {
          const got = chain.filter((c) => s.gear.includes(c.id)).length;
          (got === chain.length ? have : shop).push(this.itemCard(chain[Math.min(got, chain.length - 1)], { chain, got }));
          continue;
        }
        const c = chain[0];
        const owned = c.extraTank ? s.tanks.length >= MAX_TANKS : !!c.unique && s.gear.includes(c.id);
        (owned ? have : shop).push(this.itemCard(c));
      }
      if (shop.length) {
        section("shop", "For Sale");
        into.append(...shop);
      }
      if (have.length) {
        section("check", "Already Yours");
        into.append(...have);
      }
    } else {
      const used = s.items.length;
      const room = document.createElement("div");
      room.className = "shop-room" + (used >= maxItems() ? " full" : "");
      room.innerHTML = `<span>${iconText("aquarium", "Room in This Tank")}</span><b data-roll="room"></b><div class="bar"><i data-roll="roomBar"></i></div>`;
      room.querySelector("b")!.textContent = `${used} / ${maxItems()}`;
      room.querySelector<HTMLElement>(".bar i")!.style.width = `${Math.min(100, (used / maxItems()) * 100)}%`;
      grid.appendChild(room);
      section("plant", "Plants");
      items(of(["plant"]));
      section("decor", "Decorations");
      items(of(["decor"]));
      section("look", "Backdrops");
      if (TANK.round) {
        // the bowl is clear all round: say so above the cards (they can still be bought for a box tank)
        const note = document.createElement("p");
        note.className = "shop-note";
        note.textContent = "A round bowl has no back panel, so it takes no backdrop. Backdrops you buy go up in a Small Tank or bigger.";
        into.appendChild(note);
      }
      looks(true);
      section("sparkle", "Substrates");
      looks(false);
    }
    counts();
    const body = $("shopGrid");
    const y = body.scrollTop, moveOn = keepNumbers(body);
    body.replaceChildren(grid);
    body.scrollTop = y;
    moveOn();
    if (this.justBought) {
      grid.querySelector<HTMLElement>(`[data-key="${CSS.escape(this.justBought)}"]`)?.classList.add("bought");
      this.justBought = null;
    }
  }

  /** one shop card; `level` makes it the card of an upgrade chain (`got` = levels already bought, `c` = the next or the top one) */
  private itemCard(c: CatalogItem, level?: { chain: CatalogItem[]; got: number }) {
    const s = this.host.state;
    let block: string | null = null;
    let ribbon: string | undefined;
    if (level) {
      if (level.got === level.chain.length) block = ribbon = "Owned";
      else if (!tankAtLeast(itemMinTank(c))) block = titleCase(`Needs ${tankOrBigger(itemMinTank(c))}`); // the next level is too big for this tank
    } else if (c.extraTank) {
      if (s.tanks.length >= MAX_TANKS) block = ribbon = "Owned";
    } else if (c.unique && s.gear.includes(c.id)) block = ribbon = "Owned";
    else if (c.requires && !s.gear.includes(c.requires)) block = "Needs " + catalogById(c.requires).name;
    else if (!tankAtLeast(itemMinTank(c))) block = titleCase(`Needs ${tankOrBigger(itemMinTank(c))}`);
    else if ((c.kind === "plant" || c.kind === "decor") && itemWater(c) && itemWater(c) !== tankWater()) block = titleCase(`Needs ${WATER_TANK[itemWater(c)!]}`);
    else if ((c.kind === "plant" || c.kind === "decor") && s.items.length >= maxItems()) block = "No Room";
    let meta: string | undefined;
    let have: number | undefined;
    if (c.kind === "plant") meta = `+${(c.o2! * 60).toFixed(0)} O₂/min`;
    if (c.kind === "food") have = s.food[c.food!.type] ?? 0;
    if (c.kind === "care") have = c.care!.type === "conditioner" ? s.conditioner ?? 0 : c.care!.type === "salt" ? s.saltMix ?? 0 : s.medicine;
    if (c.extraTank) meta = `${s.tanks.length} of ${MAX_TANKS} Tanks`;
    // how big a tank it wants: plants and decor fit from their smallest size and sit comfortably from another
    if (c.kind === "plant" || c.kind === "decor") {
      const min = itemMinTank(c), happy = itemHappyTank(c);
      const fit = min === "tiny" ? "Any Tank" : `${TANK_SIZES[min].gallons} gal+`;
      const room = happy !== min ? ` · Roomy in ${TANK_SIZES[happy].gallons} gal+` : "";
      const tight = tankAtLeast(min) && !tankAtLeast(happy) ? " (Cramps This Tank)" : "";
      meta = [meta, fit + room + tight].filter(Boolean).join(" · ");
    } else if (c.kind === "gear" && !(c.id in TANK_UPGRADES) && !c.extraTank && c.minTank) {
      // gear that doesn't suit a bowl: say so, and whether yours is packed away until the tank grows
      meta = s.gear.includes(c.id) && !gearFits(c.id) ? `Packed Away: Needs ${TANK_SIZES[c.minTank].gallons} gal+` : `For ${TANK_SIZES[c.minTank].gallons} gal Tanks and Up`;
    }
    // gear for salt water: say so, and whether yours waits packed away until the water is salty
    if (c.kind === "gear" && c.water && !level) meta = s.gear.includes(c.id) && c.water !== tankWater() ? titleCase(`Packed Away: Needs ${WATER_NAMES[c.water]}`) : [c.minTank ? `${TANK_SIZES[c.minTank].gallons} gal+` : "", titleCase(`${WATER_NAMES[c.water]} only`)].filter(Boolean).join(" · ");
    if ((c.kind === "plant" || c.kind === "decor") && c.water === "salt") meta = ["Salt Water", meta].filter(Boolean).join(" · ");
    const price = c.extraTank ? extraTankPrice(s.tanks.length) : c.price;
    // the tank sizes grow the tank you already have, so even the first one is an upgrade
    const upgrade = !!level && level.got < level.chain.length && (level.got > 0 || level.chain[0].id in TANK_UPGRADES);
    const el = this.card({
      key: level ? level.chain[0].id : c.id,
      level: level && { got: level.got, n: level.chain.length, upgrade },
      tone: c.kind,
      img: itemThumb(this.host.renderer, c.id),
      name: c.name,
      scientific: c.scientific,
      blurb: c.blurb,
      meta,
      have,
      price,
      block,
      ribbon,
      buy: () => this.host.buyItem(c.id),
    });
    // gear you already have: a slim row, so what's still for sale stays in view
    if (ribbon && c.kind === "gear") el.classList.add("compact");
    return el;
  }

  private card(o: {
    key: string;
    /** an upgrade chain: levels bought of n; `upgrade` = the button upgrades what you have */
    level?: { got: number; n: number; upgrade: boolean };
    /** tints the picture's backdrop by what kind of thing it is */
    tone: string;
    img: Thumb;
    name: string;
    scientific?: string;
    blurb: string;
    meta?: string;
    /** how many you already have (food, care) */
    have?: number;
    price: number;
    /** why it can't be bought (the button shows this instead of the price) */
    block: string | null;
    /** a corner tag on the picture */
    ribbon?: string;
    /** a button label in place of the price (e.g. "Use" for a backdrop you own) */
    action?: string;
    buy: () => string | null;
  }) {
    const el = document.createElement("div");
    el.className = `card shop-card tone-${o.tone}`;
    el.dataset.key = o.key;
    const short = !o.block && !o.action && this.host.state.cents < o.price;
    el.innerHTML = `<div class="stage"><img class="thumb" alt=""></div><div class="info"><h3></h3><p></p></div><button class="buy"></button>`;
    const stage = el.querySelector(".stage")!, info = el.querySelector(".info")!;
    showThumb(el.querySelector("img")!, o.img);
    el.querySelector("h3")!.textContent = o.name;
    if (o.scientific) el.querySelector("h3")!.after(sciLabel(o.scientific));
    el.querySelector("p")!.textContent = o.blurb;
    if (o.ribbon) {
      const r = document.createElement("span");
      r.className = "ribbon";
      r.innerHTML = iconText("check", o.ribbon);
      stage.appendChild(r);
      el.classList.add("owned");
    }
    if (o.have !== undefined) {
      const h = document.createElement("span");
      h.className = "have" + (o.have ? "" : " none");
      h.textContent = o.have ? `You Have ${o.have}` : "None Left";
      h.dataset.roll = `have:${o.key}`;
      stage.appendChild(h);
    }
    if (o.level) {
      // one pip per level: bought ones filled, the next one ringed
      const { got, n } = o.level;
      const lv = document.createElement("div");
      lv.className = "lv";
      for (let i = 0; i < n; i++) {
        const pip = document.createElement("i");
        if (i < got) pip.className = "on";
        else if (i === got) pip.className = "next";
        lv.appendChild(pip);
      }
      const t = document.createElement("span");
      t.textContent = got >= n ? "Max Level" : got ? `Lv ${got} → ${got + 1}` : `Lv 1 of ${n}`;
      lv.appendChild(t);
      info.insertBefore(lv, info.querySelector("p"));
    }
    if (o.meta) {
      const m = document.createElement("div");
      m.className = "meta";
      m.textContent = o.meta;
      info.appendChild(m);
    }
    const b = el.querySelector("button")!;
    if (o.block) {
      b.disabled = true;
      b.classList.add("blocked");
      b.textContent = o.block;
      if (o.ribbon) b.innerHTML = iconText("check", o.block);
    } else if (o.action) {
      b.classList.add("use");
      b.textContent = o.action;
    } else {
      const up = !!o.level?.upgrade;
      b.innerHTML = up ? `${icon("up")}<span class="up-word">Upgrade</span><span></span>` : `${icon("shop")}<span></span>`;
      if (up) b.classList.add("upgrade");
      b.querySelector("span:last-child")!.textContent = "$" + fmtMoney(o.price);
      if (short) {
        b.disabled = true;
        el.classList.add("short");
        const need = document.createElement("small");
        need.className = "need";
        need.textContent = `Need $${fmtMoney(o.price - this.host.state.cents)} More`;
        info.appendChild(need);
      }
    }
    b.addEventListener("click", () => {
      const err = o.buy();
      if (!err) {
        this.justBought = o.key;
        this.host.onChange();
        this.renderShop();
        const pill = $("shopMoney").parentElement!;
        pill.classList.remove("spent");
        void pill.offsetWidth;
        pill.classList.add("spent");
      }
    });
    return el;
  }

  /** Tank → Water: the salinity reading, salt mix, topping off and water changes (see config/water.ts) */
  private saltRows(r: TankRows) {
    const s = this.host.state;
    const si = this.host.saltInfo();
    r.group("salt", si.water === "fresh" ? "Salt Water" : `Salinity · ${titleCase(WATER_NAMES[si.water])}`);
    // the reading: a hydrometer gives it to the nearest step, a refractometer exactly
    const [lo, hi] = SG_RANGE.salt;
    const band = si.sg < 1.004 ? "fresh water" : si.sg < lo ? "low for a reef" : si.sg > hi ? "too salty" : "good for a reef";
    const rough = (Math.round((si.sg - 1) / 0.002) * 0.002 + 1).toFixed(3);
    const read = r.row(`<div style="flex:1;min-width:0"><label></label><small></small></div>`);
    read.querySelector("label")!.innerHTML = iconText("salt", si.meter === 2 ? `Salinity: SG ${sgText(si.sg)} · ${pptOf(si.sg).toFixed(1)} ppt` : si.meter === 1 ? `Salinity: SG About ${rough}` : "Salinity: No Meter");
    read.querySelector("small")!.textContent = si.meter === 2
      ? `${band[0].toUpperCase() + band.slice(1)}. Reef target ${sgText(SG_TARGET)} (${sgText(lo)}–${sgText(hi)}).`
      : si.meter === 1 ? `${band[0].toUpperCase() + band.slice(1)}. A Refractometer reads it exactly.`
      : "Buy a Hydrometer in Supplies → Gear to read how salty the water is.";
    if (si.water !== "fresh") read.classList.toggle("bad", si.meter > 0 && si.water === "salt" && (si.sg < lo || si.sg > hi));
    // salt mix: what turns fresh water into a reef
    const n = Math.trunc(Number(s.saltMix ?? 0)) || 0;
    const fresh = this.host.fishList().filter((f) => petWater(f.species) === "fresh").length;
    const sr = r.row(`<div style="flex:1;min-width:0"><label></label><small></small></div><button class="btn"></button>`);
    sr.querySelector("label")!.innerHTML = iconText("salt", "") + counted("Reef Salt Mix:", "saltMix", n);
    sr.querySelector("small")!.textContent = si.water === "fresh"
      ? fresh ? "Turns the tank into a saltwater tank (6 doses). Not with freshwater pets in it!" : "Six doses turn this tank into a saltwater tank (SG 1.024) for reef pets and corals."
      : "Each dose raises the salinity by 0.004.";
    const sb = sr.querySelector("button")!;
    sb.textContent = n ? "Add" : "Buy";
    sb.addEventListener("click", () => {
      if (n) {
        this.host.useSalt();
        this.renderTank();
      } else this.host.buyMedicine();
    });
    if (!si.dosing) return;
    // salt water evaporates and leaves the salt behind: the level drops and the salinity creeps up until topped off
    const drop = Math.round(si.evap * EVAP_MAX * 100);
    const tr = r.row(`<div style="flex:1;min-width:0"><label></label><small></small></div><button class="btn"></button>`);
    tr.querySelector("label")!.innerHTML = iconText("bubbles", drop ? `Water Level: ${drop}% Evaporated` : "Water Level: Full");
    tr.querySelector("small")!.textContent = si.ato ? "The Auto Top-Off keeps it full." : drop ? "Water evaporates but its salt stays: top off with fresh water to bring the salinity back down." : "Water evaporates and leaves its salt behind. A lid slows it; an Auto Top-Off refills it for you.";
    tr.classList.toggle("bad", !si.ato && drop >= 8);
    const tb = tr.querySelector("button")!;
    tb.textContent = "Top Off";
    tb.disabled = si.ato || drop === 0;
    tb.addEventListener("click", () => {
      this.host.topOff();
      this.renderTank();
    });
    const wr = r.row(`<div style="flex:1;min-width:0"><label>${icon("swirl")} Fresh Water Change</label><small>Swaps half the water for fresh: halves the salinity. Too salty, or going back to fresh water.</small></div><button class="btn">Change</button>`);
    wr.querySelector("button")!.addEventListener("click", () => {
      this.host.waterChange();
      this.renderTank();
    });
  }

  // ------------------------------------------------------------ tank controls
  renderTank() {
    const s = this.host.state;
    const body = document.createElement("div"); // this tab's page (swipes as one piece)
    body.className = "tank-page";
    const tab = TANK_TABS[this.tankTabs.index][0];
    // a pet's profile: only while that pet is still in this tank (moved, sold or gone: back to the list)
    const pet = this.profilePet === null ? undefined : this.host.fishList().find((f) => f.id === this.profilePet);
    if (!pet) this.profilePet = null;
    const tanks = this.tanksPage && !pet;
    const solo = this.solo, sub = !!pet || tanks;
    $("tankPanel").dataset.solo = !solo ? "" : pet ? "Pet" : tanks ? "Tanks" : tab;
    $("tankTabs").classList.toggle("hidden", sub || solo);
    $("tankBack").classList.toggle("hidden", !this.subPage);
    $("tankBack").setAttribute("aria-label", pet ? "Back to Inhabitants" : "Back to the Tank");
    $("tankTitle").textContent = pet ? pet.name : tanks ? (solo ? "My Tanks" : "My Aquariums") : solo ? tab : "Tank";
    $("tankRename").classList.toggle("hidden", !pet);
    // the tank's name, a button that opens My Aquariums (only on the tabs)
    $("tankSwitch").classList.toggle("hidden", sub || solo);
    $("tankName").textContent = s.tanks[s.active]?.name ?? "";
    $("tankSwitch").setAttribute("aria-label", `My Aquariums (Now: ${s.tanks[s.active]?.name ?? ""})`);
    // the Collection button sits at the bottom right of the Inhabitants tab
    $("tankCollection").classList.toggle("hidden", sub || solo || tab !== "Inhabitants");
    body.classList.toggle("with-fab", !sub && !solo && tab === "Inhabitants");
    if (pet) this.petProfile(body, pet);
    else if (tanks) this.tanksList(body);
    else if (tab === "Water") this.waterTab(new TankRows(body, () => this.host.onChange()));
    else if (tab === "Equipment") this.equipmentTab(new TankRows(body, () => this.host.onChange()));
    else this.petsTab(body);
    // only the Water tab shows the gauges (in Watch mode the ones about the pets are on Inhabitants instead)
    if (sub || !(tab === "Water" || (solo && tab === "Inhabitants"))) this.gaugesEl.remove();
    // a re-render (a switch, a dose of medicine) keeps the page where it was scrolled to
    const tb = $("tankBody"), y = tb.scrollTop, moveOn = keepNumbers(tb);
    tb.replaceChildren(body);
    tb.scrollTop = y;
    moveOn();
    this.tankTabs.sync();
  }

  /**
   * Open a pet's profile page at its top, sliding in from the right; or, with null, go back to the Inhabitants list where it
   * was scrolled to, sliding in from the left (`from`: how far the profile was already dragged, px, so it carries on).
   */
  /** Back (the arrow or a drag to the right): from a pet's profile to the Inhabitants list, from My Aquariums to the tabs */
  private back(from = 0) {
    if (this.tanksPage) this.showTanks(false, from);
    else this.showPet(null, from);
  }

  /** open My Aquariums on the Tank sheet, sliding in from the right; or go back to the tabs (from the left) */
  private showTanks(open: boolean, from = 0) {
    const tb = $("tankBody");
    if (open) this.listScroll = tb.scrollTop;
    this.tanksPage = open;
    this.renderTank();
    tb.scrollTop = open ? 0 : this.listScroll;
    this.slideIn(open, from);
  }

  /** slide the Tank sheet's new page in: from the right going deeper, from the left coming back */
  private slideIn(deeper: boolean, from: number) {
    const tb = $("tankBody");
    const page = tb.firstElementChild as HTMLElement | null;
    if (!page) return;
    page.style.transition = "none";
    page.style.transform = `translateX(${(deeper ? tb.clientWidth : -tb.clientWidth) + from}px)`;
    void page.offsetWidth;
    page.style.transition = "transform 0.4s var(--spring-smooth)";
    page.style.transform = "translateX(0)";
  }

  private showPet(id: number | null, from = 0) {
    const tb = $("tankBody");
    if (id !== null) this.listScroll = tb.scrollTop;
    this.profilePet = id;
    this.renderTank();
    tb.scrollTop = id === null ? this.listScroll : 0;
    this.slideIn(id !== null, from);
  }

  /** Tank → Water: the six gauges, then the filter and conditioner, then salt water */
  private waterTab(r: TankRows) {
    const s = this.host.state;
    const e = s.env;
    const info = this.host.envInfo();
    r.body.appendChild(this.gaugesEl);
    r.group("swirl", "Water Care");
    r.row(info.filter
      ? `<div><label>${icon("swirl")} Filter Level ${info.filter}</label><small>Slows dirt buildup. Upgrade it in Supplies → Gear.</small></div>`
      : `<div><label>${icon("swirl")} No Filter</label><small>The water gets dirty fast. Buy a filter in Supplies → Gear.</small></div>`);
    const cn = s.conditioner ?? 0;
    const cr = r.row(`<div style="flex:1;min-width:0"><label>${icon("bubbles")} ${counted("Water Conditioner:", "conditioner", cn)}</label><small>${(e.conditionerT ?? 0) > 0 ? "Working: dirt builds up slowly." : "+20% clean and slower dirt for 3 minutes."}</small></div><button class="btn"></button>`);
    const cb = cr.querySelector("button")!;
    cb.textContent = cn ? "Add" : "Buy";
    cb.addEventListener("click", () => {
      if (cn) {
        this.host.useConditioner();
        this.renderTank();
      } else this.host.buyMedicine();
    });
    this.saltRows(r);
  }

  /** Tank → Equipment: cards for temperature and air, the feeder, the light and the tank's style. A switch's own
   *  settings fold away while it is off. */
  private equipmentTab(r: TankRows) {
    const s = this.host.state;
    const has = (g: string) => s.gear.includes(g) && gearFits(g); // gear too big for this tank stays packed away
    if (this.solo) {
      this.deviceBoard(r);
      this.heatRows(r, has);
      this.feederRows(r, has);
      this.lightRows(r, has);
      this.styleRows(r);
      return; // (Storage has its own place in the Tank menu)
    }
    this.heatRows(r, has);
    this.feederRows(r, has);
    this.lightRows(r, has);
    this.styleRows(r);
    this.storageRow(r);
  }

  /** Equipment in Watch mode: the gear as a board of tiles, lit while it runs. A tap switches it (the rows further down
   *  leave their switches to it, see TankRows.device); what isn't owned yet leads to the Pet Store */
  private deviceBoard(r: TankRows) {
    const s = this.host.state, filter = this.host.envInfo().filter;
    const board = document.createElement("div");
    board.className = "devices";
    r.body.appendChild(board);
    const tile = (ic: IconName, name: string, state: string, cls: string, tap?: () => void) => {
      const b = document.createElement(tap ? "button" : "div");
      b.className = "device " + cls;
      b.innerHTML = `${icon(ic)}<b></b><small></small>`;
      b.querySelector("b")!.textContent = name;
      b.querySelector("small")!.textContent = state;
      if (tap) b.addEventListener("click", tap);
      board.appendChild(b);
      return b;
    };
    const missing = (ic: IconName, name: string, id: string) => {
      if (gearFits(id)) tile(ic, name, "Get One", "none", () => this.host.buyGear());
      else tile(ic, name, "Needs a Bigger Tank", "none");
    };
    if (filter) tile("swirl", "Filter", `Level ${filter} · Always on`, "on");
    else missing("swirl", "Filter", "filter1");
    r.device = (gear, ic, name, on, owned, set) => {
      if (!owned) return missing(ic, name, gear);
      const level = [3, 2].find((n) => s.gear.includes(gear + n) && gearFits(gear + n));
      const text = () => (level ? `Level ${level} · ` : "") + (on ? "On" : "Off");
      const b = tile(ic, name, text(), on ? "on" : "", () => {
        on = !on;
        set(on);
        sound.click();
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", String(on));
        b.querySelector("small")!.textContent = text();
        this.host.onChange();
      });
      b.setAttribute("aria-pressed", String(on));
    };
  }

  /** the way into Storage, with how much is in it */
  private storageRow(r: TankRows) {
    const s = this.host.state;
    const decor = Object.values(s.storage ?? {}).reduce((n, k) => n + (k ?? 0), 0), pearls = s.pearls?.length ?? 0;
    const count = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : "");
    const held = [count(decor, "decoration", "decorations"), count(pearls, "pearl", "pearls")].filter(Boolean).join(" and ");
    r.group("storage", "Storage");
    const row = r.row(`<div style="flex:1;min-width:0"><label>${iconText("storage", "Storage")}</label><small></small></div><button class="btn">Open</button>`);
    row.querySelector("small")!.textContent = held ? `Holds ${held}, shared by all your tanks.` : "Put decorations away here, to use again in any of your tanks.";
    row.querySelector("button")!.addEventListener("click", () => this.openStorage());
  }

  private heatRows(r: TankRows, has: (g: string) => boolean) {
    const e = this.host.state.env;
    r.group("temp", "Heat & Air");
    const tr = r.row(`<div style="flex:1"><label>Target Temperature: <b id="tt"></b></label><small>Heater warms, chiller cools toward this.</small><input id="ttr" type="range" min="18" max="30" step="0.5"></div>`);
    const tt = tr.querySelector<HTMLElement>("#tt")!;
    const ttr = tr.querySelector<HTMLInputElement>("#ttr")!;
    ttr.value = String(e.targetTemp);
    fillRange(ttr);
    tt.textContent = e.targetTemp.toFixed(1) + "°C";
    ttr.addEventListener("input", () => {
      e.targetTemp = +ttr.value;
      roll(tt, e.targetTemp.toFixed(1) + "°C");
    });
    r.main("heater", "flame", "Heater", "Heater", "Warms the water.", e.heaterOn, has("heater"), (v) => (e.heaterOn = v));
    r.main("chiller", "snowflake", "Chiller", "Chiller", "Cools the water.", e.chillerOn, has("chiller"), (v) => (e.chillerOn = v));
    r.main("bubbler", "bubbles", "Air Bubbler", "Air Bubbler", "Adds lots of oxygen.", e.bubblerOn, has("bubbler"), (v) => (e.bubblerOn = v));
    if (this.solo && !has("heater") && !has("chiller")) r.into.hidden = true; // (nothing here yet to steer toward a temperature)
  }

  private feederRows(r: TankRows, has: (g: string) => boolean) {
    const e = this.host.state.env;
    const feederTier = has("feeder3") ? 3 : has("feeder2") ? 2 : has("feeder") ? 1 : 0;
    r.group("feed", "Feeding");
    let feederSub: HTMLElement | null = null;
    r.main("feeder", "feed", "Auto Feeder", `Auto feeder${feederTier ? ` Lv ${feederTier}` : ""}`, "Drops food on a timer (uses your stock).", e.feederOn !== false, feederTier > 0, (v) => {
      e.feederOn = v;
      if (feederSub) feederSub.hidden = !v;
    });
    if (feederTier >= 1) {
      feederSub = r.subOf(e.feederOn !== false);
      // Lv 1: which food it drops
      const foods = ["flake", "pellet"] as const;
      r.choice("feed", "Feeder Food", "What the feeder drops.", ["Flakes", "Pellets"], e.feederFood === "pellet" ? 1 : 0, (i) => {
        e.feederFood = foods[i];
        this.host.onChange();
      });
    }
    if (feederTier >= 2) {
      // Lv 2: how many pinches each feeding
      const ar = r.row(`<div style="flex:1"><label>Amount: <b id="fa"></b></label><small>Pinches dropped each feeding. Auto drops a pinch for every 3 hungry fish, and skips a feeding when nobody is hungry. More means more waste if it isn't eaten.</small><input id="far" type="range" min="0" max="10" step="1"></div>`);
      const fa = ar.querySelector<HTMLElement>("#fa")!;
      const far = ar.querySelector<HTMLInputElement>("#far")!;
      // (read the same way the feeder does: a whole number 0..10, anything else is auto)
      const a = e.feederAmount;
      const amt = typeof a === "number" && Number.isFinite(a) ? Math.min(10, Math.max(0, Math.round(a))) : 0;
      const alabel = (n: number) => (n === 0 ? "Auto (By Hungry Fish)" : `${n} ${n === 1 ? "Pinch" : "Pinches"}`);
      far.value = String(amt);
      fillRange(far);
      fa.textContent = alabel(amt);
      far.addEventListener("input", () => {
        e.feederAmount = +far.value;
        roll(fa, alabel(e.feederAmount));
      });
    }
    if (feederTier >= 3) {
      r.toggle("heart", "Hunger Sensor", "Dispenses food right away when a fish begs at the top of the tank.", e.feederSensor !== false, true, (v) => (e.feederSensor = v));
    }
    if (has("feeder")) {
      const fr = r.row(`<div style="flex:1"><label>Feeds Every: <b id="fh"></b></label><small>In-game hours. Waits for morning rather than feeding at night.</small><input id="fhr" type="range" min="1" max="8" step="1"></div>`);
      const fh = fr.querySelector<HTMLElement>("#fh")!;
      const fhr = fr.querySelector<HTMLInputElement>("#fhr")!;
      const hours = Math.min(8, Math.max(1, e.feederHours ?? 4));
      const label = (h: number) => `${h} ${h === 1 ? "Hour" : "Hours"}`;
      fhr.value = String(hours);
      fillRange(fhr);
      fh.textContent = label(hours);
      fhr.addEventListener("input", () => {
        e.feederHours = +fhr.value;
        roll(fh, label(e.feederHours));
      });
    }
  }

  private lightRows(r: TankRows, has: (g: string) => boolean) {
    const e = this.host.state.env;
    const lightTier = has("light3") ? 3 : has("light2") ? 2 : has("light") ? 1 : 0;
    r.group("bulb", "Light");
    let lightSub: HTMLElement | null = null;
    r.main("light", "bulb", "Tank Light", `Tank light${lightTier ? ` Lv ${lightTier}` : ""}`, "Plants make more oxygen; glows at night", e.lightOn, lightTier > 0, (v) => {
      e.lightOn = v;
      if (lightSub) lightSub.hidden = !v;
    });
    if (lightTier < 1) return;
    lightSub = r.subOf(e.lightOn);
    let lightNote: HTMLElement | null = null;
    const refreshLightNote = () => {
      if (!lightNote) return;
      const li = this.host.lightInfo();
      const use = li.spectrum >= 1.1 ? "very well" : li.spectrum >= 0.98 ? "well" : "a little less well than white";
      const algae = li.excess > 0.05
        ? `Too bright for ${li.plants ? `${li.plants} ${li.plants === 1 ? "plant" : "plants"}` : "a tank with no plants"}: green glass algae grows faster. Add plants or turn it down. (Overfeeding grows brown diatoms instead: feed less.)`
        : "Your plants can use all this light: no extra algae.";
      lightNote.textContent = (lightTier >= 2 ? `Plants use this color ${use}. ` : "") + algae;
    };
    // brightness: Low / Medium / High
    r.choice("sun", "Brightness", "Brighter light means more oxygen from your plants.", LIGHT_LEVELS.map((lv) => lv.name), Math.min(2, Math.max(0, e.lightLevel ?? 1)), (i) => {
      e.lightLevel = i;
      refreshLightNote();
      this.host.onChange();
    }, "Light Brightness");
    if (lightTier >= 2) {
      this.lightColorRow(r, refreshLightNote);
      this.lightBeamRows(r);
    }
    if (lightTier >= 3) {
      // Lv 3: auto mode switches the light by day or by night, and moonlight fills the time it's off
      const autoRows: HTMLElement[] = [], moonRows: HTMLElement[] = [];
      const sync = () => {
        const auto = !!e.lightAuto;
        autoRows.forEach((row) => (row.hidden = !auto));
        moonRows.forEach((row) => (row.hidden = !auto || !e.lightMoon));
      };
      const seg = (ic: IconName, label: string, sub: string, names: readonly string[], cur: number, pick: (i: number) => void) =>
        r.choice(ic, label, sub, names, cur, (i) => {
          pick(i);
          sync();
          this.host.onChange();
        });
      r.toggle("clock", "Auto Day / Night", "Turns the light on and off by itself.", !!e.lightAuto, true, (v) => {
        e.lightAuto = v;
        sync();
      });
      autoRows.push(seg("sun", "Shine During", "On by day and off at night, or the other way round. It fades over dusk and dawn.",
        ["Day", "Night"], e.lightSchedule === "night" ? 1 : 0, (i) => (e.lightSchedule = i ? "night" : "day")));
      r.toggle("moon", "Moonlight", "While auto mode has the light off, it glows a dim blue instead, fading in as the light fades out.", !!e.lightMoon, true, (v) => {
        e.lightMoon = v;
        sync();
      });
      autoRows.push(r.into.lastElementChild as HTMLElement);
      moonRows.push(seg("moon", "Moonlight Brightness", "Just for looks: moonlight doesn't feed plants or algae.",
        MOON_LEVELS.map((m) => m.name), Math.min(2, Math.max(0, e.lightMoonLevel ?? 1)), (i) => (e.lightMoonLevel = i)));
      sync();
    }
    const nr = r.row(`<small class="light-note"></small>`);
    lightNote = nr.querySelector<HTMLElement>(".light-note")!;
    refreshLightNote();
  }

  /** Tank Light Lv 2: preset color swatches plus a custom color picker */
  private lightColorRow(r: TankRows, colorChanged: () => void) {
    const e = this.host.state.env;
    const cr = r.row(`<div><label></label><small>Pick a color for the tank light.</small></div><div class="swatches"></div>`);
    cr.classList.add("stack");
    cr.querySelector("label")!.innerHTML = iconText("sparkle", "Color");
    const box = cr.querySelector(".swatches")!;
    box.classList.add("light-swatches");
    const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");
    const cur = e.lightColor ?? LIGHT_WHITE;
    const mark = (n: number) => box.querySelectorAll<HTMLElement>("button.sw").forEach((b) => b.classList.toggle("on", +b.dataset.c! === n));
    const setColor = (n: number) => {
      e.lightColor = n;
      colorChanged();
      mark(n);
      this.host.onChange();
    };
    for (const n of LIGHT_COLORS) {
      const b = document.createElement("button");
      b.className = "sw";
      b.dataset.c = String(n);
      b.style.background = hex(n);
      b.setAttribute("aria-label", "Light Color " + hex(n));
      b.addEventListener("click", () => setColor(n));
      box.appendChild(b);
    }
    // custom color: a rainbow circle (a dot of your color in the middle once picked) over the browser's own color picker
    const pick = document.createElement("label");
    pick.className = "sw-pick";
    pick.innerHTML = '<i></i><input type="color" aria-label="Pick a Custom Light Color">';
    const input = pick.querySelector("input")!;
    const dot = pick.querySelector("i") as HTMLElement;
    const paintPick = () => {
      const c = e.lightColor ?? LIGHT_WHITE;
      const custom = !LIGHT_COLORS.includes(c as never);
      pick.classList.toggle("on", custom);
      dot.style.background = custom ? hex(c) : "";
      input.value = hex(c);
    };
    input.addEventListener("input", () => { setColor(parseInt(input.value.slice(1), 16)); paintPick(); });
    box.appendChild(pick);
    paintPick();
    mark(cur);
  }

  /** Tank Light Lv 2: where the beam shines from and how wide it is */
  private lightBeamRows(r: TankRows) {
    const e = this.host.state.env;
    // (the bowl's desk lamp stays put: only its beam width can be set)
    if (!TANK.round) this.lightPositionRow(r);
    // how wide the cone is. Wide reaches the top corners; narrow makes a focused spotlight
    const wr = r.row(`<div style="flex:1"><label></label><small>Wide reaches the corners; narrow makes a focused spotlight.</small><input type="range" min="0" max="1" step="0.05" aria-label="Beam Width"></div>`);
    const wl = wr.querySelector("label")!;
    const wIn = wr.querySelector<HTMLInputElement>("input")!;
    const wName = (v: number) => (v < 0.3 ? "Narrow" : v < 0.7 ? "Medium" : "Wide");
    const showW = () => (wl.innerHTML = iconText("sun", "Beam Width: ") + `<b>${wName(+wIn.value)}</b>`);
    wIn.value = String(Math.min(1, Math.max(0, e.lightWidth ?? 0.5)));
    fillRange(wIn);
    showW();
    wIn.addEventListener("input", () => {
      e.lightWidth = +wIn.value;
      showW();
    });
    wIn.addEventListener("change", () => this.host.onChange());
  }

  /** move the lamp: a top-down map of the tank (back at the top) to drag the beam's start on */
  private lightPositionRow(r: TankRows) {
    const e = this.host.state.env;
    // drag the dot to where the beam should start
    const pr = r.row(`<div class="row-head"><div><label></label><small>Drag to move where the beam shines from.</small></div><button class="btn">Center</button></div><div class="lamp-pad" role="slider" tabindex="0" aria-label="Light Position"><span class="lamp-pad-back">Back</span><span class="lamp-pad-front">Front</span><i class="lamp-pad-bar"></i><b class="lamp-pad-dot"></b></div>`);
    pr.classList.add("stack");
    pr.querySelector("label")!.innerHTML = iconText("move", "Position");
    const pad = pr.querySelector<HTMLElement>(".lamp-pad")!;
    const dot = pad.querySelector<HTMLElement>(".lamp-pad-dot")!;
    const bar = pad.querySelector<HTMLElement>(".lamp-pad-bar")!;
    pad.style.aspectRatio = `${TANK.w} / ${TANK.d}`;
    // the bar spans the lamp's real width; the dot slides along it, and the bar slides front/back with it
    bar.style.width = (lightBarLength() / TANK.w) * 100 + "%";
    const clamp1 = (v: number) => Math.min(1, Math.max(-1, v));
    const place = () => {
      const sx = e.lightX ?? 0, sz = e.lightZ ?? 0;
      const z = sz < 0 ? sz * BEAM_RANGE.zBack : sz * BEAM_RANGE.zFront;
      const v = (z / TANK.d + 0.5) * 100;
      dot.style.left = ((sx * BEAM_RANGE.x) / TANK.w + 0.5) * 100 + "%";
      dot.style.top = bar.style.top = v + "%";
      pad.setAttribute("aria-valuetext", `${Math.round(sx * 100)}% Right, ${Math.round(sz * 100)}% Front`);
    };
    const setFrom = (cx: number, cy: number) => {
      const rect = pad.getBoundingClientRect();
      const x = ((cx - rect.left) / rect.width - 0.5) * TANK.w, z = ((cy - rect.top) / rect.height - 0.5) * TANK.d;
      e.lightX = BEAM_RANGE.x ? clamp1(x / BEAM_RANGE.x) : 0;
      e.lightZ = z < 0 ? (BEAM_RANGE.zBack ? clamp1(z / BEAM_RANGE.zBack) : 0) : BEAM_RANGE.zFront ? clamp1(z / BEAM_RANGE.zFront) : 0;
      place();
    };
    pad.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      pad.setPointerCapture(ev.pointerId);
      pad.classList.add("drag");
      setFrom(ev.clientX, ev.clientY);
    });
    pad.addEventListener("pointermove", (ev) => {
      if (pad.hasPointerCapture(ev.pointerId)) setFrom(ev.clientX, ev.clientY);
    });
    const end = (ev: PointerEvent) => {
      if (!pad.classList.contains("drag")) return;
      pad.classList.remove("drag");
      if (pad.hasPointerCapture(ev.pointerId)) pad.releasePointerCapture(ev.pointerId);
      this.host.onChange();
    };
    pad.addEventListener("pointerup", end);
    pad.addEventListener("pointercancel", end);
    // arrow keys nudge the lamp
    pad.addEventListener("keydown", (ev) => {
      const step = 0.1, d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
      if (!d) return;
      ev.preventDefault();
      e.lightX = clamp1((e.lightX ?? 0) + d[0]);
      e.lightZ = clamp1((e.lightZ ?? 0) + d[1]);
      place();
      this.host.onChange();
    });
    pr.querySelector<HTMLButtonElement>(".btn")!.addEventListener("click", () => {
      e.lightX = 0;
      e.lightZ = 0;
      place();
      this.host.onChange();
    });
    place();
  }

  /** framed or rimless glass (a bowl has no choice) */
  private styleRows(r: TankRows) {
    const s = this.host.state;
    r.group();
    const salt = waterKind(sgOf(s.env.salt ?? 0, s.env.evap ?? 0)) === "salt";
    const scapes = ["lush", "open"] as const;
    r.choice(
      "plant",
      "Landscape",
      graphics.showcase
        ? `Scenery that fills in around your own ${salt ? "corals and decor" : "plants and decor"}, or only what you placed. It's just for looks.`
        : "Scenery around your own things. It shows with the Showcase Look (Settings).",
      [salt ? "Reef" : "Planted", "Open"],
      s.look.scape === "open" ? 1 : 0,
      (i) => this.host.setScape(scapes[i]),
    );
    if (TANK.round) {
      // a bowl is one piece of glass: no trim to show or hide (the tank keeps its setting for when it's swapped)
      const br = r.row(`<div><label></label><small>A round bowl is one piece of glass, with no frame to choose. Framed or rimless comes with the Small Tank and up.</small></div>`);
      br.querySelector("label")!.innerHTML = iconText("tankStyle", "Tank Style");
      return;
    }
    const styles = ["framed", "glass"] as const;
    r.choice("tankStyle", "Tank Style", "Dark trim around the glass, or a clean rimless look.", ["Framed", "Glass"], (s.look.frame ?? "framed") === "glass" ? 1 : 0, (i) => this.host.setFrame(styles[i]));
  }

  /** Tank → Inhabitants: a summary, then one card per pet (the ones that need you first) */
  private petsTab(body: HTMLElement) {
    const s = this.host.state;
    const pets = this.host.fishList();
    const sorted = pets.map((f, i) => ({ f, st: petStatus(f), i })).sort((a, b) => a.st[0] - b.st[0] || a.i - b.i);
    const needCare = sorted.filter((p) => p.st[0] < 3 && p.st[0] !== 1).length;

    const sum = document.createElement("div");
    sum.className = "pet-summary";
    const chip = (cls: string, ic: IconName, html: string) => {
      const c = document.createElement("span");
      c.className = "pchip " + cls;
      c.innerHTML = iconText(ic, "") + html;
      sum.appendChild(c);
    };
    chip("", "fish", inhabitants(pets.length));
    if (needCare) chip("warn", "warning", `${needCare} ${needCare === 1 ? "Needs" : "Need"} Care`);
    else if (pets.length) chip("good", "happy", "All Doing Well");
    chip(s.medicine ? "" : "muted", "pill", counted("Medicine:", "medicine", s.medicine));
    body.appendChild(sum);
    if (!pets.length) {
      this.gaugesEl.remove();
      const empty = document.createElement("p");
      empty.className = "pets-empty";
      empty.textContent = "No pets yet. Visit the Pet Store to bring one home!";
      body.appendChild(empty);
    }
    if (this.solo && pets.length) body.appendChild(this.gaugesEl); // how they are doing together
    for (const { f, st } of sorted) body.appendChild(this.petCard(f, st));
  }

  /** one pet's card on Tank → Inhabitants: its picture, name, status and stats, and medicine when it's sick. A tap opens its
   *  profile page (swimming as it, its details, moving it). */
  private petCard(f: PetInfo, st: PetStatus) {
    const card = document.createElement("div");
    card.className = "petcard tappable" + (st[0] === 0 ? " alert" : "");
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.setAttribute("aria-label", `${f.name}: Open Profile`);
    card.innerHTML = `
        <div class="pet-main">
          <img alt="">
          <div class="pet-id">
            <div class="pet-name"><b></b></div>
            <small class="pet-sp"></small>
            <span class="pstatus ${st[1]}">${iconText(st[2], st[3])}</span>
          </div>
          ${CHEV_RIGHT}
        </div>
        <div class="pet-stats">${statBar(f.id, "heart", "Health", f.health)}${statBar(f.id, "feed", "Fullness", f.hunger)}${statBar(f.id, "happy", "Happiness", f.happiness)}</div>
        <div class="pet-note" hidden></div>
        <div class="pet-care"></div>`;
    showThumb(card.querySelector("img") as HTMLImageElement, fishThumb(this.host.renderer, f.species, f.variant, false, f.seed, f.grow));
    card.querySelector("b")!.textContent = f.name;
    card.querySelector(".pet-sp")!.textContent = (f.grow !== undefined && f.grow < 1 ? "Baby " : f.expecting ? `${SPECIES[f.species].breeds?.style === "berried" ? "Berried" : "Expecting"} · ` : f.pearl && f.pearl.t >= 1 ? "Pearl Ready · " : "") + petTitle(f.species, f.variant);
    // what's bothering them, right on the card (so you know what to fix without opening the profile)
    if (f.note && st[0] < 3) {
      const n = card.querySelector<HTMLElement>(".pet-note")!;
      n.hidden = false;
      n.innerHTML = iconText("worried", f.note);
    }
    this.careButton(card.querySelector<HTMLElement>(".pet-care")!, f);
    const open = () => this.showPet(f.id);
    card.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).closest("button")) return; // the medicine button does its own thing
      open();
    });
    card.addEventListener("keydown", (e) => {
      if (e.target !== card || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault();
      open();
    });
    return card;
  }

  /** where the Inhabitants list was scrolled to when a profile opened (Back returns there) */
  private listScroll = 0;

  /** medicine for a sick pet, or how far along the treatment is (the box is removed when neither applies) */
  private careButton(care: HTMLElement, f: PetInfo) {
    const s = this.host.state;
    if (f.sick && !f.treated) {
      const b = document.createElement("button");
      b.className = "btn care-btn " + (s.medicine ? "medicine" : "buy-med");
      b.innerHTML = s.medicine
        ? `${icon("pill")}<span>Give Medicine</span><small>${Math.trunc(Number(s.medicine)) || 0} Left</small>`
        : `${icon("shop")}<span>Buy Medicine</span><small>None Left</small>`;
      b.addEventListener("click", () => {
        if (!s.medicine) return this.host.buyMedicine();
        this.host.treat(f.id);
        this.renderTank();
      });
      care.appendChild(b);
    } else if (f.treated) {
      const pct = Math.max(8, Math.round(100 - (Math.min(45, f.treatLeft) / 45) * 100));
      care.innerHTML = `<div class="healing">${iconText("pill", "Medicine Working")}<div class="bar"><i data-roll="heal:${f.id}" style="width:${pct}%"></i></div><small></small></div>`;
      care.querySelector("small")!.textContent = `Keep the water clean while ${f.name} heals.`;
    }
    if (!care.childElementCount) care.remove();
  }

  /** a pet's profile page: its picture and name, swimming as it, how it's doing, its look, its care guide, its species
   *  and what it needs, then the rarely used actions (moving it, selling it) */
  private petProfile(body: HTMLElement, f: PetInfo) {
    const s = this.host.state;
    const sp = SPECIES[f.species];
    const st = petStatus(f);
    body.classList.add("pet-profile");

    // ---- who they are: a big picture over the water, its tags and species (its name heads the sheet, with the rename button)
    const pw = petWater(f.species);
    const baby = f.grow !== undefined && f.grow < 1;
    const hero = document.createElement("section");
    hero.className = "pp-hero";
    hero.innerHTML = `
        <div class="pp-pic"><div class="pp-tags"></div><img alt=""></div>
        <div class="pp-id">
          <b class="pet-sp"></b>
          <i class="sci"></i>
          <span class="pstatus ${st[1]}">${iconText(st[2], st[3])}</span>
        </div>`;
    showThumb(hero.querySelector("img")!, fishThumb(this.host.renderer, f.species, f.variant, true, f.seed, f.grow));
    const tags = hero.querySelector(".pp-tags")!;
    for (const t of [titleCase(WATER_NAMES[pw]), baby ? "Baby" : "", f.expecting ? (SPECIES[f.species].breeds?.style === "berried" ? "Berried" : "Expecting") : ""]) {
      if (!t) continue;
      const c = document.createElement("span");
      c.textContent = t;
      tags.appendChild(c);
    }
    hero.querySelector(".pet-sp")!.textContent = petTitle(f.species, f.variant);
    hero.querySelector(".sci")!.textContent = sp.scientific;
    body.appendChild(hero);

    // ---- how old: its stage of life and how long it has been yours
    const grow = f.grow ?? 1;
    const age = document.createElement("div");
    age.className = "pp-tile pp-fact";
    age.innerHTML = `${icon("clock")}<div><small>Age</small><b></b></div><span></span>`;
    age.querySelector("b")!.textContent = lifeStage(f.species, grow);
    age.querySelector("span")!.textContent = sinceText(f.since, !!f.bred);
    body.appendChild(age);

    // ---- swim as them (or drive a big crawler), and medicine when they're sick
    const actions = document.createElement("div");
    actions.className = "pp-actions";
    const care = document.createElement("div");
    care.className = "pet-care";
    actions.appendChild(care);
    this.careButton(care, f);
    if (sp.kind === "fish" || sp.rideable) {
      const swim = document.createElement("button");
      swim.className = "btn primary pp-swim";
      swim.innerHTML = iconLine(sp.kind === "fish" ? "look" : "move", sp.kind === "fish" ? "Swim as " + f.name : "Control " + f.name);
      swim.addEventListener("click", () => {
        this.close();
        this.host.swimAs(f.id);
      });
      actions.appendChild(swim);
    } else if (sp.pearls) {
      // a pearl oyster or mussel: how its pearl is coming along, and how to get it
      const box = document.createElement("div");
      box.className = "healing pearl-progress";
      const g = f.pearl;
      const pct = g ? Math.floor(Math.min(1, g.t) * 100) : 0;
      const title = g ? (g.t >= 1 ? "Pearl Ready!" : counted("Pearl Growing:", `pearl:${f.id}`, pct, "%")) : "No Pearl Yet";
      box.innerHTML = `${iconText("pearl", "")}${title}<div class="bar"><i data-roll="pearlBar:${f.id}"></i></div><small></small>`;
      box.querySelector<HTMLElement>(".bar i")!.style.width = `${g ? Math.max(4, pct) : 0}%`;
      box.querySelector("small")!.textContent = !g
        ? baby ? `${f.name} starts growing pearls once it's grown up.` : f.sick ? `${f.name} is too unwell to start a pearl.` : `${f.name} starts a new pearl when it's settled and well kept.`
        : g.t >= 1
          ? `Tap ${f.name} in the tank while its shell is open (look for the glint). Knocking on the glass makes it clamp shut. Luster so far: ${lusterOf(g.q).name}. Left in, it keeps growing a little bigger.`
          : `Luster so far: ${lusterOf(g.q).name}. Clean water and a calm, fed, happy ${f.name} make it grow faster and shine brighter.`;
      actions.appendChild(box);
    } else {
      const tiny = document.createElement("small");
      tiny.className = "pet-tiny";
      tiny.textContent = "Too Tiny to Control";
      actions.appendChild(tiny);
    }
    body.appendChild(actions);

    // ---- how they're doing
    const how = section("happy", "How They're Doing");
    how.insertAdjacentHTML("beforeend", `<div class="pet-stats">${statBar(f.id, "heart", "Health", f.health)}${statBar(f.id, "feed", "Fullness", f.hunger)}${statBar(f.id, "happy", "Happiness", f.happiness)}</div>`);
    const note = document.createElement("p");
    note.className = "pp-note" + (f.note ? " warn" : "");
    note.innerHTML = f.note ? iconText("worried", f.note) : iconText("happy", "Everything this pet needs is in the tank.");
    how.appendChild(note);
    body.appendChild(how);

    // ---- their look, part by part (bettas, guppies, crayfish; one tile for species with a few looks)
    const parts = lookParts(f.species, f.variant);
    // species that pair up to breed but look alike: the sex goes with the look
    const sx = sexOf(f.species, f.variant, f.seed);
    if (sx && !parts.some((p) => p.key === "sex")) parts.unshift({ key: "sex", label: "Sex", value: sx, options: [{ id: "m", name: "Male" }, { id: "f", name: "Female" }] });
    if (parts.length) {
      const look = section("sparkle", "Look");
      const grid = document.createElement("div");
      grid.className = "pp-look";
      for (const p of parts) {
        const t = document.createElement("div");
        t.className = "pp-tile";
        t.innerHTML = "<small></small><b></b>";
        t.querySelector("small")!.textContent = p.label;
        t.querySelector("b")!.textContent = p.options.find((o) => o.id === p.value)?.name ?? p.value;
        grid.appendChild(t);
      }
      look.appendChild(grid);
      body.appendChild(look);
    }

    // ---- the care guide: how hard it is to keep, how it gets on, what it eats, how easy it is to buy in real life, its length now (and
    // grown) and the warmth it likes, next to what the tank is now (red when it's outside that range)
    const guide = section("book", "Care Guide");
    const tiles = document.createElement("div");
    tiles.className = "pp-look";
    const tile = (ic: IconName, label: string, value: string, sub: string, bad = false) => {
      const t = document.createElement("div");
      t.className = "pp-tile pp-care" + (bad ? " bad" : "");
      t.innerHTML = `<small>${iconText(ic, label)}</small><b></b><span></span>`;
      t.querySelector("b")!.textContent = value;
      t.querySelector("span")!.textContent = sub;
      tiles.appendChild(t);
    };
    const facts = CARE[f.species];
    const full = grownCm(f.species, f.seed, sexOf(f.species, f.variant, f.seed));
    const w = s.env.temp, cold = w < sp.tempMin, hot = w > sp.tempMax;
    tile("gauge", "Care Difficulty", ...facts.difficulty);
    tile("fish", "Temperament", ...facts.temper);
    tile("feed", "Diet", facts.eats[0], facts.eats[1] + (sp.diet ? ` Feed it ${sp.diet === "flake" ? "flakes" : "pellets"} only.` : ""));
    tile("shop", "Availability", ...facts.trade);
    tile("ruler", "Size", cmText(full * grow), grow < 1 ? `Grows to ${cmText(full)}.` : `The biggest reach ${cmText(biggestCm(f.species))}.`);
    tile("temp", "Temperature", `${sp.tempMin}–${sp.tempMax}°C`, `This tank is ${w.toFixed(1)}°C${cold ? " (too cold)" : hot ? " (too warm)" : ""}.`, cold || hot);
    guide.appendChild(tiles);
    body.appendChild(guide);

    // ---- the species
    const about = section("info", "Species");
    about.insertAdjacentHTML("beforeend", `<blockquote class="pp-lore"></blockquote><p class="pp-needs"></p>`);
    about.querySelector(".pp-lore")!.textContent = sp.lore;
    about.querySelector(".pp-needs")!.textContent = "Needs: " + sp.needs;
    body.appendChild(about);

    // ---- the tank and water it needs, next to what this tank is now (red when it doesn't suit)
    const home = section("aquarium", "Home");
    const fact = (ic: IconName, text: string, bad: boolean) => {
      const p = document.createElement("p");
      p.className = "temp-need" + (bad ? " bad" : "");
      p.innerHTML = iconText(ic, text);
      home.appendChild(p);
    };
    const happy = petHappyTank(f.species), cramped = !tankAtLeast(happy);
    fact("aquarium", `Happy in ${TANK_SIZES[happy].gallons} gal+. This tank is ${TANK_SIZES[tankSize()].gallons} gal${cramped ? " (cramped)" : ""}.`, cramped);
    // the water it lives in, next to this tank's (shown for any tank with salt in it, and every saltwater pet)
    const si = this.host.saltInfo();
    if (pw !== "fresh" || si.water !== "fresh") {
      const [lo, hi] = SG_RANGE[pw];
      const reading = si.meter ? ` (SG ${sgText(si.sg)})` : "";
      fact("salt", `Lives in ${WATER_NAMES[pw]}${pw === "fresh" ? "" : ` (SG ${sgText(lo)}–${sgText(hi)})`}. This tank is ${WATER_NAMES[si.water]}${reading}.`, pw !== si.water);
    }
    body.appendChild(home);

    // ---- the rarely used actions
    const more = document.createElement("div");
    more.className = "pet-more-actions";
    const box = this.host.breederState(f.id);
    more.innerHTML = `${box ? `<button class="btn ghost breeder">${iconText("heart", box === "in" ? "Let Out of Breeder Box" : "Into Breeder Box")}</button>` : ""}${s.tanks.length > 1 ? `<button class="btn ghost move">${iconLine("move", `Move ${f.name}`)}</button>` : ""}<button class="btn danger sell">${iconText("money", `Sell · $${fmtMoney(petSellPrice(f))}`)}</button>`;
    body.appendChild(more);
    more.querySelector(".breeder")?.addEventListener("click", () => {
      const err = this.host.toggleBreeder(f.id);
      if (err) return this.host.toast(err);
      this.showPet(null);
    });
    more.querySelector(".move")?.addEventListener("click", () => {
      const options = s.tanks.map((t, i) => {
        const pets = t.fish.filter((x) => !x.dead).length;
        const max = TANK_SIZES[t.tank].maxPets;
        const small = sizeAtLeast(t.tank, petMinTank(f.species));
        const water = waterKind(sgOf(t.env.salt ?? 0, t.env.evap ?? 0));
        return { i, label: t.name, sub: `${tankLabel(t.tank)}\u00a0· ${pets}/${max}\u00a0Inhabitants`, full: pets >= max, small: !small, wet: water !== petWater(f.species) };
      }).filter((o) => o.i !== s.active);
      choicePopup(`Move ${f.name}?`, `${f.name} will swim in the other tank from now on.`, options.map((o) => ({ label: o.label, name: true, sub: o.full ? "Full" : o.small ? `Too Small: Needs ${TANK_SIZES[petMinTank(f.species)].gallons} gal+` : o.wet ? titleCase(`Wrong Water: Needs ${WATER_NAMES[petWater(f.species)]}`) : o.sub, disabled: o.full || o.small || o.wet })), (k) => {
        const err = this.host.moveToTank(f.id, options[k].i);
        if (err) return this.host.toast(err);
        this.showPet(null);
      });
    });
    more.querySelector(".sell")!.addEventListener("click", () => {
      // the price as it is now (its health and mood may have moved since the page opened), and that is what it's sold for
      const now = this.host.fishList().find((x) => x.id === f.id);
      if (!now) return this.showPet(null);
      const price = petSellPrice(now), best = petSellPrice({ ...now, health: 100, happiness: 100, grow: 1 });
      const why = f.bred ? " Pets bred at home sell for less than store-bought ones." : "";
      const tip = price < best ? ` ${(now.grow ?? 1) < 1 ? "Fully grown, healthy and happy" : "In perfect health and happy"}, it would be $${fmtMoney(best)}.` : "";
      confirmPopup(`Sell ${f.name}?`, `The Pet Store pays $${fmtMoney(price)} for ${f.name}.${tip}${why}`, `Sell for $${fmtMoney(price)}`, () => {
        this.host.sellPet(f.id, price);
        this.showPet(null);
      });
    });
  }
}

/** a pet as the Tank sheet lists it */
type PetInfo = ReturnType<PanelHost["fishList"]>[number];
/** how a pet is doing: its sort rank (those that need you first), the badge's color class, icon and label */
type PetStatus = [rank: number, cls: string, ic: IconName, label: string];

/** how a pet is doing (those that need you sort first) */
function petStatus(f: PetInfo): PetStatus {
  return f.sick && !f.treated ? [0, "bad", "sick", "Sick"]
    : f.treated ? [1, "info", "pill", "Getting Better"]
    : f.hunger < 30 ? [2, "warn", "feed", "Hungry"]
    : f.happiness < 35 ? [2, "warn", "worried", "Unhappy"]
    : [3, "good", "happy", "Happy"];
}

const chev = (d: string) => `<svg class="ic chev" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const CHEV_LEFT = chev("M15 5.5l-6.5 6.5 6.5 6.5");
export const CHEV_RIGHT = chev("M9 5.5l6.5 6.5-6.5 6.5");
const CHEV_DOWN = chev("M6.5 9.5l5.5 5.5 5.5-5.5");

/** a pet's stage of life, by how grown it is: fry (tadpoles, shrimplets, hatchlings) are babies, then young, then grown */
function lifeStage(species: SpeciesId, grow: number): string {
  if (grow >= 1) return "Adult";
  if (grow < 0.5) return species === "dwarf" ? "Tadpole" : SPECIES[species].kind === "fish" && species !== "musk" && species !== "axolotl" ? "Fry" : "Baby";
  return "Juvenile";
}

/** how long a pet has been yours: "Born 12 Min Ago", "Joined Today", "Joined 3 Days Ago" */
function sinceText(since: number | undefined, bred: boolean): string {
  if (!since) return "With You from Early On";
  const verb = bred ? "Born" : "Joined";
  const min = Math.max(0, (Date.now() - since) / 60000);
  if (min < 1) return `${verb} Just Now`;
  if (min < 60) return `${verb} ${Math.floor(min)} Min Ago`;
  if (bred && min < 60 * 24) return `${verb} ${Math.floor(min / 60)} Hr Ago`;
  // calendar days, so last night's pet "joined yesterday"
  const day = (t: number) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / 86400000);
  const days = day(Date.now()) - day(since);
  if (days <= 0) return `${verb} Today`;
  if (days === 1) return `${verb} Yesterday`;
  if (days < 60) return `${verb} ${days} Days Ago`;
  if (days < 730) return `${verb} ${Math.floor(days / 30.4)} Months Ago`;
  return `${verb} ${Math.floor(days / 365)} Years Ago`;
}


/** a titled card on a pet's profile page */
function section(ic: IconName, title: string) {
  const g = document.createElement("section");
  g.className = "tgroup pp-card";
  g.innerHTML = `<h4>${iconText(ic, title)}</h4>`;
  return g;
}

/** a labeled stat bar with its value; green, amber below 45%, red below 25% */
function statBar(id: number, ic: IconName, label: string, v: number) {
  const lvl = v < 25 ? "bad" : v < 45 ? "warn" : "good";
  return `<div class="pbar ${lvl}">${icon(ic)}<span class="pbar-l">${label}</span><div class="bar"><i data-roll="bar:${label}:${id}" style="width:${Math.round(v)}%"></i></div><span class="pbar-v" data-roll="${label}:${id}">${Math.round(v)}%</span></div>`;
}

/** Builds a Tank tab's rows: into the page itself, a group card, or the settings under a switch. */
class TankRows {
  /** where new rows go */
  into: HTMLElement;

  constructor(readonly body: HTMLElement, private readonly onChange: () => void) {
    this.into = body;
  }

  row(html: string) {
    const d = document.createElement("div");
    d.className = "row";
    d.innerHTML = html;
    this.into.appendChild(d);
    return d;
  }

  /** a titled card that the next rows go into */
  group(ic?: IconName, title?: string) {
    const g = document.createElement("section");
    g.className = "tgroup";
    if (ic && title) g.innerHTML = `<h4>${iconText(ic, title)}</h4>`;
    this.body.appendChild(g);
    this.into = g;
    return g;
  }

  /** the settings that belong to a switch: the next rows go here, and they hide while the switch is off */
  subOf(on: boolean) {
    const d = document.createElement("div");
    d.className = "tsub";
    d.hidden = !on;
    this.into.appendChild(d);
    this.into = d;
    return d;
  }

  /** set by the board of tiles in Watch mode: it shows a piece of gear's main switch as a tile */
  device: ((gear: string, ic: IconName, name: string, on: boolean, owned: boolean, set: (v: boolean) => void) => void) | null = null;

  /** the main switch of a piece of gear (`gear`: the id of its first level): a tile on the board, or else a row here */
  main(gear: string, ic: IconName, name: string, label: string, sub: string, on: boolean, owned: boolean, set: (v: boolean) => void) {
    if (this.device) this.device(gear, ic, name, on && owned, owned, set);
    else this.toggle(ic, label, sub, on, owned, set);
  }

  /** a gear's on/off switch (grayed out until it's bought) */
  toggle(ic: IconName, label: string, sub: string, on: boolean, owned: boolean, set: (v: boolean) => void) {
    const r = this.row(`<div><label></label><small></small></div><button class="toggle"></button>`);
    r.querySelector("label")!.innerHTML = iconText(ic, label);
    r.querySelector("small")!.textContent = owned ? sub : "Buy it in Supplies → Gear.";
    const t = r.querySelector("button")!;
    t.classList.toggle("on", on && owned);
    t.disabled = !owned;
    t.addEventListener("click", () => {
      set(!t.classList.contains("on"));
      t.classList.toggle("on");
      this.onChange();
    });
    return r;
  }

  /** a setting with a few named choices: its title and a line under it, then a segmented control (`cur` chosen) */
  choice(ic: IconName, label: string, sub: string, names: readonly string[], cur: number, pick: (i: number) => void, ariaLabel = label) {
    const r = this.row(`<div><label></label><small></small></div><div class="seg" role="radiogroup"></div>`);
    r.classList.add("stack");
    r.querySelector("label")!.innerHTML = iconText(ic, label);
    r.querySelector("small")!.textContent = sub;
    const box = r.querySelector(".seg")!;
    box.setAttribute("aria-label", ariaLabel);
    radios(box, names, cur, pick);
    return r;
  }
}

/** Fill a segmented control (a role="radiogroup") with one radio button per name, `cur` chosen. A click marks the
 *  clicked one and calls `pick` with its index. */
function radios(box: Element, names: readonly string[], cur: number, pick: (i: number) => void) {
  names.forEach((name, i) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.setAttribute("role", "radio");
    b.addEventListener("click", () => {
      markRadios(box, i);
      pick(i);
    });
    box.appendChild(b);
  });
  markRadios(box, cur);
}

/** show button `cur` of a segmented control as the chosen one */
function markRadios(box: Element, cur: number) {
  box.querySelectorAll("button").forEach((b, j) => {
    b.classList.toggle("on", j === cur);
    b.setAttribute("aria-checked", String(j === cur));
  });
}

/** keep a range input's pink fill in step with its value (the track is painted from --fill) */
function fillRange(input: HTMLInputElement) {
  const paint = () => input.style.setProperty("--fill", ((+input.value - +input.min) / (+input.max - +input.min)) * 100 + "%");
  input.addEventListener("input", paint);
  paint();
}

/** italic scientific-name label */
function sciLabel(name: string) {
  const e = document.createElement("i");
  e.className = "sci";
  e.textContent = name;
  return e;
}
