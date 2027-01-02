// The pieces the React menus are made of: rows, switches, choices, sliders and buttons. Each is at least 44 px to a finger
// and tighter under a mouse; every one works from the keyboard. Classes are Tailwind's (tailwind.css).
import { useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { sound } from "#audio";
import { icon, type IconName } from "#ui/icons";
import { roll } from "#ui/rolling";

export function Icon({ name, big }: { name: IconName; big?: boolean }) {
  return <span className={big ? "tw:flex tw:text-[19px]" : "tw:flex"} aria-hidden dangerouslySetInnerHTML={{ __html: icon(name) }} />;
}

/** a card of rows, with a hairline between them */
export function Card({ children, danger }: { children: ReactNode; danger?: boolean }) {
  return (
    <div className={`tw:mb-3 tw:rounded-[18px] tw:px-3.5 tw:divide-y tw:divide-line tw:inset-ring ${danger ? "tw:bg-bad/7 tw:inset-ring-bad/30" : "tw:bg-card tw:inset-ring-line"}`}>{children}</div>
  );
}

const ROW = "tw:flex tw:w-full tw:min-h-14 tw:items-center tw:justify-between tw:gap-3 tw:px-0 tw:py-2 tw:text-left tw:pointer-fine:min-h-12";

function Words({ title, sub }: { title: string; sub?: ReactNode }) {
  return (
    <span className="tw:min-w-0 tw:flex-1">
      <span className="tw:block tw:text-[15px] tw:leading-snug tw:font-semibold">{title}</span>
      {sub && <span className="tw:mt-0.5 tw:block tw:text-[12.5px] tw:leading-snug tw:text-dim">{sub}</span>}
    </span>
  );
}

/** a name (and a line about it), with something to press at its right; `below`: what goes under both */
export function Row({ title, sub, children, below }: { title: string; sub?: ReactNode; children?: ReactNode; below?: ReactNode }) {
  return (
    <div>
      <div className={ROW}><Words title={title} sub={sub} />{children}</div>
      {below && <div className="tw:pb-3">{below}</div>}
    </div>
  );
}

/** an on/off setting: the whole row is the switch */
export function Switch({ title, sub, on, set, disabled }: { title: string; sub?: ReactNode; on: boolean; set(on: boolean): void; disabled?: boolean }) {
  return (
    <div>
      <button type="button" role="switch" aria-checked={on} aria-label={title} disabled={disabled} onClick={() => set(!on)} className={`${ROW} tw:disabled:cursor-default tw:disabled:opacity-50`}>
        <Words title={title} sub={sub} />
        <span className={`tw:relative tw:h-[28px] tw:w-[50px] tw:flex-none tw:rounded-full tw:transition-colors ${on ? "tw:bg-moss" : "tw:bg-ink/24"}`}>
          <span className={`tw:absolute tw:top-[3px] tw:left-[3px] tw:size-[22px] tw:rounded-full tw:bg-ink tw:transition-transform tw:duration-300 ${on ? "tw:translate-x-[22px]" : ""}`} />
        </span>
      </button>
    </div>
  );
}

const BOX = "tw:grid tw:gap-1 tw:rounded-[14px] tw:bg-soft tw:p-1 tw:inset-ring tw:inset-ring-line";
const picked = (on: boolean) => (on ? "tw:bg-gold/16 tw:text-gold tw:inset-ring tw:inset-ring-gold/45" : "tw:text-dim tw:hover:text-ink");

/** arrow keys go through the choices, as in any group of radio buttons */
function arrows(e: KeyboardEvent<HTMLElement>, columns: number) {
  const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }[e.key];
  if (!step) return;
  const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=radio]")];
  const to = all[all.indexOf(document.activeElement as HTMLButtonElement) + step];
  e.preventDefault();
  e.stopPropagation(); // (the arrows also turn the view)
  if (!to) return;
  to.focus();
  to.click();
}

