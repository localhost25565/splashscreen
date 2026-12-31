// A pet on the Habitat sheet: its card in Inhabitants, and its profile (three short pages: how it is doing, how to care for
// it, and how it breeds).
import type { ReactNode } from "react";
import { sound } from "#audio";
import {
  CARE, SG_RANGE, SPECIES, TANK_SIZES, WATER_NAMES, biggestCm, breedText, breedTips, cmText, grownCm, lookParts, lusterOf, petHappyTank, petMinTank, petSellPrice, petTitle,
  petWater, sexOf, sgOf, sgText, sizeAtLeast, tankAtLeast, tankLabel, tankSize, waterKind, type SpeciesId,
} from "#config";
import { fmtMoney } from "#ui/hud";
import type { IconName } from "#ui/icons";
import type { PanelHost } from "#ui/panels";
import { choicePopup, confirmPopup } from "#ui/popups";
import { inMyUnit, rangeText, tempText } from "#ui/temperature";
import { titleCase } from "#ui/text";
import { fishThumb, showThumb } from "#ui/thumbs";
import { leftText } from "./market";
import { Bar, Button, Card, Chevron, Choice, Facts, Icon, Meter, Note, Pic, Roll, STAGE, Section, Tag, type Tone } from "./kit";

/** a pet as the Habitat sheet lists it */
export type PetInfo = ReturnType<PanelHost["fishList"]>[number];
/** how a pet is doing (those that need you sort first) */
export function petStatus(f: PetInfo): { rank: number; tone: Tone; icon: IconName; label: string } {
  return f.listed ? { rank: 3, tone: "info", icon: "market", label: "On Sale" }
    : f.sick && !f.treated ? { rank: 0, tone: "bad", icon: "sick", label: "Sick" }
    : f.treated ? { rank: 1, tone: "info", icon: "pill", label: "Getting Better" }
    : f.hunger < 30 ? { rank: 2, tone: "warn", icon: "feed", label: "Hungry" }
    : f.happiness < 35 ? { rank: 2, tone: "warn", icon: "worried", label: "Unhappy" }
    : { rank: 3, tone: "good", icon: "happy", label: "Happy" };
}
const isBaby = (f: PetInfo) => f.grow !== undefined && f.grow < 1;
const expecting = (f: PetInfo) => (f.expecting ? (SPECIES[f.species].breeds?.style === "berried" ? "Berried" : "Expecting") : "");

/** a pet's stage of life, by how grown it is: fry (tadpoles, shrimplets, hatchlings) are babies, then young, then grown */
function lifeStage(species: SpeciesId, grow: number): string {
  if (grow >= 1) return "Adult";
  if (grow < 0.5) return species === "dwarf" ? "Tadpole" : SPECIES[species].kind === "fish" && species !== "musk" && species !== "axolotl" ? "Fry" : "Baby";
  return "Juvenile";
}

/** "Created Just Now", "Joined Today", "Joined 3 Days Ago"; with `hours`, also the hours of the first day */
export function agoText(verb: string, since: number, hours = false): string {
  const min = Math.max(0, (Date.now() - since) / 60000);
  if (min < 1) return `${verb} Just Now`;
  if (min < 60) return `${verb} ${Math.floor(min)} Min Ago`;
  if (hours && min < 60 * 24) return `${verb} ${Math.floor(min / 60)} Hr Ago`;
  // calendar days, so last night's pet "joined yesterday"
  const day = (t: number) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / 86400000);
  const days = day(Date.now()) - day(since);
  if (days <= 0) return `${verb} Today`;
  if (days === 1) return `${verb} Yesterday`;
  if (days < 60) return `${verb} ${days} Days Ago`;
  if (days < 730) return `${verb} ${Math.floor(days / 30.4)} Months Ago`;
  return `${verb} ${Math.floor(days / 365)} Years Ago`;
}

function Picture({ host, f, big = false }: { host: PanelHost; f: PetInfo; big?: boolean }) {
  return <Pic cover={!big} id={`${f.species}:${f.variant}:${f.seed}:${f.grow}`} draw={(img) => showThumb(img, fishThumb(host.renderer, f.species, f.variant, big, f.seed, f.grow))} />;
}

