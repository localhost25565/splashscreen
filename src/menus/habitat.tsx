// The Habitat sheet: the pages about this tank (Inhabitants, Water, Equipment), a pet's profile, and My Habitats. Made in
// React; the sheet round it is the one every sheet has (ui/panels.ts). The gauges and the Balance card are updated as the
// tank runs by the code that made them (ui/hud.ts, ui/balanceCard.ts): the pages only give them a place.
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { sound } from "#audio";
import { EVAP_MAX, MAX_TANKS, SG_RANGE, SG_TARGET, TANK_SIZES, WATER_NAMES, gearFits, petWater, pptOf, roomFor, sgText } from "#config";
import { ANTS } from "#config/ants";
import { CREW, CREW_IDS } from "#config/crew";
import { ANT_TROUBLE } from "#systems/ants";
import { CREW_TROUBLE } from "#systems/crew";
import { $, inhabitants } from "#ui/hud";
import { icon } from "#ui/icons";
import type { PanelHost } from "#ui/panels";
import { confirmPopup } from "#ui/popups";
import { swipeBack } from "#ui/swipeTabs";
import { titleCase } from "#ui/text";
import { showItem } from "#ui/thumbs";
import { Bar, Button, Buttons, Card, Empty, Icon, Live, Pic, Roll, Row, STAGE, Section, Tag } from "./kit";
import { Equipment, EquipmentView } from "./equipment";
import { PetCard, Profile, agoText, petStatus, type ProfilePage } from "./pet";

/** the Habitat menu's pages about this tank: your pets, how the water is doing, and the equipment */
export type TankTab = "Inhabitants" | "Water" | "Equipment";

/** what a page can do besides changing the game */
interface Sheet {
  shop(tab: "food" | "gear"): void;
  close(): void;
}
interface PageProps { host: PanelHost; sheet: Sheet; changed(): void }

export class HabitatMenu {
  private readonly root = createRoot($("tankBody"));
  /** the gauges: on Water, and the ones about the pets on Inhabitants */
  private readonly gauges = $("gauges");
  private tab: TankTab = "Inhabitants";
  /** the sheet shows My Habitats */
  private tanks = false;
  /** the pet whose profile shows, in place of the page it was opened from, and the page of it */
  private pet: number | null = null;
  private profile: ProfilePage = "now";
  /** where the list was scrolled to when a profile opened (Back returns there) */
  private listScroll = 0;
  private equipment = new EquipmentView();

  constructor(private readonly host: PanelHost, private readonly sheet: Sheet) {
    this.gauges.remove();
    $("tankBack").addEventListener("click", () => this.show(null));
    // on a pet's profile the header is its name, with a pencil beside it to rename it
    $("tankRename").innerHTML = icon("pencil");
    $("tankRename").addEventListener("click", () => {
      const f = host.fishList().find((p) => p.id === this.pet);
      if (!f) return;
      confirmPopup("Rename Pet", `What should ${f.name} be called?`, "Save", (n) => {
        host.rename(f.id, n);
        this.render();
      }, f.name, false);
    });
    swipeBack($("tankBody"), () => this.pet !== null, (dx) => this.show(null, dx));
  }

  /** the sheet opens on one of its pages, or on My Habitats */
  open(page: TankTab | "Tanks") {
    this.pet = null;
    this.tanks = page === "Tanks";
    if (page !== "Tanks") this.tab = page;
    this.equipment = new EquipmentView();
    this.render();
    $("tankBody").scrollTop = 0;
  }
  get onTanks() {
    return this.tanks;
  }

