// The Market sheet: pets on sale from other players, and your own on sale. Its pages are drawn by menus/market.tsx; the selling
// steps and the lock on a listed pet are in net/market.ts.
import type { WebGLRenderer } from "three";
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { SPECIES, petWater, stockPrice, type SpeciesId } from "#config";
import { sound } from "#audio";
import { Browse, ListingPage, Selling, type BrowseList, type MarketHost, type Water } from "#menus/market";
import { ApiError } from "#net/api";
import { MARKET, type Listing, type MarketSort } from "#net/market";
import { petLabel, type Multiplayer } from "#net/multiplayer";
import type { FishSave } from "#save";
import { $, fmtMoney } from "./hud";
import type { IconName } from "./icons";
import { CHEV_LEFT, type Panels } from "./panels";
import { petRef, pickPet } from "./pickPet";
import { askPopup, confirmPopup, priceFrom } from "./popups";
import { SwipeTabs, slideIn, swipeBack } from "./swipeTabs";

export interface MarketUiHost {
  renderer: WebGLRenderer;
  /** your living pets in all your tanks */
  myPets(): { pet: FishSave; tank: string }[];
  askName(): void;
  toast(msg: string, ic?: IconName): void;
  /** a pet went on or off sale: redraw what shows it */
  changed(): void;
}

const BROWSE = 0;
const speciesIn = (w: Water) => (w === "all" ? undefined : (Object.keys(SPECIES) as SpeciesId[]).filter((id) => (petWater(id) === "salt") === (w === "salt")));

export class MarketUi {
  private readonly root = createRoot($("marketBody"));
  private readonly tabs: SwipeTabs;
  private readonly actions: MarketHost;
  private list: BrowseList = { water: "all", sort: "new", listings: null, more: false, loading: false, error: null };
  /** the listing whose page shows, and where the list was scrolled to */
  private one: Listing | null = null;
  private listScroll = 0;
  /** counts the lists asked for: only the latest one counts */
  private asked = 0;

  constructor(private readonly mp: Multiplayer, private readonly panels: Panels, private readonly host: MarketUiHost) {
    this.actions = {
      renderer: host.renderer,
      askName: () => host.askName(),
      show: (water, sort) => {
        if (water === this.list.water && sort === this.list.sort) return;
        sound.click();
        this.list = { ...this.list, water, sort, listings: null };
        $("marketBody").scrollTop = 0;
        void this.load();
      },
      refresh: () => {
        sound.click();
        void this.load();
      },
      more: () => void this.load(true),
      open: (l) => this.show(l),
      buy: async (l) => {
        const err = await mp.market.buy(l);
        if (err) {
          sound.nope();
          host.toast(err, "warning");
          if (!mp.market.buyBlock(l)) void this.load(); // (someone else may have it: look again)
          return this.render();
        }
        sound.welcome();
        this.list.listings = this.list.listings?.filter((x) => x.id !== l.id) ?? null;
        if (this.one?.id === l.id) this.show(null);
      },
      sell: () => {
        sound.click();
        pickPet(host.renderer, "Sell a Pet", "Which pet do you want to put on the Market?", host.myPets(), (p) => this.sell(p), (p) => mp.market.block(p));
      },
      takeOff: async (l) => {
        const err = await mp.market.takeOff(l);
        if (err) host.toast(err, "warning");
        else if (mp.market.listed(l.pet)) host.toast("It's still coming off sale…");
        host.changed();
        this.render();
      },
    };
    this.tabs = new SwipeTabs($("marketTabs"), $("marketBody"), [["Browse", "market"], ["My Sales", "money"]], () => this.render());
    this.tabs.enabled = () => !this.one;
    $("marketBack").innerHTML = CHEV_LEFT;
    $("marketBack").addEventListener("click", () => this.show(null));
    swipeBack($("marketBody"), () => !!this.one, (dx) => this.show(null, dx));
    this.refresh();
  }

  /** something the server said changed (each check-in) */
  refresh() {
    $("viewMarket").hidden = !this.mp.online || !this.mp.market.available;
    if (this.panels.isShown("marketPanel")) this.render();
  }

