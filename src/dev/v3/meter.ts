// Counts the frames the browser really shows, in slices of 10 seconds, and turns them into numbers to compare.

export interface Slice {
  /** seconds into the test */
  at: number;
  fps: number;
  /** frames a second over the slowest 1% of the frames */
  low: number;
  /** the longest single frame, ms */
  worst: number;
  /** the game's own work per frame, ms (the rest of a frame is the graphics chip's, or waiting for the screen) */
  work: number;
  /** render resolution: picture pixels per screen point */
  sharp: number;
}
export interface Summary {
  fps: number;
  low: number;
  worst: number;
  /** the slowest 10 seconds */
  slowest: number;
  work: number;
  /** frames that took more than 50 ms: hitches you can see */
  hitches: number;
}

const SLICE = 10_000;
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const lowOf = (gaps: number[]) => {
  const slow = [...gaps].sort((a, b) => b - a).slice(0, Math.max(1, Math.ceil(gaps.length / 100)));
  return 1000 / mean(slow);
};

export class Meter {
  readonly slices: Slice[] = [];
  private all: number[] = [];
  private gaps: number[] = [];
  private works: number[] = [];
  private last = 0;
  private ms = 0;
  private work = 0;
  /** how often the page was hidden while it ran (that time is left out) */
  breaks = 0;
  on = false;

  constructor(private readonly sharp: () => number) {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.on) this.breaks++;
      this.last = 0;
    });
  }
  start() {
    this.on = true;
    this.last = 0;
  }
  /** ms the game's code took this frame */
  worked(ms: number) {
    this.work += ms;
  }
  /** once per shown frame, with the browser's own time for it */
  frame(t: number) {
    if (!this.on || document.hidden) return;
    const gap = this.last ? t - this.last : 0;
    this.last = t;
    const work = this.work;
    this.work = 0;
    if (gap <= 0) return;
    this.gaps.push(gap);
    this.all.push(gap);
    this.works.push(work);
    this.ms += gap;
    if (this.ms >= (this.slices.length + 1) * SLICE) this.close();
  }
  private close() {
    if (!this.gaps.length) return;
    this.slices.push({ at: Math.round(this.ms / 1000), fps: 1000 / mean(this.gaps), low: lowOf(this.gaps), worst: Math.max(...this.gaps), work: mean(this.works), sharp: this.sharp() });
    this.gaps = [];
    this.works = [];
  }
  get seconds() {
    return this.ms / 1000;
  }
  get now() {
    return this.gaps.length > 10 ? 1000 / mean(this.gaps.slice(-60)) : this.slices.at(-1)?.fps ?? 0;
  }
  finish(): Summary {
    this.on = false;
    if (this.gaps.length > 30) this.close();
    let worst = 0, hitches = 0;
    for (const g of this.all) {
      worst = Math.max(worst, g);
      if (g > 50) hitches++;
    }
    return { fps: 1000 / mean(this.all), low: lowOf(this.all), worst, slowest: Math.min(...this.slices.map((s) => s.fps)), work: mean(this.slices.map((s) => s.work)), hitches };
  }
}
