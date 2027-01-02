// The Market sheet's pages: the pets other players sell, one of them up close, and what you have on sale yourself. Only what
// they look like: what a press does, and talking to the server, is in ui/market.ts.
import { useState, type ReactNode } from "react";
import type { WebGLRenderer } from "three";
import { sound } from "#audio";
import { CARE, SPECIES, TANK_SIZES, WATER_NAMES, cmText, grownCm, lookParts, petHappyTank, petMinTank, petTitle, petWater, sexOf, type SpeciesId } from "#config";
import { MARKET, type Listing, type MarketSort } from "#net/market";
import { fmtMoney } from "#ui/hud";
import { rangeText } from "#ui/temperature";
import { titleCase } from "#ui/text";
import { fishThumb, showThumb } from "#ui/thumbs";
import { Button, CARD, Cards, Choice, Empty, Facts, Note, Pic, STAGE, Section, Tag } from "./kit";

export type Water = "all" | "fresh" | "salt";
/** what the pages can ask for (ui/market.ts) */
export interface MarketHost {
  renderer: WebGLRenderer;
  askName(): void;
  show(water: Water, sort: MarketSort): void;
  refresh(): void;
  more(): void;
  open(l: Listing): void;
  buy(l: Listing): Promise<void>;
  /** pick a pet to put on sale */
  sell(): void;
  takeOff(l: Listing): Promise<void>;
}
export interface BrowseList {
  water: Water;
  sort: MarketSort;
  listings: Listing[] | null;
  more: boolean;
  loading: boolean;
  error: string | null;
}
/** the pet of a listing, as this game knows it (only such listings are shown) */
interface Shown { species: SpeciesId; variant: string; seed?: number; name: string; health: number; hunger: number; happiness: number; bred?: boolean }
const petOf = (l: Listing) => l.pet as unknown as Shown;
const dollars = (cents: number) => "$" + fmtMoney(cents);

/** how long it stays on sale */
export function leftText(l: { endsAt: string }): string {
  const min = Math.max(0, (Date.parse(l.endsAt) - Date.now()) / 60_000);
  if (min < 1) return "Ends Now";
  if (min < 60) return `${Math.ceil(min)} Min Left`;
  if (min < 48 * 60) return `${Math.round(min / 60)} Hr Left`;
  return `${Math.round(min / 1440)} Days Left`;
}

function Picture({ host, l, big = false }: { host: MarketHost; l: Listing; big?: boolean }) {
  const p = petOf(l);
  return <Pic cover={!big} id={`${p.species}:${p.variant}:${p.seed}:${big}`} draw={(img) => showThumb(img, fishThumb(host.renderer, p.species, p.variant, big, p.seed))} />;
}
const NoName = ({ host, children }: { host: MarketHost; children: ReactNode }) => (
  <div className="tw:grid tw:gap-3 tw:pt-1"><Empty title="Pick a Player Name">{children}</Empty><Button kind="main" onClick={host.askName}>Pick a Name</Button></div>
);

/** the pets on sale from other players */
export function Browse({ host, d, signedIn }: { host: MarketHost; d: BrowseList; signedIn: boolean }) {
  if (!signedIn) return <NoName host={host}>You need one to buy and sell on the Market. Sellers' names show beside their pets.</NoName>;
  return (
    <div>
      <div className="tw:mt-1 tw:mb-3 tw:grid tw:max-w-150 tw:gap-2">
        <span className="tw:flex"><Choice wide label="Water" options={[["all", "All"], ["fresh", "Freshwater"], ["salt", "Saltwater"]]} value={d.water} pick={(w) => host.show(w, d.sort)} /></span>
        <span className="tw:flex tw:gap-2">
          <Choice wide label="Order" options={[["new", "Newest"], ["low", "Low Price"], ["high", "High Price"]]} value={d.sort} pick={(s) => host.show(d.water, s)} />
          <Button onClick={host.refresh} disabled={d.loading}>Refresh</Button>
        </span>
      </div>
      {d.error ? <Note tone="warn">{d.error}</Note>
        : !d.listings ? <span className="tw:block tw:px-1 tw:text-[13.5px] tw:text-dim">Looking for pets… this can take up to a minute if the server was asleep.</span>
        : !d.listings.length ? <Empty title="Nothing on Sale Yet">{d.water === "all" ? "No other player is selling a pet right now." : `Nobody is selling a ${d.water === "salt" ? "saltwater" : "freshwater"} pet right now.`} You could be the first: see My Sales.</Empty>
        : (
          <>
            <Cards>{d.listings.map((l) => <ListingCard key={l.id} host={host} l={l} />)}</Cards>
            {d.more && <div className="tw:mt-3 tw:flex"><Button wide onClick={host.more} disabled={d.loading}>{d.loading ? "Loading…" : "Show More"}</Button></div>}
          </>
        )}
    </div>
  );
}

