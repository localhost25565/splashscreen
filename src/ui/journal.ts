// Collection: every species in the game, found or not (opened from the button at the bottom of Tank → Inhabitants). Species the player has had (bought, bred, gifted or the
// starters) show their picture; the rest are sand-colored silhouettes. Tap one for its page: what it is and needs, and
// every look it comes in that has been found.
//
// What counts as found is the save's `journal` list (save.ts: noteJournal), filled in on every save from every tank.
import type { WebGLRenderer } from "three";
import {
  SPECIES,
  SPECIES_IDS,
  STORE_SECTIONS,
  TANK_SIZES,
  WATER_NAMES,
  breedText,
  lookParts,
  normalizeVariant,
  petHappyTank,
  petTitle,
  petWater,
  sectionOf,
  variantName,
  withLookPart,
  type SpeciesId,
} from "#config";
import { journalEntry, type GameState } from "#save";
import { fmtMoney } from "./hud";
import { fishThumb, showThumb, silhouetteThumb } from "./thumbs";
import { icon, iconText } from "./icons";
import { roll } from "./rolling";
import { titleCase } from "./text";
import { swipeBack } from "./swipeTabs";
import { CHEV_LEFT } from "./panels";
import { sound } from "#audio";

export interface JournalHost {
  state: GameState;
  renderer: WebGLRenderer;
  /** write the pets the player has now into the journal (and say which species are new) */
  note(): void;
  /** leave the list: back to where the Collection was opened from (Tank → Inhabitants) */
  back(): void;
}

type Filter = "all" | "found" | "missing";
const FILTERS: [Filter, string][] = [["all", "All"], ["found", "Found"], ["missing", "Missing"]];

/** How hard a species is to come by: how rarely the store gets any in, then how dear it is. */
export type Rarity = "common" | "uncommon" | "rare" | "legendary";
const RARITY_NAME: Record<Rarity, string> = { common: "Common", uncommon: "Uncommon", rare: "Rare", legendary: "Very Rare" };
export function rarityOf(id: SpeciesId): Rarity {
  const sp = SPECIES[id];
  if (sp.rare !== undefined) return sp.rare < 0.35 ? "legendary" : sp.rare < 0.6 ? "rare" : "uncommon";
  return sp.price >= 1500 ? "uncommon" : "common";
}

/** what the journal knows: the looks found for each species, in the order they were found */
function found(s: GameState): Map<SpeciesId, string[]> {
  const out = new Map<SpeciesId, string[]>();
  for (const key of s.journal ?? []) {
    const e = journalEntry(key);
    if (!e) continue;
    const v = normalizeVariant(e.species, e.variant);
    const list = out.get(e.species) ?? [];
    if (!list.includes(v)) list.push(v);
    out.set(e.species, list);
  }
  return out;
}

/** every look a species comes in, when it is a short list (bettas, guppies and crayfish are built from parts: null) */
function lookList(id: SpeciesId): string[] | null {
  const sp = SPECIES[id];
  if (sp.look) return null;
  return sp.variants.map((v) => v.id);
}

/**
 * Every option of each part of a species' look (tail, pattern, color…). Options can depend on another part (a betta's
 * colors on its pattern), so each option of each part is tried once and what it offers is gathered.
 */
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

/** a picture still to draw: its <img>, and the drawing */
interface PicJob {
  img: HTMLImageElement;
  run: () => void;
}

export class Journal {
  private filter: Filter = "all";
  /** the species whose page shows, or null for the list */
  private species: SpeciesId | null = null;
  private tab: "about" | "looks" = "about";
  /** the look shown big on a species page */
  private pick: string | null = null;
  private listScroll = 0;
  /** bumped on every render, so pictures still being drawn for an old page stop */
  private gen = 0;
  private body = document.getElementById("journalBody")!;

  constructor(private host: JournalHost) {
    const back = document.getElementById("journalBack")!;
    back.innerHTML = CHEV_LEFT;
    // on a species page: back to the list; on the list: back to Tank → Inhabitants
    back.addEventListener("click", () => (this.species === null ? this.host.back() : this.show(null)));
    swipeBack(this.body, () => this.species !== null, (dx) => this.show(null, dx));
  }

  /** the sheet opened: back to the list, with the pets the player has now written in */
  opened() {
    this.host.note();
    this.species = null;
    this.render();
    this.body.scrollTop = 0;
  }