  open() {
    this.one = null;
    this.tabs.index = BROWSE;
    this.panels.openSheet("marketPanel");
    this.render();
    void this.load();
  }

  /** open a listing's page, or go back to the list (`from`: how far it was already dragged, px) */
  private show(l: Listing | null, from = 0) {
    if (!l && !this.one) return;
    sound.click();
    const body = $("marketBody"), left = this.one?.id;
    if (l) this.listScroll = body.scrollTop;
    this.one = l;
    this.render();
    body.scrollTop = l ? 0 : this.listScroll;
    if (l) $("marketBack").focus({ preventScroll: true });
    else body.querySelector<HTMLElement>(`[data-listing="${left}"]`)?.focus({ preventScroll: true });
    slideIn(body, !!l, from);
  }

  private async load(more = false) {
    const had = more ? this.list.listings ?? [] : [], n = ++this.asked, { water, sort } = this.list;
    if (!this.mp.profile) return this.render();
    this.list = { ...this.list, loading: true, error: null };
    this.render();
    try {
      const r = await this.mp.market.browse({ sort, species: speciesIn(water), from: had.length });
      if (n !== this.asked) return;
      // (one sold meanwhile moves the rest up: never show one twice)
      const seen = new Set(had.map((l) => l.id));
      this.list = { ...this.list, listings: [...had, ...r.listings.filter((l) => !seen.has(l.id))], more: r.more, loading: false };
    } catch (e) {
      if (n !== this.asked) return;
      this.list = { ...this.list, loading: false, error: e instanceof ApiError && e.status !== 0 ? e.message : "Can't reach the server right now. The Market needs the internet." };
    }
    if (this.panels.isShown("marketPanel")) this.render();
  }

  render() {
    const { mp, one, actions: host } = this, { market } = mp, signedIn = !!mp.profile;
    $("marketTabs").classList.toggle("hidden", !!one);
    $("marketBack").classList.toggle("hidden", !one);
    $("marketTitle").textContent = one ? one.pet.name : "Market";
    if (!one) this.tabs.sync();
    const page = one ? createElement(ListingPage, { key: one.id, host, l: one, no: market.buyBlock(one), home: market.homeBlock(one) })
      : this.tabs.index === BROWSE ? createElement(Browse, { key: "browse", host, d: this.list, signedIn })
      : createElement(Selling, {
          key: "mine", host, signedIn, mine: market.mine,
          waiting: this.host.myPets().filter(({ pet }) => market.listed(pet) && !market.of(pet)).map(({ pet }) => ({ id: pet.id, name: pet.name })),
        });
    flushSync(() => this.root.render(page));
  }

  /** ask for a price and put a pet on sale (from My Sales, or its profile) */
  sell(pet: FishSave) {
    const no = this.mp.market.block(pet);
    if (no) return this.host.toast(no, "warning");
    const shop = stockPrice(pet.species, pet.variant ?? ""), who = pet.name;
    askPopup({
      title: `Sell ${who}?`,
      text: `Any player can buy ${who} the ${petLabel(pet)} at your price (new ones cost $${fmtMoney(shop)} in the Shop). Buyers see your player name. ${who} stays in the habitat, locked and safe, for up to ${MARKET.days} days.`,
      ok: "Put on Sale",
      input: fmtMoney(shop),
      inputMode: "decimal",
      onOk: async (v) => {
        const cents = priceFrom(v);
        if (typeof cents === "string") return cents;
        const err = await this.mp.market.sell(petRef(pet), cents);
        this.host.changed();
        this.refresh();
        if (err) return err;
        sound.coin();
        this.host.toast(`${who} is on sale for $${fmtMoney(cents)}.`, "money");
        return null;
      },
    });
  }

  /** take a pet off sale, from its profile */
  takeOff(pet: FishSave) {
    const l = this.mp.market.of(pet);
    if (!l) return this.host.toast(`The server hasn't confirmed ${pet.name}'s sale yet. Give it a moment.`);
    confirmPopup(`Take ${pet.name} Off Sale?`, `${pet.name} is free again right away, but can't go back on sale for one day in the game (20 minutes of play).`, "Take Off Sale", () => void this.actions.takeOff(l), undefined, false);
  }
}
