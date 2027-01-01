// The small pieces the admin page is put together from. They know nothing of players or gifts.
import { useEffect, useState, type FormEvent, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { why } from "./api";

export const Panel = ({ title, children, gap }: { title?: ReactNode; children: ReactNode; gap?: boolean }) => (
  <div className="panel" style={gap ? { marginTop: 12 } : undefined}>
    {title && <h3>{title}</h3>}
    {children}
  </div>
);
export const Row = ({ children, gap, end }: { children: ReactNode; gap?: boolean; end?: boolean }) => (
  <div className="row" style={{ marginTop: gap ? 8 : undefined, justifyContent: end ? "flex-end" : undefined }}>{children}</div>
);
export const Stat = ({ label, children }: { label: string; children: ReactNode }) => <div className="stat"><span className="dim">{label}</span><b>{children}</b></div>;
export const Dot = () => <span className="dot" />;

/** a labelled box to type in; `grow`: takes the room that is left */
export const Input = ({ label, grow, width, ...rest }: { label: string; grow?: boolean; width?: number } & InputHTMLAttributes<HTMLInputElement>) => (
  <label className={grow ? "grow" : undefined}>{label} <input style={{ width }} {...rest} /></label>
);
/** a labelled list to pick from */
export const Select = ({ label, children, ...rest }: { label: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) => (
  <label className="grow">{label} <select {...rest}>{children}</select></label>
);

export interface Said { kind: "" | "ok" | "bad"; text: string }
export const Message = ({ said }: { said: Said | null }) => <div className={`msg ${said?.kind ?? ""}`} role="status">{said?.text}</div>;

/** Something the server is asked to do: whether it is at it, and what came of it. `about` is whom it concerns: an answer that comes
 *  in after another one was picked isn't shown there. */
export function useTask(about: string) {
  const [state, set] = useState<{ about: string; busy: boolean; said: Said | null }>({ about, busy: false, said: null });
  useEffect(() => set({ about, busy: false, said: null }), [about]);
  const run = async (doing: string, task: () => Promise<string>) => {
    const end = (said: Said) => set((s) => (s.about === about ? { about, busy: false, said } : s));
    set({ about, busy: true, said: { kind: "", text: doing } });
    try {
      end({ kind: "ok", text: await task() });
    } catch (e) {
      end({ kind: "bad", text: why(e) });
    }
  };
  return { busy: state.busy, said: state.said, run };
}

/** a panel with things to fill in, sent as one; `off`: nothing can be sent now */
export function FormPanel({ title, about, off, send, children }: { title: string; about: string; off: boolean; send(f: FormData): Promise<string>; children: ReactNode }) {
  const { busy, said, run } = useTask(about);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const filled = new FormData(e.currentTarget);
    void run("Sending…", () => send(filled));
  };
  return (
    <form className="panel" onSubmit={submit}>
      <h3>{title}</h3>
      <fieldset disabled={off || busy}>{children}</fieldset>
      <Message said={said} />
    </form>
  );
}
