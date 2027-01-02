// The Shop: what is for sale, in five departments, each with its aisles; one aisle shows at a time, and
// a card opens its thing on a screen of its own (detail.tsx). Food, decor, gear and
// tools are here; the animals are in petShop.tsx. Made in React, on the sheet of ui/panels.ts. Where there is room,
// departments and aisles are one list down the left side; on a narrow screen the departments are tabs to tap or swipe
// (ui/swipeTabs.ts) with the aisles in a row under them.
import { useLayoutEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { sound } from "#audio";
import {
  BRANCHES, CATALOG, MAX_TANKS, TANK, TANK_SIZES, TANK_UPGRADES, WATER_NAMES, WATER_TANK, catalogById, extraTankPrice, gearFits, itemHappyTank, itemMinTank, itemWater,
  roomFor, tankAtLeast, tankFull, tankOrBigger, tankWater, cmText, type BranchId, type CatalogItem, type GroupId,
} from "#config";
import { ANTS, ANT_FOUNDERS, ANT_IDS } from "#config/ants";
import { CREW, CREW_IDS, ISOPODS, type CrewId } from "#config/crew";
import { prefs } from "#prefs";
import { stockOf } from "#save";
import { bedMaterial } from "#scene/ground";
import { BACKGROUNDS, BAG_LITERS, LAYABLE, backgroundTexture } from "#scene/look";
import { canPay, freeShop } from "#systems/freeShop";
import { habitatName } from "#systems/plants";
import { $, fmtMoney } from "#ui/hud";
import { iconText, type IconName } from "#ui/icons";
import { liters } from "#ui/landscapeTool";
import type { PanelHost } from "#ui/panels";
import { SwipeTabs } from "#ui/swipeTabs";
import { titleCase } from "#ui/text";
import { showAnt, showCrew, showItem, showSubstrate } from "#ui/thumbs";
import { Detail } from "./detail";
import { Card, Cards, Chevron, Facts, Icon, Note, Pic, PriceSort, Roll, Room, Section, STAGE, Tag } from "./kit";
import { ITEM, NAME, PetShop, STAND, WORDS } from "./petShop";

export type ShopTab = "pets" | "food" | "decor" | "gear" | "tools";
// side by side in a fixed row: the pets, what they need, how the tank looks, the equipment, and what you hold in your hand
const TABS: [ShopTab, string, IconName][] = [
  ["pets", "Inhabitants", "fish"],
  ["food", "Food & Care", "feed"],
  ["decor", "Decor", "plant"],
  ["gear", "Gear", "wrench"],
  ["tools", "Tools", "net"],
];
interface Aisle { id: string; name: string; /** what is in it, in everyday words */ say?: string }
const named = (...names: string[]): Aisle[] => names.map((name) => ({ id: name, name }));
const AISLES: Record<ShopTab, Aisle[]> = {
  pets: [...BRANCHES],
  food: named("Food", "Care"),
  decor: named("Plants", "Decorations", "Substrates", "Backdrops"),
  gear: named("Equipment", "Tanks"),
  tools: [],
};
const CREW_TAG = <span className="tw:absolute tw:top-1.5 tw:left-1.5 tw:rounded-full tw:bg-night/75 tw:px-2.5 tw:py-1 tw:text-[11.5px] tw:leading-none tw:font-semibold tw:text-leaf">Cleanup Crew</span>;
const SWIPE_HINT_KEY = "vivaria.swipeHint";

/** Gear grouped into upgrade chains by `requires` (Lv 1 → Lv 2 → Lv 3, Small → Medium → Large Tank), in catalog order;
 *  gear outside any chain is a chain of one. */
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
const of = (...kinds: CatalogItem["kind"][]) => CATALOG.filter((c) => kinds.includes(c.kind));

type FactList = ComponentProps<typeof Facts>["items"];
interface Goods {
  id: string;
  /** an animal (ants, cleanup crew): where it stands among the pets */
  group?: GroupId;
  /** its picture: for a card, or (`page`) larger for its own screen */
  pic(page: boolean): ReactNode;
  name: string;
  scientific?: string;
  blurb: string;
  facts: FactList;
  /** something to know about it in this tank */
  warn?: string;
  /** how many you already have (food, care) */
  have?: number;
  /** an upgrade chain: levels bought of n; `upgrade` = the button upgrades what you have */
  level?: { got: number; n: number; upgrade: boolean };
  /** its colors to pick from, and a word about them */
  pick?: ReactNode;
  price: number;
  /** why it can't be bought (the button says this) */
  block?: string | null;
  /** a tag on the picture: it is yours */
  yours?: string;
  /** there is nothing more of it to buy: it is listed under Already Yours */
  done?: boolean;
  /** what the button does in place of buying (e.g. "Use" for a backdrop you own) */
  action?: string;
  /** null, or why not (the player has been told) */
  buy(): string | null;
}
const gal = (t: keyof typeof TANK_SIZES) => `${TANK_SIZES[t].gallons} gal+`;

export class ShopMenu {
  private readonly root = createRoot($("shopGrid"));
  private readonly tabs: SwipeTabs;
  private readonly pets: PetShop;
  private readonly nav = createRoot($("shopNav"));
  /** the aisle each department shows */
  private readonly aisle: Record<ShopTab, string> = { pets: "vertebrates", food: "Food", decor: "Plants", gear: "Equipment", tools: "" };
  /** the thing whose own screen shows (null: the list), and how far down the list was */
  private open: string | null = null;
  private listScroll = 0;
  /** what the page was drawn from: it is drawn again once that changes */
  private drawn = "";
  /** the dearest first */
  private high = false;
  /** the color the isopods' card shows */
  private isopod: CrewId = ISOPODS[0][0];

  constructor(readonly host: PanelHost, private readonly showing: () => boolean) {
    this.tabs = new SwipeTabs($("shopTabs"), $("shopGrid"), TABS.map(([, l, ic]) => [l, ic]), () => this.render());
    this.pets = new PetShop({ ...host, petCount: () => host.fishList().length }, () => showing() && this.petList, () => this.render(), () => this.animals().map((g) => ({
      group: g.group!, water: "fresh", price: g.price, unfit: tankWater() === "salt", card: () => this.card(g),
    })));
    this.tabs.enabled = () => !this.onPage && this.narrow;
    // (money comes in while the Shop is open; the pets keep an eye on theirs themselves)
    setInterval(() => showing() && !this.petList && this.key() !== this.drawn && this.render(), 1000);
  }

  private get tab() {
    return TABS[this.tabs.index][0];
  }
  /** the departments are tabs (otherwise they are in the list at the left) */
  private get narrow() {
    return getComputedStyle($("shopTabs")).display !== "none";
  }
  /** the pets' page shows: the list of animals, or a pet's own screen */
  private get petList() {
    return this.tab === "pets" && !this.open;
  }
  private key() {
    return `${this.host.state.cents}|${this.host.state.tank}|${freeShop.on}`;
  }
  /** one pet or thing shows on its own screen, in place of the aisle */
  get onPage() {
    return !!this.open || (this.petList && !!this.pets.title);
  }
  /** from there back to the list; false when there is nothing to go back to */
  back() {
    if (!this.showing() || !this.onPage) return false;
    if (this.petList) return this.pets.back();
    const id = this.open!;
    this.open = null;
    this.render();
    $("shopGrid").scrollTop = this.listScroll;
    $("shopGrid").querySelector<HTMLElement>(`button[data-key="${id}"]`)?.focus({ preventScroll: true });
    return true;
  }
  private look(g: Goods) {
    sound.click();
    this.listScroll = $("shopGrid").scrollTop;
    this.open = g.id;
    this.render();
    $("shopGrid").scrollTop = 0;
    $("shopBack").focus({ preventScroll: true });
  }
  opened(tab?: ShopTab) {
    this.open = null;
    if (tab) this.tabs.index = TABS.findIndex(([t]) => t === tab);
    this.aisle.pets = "vertebrates";
    if (tab === "gear") this.aisle.gear = "Equipment";
    this.pets.opened();
    this.pets.show("vertebrates");
  }
  /** to another department, or an aisle of this one */
  private go(tab: ShopTab, aisle = this.aisle[tab]) {
    if (tab === this.tab && aisle === this.aisle[tab] && !this.onPage) return;
    sound.click();
    this.open = null;
    this.tabs.index = TABS.findIndex(([t]) => t === tab);
    this.aisle[tab] = aisle;
    if (tab === "pets") this.pets.show(aisle as BranchId);
    this.render();
    $("shopGrid").scrollTop = 0;
  }

  /** draw the page the tabs are on, at once: the sheet or the swipe is about to move it */
  render() {
    this.tabs.sync();
    this.drawn = this.key();
    const { tab } = this, aisle = this.aisle[tab], at = AISLES[tab].find((a) => a.id === aisle), name = at?.name ?? TABS[this.tabs.index][1];
    const goods = this.open || tab !== "pets" ? this.goodsHere() : [];
    const g = this.open ? goods.find((x) => x.id === this.open) : undefined;
    if (!g) this.open = null;
    const pets = this.petList ? this.pets.render(this.high) : null, title = this.petList ? this.pets.title : g?.name ?? null;
    $("shopTitle").textContent = title ?? "Shop";
    $("shopBack").classList.toggle("hidden", !title);
    $("shop").classList.toggle("on-page", !!title); // (a narrow screen puts the tabs and aisles away)
    const page = pets ?? (g ? this.page(g) : this.list(goods));
    flushSync(() => {
      this.nav.render(<Nav tab={tab} aisle={aisle} counts={tab === "pets" ? this.pets.counts() : {}} go={(t, a) => this.go(t, a)} />);
      this.root.render(
        <div key={tab + aisle + (g?.id ?? title ?? "")} className="tw:min-h-full">
          {!title && (
            <div className="tw:mb-3 tw:flex tw:min-h-10 tw:flex-wrap tw:items-center tw:justify-between tw:gap-x-3 tw:gap-y-2.5">
              <span className="tw:min-w-0 tw:flex-1">
                <span role="heading" aria-level={3} className="tw:block tw:font-(family-name:--serif) tw:text-[21px] tw:leading-tight tw:font-medium tw:rail:text-[25px]">{name}</span>
                {at?.say && <span className="tw:mt-0.5 tw:block tw:text-[13px] tw:leading-snug tw:text-dim tw:rail:hidden">{at.say}</span>}
              </span>
              {/* (on a narrow screen: a row of its own, under the name and the prices) */}
              {pets && <span className="tw:order-last tw:flex tw:w-full tw:rail:order-none tw:rail:w-75">{this.pets.waterPick()}</span>}
              <PriceSort high={this.high} set={(high) => {
                sound.click();
                this.high = high;
                this.render();
              }} />
            </div>
          )}
          {page}
        </div>,
      );
    });
  }

  /** the first time the Shop opens on this device: the page nudges sideways, with a tip */
  swipeHint() {
    if (!this.narrow) return;
    try {
      if (localStorage.getItem(SWIPE_HINT_KEY)) return;
      localStorage.setItem(SWIPE_HINT_KEY, "1");
    } catch {
      return;
    }
    const tip = document.createElement("div");
    tip.className = "swipe-tip";
    tip.innerHTML = iconText("wave", "Swipe to Switch Tabs");
    $("shop").appendChild(tip);
    if (!prefs.reducedMotion) setTimeout(() => this.tabs.page?.animate([{}, { transform: "translateX(-56px)", offset: 0.35 }, { transform: "translateX(-56px)", offset: 0.55 }, {}], { duration: 1100, easing: "ease-in-out" }), 350);
    setTimeout(() => tip.classList.add("out"), 3200);
    setTimeout(() => tip.remove(), 3700);
  }

  private readonly bought = () => {
    this.host.onChange();
    this.render();
    const pill = $("shopMoney").parentElement!;
    pill.classList.remove("spent");
    void pill.offsetWidth;
    pill.classList.add("spent");
    if (!prefs.reducedMotion) $("shopGrid").querySelector("[data-stage]")?.animate([{}, { transform: "scale(1.03)", offset: 0.4 }, {}], { duration: 400, easing: "ease-in-out" });
  };

  // ------------------------------------------------------------ the list, and one thing's own screen
  private short(g: Goods) {
    const { state } = this.host;
    return g.block || g.action || canPay(state, g.price) ? null : `Need $${fmtMoney(g.price - state.cents)} More`;
  }

  private list(all: Goods[]) {
    const s = this.host.state, aisle = this.aisle[this.tab], sale = all.filter((g) => !g.done), have = all.filter((g) => g.done);
    return (
      <>
        {this.tab === "decor" && (aisle === "Plants" || aisle === "Decorations") && <div className="tw:max-w-150"><Room {...roomFor(s.items)} hard={roomFor(s.items, true)} /></div>}
        {sale.length > 0 && <div className="tw:mb-7"><Cards>{sale.map((g) => this.card(g))}</Cards></div>}
        {have.length > 0 && (
          <Section title="Already Yours" count={have.length}>
            <Card>
              {have.map((g) => (
                <div key={g.id}>
                  <button type="button" data-key={g.id} onClick={() => this.look(g)} className="tw:flex tw:w-full tw:items-center tw:gap-3 tw:px-0 tw:py-2 tw:text-left">
                    <span className={`${STAGE} tw:h-11 tw:w-15 tw:rounded-[10px]`}>{g.pic(false)}</span>
                    <span className="tw:min-w-0 tw:flex-1">
                      <span className="tw:block tw:text-[15px] tw:leading-tight tw:font-semibold">{g.name}</span>
                      {g.warn && <span className="tw:mt-0.5 tw:block tw:text-[12.5px] tw:text-warn">{g.warn}</span>}
                    </span>
                    <Chevron to="right" />
                  </button>
                </div>
              ))}
            </Card>
          </Section>
        )}
      </>
    );
  }

  private card(g: Goods) {
    const no = g.block && g.block !== g.yours ? g.block : g.group ? null : this.short(g); // (the pets' cards don't say what is missing either)
    return (
      <button key={g.id} type="button" data-key={g.id} className={ITEM} onClick={() => this.look(g)}>
        <span className={STAND}>{g.pic(false)}{this.tags(g)}{g.group && g.group !== "ants" && CREW_TAG}</span>
        <span className={WORDS}>
          <span className={NAME}>{g.name}</span>
          {!g.yours && <span className={`tw:text-[14.5px] tw:font-semibold tw:tabular-nums ${no ? "tw:text-dim" : "tw:text-gold"}`}>${fmtMoney(g.price)}</span>}
          {no && <span className="tw:text-[12.5px] tw:leading-snug tw:text-warn">{no}</span>}
        </span>
      </button>
    );
  }
  /** on its picture: that it is yours, or how many you have */
  private tags(g: Goods) {
    return (
      <>
        {g.yours && <span className="tw:absolute tw:top-2 tw:left-2 tw:rounded-full tw:bg-night/80"><Tag tone="good"><Icon name="check" />{g.yours}</Tag></span>}
        {g.have !== undefined && <span className="tw:absolute tw:right-2 tw:bottom-2 tw:rounded-full tw:bg-night/80"><Tag tone={g.have ? undefined : "bad"}><Roll text={g.have ? `You Have ${g.have}` : "None Left"} /></Tag></span>}
      </>
    );
  }

  private page(g: Goods) {
    return (
      <Detail
        picture={<>{g.pic(true)}{this.tags(g)}</>}
        under={g.pick && <div className="tw:mt-2.5 tw:flex tw:flex-col">{g.pick}</div>}
        title={g.name}
        scientific={g.scientific}
        blurb={g.blurb}
        notes={(g.level || g.warn) && (
          <>
            {g.level && (
              <span className="tw:flex tw:items-center tw:gap-1 tw:text-[13px] tw:font-semibold tw:text-gold">
                {Array.from({ length: g.level.n }, (_, i) => <span key={i} className={`tw:h-1.5 tw:w-6 tw:rounded-full ${i < g.level!.got ? "tw:bg-gold" : "tw:bg-ink/20"}`} />)}
                <span className="tw:ml-1.5">{g.level.got >= g.level.n ? "Max Level" : g.level.got ? `Lv ${g.level.got} → ${g.level.got + 1}` : `Lv 1 of ${g.level.n}`}</span>
              </span>
            )}
            {g.warn && <Note tone="warn">{g.warn}</Note>}
          </>
        )}
        facts={g.facts}
        price={g.yours ? undefined : "$" + fmtMoney(g.price)}
        action={g.action ?? `${g.level?.upgrade ? "Upgrade to" : "Buy"} ${g.name}`}
        stop={g.block ?? this.short(g)}
        press={() => void (g.buy() ?? this.bought())}
      />
    );
  }

  // ------------------------------------------------------------ what each aisle sells
  private goodsHere(): Goods[] {
    return { pets: () => this.animals(), food: () => this.food(), decor: () => this.decor(), gear: () => this.gear(), tools: () => this.tools() }[this.tab]();
  }

  /** the animals that are not pets: they stand among them in petShop.tsx's list */
  private animals() {
    return [...this.ants(), ...this.crew()];
  }
  private ants(): Goods[] {
    const { host } = this, ants = host.ants();
    return ANT_IDS.map((id): Goods => {
      const a = ANTS[id], trouble = ants.id ? null : ants.check(id);
      return {
        id: "ants:" + id, group: "ants", name: a.name, scientific: a.scientific, blurb: a.blurb, price: a.price,
        pic: (page) => <Pic id={id + page} draw={(img) => showAnt(img, host.renderer, id, page ? "page" : true)} />,
        facts: [
          ["Colony", `A Queen and ${ANT_FOUNDERS} Workers`, `Grows to ${a.max} workers.`],
          ["Temperament", a.peaceful ? "Peaceful" : "Lives Alone"],
          ["Diet", a.food],
          ["Size", `Queen ${cmText(a.queen)}`, `Workers ${cmText(a.worker)}.`],
          ["Air", `${a.humidity}% Humid or More`],
        ],
        block: ants.id ? "One Colony to a Tank" : trouble === "salt" ? "Needs Fresh Water" : trouble === "land" ? "Needs Dry Land" : trouble === "soil" ? "Needs Soil or Sand" : trouble === "crowded" ? (a.peaceful ? "Needs an Empty or 40 gal Tank" : "Needs a Tank Without Pets") : null,
        buy: () => host.buyAnts(id),
      };
    });
  }
  private crew(): Goods[] {
    const { host } = this;
    // (the isopods are one species: one card for all their colors)
    return CREW_IDS.filter((id) => CREW[id].group !== "isopod" || id === ISOPODS[0][0]).map((first): Goods => {
      const isopod = CREW[first].group === "isopod", id = isopod ? this.isopod : first;
      const c = CREW[id], { count, trouble, full } = host.crew(id);
      const have = isopod ? ISOPODS.map(([x, color]) => ({ x, color, n: host.crew(x).count })).filter((h) => h.n) : [];
      return {
        id: "crew:" + first, group: isopod ? "isopods" : "springtails", name: c.plural, scientific: c.scientific, blurb: c.blurb, price: c.price,
        pic: (page) => <Pic id={id + page} draw={(img) => showCrew(img, host.renderer, id, page ? "page" : true)} />,
        facts: [
          ["In a Culture", String(c.culture)],
          ["You Have", have.map((h) => `${h.n} ${h.color}`).join(", ") || String(count)],
          ["Size", cmText(c.cm)],
          ["Air", `${c.humidity}% Humid or More`],
        ],
        pick: isopod && (
          <>
            <span role="radiogroup" aria-label="Color" className="tw:grid tw:grid-cols-[repeat(auto-fill,minmax(64px,1fr))] tw:gap-2">
              {ISOPODS.map(([x, color]) => (
                <button key={x} type="button" role="radio" aria-checked={x === id} aria-label={color} data-tip="" onClick={() => {
                  if (x === id) return;
                  sound.click();
                  this.isopod = x;
                  this.render();
                }} className={`${STAGE} tw:aspect-4/3 tw:rounded-[11px] tw:p-0 tw:inset-ring ${x === id ? "tw:outline-2 tw:outline-gold" : "tw:inset-ring-line"}`}><Pic id={x} draw={(img) => showCrew(img, host.renderer, x)} /></button>
              ))}
            </span>
            <span className={`tw:mt-2 tw:ml-1 tw:text-[12.5px] tw:leading-snug ${have.some((h) => h.x !== id) ? "tw:text-warn" : "tw:text-dim"}`}>Mixing colors turns the babies blue over time.</span>
          </>
        ),
        block: trouble === "salt" ? "Needs Fresh Water" : trouble === "land" ? "Needs Dry Land" : full ? "Enough Already" : null,
        buy: () => host.buyCrew(id),
      };
    });
  }

  /** in order of price */
  private byPrice<T extends { price: number }>(all: readonly T[]) {
    const way = this.high ? -1 : 1;
    return [...all].sort((a, b) => way * (a.price - b.price));
  }

  private food() {
    return this.byPrice(of(this.aisle.food === "Food" ? "food" : "care")).map((c) => this.goods(c));
  }

  private decor(): Goods[] {
    const { host } = this, s = host.state, type = this.aisle.decor;
    if (type === "Plants" || type === "Decorations") return this.byPrice(of(type === "Plants" ? "plant" : "decor")).map((c) => this.goods(c));
    if (type === "Substrates") return this.byPrice(LAYABLE).map((d) => ({
      id: "sub:" + d.id, name: d.name, blurb: d.blurb, price: d.price,
      pic: (page) => <Pic cover id={d.id + page} draw={(img) => showSubstrate(img, host.renderer, bedMaterial(d.id), page ? "page" : true)} />,
      facts: [["In a Bag", `${BAG_LITERS} L`], ["You Have", liters(stockOf(s, bedMaterial(d.id)))]],
      buy: () => host.buySubstrate(d.id),
    }));
    return this.byPrice(BACKGROUNDS).map((d) => {
      // a bowl is clear all round: backdrops can be bought (for a box tank) but not put up in it
      const owned = s.look.owned.includes("bg:" + d.id), inUse = s.look.background === d.id && !TANK.round;
      return {
        id: "bg:" + d.id, name: d.name, blurb: d.blurb, price: d.price, facts: [],
        pic: () => <Pic cover id={d.id} draw={(img) => (img.src = (backgroundTexture(d.id).image as HTMLCanvasElement).toDataURL())} />,
        warn: TANK.round ? "A round bowl has no back panel, so it takes no backdrop. It goes up in a Small Tank or bigger." : undefined,
        block: inUse ? "In Use" : TANK.round && owned ? "Not for a Bowl" : null,
        yours: inUse ? "In Use" : owned ? "Owned" : undefined,
        action: owned && !inUse && !TANK.round ? "Use" : undefined,
        buy: () => (owned ? (host.setLook(d.id), null) : host.buyLook(d.id)),
      };
    });
  }

  private gear() {
    const s = this.host.state;
    // leveled gear (Lv 1 → 2 → 3, tank sizes) is one card that turns into the next upgrade as you buy each level
    const tanks = this.aisle.gear === "Tanks", isTank = (c: CatalogItem) => c.id in TANK_UPGRADES || !!c.extraTank;
    const all = upgradeChains(of("gear").filter((c) => isTank(c) === tanks)).map((chain) => {
      const got = chain.filter((c) => s.gear.includes(c.id)).length, c = chain[Math.min(got, chain.length - 1)];
      return { c, price: c.price, chain, got };
    });
    return this.byPrice(all).map((g) => this.goods(g.c, g.chain.length > 1 ? g : undefined));
  }
  private tools() {
    return this.byPrice(of("tool")).map((c) => this.goods(c));
  }

  /** one thing of the catalog; `level` makes it the card of an upgrade chain (`c` = the next level, or the top one) */
  private goods(c: CatalogItem, level?: { chain: CatalogItem[]; got: number }): Goods {
    const { host } = this, s = host.state, living = c.kind === "plant" || c.kind === "decor";
    const tooSmall = !freeShop.on && !tankAtLeast(itemMinTank(c)) ? titleCase(`Needs ${tankOrBigger(itemMinTank(c))}`) : null;
    let block: string | null = null, yours: string | undefined;
    if (level) {
      if (level.got === level.chain.length) block = yours = "Owned";
      else block = tooSmall; // (the next level is too big for this tank)
    } else if (c.extraTank) {
      if (s.tanks.length >= MAX_TANKS) block = yours = "Owned";
    } else if (c.unique && (s.gear.includes(c.id) || s.tools?.includes(c.id))) block = yours = "Owned";
    else if (!freeShop.on && c.requires && !s.gear.includes(c.requires)) block = "Needs " + catalogById(c.requires).name;
    else if (!freeShop.on && c.needs && !s.gear.includes(c.needs)) block = "Needs " + catalogById(c.needs).name;
    else if (tooSmall) block = tooSmall;
    else if (living && itemWater(c) && itemWater(c) !== tankWater()) block = titleCase(`Needs ${WATER_TANK[itemWater(c)!]}`);
    else if (living && tankFull(c.id, s.items)) block = "No Room";

    const facts: FactList[number][] = [], salt = tankWater() === "salt";
    let have: number | undefined, warn: string | undefined;
    if (c.kind === "plant") {
      facts.push(["Grows", c.floating ? "On the Surface" : habitatName(c)], ["Oxygen", `+${(c.o2! * 60).toFixed(0)} O₂/min`]);
      if (c.humid) facts.push(["Air", `${c.humid}% Humid or More`]);
    }
    if (c.food) {
      have = s.food[c.food.type] ?? 0;
      facts.push(["In a Pack", String(c.food.amount)]);
    }
    if (c.care) {
      have = c.care.type === "conditioner" ? s.conditioner ?? 0 : c.care.type === "salt" ? s.saltMix ?? 0 : s.medicine;
      facts.push(["In a Pack", `${c.care.amount} Doses`]);
    }
    if (c.extraTank) facts.push(["You Have", `${s.tanks.length} of ${MAX_TANKS} Habitats`]);
    if (living) {
      // how big a tank it wants: plants and decor fit from their smallest size and sit comfortably from another
      const min = itemMinTank(c), happy = itemHappyTank(c);
      facts.push(["Tank", min === "tiny" ? "Any Size" : gal(min), happy === min ? "" : `Roomy in ${TANK_SIZES[happy].gallons} gal or more.`]);
      if (itemWater(c)) facts.push(["Water", titleCase(WATER_NAMES[itemWater(c)!])]);
      if (tankAtLeast(min) && !tankAtLeast(happy)) warn = "It fits here, but it takes up swimming room.";
    } else if (c.kind === "gear" && !(c.id in TANK_UPGRADES) && !c.extraTank) {
      // gear that doesn't suit a bowl or this water: say so, and whether yours is packed away until it does
      if (c.minTank) facts.push(["Tank", gal(c.minTank)]);
      if (c.water) facts.push(["Water", titleCase(`${WATER_NAMES[c.water]} Only`)]);
      if (s.gear.includes(c.id) && !gearFits(c.id) && c.minTank) warn = `Packed away: it needs ${TANK_SIZES[c.minTank].gallons} gal or more.`;
      else if (s.gear.includes(c.id) && c.water && (c.water === "salt") !== salt) warn = `Packed away: it needs ${WATER_NAMES[c.water].toLowerCase()}.`;
    }
    return {
      id: level ? level.chain[0].id : c.id, name: c.name, scientific: c.scientific, blurb: c.blurb, facts, warn, have, block, yours, done: yours === "Owned",
      pic: (page) => <Pic id={c.id + page} draw={(img) => showItem(img, host.renderer, c.id, page ? "page" : true)} />,
      price: c.extraTank ? extraTankPrice(s.tanks.length) : c.price,
      // the tank sizes grow the tank you already have, so even the first one is an upgrade
      level: level && { got: level.got, n: level.chain.length, upgrade: level.got < level.chain.length && (level.got > 0 || level.chain[0].id in TANK_UPGRADES) },
      buy: () => host.buyItem(c.id),
    };
  }
}

/** the departments and the aisles of the open one; a narrow screen shows only those aisles, in a row that scrolls sideways */
function Nav({ tab, aisle, counts, go }: { tab: ShopTab; aisle: string; /** how many kinds an aisle has, where that is shown */ counts: Record<string, number>; go(tab: ShopTab, aisle?: string): void }) {
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // keep the picked aisle in sight
    const el = row.current, on = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [tab, aisle]);
  return (
    <>
      {TABS.map(([t, name, ic]) => {
        const open = t === tab, list = AISLES[t];
        return (
          <div key={t}>
            <button type="button" aria-expanded={list.length ? open : undefined} aria-current={open && !list.length ? "page" : undefined} onClick={() => go(t)} className={`tw:hidden tw:min-h-11 tw:w-full tw:items-center tw:gap-2.5 tw:rounded-[12px] tw:px-3 tw:text-left tw:text-[15px] tw:font-semibold tw:transition-colors tw:rail:flex tw:low:min-h-10 ${open ? "tw:text-ink" : "tw:text-dim tw:hover:text-ink"} ${open && !list.length ? "tw:bg-gold/16" : ""}`}><Icon name={ic} big />{name}</button>
            {open && list.length > 0 && (
              <div ref={row} className="tw:relative tw:flex tw:items-center tw:gap-1.5 tw:overflow-x-auto tw:px-(--side) tw:pb-2 tw:[scrollbar-width:none] tw:rail:mb-2 tw:rail:flex-col tw:rail:items-stretch tw:rail:gap-0 tw:rail:overflow-visible tw:rail:p-0">
                {list.map((a) => {
                  const on = a.id === aisle;
                  return (
                    <button key={a.id} type="button" aria-current={on ? "page" : undefined} onClick={() => go(t, a.id)} className={`tw:min-h-10 tw:flex-none tw:rounded-full tw:px-3.5 tw:text-left tw:text-[13.5px] tw:leading-tight tw:font-semibold tw:whitespace-nowrap tw:transition-colors tw:rail:rounded-[10px] tw:rail:py-1.5 tw:rail:pr-2 tw:rail:pl-11.5 tw:rail:text-[14px] tw:rail:whitespace-normal tw:rail:pointer-fine:min-h-8.5 ${on ? "tw:bg-gold/16 tw:text-gold" : "tw:bg-soft tw:text-dim tw:hover:text-ink tw:rail:bg-transparent"}`}>
                      <span className="tw:flex tw:items-baseline tw:gap-1.5">{a.name}{a.id in counts && <Roll text={String(counts[a.id])} className="tw:text-[12px] tw:font-medium tw:tabular-nums tw:opacity-75" />}</span>
                      {a.say && <span className="tw:mt-0.5 tw:hidden tw:text-[12px] tw:leading-snug tw:font-normal tw:text-dim tw:rail:block">{a.say}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
