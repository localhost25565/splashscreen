// The Shop's Inhabitants page (its sheet and other tabs are ui/panels.ts): what is in stock, by the
// Freshwater or Saltwater, in order of price. Only species that can be bought now are listed. One opens
// on the very pets that are here, each with its own look, to pick from and buy.
// The stock (store/stock.ts) has deliveries, and a lineup that changes. The lineup is read as the
// page opens, and a species being looked at gets no delivery, so nothing changes under the player.
import { canPay, freeShop } from "#systems/freeShop";
import { inMyUnit, rangeText } from "./temperature";
import type { WebGLRenderer } from "three";
import {
  AISLES, AISLE_OF, CARE, SPECIES, TANK_SIZES, WATER_NAMES, biggestCm, cmText, lookParts, maxPets, petHappyTank, petMinTank, petTitle, petWater, sexOf,
  stockPrice, tankAtLeast, tankWater, type SpeciesId,
} from "#config";
import type { GameState, StockFish } from "#save";
import { sound } from "#audio";
import { refreshStock, shelfLineup, takeFromStock } from "#store/stock";
import { $, fmtMoney } from "./hud";
import { titleCase } from "./text";
import { showShopPet } from "./thumbs";

export interface PetShopHost {
  state: GameState;
  renderer: WebGLRenderer;
  /** pets are only sold in the daytime (8 AM to 8 PM) */
  storeOpen(): boolean;
  petCount(): number;
  envInfo(): { capacity: number; bioload: number; land: number };
  /** a pet moves into the tank and is paid for; why not, or null */
  buyPet(species: SpeciesId, variant: string, seed: number, price: number): string | null;
  toast(msg: string): void;
  /** save the game */
  onChange(): void;
}

type Water = "fresh" | "salt";
const dollars = (cents: number) => "$" + fmtMoney(cents);
const waterOf = (id: SpeciesId): Water => (petWater(id) === "salt" ? "salt" : "fresh");