  /** open a species' page (sliding in from the right), or go back to the list with null (from the left) */
  private show(id: SpeciesId | null, from = 0) {
    if (id !== null) {
      this.listScroll = this.body.scrollTop;
      this.tab = "about";
      this.pick = null;
    }
    this.species = id;
    this.render();
    this.body.scrollTop = id === null ? this.listScroll : 0;
    const page = this.body.firstElementChild as HTMLElement | null;
    if (!page) return;
    page.style.transition = "none";
    page.style.transform = `translateX(${(id === null ? -this.body.clientWidth : this.body.clientWidth) + from}px)`;
    void page.offsetWidth;
    page.style.transition = "transform 0.4s var(--spring-smooth)";
    page.style.transform = "translateX(0)";
  }

  render() {
    const gen = ++this.gen;
    const have = found(this.host.state);
    const page = document.createElement("div");
    page.className = "jr-page";
    document.getElementById("journalPanel")!.classList.toggle("list", this.species === null);
    document.getElementById("journalBack")!.setAttribute("aria-label", this.species === null ? "Back to Inhabitants" : "Back to All Species");
    roll(document.getElementById("journalCount")!, `${have.size} / ${SPECIES_IDS.length}`);
    if (this.species) this.speciesPage(page, this.species, have.get(this.species) ?? [], gen);
    else this.listPage(page, have, gen);
    const y = this.body.scrollTop;
    this.body.replaceChildren(page);
    this.body.scrollTop = y;
  }

  /**
   * Draw pictures a few at a time, so opening the journal never stalls the game (each is built from its 3D model):
   * the tiles in view first (looked at again each frame, as the list scrolls), then the rest.
   */
  private draw(jobs: PicJob[], gen: number) {
    const step = () => {
      if (gen !== this.gen) return;
      const view = this.body.getBoundingClientRect();
      const inView = (j: PicJob) => {
        const r = j.img.getBoundingClientRect();
        return r.height > 0 && r.bottom > view.top && r.top < view.bottom;
      };
      // (one look at the layout per frame: the order holds while this frame's pictures are drawn)
      const order = [...jobs.filter(inView), ...jobs.filter((j) => !inView(j))];
      const t0 = performance.now();
      let done = 0;
      while (done < order.length && performance.now() - t0 < 12) order[done++].run();
      jobs = order.slice(done);
      if (jobs.length) requestAnimationFrame(step);
    };
    step();
  }

  // ------------------------------------------------------------------ the list
  private listPage(page: HTMLElement, have: Map<SpeciesId, string[]>, gen: number) {
    const looks = [...have.values()].reduce((n, l) => n + l.length, 0);
    const pct = Math.round((have.size / SPECIES_IDS.length) * 100);
    const sum = document.createElement("section");
    sum.className = "jr-summary";
    sum.innerHTML = `<div class="jr-sum-top"><b></b><small></small></div><div class="jr-bar"><i style="width:${pct}%"></i></div>`;
    sum.querySelector("b")!.textContent = `${have.size} of ${SPECIES_IDS.length} Species Found`;
    sum.querySelector("small")!.textContent = `${looks} ${looks === 1 ? "Look" : "Looks"}`;
    page.appendChild(sum);

    const seg = document.createElement("div");
    seg.className = "seg jr-filter";
    for (const [f, label] of FILTERS) {
      const b = document.createElement("button");
      b.textContent = label;
      b.classList.toggle("on", f === this.filter);
      b.addEventListener("click", () => {
        if (this.filter === f) return;
        sound.click();
        this.filter = f;
        this.render();
      });
      seg.appendChild(b);
    }
    page.appendChild(seg);

    const jobs: PicJob[] = [];
    let shown = 0;
    for (const sec of STORE_SECTIONS) {
      const all = SPECIES_IDS.filter((id) => sectionOf(id) === sec.id);
      const ids = all.filter((id) => this.filter === "all" || (this.filter === "found") === have.has(id));
      if (!ids.length) continue;
      shown += ids.length;
      const head = document.createElement("h3");
      head.className = "jr-sec";
      head.innerHTML = `<span></span><small></small>`;
      head.querySelector("span")!.textContent = sec.name;
      head.querySelector("small")!.textContent = `${all.filter((id) => have.has(id)).length} / ${all.length}`;
      page.appendChild(head);
      const grid = document.createElement("div");
      grid.className = "jr-grid";
      for (const id of ids) {
        const looks = have.get(id);
        const tile = document.createElement("button");
        tile.className = "jr-tile" + (looks ? "" : " missing");
        tile.setAttribute("aria-label", looks ? SPECIES[id].name : "Not Found Yet");
        tile.innerHTML = `<img alt=""><i class="jr-dot ${rarityOf(id)}" title="${RARITY_NAME[rarityOf(id)]}"></i>`;
        const img = tile.querySelector("img")!;
        jobs.push({ img, run: () => showThumb(img, looks ? fishThumb(this.host.renderer, id, looks[0]) : silhouetteThumb(this.host.renderer, id)) });
        tile.addEventListener("click", () => {
          sound.click();
          this.show(id);
        });
        grid.appendChild(tile);
      }
      page.appendChild(grid);
    }
    if (!shown) {
      const p = document.createElement("p");
      p.className = "pets-empty";
      p.textContent = this.filter === "found" ? "Nothing found yet: every pet you get is written in here." : "You've found every species!";
      page.appendChild(p);
    }
    this.draw(jobs, gen);
  }

