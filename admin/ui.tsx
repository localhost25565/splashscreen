// The small pieces the admin page is put together from, in the look of the game's own menus (src/menus/kit.tsx). They know nothing of
// players or gifts, and nothing of the game: this folder can go without it.
import { useEffect, useId, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { why } from "./api";

export const Stack = ({ children }: { children: ReactNode }) => <div className="stack">{children}</div>;
export const Line = ({ children }: { children: ReactNode }) => <div className="line">{children}</div>;
export const Card = ({ children }: { children: ReactNode }) => <div className="card stack">{children}</div>;
export const Heading = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => <div><h3>{children}</h3>{sub && <p className="dim">{sub}</p>}</div>;
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="empty"><h3>{title}</h3>{children && <p className="dim">{children}</p>}</div>;

export type Tone = "good" | "warn" | "bad" | "info";
export const Tag = ({ children, tone = "" }: { children: ReactNode; tone?: Tone | "" }) => <span className={`tag ${tone}`}>{children}</span>;
export const Note = ({ children, tone }: { children: ReactNode; tone: Tone }) => <p className={`note ${tone}`}>{children}</p>;
export const Dot = ({ on }: { on: boolean }) => <span className={on ? "dot on" : "dot"} />;
/** facts in small tiles */
export const Facts = ({ items }: { items: (readonly [label: string, value: ReactNode])[] }) => (
  <div className="facts">{items.map(([label, value]) => <div key={label} className="fact"><span className="dim">{label}</span><b className="num">{value}</b></div>)}</div>
);
/** how many of how many, with a bar */
export const Count = ({ label, n, max }: { label: string; n: number; max?: number }) => (
  <div className="field"><span>{label} <b className="num">{n}{max ? `/${max}` : ""}</b></span>{!!max && <span className="bar"><i style={{ width: `${Math.min(100, (n / max) * 100)}%` }} /></span>}</div>
);

export const Button = ({ children, onClick, kind = "", small, disabled, push }: { children: ReactNode; /** none: it sends its form */ onClick?(): void; kind?: "main" | "danger" | "back" | ""; small?: boolean; disabled?: boolean; push?: boolean }) => (
  <button type={onClick ? "button" : "submit"} onClick={onClick} disabled={disabled} className={`btn ${kind} ${small ? "small" : ""} ${push ? "push" : ""}`}>{children}</button>
);

/** one of a few, side by side (the arrow keys go through them) */
export function Choice<T extends string>({ label, options, value, pick }: { label: string; options: readonly (readonly [value: T, name: string])[]; value: NoInfer<T>; pick(v: NoInfer<T>): void }) {
  const name = useId();
  return (
    <div className="choice" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => <label key={v}><input type="radio" name={name} checked={v === value} onChange={() => pick(v)} />{text}</label>)}
    </div>
  );
}
/** a labelled box to type in */
export const Input = ({ label, ...rest }: { label: string } & InputHTMLAttributes<HTMLInputElement>) => <label className="field">{label}<input className="box" {...rest} /></label>;
/** a labelled list to pick from */
export const Select = ({ label, children, ...rest }: { label: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) => (
  <label className="field">{label}<select className="box" {...rest}>{children}</select></label>
);
/** a whole number, with a button to take one off and one to add one */
export function Stepper({ label, name, min, max, start }: { label: string; name: string; min: number; max: number; start: number }) {
  const box = useRef<HTMLInputElement>(null), id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="step">
        <button type="button" aria-label={`Fewer: ${label}`} onClick={() => box.current!.stepDown()}>−</button>
        <input ref={box} id={id} className="box num" name={name} type="number" inputMode="numeric" required min={min} max={max} defaultValue={start} />
        <button type="button" aria-label={`More: ${label}`} onClick={() => box.current!.stepUp()}>+</button>
      </div>
    </div>
  );
}
export const Switch = ({ title, sub, name }: { title: string; sub: string; name: string }) => (
  <label className="switch"><input type="checkbox" role="switch" name={name} /><span>{title}<small className="dim">{sub}</small></span><i /></label>
);

export interface Said { kind: "info" | "good" | "bad"; text: string }
export const Message = ({ said }: { said: Said | null }) => <div role="status">{said && <Note tone={said.kind}>{said.text}</Note>}</div>;

/** Something the server is asked to do: whether it is at it, and what came of it. `about` is whom it concerns: an answer that comes
 *  in after another one was picked isn't shown there. */
export function useTask(about: string) {
  const [state, set] = useState<{ about: string; busy: boolean; said: Said | null }>({ about, busy: false, said: null });
  useEffect(() => set({ about, busy: false, said: null }), [about]);
  const run = async (doing: string, task: () => Promise<string>) => {
    const end = (said: Said | null) => set((s) => (s.about === about ? { about, busy: false, said } : s));
    set({ about, busy: true, said: { kind: "info", text: doing } });
    try {
      const text = await task();
      end(text ? { kind: "good", text } : null);
    } catch (e) {
      end({ kind: "bad", text: why(e) });
    }
  };
  return { busy: state.busy, said: state.said, run };
}

/** things to fill in, sent as one */
export function Form({ about, send, button, children }: { about: string; send(f: FormData): Promise<string>; button: string; children: ReactNode }) {
  const { busy, said, run } = useTask(about);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const filled = new FormData(e.currentTarget);
    if (!busy) void run("Sending…", () => send(filled));
  };
  return (
    <form className="stack" onSubmit={submit}>
      {children}
      <Line><Button kind="main" disabled={busy}>{button}</Button></Line>
      <Message said={said} />
    </form>
  );
}
