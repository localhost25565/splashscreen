// The Shop: what is for sale, in five tabs. Food, decor, gear and tools are here; the animals are in petShop.tsx. Made in
// React; the sheet round it, its tabs and swiping between them are the ones every sheet has (ui/panels.ts, ui/swipeTabs.ts).
import { useRef, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { sound } from "#audio";
import {
  CATALOG, MAX_TANKS, TANK, TANK_SIZES, TANK_UPGRADES, WATER_NAMES, WATER_TANK, catalogById, extraTankPrice, gearFits, itemHappyTank, itemMinTank, itemWater,
  roomFor, tankAtLeast, tankFull, tankOrBigger, tankWater, type CatalogItem,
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
import { Blurb, CARD, Card, Cards, Choice, Icon, Note, Pic, PriceSort, Roll, Room, Section, STAGE, Tag } from "./kit";
import { PetShop } from "./petShop";

export type ShopTab = "pets" | "food" | "decor" | "gear" | "tools";
// side by side in a fixed row: the pets, what they need, how the tank looks, the equipment, and what you hold in your hand
const TABS: [ShopTab, string, IconName][] = [
  ["pets", "Inhabitants", "fish"],
  ["food", "Food & Care", "feed"],
  ["decor", "Decor", "plant"],
  ["gear", "Gear", "wrench"],
  ["tools", "Tools", "net"],
];
/** what Food & Care and Decor are narrowed to */
const TYPES = { food: ["Food", "Care"], decor: ["Plants", "Decorations", "Substrates", "Backdrops"] } as const;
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

interface Goods {
  id: string;
  pic: ReactNode;
  name: string;
  scientific?: string;
  blurb: string;
  meta?: string;
  /** how many you already have (food, care) */
  have?: number;
  /** an upgrade chain: levels bought of n; `upgrade` = the button upgrades what you have */
  level?: { got: number; n: number; upgrade: boolean };
  /** its colors to pick from, over the button, and a word about them */
  pick?: ReactNode;
  price: number;
  /** why it can't be bought (the button shows this instead of the price) */
  block?: string | null;
  /** a tag on the picture: it is yours */
  yours?: string;
  /** what the button does in place of buying (e.g. "Use" for a backdrop you own) */
  action?: string;
  /** null, or why not (the player has been told) */
  buy(): string | null;
}

export class ShopMenu {
  private readonly root = createRoot($("shopGrid"));
  private readonly tabs: SwipeTabs;
  private readonly pets: PetShop;
  /** which type Food & Care and Decor show, and where the dearest come first */
  private readonly type = { food: "Food", decor: "Plants" } as { food: (typeof TYPES.food)[number]; decor: (typeof TYPES.decor)[number] };
  /** the color the isopods' card shows */
  private isopod: CrewId = ISOPODS[0][0];
  private readonly high = { food: false, decor: false, gear: false };

  constructor(readonly host: PanelHost, private readonly showing: () => boolean) {
    this.tabs = new SwipeTabs($("shopTabs"), $("shopGrid"), TABS.map(([, l, ic]) => [l, ic]), () => this.render());
    this.pets = new PetShop({ ...host, petCount: () => host.fishList().length }, () => showing() && this.tab === "pets", () => this.render());
    this.tabs.enabled = () => !this.onPet;
  }

  private get tab() {
    return TABS[this.tabs.index][0];
  }
  /** one pet of the Inhabitants page shows, in place of the tabs */
  get onPet() {
    return this.tab === "pets" && !!this.pets.title;
  }
  /** from a pet back to the list; false when there is nothing to go back to */
  back() {
    return this.showing() && this.onPet && this.pets.back();
  }
  opened(tab?: ShopTab) {
    if (tab) this.tabs.index = TABS.findIndex(([t]) => t === tab);
    this.pets.opened();
  }

  /** draw the page the tabs are on, at once: the sheet or the swipe is about to move it */
  render() {
    this.tabs.sync();
    const pet = this.onPet ? this.pets.title : null;
    $("shopTitle").textContent = pet ?? "Shop";
    $("shopBack").classList.toggle("hidden", !pet);
    $("shopTabs").classList.toggle("hidden", !!pet);
    const page = { pets: () => this.animals(), food: () => this.food(), decor: () => this.decor(), gear: () => this.gear(), tools: () => this.tools() }[this.tab]();
    flushSync(() => this.root.render(<div key={this.tab + (pet ?? "")} className="tw:min-h-full">{page}</div>));
  }

  /** the first time the Shop opens on this device: the page nudges sideways, with a tip */
  swipeHint() {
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
  };
  private readonly item = (g: Goods) => <Item key={g.id} g={g} host={this.host} bought={this.bought} />;

  // ------------------------------------------------------------ the pages
  private animals() {
    const { host } = this, page = this.pets.render();
    if (this.onPet) return page;
    const ants = host.ants();
    return (
      <>
        {page}
        <Section title="Cleanup Crew">
          <Cards>
            {/* (the isopods are one species: one card for all their colors) */}
            {CREW_IDS.filter((id) => CREW[id].group !== "isopod" || id === ISOPODS[0][0]).map((first) => {
              const isopod = CREW[first].group === "isopod", id = isopod ? this.isopod : first;
              const c = CREW[id], { count, trouble, full } = host.crew(id);
              const have = isopod ? ISOPODS.map(([x, color]) => ({ x, color, n: host.crew(x).count })).filter((h) => h.n) : [];
              return this.item({
                id: "crew:" + first, name: c.plural, scientific: c.scientific, blurb: c.blurb, price: c.price,
                pic: <Pic id={id} draw={(img) => showCrew(img, host.renderer, id)} />,
                meta: `${c.culture} to a culture · You have ${have.map((h) => `${h.n} ${h.color}`).join(", ") || count}`,
                pick: isopod && (
                  <>
                    <span role="radiogroup" aria-label="Color" className="tw:grid tw:grid-cols-3 tw:gap-1.5">
                      {ISOPODS.map(([x, color]) => (
                        <button key={x} type="button" role="radio" aria-checked={x === id} aria-label={color} data-tip="" onClick={() => {
                          if (x === id) return;
                          sound.click();
                          this.isopod = x;
                          this.render();
                        }} className={`${STAGE} tw:aspect-4/3 tw:rounded-[11px] tw:p-0 tw:inset-ring ${x === id ? "tw:outline-2 tw:outline-gold" : "tw:inset-ring-line"}`}><Pic id={x} draw={(img) => showCrew(img, host.renderer, x)} /></button>
                      ))}
                    </span>
                    <span className={`tw:mt-1.5 tw:text-[12.5px] tw:leading-snug ${have.some((h) => h.x !== id) ? "tw:text-warn" : "tw:text-dim"}`}>Mixing colors turns the babies blue over time.</span>
                  </>
                ),
                block: trouble === "salt" ? "Needs Fresh Water" : trouble === "land" ? "Needs Dry Land" : full ? "Enough Already" : null,
                buy: () => host.buyCrew(id),
              });
            })}
          </Cards>
        </Section>
        <Section title="Ant Colonies">
          <Cards>
            {ANT_IDS.map((id) => {
              const a = ANTS[id], trouble = ants.id ? null : ants.check(id);
              return this.item({
                id: "ants:" + id, name: a.name, scientific: a.scientific, blurb: a.blurb, price: a.price,
                pic: <Pic id={id} draw={(img) => showAnt(img, host.renderer, id)} />,
                meta: `A queen and ${ANT_FOUNDERS} workers · ${a.peaceful ? "Peaceful" : "Lives Alone"}`,
                block: ants.id ? "One Colony to a Tank" : trouble === "salt" ? "Needs Fresh Water" : trouble === "land" ? "Needs Dry Land" : trouble === "soil" ? "Needs Soil or Sand" : trouble === "crowded" ? (a.peaceful ? "Needs an Empty or 40 gal Tank" : "Needs a Tank Without Pets") : null,
                buy: () => host.buyAnts(id),
              });
            })}
          </Cards>
        </Section>
      </>
    );
  }

  /** which type shows and how it is sorted, in one row */
  private filters<K extends "food" | "decor">(k: K) {
    const types: readonly (typeof this.type)[K][] = TYPES[k] as readonly string[] as readonly (typeof this.type)[K][];
    return (
      <div className="tw:mt-1 tw:mb-3 tw:flex tw:max-w-150 tw:gap-2">
        <Choice wide label="Type" options={types.map((t) => [t, t] as const)} value={this.type[k]} pick={(t) => {
          sound.click();
          this.type[k] = t;
          this.render();
        }} />
        {this.sorter(k)}
      </div>
    );
  }
  private sorter(k: keyof typeof this.high) {
    return (
      <PriceSort high={this.high[k]} set={(high) => {
        sound.click();
        this.high[k] = high;
        this.render();
      }} />
    );
  }
  /** in order of price */
  private byPrice<T extends { price: number }>(k: keyof typeof this.high, all: readonly T[]) {
    const way = this.high[k] ? -1 : 1;
    return [...all].sort((a, b) => way * (a.price - b.price));
  }

  private food() {
    return <>{this.filters("food")}<Cards>{this.byPrice("food", of(this.type.food === "Food" ? "food" : "care")).map((c) => this.item(this.goods(c)))}</Cards></>;
  }

  private decor() {
    const { host } = this, s = host.state, type = this.type.decor;
    const cards =
      type === "Plants" || type === "Decorations" ? this.byPrice("decor", of(type === "Plants" ? "plant" : "decor")).map((c) => this.goods(c))
      : type === "Substrates" ? this.byPrice("decor", LAYABLE).map((d): Goods => ({
          id: "sub:" + d.id, name: d.name, blurb: `${d.blurb} A ${BAG_LITERS} L bag.`, price: d.price,
          pic: <Pic cover id={d.id} draw={(img) => showSubstrate(img, host.renderer, bedMaterial(d.id))} />,
          meta: `You have ${liters(stockOf(s, bedMaterial(d.id))).replace("None", "none")}`,
          buy: () => host.buySubstrate(d.id),
        }))
      : this.byPrice("decor", BACKGROUNDS).map((d): Goods => {
          // a bowl is clear all round: backdrops can be bought (for a box tank) but not put up in it
          const owned = s.look.owned.includes("bg:" + d.id), inUse = s.look.background === d.id && !TANK.round;
          return {
            id: "bg:" + d.id, name: d.name, blurb: d.blurb, price: d.price,
            pic: <Pic cover id={d.id} draw={(img) => (img.src = (backgroundTexture(d.id).image as HTMLCanvasElement).toDataURL())} />,
            block: inUse ? "In Use" : TANK.round && owned ? "Not for a Bowl" : null,
            yours: inUse ? "In Use" : owned ? "Owned" : undefined,
            action: owned && !inUse && !TANK.round ? "Use" : undefined,
            buy: () => (owned ? (host.setLook(d.id), null) : host.buyLook(d.id)),
          };
        });
    return (
      <>
        {this.filters("decor")}
        {(type === "Plants" || type === "Decorations") && <div className="tw:max-w-150"><Room {...roomFor(s.items)} hard={roomFor(s.items, true)} /></div>}
        {type === "Backdrops" && TANK.round && <div className="tw:mb-3 tw:max-w-150"><Note tone="warn">A round bowl has no back panel, so it takes no backdrop. Backdrops you buy go up in a Small Tank or bigger.</Note></div>}
        <Cards key={type}>{cards.map(this.item)}</Cards>
      </>
    );
  }

  private gear() {
    const s = this.host.state;
    // what you can still buy first; what you have already is a short list under it. Leveled gear (Lv 1 → 2 → 3, tank
    // sizes) is one card that turns into the next upgrade as you buy each level
    const all = upgradeChains(of("gear")).map((chain) => {
      const got = chain.filter((c) => s.gear.includes(c.id)).length, leveled = chain.length > 1;
      const c = chain[Math.min(got, chain.length - 1)];
      return { c, price: c.price, chain, got, have: leveled ? got === chain.length : c.extraTank ? s.tanks.length >= MAX_TANKS : !!c.unique && got > 0 };
    });
    return this.saleAndYours(this.byPrice("gear", all).map((g) => ({ have: g.have, goods: this.goods(g.c, g.chain.length > 1 ? g : undefined) })), this.sorter("gear"));
  }
  private tools() {
    return this.saleAndYours(of("tool").map((c) => ({ have: !!this.host.state.tools?.includes(c.id), goods: this.goods(c) })));
  }
  private saleAndYours(all: { have: boolean; goods: Goods }[], aside?: ReactNode) {
    const sale = all.filter((g) => !g.have), have = all.filter((g) => g.have);
    return (
      <>
        {sale.length > 0 && <Section title="For Sale" count={sale.length} aside={aside}><Cards>{sale.map((g) => this.item(g.goods))}</Cards></Section>}
        {have.length > 0 && (
          <Section title="Already Yours" count={have.length} aside={sale.length ? undefined : aside}>
            <Card>
              {have.map(({ goods: g }) => (
                <div key={g.id} data-key={g.id}>
                  <div className="tw:flex tw:items-center tw:gap-3 tw:py-2">
                    <span className={`${STAGE} tw:h-11 tw:w-15 tw:rounded-[10px]`}>{g.pic}</span>
                    <span className="tw:min-w-0 tw:flex-1">
                      <span className="tw:block tw:text-[15px] tw:leading-tight tw:font-semibold">{g.name}</span>
                      {g.meta && <span className="tw:mt-0.5 tw:block tw:text-[12.5px] tw:text-dim">{g.meta}</span>}
                    </span>
                    <span className="tw:text-[19px] tw:text-moss"><Icon name="check" /></span>
                  </div>
                </div>
              ))}
            </Card>
          </Section>
        )}
      </>
    );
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

    let meta: string | undefined, have: number | undefined;
    if (c.kind === "plant") meta = `${habitatName(c)} · +${(c.o2! * 60).toFixed(0)} O₂/min`;
    if (c.kind === "food") have = s.food[c.food!.type] ?? 0;
    if (c.kind === "care") have = c.care!.type === "conditioner" ? s.conditioner ?? 0 : c.care!.type === "salt" ? s.saltMix ?? 0 : s.medicine;
    if (c.extraTank) meta = `${s.tanks.length} of ${MAX_TANKS} Habitats`;
    // how big a tank it wants: plants and decor fit from their smallest size and sit comfortably from another
    if (living) {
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
    if (living && c.water === "salt") meta = ["Salt Water", meta].filter(Boolean).join(" · ");
    return {
      id: level ? level.chain[0].id : c.id, name: c.name, scientific: c.scientific, blurb: c.blurb, meta, have, block, yours,
      pic: <Pic id={c.id} draw={(img) => showItem(img, host.renderer, c.id, true)} />,
      price: c.extraTank ? extraTankPrice(s.tanks.length) : c.price,
      // the tank sizes grow the tank you already have, so even the first one is an upgrade
      level: level && { got: level.got, n: level.chain.length, upgrade: level.got < level.chain.length && (level.got > 0 || level.chain[0].id in TANK_UPGRADES) },
      buy: () => host.buyItem(c.id),
    };
  }
}

/** something for sale: its picture, what it is, and the button that buys it */
function Item({ g, host, bought }: { g: Goods; host: PanelHost; bought(): void }) {
  const card = useRef<HTMLDivElement>(null);
  const short = !g.block && !g.action && !canPay(host.state, g.price);
  const press = () => {
    if (g.buy()) return;
    bought();
    if (!prefs.reducedMotion) card.current?.animate([{}, { transform: "scale(1.03)", offset: 0.4 }, {}], { duration: 400, easing: "ease-in-out" });
  };
  return (
    <div ref={card} data-key={g.id} className={CARD}>
      <span className={`${STAGE} tw:aspect-4/3 tw:rounded-xl`}>
        {g.pic}
        {g.yours && <span className="tw:absolute tw:top-1.5 tw:left-1.5 tw:rounded-full tw:bg-night/80"><Tag tone="good"><Icon name="check" />{g.yours}</Tag></span>}
        {g.have !== undefined && <span className="tw:absolute tw:right-1.5 tw:bottom-1.5 tw:rounded-full tw:bg-night/80"><Tag tone={g.have ? undefined : "bad"}><Roll text={g.have ? `You Have ${g.have}` : "None Left"} /></Tag></span>}
      </span>
      <span className="tw:flex tw:flex-1 tw:flex-col tw:items-start tw:gap-0.5 tw:px-1 tw:pt-2">
        <span className="tw:text-[15px] tw:leading-tight tw:font-semibold tw:sm:text-[16.5px]">{g.name}</span>
        {g.scientific && <i className="tw:text-[12px] tw:text-dim">{g.scientific}</i>}
        {g.level && (
          <span className="tw:my-0.5 tw:flex tw:items-center tw:gap-1 tw:text-[12px] tw:font-semibold tw:text-gold">
            {Array.from({ length: g.level.n }, (_, i) => <span key={i} className={`tw:h-1.5 tw:w-4 tw:rounded-full ${i < g.level!.got ? "tw:bg-gold" : "tw:bg-ink/20"}`} />)}
            <span className="tw:ml-1">{g.level.got >= g.level.n ? "Max Level" : g.level.got ? `Lv ${g.level.got} → ${g.level.got + 1}` : `Lv 1 of ${g.level.n}`}</span>
          </span>
        )}
        <Blurb text={g.blurb} />
        <span className="tw:flex-1" />
        {g.meta && <span className="tw:mt-1 tw:text-[12.5px] tw:leading-snug tw:font-medium tw:text-leaf">{g.meta}</span>}
        {g.pick && <span className="tw:mt-2 tw:flex tw:w-full tw:flex-col">{g.pick}</span>}
        {short && <span className="tw:mt-1 tw:text-[12.5px] tw:font-medium tw:text-warn">Need ${fmtMoney(g.price - host.state.cents)} More</span>}
      </span>
      <button type="button" data-key={"buy:" + g.id} disabled={!!g.block || short} aria-label={g.block || g.action ? undefined : `${g.level?.upgrade ? "Upgrade to" : "Buy"} ${g.name} for $${fmtMoney(g.price)}`} onClick={press} className={`tw:mt-2 tw:flex tw:min-h-11 tw:items-center tw:justify-center tw:gap-1.5 tw:rounded-[13px] tw:px-2 tw:text-center tw:text-[14.5px] tw:leading-tight tw:font-semibold tw:transition-colors tw:disabled:cursor-default tw:disabled:bg-soft tw:disabled:text-dim tw:pointer-fine:min-h-10 ${g.action ? "tw:bg-soft tw:text-ink tw:inset-ring tw:inset-ring-line tw:hover:bg-ink/13" : "tw:bg-gold tw:text-night"}`}>
        {g.block ?? g.action ?? (g.level?.upgrade ? `Upgrade · $${fmtMoney(g.price)}` : `$${fmtMoney(g.price)}`)}
      </button>
    </div>
  );
}