interface Choices<T extends string> { label: string; options: readonly (readonly [value: T, name: string, icon?: IconName])[]; value: T; pick(v: T): void }

/** one of a few, side by side; `wide`: as wide as there is room */
export function Choice<T extends string>({ label, options, value, pick, wide }: Choices<T> & { wide?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={(e) => arrows(e, 1)} className={`${BOX} ${wide ? "tw:min-w-0 tw:flex-1" : "tw:flex-none"} ${options.length > 3 ? "tw:auto-cols-auto" : "tw:auto-cols-fr"} tw:grid-flow-col`}>
      {options.map(([v, name]) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => pick(v)} className={`tw:min-h-10 ${wide ? "tw:min-w-0 tw:px-1 tw:text-[12.5px] tw:sm:text-[13.5px]" : "tw:min-w-14 tw:px-2 tw:text-[13.5px]"} tw:rounded-[11px] tw:font-semibold tw:transition-colors tw:pointer-fine:min-h-8 ${picked(v === value)}`}>{name}</button>
      ))}
    </div>
  );
}

/** what a list is narrowed down to, with how many there are of each: as many to a row as fit */
export function Filters<T extends string>({ label, options, value, pick }: { label: string; options: readonly (readonly [value: T, name: string, count: number])[]; value: T; pick(v: T): void }) {
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={(e) => arrows(e, 1)} className="tw:flex tw:flex-wrap tw:gap-1 tw:sm:gap-1.5">
      {options.map(([v, name, n]) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => v !== value && pick(v)} className={`tw:flex tw:min-h-10 tw:items-center tw:gap-1 tw:rounded-full tw:px-2.5 tw:text-[12.5px] tw:font-semibold tw:whitespace-nowrap tw:sm:gap-1.5 tw:sm:px-3 tw:sm:text-[13px] tw:transition-colors tw:pointer-fine:min-h-8.5 ${v === value ? picked(true) : "tw:bg-soft tw:text-dim tw:hover:text-ink"}`}>
          {name}<Roll text={String(n)} className="tw:text-[12px] tw:font-medium tw:tabular-nums tw:opacity-75" />
        </button>
      ))}
    </div>
  );
}

/** one of several, three in a row: with a picture each, or (`map`) as places on a little map of the screen */
export function Tiles<T extends string>({ label, options, value, pick, map }: Choices<T> & { map?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={(e) => arrows(e, 3)} className={`${BOX} tw:grid-cols-3`}>
      {options.map(([v, name, ic]) => {
        const on = v === value;
        return (
          <button key={v} type="button" role="radio" aria-checked={on} aria-label={map ? name : undefined} onClick={() => pick(v)} className={`tw:flex tw:flex-col tw:items-center tw:justify-center tw:gap-1 tw:rounded-[11px] tw:text-xs tw:leading-tight tw:font-semibold tw:transition-colors ${map ? "tw:h-11 tw:pointer-fine:h-8" : "tw:min-h-14 tw:px-1 tw:py-1.5"} ${picked(on)}`}>
            {map ? <span className={`tw:h-2 tw:rounded-full ${on ? "tw:w-6 tw:bg-gold" : "tw:w-2 tw:bg-dim"}`} /> : <><Icon name={ic!} big />{name}</>}
          </button>
        );
      })}
    </div>
  );
}

/** a number to drag (0 to 100 in steps of 5, unless told otherwise); it clicks when let go of */
export function Slider({ label, value, set, done, disabled, min = 0, max = 100, step = 5, text = `${value}%` }: { label: string; value: number; set(v: number): void; done?(): void; disabled?: boolean; min?: number; max?: number; step?: number; text?: string }) {
  const end = () => {
    sound.click();
    done?.();
  };
  return (
    <input type="range" min={min} max={max} step={step} aria-label={label} aria-valuetext={text} value={value} disabled={disabled} onChange={(e) => set(+e.target.value)} onPointerUp={end} onKeyUp={(e) => e.key.startsWith("Arrow") && end()} style={{ "--fill": `${((value - min) / (max - min)) * 100}%`, height: 36, margin: 0 } as CSSProperties} className="tw:block tw:w-full" />
  );
}

