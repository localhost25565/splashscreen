// Multiplayer UI: the name prompt, the Friends sheet (friends list with an "add friend" box, and offers), the visit
// HUD and pet pickers. Its pages are drawn by menus/friends.tsx. The networking and the gift / trade steps live in net/multiplayer.ts; visits are done by main.ts.
import type { WebGLRenderer } from "three";
import { SPECIES, type SpeciesId } from "#config";
import type { FishSave } from "#save";
import { ApiError } from "#net/api";
import { nameProblem, petLabel, type Multiplayer, type FriendInfo, type PetRef, type PlayerInfo, type VisitedPlayer } from "#net/multiplayer";
import { $, fmtMoney } from "./hud";
import { roll } from "./rolling";
import { popupField, popupFrame } from "./popups";
import { type IconName } from "./icons";
import { fishThumb, showThumb } from "./thumbs";
import { CHEV_LEFT, type Panels } from "./panels";
import { SwipeTabs, slideIn, swipeBack } from "./swipeTabs";
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Friend, Friends, Offers, VisitPets, type FriendsHost } from "#menus/friends";
import { sound } from "#audio";

export interface PlayersHost {
  renderer: WebGLRenderer;
  /** your living pets in all your tanks (also while visiting someone else) */
  myPets(): { pet: FishSave; tank: string }[];
  /** the tank you're visiting, if any */
  visiting(): { player: VisitedPlayer; tank: number } | null;
  visit(player: VisitedPlayer, tank: number): void;
  leaveVisit(): void;
  toast(msg: string, ic?: IconName): void;
}

const known = (species: string): species is SpeciesId => Object.prototype.hasOwnProperty.call(SPECIES, species);
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};
const badgeText = (n: number) => (n > 9 ? "9+" : String(n));

/** the two tabs of the sheet, or a friend's page (their tanks), or the pets of the tank you're visiting */
type View = { kind: "tabs" } | { kind: "player"; id: string; name: string } | { kind: "visitPets" };
const FRIENDS = 0, OFFERS = 1;

export class PlayersUi {
  private view: View = { kind: "tabs" };
  private tabs: SwipeTabs;
  private friends: FriendInfo[] | null = null;
  private addedYou: PlayerInfo[] = [];
  private listError: string | null = null;
  private loading = false;
  private player: VisitedPlayer | null = null;
  /** why the friend's page couldn't load (kept apart from the friends list's own error) */
  private playerError: string | null = null;
  /** the add-friend box: what's typed, and the answer to the last try */
  private addValue = "";
  private addMsg: { text: string; bad: boolean } | null = null;
  private adding = false;

  constructor(private mp: Multiplayer, private panels: Panels, private host: PlayersHost) {
    this.actions = {
      renderer: this.host.renderer,
      askName: () => this.askName(false),
      add: (name) => void this.addFriend(name),
      type: (text) => {
        this.addValue = text;
        this.render();
      },
      refresh: () => {
        sound.click();
        void this.loadFriends();
        void this.mp.refreshOffers().catch(() => {});
      },
      open: (p) => void this.openPlayer(p),
      back: () => this.back(),
      remove: (p) => this.removeFriend(p),
      visit: (p, tank) => {
        sound.click();
        this.panels.close();
        this.host.visit(p, tank);
      },
      gift: (to) => this.gift(to),
      sell: (to) => this.sell(to),
      trade: (to, pet) => this.trade(to, pet),
      answer: async (o, how) => {
        const err = await this.mp[how](o);
        if (err) this.host.toast(err, "warning");
        this.render();
      },
    };
    this.tabs = new SwipeTabs($("playersTabs"), $("playersBody"), [["Friends", "players"], ["Offers", "gift"]], () => this.render());
    this.tabs.enabled = () => this.view.kind === "tabs"; // a friend's page and the visit's pets don't swipe
    // a count on each tab: players who added you, and offers waiting for your answer
    $("playersTabs").querySelectorAll(".tab").forEach((t, i) => t.insertAdjacentHTML("beforeend", `<span class="badge hidden" id="${i ? "offersBadge" : "friendsBadge"}"></span>`));
    $("playersBack").innerHTML = CHEV_LEFT;
    $("playersBack").addEventListener("click", () => this.back());
    swipeBack($("playersBody"), () => this.view.kind === "player", (dx) => this.back(dx));
    $("visitLeave").addEventListener("click", () => {
      sound.click();
      this.panels.close();
      this.host.leaveVisit();
    });
    $("visitPrev").addEventListener("click", () => this.stepVisit(-1));
    $("visitNext").addEventListener("click", () => this.stepVisit(1));
    $("visitPets").addEventListener("click", () => {
      sound.click();
      if (this.panels.isShown("playersPanel") && this.view.kind === "visitPets") return this.panels.close("playersPanel");
      this.view = { kind: "visitPets" };
      this.panels.openSheet("playersPanel");
      this.render();
    });
    $("visitGift").addEventListener("click", () => {
      const v = this.host.visiting();
      if (v) this.gift(v.player);
    });
    this.refreshButton();
  }

