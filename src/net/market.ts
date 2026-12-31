// The Market: pets for sale to any player. The server holds a copy of a listed pet, and that copy is what a buyer gets; the
// pet itself stays in the seller's tank, seen but locked (systems/listed.ts), until it is sold, taken off sale, or a week
// has passed. Listing, buying and taking off sale all need the server's answer. A sale made while the seller is offline is
// applied at their next check-in.
//
// As with offers (net/multiplayer.ts), each game applies each step to its own save exactly once, noted in `mpDone`:
//   list:<id>:<pet>:<species>  seller: this pet is locked. Noted before the server is asked, and kept until the server
//                              says what became of the listing
//   sold:<id>                  seller: the pet left and its price was paid
//   relist:<pet>:<species>:<t> seller: it came off sale unsold, and can't be listed again before game time t
//   buy:<id>:<cents>           buyer: the price was taken out when Buy was tapped (and what to give back if it fails)
//   got:<id>                   buyer: the pet arrived
// When an answer went missing, the server is asked again at the next check-in, in a way that settles it for good:
//   - a `list:` the server doesn't report is taken off sale. The server notes that even for a listing it never got, so a
//     request that is still on its way can't open it afterward. Its answer (sold, off sale) then decides.
//   - a `buy:` without its pet is sent again. The same buyer always gets the same answer.
import { api, ApiError } from "./api";
import { cleanFish, type FishSave } from "#save";
import { CYCLE } from "#systems/daynight";
import { freeShop } from "#systems/freeShop";
import { listedPets } from "#systems/listed";
import type { MpHost, PetRef } from "./multiplayer";

const money = (cents: number) => (cents / 100).toFixed(2);

/** the selling rules (the server checks those it can see: server/index.ts has the same numbers) */
export const MARKET = {
  /** listings one player may have at once, and the days each one lasts */
  most: 3,
  days: 7,
  /** what a pet needs at least, in %, to go on sale */
  health: 70,
  hunger: 70,
  /** the dearest a pet can be, in cents */
  maxPrice: 999_999,
};

export interface Listing {
  id: string;
  status: "open" | "sold" | "cancelled" | "expired";
  /** it is yours (else: you bought it, or could) */
  mine: boolean;
  /** the seller's player name */
  seller: string;
  pet: PetRef & Record<string, unknown>;
  /** in cents */
  price: number;
  createdAt: string;
  /** when it comes off sale by itself */
  endsAt: string;
  /** your game already applied its outcome (only on finished ones listed again) */
  settled?: boolean;
}
export type MarketSort = "new" | "low" | "high";

/** what the Market needs of Multiplayer */
export interface MarketLink {
  host: MpHost;
  token(): string | null;
  online(): boolean;
  /** a pet that may be on its way to a friend: why it is held, or null */
  held(pet: PetRef): string | null;
  label(p: { species: string; variant?: string }): string;
  /** a call failed: note what that says (offline, signed out) */
  failed(e: unknown): void;
  /** check in with the server after `ms` */
  kick(ms: number): void;
  /** a fresh id for a listing: made here, so a request sent twice can't make two */
  newId(): string;
  mark(step: string): void;
  unmark(prefix: string): void;
  /** the tanks or the steps changed: save, and send the copies soon */
  changed(): void;
  redraw(): void;
}

const OFFLINE = "The Market needs the internet. Try again once you're online.";
const unsure = (e: unknown) => !(e instanceof ApiError) || e.status === 0 || e.status === 401 || e.status === 429 || e.status >= 500;
const said = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong.");

export class Market {
  /** the server has a Market (one from before it says nothing about it) */
  available = false;
  /** your listings that are open, as the server last said */
  mine: Listing[] = [];
  /** counts up for each request that ends and each list asked for, to tell which came first */
  private clock = 0;
  /** listing → when the latest request about it ended (Infinity: still on its way) */
  private ended = new Map<string, number>();

  constructor(private link: MarketLink) {}

