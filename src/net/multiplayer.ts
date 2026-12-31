// Multiplayer: a player name, a copy of your tanks on the server for others to visit, and gifts / trades of pets.
//
// The game stays local-first: the save in localStorage is the truth for your own pets. The server only keeps
//  - a snapshot of your tanks and the picture in your frame, uploaded every few minutes (friends can look at it,
//    never change it), and
//  - offers: a gift (your pet → them), a sale (your pet → them, their money → you) or a trade (your pet ↔ one of
//    theirs), which both games poll every minute. Money stays in each save: the buyer's game pays, the seller's is paid.
//
// Moving pets is done in steps that each game applies to its own save exactly once, keyed by offer id and stored in
// the save (`GameState.mpDone`), so a step the server reports again (a lost reply, a reload) is never applied twice:
//   sent:<id>  sender: the offered pet leaves your tank (it waits on the server)
//   done:<id>  sender, once answered: a trade's pet or a sale's money arrives, or a declined / withdrawn / expired
//              offer's pet comes back
//   got:<id>   recipient, once accepted: the pet arrives (for a trade, the pet they asked for leaves; for a sale,
//              the price is paid)
//   paid:<id>  recipient of a sale: the price left your money when you tapped Buy (with cost:<id>:<cents>, what to
//              give back if the sale doesn't go through). A Buy that got no answer is sent again while the offer is
//              still open, and the money only comes back once the sale is off
//   gone:<id>  sender: the offered pet had already left this save another way (it died, moved on, or this copy of
//              the game never had it), so nothing waits at the post office and nothing comes back
//   try:<id>   sender: asked the server to take this offer, and the pet hasn't left for it yet. If the answer never
//              came and the pet then left another way (`gone:`), the offer is withdrawn: nobody should get it
//   hold:<id>:<pet>:<species>  sender: with `try:`, which pet that is. While the server's answer is missing the pet can't be
//              sold to the Shop or traded away (`waiting`), as a friend may be getting it. It goes once the pet leaves, on a
//              clear "no", or when a list asked for well after the send (LOST_MS) doesn't have the offer
// After applying a step the game "settles" the offer so the server stops reporting it.
//
// Gifts from the admin page (admin/) come with the offers too, and are added the same way: once, marked
// `gift:<id>` in the save, then reported done. (Remove AdminGift, applyGifts and MpHost.receiveGift with the admin page.)
import { api, ApiError, API_BASE } from "./api";
import { cleanFish, visitTank, MP_DONE_MAX, type FishSave, type TankSave } from "#save";
import { petTitle, SPECIES, type SpeciesId } from "#config";
import type { IconName } from "#ui/icons";
import { isPhoto } from "#ui/photo";
import type { CloudSync } from "./cloud";
import { Market, type Listing } from "./market";
import { freeShop } from "#systems/freeShop";

const money = (cents: number) => (cents / 100).toFixed(2);

const PROFILE_KEY = "vivaria.player";
/** how often the game checks for offers (also the "online" heartbeat) */
const POLL_MS = 60_000;
/** how often a changed copy of your tanks is uploaded */
const UPLOAD_MS = 3 * 60_000;
/** a pet at the post office whose offer the server no longer knows, this long after it was sent, comes home */
const LOST_MS = 2 * 60_000;

export interface Profile {
  id: string;
  name: string;
  token: string;
}
/** enough of a pet to find it again and to show it (name, species, look) */
export interface PetRef {
  id: number;
  species: string;
  name: string;
  variant?: string;
  seed?: number;
  grow?: number;
}
export interface PlayerInfo {
  id: string;
  name: string;
  tanks: number;
  pets: number;
  lastSeen: string;
  online: boolean;
  /** (on your friends list) whether they added you back: only then can you see their tanks and send them pets.
   *  Left out by servers from before this rule. */
  addedYou?: boolean;
}
/** a friend as the list gives them: someone who hasn't added you back comes with their name only */
export type FriendInfo = PlayerInfo | { id: string; name: string; addedYou: false };
export interface VisitedPlayer {
  id: string;
  name: string;
  tanks: TankSave[];
  /** the picture in their frame (none = the fish drawing) */
  photo?: string;
  online: boolean;
  lastSeen: string;
}
export type OfferStatus = "pending" | "accepted" | "declined" | "cancelled" | "expired";
export interface Offer {
  id: string;
  kind: "gift" | "trade" | "sale";
  status: OfferStatus;
  /** which side of it you are on */
  mine: "from" | "to";
  from: { id: string; name: string };
  to: { id: string; name: string };
  pet: PetRef & Record<string, unknown>;
  wantId: number | null;
  want: PetRef | null;
  wantPet: unknown;
  /** a sale's price in cents */
  price: number | null;
  /** your game already applied its outcome (only finished offers listed again with `all=1` have this set) */
  settled?: boolean;
  createdAt: string;
}

/** a gift from the admin page (admin/index.ts makes these): money, supplies, one kind of item, or pets */
export interface AdminGift {
  id: string;
  /** what it is, for the message ("$10.00, a Betta") */
  what: string;
  /** a gift this save may have already: listed again for a catch-up after cloud sync switched copies */
  settled?: boolean;
  cents?: number;
  food?: { flake?: number; pellet?: number; brine?: number };
  medicine?: number;
  conditioner?: number;
  saltMix?: number;
  /** plants and decor go into tank `tank` (decor into the storage with `storage`); gear is fitted to tank `tank` */
  item?: { id: string; n: number; tank: number; storage?: boolean };
  pets?: unknown[];
}