export function Button({ children, onClick, kind = "plain", wide, disabled, label }: { children: ReactNode; onClick(): void; kind?: "plain" | "main" | "danger"; wide?: boolean; disabled?: boolean; /** its name read aloud, where its words alone don't say enough */ label?: string }) {
  const look = { plain: "tw:bg-soft tw:text-ink tw:inset-ring tw:inset-ring-line tw:hover:bg-ink/13", main: "tw:bg-gold tw:text-night", danger: "tw:bg-bad/17 tw:text-bad tw:hover:bg-bad/27" }[kind];
  return (
    <button type="button" disabled={disabled} aria-label={label} onClick={onClick} className={`tw:min-h-11 tw:rounded-[13px] tw:px-3.5 tw:text-[13.5px] tw:font-semibold tw:whitespace-nowrap tw:transition-colors tw:disabled:cursor-default tw:disabled:opacity-50 tw:pointer-fine:min-h-9 ${wide ? "tw:flex-1" : "tw:flex-none"} ${look}`}>{children}</button>
  );
}

/** a line of text to type; Enter is `go` */
export function Field({ label, value, set, go, placeholder, max }: { label: string; value: string; set(v: string): void; go(): void; placeholder: string; max: number }) {
  return (
    // (16 px text: iPhones zoom in on anything smaller)
    <input type="text" aria-label={label} maxLength={max} placeholder={placeholder} autoCapitalize="characters" autoComplete="off" spellCheck={false} value={value} onChange={(e) => set(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} className="tw:min-h-11 tw:min-w-0 tw:flex-1 tw:rounded-[13px] tw:border-0 tw:bg-black/22 tw:px-3.5 tw:text-base tw:font-semibold tw:tracking-[.12em] tw:text-ink tw:uppercase tw:inset-ring tw:inset-ring-ink/20 tw:placeholder:text-dim tw:pointer-fine:min-h-9" />
  );
}

export const Buttons = ({ children }: { children: ReactNode }) => <div className="tw:flex tw:gap-2">{children}</div>;

/** a picture drawn by ui/thumbs.ts: `draw` puts it in the <img>, again whenever `id` says it is another one */
export function Pic({ id, draw, cover }: { id: string; draw(img: HTMLImageElement): void; cover?: boolean }) {
  const img = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => void draw(img.current!), [id]);
  return <img ref={img} alt="" className={`tw:block tw:size-full ${cover ? "tw:object-cover" : "tw:object-contain"}`} />;
}
/** what a picture stands in */
export const STAGE = "tw:relative tw:block tw:flex-none tw:overflow-hidden tw:bg-(image:--water)";

/** a number (with its words) that rolls to its new value. React leaves the text alone: ui/rolling.ts writes it */
export function Roll({ text, className }: { text: string; className?: string }) {
  const el = useRef<HTMLSpanElement>(null), first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) el.current!.textContent = text;
    else roll(el.current!, text);
    first.current = false;
  }, [text]);
  return <span ref={el} className={className} />;
}

export type Tone = "good" | "warn" | "bad" | "info";
const TONES = { good: "tw:bg-moss/16 tw:text-leaf", warn: "tw:bg-warn/16 tw:text-warn", bad: "tw:bg-bad/17 tw:text-bad", info: "tw:bg-info/16 tw:text-info" };
/** how full something is, 0 to 100 */
export function Bar({ pct, tone = "good" }: { pct: number; tone?: Tone }) {
  return (
    <span className="tw:block tw:h-1.5 tw:min-w-0 tw:flex-1 tw:overflow-hidden tw:rounded-full tw:bg-ink/14">
      <span style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} className={`tw:block tw:h-full tw:rounded-full tw:transition-[width] tw:duration-500 ${{ good: "tw:bg-fill", warn: "tw:bg-warn", bad: "tw:bg-bad", info: "tw:bg-info" }[tone]}`} />
    </span>
  );
}

