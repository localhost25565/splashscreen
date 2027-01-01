// The admin page, in React: signing in, the list of players, and the one picked (player.tsx). index.ts bundles it and serves it with
// index.html, which holds only its styles and the element it goes in.
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { SignedOut, ago, call, why, type Catalog, type Listed, type Player } from "./api";
import { PlayerView } from "./player";
import { Dot, Input, Message } from "./ui";

function App() {
  /** undefined: not known yet; null: signed out */
  const [catalog, setCatalog] = useState<Catalog | null>();
  const enter = useCallback(() => call<Catalog>("GET", "/catalog").then(setCatalog, () => setCatalog(null)), []);
  useEffect(() => void enter(), [enter]);
  const leave = useCallback(() => setCatalog(null), []);
  if (catalog === undefined) return null;
  return catalog ? <Admin catalog={catalog} leave={leave} /> : <SignIn enter={enter} />;
}

function SignIn({ enter }: { enter(): Promise<void> }) {
  const [error, setError] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await call("POST", "/login", { user: f.get("user"), pass: f.get("pass") });
      await enter();
    } catch (err) {
      setError(why(err));
    }
  };
  return (
    <form id="login" className="panel" onSubmit={submit}>
      <h3>Vivaria admin</h3>
      <Input label="User" name="user" autoComplete="username" required />
      <Input label="Password" name="pass" type="password" autoComplete="current-password" required />
      <button>Sign in</button>
      <Message said={{ kind: "bad", text: error }} />
    </form>
  );
}

/** do this every so often, while the page is on screen */
function useEvery(ms: number, run: () => void, on = true) {
  const latest = useRef(run);
  useEffect(() => void (latest.current = run));
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => document.hidden || latest.current(), ms);
    return () => clearInterval(t);
  }, [ms, on]);
}

function Admin({ catalog, leave }: { catalog: Catalog; leave(): void }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Listed[]>([]);
  const [player, setPlayer] = useState<Player | null>(null);
  /** whom the page is about now: answers about anyone else come too late */
  const picked = useRef("");
  const asked = useRef(0);
  const failed = useCallback((e: unknown) => void (e instanceof SignedOut && leave()), [leave]);

  const open = useCallback(async (id: string) => {
    picked.current = id;
    try {
      const p = await call<Player>("GET", "/players/" + id);
      if (picked.current === id) setPlayer(p);
    } catch (e) {
      failed(e);
    }
  }, [failed]);

  const search = useCallback(async () => {
    const mine = ++asked.current;
    try {
      const found = await call<Listed[]>("GET", "/players?q=" + encodeURIComponent(q));
      if (mine === asked.current) setRows(found);
    } catch (e) {
      failed(e);
    }
  }, [q, failed]);
  useEffect(() => {
    const t = setTimeout(search, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q, search]);
  // the list follows who comes and goes
  useEvery(20_000, () => void search());

  // the open player came online or left: show it, and allow or stop gifts
  const here = player && rows.some((r) => r.id === player.id && r.online);
  useEffect(() => {
    if (player && here !== player.online && (here || !q)) void open(player.id);
  }, [rows]);

  // a gift waiting for the player's game: check until it is delivered
  const waiting = player?.log.filter((l) => !l.done_at).length ?? 0;
  useEvery(5000, () => player && void open(player.id), waiting > 0);
  // delivered: their game uploads its save right after, so show the new money, pets and gear a moment later
  const before = useRef({ id: "", waiting: 0 });
  useEffect(() => {
    if (!player) return;
    const was = before.current;
    before.current = { id: player.id, waiting };
    if (was.id !== player.id || waiting >= was.waiting) return;
    const t = setTimeout(() => picked.current === player.id && void open(player.id), 4000);
    return () => clearTimeout(t);
  }, [player?.id, waiting, open]);

  const signOut = () => void call("POST", "/logout").catch(() => {}).then(leave);
  return (
    <>
      <header><h1>Vivaria admin</h1><button className="ghost" onClick={signOut}>Sign out</button></header>
      <main>
        <section className="panel">
          <h2>Players</h2>
          <input id="q" aria-label="Search by name" placeholder="Search by name" style={{ width: "100%" }} value={q} onChange={(e) => setQ(e.target.value)} />
          <Counts rows={rows} />
          <Players rows={rows} on={player?.id} pick={open} empty={q ? "Nobody by that name" : "No players yet"} />
        </section>
        <section>
          {player ? <PlayerView player={player} catalog={catalog} refresh={() => open(player.id)} /> : <div className="panel"><span className="dim">Pick a player on the left.</span></div>}
        </section>
      </main>
    </>
  );
}

/** how many are online and in all, and whether the list leaves some out */
function Counts({ rows }: { rows: Listed[] }) {
  const total = rows[0]?.total ?? 0;
  return <p className="note">{rows.filter((r) => r.online).length} online · {total} in all{total > rows.length && ` (the ${rows.length} seen last are listed: search for the others)`}</p>;
}
const Players = ({ rows, on, pick, empty }: { rows: Listed[]; on?: string; pick(id: string): void; empty: string }) => (
  <ul className="players">
    {rows.map((p) => (
      <li key={p.id}>
        <button className={p.id === on ? "on" : ""} aria-pressed={p.id === on} onClick={() => pick(p.id)}>
          <span>{p.name}<br /><small>{p.online ? <><Dot />online</> : `seen ${ago(p.last_seen)}`} · {p.rev ? "cloud save" : "no cloud save"}</small></span>
          <small>{p.pet_count} pets</small>
        </button>
      </li>
    ))}
    {!rows.length && <li className="dim">{empty}</li>}
  </ul>
);

createRoot(document.getElementById("root")!).render(<App />);
