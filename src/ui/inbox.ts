// Notification inbox: the messages that matter (deaths, sickness, escapes, babies, sales and gifts) kept so they can be
// read again. Quick feedback ("Bought it!", "Replanted!") stays a toast only; hud.notify() shows the toast and keeps a
// copy here, so a banner pushed out by the next ones, or shown while you looked away, isn't lost.
// Kept on this device only, like the comfort settings: it isn't part of the save, so backups and cloud sync leave it out.
import { sound } from "#audio";
import { icon, iconLine, isIcon, type IconName } from "./icons";
import { $ } from "./hud";
import { roll } from "./rolling";
import type { Panels } from "./panels";

const KEY = "vivaria.inbox.v1";
/** things already announced once (a friend's offer), so they aren't announced again on the next visit */
const SEEN_KEY = "vivaria.inboxSeen.v1";
/** the newest this many are kept */
const MAX = 50;
/** and none older than this */
const MAX_AGE = 14 * 24 * 3600 * 1000;

/** where a message's button goes: Supplies (out of food), the Friends sheet, or one pet's card in the tank it lives in */
export type InboxGo = "supplies" | "friends" | { pet: number };

export interface InboxEntry {
  id: number;
  /** when (real time, ms) */
  at: number;
  msg: string;
  ic: IconName;
  /** the tank it happened in, when it was about one tank: its index and name at the time */
  tank?: number;
  tankName?: string;
  /** the same message again while unread: one line with a count */
  n: number;
  read: boolean;
  go?: InboxGo;
}

/** what notify() knows about where the game is: the tank on screen */
export interface InboxWhere {
  tank: number;
  name: string;
}

function readGo(v: unknown): InboxGo | undefined {
  if (v === "supplies" || v === "friends") return v;
  if (v && typeof v === "object" && Number.isInteger((v as { pet?: unknown }).pet)) return { pet: (v as { pet: number }).pet };
  return undefined;
}

/** read the stored list, dropping anything malformed (it's only ever written by this file, but storage can be edited) */
function load(): InboxEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    const out: InboxEntry[] = [];
    for (const e of raw) {
      if (!e || typeof e !== "object" || typeof e.msg !== "string" || !Number.isFinite(e.at) || !Number.isInteger(e.id)) continue;
      out.push({
        id: e.id,
        at: e.at,
        msg: e.msg.slice(0, 600),
        ic: isIcon(e.ic) ? e.ic : "info",
        tank: Number.isInteger(e.tank) ? e.tank : undefined,
        tankName: typeof e.tankName === "string" ? e.tankName.slice(0, 60) : undefined,
        n: Number.isInteger(e.n) && e.n > 0 ? Math.min(e.n, 999) : 1,
        read: e.read === true,
        go: readGo(e.go),
      });
    }
    return out;
  } catch {
    return [];
  }
}

/** the inbox's messages, newest first */
export class Inbox {
  private list: InboxEntry[] = load();
  private nextId = this.list.reduce((m, e) => Math.max(m, e.id), 0) + 1;
  private listeners: (() => void)[] = [];
  private seen: string[] = (() => {
    try {
      const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(-200) : [];
    } catch {
      return [];
    }
  })();

  constructor() {
    this.prune();
  }

  get entries(): readonly InboxEntry[] {
    return this.list;
  }
  get unread() {
    return this.list.filter((e) => !e.read).length;
  }
  onChange(f: () => void) {
    this.listeners.push(f);
  }

  add(msg: string, ic: IconName, where: InboxWhere | null, go?: InboxGo) {
    // the same message still unread (in the same tank): bump it to the top with a count instead of a second line
    const k = this.list.findIndex((e) => !e.read && e.msg === msg && e.tank === where?.tank);
    if (k >= 0) {
      const [e] = this.list.splice(k, 1);
      e.n = Math.min(999, e.n + 1);
      e.at = Date.now();
      if (go) e.go = go;
      this.list.unshift(e);
    } else {
      this.list.unshift({ id: this.nextId++, at: Date.now(), msg, ic, tank: where?.tank, tankName: where?.name, n: 1, read: false, go });
    }
    this.changed();
  }

  /** true the first time this key is asked about on this device (then remembered: the last 200 keys) */
  firstTime(key: string) {
    if (this.seen.includes(key)) return false;
    this.seen = [...this.seen, key].slice(-200);
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(this.seen));
    } catch {
      /* private mode */
    }
    return true;
  }

  markAllRead() {
    if (!this.list.some((e) => !e.read)) return;
    for (const e of this.list) e.read = true;
    this.changed();
  }
  remove(id: number) {
    this.list = this.list.filter((e) => e.id !== id);
    this.changed();
  }
  clear() {
    this.list = [];
    this.changed();
  }

  private prune() {
    const old = Date.now() - MAX_AGE;
    this.list = this.list.filter((e) => e.at >= old).slice(0, MAX);
  }
  private changed() {
    this.prune();
    try {
      localStorage.setItem(KEY, JSON.stringify(this.list));
    } catch {
      /* private mode or full: kept until the page reloads */
    }
    for (const f of this.listeners) f();
  }
}

