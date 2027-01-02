// Collection: every inhabitant in the game (pets, ants, cleanup crew), found or not (opened from the Habitat menu). Species the player has had (bought,
// bred, gifted or the starters) show their picture; the rest are silhouettes. Sorted as the Shop sorts them (config/store.ts). Tap
// one for its page: what it is and needs, and every look it comes in that has been found. Made in React.
//
// What counts as found is the save's `journal` list (save.ts: noteJournal), filled in on every save from every tank.
import type { WebGLRenderer } from "three";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { sound } from "#audio";
import {
  BRANCHES, GROUP_OF as PET_GROUP, SPECIES, SPECIES_IDS, TANK_SIZES, WATER_NAMES, branchOf, breedText, classCounts, classOf, cmText, headings, lookParts, normalizeVariant, petHappyTank, petTitle, petWater, variantName, withLookPart,
  type BranchId, type ClassId, type SpeciesId,
} from "#config";
import { ANTS, type AntId } from "#config/ants";
import { COLONIES, COLONY_IDS, isColony, kindName, type ColonyId, type KindId } from "#config/colonies";
import { CREW, type CrewId } from "#config/crew";
import { journalEntry, type GameState } from "#save";
import { $, fmtMoney } from "#ui/hud";
import { CHEV_LEFT } from "#ui/panels";
import { roll } from "#ui/rolling";
import { slideIn, swipeBack } from "#ui/swipeTabs";
import { rangeText } from "#ui/temperature";
import { titleCase } from "#ui/text";
import { showAnt, showCrew, showFish, showSilhouette, showSmallOutline } from "#ui/thumbs";
import { Bar, Choice, Empty, Facts, Filters, Icon, Pic, STAGE, Section, Tag } from "./kit";
import { Lore } from "./pet";

export interface CollectionHost {
  state: GameState;
  renderer: WebGLRenderer;
  /** write the pets the player has now into the journal (and say which species are new) */
  note(): void;
}

type Filter = "all" | "found" | "missing";
type Water = "all" | "fresh" | "salt";

/** How hard a species is to come by: how rarely the store gets any in, then how dear it is. */
type Rarity = "common" | "uncommon" | "rare" | "legendary";
const RARITY: Record<Rarity, { name: string; color: string }> = {
  common: { name: "Common", color: "#4fb86f" }, uncommon: { name: "Uncommon", color: "#3f95e0" }, rare: { name: "Rare", color: "#9a74e0" }, legendary: { name: "Very Rare", color: "#e0a020" },
};
function rarityOf(id: KindId): Rarity {
  if (isColony(id)) return COLONIES[id].price >= 1500 ? "uncommon" : "common";
  const sp = SPECIES[id];
  if (sp.rare !== undefined) return sp.rare < 0.35 ? "legendary" : sp.rare < 0.6 ? "rare" : "uncommon";
  return sp.price >= 1500 ? "uncommon" : "common";
}
/** every inhabitant there is, the group each is listed in, and the water it lives by */
const ALL: readonly KindId[] = [...SPECIES_IDS, ...COLONY_IDS];
const groupOf = (id: KindId) => (isColony(id) ? COLONIES[id].group : PET_GROUP[id]);
const isSalt = (id: KindId) => !isColony(id) && petWater(id) === "salt";
const Dot = ({ id }: { id: KindId }) => <span style={{ background: RARITY[rarityOf(id)].color }} className="tw:block tw:size-2.5 tw:rounded-full" />;

/** what the journal knows: the looks found for each species, in the order they were found */
function found(s: GameState): Map<KindId, string[]> {
  const out = new Map<KindId, string[]>();
  for (const key of s.journal ?? []) {
    const e = journalEntry(key);
    if (!e) continue;
    const v = isColony(e.species) ? e.variant : normalizeVariant(e.species, e.variant), list = out.get(e.species) ?? [];
    if (!list.includes(v)) list.push(v);
    out.set(e.species, list);
  }
  return out;
}