const Meters = ({ f }: { f: PetInfo }) => (
  <span className="tw:flex tw:gap-3"><Meter label="Health" value={f.health} /><Meter label="Fullness" value={f.hunger} /><Meter label="Happiness" value={f.happiness} /></span>
);

/** medicine for a sick pet, or how far along the treatment is */
function Medicine({ host, f, changed, shop }: { host: PanelHost; f: PetInfo; changed(): void; shop(): void }) {
  const left = Math.trunc(Number(host.state.medicine)) || 0;
  if (f.treated)
    return (
      <span className="tw:block tw:rounded-xl tw:bg-info/16 tw:px-3 tw:py-2.5 tw:text-[13px] tw:text-info">
        <span className="tw:flex tw:items-center tw:gap-3"><span className="tw:font-semibold">Medicine Working</span><Bar pct={Math.max(8, 100 - (Math.min(45, f.treatLeft) / 45) * 100)} tone="info" /></span>
        <span className="tw:mt-1 tw:block">Keep the water clean while {f.name} heals.</span>
      </span>
    );
  if (!f.sick) return null;
  return left
    ? <Button kind="main" wide onClick={() => {
        host.treat(f.id);
        changed();
      }}>Give Medicine · {left} Left</Button>
    : <Button wide onClick={shop}>Buy Medicine · None Left</Button>;
}

/** one pet in the list: a tap opens its profile */
export function PetCard({ host, f, open, changed, shop }: { host: PanelHost; f: PetInfo; open(): void; changed(): void; shop(): void }) {
  const st = petStatus(f);
  return (
    <div className={`tw:mb-2.5 tw:rounded-[18px] tw:inset-ring ${st.rank === 0 ? "tw:bg-bad/8 tw:inset-ring-bad/45" : "tw:bg-card tw:inset-ring-line"}`}>
      <button type="button" data-pet={f.id} aria-label={`${f.name}: Open Profile`} onClick={open} className="tw:block tw:w-full tw:rounded-[18px] tw:p-3 tw:text-left tw:transition-colors tw:hover:bg-ink/6">
        <span className="tw:flex tw:items-center tw:gap-3">
          <span className={`${STAGE} tw:h-12 tw:w-15 tw:rounded-[12px]`}><Picture host={host} f={f} /></span>
          <span className="tw:min-w-0 tw:flex-1">
            <span className="tw:block tw:truncate tw:text-[15.5px] tw:leading-tight tw:font-semibold">{f.name}</span>
            <span className="tw:mt-0.5 tw:block tw:truncate tw:text-[12.5px] tw:text-dim">{isBaby(f) ? "Baby " : f.expecting ? `${expecting(f)} · ` : f.pearl && f.pearl.t >= 1 ? "Pearl Ready · " : ""}{petTitle(f.species, f.variant)}</span>
          </span>
          <Tag tone={st.tone}><Icon name={st.icon} />{st.label}</Tag>
          <Chevron to="right" className="tw:-mx-1" />
        </span>
        <span className="tw:mt-2.5 tw:block"><Meters f={f} /></span>
      </button>
      {/* what's bothering them, right here (so you know what to fix without opening the profile) */}
      {((f.note && st.rank < 3) || f.sick || f.treated) && (
        <div className="tw:grid tw:gap-2 tw:px-3 tw:pb-3">
          {f.note && st.rank < 3 && <Note tone="warn">{f.note}</Note>}
          <Medicine host={host} f={f} changed={changed} shop={shop} />
        </div>
      )}
    </div>
  );
}

export type ProfilePage = "now" | "care" | "breed";
interface ProfileProps {
  host: PanelHost;
  f: PetInfo;
  page: ProfilePage;
  turn(page: ProfilePage): void;
  changed(): void;
  shop(): void;
  /** back to the list: it isn't here any more */
  leave(): void;
  /** put the sheet away */
  close(): void;
}