/** What multiplayer needs from the game (main.ts). Your pets live in the live scene and in the shelf tanks. */
export interface MpHost {
  /** in the middle of something (switching tanks, swimming as a pet): apply offers a little later */
  busy(): boolean;
  /** a fresh copy of all your tanks, to upload */
  tanks(): TankSave[];
  /** the picture in your frame, to upload with them (none = the fish drawing) */
  photo(): string | undefined;
  /** your living pet that matches, in any of your tanks */
  findPet(ref: PetRef): FishSave | null;
  /** take that pet out of your tanks (it's leaving); returns it, or null if it isn't there */
  takePet(ref: PetRef): FishSave | null;
  /** a pet arrives: it goes into a tank with room (the one on screen first); returns that tank's name */
  givePet(p: FishSave): string;
  /** one of your tanks has room for another pet */
  hasRoom(): boolean;
  /** every living pet of yours, in all your tanks */
  pets(): FishSave[];
  /** one of your tanks suits this species and has room for it: null, or what is missing */
  homeFor(species: string): string | null;
  /** the game's clock (`GameState.time`, s) */
  time(): number;
  /** a pet was locked for a sale on the Market, or freed: tell the ones on screen */
  locksChanged(): void;
  /** your money, in cents */
  money(): number;
  /** add (or, negative, take away) money: a sale's price */
  pay(cents: number): void;
  /** the save's list of applied steps (mutable) */
  done(): string[];
  /** the save's copies of your pets waiting at the post office (mutable) */
  outbox(): { id: string; pet: FishSave; at: number }[];
  save(): void;
  toast(msg: string, ic?: IconName): void;
  /** a toast that is also kept in the inbox (gifts, sales, pets coming home) */
  notify(msg: string, ic?: IconName): void;
  /** add a gift from the admin page to your game (pets through givePet) */
  receiveGift(g: AdminGift): void;
}

export const petLabel = (p: { species: string; variant?: string }) =>
  Object.prototype.hasOwnProperty.call(SPECIES, p.species) ? petTitle(p.species as SpeciesId, p.variant ?? "") : "pet";

/** 3–16 letters, digits, spaces, dots, dashes or underscores (the server checks the same) */
export function nameProblem(raw: string): string | null {
  const name = raw.replace(/\s+/g, " ").trim();
  if (name.length < 3 || name.length > 16) return "Names are 3 to 16 characters.";
  if (!/^[\p{L}\p{N} ._-]+$/u.test(name)) return "Use letters, numbers, spaces, dots, dashes or underscores.";
  return null;
}

function uuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

interface Stored {
  profile?: Profile;
  /** a name picked while the server couldn't be reached: registered as soon as it can be */
  pending?: string;
  /** the player chose to play without a name for now */
  skipped?: boolean;
}

export class Multiplayer {
  profile: Profile | null = null;
  pendingName: string | null = null;
  skipped = false;
  /** the server answers (and the device is online) */
  online = false;
  /** a name that couldn't be registered later on (taken meanwhile): the Players sheet asks for another */
  nameIssue: string | null = null;
  offers: Offer[] = [];
  /** sales being bought whose price is held (`paid:`): offer id → the moment (see `clock`) their latest accept
   *  request ended, Infinity while one is on its way. Dropped once the pet arrives or the money comes back. */
  private accepting = new Map<string, number>();
  /** counts up for each accept that ends and each list of offers asked for, to tell which came first */
  private clock = 0;
  /** offers sent without a clear answer: what was offered → the offer's id, used again if the player tries the same
   *  once more, so the first request can't become a second offer if it arrives after all */
  private unsureSends = new Map<string, string>();
  /** when each send with a `hold:` ended without a clear answer (Infinity: still on its way) */
  private holdEnded = new Map<string, number>();
  /** players who added you as a friend that you haven't added back (from the last check-in) */
  addedYou = 0;
  /** pets for sale to anyone (net/market.ts) */
  readonly market: Market;
  /** the cloud save (net/cloud.ts), checked at every check-in; set by main.ts */
  cloud: CloudSync | null = null;
  /** something the HUD or the Players sheet shows has changed */
  onChange = () => {};
  private timer = 0;
  private running = false;
  /** when your tanks and offers last reached the server (0 = not yet this session) */
  lastSync = 0;
  private lastUpload = 0;
  private lastUploaded = "";