/** every look a species comes in, when it is a short list (bettas, guppies and crayfish are built from parts: null) */
const lookList = (id: KindId): string[] | null => (isColony(id) ? COLONIES[id].looks.map((l) => l.id) : SPECIES[id].look ? null : SPECIES[id].variants.map((v) => v.id));

/** Every option of each part of a species' look (tail, pattern, color…). Options can depend on another part (a betta's
 *  colors on its pattern), so each option of each part is tried once and what it offers is gathered. */
function allParts(id: SpeciesId) {
  const base = normalizeVariant(id, undefined);
  const parts = new Map<string, { label: string; options: Map<string, string> }>();
  const gather = (v: string) => {
    for (const p of lookParts(id, v)) {
      const e = parts.get(p.key) ?? { label: p.label, options: new Map() };
      for (const o of p.options) e.options.set(o.id, o.name);
      parts.set(p.key, e);
    }
  };
  gather(base);
  for (const p of lookParts(id, base)) for (const o of p.options) gather(withLookPart(id, base, p.key, o.id));
  return parts;
}

export class Collection {
  private readonly body = $("journalBody");
  private readonly root = createRoot(this.body);
  private filter: Filter = "all";
  private water: Water = "all";
  private branch: BranchId = "vertebrates";
  private cls: ClassId | "all" = "all";
  /** the species whose page shows, or null for the list */
  private species: KindId | null = null;
  private tab: "about" | "looks" = "about";
  /** the look shown big on a species page */
  private pick: string | null = null;
  private listScroll = 0;

  constructor(private readonly host: CollectionHost) {
    $("journalBack").innerHTML = CHEV_LEFT;
    $("journalBack").addEventListener("click", () => this.show(null)); // (only on a species page)
    swipeBack(this.body, () => this.species !== null, (dx) => this.show(null, dx));
  }

  /** the sheet opened: back to the list, with the pets the player has now written in */
  opened() {
    this.host.note();
    this.species = null;
    this.render();
    this.body.scrollTop = 0;
  }

  /** open a species' page, or go back to the list with null */
  private show(id: KindId | null, from = 0) {
    const left = this.species;
    if (id !== null) {
      this.listScroll = this.body.scrollTop;
      this.tab = "about";
      this.pick = null;
    }
    this.species = id;
    this.render();
    this.body.scrollTop = id === null ? this.listScroll : 0;
    if (id === null) this.body.querySelector<HTMLElement>(`[data-found="${left}"]`)?.focus({ preventScroll: true });
    slideIn(this.body, id !== null, from);
  }

  /** something was picked on the page */
  private set(run: () => void) {
    sound.click();
    run();
    this.render();
  }

  private render() {
    const have = found(this.host.state), id = this.species;
    $("journalBack").classList.toggle("hidden", id === null);
    $("journalBack").setAttribute("aria-label", "Back to All Species");
    $("journalTitle").textContent = id ? kindName(id) : "Collection";
    roll($("journalCount"), `${have.size} / ${ALL.length}`);
    flushSync(() => this.root.render(<div key={id ?? "list"}>{id ? this.page(id, have.get(id) ?? []) : this.list(have)}</div>));
  }

  /** a species in a look you have had, or its outline */
  private picture(id: KindId, look: string | undefined, has: boolean, big = false) {
    const { renderer } = this.host;
    if (isColony(id)) {
      const which = (look ?? COLONIES[id].looks[0].id) as AntId | CrewId;
      return <Pic id={`${which}:${has}`} draw={(img) => (!has ? showSmallOutline(img, renderer, which, big) : which in ANTS ? showAnt(img, renderer, which as AntId, big) : showCrew(img, renderer, which as CrewId, big))} />;
    }
    return <Pic id={`${id}:${look}:${has}`} draw={(img) => (has ? showFish(img, renderer, id, look, big) : showSilhouette(img, renderer, id, look, big))} />;
  }