export function Profile(p: ProfileProps) {
  const { host, f } = p, sp = SPECIES[f.species], st = petStatus(f), breeding = host.breedInfo(f.id);
  return (
    <div>
      {/* who they are (the name heads the sheet, with the rename button) */}
      <div className="tw:mb-3 tw:overflow-hidden tw:rounded-[18px] tw:bg-card tw:inset-ring tw:inset-ring-line">
        <span className={`${STAGE} tw:h-36 tw:low:h-28`}>
          <Picture host={host} f={f} big />
          <span className="tw:absolute tw:top-2 tw:left-2 tw:flex tw:gap-1.5">
            {[titleCase(WATER_NAMES[petWater(f.species)]), isBaby(f) ? "Baby" : "", expecting(f)].map((t) => t && <span key={t} className="tw:rounded-full tw:bg-night/75 tw:px-2.5 tw:py-1.5 tw:text-[11.5px] tw:leading-none tw:font-semibold">{t}</span>)}
          </span>
        </span>
        <span className="tw:flex tw:items-center tw:gap-3 tw:p-3">
          <span className="tw:min-w-0 tw:flex-1">
            <span className="tw:block tw:text-[17px] tw:leading-tight tw:font-semibold">{petTitle(f.species, f.variant)}</span>
            <i className="tw:text-[12.5px] tw:text-dim">{sp.scientific}</i>
            <span className="tw:mt-0.5 tw:block tw:text-[12.5px] tw:text-dim">{lifeStage(f.species, f.grow ?? 1)} · {f.since ? agoText(f.bred ? "Born" : "Joined", f.since, !!f.bred) : "With You from Early On"}</span>
          </span>
          <Tag tone={st.tone}><Icon name={st.icon} />{st.label}</Tag>
        </span>
      </div>
      <div className="tw:mb-3 tw:grid tw:gap-2">
        <Medicine {...p} />
        <Button kind="main" wide onClick={() => {
          p.close();
          host.swimAs(f.id);
        }}>Play as {f.name}</Button>
      </div>
      <div className="tw:mb-3 tw:flex">
        <Choice wide label="Profile" value={p.page} pick={(v) => {
          sound.click();
          p.turn(v);
        }} options={[["now", "Overview"], ["care", "Care Guide"], ["breed", breeding ? `Breeding ${breeding.checks.filter((c) => c.ok).length}/${breeding.checks.length}` : "Breeding"]]} />
      </div>
      {p.page === "now" ? <Now {...p} /> : p.page === "care" ? <Care {...p} /> : <Breeding {...p} />}
    </div>
  );
}

