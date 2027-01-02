// The Shop's Inhabitants page (the rest of the Shop is shop.tsx): one branch of the animal kingdom at a time (BRANCHES), its
// classes and the water as filters, in order of price, those that can live in this tank first. The ants and the cleanup
// crew stand among the pets, but are shop.tsx's goods. One that is sold out says when it is back. One in stock opens
// on the very pets that are here, each with its own look, to pick from and buy.
// The stock (store/stock.ts) has deliveries. A species being looked at gets none, so nothing changes under the player.
import { canPay, freeShop } from "#systems/freeShop";
import { Fragment, type ReactNode } from "react";
import type { WebGLRenderer } from "three";
import {
  BRANCHES, CARE, GROUP_OF, SPECIES, SPECIES_IDS, TANK_SIZES, WATER_NAMES, biggestCm, branchOf, classCounts, classOf, cmText, headings, lookParts, maxPets, petHappyTank, petMinTank, normalizeVariant, petTitle, petWater, sexOf,
  stockPrice, tankAtLeast, tankWater, type BranchId, type ClassId, type GroupId, type SpeciesId,
} from "#config";
import type { GameState, StockFish } from "#save";
import { sound } from "#audio";
import { refreshStock, takeFromStock } from "#store/stock";
import { nextTwelve } from "#systems/daynight";
import { $, fmtMoney } from "#ui/hud";
import { inMyUnit, rangeText } from "#ui/temperature";
import { titleCase } from "#ui/text";
import { shopPetModel, showShopPet } from "#ui/thumbs";
import { Detail } from "./detail";
import { Turn } from "./turn";
import { Button, Cards, Choice, Empty, Filters, Note, Pic, Roll, STAGE, Section } from "./kit";

export interface PetShopHost {
  state: GameState;
  renderer: WebGLRenderer;
  petCount(): number;
  envInfo(): { capacity: number; bioload: number; land: number };
  /** a pet moves into the tank and is paid for; why not, or null */
  buyPet(species: SpeciesId, variant: string, seed: number, price: number): string | null;
  toast(msg: string): void;
  /** save the game */
  onChange(): void;
}

const dollars = (cents: number) => "$" + fmtMoney(cents);
export const NAME = "tw:text-[15px] tw:leading-tight tw:font-semibold tw:sm:text-[16.5px]";
const RARE = <span className="tw:absolute tw:top-1.5 tw:left-1.5 tw:rounded-full tw:bg-night/75 tw:px-2.5 tw:py-1 tw:text-[11.5px] tw:leading-none tw:font-semibold tw:text-gold">Rare</span>;
/** a card of the Shop's lists, and the words under its picture */
export const ITEM = "tw:group tw:flex tw:flex-col tw:p-0 tw:text-left";
export const STAND = `${STAGE} tw:aspect-4/3 tw:w-full tw:rounded-[18px] tw:outline-2 tw:outline-transparent tw:transition-[outline-color] tw:group-hover:outline-gold/60`;
export const WORDS = "tw:flex tw:w-full tw:flex-1 tw:flex-col tw:gap-1 tw:px-0.5 tw:pt-2.5";
type Water = "fresh" | "salt";
/** an animal for sale: a species, or one of shop.tsx's (ants, cleanup crew) */
export interface Animal { group: GroupId; water: Water; price: number; /** it can't live in this tank */ unfit: boolean; card(): ReactNode }

export class PetShop {
  private branch: BranchId = "vertebrates";
  private cls: ClassId | "all" = "all";
  private water: Water | "all" = "fresh";
  /** the species whose page shows (null: the list), and which of its pets is picked */
  private species: SpeciesId | null = null;
  private seed = 0;
  private listScroll = 0;
  /** what the page was drawn from: it is drawn again once that changes */
  private drawn = "";

  /** `showing`: the page is on screen; `redraw`: draw the sheet again; `others`: the animals that are not pets */
  constructor(private readonly host: PetShopHost, private readonly showing: () => boolean, private readonly redraw: () => void, private readonly others: () => Animal[]) {
    setInterval(() => {
      if (!this.showing()) return;
      this.restock();
      if (this.key() !== this.drawn) this.redraw();
    }, 1000);
  }

  /** the Shop was opened: what lives in the water of this tank */
  opened() {
    this.water = tankWater() === "salt" ? "salt" : "fresh";
  }

  /** a branch's list, every class of it */
  show(branch: BranchId) {
    this.branch = branch;
    this.cls = "all";
    this.species = null;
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
    const on = id ? [id] : SPECIES_IDS;
    return [
      id, this.seed, freeShop.on, state.cents, state.tank, tankWater(), this.host.petCount(), nextTwelve(state.time), id && this.worries(id).join(),
      ...on.map((x) => this.stock(x).map((f) => f.seed).join(".")),
    ].join("|");
  }

  /** `high`: the dearest pets first */
  render(high: boolean) {
    // (sold or gone meanwhile: the next one, or back to the list)
    if (this.species) {
      const here = this.stock(this.species);
      if (!here.length) this.species = null;
      else if (!here.some((f) => f.seed === this.seed)) this.seed = here[0].seed;
    }
    this.drawn = this.key();
    return this.species ? this.petPage(this.species) : this.list(high);
  }