  // ------------------------------------------------------------------ the list
  private list(have: Map<KindId, string[]>) {
    const looks = [...have.values()].reduce((n, l) => n + l.length, 0);
    const here = ALL.filter((id) => branchOf(groupOf(id)) === this.branch && (this.water === "all" || isSalt(id) === (this.water === "salt")));
    const classes = classCounts(this.branch, here.map(groupOf));
    if (!classes.some((c) => c.id === this.cls)) this.cls = "all"; // (none of it in this water)
    const shown = here.filter((id) => this.cls === "all" || classOf(groupOf(id)) === this.cls);
    const groups = headings(shown.map(groupOf)).map((h) => {
      const all = shown.filter((id) => h.has(groupOf(id)));
      return { ...h, all, ids: all.filter((id) => this.filter === "all" || (this.filter === "found") === have.has(id)) };
    }).filter((g) => g.ids.length);
    return (
      <>
        <span className="tw:mt-1 tw:mb-3 tw:flex tw:items-center tw:gap-3 tw:px-1 tw:text-[13px] tw:font-semibold">
          {have.size} Found<Bar pct={(have.size / ALL.length) * 100} /><span className="tw:text-dim">{looks} {looks === 1 ? "Look" : "Looks"}</span>
        </span>
        <div className="tw:mb-4 tw:grid tw:gap-2">
          <Choice wide label="Animals" options={BRANCHES.map((b) => [b.id, b.name] as const)} value={this.branch} pick={(v) => this.set(() => {
            this.branch = v;
            this.cls = "all";
          })} />
          {classes.length > 1 && <Filters label="Class" options={[["all", "All", here.length] as const, ...classes.map((c) => [c.id, c.name, c.n] as const)]} value={this.cls} pick={(c) => this.set(() => (this.cls = c))} />}
          <Choice wide label="Water" options={[["all", "All"], ["fresh", "Freshwater"], ["salt", "Saltwater"]]} value={this.water} pick={(v) => this.set(() => (this.water = v))} />
          <Choice wide label="Show" options={[["all", "All"], ["found", "Found"], ["missing", "Missing"]]} value={this.filter} pick={(v) => this.set(() => (this.filter = v))} />
        </div>
        {groups.map((g) => (
          <Section key={g.id} title={g.name} count={`${g.all.filter((id) => have.has(id)).length} / ${g.all.length}`}>
            <div className="tw:grid tw:grid-cols-[repeat(auto-fill,minmax(76px,1fr))] tw:gap-2">
              {g.ids.map((id) => {
                const has = have.get(id), rarity = RARITY[rarityOf(id)].name;
                return (
                  <button key={id} type="button" data-found={has ? id : undefined} aria-label={`${has ? kindName(id) : "Not Found Yet"}, ${rarity}`} data-tip={has ? kindName(id) : `${rarity}: Not Found Yet`} onClick={() => {
                    sound.click();
                    this.show(id);
                  }} className={`tw:relative tw:rounded-[15px] tw:p-1 tw:inset-ring tw:transition-colors tw:hover:bg-ink/12 ${has ? "tw:bg-card tw:inset-ring-line" : "tw:inset-ring-ink/8"}`}>
                    <span className={`tw:block tw:aspect-4/3 tw:overflow-hidden tw:rounded-[11px] ${has ? "tw:bg-(image:--water)" : "tw:opacity-50"}`}>{this.picture(id, has?.[0], !!has)}</span>
                    <span className="tw:absolute tw:right-2 tw:bottom-2"><Dot id={id} /></span>
                  </button>
                );
              })}
            </div>
          </Section>
        ))}
        {!shown.length && <Empty title={`None in ${this.water === "salt" ? "Saltwater" : "Freshwater"}`}>All of these live in {this.water === "salt" ? "freshwater" : "saltwater"}.</Empty>}
        {shown.length > 0 && !groups.length && (this.filter === "found" ? <Empty title="Nothing Found Yet">Every animal you get is written in here.</Empty> : <Empty title="All Found">You've found every species here!</Empty>)}
      </>
    );
  }

  // ------------------------------------------------------------------ one species
  private page(id: KindId, looks: string[]) {
    const got = looks.length > 0, all = lookList(id);
    const pick = this.pick && looks.includes(this.pick) ? this.pick : looks[0];
    const title = !got ? kindName(id) : isColony(id) ? (id === "isopod" ? CREW[pick as CrewId].plural : kindName(id)) : SPECIES[id].look || SPECIES[id].variants.length > 1 ? petTitle(id, pick) : SPECIES[id].name;
    return (
      <>
        <div className="tw:mb-3 tw:overflow-hidden tw:rounded-[18px] tw:bg-card tw:inset-ring tw:inset-ring-line">
          <span className={`${STAGE} tw:h-40 tw:low:h-28`}>
            <span className={`tw:block tw:size-full ${got ? "" : "tw:opacity-50"}`}>{this.picture(id, pick, got, true)}</span>
            {!got && <span className="tw:absolute tw:top-2 tw:left-2 tw:rounded-full tw:bg-night/75 tw:px-2.5 tw:py-1.5 tw:text-[11.5px] tw:leading-none tw:font-semibold">Not Found Yet</span>}
          </span>
          <span className="tw:flex tw:items-center tw:gap-3 tw:p-3">
            <span className="tw:min-w-0 tw:flex-1">
              <span className="tw:block tw:text-[17px] tw:leading-tight tw:font-semibold">{title}</span>
              <i className="tw:text-[12.5px] tw:text-dim">{(isColony(id) ? COLONIES[id] : SPECIES[id]).scientific}</i>
            </span>
            <Tag><Dot id={id} />{RARITY[rarityOf(id)].name}</Tag>
          </span>
        </div>
        <div className="tw:mb-3 tw:flex">
          <Choice wide label="Page" value={this.tab} pick={(v) => this.set(() => (this.tab = v))} options={[["about", "About"], ["looks", `Looks · ${looks.length}${all ? ` / ${all.length}` : ""}`]]} />
        </div>
        {this.tab === "about" ? (isColony(id) ? <AboutColony id={id} /> : <About id={id} />) : this.looks(id, looks, all, pick)}
      </>
    );
  }

  private looks(id: KindId, looks: string[], all: string[] | null, pick: string | undefined) {
    const left = all?.filter((v) => !looks.includes(v)) ?? [];
    const seen = (key: string, option: string) => !isColony(id) && looks.some((v) => lookParts(id, v).some((p) => p.key === key && p.value === option));
    const tiles = (list: string[], has: boolean) => (
      <div className="tw:grid tw:grid-cols-[repeat(auto-fill,minmax(84px,1fr))] tw:gap-2">
        {list.map((v) => (
          <button key={v} type="button" disabled={!has} aria-pressed={has ? v === pick : undefined} aria-label={has ? undefined : "Not Found Yet"} onClick={() => this.set(() => (this.pick = v))} className={`tw:rounded-[15px] tw:p-1 tw:pb-2 tw:text-center tw:text-[12px] tw:leading-tight tw:font-semibold tw:wrap-anywhere tw:inset-ring tw:disabled:cursor-default ${v === pick ? "tw:bg-gold/14 tw:inset-ring-gold" : "tw:bg-card tw:inset-ring-line"}`}>
            <span className={`tw:mb-1 tw:block tw:aspect-4/3 tw:overflow-hidden tw:rounded-[11px] ${has ? "tw:bg-(image:--water)" : "tw:opacity-50"}`}>{this.picture(id, v, has)}</span>
            {!has ? "?" : isColony(id) ? COLONIES[id].looks.find((l) => l.id === v)!.name : variantName(id, v)}
          </button>
        ))}
      </div>
    );
    return (
      <>
        {/* in the order you found them (tap one to show it big at the top) */}
        <Section title="Found" count={looks.length + (all ? ` / ${all.length}` : "")}>
          {looks.length ? tiles(looks, true) : <Empty title="None Found Yet">Get one from the Shop, or from a friend.</Empty>}
        </Section>
        {left.length > 0 && (
          <Section title="Still to Find" count={left.length}>
            {tiles(left, false)}
            <span className="tw:mt-2 tw:block tw:px-1 tw:text-[13px] tw:leading-snug tw:text-dim">{isColony(id) ? "These are sold at the Shop." : "These come in at the Shop now and then, or are bred in your habitats."}</span>
          </Section>
        )}
        {/* looks built from parts: how many of each part's options have turned up */}
        {!all && !isColony(id) && [...allParts(id)].map(([key, part]) => {
          const options = [...part.options].map(([o, name]) => ({ name, on: seen(key, o) }));
          return (
            <Section key={key} title={part.label} count={`${options.filter((o) => o.on).length} / ${options.length}`}>
              <div className="tw:flex tw:flex-wrap tw:gap-1.5">
                {options.map((o) => <span key={o.name} className={`tw:inline-flex tw:items-center tw:gap-1 tw:rounded-full tw:px-3 tw:py-1.5 tw:text-[12.5px] tw:font-medium ${o.on ? "tw:bg-moss/16 tw:text-leaf" : "tw:text-dim tw:outline-1 tw:-outline-offset-1 tw:outline-dashed tw:outline-ink/20"}`}>{o.on && <Icon name="check" />}{o.name}</span>)}
              </div>
            </Section>
          );
        })}
      </>
    );
  }
}

function About({ id }: { id: SpeciesId }) {
  const sp = SPECIES[id];
  return (
    <>
      <div className="tw:mb-4"><Lore id={id} /></div>
      <Section title="Keeping It">
        <Facts items={[
          ["At the Shop", `From $${fmtMoney(sp.price)}`],
          ["Temperature", rangeText(sp.tempMin, sp.tempMax)],
          ["Tank", `${TANK_SIZES[petHappyTank(id)].gallons} gal+`],
          ["Water", titleCase(WATER_NAMES[petWater(id)])],
          ...(sp.schooling ? [["Company", "Lives in a Group", "Keep a few together."] as const] : []),
          ...(sp.diet ? [["Diet", sp.diet === "flake" ? "Only Flakes" : "Only Pellets"] as const] : []),
        ]} />
      </Section>
      <Section title="Breeding"><span className="tw:block tw:px-1 tw:text-[14px] tw:leading-normal">{breedText(id)}</span></Section>
    </>
  );
}

/** ants and the cleanup crew: the same page, with what a colony needs */
function AboutColony({ id }: { id: ColonyId }) {
  const c = COLONIES[id], ant = id === "harvester" || id === "garden" ? ANTS[id] : null, crew = ant ? null : CREW[id as CrewId];
  return (
    <>
      <span className="tw:mb-4 tw:block tw:px-1 tw:text-[14px] tw:leading-normal">{c.blurb}</span>
      <Section title="Keeping It">
        <Facts items={[
          ["At the Shop", `From $${fmtMoney(c.price)}`],
          ["Lives", "On Land", ant ? "With soil or sand to dig in." : "Where it is damp."],
          ["Air", `${(ant ?? crew)!.humidity}% Humid or More`],
          ...(ant ? [["Size", `Queen ${cmText(ant.queen)}`, `Workers ${cmText(ant.worker)}.`], ["Company", ant.peaceful ? "Peaceful" : "Lives Alone"], ["Diet", ant.food]] as const
            : [["Size", cmText(crew!.cm)], ["Diet", "Waste and Dead Leaves"]] as const),
        ]} />
      </Section>
      <Section title="Breeding"><span className="tw:block tw:px-1 tw:text-[14px] tw:leading-normal">{
        ant ? `The queen raises new workers by herself while the colony is fed and healthy, up to ${ant.max} of them.`
          : `They breed by themselves while there is damp land and something to eat.${id === "isopod" ? " Colors kept together have blue babies over time." : ""}`
      }</span></Section>
    </>
  );
}