  /** Friends is in the Habitat menu while the server can be reached; its badge counts offers for you and new friend adds */
  refreshButton() {
    this.badges();
    // redraw the open tab (and fetch the "added you" list again when its count changed)
    if (!this.panels.isShown("playersPanel") || this.view.kind !== "tabs") return;
    if (this.mp.addedYou !== this.addedYou.length && !this.friendsLoad) void this.loadFriends();
    else this.render();
  }

  private badges() {
    $("viewFriends").hidden = !this.mp.online;
    const offers = this.mp.incoming.length, adds = this.mp.addedYou;
    const set = (id: string, n: number) => {
      const b = $(id);
      roll(b, badgeText(n));
      b.classList.toggle("hidden", !n);
    };
    set("playersBadge", offers + adds);
    $("viewTankNew").hidden = !(this.mp.online && offers + adds);
    set("offersBadge", offers);
    set("friendsBadge", adds);
  }

  open() {
    this.view = { kind: "tabs" };
    this.tabs.index = this.mp.incoming.length ? OFFERS : FRIENDS;
    this.addMsg = null;
    this.panels.openSheet("playersPanel");
    this.render();
    if (!this.mp.profile && !this.mp.pendingName) return this.askName(false);
    void this.loadFriends();
    void this.mp.refreshOffers().catch(() => {});
  }

  private friendsLoad: Promise<void> | null = null;
  private loadFriends() {
    return (this.friendsLoad ??= this.fetchFriends().finally(() => (this.friendsLoad = null)));
  }
  private async fetchFriends() {
    if (!this.mp.profile) return this.render();
    this.loading = true;
    this.listError = null;
    if (this.view.kind === "tabs") this.render();
    try {
      const r = await this.mp.friends();
      this.friends = r.friends;
      this.addedYou = r.addedYou;
    } catch (e) {
      this.listError = e instanceof ApiError ? e.message : "Can't reach the server.";
    }
    this.loading = false;
    this.badges();
    if (this.view.kind !== "visitPets") this.render(); // (a friend's page: its add / remove button)
  }

  private async openPlayer(p: { id: string; name: string }) {
    sound.click();
    this.view = { kind: "player", id: p.id, name: p.name };
    this.player = null;
    this.playerError = null;
    this.render();
    slideIn($("playersBody"), true);
    let got: VisitedPlayer | null = null, err: string | null = null;
    try {
      got = await this.mp.player(p.id);
    } catch (e) {
      err = e instanceof ApiError ? (e.status === 0 ? "Can't reach the server right now." : e.message) : "Can't reach the server.";
    }
    // (only if you're still on this friend's page: a slow answer must not fill in another one)
    if (this.view.kind !== "player" || this.view.id !== p.id) return;
    this.player = got;
    this.playerError = err;
    this.render();
  }

  /** the visit HUD: whose tank, which one, and the arrows to their other tanks */
  showVisit(v: { player: VisitedPlayer; tank: number } | null) {
    $("visitHud").classList.toggle("hidden", !v);
    if (!v) return;
    const t = v.player.tanks[v.tank];
    $("visitWho").textContent = `${v.player.name}'s habitat${v.player.tanks.length > 1 ? ` ${v.tank + 1} of ${v.player.tanks.length}` : ""}`;
    $("visitTank").textContent = t.name;
    ($("visitPrev") as HTMLButtonElement).hidden = ($("visitNext") as HTMLButtonElement).hidden = v.player.tanks.length < 2;
    ($("visitGift") as HTMLButtonElement).disabled = !this.mp.profile;
    if (this.panels.isShown("playersPanel") && this.view.kind === "visitPets") this.render();
  }