  /** draw the page at once: the sheet is about to open, or the page to slide in */
  readonly render = () => {
    const { host, sheet } = this, props: PageProps = { host, sheet, changed: this.render };
    // a pet's profile: only while that pet is still in this tank (moved, sold or gone: back to the list)
    const f = this.pet === null ? undefined : host.fishList().find((x) => x.id === this.pet);
    if (!f) this.pet = null;
    const name = f ? "Pet" : this.tanks ? "Tanks" : this.tab;
    $("tankPanel").dataset.page = name; // (which gauges show, and how: styles.css)
    $("tankBack").classList.toggle("hidden", !f);
    $("tankRename").classList.toggle("hidden", !f);
    $("tankTitle").textContent = f ? f.name : this.tanks ? "My Habitats" : this.tab;
    const page = f
      ? <Profile host={host} f={f} page={this.profile} changed={this.render} shop={() => sheet.shop("food")} close={sheet.close} leave={() => this.show(null)} turn={(p) => {
          this.profile = p;
          this.render();
        }} />
      : this.tanks ? <Tanks {...props} />
      : this.tab === "Water" ? <Water {...props} gauges={this.gauges} />
      : this.tab === "Equipment" ? <Equipment host={host} view={this.equipment} changed={this.render} shop={() => sheet.shop("gear")} />
      : <Inhabitants {...props} gauges={this.gauges} open={(id) => this.show(id)} />;
    flushSync(() => this.root.render(<div key={f ? `pet${f.id}` : name}>{page}</div>));
  };

  /** Open a pet's profile at its top, sliding in from the right; or, with null, go back to the list where it was scrolled
   *  to, sliding in from the left (`from`: how far the profile was already dragged, px, so it carries on). */
  private show(id: number | null, from = 0) {
    const body = $("tankBody");
    if (id !== null) this.listScroll = body.scrollTop;
    const left = this.pet;
    this.pet = id;
    this.profile = "now";
    this.render();
    body.scrollTop = id === null ? this.listScroll : 0;
    if (id === null && left !== null) body.querySelector<HTMLElement>(`[data-pet="${left}"]`)?.focus({ preventScroll: true });
    const page = body.firstElementChild as HTMLElement;
    page.style.transition = "none";
    page.style.transform = `translateX(${(id !== null ? body.clientWidth : -body.clientWidth) + from}px)`;
    void page.offsetWidth;
    page.style.transition = "transform 0.4s var(--spring-smooth)";
    page.style.transform = "translateX(0)";
  }
}

/** a summary, then one card per pet (the ones that need you first), the ants and the cleanup crew */
function Inhabitants({ host, sheet, changed, gauges, open }: PageProps & { gauges: HTMLElement; open(id: number): void }) {
  const pets = host.fishList(), medicine = Math.trunc(Number(host.state.medicine)) || 0;
  const sorted = pets.map((f, i) => ({ f, rank: petStatus(f).rank, i })).sort((a, b) => a.rank - b.rank || a.i - b.i);
  const care = sorted.filter((p) => p.rank < 3 && p.rank !== 1).length;
  const crew = CREW_IDS.map((id) => ({ id, ...host.crew(id) })).filter((c) => c.count);
  return (
    <div>
      {pets.length ? (
        <>
          <div className="tw:mb-2.5 tw:flex tw:flex-wrap tw:gap-1.5">
            <Tag>{inhabitants(pets.length)}</Tag>
            {care ? <Tag tone="warn">{care} {care === 1 ? "Needs" : "Need"} Care</Tag> : <Tag tone="good">All Doing Well</Tag>}
            <Tag><Roll text={`Medicine: ${medicine}`} /></Tag>
          </div>
          <Live el={gauges} />
          {sorted.map(({ f }) => <PetCard key={f.id} host={host} f={f} open={() => open(f.id)} changed={changed} shop={() => sheet.shop("food")} />)}
        </>
      ) : !host.ants().id && <Empty title="No Inhabitants Yet">Open the Shop to bring one home!</Empty>}
      <Ants host={host} changed={changed} />
      {crew.length > 0 && (
        <Section title="Cleanup Crew">
          <Card>
            {crew.map(({ id, count, trouble }) => (
              <Row key={id} title={`${CREW[id].plural} · ${count}`} sub={trouble ? <span className="tw:text-warn">They {CREW_TROUBLE[trouble].is}. {CREW_TROUBLE[trouble].fix}</span> : "Cleaning up and breeding."}>
                <Button onClick={() => host.lookAtCrew(id)}>Look Closer</Button>
              </Row>
            ))}
          </Card>
        </Section>
      )}
    </div>
  );
}