function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export class PetShop {
  private water: Water = "fresh";
  /** the dearest pets first */
  private high = false;
  /** the species on the shelves since the page was opened */
  private lineup = new Set<SpeciesId>();
  /** the species whose page shows (null: the list), and which of its pets is picked */
  private species: SpeciesId | null = null;
  private seed = 0;
  private listScroll = 0;
  /** what the page was drawn from: it is drawn again once that changes */
  private drawn = "";

  /** `showing`: the page is on screen; `redraw`: draw the sheet again */
  constructor(private readonly host: PetShopHost, private readonly showing: () => boolean, private readonly redraw: () => void) {
    setInterval(() => {
      if (!this.showing()) return;
      this.restock();
      if (this.key() !== this.drawn) this.redraw();
    }, 1000);
  }

  /** the Shop was opened: today's shelves, starting on the pets that suit this tank's water */
  opened() {
    this.water = tankWater() === "salt" ? "salt" : "fresh";
    this.species = null;
    this.lineup = new Set(shelfLineup());
    this.restock();
  }

  /** the name over the page: a species' own, or null for the list */
  get title() {
    return this.species && SPECIES[this.species].name;
  }

  /** from a species back to the list; false when the list shows already */
  back(): boolean {
    if (!this.species) return false;
    const id = this.species;
    this.species = null;
    this.redraw();
    $("shopGrid").scrollTop = this.listScroll;
    this.focus(id);
    return true;
  }

  private focus(key: string) {
    $("shopGrid").querySelector<HTMLElement>(`button[data-key="${key}"]`)?.focus({ preventScroll: true });
  }

  private restock() {
    if (refreshStock(this.host.state, Date.now(), this.species ?? undefined)) this.host.onChange();
  }

  private stock(id: SpeciesId): StockFish[] {
    return this.host.state.store?.find((t) => t.species === id)?.fish ?? [];
  }

  private key() {
    const { state } = this.host, id = this.species;
    const on = id ? [id] : [...this.lineup];
    return [
      id, this.seed, this.water, freeShop.on, state.cents, state.tank, tankWater(), this.host.petCount(), this.host.storeOpen(), id && this.worries(id).join(),
      ...on.map((x) => this.stock(x).map((f) => f.seed).join(".")),
    ].join("|");
  }

  render(): HTMLElement {
    // (sold or gone meanwhile: the next one, or back to the list)
    if (this.species) {
      const here = this.stock(this.species);
      if (!here.length) this.species = null;
      else if (!here.some((f) => f.seed === this.seed)) this.seed = here[0].seed;
    }
    this.drawn = this.key();
    return this.species ? this.petPage(this.species) : this.list();
  }

  private picture(img: HTMLImageElement, species: SpeciesId, f: StockFish, big = false) {
    img.alt = "";
    showShopPet(img, this.host.renderer, species, f.variant, f.seed, big);
  }

  // ------------------------------------------------------------ the list
  private list() {
    const page = make("div", "ps-list");
    const seg = make("div", "seg ps-water");
    for (const w of ["fresh", "salt"] as const) {
      const b = make("button", w === this.water ? "on" : "", w === "fresh" ? "Freshwater" : "Saltwater");
      b.dataset.key = w;
      b.setAttribute("aria-pressed", String(w === this.water));
      b.addEventListener("click", () => {
        if (w === this.water) return;
        sound.click();
        this.water = w;
        this.redraw();
        $("shopGrid").scrollTop = 0;
      });
      seg.append(b);
    }
    const sort = make("div", "seg ps-water ps-sort");
    for (const high of [false, true]) {
      const b = make("button", high === this.high ? "on" : "", high ? "Price: High to Low" : "Price: Low to High");
      b.dataset.key = high ? "high" : "low";
      b.setAttribute("aria-pressed", String(high === this.high));
      b.addEventListener("click", () => {
        if (high === this.high) return;
        sound.click();
        this.high = high;
        this.redraw();
      });
      sort.append(b);
    }
    page.append(seg, sort);
    if (!this.open()) page.append(make("p", "pp-note warn", "Pets are sold from 8 AM to 8 PM. You can still look around."));
    // one list of that water's pets, ordered by what each costs ("From …" where its pets differ)
    const from = (id: SpeciesId) => Math.min(...this.stock(id).map((f) => stockPrice(id, f.variant)));
    const way = this.high ? -1 : 1;
    const here = AISLES.filter((a) => a.water === this.water)
      .flatMap((a) => (Object.keys(SPECIES) as SpeciesId[]).filter((id) => AISLE_OF[id] === a.id && this.lineup.has(id) && this.stock(id).length))
      .sort((a, b) => way * (from(a) - from(b)));
    if (here.length) {
      const grid = make("div", "ps-grid");
      for (const id of here) grid.append(this.card(id));
      page.append(grid);
    } else {
      const none = make("div", "ps-none");
      none.append(make("b", "", "All Sold Out"), make("p", "", "Every pet here has found a home. The next delivery comes in a few minutes."));
      page.append(none);
    }
    return page;
  }

  private card(id: SpeciesId) {
    const here = this.stock(id), prices = here.map((f) => stockPrice(id, f.variant)), from = Math.min(...prices);
    const b = make("button", "ps-card");
    b.dataset.key = id;
    const stage = make("span", "ps-stage"), img = make("img");
    stage.append(img);
    this.picture(img, id, here[0]);
    if (SPECIES[id].rare !== undefined) stage.append(make("small", "ps-rare", "Rare"));
    const line = make("span", "ps-line"), n = make("small", "", `${here.length} in Stock`);
    n.dataset.roll = `stock:${id}`;
    line.append(make("span", "ps-price", (prices.some((p) => p !== from) ? "From " : "") + dollars(from)), n);
    b.append(stage, make("b", "", SPECIES[id].name), line);
    const no = this.unfit(id);
    if (no) b.append(make("small", "ps-no", no));
    b.addEventListener("click", () => {
      sound.click();
      this.listScroll = $("shopGrid").scrollTop;
      this.species = id;
      this.seed = here[0].seed;
      this.redraw();
      $("shopGrid").scrollTop = 0;
      if (document.activeElement === document.body) $("shopBack").focus({ preventScroll: true });
    });
    return b;
  }

  // ------------------------------------------------------------ one species
  /** pets are sold by day (Infinite Money: at any hour) */
  private open() {
    return freeShop.on || this.host.storeOpen();
  }

  /** why it can't live in this tank at all */
  private unfit(id: SpeciesId): string | null {
    const min = petMinTank(id);
    if (petWater(id) !== tankWater()) return waterOf(id) === "salt" ? "Needs a Saltwater Tank" : "Needs a Freshwater Tank";
    return freeShop.on || tankAtLeast(min) ? null : `Needs a ${TANK_SIZES[min].gallons} gal+ Tank`;
  }

  /** what it wouldn't like about this tank, though it can live here */
  private worries(id: SpeciesId): string[] {
    const sp = SPECIES[id], t = this.host.state.env.temp, happy = petHappyTank(id), { capacity, bioload, land } = this.host.envInfo(), out: string[] = [];
    const where = sp.kind === "frog" ? "air" : "water";
    if (sp.kind === "frog" && land < 0.02) out.push("It has no dry land here: lower the water or build up a bank first.");
    if (sp.climate && (this.host.state.env.humidity ?? 100) < sp.climate.humidity) out.push("The air is too dry for it here: a lid, a Mister or a Fogger, and plants keep it damp.");
    if (t < sp.tempMin) out.push(`The ${where} is too cold for it: it likes ${rangeText(sp.tempMin, sp.tempMax)}.`);
    if (t > sp.tempMax) out.push(`The ${where} is too warm for it: it likes ${rangeText(sp.tempMin, sp.tempMax)}.`);
    if (!tankAtLeast(happy)) out.push(`It would feel cramped here: it is happiest in ${TANK_SIZES[happy].gallons} gal or more.`);
    if (bioload + sp.bioload > capacity) out.push("The tank would be overcrowded. Add plants or a better filter first.");
    return out;
  }

  private petPage(id: SpeciesId) {
    const { host } = this, sp = SPECIES[id], here = this.stock(id), f = here.find((x) => x.seed === this.seed)!;
    const price = stockPrice(id, f.variant), title = petTitle(id, f.variant);
    const page = make("div", "ps-pet");

    // ---- the pet, and the others of its kind that are here
    const left = make("div", "ps-look"), stage = make("div", "ps-stage big"), img = make("img");
    stage.append(img);
    this.picture(img, id, f, true);
    if (sp.rare !== undefined) stage.append(make("small", "ps-rare", "Rare"));
    left.append(stage);
    if (here.length > 1) {
      const row = make("div", "ps-mates");
      here.forEach((m, i) => {
        const b = make("button", m === f ? "on" : ""), pic = make("img");
        b.dataset.key = `mate${m.seed}`;
        b.setAttribute("aria-label", `${petTitle(id, m.variant)}, ${i + 1} of ${here.length}`);
        b.setAttribute("aria-pressed", String(m === f));
        b.append(pic);
        this.picture(pic, id, m);
        b.addEventListener("click", () => {
          if (m.seed === this.seed) return;
          sound.click();
          this.seed = m.seed;
          this.redraw();
        });
        row.append(b);
      });
      left.append(row);
    }
    const n = make("small", "ps-count", `${here.length} in Stock`);
    n.dataset.roll = "stock";
    left.append(n);

    // ---- what it is, and how it would do in this tank
    const right = make("div", "ps-facts");
    right.append(make("h3", "", title), make("i", "sci", sp.scientific), make("p", "", sp.blurb));
    const no = this.unfit(id), worries = this.worries(id);
    if (no) right.append(make("p", "pp-note warn", `It can't live in this tank. ${no.replace("Tank", "tank").replace("Saltwater", "saltwater").replace("Freshwater", "freshwater").replace("Needs", "It needs")}.`));
    else if (worries.length) for (const w of worries) right.append(make("p", "pp-note warn", w));
    else right.append(make("p", "pp-note", "It suits this tank."));
    const needs = make("p", "ps-needs");
    needs.append(make("b", "", "Needs "), inMyUnit(sp.needs));
    right.append(needs);

    const tiles = make("div", "pp-look");
    const tile = (label: string, value: string, sub = "") => {
      const t = make("div", "pp-tile pp-care");
      t.append(make("small", "", label), make("b", "", value));
      if (sub) t.append(make("span", "", sub));
      tiles.append(t);
    };
    const parts = lookParts(id, f.variant), sex = sexOf(id, f.variant, f.seed);
    if (sex && !parts.some((p) => p.key === "sex")) tile("Sex", sex === "m" ? "Male" : "Female");
    for (const p of parts) tile(p.label, p.options.find((o) => o.id === p.value)?.name ?? p.value);
    const min = petMinTank(id), happy = petHappyTank(id), care = CARE[id];
    tile("Tank", min === "tiny" ? "Any Size" : `${TANK_SIZES[min].gallons} gal+`, happy === min ? "" : `Happiest in ${TANK_SIZES[happy].gallons} gal or more.`);
    tile("Water", titleCase(WATER_NAMES[petWater(id)]), `${rangeText(sp.tempMin, sp.tempMax)}.`);
    tile("Size", `Up to ${cmText(biggestCm(id))}`);
    tile("Care", ...care.difficulty);
    tile("Temperament", ...care.temper);
    tile("Diet", ...care.eats);

    // ---- buying it: always in reach at the bottom
    const bar = make("div", "ps-buy"), buy = make("button", "buy");
    const cents = host.state.cents;
    const stop = no ?? (!this.open() ? "Opens at 8 AM" : host.petCount() >= maxPets() ? "Your Habitat Is Full" : !canPay(host.state, price) ? `Need ${dollars(price - cents)} More` : null);
    buy.textContent = stop ?? `Buy ${title}`;
    buy.disabled = !!stop;
    buy.dataset.key = "buy";
    buy.addEventListener("click", () => this.buy(id, f, price));
    bar.append(make("b", "", dollars(price)), buy);

    const cols = make("div", "ps-cols");
    right.append(tiles);
    cols.append(left, right);
    page.append(cols, bar);
    return page;
  }

  private buy(id: SpeciesId, f: StockFish, price: number) {
    const { host } = this;
    if (!this.open() || !this.stock(id).includes(f)) return this.redraw(); // (closed or gone since the page was drawn)
    const err = host.buyPet(id, f.variant, f.seed, price);
    if (err) return host.toast(err + ".");
    takeFromStock(host.state, id, f.seed);
    host.onChange();
    if (!this.stock(id).length) this.back(); // (the last one: its card is gone too)
    else this.redraw();
  }
}