  // ---- the steps in the save
  private steps() {
    return this.link.host.done();
  }
  private find(prefix: string) {
    return this.steps().filter((k) => k.startsWith(prefix));
  }
  /** this pet is on sale (or may be: the server hasn't answered yet), so it is locked */
  listed(pet: { id: number; species: string }) {
    return listedPets(this.steps()).has(pet);
  }
  /** the open listing of this pet, if the server has confirmed it */
  of(pet: { id: number; species: string }) {
    return this.mine.find((l) => l.pet.id === pet.id && l.pet.species === pet.species);
  }
  private lock(id: string, pet: { id: number; species: string }) {
    this.link.mark(`list:${id}:${pet.id}:${pet.species}`);
    this.link.host.locksChanged();
  }
  /** the listing is over: the pet is free again. `wait`: it can't go straight back on sale */
  private unlock(id: string, wait: boolean) {
    const k = this.find(`list:${id}:`)[0];
    if (!k) return;
    const pet = k.split(":").slice(2).join(":"), now = this.link.host.time();
    this.link.unmark(`list:${id}:`);
    // (waits that are over are cleared away with it)
    for (const r of this.find("relist:")) if (Number(r.split(":").pop()) <= now) this.link.unmark(r);
    this.link.unmark(`relist:${pet}:`);
    if (wait) this.link.mark(`relist:${pet}:${Math.ceil(now + CYCLE)}`);
    this.link.host.locksChanged();
  }

  // ---- selling
  /** why this pet can't go on sale now, or null */
  block(pet: FishSave): string | null {
    const { host } = this.link, who = pet.name;
    if (this.listed(pet)) return `${who} is already on sale.`;
    const held = this.link.held(pet);
    if (held) return held;
    if (pet.grow !== undefined && pet.grow < 1) return `Only grown pets can be sold on the Market. ${who} is still growing.`;
    if (pet.sick) return `${who} is sick. Only healthy pets can go on sale.`;
    if (pet.health < MARKET.health) return `${who}'s health is ${Math.floor(pet.health)}%. It takes ${MARKET.health}% to go on sale.`;
    if (pet.hunger < MARKET.hunger) return `${who} is ${Math.floor(pet.hunger)}% full. Feed ${who} to ${MARKET.hunger}% first.`;
    if (pet.brood) return `${who} is carrying young. Wait until they're born.`;
    const listed = listedPets(this.steps());
    if (host.pets().filter((p) => !listed.has(p)).length < 2) return `${who} is the last pet you have. Keep at least one that isn't for sale.`;
    if (listed.size >= MARKET.most) return `You have ${MARKET.most} pets on sale, which is the most at once.`;
    const until = Number(this.find(`relist:${pet.id}:${pet.species}:`)[0]?.split(":").pop() ?? 0), left = until - host.time();
    if (left > 0) return `${who} just came off sale. Wait ${left < 90 ? "a minute" : `about ${Math.round(left / 60)} minutes`} of play (one day in the game).`;
    return null;
  }

  /** put one of your pets on sale; what is wrong, or null */
  async sell(ref: PetRef, price: number): Promise<string | null> {
    const { host } = this.link, token = this.link.token();
    if (!token) return "Pick a player name first.";
    if (!this.available || !this.link.online()) return OFFLINE;
    if (!Number.isInteger(price) || price < 1 || price > MARKET.maxPrice) return `Prices go from $0.01 to $${(MARKET.maxPrice / 100).toLocaleString("en-US")}.`;
    if (host.busy()) return "Try again in a moment.";
    const pet = host.findPet(ref);
    if (!pet) return `${ref.name} isn't in your habitats anymore.`;
    const no = this.block(pet);
    if (no) return no;
    const id = this.link.newId();
    this.lock(id, pet); // (before asking: the game may close before the answer)
    this.ended.set(id, Infinity);
    host.save();
    try {
      const r = await api<{ listing: Listing }>("POST", "/market", { body: { id, pet, price }, token });
      this.ended.set(id, ++this.clock);
      this.keep(r.listing);
      this.link.changed();
      this.link.redraw();
      return null;
    } catch (e) {
      this.ended.set(id, ++this.clock);
      this.link.failed(e);
      if (unsure(e)) {
        this.link.kick(1000);
        this.link.redraw();
        return `The server didn't answer. ${pet.name} stays locked until the game hears what happened.`;
      }
      this.unlock(id, false);
      this.link.changed();
      this.link.kick(1000); // (another device of yours may have done something with it: catch up)
      return said(e);
    }
  }

