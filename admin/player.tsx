// One player on the admin page: what they have, a transfer code, and the gifts to give them.
import { useState } from "react";
import { call, type Catalog, type Player, type Save } from "./api";
import { Dot, FormPanel, Input, Message, Panel, Row, Select, Stat, useTask } from "./ui";

const money = (c: number) => "$" + (c / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function ago(t: string) {
  const m = Math.round((Date.now() - new Date(t).getTime()) / 60000);
  return m < 1 ? "just now" : m < 120 ? `${m} min ago` : m < 2880 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString();
}
const num = (f: FormData, k: string) => Number(f.get(k)) || 0;

export function PlayerView({ player, catalog, refresh }: { player: Player; catalog: Catalog; refresh(): Promise<void> }) {
  const give = async (gift: unknown) => {
    const r = await call<{ what: string }>("POST", `/players/${player.id}/grant`, gift);
    await refresh();
    return "Sent: " + r.what;
  };
  const form = { about: player.id, off: !player.online, give };
  return (
    <>
      <Overview player={player} catalog={catalog} />
      <TransferCode player={player} />
      <div className="cards">
        <MoneyForm {...form} />
        <SuppliesForm {...form} />
        <ItemForm {...form} catalog={catalog} save={player.save} />
        <PetForm {...form} catalog={catalog} />
      </div>
      <Panel title="Gifts to this player" gap><Log log={player.log} /></Panel>
    </>
  );
}

function Overview({ player: p, catalog }: { player: Player; catalog: Catalog }) {
  const s = p.save;
  return (
    <Panel title={p.name}>
      <div className="dim">
        {p.online ? <><Dot />Online</> : <span className="off">Offline: gifts go to online players only</span>}
        {" · "}
        {s ? `Cloud save rev ${s.rev}, last from ${s.device || "a device"} ${ago(s.updatedAt)}` : "No cloud save to show (cloud sync off): gifts still reach them"} · seen {ago(p.lastSeen)}
      </div>
      {s && <Stats save={s} />}
      {s?.tanks.map((t) => <TankLine key={t.i} tank={t} size={catalog.sizes[t.size]} />)}
      <p className="note">
        The list shows who is online; search by name to find anyone. Only online players can get gifts. A gift waits on the server until the player's game
        collects it (about once a minute) and adds it to their game with a message, like a friend's gift. Pets go into the tank on screen if it suits them, else
        into one that does.
      </p>
    </Panel>
  );
}
const Stats = ({ save: s }: { save: Save }) => (
  <div className="stats" style={{ marginTop: 10 }}>
    <Stat label="Money">{money(s.cents)}</Stat>
    <Stat label="Flake">{s.food.flake ?? 0}</Stat>
    <Stat label="Pellet">{s.food.pellet ?? 0}</Stat>
    <Stat label="Brine">{s.food.brine ?? 0}</Stat>
    <Stat label="Medicine">{s.medicine}</Stat>
    <Stat label="Conditioner">{s.conditioner}</Stat>
    <Stat label="Salt mix">{s.saltMix}</Stat>
    <Stat label="In storage">{Object.values(s.storage).reduce((a, b) => a + b, 0)}</Stat>
  </div>
);
function TankLine({ tank: t, size }: { tank: Save["tanks"][number]; size?: Catalog["sizes"][string] }) {
  const pets = t.pets.filter((x) => !x.dead);
  return (
    <div className="tank">
      <b style={{ color: "var(--text)" }}>{t.name}</b> · {size?.name ?? t.size} · {t.water} water · {pets.length}/{size?.maxPets ?? "?"} pets · {t.items.length}/{size?.maxItems ?? "?"} items · gear: {t.gear.join(", ") || "none"}
      <br />
      {pets.map((x) => `${x.name} (${x.species})`).join(", ") || "no pets"}
    </div>
  );
}

function TransferCode({ player }: { player: Player }) {
  const { busy, said, run } = useTask(player.id);
  const make = () => run("Making…", async () => {
    const r = await call<{ code: string; minutes: number }>("POST", `/players/${player.id}/code`, {});
    const until = new Date(Date.now() + r.minutes * 60000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return `${r.code}  (works once, until ${until})`;
  });
  return (
    <Panel title="Transfer code" gap>
      <Row>
        <span className="dim grow">
          Signs a device in as this player, with their cloud save. They type it in Settings → Game → Transfer Code; it replaces the game on that device. Their
          other devices stay signed in. Give it only to the player.
        </span>
        <button type="button" onClick={make} disabled={busy || !player.hasSave}>Make code</button>
      </Row>
      <Message said={player.hasSave ? said : { kind: "", text: "No cloud save, so there is no game to hand over." }} />
    </Panel>
  );
}

interface GiftForm { about: string; off: boolean; give(gift: unknown): Promise<string> }
const Give = () => <button>Give</button>;

const MoneyForm = ({ give, ...form }: GiftForm) => (
  <FormPanel title="Money" {...form} send={(f) => give({ cents: Math.round(num(f, "dollars") * 100) })}>
    <Row><Input label="Dollars (negative takes away)" grow name="dollars" type="number" step="0.01" defaultValue="100" /><Give /></Row>
  </FormPanel>
);

const FOOD = [["flake", "Flake"], ["pellet", "Pellet"], ["brine", "Brine"]] as const;
const CARE = [["medicine", "Medicine"], ["conditioner", "Conditioner"], ["saltMix", "Salt mix"]] as const;
const SuppliesForm = ({ give, ...form }: GiftForm) => {
  const counts = (f: FormData, of: readonly (readonly [string, string])[]) => Object.fromEntries(of.map(([k]) => [k, num(f, k)]));
  return (
    <FormPanel title="Food & care" {...form} send={(f) => give({ food: counts(f, FOOD), ...counts(f, CARE) })}>
      <Row>
        {[...FOOD, ...CARE].map(([k, label]) => <Input key={k} label={label} name={k} type="number" defaultValue="0" width={80} />)}
        <Give />
      </Row>
    </FormPanel>
  );
};

const KINDS = { plant: "Plants", decor: "Decor", gear: "Gear" } as const;
function ItemForm({ give, catalog, save, ...form }: GiftForm & { catalog: Catalog; save: Save | null }) {
  const groups = Object.entries(KINDS).map(([kind, label]) => ({ label, items: catalog.items.filter((i) => i.kind === kind) }));
  const [id, setId] = useState(groups.find((g) => g.items.length)?.items[0].id ?? "");
  const decor = catalog.items.find((i) => i.id === id)?.kind === "decor";
  const tanks = save?.tanks ?? [{ i: 0, name: "Tank on screen", size: "" }];
  const send = (f: FormData) => {
    const where = String(f.get("where"));
    return give({ item: { id, n: num(f, "n"), where: where === "storage" ? "storage" : "tank", tank: where.startsWith("tank:") ? Number(where.slice(5)) : 0 } });
  };
  return (
    <FormPanel title="Items, decor & gear" {...form} send={send}>
      <Row>
        <Select label="Item" value={id} onChange={(e) => setId(e.target.value)}>
          {groups.map((g) => <optgroup key={g.label} label={g.label}>{g.items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup>)}
        </Select>
        <Input label="How many" name="n" type="number" min="1" max="50" defaultValue="1" width={70} />
      </Row>
      <Row gap>
        {/* (a fresh list for another player or kind of item, so it starts at its first place) */}
        <Select key={form.about + decor} label="Where" name="where">
          {decor && <option value="storage">Storage under the tank</option>}
          {tanks.map((t) => <option key={t.i} value={`tank:${t.i}`}>{t.name}{t.size && ` (${catalog.sizes[t.size]?.name ?? t.size})`}</option>)}
        </Select>
        <Give />
      </Row>
    </FormPanel>
  );
}

function PetForm({ give, catalog, ...form }: GiftForm & { catalog: Catalog }) {
  const [species, setSpecies] = useState(catalog.species[0]?.id ?? "");
  const looks = catalog.species.find((s) => s.id === species)?.variants ?? [];
  const send = (f: FormData) => give({ pet: { species, variant: f.get("variant"), n: num(f, "n"), name: f.get("name"), baby: f.has("baby") } });
  return (
    <FormPanel title="Pets" {...form} send={send}>
      <Row>
        <Select label="Species" value={species} onChange={(e) => setSpecies(e.target.value)}>
          {catalog.species.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Select key={species} label="Look" name="variant">
          <option value="">Random look</option>
          {looks.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </Select>
      </Row>
      <Row gap>
        <Input label="How many" name="n" type="number" min="1" max="30" defaultValue="1" width={70} />
        <Input label="Name (optional)" grow name="name" maxLength={16} />
        <label style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>Baby <input name="baby" type="checkbox" /></label>
      </Row>
      <Row gap end><Give /></Row>
    </FormPanel>
  );
}

const Log = ({ log }: { log: Player["log"] }) => (
  <table>
    <tbody>
      {log.length ? log.map((l, i) => (
        <tr key={l.at + i}>
          <td className="dim" style={{ whiteSpace: "nowrap" }}>{new Date(l.at).toLocaleString()}</td>
          <td>{l.what}</td>
          <td className={l.done_at ? undefined : "dim"} style={{ whiteSpace: "nowrap" }}>{l.done_at ? "✓ Delivered" : "Waiting for their game…"}</td>
        </tr>
      )) : <tr><td className="dim">None yet</td></tr>}
    </tbody>
  </table>
);
