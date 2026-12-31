// The pieces the React menus are made of: rows, switches, choices, sliders and buttons. Each is at least 44 px to a finger
// and tighter under a mouse; every one works from the keyboard. Classes are Tailwind's (tailwind.css).
import { type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { sound } from "#audio";
import { icon, type IconName } from "#ui/icons";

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

/** one of a few, side by side */
export function Choice<T extends string>({ label, options, value, pick }: Choices<T>) {
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={(e) => arrows(e, 1)} className={`${BOX} tw:flex-none tw:auto-cols-fr tw:grid-flow-col`}>
      {options.map(([v, name]) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => pick(v)} className={`tw:min-h-10 tw:min-w-14 tw:rounded-[11px] tw:px-2 tw:text-[13.5px] tw:font-semibold tw:transition-colors tw:pointer-fine:min-h-8 ${picked(v === value)}`}>{name}</button>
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

/** 0 to 100, in steps of 5; it clicks when let go of */
export function Slider({ label, value, set, disabled }: { label: string; value: number; set(v: number): void; disabled?: boolean }) {
  return (
    <input type="range" min={0} max={100} step={5} aria-label={label} aria-valuetext={`${value}%`} value={value} disabled={disabled} onChange={(e) => set(+e.target.value)} onPointerUp={() => sound.click()} onKeyUp={(e) => e.key.startsWith("Arrow") && sound.click()} style={{ "--fill": `${value}%`, height: 36, margin: 0 } as CSSProperties} className="tw:block tw:w-full" />
  );
}

export function Button({ children, onClick, kind = "plain", wide, disabled }: { children: ReactNode; onClick(): void; kind?: "plain" | "main" | "danger"; wide?: boolean; disabled?: boolean }) {
  const look = { plain: "tw:bg-soft tw:text-ink tw:inset-ring tw:inset-ring-line tw:hover:bg-ink/13", main: "tw:bg-gold tw:text-night", danger: "tw:bg-bad/17 tw:text-bad tw:hover:bg-bad/27" }[kind];
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={`tw:min-h-11 tw:rounded-[13px] tw:px-3.5 tw:text-[13.5px] tw:font-semibold tw:whitespace-nowrap tw:transition-colors tw:disabled:cursor-default tw:disabled:opacity-50 tw:pointer-fine:min-h-9 ${wide ? "tw:flex-1" : "tw:flex-none"} ${look}`}>{children}</button>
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