function Ants({ host, changed }: { host: PanelHost; changed(): void }) {
  const { id, workers, food, health, trouble } = host.ants();
  if (!id) return null;
  const note = trouble ? `They ${ANT_TROUBLE[trouble].is}. ${ANT_TROUBLE[trouble].fix}` : food < 25 ? "They are running low on food." : null;
  return (
    <Section title="Ant Colony">
      <Card>
        <Row title={`${ANTS[id].name} · Queen and ${workers} ${workers === 1 ? "Worker" : "Workers"}`} sub={
          <>
            {ANTS[id].food} Stored {Math.round(food)}% · Health {Math.round(health)}%
            <span className={`tw:block ${note ? "tw:text-warn" : ""}`}>{note ?? "Digging, foraging and raising brood."}</span>
          </>
        } below={
          <Buttons>
            <Button wide onClick={() => {
              const why = host.feedAnts();
              host.toast(why ? why + "." : `${ANTS[id].food} put down for the ants.`);
              changed();
            }}>Feed</Button>
            <Button wide onClick={() => host.lookAtAnts()}>Look Closer</Button>
            <Button wide onClick={() => confirmPopup("Rehome the Ants?", `The ${ANTS[id].name.toLowerCase()} colony goes to a new home for good.`, "Rehome", () => {
              host.rehomeAnts();
              host.toast("The colony went to a new home.");
              changed();
            })}>Rehome</Button>
          </Buttons>
        } />
      </Card>
    </Section>
  );
}

/** the gauges and the Balance, then the filter and conditioner, then salt water */
function Water({ host, sheet, changed, gauges }: PageProps & { gauges: HTMLElement }) {
  const s = host.state, { filter } = host.envInfo();
  const owned = ["filter1", "filter2", "filter3"].some((g) => s.gear.includes(g) && gearFits(g));
  const conditioner = Math.trunc(Number(s.conditioner ?? 0)) || 0, act = (run: () => void) => () => {
    run();
    changed();
  };
  const dose = (n: number, use: () => void) => <Button onClick={n ? act(use) : () => sheet.shop("food")}>{n ? "Add" : "Buy"}</Button>;
  return (
    <div>
      <Live el={gauges} />
      <Live el={host.balanceCard} />
      <Section title="Water Care">
        <Card>
          {filter ? <Row title={`Filter Level ${filter}`} sub="Slows dirt buildup. Upgrade it in Shop → Gear." />
            : owned ? <Row title="Filter Is Off" sub="The water gets dirty fast, and there is room for fewer pets. Switch it on in Habitat → Equipment." />
            : <Row title="No Filter" sub="The water gets dirty fast. Buy a filter in Shop → Gear."><Button onClick={() => sheet.shop("gear")}>Buy</Button></Row>}
          <Row title={`Water Conditioner: ${conditioner}`} sub={(s.env.conditionerT ?? 0) > 0 ? "Working: dirt builds up slowly." : "+20% clean and slower dirt for 3 minutes."}>{dose(conditioner, () => host.useConditioner())}</Row>
        </Card>
      </Section>
      <Salt host={host} dose={dose} act={act} />
    </div>
  );
}

