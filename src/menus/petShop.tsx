// The pets of the Shop's Inhabitants page (the rest of the Shop is shop.tsx): one aisle at a time (PET_AISLES), in order of
// price, those that can live in this tank first. One that is sold out says when it is back. One in stock opens
// on the very pets that are here, each with its own look, to pick from and buy.
// The stock (store/stock.ts) has deliveries. A species being looked at gets none, so nothing changes under the player.
import { canPay, freeShop } from "#systems/freeShop";
import type { WebGLRenderer } from "three";
import {
  AISLE_OF, CARE, PET_AISLES, SPECIES, SPECIES_IDS, TANK_SIZES, WATER_NAMES, biggestCm, cmText, lookParts, maxPets, petHappyTank, petMinTank, normalizeVariant, petTitle, petWater, sexOf,
  stockPrice, tankAtLeast, tankWater, type AisleId, type PetAisleId, type SpeciesId,
} from "#config";
import type { GameState, StockFish } from "#save";
import { sound } from "#audio";
import { refreshStock, takeFromStock } from "#store/stock";
import { nextTwelve } from "#systems/daynight";
import { $, fmtMoney } from "#ui/hud";
import { inMyUnit, rangeText } from "#ui/temperature";
import { titleCase } from "#ui/text";
import { showShopPet } from "#ui/thumbs";
import { Cards, Facts, Note, Pic, Roll, STAGE, Section } from "./kit";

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
const NAME = "tw:text-[15px] tw:leading-tight tw:font-semibold tw:sm:text-[16.5px]";
const RARE = <span className="tw:absolute tw:top-1.5 tw:left-1.5 tw:rounded-full tw:bg-night/75 tw:px-2.5 tw:py-1 tw:text-[11.5px] tw:leading-none tw:font-semibold tw:text-gold">Rare</span>;
const ITEM = "tw:group tw:flex tw:flex-col tw:p-0 tw:text-left";
const WORDS = "tw:flex tw:w-full tw:flex-1 tw:flex-col tw:gap-1 tw:px-0.5 tw:pt-2.5";
/** the species of an aisle */
const inAisle = (aisle: PetAisleId) => {
  const groups: readonly AisleId[] = PET_AISLES.find((a) => a.id === aisle)!.of;
  return SPECIES_IDS.filter((id) => groups.includes(AISLE_OF[id]));
};

export class PetShop {
  private aisle: PetAisleId = "fish";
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

