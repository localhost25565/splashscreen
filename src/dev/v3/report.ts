// What one measurement leaves behind, and how the start page (menu.tsx) words it.
import type { Slice, Summary } from "./meter";
import { PARTS, type Part } from "./parts";
import type { Gfx, TankId } from "./tanks";

export interface Report {
  when: string;
  tank: TankId;
  gfx: Gfx;
  how: "today" | "look" | "fiber" | "moved";
  /** in the cost test: what was left out, and which run of the test it belongs to */
  part?: Part;
  set?: string;
  minutes: number;
  total: Summary;
  slices: Slice[];
  /** times the page was hidden during it */
  breaks: number;
  /** the tank was as full at the end as at the start */
  kept: boolean;
  pets: number;
  items: number;
  screen: string;
  installed: boolean;
  chip: string;
  browser: string;
}
export const HOW = { today: "Before the move", look: "New look", fiber: "React Three Fiber test", moved: "After the move" };
export const device = (r: Report) => (/iPhone/.test(r.browser) ? `iPhone, ${r.installed ? "installed" : "Safari"}` : /Edg\//.test(r.browser) ? "Edge" : /Chrome\//.test(r.browser) ? "Chrome" : "Other browser");
export const n = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "?");
/** the slices gathered into minutes */
export function minutes(r: Report) {
  const out: { m: number; fps: number; slowest: number; worst: number; work: number; sharp: number }[] = [];
  for (let i = 0; i < r.slices.length; i += 6) {
    const s = r.slices.slice(i, i + 6), avg = (f: (x: Slice) => number) => s.reduce((a, x) => a + f(x), 0) / s.length;
    out.push({ m: i / 6 + 1, fps: avg((x) => x.fps), slowest: Math.min(...s.map((x) => x.low)), worst: Math.max(...s.map((x) => x.worst)), work: avg((x) => x.work), sharp: s.at(-1)!.sharp });
  }
  return out;
}

/** a cost test: what each part left out saves, in ms a frame (the fair measure: frames a second count for less the more there are) */
export interface Costs {
  first: Report;
  rows: { name: string; fps: number; ms: number; worst: number; saves: number | null; ok: boolean }[];
}
export function costs(all: Report[]): Costs[] {
  const sets = new Map<string, Report[]>();
  for (const r of all) if (r.part) sets.set(r.set ?? "", [...(sets.get(r.set ?? "") ?? []), r]);
  return [...sets.values()].map((rs) => {
    const ms = (r: Report) => 1000 / r.total.fps, whole = rs.filter((r) => r.part === "all");
    const base = whole.length ? whole.reduce((a, r) => a + ms(r), 0) / whole.length : NaN;
    const row = (r: Report) => ({ name: PARTS[r.part!] ?? r.part!, fps: r.total.fps, ms: ms(r), worst: r.total.worst, saves: r.part === "all" || !whole.length ? null : base - ms(r), ok: r.kept && !r.breaks });
    return { first: rs[0], rows: rs.map(row) };
  });
}
export const costTitle = ({ first: r }: Costs) => `What each part costs | ${r.tank} gal | ${r.gfx} | ${device(r)} | sharpness 1.00, screen ${r.screen}`;
export const saved = (x: number | null) => (x === null ? "" : `${x < 0 ? "-" : ""}${n(Math.abs(x))} ms`);

/** everything as plain text, to paste into a chat: the cost tests first, short enough for one photo */
export function asText(all: Report[]): string {
  const short = costs(all).reverse().map((c) => [costTitle(c), ...c.rows.map((r) => `  ${r.name.padEnd(34)}${n(r.fps).padStart(6)} fps ${n(r.ms).padStart(6)} ms a frame, longest ${n(r.worst, 0).padStart(4)}${r.saves === null ? "" : `, saves ${saved(r.saves)}`}${r.ok ? "" : " (DISTURBED)"}`), `  ${c.first.chip}`].join("\n"));
  return [...short, ...all.filter((r) => !r.part).map((r) => [
    `${HOW[r.how]} | ${r.tank} gal | ${r.gfx} | ${device(r)} | ${n(r.minutes)} min`,
    `  average ${n(r.total.fps)} fps, slowest 10 s ${n(r.total.slowest)} fps, slowest 1% of frames ${n(r.total.low)} fps, longest frame ${n(r.total.worst, 0)} ms, ${r.total.hitches} hitches, game work ${n(r.total.work)} ms a frame`,
    `  ${r.pets} pets, ${r.items} items${r.kept ? "" : " (CHANGED during the test)"}${r.breaks ? `, page hidden ${r.breaks} times` : ""}; screen ${r.screen}; ${r.chip}`,
    `  by minute (average fps / slowest 1% / sharpness): ${minutes(r).map((m) => `${m.m}: ${n(m.fps, 0)}/${n(m.slowest, 0)}/${n(m.sharp, 2)}`).join("  ")}`,
    `  ${r.browser}`,
  ].join("\n"))].join("\n\n");
}