/** how they're doing, their look, and what you can do with them */
function Now({ host, f, leave }: ProfileProps) {
  const s = host.state, parts = lookParts(f.species, f.variant), sex = sexOf(f.species, f.variant, f.seed), box = host.breederState(f.id);
  // species that pair up to breed but look alike: the sex goes with the look
  const look: [string, string][] = [
    ...(sex && !parts.some((p) => p.key === "sex") ? [["Sex", sex === "m" ? "Male" : "Female"] as [string, string]] : []),
    ...parts.map((p): [string, string] => [p.label, p.options.find((o) => o.id === p.value)?.name ?? p.value]),
  ];
  const sale = f.listed ? host.market.sale(f.id) : null;
  const tell = (err: string | null) => (err ? host.toast(err) : leave());
  const move = () => {
    const min = petMinTank(f.species), water = petWater(f.species);
    const to = s.tanks.map((t, i) => {
      const pets = t.fish.filter((x) => !x.dead).length, max = TANK_SIZES[t.tank].maxPets;
      const no = pets >= max ? "Full"
        : !sizeAtLeast(t.tank, min) ? `Too Small: Needs ${TANK_SIZES[min].gallons} gal+`
        : waterKind(sgOf(t.env.salt ?? 0, t.env.evap ?? 0)) !== water ? titleCase(`Wrong Water: Needs ${WATER_NAMES[water]}`) : null;
      return { i, label: t.name, name: true, sub: no ?? `${tankLabel(t.tank)}\u00a0· ${pets}/${max}\u00a0Inhabitants`, disabled: !!no };
    }).filter((o) => o.i !== s.active);
    choicePopup(`Move ${f.name}?`, `${f.name} will live in the other habitat from now on.`, to, (k) => tell(host.moveToTank(f.id, to[k].i)));
  };
  const sell = () => {
    // the price as it is now (its health and mood may have moved since the page opened), and that is what it's sold for
    const now = host.fishList().find((x) => x.id === f.id);
    if (!now) return leave();
    const held = host.sellBlock(f.id);
    if (held) return host.toast(held);
    const price = petSellPrice(now), best = petSellPrice({ ...now, health: 100, happiness: 100, grow: 1 });
    const why = f.bred ? " Pets bred at home sell for less than store-bought ones." : "";
    const tip = price < best ? ` ${isBaby(now) ? "Fully grown, healthy and happy" : "In perfect health and happy"}, it would be $${fmtMoney(best)}.` : "";
    confirmPopup(`Sell ${f.name}?`, `The Shop pays $${fmtMoney(price)} for ${f.name}.${tip}${why}`, `Sell for $${fmtMoney(price)}`, () => {
      host.sellPet(f.id, price);
      leave();
    });
  };
  return (
    <>
      <div className="tw:mb-4 tw:grid tw:gap-3 tw:rounded-[18px] tw:bg-card tw:p-3.5 tw:inset-ring tw:inset-ring-line">
        <Meters f={f} />
        {f.listed
          ? <Note tone="info">{sale ? `On sale on the Market for $${fmtMoney(sale.price)}: ${leftText(sale).toLowerCase()}. ` : "Locked for the Market: the server hasn't confirmed the sale yet. "}Until it sells or comes off sale, {f.name} stays just as it is: it can't get sick, breed or be moved.</Note>
          : <Note tone={f.note ? "warn" : "good"}>{f.note ?? "Everything this pet needs is in the tank."}</Note>}
        {!f.listed && host.sellBlock(f.id) && <Note tone="warn">Waiting for the server to answer a send to a friend. Can't be sold until it does.</Note>}
      </div>
      {SPECIES[f.species].pearls && <Pearl f={f} />}
      {look.length > 0 && <Section title="Look"><Facts items={look} /></Section>}
      <div className="tw:mb-2 tw:flex tw:flex-wrap tw:gap-2">
        {f.listed && <Button wide kind="main" onClick={() => host.market.takeOff(f.id)}>Take Off Sale</Button>}
        {!f.listed && host.market.open() && <Button wide onClick={() => host.market.sell(f.id)}>Sell on the Market</Button>}
        {!f.listed && box && <Button wide onClick={() => tell(host.toggleBreeder(f.id))}>{box === "in" ? "Let Out of Breeder Box" : "Into Breeder Box"}</Button>}
        {!f.listed && s.tanks.length > 1 && <Button wide onClick={move}>Move to Another Habitat</Button>}
        {!f.listed && <Button kind="danger" wide onClick={sell}>{host.market.open() ? "Sell to the Shop" : "Sell"} · ${fmtMoney(petSellPrice(f))}</Button>}
      </div>
    </>
  );
}

/** a pearl oyster or mussel: how its pearl is coming along, and how to get it */
function Pearl({ f }: { f: PetInfo }) {
  const g = f.pearl, pct = g ? Math.floor(Math.min(1, g.t) * 100) : 0;
  const text = !g
    ? isBaby(f) ? `${f.name} starts growing pearls once it's grown up.` : f.sick ? `${f.name} is too unwell to start a pearl.` : `${f.name} starts a new pearl when it's settled and well kept.`
    : g.t >= 1
      ? `Tap ${f.name} in the tank while its shell is open (look for the glint). Knocking on the glass makes it clamp shut. Luster so far: ${lusterOf(g.q).name}. Left in, it keeps growing a little bigger.`
      : `Luster so far: ${lusterOf(g.q).name}. Clean water and a calm, fed, happy ${f.name} make it grow faster and shine brighter.`;
  return (
    <Section title={g ? (g.t >= 1 ? "Pearl Ready!" : "Pearl Growing") : "No Pearl Yet"} count={g && g.t < 1 ? <Roll text={`${pct}%`} /> : undefined}>
      <div className="tw:rounded-[18px] tw:bg-card tw:p-3.5 tw:inset-ring tw:inset-ring-line">
        <span className="tw:flex"><Bar pct={g ? Math.max(4, pct) : 0} tone="info" /></span>
        <span className="tw:mt-2 tw:block tw:text-[13px] tw:leading-snug tw:text-dim">{text}</span>
      </div>
    </Section>
  );
}

/** how hard it is to keep, what it eats, and what it needs next to what this tank is now (red when that doesn't suit) */
function Care({ host, f }: ProfileProps) {
  const sp = SPECIES[f.species], facts = CARE[f.species], grow = f.grow ?? 1, full = grownCm(f.species, f.seed, sexOf(f.species, f.variant, f.seed));
  const w = host.state.env.temp, cold = w < sp.tempMin, hot = w > sp.tempMax;
  const happy = petHappyTank(f.species), cramped = !tankAtLeast(happy), pw = petWater(f.species), si = host.saltInfo(), [lo, hi] = SG_RANGE[pw];
  return (
    <>
      <div className="tw:mb-4">
        <Facts items={[
          ["Care Difficulty", ...facts.difficulty],
          ["Temperament", ...facts.temper],
          ["Diet", facts.eats[0], facts.eats[1] + (sp.diet ? ` Feed it ${sp.diet === "flake" ? "flakes" : "pellets"} only.` : "")],
          ["Availability", ...facts.trade],
          ["Size", cmText(full * grow), grow < 1 ? `Grows to ${cmText(full)}.` : `The biggest reach ${cmText(biggestCm(f.species))}.`],
          ["Temperature", rangeText(sp.tempMin, sp.tempMax), `This tank is ${tempText(w)}${cold ? " (too cold)" : hot ? " (too warm)" : ""}.`, cold || hot],
          ["Tank", `${TANK_SIZES[happy].gallons} gal+`, `This tank is ${TANK_SIZES[tankSize()].gallons} gal${cramped ? " (cramped)" : ""}.`, cramped],
          // (the water, for any tank with salt in it and every saltwater pet)
          ...(pw !== "fresh" || si.water !== "fresh" ? [["Water", titleCase(WATER_NAMES[pw]), `${pw === "fresh" ? "" : `SG ${sgText(lo)}–${sgText(hi)}. `}This tank is ${WATER_NAMES[si.water]}${si.meter ? ` (SG ${sgText(si.sg)})` : ""}.`, pw !== si.water] as const] : []),
        ]} />
      </div>
      <Section title="About the Species"><Lore id={f.species} /></Section>
    </>
  );
}

/** what a species is like, and what it needs */
export const Lore = ({ id }: { id: SpeciesId }) => (
  <div className="tw:rounded-[18px] tw:bg-card tw:p-3.5 tw:text-[14px] tw:leading-normal tw:inset-ring tw:inset-ring-line">
    <span className="tw:block tw:border-0 tw:border-l-2 tw:border-solid tw:border-gold tw:pl-3 tw:font-(family-name:--serif) tw:text-[15px] tw:italic">{SPECIES[id].lore}</span>
    <span className="tw:mt-3 tw:block tw:text-dim"><span className="tw:font-semibold tw:text-ink">Needs: </span>{inMyUnit(SPECIES[id].needs)}</span>
  </div>
);

/** a list of lines with an icon each */
export function Lines({ items }: { items: { icon: IconName; text: string; todo?: boolean }[] }) {
  return (
    <Card>
      {items.map((l, i) => <div key={i} className={`tw:flex tw:gap-3 tw:py-2.5 tw:text-[13.5px] tw:leading-snug ${l.todo ? "tw:text-warn" : ""}`}><span className="tw:text-[17px]"><Icon name={l.icon} /></span><span>{l.text}</span></div>)}
    </Card>
  );
}

/** how its kind breeds, what is ready in this tank and what isn't yet, and what to expect (or why it doesn't breed) */
function Breeding({ host, f }: ProfileProps) {
  const info = host.breedInfo(f.id), tips = breedTips(f.species);
  const part = (title: string, body: ReactNode) => <Section title={title}>{body}</Section>;
  return (
    <>
      <span className="tw:mb-3 tw:block tw:px-1 tw:text-[14px] tw:leading-normal">{breedText(f.species)}</span>
      {info?.now && <div className="tw:mb-3"><Note tone="good">{info.now}</Note></div>}
      {info && part("What It Takes", <Lines items={info.checks.map((c) => ({ icon: c.ok ? "check" : "warning", text: c.text, todo: !c.ok }))} />)}
      {tips.length > 0 && part("Good to Know", <Lines items={tips} />)}
    </>
  );
}