/** a small tag: a state or a count */
export function Tag({ children, tone }: { children: ReactNode; tone?: Tone }) {
  return <span className={`tw:inline-flex tw:flex-none tw:items-center tw:gap-1 tw:rounded-full tw:px-2 tw:py-1 tw:text-[11.5px] tw:leading-none tw:font-semibold tw:whitespace-nowrap ${tone ? TONES[tone] : "tw:bg-soft tw:text-ink"}`}>{children}</span>;
}
/** a line that tells the player something about this very thing */
export function Note({ children, tone }: { children: ReactNode; tone: Tone }) {
  return <span className={`tw:block tw:rounded-xl tw:px-3 tw:py-2 tw:text-[13px] tw:leading-snug tw:font-medium ${TONES[tone]}`}>{children}</span>;
}

/** a heading over what belongs together, with a count and something to press at its right */
export function Section({ title, count, aside, children }: { title: string; count?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="tw:mb-4">
      <div className="tw:mb-2 tw:flex tw:min-h-8 tw:items-center tw:gap-2 tw:px-1">
        <span role="heading" aria-level={3} className={HEADING}>{title}</span>
        {count !== undefined && <span className="tw:text-[13px] tw:font-semibold tw:text-dim tw:tabular-nums">{count}</span>}
        <span className="tw:flex-1" />
        {aside}
      </div>
      {children}
    </section>
  );
}
export const HEADING = "tw:text-[15px] tw:font-semibold tw:text-ink";

/** nothing here: why, and what would fill it */
export const Empty = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="tw:grid tw:justify-items-center tw:gap-1.5 tw:rounded-[18px] tw:px-6 tw:py-6 tw:text-center tw:inset-ring tw:inset-ring-line">
    <span className="tw:text-[15px] tw:font-semibold">{title}</span>
    <span className="tw:max-w-75 tw:text-[13.5px] tw:leading-snug tw:text-dim">{children}</span>
  </div>
);

/** facts in small tiles, two or more to a row: a label, the answer, and a line about it */
export function Facts({ items }: { items: (readonly [label: string, value: ReactNode, sub?: string, bad?: boolean])[] }) {
  return (
    <div className="tw:grid tw:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] tw:gap-2">
      {items.map(([label, value, sub, bad]) => (
        <div key={label} className={`tw:rounded-[14px] tw:px-3 tw:py-2.5 tw:inset-ring ${bad ? "tw:bg-bad/10 tw:inset-ring-bad/40" : "tw:bg-card tw:inset-ring-line"}`}>
          <span className="tw:block tw:text-[12px] tw:text-dim">{label}</span>
          <span className="tw:block tw:text-[14.5px] tw:leading-snug tw:font-semibold">{value}</span>
          {sub && <span className="tw:mt-0.5 tw:block tw:text-[12.5px] tw:leading-snug tw:text-dim">{sub}</span>}
        </div>
      ))}
    </div>
  );
}

/** which end of the prices comes first */
export function PriceSort({ high, set }: { high: boolean; set(high: boolean): void }) {
  return (
    <button type="button" data-key="sort" aria-label={high ? "Price: High to Low" : "Price: Low to High"} data-tip="" onClick={() => set(!high)} className="tw:flex tw:min-h-12 tw:flex-none tw:items-center tw:gap-0.5 tw:rounded-[14px] tw:bg-soft tw:px-2.5 tw:sm:px-3 tw:text-[13px] tw:font-semibold tw:text-ink tw:inset-ring tw:inset-ring-line tw:hover:bg-ink/13 tw:pointer-fine:min-h-10">
      <span className="tw:sm:hidden">$</span><span className="tw:max-sm:hidden">Price</span>
      <svg viewBox="0 0 24 24" aria-hidden className={`tw:size-4 tw:fill-none tw:stroke-gold tw:stroke-[2.6] tw:transition-transform tw:duration-300 ${high ? "tw:rotate-180" : ""}`} strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
    </button>
  );
}