  /** Take over an online identity brought from another device (a transfer code), replacing this device's own.
   *  Written straight to storage: the page reloads right after. False if it isn't a usable profile. */
  static adopt(p: unknown): boolean {
    const o = p as Partial<Profile> | null;
    if (!o || typeof o.id !== "string" || typeof o.token !== "string" || typeof o.name !== "string") return false;
    if (!/^[0-9a-f-]{36}$/i.test(o.id) || !/^[0-9a-f]{20,200}$/i.test(o.token) || o.name.length > 40) return false;
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify({ profile: { id: o.id, name: o.name, token: o.token } } satisfies Stored));
      return true;
    } catch {
      return false;
    }
  }

  constructor(private host: MpHost) {
    this.market = new Market({
      host,
      token: () => this.profile?.token ?? null,
      online: () => this.online,
      held: (pet) => this.held(pet),
      label: petLabel,
      failed: (e) => this.failed(e),
      kick: (ms) => this.kick(ms),
      newId: uuid,
      mark: (k) => this.mark(k),
      unmark: (prefix) => this.unmark(prefix),
      changed: () => this.changed(),
      redraw: () => this.onChange(),
    });
    try {
      const s = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "{}") as Stored;
      if (s.profile && typeof s.profile.id === "string" && typeof s.profile.token === "string" && typeof s.profile.name === "string") this.profile = s.profile;
      if (typeof s.pending === "string") this.pendingName = s.pending;
      this.skipped = s.skipped === true;
    } catch {
      /* nothing stored */
    }
  }

  private store() {
    const s: Stored = {};
    if (this.profile) s.profile = this.profile;
    if (this.pendingName) s.pending = this.pendingName;
    if (this.skipped) s.skipped = true;
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(s));
    } catch {
      /* private mode */
    }
  }

  /** the name prompt should show at start: no name yet, and the player hasn't put it off */
  get needsName() {
    return !!API_BASE && !this.profile && !this.pendingName && !this.skipped; // (no server set up: no multiplayer)
  }
  get name() {
    return this.profile?.name ?? this.pendingName ?? null;
  }
  /** gifts and trades waiting for your answer */
  get incoming() {
    return this.offers.filter((o) => o.mine === "to" && o.status === "pending");
  }

  start() {
    window.addEventListener("online", () => this.kick());
    window.addEventListener("offline", () => this.setOnline(false));
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) this.kick();
      else if (this.profile && this.online) {
        // last copies before the app goes away
        void this.upload().catch(() => {});
        void this.cloud?.upload(true);
      }
    });
    window.addEventListener("pagehide", () => void (this.profile && this.cloud?.upload(true)));
    this.kick();
  }

  /** check in now (or after `delay` ms) */
  kick(delay = 0) {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.tick(), delay);
  }

  private setOnline(on: boolean) {
    if (on === this.online) return;
    this.online = on;
    this.onChange();
  }

  private async tick() {
    if (this.running) return void this.kick(5000); // a sync is running: check in again after it
    this.running = true;
    try {
      if (!navigator.onLine) return this.setOnline(false);
      // a free server sleeps when nobody uses it: the first call can take most of a minute while it wakes up
      // (without a name there is no other regular call to notice the server going away)
      if (!this.online || !this.profile) await api("GET", "/health", { timeout: this.online ? 15_000 : 60_000 });
      this.setOnline(true);
      if (!this.profile && this.pendingName) await this.registerPending();
      if (this.profile) {
        // the cloud save first: if another device's newer game is loaded here, the page restarts on it
        await this.cloud?.check();
        if (this.cloud?.reloading) return;
        await this.refreshOffers();
        if (Date.now() - this.lastUpload > UPLOAD_MS) await this.upload();
        this.lastSync = Date.now();
      }
    } catch (e) {
      this.failed(e);
    } finally {
      this.running = false;
      if (!document.hidden) this.kick(this.online ? POLL_MS : POLL_MS / 2);
    }
  }

  /** a call failed: offline, or the server no longer knows this player (its database was reset) */
  private failed(e: unknown) {
    if (!(e instanceof ApiError)) return console.warn(e);
    if (e.status === 0) this.setOnline(false);
    else if (e.status === 401 && this.profile) {
      // sign up again under the same name, keeping everything else
      this.pendingName = this.profile.name;
      this.profile = null;
      this.store();
      this.kick(1000);
    }
  }

  private async registerPending() {
    const name = this.pendingName!;
    try {
      await this.register(name, true);
    } catch (e) {
      if (e instanceof ApiError && e.status !== 0 && e.status !== 429) {
        // taken (or not allowed) after all: ask again
        this.pendingName = null;
        this.nameIssue = `"${name}": ${e.message}. Pick another name.`;
        this.store();
        this.onChange();
        return;
      }
      throw e;
    }
  }

  /** sign up with a name (throws ApiError: status 0 = no server, 409 = taken, 400 = not allowed) */
  async register(raw: string, quiet = false) {
    const name = raw.replace(/\s+/g, " ").trim();
    const r = await api<{ id: string; name: string; token: string }>("POST", "/register", { body: { name }, timeout: quiet ? 60_000 : 12_000 });
    this.profile = { id: r.id, name: r.name, token: r.token };
    this.pendingName = null;
    this.nameIssue = null;
    this.skipped = false;
    this.lastUpload = 0;
    this.lastUploaded = "";
    this.store();
    this.setOnline(true);
    this.onChange();
    this.kick(200); // upload the tanks right away
  }

  /** keep a name to register once the server can be reached */
  queueName(raw: string) {
    this.pendingName = raw.replace(/\s+/g, " ").trim();
    this.skipped = false;
    this.nameIssue = null;
    this.store();
    this.onChange();
  }

  skip() {
    this.skipped = true;
    this.store();
  }

  async rename(raw: string) {
    if (!this.profile) return this.register(raw);
    const r = await api<{ name: string }>("PUT", "/me", { body: { name: raw }, token: this.profile.token });
    this.profile.name = r.name;
    this.store();
    this.onChange();
  }

  /** Settings → Sync now: send your tanks right away and fetch the latest offers (null = done, else why not) */
  async syncNow(): Promise<string | null> {
    if (!API_BASE) return "Online play isn't set up in this copy of the game.";
    if (!navigator.onLine) return "You're offline.";
    if (!this.profile && !this.pendingName) return "Pick a player name first (tap the Friends button).";
    while (this.running) await new Promise((r) => setTimeout(r, 200)); // let a regular check-in finish first
    this.running = true;
    try {
      await api("GET", "/health", { timeout: 60_000 });
      this.setOnline(true);
      if (!this.profile && this.pendingName) await this.registerPending();
      if (!this.profile) return this.nameIssue ?? "Couldn't sign you in.";
      await this.cloud?.check(true);
      if (this.cloud?.reloading) return null;
      await this.refreshOffers();
      this.lastUploaded = ""; // send a fresh copy even if nothing changed
      await this.upload();
      this.lastSync = Date.now();
      this.onChange();
      if (this.cloud?.conflict) return "Another device saved newer progress: choose which game to keep.";
      if (this.cloud?.on && this.cloud.failed) return "Your habitats and offers are up to date, but the cloud save couldn't be sent. It will try again.";
      return null;
    } catch (e) {
      this.failed(e);
      return e instanceof ApiError ? (e.status === 0 ? "Can't reach the server right now." : e.message) : "Sync failed.";
    } finally {
      this.running = false;
      if (!document.hidden) this.kick(this.online ? POLL_MS : POLL_MS / 2); // carry on with the regular check-ins
    }
  }

  /** upload your tanks if they changed since the last upload (one upload at a time, each with the tanks as they
   *  are when it starts, so an older copy can never land after a newer one) */
  upload(): Promise<void> {
    const run = () => this.uploadNow();
    const next = this.uploads.then(run, run);
    this.uploads = next.catch(() => {});
    return next;
  }
  private uploads: Promise<void> = Promise.resolve();
  private async uploadNow() {
    if (!this.profile) return;
    const tanks = this.host.tanks();
    const photo = this.host.photo() ?? null;
    const json = JSON.stringify({ tanks, photo });
    this.lastUpload = Date.now();
    if (json === this.lastUploaded) return;
    await api("PUT", "/me/tanks", { body: { tanks, photo }, token: this.profile.token, timeout: 30_000 });
    this.lastUploaded = json;
  }

  /** a call made outside the regular check-in: note what its failure says (offline, or signed out) and pass it on */
  private async call<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (e) {
      this.failed(e);
      throw e;
    }
  }

  // ---- friends ---------------------------------------------------------------------------------------------------
  /** your friends list (kept on the server), and the players who added you that you haven't added back */
  async friends(): Promise<{ friends: FriendInfo[]; addedYou: PlayerInfo[] }> {
    if (!this.profile) return { friends: [], addedYou: [] };
    const token = this.profile.token;
    const r = await this.call(() => api<{ friends: FriendInfo[]; addedYou: PlayerInfo[] }>("GET", "/friends", { token, timeout: 60_000 }));
    this.setOnline(true);
    this.addedYou = r.addedYou.length; // (the caller redraws the badges)
    return r;
  }

  /** add a friend by their player name (throws ApiError: 404 = nobody by that name) */
  async addFriend(name: string): Promise<FriendInfo> {
    if (!this.profile) throw new ApiError(401, "Pick a player name first.");
    const token = this.profile.token;
    const r = await this.call(() => api<{ friend: FriendInfo }>("POST", "/friends", { body: { name }, token }));
    return r.friend;
  }

  async removeFriend(id: string) {
    if (!this.profile) return;
    const token = this.profile.token;
    await this.call(() => api("DELETE", "/friends/" + encodeURIComponent(id), { token }));
  }

  /** one player's tanks, cleaned like a save */
  async player(id: string): Promise<VisitedPlayer> {
    if (!this.profile) throw new ApiError(401, "Pick a player name first.");
    const token = this.profile.token;
    const r = await this.call(() => api<{ id: string; name: string; tanks: unknown; photo?: unknown; online: boolean; lastSeen: string }>("GET", "/players/" + encodeURIComponent(id), { token, timeout: 60_000 }));
    const tanks = (Array.isArray(r.tanks) ? r.tanks : []).map((t, i) => visitTank(t, i)).filter((t): t is TankSave => !!t);
    return { id: r.id, name: r.name, tanks, photo: isPhoto(r.photo) ? r.photo : undefined, online: r.online, lastSeen: r.lastSeen };
  }

  // ---- offers ---------------------------------------------------------------------------------------------------
  /**
   * Fetch your offers and apply what they say. Normally only the ones not settled yet; with `all` (or when a pet at
   * the post office seems lost) also the finished ones of the last 30 days, settled or not. That catches a save up
   * after cloud sync switched to another copy of the game: the steps another device applied (and settled) are
   * applied to this copy too, unless it has them already (`mpDone`), so a pet sold there leaves here as well, and a
   * pet that seems lost is only brought home if the server really doesn't know its offer.
   */
  async refreshOffers(all = false) {
    if (!this.profile) return;
    const token = this.profile.token;
    const get = (all: boolean) => this.call(() => api<{ offers: Offer[]; addedYou?: number; market?: Listing[]; gifts?: AdminGift[] }>("GET", "/offers?sales=1&market=1" + (all ? "&all=1" : ""), { token }));
    const replay = all || !!this.cloud?.replayWanted;
    const asked = ++this.clock, askedAt = Date.now(), marketAsked = this.market.now();
    let r = await get(replay);
    if (!replay && this.seemsLost(r.offers)) r = await get(true);
    this.offers = r.offers;
    this.addedYou = r.addedYou ?? 0;
    this.rescueLost();
    this.dropHolds(askedAt);
    await this.settleUnsureBuys(asked);
    const applied = await this.applyAll();
    if (applied) await this.withdrawGone();
    const sold = await this.market.apply(r.market, marketAsked);
    if (!sold) this.kick(5000);
    if (applied && sold && (await this.applyGifts(r.gifts ?? [])) && replay) this.cloud?.replayDone();
    this.onChange();
  }

  /** add the admin page's gifts this save hasn't had yet, then tell the server (false: the game is busy, later) */
  private async applyGifts(gifts: AdminGift[]): Promise<boolean> {
    if (!gifts.length) return true;
    if (this.host.busy()) {
      this.kick(5000);
      return false;
    }
    const done: string[] = [];
    const got: string[] = [];
    for (const g of gifts) {
      if (typeof g?.id !== "string" || g.id.length > 80) continue;
      if (!this.has("gift:" + g.id)) {
        this.host.receiveGift(g);
        this.mark("gift:" + g.id);
        got.push(String(g.what ?? "").slice(0, 120));
      }
      if (!g.settled) done.push(g.id);
    }
    if (got.length) {
      // one message for everything that came at once
      this.host.notify(`${got.length > 1 ? "Gifts" : "A gift"} for you: ${got.join("; ")}!`, "gift");
      this.host.save();
      void this.cloud?.upload(); // (like the offer steps: so another device signed in as you gets it too)
    }
    if (done.length && this.profile) {
      const token = this.profile.token;
      await Promise.all(done.map((id) => api("POST", `/gifts/${encodeURIComponent(id)}/done`, { token }).catch(() => {})));
    }
    return true;
  }

  /** a pet at the post office whose offer isn't in this list (and was sent a while ago) */
  private seemsLost(offers: Offer[]) {
    const known = new Set(offers.map((o) => o.id));
    return this.host.outbox().some((o) => !known.has(o.id) && Date.now() - o.at >= LOST_MS);
  }

  /**
   * The server lists every offer of yours it hasn't seen you settle, so a pet waiting at the post office whose offer
   * isn't in that list anymore was lost with the server's database (or your old sign-up): it swims back home.
   * (Only well after sending, so a list fetched while the offer was being sent can't bring a pet back by mistake.)
   */
  private rescueLost() {
    if (this.host.busy()) return;
    const out = this.host.outbox();
    const known = new Set(this.offers.map((o) => o.id));
    let changed = false;
    for (let i = out.length - 1; i >= 0; i--) {
      const o = out[i];
      if (known.has(o.id) || Date.now() - o.at < LOST_MS) continue;
      out.splice(i, 1);
      if (this.has("done:" + o.id)) continue;
      this.mark("done:" + o.id);
      const where = this.host.givePet({ ...o.pet, dead: false });
      this.host.notify(`The pet post office lost track of ${o.pet.name}, so ${o.pet.name} swam back home to ${where}.`, "wave");
      changed = true;
    }
    if (changed) {
      this.host.save();
      void this.cloud?.upload(); // (the other devices see it soon, see applyAll)
    }
  }

  /** why this pet of yours can't be sold or traded away now (it is on sale, or may be on its way to a friend), or null */
  waiting(pet: { id: number; species: string; name: string }): string | null {
    return this.market.listed(pet) ? `${pet.name} is on sale on the Market. Take ${pet.name} off sale first.` : this.held(pet);
  }
  /** ... because it may be on its way to a friend */
  private held(pet: { id: number; species: string; name: string }): string | null {
    if (!this.profile || !this.host.done().some((k) => k.startsWith("hold:") && k.endsWith(`:${pet.id}:${pet.species}`))) return null;
    return `${pet.name} may be on the way to a friend: the server hasn't answered yet. Go online and give it a few minutes.`;
  }

  /** pets held back for a send the server turns out not to know, in a list asked for (`askedAt`) well after it: free again */
  private dropHolds(askedAt: number) {
    if (this.host.busy()) return; // (like rescueLost)
    let changed = false;
    for (const k of this.host.done().filter((x) => x.startsWith("hold:"))) {
      const id = k.split(":")[1], ended = this.holdEnded.get(id);
      if (ended === undefined) this.holdEnded.set(id, Date.now()); // (from before this start of the game: count from now)
      else if (askedAt - ended >= LOST_MS && !this.offers.some((o) => o.id === id)) {
        this.unhold(id);
        changed = true;
      }
    }
    if (changed) this.host.save();
  }
  private unhold(id: string) {
    this.unmark(`hold:${id}:`);
    this.holdEnded.delete(id);
  }

  /** give back a sale's price paid for an accept that didn't go through (the price as noted when it was paid, else
   *  `price`); false if there was nothing to give back */
  private unpay(id: string, price?: number) {
    const d = this.host.done();
    const k = d.indexOf("paid:" + id);
    if (k < 0) return false;
    const noted = d.find((x) => x.startsWith(`cost:${id}:`));
    const cents = noted ? Number(noted.slice(`cost:${id}:`.length)) : price;
    if (!Number.isFinite(cents) || cents! < 0 || (!cents && !noted)) return false; // (unknown price: kept, as it may still go through)
    d.splice(k, 1);
    this.unmark(`cost:${id}:`);
    this.accepting.delete(id);
    this.host.pay(cents!);
    this.host.save();
    return cents! > 0;
  }

  /**
   * Sales paid for when Buy was tapped (`paid:`) that haven't arrived yet, decided from a list of offers asked for
   * after their latest accept request ended (one asked for earlier can't know how it went):
   *  - accepted there: the payment stays, and the pet arrives (applyAll, `got:`);
   *  - still waiting there: the accept got no answer and may only have been slow, so it is sent again. The server
   *    answers a repeat the same way, so either it goes through now or it gets a clear "no". (Refunding here instead
   *    would let a slow first request land afterward: the pet would then arrive with its price already given back.)
   *  - not there (withdrawn, declined or expired, which takes it off your list), or a clear "no" to the repeat: the
   *    money comes back.
   * An accept that again gets no answer leaves the money set aside until a later list.
   */
  private async settleUnsureBuys(asked: number) {
    if (this.host.busy()) return; // (like rescueLost and applyAll: at the next check-in)
    for (const k of this.host.done().filter((x) => x.startsWith("paid:"))) {
      const id = k.slice(5);
      if (this.has("got:" + id) || !this.has(k)) continue;
      const ended = this.accepting.get(id);
      if (ended !== undefined && asked < ended) continue; // still on its way, or this list was asked for before it ended
      const o = this.offers.find((x) => x.id === id);
      if (o?.status === "accepted") continue;
      if (o?.status === "pending" && o.mine === "to" && o.kind === "sale") {
        const r = await this.postAccept(o, null);
        if (!("error" in r) || r.unsure) continue; // accepted now (applyAll brings the pet), or still no answer
        this.failed(r.error);
      }
      const price = o?.kind === "sale" ? Math.max(0, Math.round(o.price ?? 0)) : undefined;
      const cost = this.host.done().find((x) => x.startsWith(`cost:${id}:`));
      const cents = cost ? Number(cost.slice(`cost:${id}:`.length)) : price;
      if (!this.unpay(id, price)) continue;
      this.host.notify(`Buying ${o ? o.pet.name : "that pet"} didn't go through, so your $${money(cents ?? 0)} came back.`, "money");
    }
  }

  /**
   * Ask the server to accept an offer (a repeat of an accept that already went through gets the same answer).
   * `unsure`: no answer, or a server error, so it may still have gone through; otherwise the error is a clear "no".
   */
  private async postAccept(o: Offer, pet: FishSave | null): Promise<{ offer: Offer } | { error: unknown; unsure: boolean }> {
    const held = () => this.has("paid:" + o.id) && !this.has("got:" + o.id);
    if (held()) this.accepting.set(o.id, Infinity);
    try {
      const r = await api<{ offer: Offer }>("POST", `/offers/${o.id}/accept`, { body: pet ? { pet, sales: true } : { sales: true }, token: this.profile!.token });
      this.replace(r.offer);
      return r;
    } catch (e) {
      return { error: e, unsure: !(e instanceof ApiError) || e.status === 0 || e.status >= 500 };
    } finally {
      if (held()) this.accepting.set(o.id, ++this.clock);
      else this.accepting.delete(o.id);
    }
  }

  private unmark(prefix: string) {
    const d = this.host.done();
    for (let i = d.length - 1; i >= 0; i--) if (d[i].startsWith(prefix)) d.splice(i, 1);
  }

  private has(k: string) {
    return this.host.done().includes(k);
  }
  private mark(k: string) {
    const d = this.host.done();
    d.push(k);
    // (the oldest go first, but never one that something still waits for)
    for (let i = 0; i < d.length && d.length > MP_DONE_MAX; ) if (/^(list|buy|hold|try|paid|cost):/.test(d[i])) i++; else d.splice(i, 1);
    if (d.length > MP_DONE_MAX) d.splice(0, d.length - MP_DONE_MAX);
  }

  /** apply every step the server reports that this save hasn't applied yet, then settle the finished offers
   *  (false when it has to wait: the game is busy) */
  private async applyAll(): Promise<boolean> {
    if (this.host.busy()) {
      this.kick(5000);
      return false;
    }
    let changed = false;
    const settle: string[] = [];
    for (const o of this.offers) {
      if (o.mine === "from") {
        if (!this.has("sent:" + o.id)) {
          const pet = this.host.takePet(o.pet);
          // (not in this save anymore: it died, moved on, or this copy of the game never had it. Nothing waits at the
          // post office for it then, and a declined offer must not bring it back to life)
          if (pet) {
            this.host.outbox().push({ id: o.id, pet, at: Date.now() });
            this.unmark("try:" + o.id);
          }
          else this.mark("gone:" + o.id);
          this.unhold(o.id);
          this.mark("sent:" + o.id);
          changed = true;
        }
        if (o.status === "pending") continue;
        if (!this.has("done:" + o.id)) {
          const gone = this.has("gone:" + o.id);
          if (gone && o.status !== "accepted") {
            // the offer came back, but its pet had already left this save: nothing to bring home
            this.mark("done:" + o.id);
            this.unmark("try:" + o.id);
            settle.push(o.id);
            changed = true;
            continue;
          }
          const back = o.status === "accepted" ? (o.kind === "trade" ? cleanFish(o.wantPet) : null) : cleanFish(o.pet);
          const price = o.kind === "sale" ? Math.max(0, Math.round(o.price ?? 0)) : 0;
          if (o.status !== "accepted" || o.kind === "trade") {
            if (!back) continue; // a pet this version of the game doesn't know yet: leave it on the server
            back.dead = false;
          }
          const where = back ? this.host.givePet(back) : "";
          if (o.status === "accepted" && o.kind === "sale") {
            this.host.pay(price);
            this.host.notify(`${o.to.name} bought ${o.pet.name} the ${petLabel(o.pet)}: you earned $${money(price)}!`, "money");
          } else if (o.status === "accepted") {
            this.host.notify(
              o.kind === "trade" ? `${o.to.name} took your trade! ${back!.name} the ${petLabel(back!)} moved into ${where}.` : `${o.to.name} welcomed ${o.pet.name} into their habitat. What a kind gift!`,
              o.kind === "trade" ? "swap" : "gift",
            );
          } else {
            const why = o.status === "declined" ? `${o.to.name} said no thanks` : o.status === "expired" ? `${o.to.name} didn't answer in time` : "You took the offer back";
            this.host.notify(`${why}: ${back!.name} swam back home to ${where}.`, "wave");
          }
          this.mark("done:" + o.id);
          const out = this.host.outbox();
          const k = out.findIndex((x) => x.id === o.id);
          if (k >= 0) out.splice(k, 1);
          changed = true;
        }
        settle.push(o.id);
      } else if (o.status === "accepted") {
        if (!this.has("got:" + o.id)) {
          const p = cleanFish(o.pet);
          if (!p) continue;
          p.dead = false;
          if (o.kind === "trade" && o.want && o.wantId !== null) this.host.takePet({ ...o.want, id: o.wantId });
          const price = o.kind === "sale" ? Math.max(0, Math.round(o.price ?? 0)) : 0;
          if (price && !this.has("paid:" + o.id)) this.host.pay(-price); // (normally already paid when you tapped Buy)
          const where = this.host.givePet(p);
          this.host.notify(
            price ? `You bought ${p.name} the ${petLabel(p)} from ${o.from.name} for $${money(price)}. ${p.name} moved into ${where}!` : `${p.name} the ${petLabel(p)} from ${o.from.name} moved into ${where}!`,
            o.kind === "trade" ? "swap" : o.kind === "sale" ? "money" : "gift",
          );
          this.mark("got:" + o.id);
          this.unmark(`cost:${o.id}:`);
          this.accepting.delete(o.id);
          changed = true;
        }
        settle.push(o.id);
      }
    }
    if (changed) this.changed();
    // (finished offers listed again for a catch-up are already settled: they are only dropped from the list)
    const post = settle.filter((id) => !this.offers.find((o) => o.id === id)?.settled);
    this.offers = this.offers.filter((o) => !o.settled && !settle.includes(o.id));
    if (!post.length || !this.profile) return true;
    const token = this.profile.token;
    await Promise.all(post.map((id) => api("POST", `/offers/${id}/settle`, { token }).catch(() => {})));
    return true;
  }

  /** steps were applied: save them and send them on */
  private changed() {
    this.host.save();
    this.lastUploaded = ""; // the tanks changed: send a fresh copy at the next check-in
    this.lastUpload = 0;
    // and the cloud save goes up now, so another device signed in as you can't still offer a pet that left. (These
    // steps don't count as progress of this device's own: if the cloud moved on, this device simply takes the newer
    // game and applies the steps to it again.)
    void this.cloud?.upload();
  }

  /** Take back this game's own offers whose pet had already left it when the offer turned up on the server (`try:` and
   *  `gone:`): a send without an answer, after which the pet was sold, or sent again and came home as a new arrival.
   *  Only sends this save knows of: another copy of your game may have sent a pet that this one never had. */
  private async withdrawGone() {
    const late = this.offers.filter((o) => o.mine === "from" && o.status === "pending" && this.has("gone:" + o.id) && this.has("try:" + o.id));
    if (!late.length || !this.profile) return;
    const token = this.profile.token;
    // (one that fails is tried again at the next check-in, unless it was answered meanwhile)
    await Promise.all(late.map((o) => api<{ offer: Offer }>("POST", `/offers/${o.id}/cancel`, { token }).then((r) => this.replace(r.offer), () => {})));
    await this.applyAll();
  }

  private replace(o: Offer) {
    const i = this.offers.findIndex((x) => x.id === o.id);
    if (i >= 0) this.offers[i] = o;
    else this.offers.unshift(o);
  }

  /** send one of your pets to a player, offer it for one of theirs (`want`), or sell it to them (`price`, in cents).
   *  Returns an error message, or null. */
  async send(to: { id: string; name: string }, mine: PetRef, want?: PetRef, price?: number): Promise<string | null> {
    if (!this.profile) return "Pick a player name first.";
    const pet = this.host.findPet(mine);
    if (!pet) return `${mine.name} isn't in your habitats anymore.`;
    if (this.market.listed(pet)) return this.waiting(pet);
    const kind = want ? "trade" : price ? "sale" : "gift";
    const what = JSON.stringify([to.id, kind, pet.id, pet.species, pet.seed, want?.id, price]);
    const again = this.unsureSends.get(what);
    const id = again ?? uuid();
    this.unsureSends.delete(what); // (while this one is on its way)
    if (!this.has("try:" + id)) {
      this.mark("try:" + id);
      this.mark(`hold:${id}:${pet.id}:${pet.species}`);
      this.host.save(); // (before asking: the game may close before the answer)
    }
    this.holdEnded.set(id, Infinity);
    try {
      const r = await api<{ offer: Offer }>("POST", "/offers", { body: { id, to: to.id, kind, pet, wantId: want?.id, price: kind === "sale" ? price : undefined }, token: this.profile.token });
      this.replace(r.offer);
      await this.applyAll(); // the pet leaves your tank now
      this.onChange();
      return null;
    } catch (e) {
      this.failed(e);
      const unsure = !(e instanceof ApiError) || e.status === 0 || e.status >= 500;
      // no clear answer to this request, or to an earlier one for the same offer: it may have gone through, or still may
      if (unsure || again) {
        this.unsureSends.set(what, id);
        this.holdEnded.set(id, Date.now());
      } else {
        this.unmark("try:" + id);
        this.unhold(id);
        this.host.save();
      }
      // (another device of yours moved it, or the offer may be there after all: catch up)
      if (unsure || (e instanceof ApiError && e.status === 409)) this.kick(500);
      return e instanceof ApiError ? e.message : "Something went wrong.";
    }
  }

  async accept(o: Offer): Promise<string | null> {
    if (!this.profile) return "Pick a player name first.";
    let pet: FishSave | null = null;
    if (o.kind === "trade") {
      pet = o.want && o.wantId !== null ? this.host.findPet({ ...o.want, id: o.wantId }) : null;
      if (!pet) return `${o.want?.name ?? "That pet"} isn't in your habitats anymore, so this trade can't happen. Decline it instead.`;
      const held = this.waiting(pet);
      if (held) return held;
    } else if (!this.host.hasRoom()) return "All your habitats are full. Make some room first.";
    const price = o.kind === "sale" ? Math.max(0, Math.round(o.price ?? 0)) : 0;
    // (a Buy tapped again while its price is still set aside from the first tap costs nothing more)
    const free = freeShop.on; // (Debug: nothing is taken, noted as a cost of 0 so nothing is given back either)
    if (price && !free && !this.has("paid:" + o.id) && this.host.money() < price) return `You need $${money(price)} to buy ${o.pet.name}. You have $${money(this.host.money())}.`;
    // a sale's price is paid now, before asking the server, so it can't be spent while the answer is on its way
    // ("paid:" tells the arrival step it's done; a failed request gives it back)
    if (price && !this.has("paid:" + o.id)) {
      if (!free) this.host.pay(-price);
      this.mark("paid:" + o.id);
      this.mark(`cost:${o.id}:${free ? 0 : price}`);
      this.host.save();
    }
    const r = await this.postAccept(o, pet);
    if (!("error" in r)) {
      await this.applyAll();
      this.onChange();
      return null;
    }
    const e = r.error;
    // A clear "no" from the server: the money comes back now. No answer, or a server error: it may still have gone
    // through, so the next list of offers decides (settleUnsureBuys), sending the Buy again while the offer is open.
    if (price && !r.unsure && !this.has("got:" + o.id)) this.unpay(o.id, price);
    this.failed(e);
    if (e instanceof ApiError && e.status === 409) void this.refreshOffers().catch(() => {});
    if (price && !free && r.unsure) return `Can't reach the server right now. Your $${money(price)} is set aside: ${o.pet.name} moves in once the server answers, or the money comes back if the sale is off.`;
    return e instanceof ApiError ? e.message : "Something went wrong.";
  }

  async decline(o: Offer): Promise<string | null> {
    return this.answer(o, "decline");
  }
  /** take back an offer nobody has answered yet: the pet comes home */
  async cancel(o: Offer): Promise<string | null> {
    return this.answer(o, "cancel");
  }
  private async answer(o: Offer, what: "decline" | "cancel") {
    if (!this.profile) return "Pick a player name first.";
    try {
      const r = await api<{ offer: Offer }>("POST", `/offers/${o.id}/${what}`, { token: this.profile.token });
      if (what === "decline") this.offers = this.offers.filter((x) => x.id !== o.id);
      else this.replace(r.offer);
      await this.applyAll();
      this.onChange();
      return null;
    } catch (e) {
      this.failed(e);
      if (e instanceof ApiError && e.status === 409) void this.refreshOffers().catch(() => {});
      return e instanceof ApiError ? e.message : "Something went wrong.";
    }
  }
}