/** "Just Now", "5 Min Ago", "3 Hr Ago", "Yesterday 4:05 PM", "Mon 9:12 AM", "Dec 3" */
export function when(at: number, now = Date.now()) {
  const s = (now - at) / 1000;
  if (s < 60) return "Just Now";
  if (s < 3600) return `${Math.floor(s / 60)} Min Ago`;
  const d = new Date(at);
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const day = (t: number) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / 86400000);
  const days = day(now) - day(at);
  if (days === 0) return s < 6 * 3600 ? `${Math.floor(s / 3600)} Hr Ago` : time;
  if (days === 1) return `Yesterday ${time}`;
  if (days < 7) return `${d.toLocaleDateString("en-US", { weekday: "short" })} ${time}`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export interface InboxHost {
  /** the sheet may open now (not in the store, the fish cam, a tank upgrade or wallpaper mode) */
  canOpen(): boolean;
  /** the tank on screen, to tell whether a pet button still points at it */
  activeTank(): number;
  /** that pet's name (as it is now), while it is alive in the tank on screen; else null */
  petName(id: number): string | null;
  openSupplies(): void;
  openFriends(): void;
  openPet(id: number): void;
}

/** The bell in the HUD (with an unread count) and the Inbox sheet it opens. */
export class InboxPanel {
  private readonly btn = $("btnInbox");
  private readonly badge = $("inboxBadge");
  private readonly body = $("inboxBody");
  /** messages still unread when the sheet opened: they keep their "new" mark until it closes */
  private fresh = new Set<number>();

  constructor(private readonly inbox: Inbox, private readonly panels: Panels, private readonly host: InboxHost) {
    this.btn.insertAdjacentHTML("afterbegin", icon("bell"));
    this.btn.addEventListener("click", () => {
      sound.click();
      if (this.panels.isShown("inboxPanel")) return this.panels.close("inboxPanel");
      if (!this.host.canOpen()) return;
      this.open();
    });
    $("inboxClear").innerHTML = icon("trash");
    $("inboxClear").addEventListener("click", () => {
      if (!this.inbox.entries.length) return;
      sound.click();
      this.inbox.clear();
    });
    inbox.onChange(() => {
      this.showBadge();
      if (this.panels.isShown("inboxPanel")) {
        for (const e of this.inbox.entries) if (!e.read) this.fresh.add(e.id);
        this.render();
        this.inbox.markAllRead(); // seen as it arrives
      }
    });
    this.showBadge();
  }

  open() {
    this.fresh = new Set(this.inbox.entries.filter((e) => !e.read).map((e) => e.id));
    this.panels.openSheet("inboxPanel");
    this.render();
    this.body.scrollTop = 0;
    this.inbox.markAllRead();
  }

  private showBadge() {
    const n = this.inbox.unread;
    roll(this.badge, n > 99 ? "99+" : String(n));
    this.badge.classList.toggle("hidden", n === 0);
    this.btn.setAttribute("aria-label", n ? `Inbox: ${n} New` : "Inbox");
  }

  render() {
    $("inboxClear").classList.toggle("hidden", !this.inbox.entries.length);
    this.body.replaceChildren(messageRows(this.inbox, this.fresh, this.host));
  }
}

/** the messages as rows, newest first (here, and in Watch mode's journal); `fresh` are the ones marked as new */
export function messageRows(inbox: Inbox, fresh: ReadonlySet<number>, host: InboxHost): HTMLElement {
  const list = inbox.entries;
  const rows = document.createElement("div");
  if (!list.length) {
    rows.className = "ib-empty";
    rows.innerHTML = `${icon("bell")}<b>No Messages</b><p>Important news about your pets lands here, so you can read it again later.</p>`;
    return rows;
  }
  // name the tank only once messages from more than one tank are in the list
  const manyTanks = new Set(list.map((e) => e.tank).filter((t) => t !== undefined)).size > 1;
  const now = Date.now();
  rows.className = "ib-rows";
  for (const e of list) {
    const row = document.createElement("div");
    row.className = "ib-row" + (fresh.has(e.id) ? " new" : "");
    const tone = /--tone:([^;"]+)/.exec(icon(e.ic))?.[1];
    if (tone) row.style.setProperty("--tone", tone);
    row.innerHTML = `<div class="ib-ic">${icon(e.ic)}</div><div class="ib-main"><p></p><small></small></div>`;
    row.querySelector("p")!.textContent = e.msg;
    const meta = [when(e.at, now), manyTanks && e.tankName ? e.tankName : "", e.n > 1 ? `×${e.n}` : ""].filter(Boolean).join(" · ");
    row.querySelector("small")!.textContent = meta;
    const go = goLabel(e, host);
    if (go) {
      const b = document.createElement("button");
      b.className = "btn ib-go";
      b.innerHTML = iconLine(go[1], go[0]);
      b.addEventListener("click", () => {
        sound.click();
        if (e.go === "supplies") host.openSupplies();
        else if (e.go === "friends") host.openFriends();
        else host.openPet(e.go!.pet);
      });
      row.querySelector(".ib-main")!.appendChild(b);
    }
    const del = document.createElement("button");
    del.className = "ib-del";
    del.setAttribute("aria-label", "Delete Message");
    del.innerHTML = icon("close");
    del.addEventListener("click", () => {
      sound.click();
      inbox.remove(e.id);
    });
    row.appendChild(del);
    rows.appendChild(row);
  }
  return rows;
}

/** the button under a message, if it can still go somewhere */
function goLabel(e: InboxEntry, host: InboxHost): [string, IconName] | null {
  if (!e.go) return null;
  if (e.go === "supplies") return ["Open Supplies", "shop"];
  if (e.go === "friends") return ["Open Friends", "players"];
  // a pet: only while it's still alive in the tank on screen (pet ids are per tank)
  const name = e.tank === host.activeTank() ? host.petName(e.go.pet) : null;
  return name === null ? null : [`See ${name}`, "fish"];
}