  private stepVisit(dir: 1 | -1) {
    const v = this.host.visiting();
    if (!v || v.player.tanks.length < 2) return;
    sound.click();
    this.host.visit(v.player, (v.tank + dir + v.player.tanks.length) % v.player.tanks.length);
  }

  // ---- rendering (menus/friends.tsx) -----------------------------------------------------------------------------
  private readonly root = createRoot($("playersBody"));
  /** what the pages can ask for */
  private readonly actions: FriendsHost;

  /** from a friend's page back to the list (`from`: how far it was already dragged, px) */
  private back(from = 0) {
    sound.click();
    const left = this.view.kind === "player" ? this.view.id : "";
    this.view = { kind: "tabs" };
    this.render();
    $("playersBody").querySelector<HTMLElement>(`[data-player="${left}"]`)?.focus({ preventScroll: true });
    slideIn($("playersBody"), false, from);
    void this.loadFriends(); // their tank and pet counts may have changed
  }

  render() {
    const { mp, view, actions: host } = this, signedIn = !!mp.profile, v = this.host.visiting();
    $("playersTabs").classList.toggle("hidden", view.kind !== "tabs");
    $("playersBack").classList.toggle("hidden", view.kind !== "player");
    $("playersTitle").textContent = view.kind === "tabs" ? "Friends" : view.kind === "player" ? view.name : v ? `${v.player.name}'s Pets` : "Pets";
    if (view.kind === "tabs") this.tabs.sync();
    const page = view.kind === "player"
      ? createElement(Friend, { key: view.id, host, who: view, p: this.player, error: this.playerError, signedIn, friend: !!this.friends?.some((f) => f.id === view.id) })
      : view.kind === "visitPets"
        ? v && createElement(VisitPets, { key: "visit", host, to: v.player, pets: v.player.tanks[v.tank].fish.filter((f) => !f.dead), signedIn })
        : this.tabs.index === FRIENDS
          ? createElement(Friends, { key: "friends", host, d: { name: mp.name, signedIn, waiting: !!mp.pendingName, issue: mp.nameIssue, addedYou: this.addedYou, friends: this.friends, loading: this.loading, error: this.listError, typed: this.addValue, answer: this.addMsg, adding: this.adding } })
          : createElement(Offers, { key: "offers", host, incoming: mp.incoming, outgoing: mp.offers.filter((o) => o.mine === "from" && o.status === "pending") });
    flushSync(() => this.root.render(page));
  }

  private async addFriend(raw: string) {
    if (this.adding) return;
    const name = raw.replace(/\s+/g, " ").trim();
    const bad = name ? nameProblem(name) : "Type your friend's player name.";
    if (bad) {
      this.addMsg = { text: bad, bad: true };
      return this.render();
    }
    sound.click();
    this.adding = true;
    this.render();
    try {
      const p = await this.mp.addFriend(name);
      this.addMsg = {
        text: p.addedYou === false
          ? `Added ${p.name}! Once they add you back, you can see each other's habitats and send each other pets.`
          : `${p.name} is your friend now! Tap them to see their habitats.`,
        bad: false,
      };
      this.addValue = "";
      this.friends = [p, ...(this.friends ?? []).filter((f) => f.id !== p.id)];
      this.addedYou = this.addedYou.filter((f) => f.id !== p.id);
      this.mp.addedYou = this.addedYou.length;
      sound.welcome();
    } catch (e) {
      this.addMsg = { text: e instanceof ApiError ? (e.status === 0 ? "Can't reach the server right now." : e.message) : "Something went wrong.", bad: true };
    }
    this.adding = false;
    this.refreshButton();
    if (this.view.kind === "tabs" || this.view.kind === "player") this.render();
  }

