// One player on the admin page: what they have, what to give them, a transfer code, and the gifts so far.
import { useEffect, useState } from "react";
import { ago, call, type Catalog, type Given, type Player, type Save } from "./api";
import { Gifts } from "./gifts";
import { Button, Card, Choice, Count, Empty, Facts, Heading, Line, Message, Note, Stack, Tag, useTask } from "./ui";

const money = (c: number) => `${c < 0 ? "-" : ""}$${(Math.abs(c) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type Tab = "overview" | "give" | "code" | "history";
export function PlayerView({ player, catalog, refresh, back }: { player: Player; catalog: Catalog; refresh(): Promise<void>; back(): void }) {
  const [tab, setTab] = useState<Tab>("overview");
  const waiting = player.log.filter((g) => !g.done_at).length;
  const tabs = [["overview", "Overview"], ["give", "Give"], ["code", "Transfer Code"], ["history", waiting ? `Gifts (${waiting} waiting)` : "Gifts"]] as const;
  const give = async (gift: unknown) => {
    const r = await call<{ what: string }>("POST", `/players/${player.id}/grant`, gift);
    await refresh();
    return player.online ? `Sent: ${r.what}. It arrives within about a minute.` : `Waiting for them: ${r.what}. It arrives when they next open the game.`;
  };
  return (
    <section className="glass stack">
      <Line>
        <Button kind="back" small onClick={back}>‹ Players</Button>
        <h2>{player.name}</h2>
        <Tag tone={player.online ? "good" : ""}>{player.online ? "Online" : `Seen ${ago(player.lastSeen)}`}</Tag>
      </Line>
      <Choice label="About this player" options={tabs} value={tab} pick={setTab} />
      {tab === "overview" && <Overview save={player.save} hasSave={player.hasSave} catalog={catalog} />}
      {tab === "give" && (
        <Stack>
          {!player.online && <Note tone="info">{player.name} is offline. Gifts wait for them and arrive when they next open the game.</Note>}
          <Gifts about={player.id} give={give} catalog={catalog} save={player.save} />
        </Stack>
      )}
      {tab === "code" && <TransferCode player={player} />}
      {tab === "history" && <History player={player} refresh={refresh} />}
    </section>
  );
}

function Overview({ save: s, hasSave, catalog }: { save: Save | null; hasSave: boolean; catalog: Catalog }) {
  if (!s) return <Empty title={hasSave ? "Their Save Can't Be Shown" : "No Cloud Save"}>{hasSave ? "It comes from another version of the game." : "Cloud sync is off, so there is nothing to show."} Gifts still reach them.</Empty>;
  return (
    <Stack>
      <Facts items={[
        ["Money", money(s.cents)], ["Flake Food", s.food.flake ?? 0], ["Pellet Food", s.food.pellet ?? 0], ["Brine Shrimp", s.food.brine ?? 0],
        ["Medicine", s.medicine], ["Conditioner", s.conditioner], ["Salt Mix", s.saltMix], ["In Storage", Object.values(s.storage).reduce((a, b) => a + b, 0)],
      ]} />
      {s.tanks.map((t) => <TankCard key={t.i} tank={t} catalog={catalog} />)}
      <p className="dim">From their cloud save, sent by {s.device || "a device"} {ago(s.updatedAt)}.</p>
    </Stack>
  );
}
function TankCard({ tank: t, catalog }: { tank: Save["tanks"][number]; catalog: Catalog }) {
  const size = catalog.sizes[t.size], pets = t.pets.filter((p) => !p.dead);
  const gear = t.gear.map((id) => catalog.items.find((i) => i.id === id)?.name ?? id);
  return (
    <Card>
      <Line><h3>{t.name}</h3><Tag>{size?.name ?? t.size}</Tag><Tag tone="info">{t.water[0]?.toUpperCase() + t.water.slice(1)} Water</Tag></Line>
      <Line><Count label="Pets" n={pets.length} max={size?.maxPets} /><Count label="Items" n={t.items.length} max={size?.maxItems} /></Line>
      <p><span className="dim">Pets: </span>{pets.map((p) => `${p.name} (${p.species})`).join(", ") || "none"}</p>
      <p><span className="dim">Gear: </span>{gear.join(", ") || "none"}</p>
    </Card>
  );
}

function TransferCode({ player }: { player: Player }) {
  const { busy, said, run } = useTask(player.id);
  const [made, setMade] = useState<{ code: string; until: string } | null>(null);
  useEffect(() => setMade(null), [player.id]);
  const make = () => run("Making a code…", async () => {
    const r = await call<{ code: string; minutes: number }>("POST", `/players/${player.id}/code`, {});
    setMade({ code: r.code, until: new Date(Date.now() + r.minutes * 60000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
    return "";
  });
  if (!player.hasSave) return <Empty title="No Cloud Save">Without one there is no game to hand over to another device.</Empty>;
  return (
    <Stack>
      <Heading sub="They type the code in Settings, Game, Transfer Code. It replaces the game on that device, and their other devices stay signed in.">Sign a Device In as {player.name}</Heading>
      {made && <Card><span className="code">{made.code}</span><span className="dim">Works once, until {made.until}</span></Card>}
      <Note tone="warn">A code opens their whole game, so give it only to them.</Note>
      <Line><Button kind="main" onClick={make} disabled={busy}>{made ? "Make Another Code" : "Make Code"}</Button></Line>
      <Message said={said} />
    </Stack>
  );
}

function History({ player, refresh }: { player: Player; refresh(): Promise<void> }) {
  const { busy, said, run } = useTask(player.id);
  const takeBack = (g: Given) => run("Taking it back…", async () => {
    try {
      await call("POST", `/players/${player.id}/takeback`, { gift: g.id });
    } finally {
      await refresh();
    }
    return `Taken back: ${g.what}`;
  });
  return (
    <Stack>
      <Message said={said} />
      {!player.log.length && <Empty title="No Gifts Yet">What you give {player.name} is listed here.</Empty>}
      <ul className="gifts">
        {player.log.map((g) => (
          <li key={g.id}>
            <span>{g.what}<small className="dim">{new Date(g.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</small></span>
            {g.done_at ? <Tag tone="good">Delivered</Tag> : <><Tag tone="warn">Waiting</Tag><Button small kind="danger" disabled={busy} onClick={() => takeBack(g)}>Take Back</Button></>}
          </li>
        ))}
      </ul>
    </Stack>
  );
}