/** the cards of the Shop and the Market: as many to a row as there is room for */
export const Cards = ({ children }: { children: ReactNode }) => <div className="tw:grid tw:grid-cols-[repeat(auto-fill,minmax(var(--card-w,148px),1fr))] tw:gap-x-[var(--card-gap,10px)] tw:gap-y-[var(--card-row,var(--card-gap,10px))]">{children}</div>;
export const CARD = "tw:flex tw:flex-col tw:rounded-[18px] tw:bg-card tw:p-2 tw:text-left tw:inset-ring tw:inset-ring-line";

/** the room left for plants and decor in this habitat */
export function Room({ used, max, hard }: { used: number; max: number; hard?: { used: number; max: number } }) {
  return (
    <div className="tw:mb-3 tw:rounded-[14px] tw:bg-card tw:px-3.5 tw:py-2.5 tw:text-[13px] tw:font-semibold tw:inset-ring tw:inset-ring-line">
      <span className="tw:flex tw:items-center tw:gap-3">
        <span>Room Here</span>
        <Bar pct={(used / max) * 100} tone={used >= max ? "bad" : "good"} />
        <Roll text={`${used} / ${max}`} className={used >= max ? "tw:text-bad" : "tw:text-dim"} />
      </span>
      {hard && <span className="tw:mt-1 tw:block tw:text-[12.5px] tw:font-medium tw:text-dim">Stone & Wood: <Roll text={`${hard.used} / ${hard.max}`} /></span>}
    </div>
  );
}

const CHEVRON = { right: "M9 5.5l6.5 6.5-6.5 6.5", down: "M6.5 9.5l5.5 5.5 5.5-5.5" };
export const Chevron = ({ to, className = "" }: { to: keyof typeof CHEVRON; className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden className={`tw:size-4.5 tw:flex-none tw:fill-none tw:stroke-gold tw:stroke-[2.4] ${className}`} strokeLinecap="round" strokeLinejoin="round"><path d={CHEVRON[to]} /></svg>
);

/** settings that fold away under their name and a line saying how they are set */
export function Fold({ title, sub, open, toggle, children }: { title: string; sub: ReactNode; open: boolean; toggle(): void; children: ReactNode }) {
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={toggle} className={ROW}>
        <Words title={title} sub={sub} />
        <Chevron to="down" className={`tw:transition-transform tw:duration-300 ${open ? "tw:rotate-180" : ""}`} />
      </button>
      <div inert={!open} className={`tw:grid tw:transition-[grid-template-rows] tw:duration-300 ${open ? "tw:grid-rows-[1fr]" : "tw:grid-rows-[0fr]"}`}>
        <div className="tw:min-h-0 tw:overflow-hidden tw:divide-y tw:divide-line">{children}</div>
      </div>
    </div>
  );
}

/** an element that lives outside React and keeps itself up to date as the tank runs */
export function Live({ el }: { el: HTMLElement }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    box.current!.append(el);
    return () => el.remove();
  }, [el]);
  return <div ref={box} />;
}

/** how a pet (or part of it) is doing: green, amber below 45, red below 25 */
export function Meter({ label, value }: { label: string; value: number }) {
  const v = Math.round(value), tone = v < 25 ? "bad" : v < 45 ? "warn" : "good";
  return (
    <span className="tw:min-w-0 tw:flex-1">
      <span className="tw:mb-1 tw:flex tw:items-baseline tw:justify-between tw:text-[12px] tw:leading-tight">
        <span className="tw:text-dim">{label}</span>
        <Roll text={`${v}%`} className={`tw:font-semibold tw:tabular-nums ${{ good: "", warn: "tw:text-warn", bad: "tw:text-bad" }[tone]}`} />
      </span>
      <Bar pct={v} tone={tone} />
    </span>
  );
}