  private picture(species: SpeciesId, f: StockFish) {
    return <Pic id={`${species}:${f.variant}:${f.seed}`} draw={(img) => showShopPet(img, this.host.renderer, species, f.variant, f.seed)} />;
  }

  // ------------------------------------------------------------ the list
  /** every animal there is, in the water picked */
  private animals(): Animal[] {
    // ("From …" where its pets differ)
    const from = (id: SpeciesId) => (this.stock(id).length ? Math.min(...this.stock(id).map((f) => stockPrice(id, f.variant))) : SPECIES[id].price);
    const pets = SPECIES_IDS.map((id): Animal => ({
      group: GROUP_OF[id], water: petWater(id) === "salt" ? "salt" : "fresh", price: from(id), unfit: !!this.unfit(id),
      card: () => (this.stock(id).length ? this.card(id, from(id)) : this.soldOut(id)),
    }));
    return [...pets, ...this.others()].filter((a) => this.water === "all" || a.water === this.water);
  }

  /** how many kinds each branch has in the water picked */
  counts(): Record<string, number> {
    const all = this.animals();
    return Object.fromEntries(BRANCHES.map((b) => [b.id, all.filter((a) => branchOf(a.group) === b.id).length]));
  }

  /** the water to show, beside the order of the prices */
  waterPick() {
    return <Choice wide label="Water" options={[["all", "All"], ["fresh", "Freshwater"], ["salt", "Saltwater"]]} value={this.water} pick={(w) => this.narrow(() => (this.water = w))} />;
  }
  private narrow(run: () => void) {
    sound.click();
    run();
    this.redraw();
  }

  private list(high: boolean) {
    const way = high ? -1 : 1, here = this.animals().filter((a) => branchOf(a.group) === this.branch);
    const classes = classCounts(this.branch, here.map((a) => a.group));
    if (!classes.some((c) => c.id === this.cls)) this.cls = "all"; // (none of it in this water)
    const all = here.filter((a) => this.cls === "all" || classOf(a.group) === this.cls).sort((a, b) => way * (a.price - b.price));
    const fit = all.filter((a) => !a.unfit), not = all.filter((a) => a.unfit), first = fit.length ? fit : not;
    const cards = (list: Animal[]) => <Cards>{list.map((a) => a.card())}</Cards>;
    const parts = headings(first.map((a) => a.group));
    if (!all.length) {
      const other = this.water === "salt" ? "fresh" : "salt", name = { fresh: "Freshwater", salt: "Saltwater" };
      return (
        <>
          <Empty title={`None in ${name[this.water === "salt" ? "salt" : "fresh"]}`}>All of these live in {name[other].toLowerCase()}.</Empty>
          <div className="tw:mt-3 tw:flex tw:justify-center"><Button onClick={() => this.narrow(() => (this.water = other))}>Show {name[other]}</Button></div>
        </>
      );
    }
    return (
      <>
        {classes.length > 1 && (
          <div className="tw:mb-4">
            <Filters label="Class" options={[["all", "All", here.length] as const, ...classes.map((c) => [c.id, c.name, c.n] as const)]} value={this.cls} pick={(c) => this.narrow(() => (this.cls = c))} />
          </div>
        )}
        {parts.length > 1 ? parts.map((p) => <div key={p.id} className="tw:mb-7"><Section title={p.name}>{cards(first.filter((a) => p.has(a.group)))}</Section></div>) : <Fragment key="all">{cards(first)}</Fragment>}
        {fit.length > 0 && not.length > 0 && <div key="not" className="tw:mt-7"><Section title="Not for This Tank">{cards(not)}</Section></div>}
      </>
    );
  }

  private card(id: SpeciesId, from: number) {
    const here = this.stock(id), no = this.unfit(id);
    return (
      <button key={id} type="button" data-key={id} className={ITEM} onClick={() => {
        sound.click();
        this.listScroll = $("shopGrid").scrollTop;
        this.species = id;
        this.seed = here[0].seed;
        this.redraw();
        $("shopGrid").scrollTop = 0;
        $("shopBack").focus({ preventScroll: true });
      }}>
        <span className={STAND}>{this.picture(id, here[0])}{SPECIES[id].rare !== undefined && RARE}</span>
        <span className={WORDS}>
          <span className={NAME}>{SPECIES[id].name}</span>
          <span className="tw:flex tw:flex-wrap tw:items-baseline tw:justify-between tw:gap-x-2">
            <span className="tw:text-[14.5px] tw:font-semibold tw:text-gold tw:tabular-nums">{here.some((f) => stockPrice(id, f.variant) !== from) && "From "}{dollars(from)}</span>
            {!no && <Roll text={`${here.length} in Stock`} className="tw:text-[12.5px] tw:text-dim" />}
          </span>
          {no && <span className="tw:text-[12.5px] tw:leading-snug tw:text-warn">{no}</span>}
        </span>
      </button>
    );
  }