function ListingCard({ host, l }: { host: MarketHost; l: Listing }) {
  const p = petOf(l);
  return (
    <button type="button" data-listing={l.id} aria-label={`${p.name}, ${petTitle(p.species, p.variant)}, ${dollars(l.price)}, from ${l.seller}`} onClick={() => host.open(l)} className={`${CARD} tw:min-w-0 tw:transition-colors tw:hover:bg-ink/12`}>
      <span className={`${STAGE} tw:aspect-4/3 tw:w-full tw:rounded-xl`}><Picture host={host} l={l} /></span>
      <span className="tw:flex tw:w-full tw:min-w-0 tw:flex-1 tw:flex-col tw:gap-0.5 tw:px-1 tw:pt-2 tw:pb-1">
        <span className="tw:text-[15px] tw:leading-tight tw:font-semibold">{petTitle(p.species, p.variant)}</span>
        <span className="tw:truncate tw:text-[12.5px] tw:text-dim">{p.name} · from {l.seller}</span>
        <span className="tw:mt-auto tw:pt-1 tw:text-[14.5px] tw:font-semibold tw:text-gold tw:tabular-nums">{dollars(l.price)}</span>
      </span>
    </button>
  );
}

/** one pet on sale: what it is, how it is, and whether it can live with you (`no`: why you can't buy it now) */
export function ListingPage({ host, l, no, home }: { host: MarketHost; l: Listing; no: string | null; home: string | null }) {
  const [busy, setBusy] = useState(false);
  const p = petOf(l), sp = SPECIES[p.species], parts = lookParts(p.species, p.variant), sex = sexOf(p.species, p.variant, p.seed);
  const min = petMinTank(p.species), happy = petHappyTank(p.species);
  return (
    <div className="tw:gap-x-9 tw:min-[900px]:in-[.page]:grid tw:min-[900px]:in-[.page]:grid-cols-2 tw:low:grid tw:low:grid-cols-2">
      <div className="tw:self-start tw:pt-1">
        <span className={`${STAGE} tw:aspect-4/3 tw:max-h-[42dvh] tw:w-full tw:rounded-[18px] tw:low:max-h-[60dvh]`}><Picture host={host} l={l} big /></span>
      </div>
      <div className="tw:pt-3">
        <span className="tw:flex tw:items-start tw:gap-3">
          <span className="tw:min-w-0 tw:flex-1">
            <span role="heading" aria-level={3} className="tw:block tw:font-(family-name:--serif) tw:text-[24px] tw:leading-tight tw:font-medium">{petTitle(p.species, p.variant)}</span>
            <span className="tw:mt-0.5 tw:block tw:text-[13.5px] tw:text-dim">{p.name} · sold by {l.seller}</span>
          </span>
          <Tag>{leftText(l)}</Tag>
        </span>
        <div className="tw:my-3">{home ? <Note tone="warn">{home}</Note> : <Note tone="good">You have a habitat that suits it. It moves in as soon as you buy it.</Note>}</div>
        <Facts items={[
          ["Condition", "Healthy Adult", `Health ${Math.floor(p.health)}%, fullness ${Math.floor(p.hunger)}%, happiness ${Math.floor(p.happiness)}%.`],
          ...(sex && !parts.some((x) => x.key === "sex") ? [["Sex", sex === "m" ? "Male" : "Female"] as const] : []),
          ...parts.map((x) => [x.label, x.options.find((o) => o.id === x.value)?.name ?? x.value] as const),
          ["Size", cmText(grownCm(p.species, p.seed ?? 0, sex))],
          ["Tank", min === "tiny" ? "Any Size" : `${TANK_SIZES[min].gallons} gal+`, happy === min ? "" : `Happiest in ${TANK_SIZES[happy].gallons} gal or more.`],
          ["Water", titleCase(WATER_NAMES[petWater(p.species)]), `${rangeText(sp.tempMin, sp.tempMax)}.`],
          ["Temperament", ...CARE[p.species].temper],
          ["Origin", p.bred ? "Bred at Home" : "From the Shop"],
        ]} />
        <div className="tw:sticky tw:bottom-[-15px] tw:z-2 tw:mt-3 tw:-mb-4 tw:bg-linear-to-b tw:shadow-[0_8px_0_var(--night)] tw:from-transparent tw:to-night tw:to-30% tw:pt-3 tw:pb-4">
          {no && no !== home && <span className="tw:mb-2 tw:block tw:text-[13px] tw:leading-snug tw:text-warn">{no}</span>}
          <span className="tw:flex tw:items-center tw:gap-4">
            <span className="tw:text-[21px] tw:font-semibold tw:text-gold tw:tabular-nums">{dollars(l.price)}</span>
            <button type="button" data-key="buy" disabled={busy || !!no} onClick={async () => {
              setBusy(true);
              await host.buy(l);
              setBusy(false);
            }} className="tw:min-h-12 tw:min-w-0 tw:flex-1 tw:rounded-[14px] tw:bg-gold tw:px-3 tw:text-[15px] tw:leading-tight tw:font-semibold tw:text-night tw:disabled:cursor-default tw:disabled:bg-[#2c3b3c] tw:disabled:text-dim">{busy ? "Buying…" : `Buy ${p.name}`}</button>
          </span>
        </div>
      </div>
    </div>
  );
}