  /** the Shop was opened, or another aisle picked: its list */
  show(aisle: PetAisleId) {
    this.aisle = aisle;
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
    const on = id ? [id] : inAisle(this.aisle);
    return [
      id, this.seed, this.aisle, freeShop.on, state.cents, state.tank, tankWater(), this.host.petCount(), nextTwelve(state.time), id && this.worries(id).join(),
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

  private picture(species: SpeciesId, f: StockFish, big = false) {
    return <Pic id={`${species}:${f.variant}:${f.seed}`} draw={(img) => showShopPet(img, this.host.renderer, species, f.variant, f.seed, big)} />;
  }

  // ------------------------------------------------------------ the list
  private list(high: boolean) {
    // ordered by what each costs ("From …" where its pets differ)
    const from = (id: SpeciesId) => (this.stock(id).length ? Math.min(...this.stock(id).map((f) => stockPrice(id, f.variant))) : SPECIES[id].price);
    const way = high ? -1 : 1, all = inAisle(this.aisle).sort((a, b) => way * (from(a) - from(b)));
    const fit = all.filter((id) => !this.unfit(id)), not = all.filter((id) => this.unfit(id));
    const cards = (ids: SpeciesId[]) => <Cards>{ids.map((id) => (this.stock(id).length ? this.card(id, from(id)) : this.soldOut(id)))}</Cards>;
    if (!fit.length || !not.length) return cards(all);
    return (
      <>
        {cards(fit)}
        <div className="tw:mt-7"><Section title="Not for This Tank">{cards(not)}</Section></div>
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
        <span className={`${STAGE} tw:aspect-4/3 tw:w-full tw:rounded-[18px] tw:outline-2 tw:outline-transparent tw:transition-[outline-color] tw:group-hover:outline-gold/60`}>{this.picture(id, here[0])}{SPECIES[id].rare !== undefined && RARE}</span>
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
      <div className="tw:gap-x-9 tw:min-[900px]:grid tw:min-[900px]:grid-cols-[3fr_2fr] tw:low:grid tw:low:grid-cols-2">
        {/* the pet, and the others of its kind that are here */}
        <div className="tw:self-start tw:pt-1 tw:min-[900px]:sticky tw:min-[900px]:top-0 tw:low:sticky tw:low:top-0">
          <span className={`${STAGE} tw:aspect-4/3 tw:max-h-[min(46dvh,560px)] tw:w-full tw:rounded-[18px] tw:min-[900px]:max-h-[calc(100dvh-260px)] tw:low:max-h-[calc(100dvh-170px)]`}>{this.picture(id, f, true)}{sp.rare !== undefined && RARE}</span>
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
        </div>
        {/* what it is, and how it would do in this tank */}
        <div className="tw:pt-3 tw:min-[900px]:pt-1">
          <span role="heading" aria-level={3} className="tw:block tw:font-(family-name:--serif) tw:text-[25px] tw:leading-tight tw:font-medium tw:min-[900px]:text-[30px]">{title}</span>
          <i className="tw:text-[13.5px] tw:text-dim">{sp.scientific}</i>
          <span className="tw:mt-2.5 tw:block tw:text-[14.5px] tw:leading-normal">{sp.blurb}</span>
          <div className="tw:my-3 tw:grid tw:gap-1.5">
            {no ? <Note tone="warn">It can't live in this tank. {no.replace("Tank", "tank").replace("Saltwater", "saltwater").replace("Freshwater", "freshwater").replace("Needs", "It needs")}.</Note>
              : worries.length ? worries.map((w) => <Note key={w} tone="warn">{w}</Note>)
              : <Note tone="good">It suits this tank.</Note>}
          </div>
          <Facts items={[
            ...(sex && !parts.some((p) => p.key === "sex") ? [["Sex", sex === "m" ? "Male" : "Female"] as const] : []),
            ...parts.map((p) => [p.label, p.options.find((o) => o.id === p.value)?.name ?? p.value] as const),
            ["Tank", min === "tiny" ? "Any Size" : `${TANK_SIZES[min].gallons} gal+`, happy === min ? "" : `Happiest in ${TANK_SIZES[happy].gallons} gal or more.`],
            ["Water", titleCase(WATER_NAMES[petWater(id)]), `${rangeText(sp.tempMin, sp.tempMax)}.`],
            ["Size", `Up to ${cmText(biggestCm(id))}`],
            ["Care", ...care.difficulty],
            ["Temperament", ...care.temper],
            ["Diet", ...care.eats],
          ]} />
          <span className="tw:mt-3 tw:mb-4 tw:block tw:text-[13.5px] tw:leading-normal tw:text-dim"><span className="tw:font-semibold tw:text-ink">Needs </span>{inMyUnit(sp.needs)}</span>
          {/* buying it: always in reach at the bottom */}
          <div className="tw:sticky tw:bottom-[-15px] tw:z-2 tw:-mb-4 tw:flex tw:items-center tw:gap-4 tw:bg-linear-to-b tw:from-transparent tw:to-night tw:to-30% tw:pt-3 tw:pb-4">
            <span className="tw:font-(family-name:--serif) tw:text-[25px] tw:tabular-nums">{dollars(price)}</span>
            <button type="button" data-key="buy" disabled={!!stop} onClick={() => this.buy(id, f, price)} className="tw:min-h-12 tw:min-w-0 tw:flex-1 tw:rounded-[14px] tw:bg-gold tw:px-3 tw:text-[15px] tw:leading-tight tw:font-semibold tw:text-balance tw:text-night tw:disabled:cursor-default tw:disabled:bg-[#2c3b3c] tw:disabled:text-dim">{stop ?? `Buy ${title}`}</button>
          </div>
        </div>
      </div>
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
