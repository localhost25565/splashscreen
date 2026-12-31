// What one measurement leaves behind, and the list of them on the start page.
import type { Slice, Summary } from "./meter";
import { countOf, type Gfx, type TankId } from "./tanks";

export interface Report {
  when: string;
  tank: TankId;
  gfx: Gfx;
  how: "today" | "look" | "fiber" | "moved";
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
const HOW = { today: "Before the move", look: "New look", fiber: "React Three Fiber test", moved: "After the move" };
const device = (r: Report) => (/iPhone/.test(r.browser) ? `iPhone, ${r.installed ? "installed" : "Safari"}` : /Edg\//.test(r.browser) ? "Edge" : /Chrome\//.test(r.browser) ? "Chrome" : "Other browser");
const n = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "?");
/** the slices gathered into minutes */
function minutes(r: Report) {
  const out: { m: number; fps: number; slowest: number; worst: number; work: number; sharp: number }[] = [];
  for (let i = 0; i < r.slices.length; i += 6) {
    const s = r.slices.slice(i, i + 6), avg = (f: (x: Slice) => number) => s.reduce((a, x) => a + f(x), 0) / s.length;
    out.push({ m: i / 6 + 1, fps: avg((x) => x.fps), slowest: Math.min(...s.map((x) => x.low)), worst: Math.max(...s.map((x) => x.worst)), work: avg((x) => x.work), sharp: s.at(-1)!.sharp });
  }
  return out;
}

/** everything as plain text, to paste into a chat */
export function asText(rs: Report[]): string {
  return rs.map((r) => [
    `${HOW[r.how]} | ${r.tank} gal | ${r.gfx} | ${device(r)} | ${n(r.minutes)} min`,
    `  average ${n(r.total.fps)} fps, slowest 10 s ${n(r.total.slowest)} fps, slowest 1% of frames ${n(r.total.low)} fps, longest frame ${n(r.total.worst, 0)} ms, ${r.total.hitches} hitches, game work ${n(r.total.work)} ms a frame`,
    `  ${r.pets} pets, ${r.items} items${r.kept ? "" : " (CHANGED during the test)"}${r.breaks ? `, page hidden ${r.breaks} times` : ""}; screen ${r.screen}; ${r.chip}`,
    `  by minute (average fps / slowest 1% / sharpness): ${minutes(r).map((m) => `${m.m}: ${n(m.fps, 0)}/${n(m.slowest, 0)}/${n(m.sharp, 2)}`).join("  ")}`,
    `  ${r.browser}`,
  ].join("\n")).join("\n\n");
}

const cell = (tag: "td" | "th", text: string) => {
  const c = document.createElement(tag);
  c.textContent = text;
  return c;
};
const row = (tag: "td" | "th", cells: string[]) => {
  const tr = document.createElement("tr");
  tr.append(...cells.map((c) => cell(tag, c)));
  return tr;
};
/** the results table, newest first; a row opens to its minutes */
export function table(rs: Report[]): HTMLElement {
  const t = document.createElement("table");
  t.append(row("th", ["Test", "Tank", "Quality", "Device", "Minutes", "Average fps", "Slowest 10 s", "Slowest 1%", "Hitches"]));
  for (const r of [...rs].reverse()) {
    const tr = row("td", [HOW[r.how], `${r.tank} gal`, r.gfx === "low" ? "Low" : "High", device(r), n(r.minutes), n(r.total.fps), n(r.total.slowest), n(r.total.low), String(r.total.hitches)]);
    const more = document.createElement("tr"), td = document.createElement("td"), inner = document.createElement("table");
    td.colSpan = 9;
    inner.append(row("th", ["Minute", "Average fps", "Slowest 1%", "Longest frame", "Game's work", "Sharpness"]));
    for (const m of minutes(r)) inner.append(row("td", [String(m.m), n(m.fps), n(m.slowest), `${n(m.worst, 0)} ms`, `${n(m.work)} ms`, n(m.sharp, 2)]));
    td.append(inner);
    more.append(td);
    more.hidden = true;
    const open = document.createElement("button");
    open.textContent = "By minute";
    open.onclick = () => (more.hidden = !more.hidden);
    tr.lastElementChild!.append(" ", open);
    if (!r.kept || r.pets !== countOf(r.tank).pets) tr.className = "bad";
    t.append(tr, more);
  }
  return t;
}