/** what you have on sale (`waiting`: pets locked for a listing the server hasn't confirmed yet) */
export function Selling({ host, signedIn, mine, waiting }: { host: MarketHost; signedIn: boolean; mine: Listing[]; waiting: { id: number; name: string }[] }) {
  if (!signedIn) return <NoName host={host}>You need one to buy and sell on the Market. Buyers see it beside your pets.</NoName>;
  const n = mine.length + waiting.length;
  return (
    <div className="tw:pt-1">
      <Section title="On Sale" count={`${n} of ${MARKET.most}`} aside={<Button kind="main" onClick={host.sell}>Sell a Pet</Button>}>
        {!n && <Empty title="Nothing on Sale">Put a pet up for sale and any player can buy it.</Empty>}
        {mine.map((l) => <Sale key={l.id} host={host} l={l} />)}
        {waiting.map((p) => <div key={p.id} className="tw:mb-2.5"><Note tone="warn">{p.name} is locked until the server says whether it went on sale. That takes a moment once you're online.</Note></div>)}
      </Section>
      <Section title="How It Works">
        <span className="tw:block tw:rounded-[18px] tw:bg-card tw:p-3.5 tw:text-[13.5px] tw:leading-normal tw:text-dim tw:inset-ring tw:inset-ring-line">
          Only healthy, well-fed adults can be sold, and never your last pet. A pet on sale stays in its habitat, safe and just as it is: it takes up its place, but can't breed, and earns nothing at midnight. It sells even while you're away, and you're paid the next time you're online. After {MARKET.days} days it comes off sale by itself.
        </span>
      </Section>
    </div>
  );
}

function Sale({ host, l }: { host: MarketHost; l: Listing }) {
  const [busy, setBusy] = useState(false), p = petOf(l);
  return (
    <div className="tw:mb-2.5 tw:flex tw:items-center tw:gap-3 tw:rounded-[18px] tw:bg-card tw:p-3 tw:inset-ring tw:inset-ring-line">
      <span className={`${STAGE} tw:h-14 tw:w-18 tw:rounded-[12px]`}><Picture host={host} l={l} /></span>
      <span className="tw:min-w-0 tw:flex-1">
        <span className="tw:block tw:truncate tw:text-[15px] tw:font-semibold">{p.name}</span>
        <span className="tw:block tw:truncate tw:text-[12.5px] tw:text-dim">{petTitle(p.species, p.variant)}</span>
        <span className="tw:block tw:text-[13px] tw:tabular-nums"><span className="tw:font-semibold tw:text-gold">{dollars(l.price)}</span><span className="tw:text-dim"> · {leftText(l)}</span></span>
      </span>
      <Button disabled={busy} onClick={async () => {
        sound.click();
        setBusy(true);
        await host.takeOff(l);
        setBusy(false);
      }}>{busy ? "…" : "Take Off"}</Button>
    </div>
  );
}