  private removeFriend(p: { id: string; name: string }) {
    popup({
      title: `Remove ${p.name}?`,
      text: `${p.name} leaves your friends list. You can add them again any time with their player name.`,
      ok: "Remove",
      onOk: async () => {
        try {
          await this.mp.removeFriend(p.id);
        } catch (e) {
          return e instanceof ApiError ? (e.status === 0 ? "Can't reach the server right now." : e.message) : "Something went wrong.";
        }
        this.friends = (this.friends ?? []).filter((f) => f.id !== p.id);
        this.view = { kind: "tabs" };
        this.render();
        void this.loadFriends(); // if they added you too, they move to "Added you"
        return null;
      },
    });
  }

  private petImg(p: { species: string; variant?: string; seed?: number; grow?: number }) {
    const img = el("img") as HTMLImageElement;
    img.alt = "";
    if (known(p.species)) showThumb(img, fishThumb(this.host.renderer, p.species, p.variant, false, p.seed, p.grow));
    return img;
  }

  // ---- gifts, sales and trades -----------------------------------------------------------------------------------
  private sell(to: VisitedPlayer) {
    sound.click();
    this.pickMyPet(`Sell ${to.name} a Pet`, `Which pet do you want to sell to ${to.name}?`, (mine) => {
      const suggest = known(mine.species) ? SPECIES[mine.species].price : 100;
      popup({
        title: `Sell ${mine.name}?`,
        text: `Set a price for ${mine.name} the ${petLabel(mine)} (the store price is $${fmtMoney(suggest)}). If ${to.name} buys, you get the money; until then ${mine.name} waits at the pet post office (you can take the offer back).`,
        ok: "Offer to Sell",
        input: fmtMoney(suggest),
        inputMode: "decimal",
        onOk: async (v) => {
          const n = Number(v.replace(/[$,\s]/g, ""));
          if (!Number.isFinite(n) || n <= 0) return "Type a price, like 4.50.";
          const cents = Math.round(n * 100);
          if (cents < 1 || cents > 999_999) return "Prices go from $0.01 to $9,999.99.";
          const err = await this.mp.send(to, mine, undefined, cents);
          if (err) return err;
          this.host.toast(`${mine.name} is offered to ${to.name} for $${fmtMoney(cents)}.`, "money");
          this.render();
          return null;
        },
      });
    });
  }

  private gift(to: VisitedPlayer) {
    sound.click();
    this.pickMyPet(`Give ${to.name} a Pet`, `Who should go and live with ${to.name}?`, (mine) => {
      popup({
        title: `Give ${mine.name} Away?`,
        text: `${mine.name} the ${petLabel(mine)} goes to ${to.name}. Until ${to.name} says yes, ${mine.name} waits at the pet post office (you can take the gift back).`,
        ok: "Send Gift",
        onOk: async () => {
          const err = await this.mp.send(to, mine);
          if (err) return err;
          sound.welcome();
          this.host.toast(`${mine.name} is on the way to ${to.name}!`, "gift");
          this.render();
          return null;
        },
      });
    });
  }

  private trade(to: VisitedPlayer, theirs: FishSave) {
    sound.click();
    this.pickMyPet(`Trade for ${theirs.name}`, `Which of your pets do you offer ${to.name} for ${theirs.name} the ${petLabel(theirs)}?`, (mine) => {
      popup({
        title: "Offer a Trade?",
        text: `${to.name} gets ${mine.name} the ${petLabel(mine)} and you get ${theirs.name} the ${petLabel(theirs)}, if ${to.name} says yes. ${mine.name} waits at the pet post office until then.`,
        ok: "Send Offer",
        onOk: async () => {
          const err = await this.mp.send(to, mine, theirs);
          if (err) return err;
          this.host.toast(`Trade offer sent to ${to.name}!`, "swap");
          this.render();
          return null;
        },
      });
    });
  }

  /** a list of your living pets, each with its picture; calls onPick with the chosen one */
  private pickMyPet(title: string, text: string, onPick: (p: PetRef) => void) {
    const mine = this.host.myPets();
    const p = popupFrame(`<div class="pill mp-pick"><h2></h2><p></p><div class="choices"></div><div class="actions"><button class="btn">Cancel</button></div></div>`, title, mine.length ? text : "You have no pets to send right now.", () => p.close());
    const { wrap, close } = p;
    const list = wrap.querySelector(".choices")!;
    for (const { pet, tank } of mine) {
      const b = el("button", "btn choice mp-choice");
      b.appendChild(this.petImg(pet));
      const m = el("span", "mp-pet-main");
      m.appendChild(el("b", "", pet.name));
      m.appendChild(el("small", "", `${petLabel(pet)} · ${tank}`));
      b.appendChild(m);
      b.addEventListener("click", () => {
        close();
        onPick({ id: pet.id, species: pet.species, name: pet.name, variant: pet.variant, seed: pet.seed, grow: pet.grow });
      });
      list.appendChild(b);
    }
    wrap.querySelector(".actions button")!.addEventListener("click", close);
    p.show();
  }

