// Storage: the decor put away and the spare substrates (shared by all habitats), the decor this habitat has out, and the pearls. One short row
// each, so a whole collection fits without much scrolling. Made in React; the sheet round it is the one every sheet has.
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { CSSProperties, ReactNode } from "react";
import { sound } from "#audio";
import { CATALOG, PEARL_COLORS, SPECIES, lusterOf, pearlFacts, pearlTitle, pearlValue, roomFor, type CatalogItem } from "#config";
import { stockOf } from "#save";
import { bedMaterial } from "#scene/ground";
import { LAYABLE } from "#scene/look";
import { $, fmtMoney } from "#ui/hud";
import { liters } from "#ui/landscapeTool";
import type { PanelHost } from "#ui/panels";
import { confirmPopup } from "#ui/popups";
import { showItem, showSubstrate } from "#ui/thumbs";
import { Button, Card, Empty, Pic, Roll, Room, Section, STAGE } from "./kit";

type Host = Pick<PanelHost, "state" | "renderer" | "toast" | "placeBlock" | "placeStored" | "storeDecor" | "laySubstrate" | "sellPearls">;
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

function Item({ host, c, count, ...rest }: { host: Host; c: CatalogItem; count: number; note?: string | null; does: string; act(): void }) {
  return <Line name={c.name} amount={`× ${count}`} pic={<Pic id={c.id} draw={(img) => showItem(img, host.renderer, c.id)} />} {...rest} />;
}

function Line({ name, amount, pic, note, does, label, act }: { name: string; amount: string; pic: ReactNode; note?: string | null; does: string; /** the button's name read aloud, where it isn't what it says */ label?: string; act(): void }) {
  return (
    <div>
      <div className="tw:flex tw:items-center tw:gap-3 tw:py-2">
        <span className={`${STAGE} tw:h-12 tw:w-16 tw:rounded-[11px]`}>{pic}</span>
        <span className="tw:min-w-0 tw:flex-1">
          <span className="tw:text-[15px] tw:leading-tight tw:font-semibold">{name} </span>
          <Roll text={amount} className="tw:text-[13.5px] tw:font-semibold tw:whitespace-nowrap tw:text-gold" />
          {note && <span className="tw:block tw:text-[12.5px] tw:text-warn">{note}</span>}
        </span>
        <Button onClick={act} disabled={!!note} label={label}>{does}</Button>
      </div>
    </div>
  );
}

function Storage({ host, changed }: { host: Host; changed(): void }) {
  const s = host.state;
  const click = (run: () => void) => () => {
    sound.click();
    run();
    changed();
  };
  const decor = CATALOG.filter((c) => c.kind === "decor" || c.kind === "plant");
  const stored = decor.filter((c) => s.storage?.[c.id]);
  const out = decor.filter((c) => s.items.some((it) => it.id === c.id));
  const spare = LAYABLE.map((d) => ({ d, m: bedMaterial(d.id) })).filter(({ m }) => liters(stockOf(s, m)) !== "None");
  const pearls = [...(s.pearls ?? [])].reverse(); // newest first
  const worth = (p: (typeof pearls)[number]) => pearlValue(p, SPECIES[p.sp]?.pearls);
  const total = pearls.reduce((sum, p) => sum + worth(p), 0);
  const sellAll = () => confirmPopup(`Sell All ${pearls.length} Pearls?`, `The jeweler pays $${fmtMoney(total)} for the whole collection.`, "Sell All", click(() => host.sellPearls(pearls.map((p) => p.id))));

  const pearlSection = (
    <Section key="pearls" title="Pearl Collection" count={pearls.length || undefined} aside={pearls.length > 1 && <Button onClick={sellAll}>Sell All · ${fmtMoney(total)}</Button>}>
      {pearls.length ? (
        <Card>
          {pearls.map((p) => (
            <div key={p.id}>
              <div className="tw:flex tw:items-center tw:gap-3 tw:py-2">
                <span className={`${STAGE} tw:grid tw:h-12 tw:w-16 tw:place-items-center tw:rounded-[11px]`}>
                  {/* (a pearly ball drawn in CSS: its size, shape and luster. Bigger pearls look bigger) */}
                  <span className={`pearl-gem sh-${p.sh} lu-${lusterOf(p.q).name.toLowerCase()}`} style={{ "--pc": hex(PEARL_COLORS[p.c].hex), "--pg": hex(PEARL_COLORS[p.c].glow), "--ps": Math.min(1.25, Math.max(0.55, p.mm / 8)) } as CSSProperties} />
                </span>
                <span className="tw:min-w-0 tw:flex-1">
                  <span className="tw:text-[15px] tw:leading-tight tw:font-semibold">{pearlTitle(p)} </span>
                  <span className="tw:text-[13.5px] tw:font-semibold tw:whitespace-nowrap tw:text-gold">{p.mm.toFixed(1)} mm</span>
                  <span className="tw:mt-0.5 tw:block tw:text-[12.5px] tw:leading-snug tw:text-dim">{pearlFacts(p).split(" · ")[1]} · From {p.from} the {SPECIES[p.sp]?.name ?? "shellfish"}</span>
                </span>
                <Button onClick={click(() => host.sellPearls([p.id]))}>Sell ${fmtMoney(worth(p))}</Button>
              </div>
            </div>
          ))}
        </Card>
      ) : <Empty title="No Pearls Yet">Pearl oysters and freshwater mussels (Shop → Inhabitants) grow them: when one's ready it glints in the open shell. Tap the shell gently while it's open to harvest it.</Empty>}
    </Section>
  );

  return (
    <div>
      <Room {...roomFor(s.items)} />
      {pearls.length > 0 && pearlSection}
      <Section title="In Storage" count={stored.length || undefined}>
        {stored.length ? (
          <Card>
            {stored.map((c) => <Item key={c.id} host={host} c={c} count={s.storage![c.id]} note={host.placeBlock(c.id)} does="Put in Habitat" act={click(() => {
              const err = host.placeStored(c.id);
              if (err) host.toast(err);
            })} />)}
          </Card>
        ) : <Empty title="Nothing Put Away">Decor you store here can go into any of your habitats.</Empty>}
      </Section>
      <Section title="Substrates" count={spare.length || undefined}>
        {spare.length ? (
          <Card>
            {spare.map(({ d, m }) => <Line key={d.id} name={d.name} amount={liters(stockOf(s, m))} pic={<Pic cover id={d.id} draw={(img) => showSubstrate(img, host.renderer, m)} />} does="Lay" label={`Lay ${d.name}`} act={click(() => host.laySubstrate(m))} />)}
          </Card>
        ) : <Empty title="No Spare Substrate">Buy a bag in Shop → Decor, or dig some up with Landscape. It can go into any of your habitats.</Empty>}
      </Section>
      <Section title="In This Habitat" count={out.length || undefined}>
        {out.length ? (
          <Card>
            {out.map((c) => {
              const mine = s.items.filter((it) => it.id === c.id);
              return <Item key={c.id} host={host} c={c} count={mine.length} does="Store" act={click(() => host.storeDecor(mine[mine.length - 1].uid))} />;
            })}
          </Card>
        ) : <Empty title="No Decor Out">Decor you place in this habitat shows here.</Empty>}
      </Section>
      {!pearls.length && pearlSection}
    </div>
  );
}

export class StorageMenu {
  private readonly root = createRoot($("storageBody"));
  constructor(private readonly host: Host) {}

  readonly render = () => flushSync(() => this.root.render(<Storage host={this.host} changed={this.render} />));
}