/** the salinity reading, salt mix, topping off and water changes (see config/water.ts) */
function Salt({ host, dose, act }: { host: PanelHost; dose(n: number, use: () => void): React.ReactNode; act(run: () => void): () => void }) {
  const si = host.saltInfo(), [lo, hi] = SG_RANGE.salt, mix = Math.trunc(Number(host.state.saltMix ?? 0)) || 0;
  const band = si.sg < 1.004 ? "Fresh water" : si.sg < lo ? "Low for a reef" : si.sg > hi ? "Too salty" : "Good for a reef";
  // the reading: a hydrometer gives it to the nearest step, a refractometer exactly
  const rough = (Math.round((si.sg - 1) / 0.002) * 0.002 + 1).toFixed(3);
  const off = si.water === "salt" && si.meter > 0 && (si.sg < lo || si.sg > hi);
  const fresh = host.fishList().some((f) => petWater(f.species) === "fresh");
  // salt water evaporates and leaves the salt behind: the level drops and the salinity creeps up until topped off
  const drop = Math.round(si.evap * EVAP_MAX * 100);
  const warn = (on: boolean, text: string) => (on ? <span className="tw:text-warn">{text}</span> : text);
  return (
    <Section title={si.water === "fresh" ? "Salt Water" : `Salinity · ${titleCase(WATER_NAMES[si.water])}`}>
      <Card>
        <Row title={si.meter === 2 ? `Salinity: SG ${sgText(si.sg)} · ${pptOf(si.sg).toFixed(1)} ppt` : si.meter === 1 ? `Salinity: SG About ${rough}` : "Salinity: No Meter"} sub={warn(off,
          si.meter === 2 ? `${band}. Reef target ${sgText(SG_TARGET)} (${sgText(lo)}–${sgText(hi)}).`
          : si.meter === 1 ? `${band}. A Refractometer reads it exactly.`
          : "Buy a Hydrometer in Shop → Gear to read how salty the water is.")} />
        <Row title={`Reef Salt Mix: ${mix}`} sub={si.water === "fresh"
          ? fresh ? "Turns the tank into a saltwater tank (6 doses). Not with freshwater pets in it!" : "Six doses turn this tank into a saltwater tank (SG 1.024) for reef pets and corals."
          : "Each dose raises the salinity by 0.004."}>{dose(mix, () => host.useSalt())}</Row>
        {si.dosing && (
          <Row title={drop ? `Water Level: ${drop}% Evaporated` : "Water Level: Full"} sub={warn(!si.ato && drop >= 8,
            si.ato ? "The Auto Top-Off keeps it full." : drop ? "Water evaporates but its salt stays: top off with fresh water to bring the salinity back down." : "Water evaporates and leaves its salt behind. A lid slows it; an Auto Top-Off refills it for you.")}>
            <Button disabled={si.ato || drop === 0} onClick={act(() => host.topOff())}>Top Off</Button>
          </Row>
        )}
        {si.dosing && (
          <Row title="Fresh Water Change" sub="Swaps half the water for fresh: halves the salinity. Too salty, or going back to fresh water.">
            <Button onClick={act(() => host.waterChange())}>Change</Button>
          </Row>
        )}
      </Card>
    </Section>
  );
}

const TANK_PICTURE = { tiny: "tankExtra", small: "tankS", medium: "tankM", large: "tankL" } as const;