  // ---- your name ------------------------------------------------------------------------------------------------
  /** ask for a player name: at the first start (`first`), or to pick / change it from the Players sheet */
  askName(first: boolean) {
    const current = this.mp.name ?? "";
    popup({
      title: first ? "Welcome to Vivaria!" : current ? "Your Player Name" : "Pick a Player Name",
      text: first
        ? "What's your player name? Other players see it when they visit your habitats, and you can send each other pets."
        : "Other players see this name when they visit your habitats.",
      input: current,
      cancel: first ? "Later" : "Cancel",
      ok: first ? "Let's Go" : "Save",
      onCancel: first ? () => this.mp.skip() : undefined,
      onOk: async (raw) => {
        const bad = nameProblem(raw);
        if (bad) return bad;
        try {
          if (this.mp.profile) await this.mp.rename(raw);
          else await this.mp.register(raw);
          this.host.toast(`Hi ${this.mp.name}!`, "wave");
        } catch (e) {
          if (!(e instanceof ApiError) || e.status !== 0) return e instanceof Error ? e.message : "Something went wrong.";
          if (this.mp.profile) return "Can't reach the server right now. Try again in a bit.";
          // no server right now: keep the name and sign up as soon as it answers
          this.mp.queueName(raw);
          this.host.toast(`Hi ${this.mp.name}! You'll show up for other players once the game can reach the server.`, "wave");
        }
        if (this.panels.isShown("playersPanel")) {
          if (this.view.kind === "tabs" && !this.friends) void this.loadFriends();
          this.render();
        }
        return null;
      },
    });
  }
}

/**
 * A small in-game popup whose OK runs an async action: the buttons wait while it runs, and an error message it
 * returns is shown in the popup instead of closing it. With `input`, a text field (max 16 characters) is shown.
 */
function popup(o: { title: string; text: string; ok: string; cancel?: string; input?: string; inputMode?: string; onOk: (value: string) => Promise<string | null>; onCancel?: () => void }) {
  const p = popupFrame(`<div class="pill"><h2></h2><p></p>${o.input !== undefined ? '<input type="text" maxlength="16" autocomplete="off" spellcheck="false" autocapitalize="words">' : ""}<p class="mp-err" hidden></p><div class="actions"><button class="btn"></button><button class="btn primary"></button></div></div>`, o.title, o.text, () => dismiss());
  const { wrap, close } = p;
  const field = wrap.querySelector<HTMLInputElement>("input");
  if (field) {
    field.value = o.input!;
    if (o.inputMode) field.inputMode = o.inputMode;
  }
  const errEl = wrap.querySelector<HTMLElement>(".mp-err")!;
  const [cancel, ok] = wrap.querySelectorAll<HTMLButtonElement>(".actions button");
  cancel.textContent = o.cancel ?? "Cancel";
  ok.textContent = o.ok;
  const dismiss = () => {
    if (ok.disabled) return;
    close();
    o.onCancel?.();
  };
  const accept = async () => {
    if (ok.disabled) return;
    const v = field ? field.value.trim().slice(0, 16) : "";
    if (field && !v) return field.focus();
    ok.disabled = cancel.disabled = true;
    const label = ok.textContent;
    ok.textContent = "…";
    const err = await o.onOk(v);
    if (!err) return close();
    ok.disabled = cancel.disabled = false;
    ok.textContent = label;
    errEl.hidden = false;
    errEl.textContent = err;
    field?.focus();
  };
  cancel.addEventListener("click", dismiss);
  field?.addEventListener("input", () => (errEl.hidden = true)); // the last error was about the old text
  ok.addEventListener("click", () => void accept());
  if (field) popupField(field, () => void accept(), dismiss);
  p.show();
  if (field) {
    field.focus();
    field.select();
  }
}