  // ------------------------------------------------------------------ one species
  private speciesPage(page: HTMLElement, id: SpeciesId, looks: string[], gen: number) {
    const sp = SPECIES[id];
    const got = looks.length > 0;
    const pick = this.pick && looks.includes(this.pick) ? this.pick : looks[0];
    const r = rarityOf(id);
    page.classList.add("pet-profile");

    const hero = document.createElement("section");
    hero.className = "pp-hero jr-hero";
    hero.innerHTML = `
        <div class="pp-pic${got ? "" : " missing"}"><div class="pp-tags"></div><img alt=""></div>
        <div class="pp-id">
          <b class="jr-title"></b>
          <small class="pet-sp"></small>
          <i class="sci"></i>
          <span class="jr-rarity ${r}"></span>
        </div>`;
    const img = hero.querySelector("img")!;
    showThumb(img, got ? fishThumb(this.host.renderer, id, pick, true) : silhouetteThumb(this.host.renderer, id, undefined, true));
    const tags = hero.querySelector(".pp-tags")!;
    const pw = petWater(id);
    for (const t of [titleCase(WATER_NAMES[pw]), got ? "" : "Not Found Yet"]) {
      if (!t) continue;
      const c = document.createElement("span");
      c.textContent = t;
      tags.appendChild(c);
    }
    hero.querySelector(".jr-title")!.textContent = sp.name;
    hero.querySelector(".pet-sp")!.textContent = got && (sp.look || sp.variants.length > 1) ? petTitle(id, pick) : "";
    hero.querySelector(".sci")!.textContent = sp.scientific;
    hero.querySelector(".jr-rarity")!.textContent = RARITY_NAME[r];
    page.appendChild(hero);

    const list = lookList(id);
    const total = list?.length;
    const seg = document.createElement("div");
    seg.className = "seg jr-tabs";
    for (const [t, label] of [["about", "About"], ["looks", `Looks · ${looks.length}${total ? ` / ${total}` : ""}`]] as const) {
      const b = document.createElement("button");
      b.textContent = label;
      b.classList.toggle("on", t === this.tab);
      b.addEventListener("click", () => {
        if (this.tab === t) return;
        sound.click();
        this.tab = t;
        this.render();
      });
      seg.appendChild(b);
    }
    page.appendChild(seg);

    if (this.tab === "about") this.about(page, id);
    else this.looks(page, id, looks, pick, gen);
  }

  private about(page: HTMLElement, id: SpeciesId) {
    const sp = SPECIES[id];
    const card = section("info", "About");
    card.insertAdjacentHTML("beforeend", `<blockquote class="pp-lore"></blockquote><p class="pp-needs"></p>`);
    card.querySelector(".pp-lore")!.textContent = sp.lore;
    card.querySelector(".pp-needs")!.textContent = "Needs: " + sp.needs;
    page.appendChild(card);

    const facts = section("aquarium", "Keeping It");
    const fact = (ic: Parameters<typeof icon>[0], text: string) => {
      const p = document.createElement("p");
      p.className = "temp-need";
      p.innerHTML = iconText(ic, text);
      facts.appendChild(p);
    };
    const shelf = STORE_SECTIONS.find((s) => s.id === sectionOf(id))!.name;
    fact("shop", `On the ${shelf} shelf in the Pet Store, from $${fmtMoney(sp.price)}.`);
    fact("temp", `Likes ${sp.tempMin}–${sp.tempMax}°C.`);
    fact("aquarium", `Happy in a ${TANK_SIZES[petHappyTank(id)].gallons} gal tank or bigger.`);
    fact("salt", `Lives in ${WATER_NAMES[petWater(id)]}.`);
    if (sp.schooling) fact("fish", "Lives in a group: keep a few together.");
    if (sp.diet) fact(sp.diet === "flake" ? "flake" : "pellet", `Eats only ${sp.diet === "flake" ? "flakes" : "pellets"}.`);
    fact("heart", breedText(id));
    page.appendChild(facts);
  }