/** every tank the player owns: go to one, rename or remove it, or hide it from friends */
function Tanks({ host, changed }: PageProps) {
  const s = host.state;
  const full = `Only the habitat you're looking at runs; the others count time away.`;
  return (
    <div>
      {s.tanks.map((t, i) => {
        const here = i === s.active;
        // the tank you're looking at is live: its pets and items are the running ones, not the saved copy
        const pets = here ? host.fishList().length : t.fish.filter((f) => !f.dead).length, items = roomFor(here ? s.items : t.items).used;
        const kind = here ? s.tank ?? "tiny" : t.tank, size = TANK_SIZES[kind], away = Math.max(0, Math.round((Date.now() - t.savedAt) / 60000));
        const rename = () => confirmPopup("Rename Habitat", "What should this habitat be called?", "Save", (n) => {
          host.renameTank(i, n);
          changed();
        }, t.name, false);
        // with more than one tank, any of them can be removed (typing its name to confirm); one with pets can't until they
        // are moved to another tank or sold
        const remove = () => {
          const n = host.tankPets(i);
          if (n > 0) {
            sound.nope();
            return host.toast(`${t.name} still has ${inhabitants(n)}: move ${n === 1 ? "it" : "them"} to another habitat or sell ${n === 1 ? "it" : "them"} first.`);
          }
          confirmPopup(`Remove ${t.name}?`, `It goes for good, with its plants, decor and gear. This can't be undone. Type the habitat's name to confirm.`, "Remove", () => {
            const err = host.removeTank(i);
            if (err) host.toast(err);
            else changed();
          }, undefined, true, t.name);
        };
        const share = () => {
          const hide = !t.hidden;
          sound.click();
          host.setTankHidden(i, hide);
          host.toast(hide ? `${t.name} is hidden from friends.` : `Friends can see ${t.name} again.`);
          changed();
        };
        const words = (
          <>
            <span className={`${STAGE} tw:h-20 tw:w-26 tw:rounded-[13px]`}><Pic id={kind} draw={(img) => showItem(img, host.renderer, TANK_PICTURE[kind])} /></span>
            <span className="tw:min-w-0 tw:flex-1">
              <span className="tw:block tw:truncate tw:text-[16px] tw:leading-tight tw:font-semibold">{t.name}</span>
              <span className="tw:mt-0.5 tw:block tw:text-[12.5px] tw:text-dim">{size.name} · {t.since ? agoText("Created", t.since) : "Yours from Early On"}</span>
              <Full label="Pets" n={pets} max={size.maxPets} />
              <Full label="Plants & Decor" n={items} max={size.maxItems} />
            </span>
          </>
        );
        return (
          <div key={i} className={`tw:mb-3 tw:rounded-[18px] tw:bg-card ${here ? "tw:inset-ring-[1.5px] tw:inset-ring-gold" : "tw:inset-ring tw:inset-ring-line"}`}>
            {here
              ? <div className="tw:flex tw:items-center tw:gap-3 tw:p-3">{words}</div>
              : <button type="button" aria-label={`Go to ${t.name}`} onClick={() => host.goToTank(i)} className="tw:flex tw:w-full tw:items-center tw:gap-3 tw:rounded-[18px] tw:p-3 tw:text-left tw:transition-colors tw:hover:bg-ink/6">{words}</button>}
            <div className="tw:flex tw:items-center tw:gap-1 tw:px-3 tw:pb-2">
              <span className="tw:flex-1 tw:text-[12.5px] tw:text-dim">{here ? <Tag tone="good"><Icon name="check" />You're Here</Tag> : away < 1 ? "Visited Just Now" : away < 60 ? `Visited ${away} Min Ago` : `Visited ${Math.floor(away / 60)} Hr Ago`}</span>
              {host.sync && <Small label={t.hidden ? "Hidden from Friends" : "Friends Can See It"} pressed={!t.hidden} press={share}><Icon name={t.hidden ? "eyeOff" : "look"} /></Small>}
              <Small label={`Rename ${t.name}`} press={rename}><Icon name="pencil" /></Small>
              {s.tanks.length > 1 && <Small label={`Remove ${t.name}`} press={remove}><Icon name="trash" /></Small>}
            </div>
          </div>
        );
      })}
      <span className="tw:block tw:px-1 tw:pb-2 tw:text-[13px] tw:leading-normal tw:text-dim">
        {s.tanks.length < MAX_TANKS ? `You have ${s.tanks.length} of ${MAX_TANKS} habitats. Get another one in Shop → Gear (Extra Habitat). ${full}` : `You have all ${MAX_TANKS} habitats. ${full}`}
      </span>
    </div>
  );
}

function Small({ label, pressed, press, children }: { label: string; pressed?: boolean; press(): void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} aria-pressed={pressed} onClick={press} className="tw:grid tw:size-11 tw:place-items-center tw:rounded-[13px] tw:text-[18px] tw:text-dim tw:transition-colors tw:hover:bg-ink/10 tw:hover:text-ink tw:pointer-fine:size-9">{children}</button>;
}

const Full = ({ label, n, max }: { label: string; n: number; max: number }) => (
  <span className="tw:mt-1 tw:flex tw:items-center tw:gap-2 tw:text-[12.5px]" title={`${n} of ${max} ${label}`}>
    <span className="tw:w-25 tw:text-dim">{label}</span>
    <Bar pct={(n / Math.max(1, max)) * 100} tone={n >= max ? "warn" : "good"} />
    <span className="tw:w-10 tw:text-right tw:font-semibold tw:tabular-nums">{n}/{max}</span>
  </span>
);