  /** a species you bought every one of: its place in the list, until the next delivery */
  private soldOut(id: SpeciesId) {
    return (
      <button key={id} type="button" data-key={id} aria-disabled className={`${ITEM} tw:cursor-default`} onClick={() => sound.nope()}>
        <span className={`${STAGE} tw:aspect-4/3 tw:w-full tw:rounded-[18px] tw:opacity-40`}>{this.picture(id, { variant: normalizeVariant(id, undefined), seed: 0 })}{SPECIES[id].rare !== undefined && RARE}</span>
        <span className={WORDS}>
          <span className={`${NAME} tw:text-dim`}>{SPECIES[id].name}</span>
          <span className="tw:text-[12.5px] tw:leading-snug tw:text-dim">Sold Out · Back at {nextTwelve(this.host.state.time)}</span>
        </span>
      </button>
    );
  }

  // ------------------------------------------------------------ one species
  /** why it can't live in this tank at all */
  private unfit(id: SpeciesId): string | null {
    const min = petMinTank(id);
    if (petWater(id) !== tankWater()) return petWater(id) === "salt" ? "Needs a Saltwater Tank" : "Needs a Freshwater Tank";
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
    const no = this.unfit(id), worries = this.worries(id);
    const parts = lookParts(id, f.variant), sex = sexOf(id, f.variant, f.seed);
    const min = petMinTank(id), happy = petHappyTank(id), care = CARE[id];
    const stop = no ?? (host.petCount() >= maxPets() ? "Your Habitat Is Full" : !canPay(host.state, price) ? `Need ${dollars(price - host.state.cents)} More` : null);
    return (
      <Detail
        picture={<><Turn id={`${id}:${f.variant}:${f.seed}`} name={title} picture={this.picture(id, f)} make={() => shopPetModel(id, f.variant, f.seed)} />{sp.rare !== undefined && RARE}</>}
        under={
          <>
            {here.length > 1 && (
              <div role="radiogroup" aria-label="Pick One" className="tw:mt-2.5 tw:grid tw:grid-cols-[repeat(auto-fill,minmax(64px,1fr))] tw:gap-2">
                {here.map((m, i) => (
                  <button key={m.seed} type="button" role="radio" aria-checked={m === f} aria-label={`${petTitle(id, m.variant)}, ${i + 1} of ${here.length}`} onClick={() => {
                    if (m.seed === this.seed) return;
                    sound.click();
                    this.seed = m.seed;
                    this.redraw();
                  }} className={`${STAGE} tw:aspect-4/3 tw:rounded-[11px] tw:p-0 tw:inset-ring ${m === f ? "tw:outline-2 tw:outline-gold" : "tw:inset-ring-line"}`}>{this.picture(id, m)}</button>
                ))}
              </div>
            )}
            <Roll text={`${here.length} in Stock`} className="tw:mt-2 tw:ml-1 tw:block tw:text-[12.5px] tw:text-dim" />
          </>
        }
        title={title}
        scientific={sp.scientific}
        blurb={sp.blurb}
        notes={
          no ? <Note tone="warn">It can't live in this tank. {no.replace("Tank", "tank").replace("Saltwater", "saltwater").replace("Freshwater", "freshwater").replace("Needs", "It needs")}.</Note>
          : worries.length ? worries.map((w) => <Note key={w} tone="warn">{w}</Note>)
          : <Note tone="good">It suits this tank.</Note>
        }
        facts={[
          ...(sex && !parts.some((p) => p.key === "sex") ? [["Sex", sex === "m" ? "Male" : "Female"] as const] : []),
          ...parts.map((p) => [p.label, p.options.find((o) => o.id === p.value)?.name ?? p.value] as const),
          ["Tank", min === "tiny" ? "Any Size" : `${TANK_SIZES[min].gallons} gal+`, happy === min ? "" : `Happiest in ${TANK_SIZES[happy].gallons} gal or more.`],
          ["Water", titleCase(WATER_NAMES[petWater(id)]), `${rangeText(sp.tempMin, sp.tempMax)}.`],
          ["Size", `Up to ${cmText(biggestCm(id))}`],
          ["Care", ...care.difficulty],
          ["Temperament", ...care.temper],
          ["Diet", ...care.eats],
        ]}
        more={<span className="tw:mt-3 tw:mb-4 tw:block tw:text-[13.5px] tw:leading-normal tw:text-dim"><span className="tw:font-semibold tw:text-ink">Needs </span>{inMyUnit(sp.needs)}</span>}
        price={dollars(price)}
        action={`Buy ${title}`}
        stop={stop}
        press={() => this.buy(id, f, price)}
      />
    );
  }

  private buy(id: SpeciesId, f: StockFish, price: number) {
    const { host } = this;
    if (!this.stock(id).includes(f)) return this.redraw(); // (gone since the page was drawn)
    const err = host.buyPet(id, f.variant, f.seed, price);
    if (err) return host.toast(err + ".");
    takeFromStock(host.state, id, f.seed);
    host.onChange();
    if (!this.stock(id).length) this.back(); // (the last one)
    else this.redraw();
  }
}
