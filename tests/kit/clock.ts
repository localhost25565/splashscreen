// The tests' clock and randomness. Nothing here reads the computer's own time: a test starts at the same moment every time
// and moves on only when it says so (`World.pass`).

/** when every test begins */
export const START = Date.UTC(2027, 0, 4, 9, 0, 0);

interface Timer {
  id: number;
  at: number;
  seq: number;
  every?: number;
  run: () => void;
}

export class Clock {
  now = START;
  private seq = 0;
  private timers = new Map<number, Timer>();

  add(run: () => void, ms: unknown, repeat: boolean): number {
    const wait = Math.max(1, Number(ms) || 0), id = ++this.seq;
    this.timers.set(id, { id, at: this.now + wait, seq: id, every: repeat ? wait : undefined, run });
    return id;
  }
  drop(id: unknown) {
    this.timers.delete(id as number);
  }

  /** the next timer due by `until`, already taken off the list (or put back for its next turn) */
  take(until: number): Timer | null {
    let next: Timer | null = null;
    for (const t of this.timers.values()) if (t.at <= until && (!next || t.at < next.at || (t.at === next.at && t.seq < next.seq))) next = t;
    if (!next) return null;
    this.now = Math.max(this.now, next.at);
    const due = { ...next };
    if (next.every) {
      next.at = this.now + next.every;
      next.seq = ++this.seq;
    } else this.timers.delete(next.id);
    return due;
  }

  /** a Date that tells this clock's time */
  date(): DateConstructor {
    const clock = this;
    return class extends Date {
      constructor(...a: unknown[]) {
        if (a.length) super(...(a as [number]));
        else super(clock.now);
      }
      static override now() {
        return clock.now;
      }
    } as unknown as DateConstructor;
  }
}

/** random numbers that depend only on `seed` (each user of them has its own, so one asking more often changes nothing for
 *  the others) */
export function seeded(seed: string): () => number {
  let s = Number(Bun.hash.xxHash32(seed)) | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Math with its own random numbers */
export function mathWith(random: () => number): Math {
  const m = Object.create(null);
  for (const k of Object.getOwnPropertyNames(Math)) m[k] = (Math as unknown as Record<string, unknown>)[k];
  m.random = random;
  return m;
}

export function bytesFrom(random: () => number, n: number): Uint8Array {
  return Uint8Array.from({ length: n }, () => Math.floor(random() * 256));
}