  private looks(page: HTMLElement, id: SpeciesId, looks: string[], pick: string | undefined, gen: number) {
    const jobs: PicJob[] = [];
    const list = lookList(id);
    const tile = (v: string, has: boolean) => {
      const t = document.createElement("button");
      t.className = "jr-look" + (has ? "" : " missing") + (v === pick ? " on" : "");
      t.innerHTML = `<img alt=""><span></span>`;
      t.querySelector("span")!.textContent = has ? variantName(id, v) : "?";
      const img = t.querySelector("img")!;
      jobs.push({ img, run: () => showThumb(img, has ? fishThumb(this.host.renderer, id, v) : silhouetteThumb(this.host.renderer, id, v)) });
      if (has) {
        t.setAttribute("aria-pressed", String(v === pick));
        t.addEventListener("click", () => {
          sound.click();
          this.pick = v;
          this.render();
        });
      } else {
        t.disabled = true;
        t.setAttribute("aria-label", "Not Found Yet");
      }
      return t;
    };
    const grid = (vs: string[], has: boolean) => {
      const g = document.createElement("div");
      g.className = "jr-looks";
      for (const v of vs) g.appendChild(tile(v, has));
      return g;
    };

    // the looks you have found, in the order you found them (tap one to show it big at the top)
    const mine = section("check", `Found · ${looks.length}${list ? ` / ${list.length}` : ""}`);
    if (looks.length) {
      const note = document.createElement("p");
      note.className = "pp-needs";
      note.textContent = "Every look you've had, bought, bred or gifted. Tap one to see it up top.";
      mine.appendChild(note);
      mine.appendChild(grid(looks, true));
    } else {
      const note = document.createElement("p");
      note.className = "pp-needs";
      note.textContent = "None found yet. Get one from the Pet Store, or from a friend.";
      mine.appendChild(note);
    }
    page.appendChild(mine);

    // a short list: the looks still missing, as silhouettes
    const left = list?.filter((v) => !looks.includes(v)) ?? [];
    if (left.length) {
      const c = section("sparkle", `Still to Find · ${left.length}`);
      const note = document.createElement("p");
      note.className = "pp-needs";
      note.textContent = "These come in at the Pet Store now and then, or are bred in your tanks.";
      c.appendChild(note);
      c.appendChild(grid(left, false));
      page.appendChild(c);
    }

    // looks built from parts: how many of each part's options have turned up
    if (!list) {
      const seen = new Map<string, Set<string>>();
      for (const v of looks) for (const p of lookParts(id, v)) (seen.get(p.key) ?? seen.set(p.key, new Set()).get(p.key)!).add(p.value);
      for (const [key, part] of allParts(id)) {
        const got = seen.get(key) ?? new Set();
        const c = section("sparkle", `${part.label} · ${[...part.options.keys()].filter((o) => got.has(o)).length} / ${part.options.size}`);
        const chips = document.createElement("div");
        chips.className = "jr-chips";
        for (const [o, name] of part.options) {
          const chip = document.createElement("span");
          chip.className = "jr-chip" + (got.has(o) ? " on" : "");
          chip.innerHTML = got.has(o) ? iconText("check", name) : "";
          if (!got.has(o)) chip.textContent = name;
          chips.appendChild(chip);
        }
        c.appendChild(chips);
        page.appendChild(c);
      }
    }
    this.draw(jobs, gen);
  }
}

/** a titled card on a species page (the same cards as a pet's profile) */
function section(ic: Parameters<typeof icon>[0], title: string) {
  const g = document.createElement("section");
  g.className = "tgroup pp-card";
  g.innerHTML = `<h4>${iconText(ic, title)}</h4>`;
  return g;
}

/** "fresh water" → "Fresh water" */