  /** take a listing of yours off sale; what is wrong, or null. (Someone may just have bought it: then it is sold.) */
  async takeOff(l: Listing): Promise<string | null> {
    if (!this.link.token()) return "Pick a player name first.";
    if (!this.link.online()) return OFFLINE;
    if (this.link.host.busy()) return "Try again in a moment.";
    const r = await this.withdraw(l.id);
    if ("error" in r) {
      this.link.kick(1000);
      return unsure(r.error) ? `The server didn't answer. ${l.pet.name} stays on sale until it does.` : said(r.error);
    }
    return null;
  }

  /** ask the server to take a listing off sale, and apply what it says became of it */
  private async withdraw(id: string): Promise<{ listing: Listing } | { error: unknown }> {
    this.ended.set(id, Infinity);
    let r: { listing: Listing };
    try {
      r = await api<{ listing: Listing }>("POST", `/market/${id}/cancel`, { token: this.link.token()! });
    } catch (error) {
      this.link.failed(error);
      return { error };
    } finally {
      this.ended.set(id, ++this.clock);
    }
    // (busy meanwhile: the next check-in asks once more, and gets the same answer)
    if (!this.link.host.busy()) await this.settle(this.step([r.listing]));
    this.link.redraw();
    return r;
  }

  // ---- buying
  /** pets on sale from other players, a page at a time; `species`: only these */
  async browse(o: { sort: MarketSort; species?: string[]; from?: number }): Promise<{ listings: Listing[]; more: boolean }> {
    const q = new URLSearchParams({ sort: o.sort, from: String(o.from ?? 0) });
    if (o.species) q.set("species", o.species.join(","));
    try {
      const r = await api<{ listings: Listing[]; more: boolean }>("GET", `/market?${q}`, { token: this.link.token() ?? "" });
      // (a pet this version of the game doesn't know yet can't be shown or bought)
      return { listings: r.listings.filter((l) => cleanFish(l.pet)), more: r.more };
    } catch (e) {
      this.link.failed(e);
      throw e;
    }
  }

  /** none of your habitats can take this pet: what is missing, or null */
  homeBlock(l: Listing): string | null {
    return this.link.host.homeFor(l.pet.species);
  }
  /** why you can't buy this now, or null */
  buyBlock(l: Listing): string | null {
    const { host } = this.link;
    if (this.steps().includes("got:" + l.id)) return "You already bought this pet.";
    if (!this.link.online()) return OFFLINE;
    const room = this.homeBlock(l);
    if (room) return room;
    if (!freeShop.on && !this.find(`buy:${l.id}:`).length && host.money() < l.price) return `You need $${money(l.price)}. You have $${money(host.money())}.`;
    return null;
  }

  async buy(l: Listing): Promise<string | null> {
    const { host } = this.link;
    if (!this.link.token()) return "Pick a player name first.";
    if (host.busy()) return "Try again in a moment.";
    const no = this.buyBlock(l);
    if (no) return no;
    if (this.ended.get(l.id) === Infinity) return "Still waiting for the server's answer.";
    // the price is set aside now, so it can't be spent while the answer is on its way
    if (!this.find(`buy:${l.id}:`).length) {
      const cost = freeShop.on ? 0 : l.price;
      this.link.mark(`buy:${l.id}:${cost}`);
      if (cost) host.pay(-cost);
      host.save();
    }
    const e = await this.postBuy(l.id);
    this.link.redraw();
    if (!e) return null;
    if (unsure(e)) {
      this.link.kick(1000);
      return `The server didn't answer. Your $${money(l.price)} is set aside: ${l.pet.name} moves in once it does, or the money comes back.`;
    }
    this.refund(l.id);
    return said(e);
  }

  /** ask for a listing you paid for: null once the pet has arrived (or will at the next check-in), else the error */
  private async postBuy(id: string): Promise<unknown> {
    this.ended.set(id, Infinity);
    let r: { listing: Listing };
    try {
      r = await api<{ listing: Listing }>("POST", `/market/${id}/buy`, { token: this.link.token()! });
    } catch (e) {
      this.link.failed(e);
      return e;
    } finally {
      this.ended.set(id, ++this.clock);
    }
    if (!this.link.host.busy()) await this.settle(this.step([r.listing]));
    return null;
  }

  /** a buy that is off for good: the money comes back. How much */
  private refund(id: string): number {
    const k = this.find(`buy:${id}:`)[0];
    if (!k) return 0;
    const cents = Number(k.split(":")[2]) || 0;
    this.link.unmark(`buy:${id}:`);
    if (cents) this.link.host.pay(cents);
    this.link.changed();
    return cents;
  }

