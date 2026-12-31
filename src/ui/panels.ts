// The sheets (opening, closing and pulling them) and the Habitat pages. What is in the Shop, Storage and Settings is
// made in React: src/menus.
import { type AntId } from "#config/ants";
import { type CrewId } from "#config/crew";
import { type AntTrouble } from "#systems/ants";
import { type CrewTrouble } from "#systems/crew";
import type { WebGLRenderer } from "three";
import {
  type SpeciesId,
  type WaterKind,
} from "#config";
import type { BreedInfo } from "#game/tankLife";
import { type GameState } from "#save";
import { $ } from "./hud";
import { swipeBack } from "./swipeTabs";
import { HabitatMenu, type TankTab } from "#menus/habitat";
import { ShopMenu, type ShopTab } from "#menus/shop";
import { StorageMenu } from "#menus/storage";
import { SettingsMenu } from "#menus/settings";
import { sound } from "#audio";
import type { Listing } from "#net/market";

export type { TankTab };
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
  fishList(): { id: number; name: string; species: SpeciesId; variant: string; seed: number; hunger: number; happiness: number; sick: boolean; treated: boolean; treatLeft: number; health: number; note: string | null; grow?: number; expecting?: boolean; bred?: boolean; since?: number; pearl?: { t: number; q: number } | null; listed?: boolean }[];
  /** a pet from the Shop's stock moves into the tank and is paid for; why not, or null */
  buyPet(species: SpeciesId, variant: string, seed: number, price: number): string | null;
  /** pets are for sale now (8 AM to 8 PM in-game) */
  storeOpen(): boolean;
  swimAs(id: number): void;
  /** sell a pet to the Shop for `cents` (petSellPrice, as the player was shown it) */
  sellPet(id: number, cents: number): void;
  /** why that pet can't be sold now, or null */
  sellBlock(id: number): string | null;
  /** selling to other players (net/market.ts) */
  market: {
    /** the server can be reached and has a Market */
    open(): boolean;
    /** what this pet is on sale for; null while the server hasn't confirmed it, or it isn't on sale */
    sale(id: number): Listing | null;
    sell(id: number): void;
    takeOff(id: number): void;
  };
  /** how this pet stands with breeding right now (see TankLife.breedInfo), or null if its kind has no young here */
  breedInfo(id: number): BreedInfo | null;
  /** the Breeder Box for this pet: "in" it, "out" of it (and it could go in), or null (no box, or it can't use one) */
  breederState(id: number): "in" | "out" | null;
  /** move a pet into the Breeder Box or let it out; an error message, or null */
  toggleBreeder(id: number): string | null;
  /** move a pet into another of the player's tanks; returns an error message, or null */
  moveToTank(id: number, tank: number): string | null;
  /** go to another tank (saves, swaps and reloads behind the loading screen) */
  goToTank(tank: number): void;
  renameTank(tank: number, name: string): void;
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
  envInfo(): { capacity: number; bioload: number; filter: number; plants: number; land: number };
  /** the Balance card on Habitat → Water, which keeps itself up to date (ui/balanceCard.ts) */
  balanceCard: HTMLElement;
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
  setLook(id: string): void;
  buyLook(id: string): string | null;
  /** a bag of soil or substrate for the Landscape tool; returns why not, or null */
  buySubstrate(id: string): string | null;
  /** a culture of springtails or isopods; returns why not, or null */
  buyCrew(id: CrewId): string | null;
  /** how many the tank on screen holds, and what is wrong for them */
  crew(id: CrewId): { count: number; /** no room for more of its kind */ full: boolean; trouble: CrewTrouble };
  /** close in on one of them */
  lookAtCrew(id: CrewId): void;
  /** an ant queen and her first workers; returns why not, or null */
  buyAnts(id: AntId): string | null;
  /** the tank's colony (id null: none), and what would be wrong for a kind of ant here */
  ants(): { id: AntId | null; workers: number; food: number; health: number; trouble: AntTrouble; check(id: AntId): AntTrouble };
  feedAnts(): string | null;
  rehomeAnts(): void;
  lookAtAnts(): void;
  setFrame(style: "framed" | "glass"): void;
  onChange(): void;
  /** gear that was turned off is in the tank again */
  gearBack(): void;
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
const SHEETS = ["shop", "tankPanel", "settingsPanel", "playersPanel", "marketPanel", "journalPanel", "storagePanel", "debugPanel"] as const;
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
export class Panels {
  private readonly shop: ShopMenu;
  private readonly storage: StorageMenu;
  private readonly habitat: HabitatMenu;
  private readonly settings: SettingsMenu;
  /** the cloud save's status changed: redraw it if Settings is open */
  refreshSync() {
    this.settings.refresh();
  }
  constructor(host: PanelHost) {
    document.querySelectorAll<HTMLButtonElement>("[data-close]").forEach((b) =>
      b.addEventListener("click", () => this.close(b.dataset.close!)),
    );
    for (const id of SHEETS) this.pullable($(id), id);
    this.shop = new ShopMenu(host, () => this.isShown("shop"));
    this.storage = new StorageMenu(host);
    $("shopBack").innerHTML = CHEV_LEFT;
    $("shopBack").addEventListener("click", () => {
      sound.click();
      this.shopBack();
    });
    swipeBack($("shopGrid"), () => this.shop.onPet, () => this.shopBack());
    $("tankBack").innerHTML = CHEV_LEFT;
    this.habitat = new HabitatMenu(host, { shop: (tab) => this.openShop(tab), close: () => this.close() });
    this.settings = new SettingsMenu(host);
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
    grip.dataset.tip = ""; // (its name: showAsPage)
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
      if (side.matches && document.documentElement.classList.contains("viewing")) return; // (over your own tank it has one size and place)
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

  /** the storage (from the Habitat menu): decor put away, shared by all tanks, and the decor this tank has out */
  openStorage() {
    this.reveal("storagePanel");
    this.storage.render();
  }

  /** from a pet in the Shop back to the list; false when there is nothing to go back to */
  shopBack() {
    return this.shop.back();
  }

  /** the Shop: pets, food and care, plants and decor, gear */
  openShop(tab?: ShopTab) {
    this.shop.opened(tab);
    this.reveal("shop");
    this.shop.render();
    this.shop.swipeHint();
  }

  /** the Habitat sheet, open on one of its pages */
  openTankTab(tab: TankTab) {
    this.reveal("tankPanel");
    this.habitat.open(tab);
  }

  /** the Habitat sheet, open on My Habitats */
  openTanks() {
    this.reveal("tankPanel");
    this.habitat.open("Tanks");
  }

  /** redraw My Habitats if it is showing (a tank was bought, removed or renamed) */
  renderTanks() {
    if (this.habitat.onTanks) this.renderTank();
  }

  /** redraw the Habitat sheet if it is showing */
  renderTank() {
    if (this.isShown("tankPanel")) this.habitat.render();
  }

  openSettings() {
    this.reveal("settingsPanel");
    this.settings.show();
  }

}

const chev = (d: string) => `<svg class="ic chev" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const CHEV_LEFT = chev("M15 5.5l-6.5 6.5 6.5 6.5");
export const CHEV_RIGHT = chev("M9 5.5l6.5 6.5-6.5 6.5");

/** Fill a segmented control (a role="radiogroup") with one radio button per name, `cur` chosen. A click marks the
 *  clicked one and calls `pick` with its index. */
export function radios(box: Element, names: readonly string[], cur: number, pick: (i: number) => void) {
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
export function fillRange(input: HTMLInputElement) {
  const paint = () => input.style.setProperty("--fill", ((+input.value - +input.min) / (+input.max - +input.min)) * 100 + "%");
  input.addEventListener("input", paint);
  paint();
}
