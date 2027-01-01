// The admin page, in React: signing in, the list of players, and the one picked (player.tsx). index.ts bundles it and serves it with
// index.html, which holds only its styles and the element it goes in.
import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { SignedOut, ago, call, type Catalog, type Found, type Player, type Show } from "./api";
import { PlayerView } from "./player";
import { Button, Choice, Dot, Empty, Form, Input } from "./ui";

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
  const send = async (f: FormData) => {
    await call("POST", "/login", { user: f.get("user"), pass: f.get("pass") });
    await enter();
    return "";
  };
  return (
    <div id="login" className="glass stack">
      <Title />
      <Form about="" button="Sign In" send={send}>
        <Input label="User" name="user" autoComplete="username" autoCapitalize="none" required />
        <Input label="Password" name="pass" type="password" autoComplete="current-password" required />
      </Form>
    </div>
  );
}
const Title = () => <div><h1>Vivaria</h1><span className="kicker">Admin</span></div>;

/** do this every so often, while the page is on screen */
function useEvery(ms: number, run: () => void) {
  const latest = useRef(run);
  useEffect(() => void (latest.current = run));
  useEffect(() => {
    const t = setInterval(() => document.hidden || latest.current(), ms);
    return () => clearInterval(t);
  }, [ms]);
}

function Admin({ catalog, leave }: { catalog: Catalog; leave(): void }) {
  const [q, setQ] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [found, setFound] = useState<Found | null>(null);
  const [player, setPlayer] = useState<Player | null>(null);
  /** whom the page is about now: answers about anyone else come too late */
  const picked = useRef("");
  const asked = useRef(0);
  const failed = useCallback((e: unknown) => void (e instanceof SignedOut && leave()), [leave]);

  const load = useCallback(async () => {
    const id = picked.current;
    if (!id) return;
    try {
      const p = await call<Player>("GET", "/players/" + id);
      if (picked.current === id) setPlayer(p);
    } catch (e) {
      failed(e);
    }
  }, [failed]);
  const pick = (id: string) => {
    picked.current = id;
    if (id) void load();
    else setPlayer(null);
  };

  const search = useCallback(async () => {
    const mine = ++asked.current;
    try {
      const r = await call<Found>("GET", `/players?show=${show}&q=${encodeURIComponent(q)}`);
      if (mine === asked.current) setFound(r);
    } catch (e) {
      failed(e);
    }
  }, [q, show, failed]);
  useEffect(() => {
    const t = setTimeout(search, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [search]);
  // the list follows who comes and goes, and the open player with it; a gift on its way to a running game is watched closely
  const waiting = player?.log.filter((g) => !g.done_at).length ?? 0;
  useEvery(20_000, () => void search());
  useEvery(player?.online && waiting ? 5000 : 20_000, () => void load());
  // delivered: their game uploads its save right after, so show the new money, pets and gear a moment later
  const before = useRef({ id: "", waiting: 0 });
  useEffect(() => {
    if (!player) return;
    const was = before.current;
    before.current = { id: player.id, waiting };
    if (was.id !== player.id || waiting >= was.waiting) return;
    const t = setTimeout(load, 4000);
    return () => clearTimeout(t);
  }, [player?.id, waiting, load]);

  const signOut = () => void call("POST", "/logout").catch(() => {}).then(leave);
  return (
    <>
      <header><Title /><Button push onClick={signOut}>Sign Out</Button></header>
      <main className={player ? "open" : undefined}>
        <section className="glass stack">
          <input className="box" type="search" aria-label="Search by name" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} />
          <Choice label="Which players" value={show} pick={setShow} options={[["all", `All ${found?.all ?? ""}`], ["online", `Online ${found?.online ?? ""}`], ["offline", `Offline ${found ? found.all - found.online : ""}`]]} />
          {found && <Players {...found} show={show} on={player?.id} pick={pick} searched={!!q} />}
        </section>
        {player ? <PlayerView player={player} catalog={catalog} refresh={load} back={() => pick("")} /> : <section className="glass"><Empty title="Pick a Player">See their tanks, give them something, or make a transfer code.</Empty></section>}
      </main>
    </>
  );
}

function Players({ players, all, online, show, on, pick, searched }: Found & { show: Show; on?: string; pick(id: string): void; searched: boolean }) {
  const total = { all, online, offline: all - online }[show];
  if (!players.length) return <Empty title={searched ? "Nobody by That Name" : show === "all" ? "No Players Yet" : `Nobody Is ${show === "online" ? "Online" : "Offline"}`} />;
  return (
    <>
      <ul className="players">
        {players.map((p) => (
          <li key={p.id}>
            <button aria-pressed={p.id === on} onClick={() => pick(p.id)}>
              <Dot on={p.online} />
              <span><b>{p.name}</b><small className="dim">{p.online ? "Online" : `Seen ${ago(p.last_seen)}`}{!p.rev && " · no cloud save"}</small></span>
              <small className="dim num">{p.pet_count} {p.pet_count === 1 ? "pet" : "pets"}</small>
            </button>
          </li>
        ))}
      </ul>
      {total > players.length && <p className="dim">The {players.length} seen last are listed. Search to find the others.</p>}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
