// Giving a player something: money, supplies, things for the tank, or pets.
import { useState } from "react";
import type { Catalog, Save } from "./api";
import { Button, Choice, Form, Input, Line, Select, Stack, Stepper, Switch } from "./ui";

interface Giving { about: string; give(gift: unknown): Promise<string> }
const num = (f: FormData, k: string) => Number(f.get(k)) || 0;

const TABS = [["money", "Money"], ["care", "Food & Care"], ["item", "Items"], ["pet", "Pets"]] as const;
export function Gifts({ catalog, save, ...giving }: Giving & { catalog: Catalog; save: Save | null }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("money");
  return (
    <Stack>
      <Choice label="What to give" options={TABS} value={tab} pick={setTab} />
      {tab === "money" && <Money {...giving} />}
      {tab === "care" && <Supplies {...giving} />}
      {tab === "item" && <Item {...giving} catalog={catalog} save={save} />}
      {tab === "pet" && <Pet {...giving} catalog={catalog} />}
    </Stack>
  );
}

function Money({ about, give }: Giving) {
  const [way, setWay] = useState<"give" | "take">("give");
  const [dollars, setDollars] = useState("100");
  return (
    <Form about={about} button={way === "give" ? "Give Money" : "Take Money"} send={() => give({ cents: Math.round(Number(dollars) * 100) * (way === "give" ? 1 : -1) })}>
      <Choice label="Give or take away" options={[["give", "Give"], ["take", "Take Away"]]} value={way} pick={setWay} />
      <Input label="Dollars" type="number" inputMode="decimal" step="0.01" min="0.01" max="10000000" required value={dollars} onChange={(e) => setDollars(e.target.value)} />
      <Line>{["10", "50", "100", "500", "1000"].map((d) => <Button key={d} small onClick={() => setDollars(d)}>${d}</Button>)}</Line>
    </Form>
  );
}

const FOOD = [["flake", "Flake Food"], ["pellet", "Pellet Food"], ["brine", "Brine Shrimp"]] as const;
const CARE = [["medicine", "Medicine"], ["conditioner", "Water Conditioner"], ["saltMix", "Salt Mix"]] as const;
function Supplies({ about, give }: Giving) {
  const counts = (f: FormData, of: readonly (readonly [string, string])[]) => Object.fromEntries(of.map(([k]) => [k, num(f, k)]));
  return (
    <Form about={about} button="Give Supplies" send={(f) => give({ food: counts(f, FOOD), ...counts(f, CARE) })}>
      <div className="many">{[...FOOD, ...CARE].map(([k, label]) => <Stepper key={k} label={label} name={k} min={-9999} max={9999} start={0} />)}</div>
      <p className="dim">A number below 0 takes that many away.</p>
    </Form>
  );
}

const KINDS = [["plant", "Plants"], ["decor", "Decor"], ["gear", "Gear"]] as const;
function Item({ about, give, catalog, save }: Giving & { catalog: Catalog; save: Save | null }) {
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("plant");
  const tanks = save?.tanks ?? [{ i: 0, name: "Their first tank", size: "" }];
  const send = (f: FormData) => {
    const where = String(f.get("where"));
    return give({ item: { id: f.get("id"), n: num(f, "n") || 1, where: where === "storage" ? "storage" : "tank", tank: where === "storage" ? 0 : Number(where) } });
  };
  return (
    <Form about={about} button={kind === "gear" ? "Give Gear" : "Give Items"} send={send}>
      <Choice label="Kind of item" options={KINDS} value={kind} pick={setKind} />
      <Line>
        <Select key={kind} label="Item" name="id">{catalog.items.filter((i) => i.kind === kind).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</Select>
        {kind !== "gear" && <Stepper label="How many" name="n" min={1} max={50} start={1} />}
      </Line>
      {/* (a fresh list for another player or kind of item, so it starts at its first place) */}
      <Select key={about + kind} label={kind === "gear" ? "Fitted to" : "Where"} name="where">
        {kind === "decor" && <option value="storage">Storage under the tank</option>}
        {tanks.map((t) => <option key={t.i} value={t.i}>{t.name}{t.size && ` (${catalog.sizes[t.size]?.name ?? t.size})`}</option>)}
      </Select>
      {kind === "gear" && <p className="dim">Gear comes with the gear it needs: Filter Lv 3 brings Lv 1 and 2.</p>}
    </Form>
  );
}

function Pet({ about, give, catalog }: Giving & { catalog: Catalog }) {
  const [species, setSpecies] = useState(catalog.species[0]?.id ?? "");
  const looks = catalog.species.find((s) => s.id === species)?.variants ?? [];
  return (
    <Form about={about} button="Give Pets" send={(f) => give({ pet: { species, variant: f.get("variant"), n: num(f, "n"), name: f.get("name"), baby: f.has("baby") } })}>
      <Line>
        <Select label="Species" value={species} onChange={(e) => setSpecies(e.target.value)}>{catalog.species.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Select key={species} label="Look" name="variant"><option value="">Random look</option>{looks.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</Select>
      </Line>
      <Line>
        <Stepper label="How many" name="n" min={1} max={30} start={1} />
        <Input label="Name (optional)" name="name" maxLength={16} placeholder="Random name" autoComplete="off" />
      </Line>
      <Switch title="Baby" sub="Arrives small and grows up in their tank." name="baby" />
      <p className="dim">Pets go into the tank on screen if it suits them, or else into one that does.</p>
    </Form>
  );
}