  // ---- what the server says
  /**
   * Apply what a check-in brought: your listings, and the pets you bought. `asked`: when the list was asked for (see `now`).
   * Then ask about every step still open that the list says nothing of. False when it has to wait: the game is busy.
   */
  async apply(listings: Listing[] | undefined, asked: number): Promise<boolean> {
    this.available = !!listings;
    if (!listings) return true;
    if (this.link.host.busy()) return false;
    // (a list asked for before a request ended can't know how it went)
    const old = (id: string) => (this.ended.get(id) ?? 0) > asked;
    const news = listings.filter((l) => !old(l.id));
    this.mine = [...this.mine.filter((l) => old(l.id)), ...news.filter((l) => l.mine && l.status === "open")];
    await this.settle(this.step(news));

    const known = new Set(listings.map((l) => l.id));
    for (const k of this.find("list:")) {
      const id = k.split(":")[1];
      if (!known.has(id) && !old(id) && this.link.token()) await this.withdraw(id);
    }
    for (const k of this.find("buy:")) {
      const id = k.split(":")[1];
      if (this.steps().includes("got:" + id) || known.has(id) || old(id) || !this.link.token()) continue;
      const e = await this.postBuy(id);
      if (!e || unsure(e)) continue;
      const back = this.refund(id);
      if (back) this.link.host.notify(`A pet you wanted on the Market was no longer for sale, so your $${money(back)} came back.`, "money");
    }
    return !this.link.host.busy();
  }
  /** the moment a list is asked for, for `apply` */
  now() {
    return ++this.clock;
  }

  private keep(l: Listing) {
    this.mine = this.mine.filter((x) => x.id !== l.id);
    if (l.mine && l.status === "open") this.mine.push(l);
  }

  /** apply these listings to the save, each step once; returns those whose outcome the server can stop reporting */
  private step(listings: Listing[]): string[] {
    const { host } = this.link, done: string[] = [];
    const has = (k: string) => this.steps().includes(k);
    let changed = false;
    for (const l of listings) {
      if (l.mine) {
        this.keep(l);
        if (l.status === "open") {
          // (put on sale by another device of yours, or by this one before it took over a save that hadn't heard of it)
          if (!this.find(`list:${l.id}:`).length && host.findPet(l.pet)) {
            this.lock(l.id, l.pet);
            changed = true;
          }
          continue;
        }
        if (l.status === "sold" && !has("sold:" + l.id)) {
          host.takePet(l.pet);
          this.unlock(l.id, false);
          this.link.mark("sold:" + l.id);
          host.pay(l.price);
          host.notify(`${l.pet.name} the ${this.link.label(l.pet)} was sold on the Market: you earned $${money(l.price)}!`, "money");
          changed = true;
        } else if (l.status !== "sold" && this.find(`list:${l.id}:`).length) {
          // (one the server never got has no pet on it: that one was never on sale)
          const was = typeof l.pet?.species === "string";
          this.unlock(l.id, was);
          if (!was) host.toast("The Market never got your listing, so that pet is free again. You can put it on sale once more.", "money");
          if (l.status === "expired") host.notify(`Nobody bought ${l.pet.name} in ${MARKET.days} days, so ${l.pet.name} is off the Market.`, "clock");
          changed = true;
        }
      } else if (l.status === "sold" && !has("got:" + l.id)) {
        const p = cleanFish(l.pet);
        if (!p) continue; // a pet this version of the game doesn't know yet: it stays on the server
        delete p.dead;
        // (normally paid when Buy was tapped; another device of yours may have bought it)
        if (!this.find(`buy:${l.id}:`).length) host.pay(-l.price);
        const where = host.givePet(p);
        this.link.mark("got:" + l.id);
        this.link.unmark(`buy:${l.id}:`);
        host.notify(`You bought ${p.name} the ${this.link.label(p)} for $${money(l.price)}. ${p.name} moved into ${where}!`, "money");
        changed = true;
      }
      if (!l.settled) done.push(l.id);
    }
    if (changed) this.link.changed();
    return done;
  }

  private async settle(ids: string[]) {
    const token = this.link.token();
    if (!token) return;
    await Promise.all(ids.map((id) => api("POST", `/market/${id}/settle`, { token }).catch(() => {})));
  }
}
