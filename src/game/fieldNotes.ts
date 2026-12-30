// The field journal's notes: small things the pets were seen doing, and the tank's news (births, sickness, hunts), one
// sentence each with the time. Kept on this device only, like the inbox: it isn't part of the save.
import { petTitle } from "#config";
import type { Doing, Pet } from "#entities/pets";
import { journalLine } from "./activity";

const KEY = "vivaria.fieldNotes.v1";
/** the newest this many are kept, over all tanks */
const MAX = 160;
/** the same pet doing the same thing isn't noted again for this long, and small things come at most this often (ms) */
const AGAIN = 8 * 60_000;
const APART = 14_000;
/** a pet has to keep something up this long (s) before it counts: no notes about a single frame */
const LASTS = 1.2;

export interface FieldNote {
  id: number;
  /** when (real time, ms) */
  at: number;
  text: string;
  /** the tank it happened in: its place in the list and its name at the time */
  tank: number;
  tankName: string;
  /** the pet it is about, to follow it from the journal */
  pet?: number;
}

/** read the stored notes, dropping anything malformed (storage can be edited) */
function load(): FieldNote[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    const out: FieldNote[] = [];
    for (const e of raw.slice(0, MAX)) {
      if (!e || typeof e !== "object" || typeof e.text !== "string" || !Number.isFinite(e.at) || !Number.isInteger(e.id) || !Number.isInteger(e.tank)) continue;
      out.push({ id: e.id, at: e.at, text: e.text.slice(0, 240), tank: e.tank, tankName: typeof e.tankName === "string" ? e.tankName.slice(0, 60) : "", pet: Number.isInteger(e.pet) ? e.pet : undefined });
    }
    return out;
  } catch {
    return [];
  }
}

/** a message's first sentence, without a leading picture or the advice that follows it */
function firstSentence(msg: string) {
  const s = msg.replace(/^[^\p{L}\p{N}"'“]+/u, "");
  // (at least a few words in: a pet can be called "Mr. Fin")
  const end = /[.!?](?=\s)/g;
  end.lastIndex = 16;
  const m = end.exec(s);
  return (m ? s.slice(0, m.index + 1) : s).replace(/!$/, ".");
}

interface Seen { doing: Doing; for: number; noted: boolean }

export class FieldNotes {
  private list = load();
  private nextId = this.list.reduce((m, e) => Math.max(m, e.id), 0) + 1;
  private readonly listeners: (() => void)[] = [];
  private seen = new Map<number, Seen>();
  private lastNoted = new Map<string, number>();
  private lastAt = 0;
  private closed = false;
  private scan = 0;
  private since = Date.now();

  /** `where` is the tank on screen */
  constructor(private readonly where: () => { tank: number; name: string }) {}

  onChange(f: () => void) {
    this.listeners.push(f);
  }
  /** this tank's notes, newest first (a tank renamed since keeps its notes; one put in another's place starts afresh) */
  of(tank: number): FieldNote[] {
    return this.list.filter((e) => e.tank === tank);
  }

  remove(id: number) {
    this.list = this.list.filter((e) => e.id !== id);
    this.changed();
  }
  /** delete tank `tank`'s notes; the other tanks keep theirs */
  clear(tank: number) {
    this.list = this.list.filter((e) => e.tank !== tank);
    this.changed();
  }

  /** another tank is on screen: its pets are met afresh */
  reset() {
    this.seen.clear();
    this.since = Date.now();
  }
  /** a new game is starting: an empty journal (written at once, the page is about to reload) */
  forget() {
    this.closed = true;
    this.list = [];
    try { localStorage.removeItem(KEY); } catch { /* private mode */ }
  }
  /** tank `i` is gone from the list: drop its notes, and the ones after it move up a place */
  tankRemoved(i: number) {
    this.list = this.list.filter((e) => e.tank !== i).map((e) => (e.tank > i ? { ...e, tank: e.tank - 1 } : e));
    this.changed();
  }

  add(text: string, pet?: number) {
    const w = this.where();
    this.list.unshift({ id: this.nextId++, at: Date.now(), text, tank: w.tank, tankName: w.name, pet });
    this.changed();
  }

  /** the tank's news (hud.notify): its first sentence, about `pet` or the pet it names */
  news(msg: string, pets: readonly Pet[], pet?: number) {
    const text = firstSentence(msg);
    // (the longest name that appears, so "Bluebell" isn't taken for "Blue")
    let best: Pet | null = null;
    for (const p of pets) if (text.includes(p.name) && p.name.length > (best?.name.length ?? 0)) best = p;
    this.add(text, pet ?? best?.id);
  }

  /** look in on the pets a few times a second and note what's worth keeping */
  update(dt: number, pets: readonly Pet[]) {
    this.scan += dt;
    if (this.scan < 0.4) return;
    const step = this.scan;
    this.scan = 0;
    const now = Date.now();
    for (const p of pets) {
      if (p.dead) continue;
      const doing = p.doing;
      const was = this.seen.get(p.id);
      if (!was) {
        this.seen.set(p.id, { doing, for: 0, noted: false });
        // new to the tank, just now: bought, given or moved in (the young are announced by their births)
        if (p.since && p.since > this.since && now - p.since < 20_000 && !p.young) this.add(`${p.name} the ${petTitle(p.def.id, p.variant)} moved in.`, p.id);
        continue;
      }
      if (was.doing !== doing) {
        was.doing = doing;
        was.for = 0;
        was.noted = false;
        continue;
      }
      was.for += step;
      if (was.noted || was.for < LASTS) continue;
      was.noted = true;
      const line = journalLine(p, doing);
      if (!line || now - this.lastAt < APART) continue;
      const key = p.id + doing;
      if (now - (this.lastNoted.get(key) ?? 0) < AGAIN) continue;
      this.lastNoted.set(key, now);
      this.lastAt = now;
      this.add(line, p.id);
    }
  }

  private changed() {
    if (this.closed) return;
    this.list.length = Math.min(this.list.length, MAX);
    try {
      localStorage.setItem(KEY, JSON.stringify(this.list));
    } catch {
      /* private mode or full: kept until the page reloads */
    }
    for (const f of this.listeners) f();
  }
}
