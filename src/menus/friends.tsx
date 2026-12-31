// The Friends sheet's pages: your friends and adding one, the offers, a friend's habitats, and the pets of the tank you are
// visiting. Only what they look like: what a press does, and talking to the server, is in ui/players.ts.
import type { ReactNode } from "react";
import type { WebGLRenderer } from "three";
import { sound } from "#audio";
import { SPECIES, TANK_SIZES, type SpeciesId } from "#config";
import { petLabel, type FriendInfo, type Offer, type PetRef, type PlayerInfo, type VisitedPlayer } from "#net/multiplayer";
import type { FishSave } from "#save";
import { fmtMoney, inhabitants } from "#ui/hud";
import { fishThumb, itemThumb, showThumb } from "#ui/thumbs";
import { useState } from "react";
import { Button, Buttons, Card, Chevron, Empty, Icon, Note, Pic, STAGE, Section } from "./kit";

/** what the pages can ask for (ui/players.ts) */
export interface FriendsHost {
  renderer: WebGLRenderer;
  askName(): void;
  add(name: string): void;
  type(text: string): void;
  refresh(): void;
  open(p: { id: string; name: string }): void;
  back(): void;
  remove(p: { id: string; name: string }): void;
  visit(p: VisitedPlayer, tank: number): void;
  gift(to: VisitedPlayer): void;
  sell(to: VisitedPlayer): void;
  trade(to: VisitedPlayer, pet: FishSave): void;
  /** answer an offer, or take your own back */
  answer(o: Offer, how: "accept" | "decline" | "cancel"): Promise<void>;
}

const known = (species: string): species is SpeciesId => Object.prototype.hasOwnProperty.call(SPECIES, species);

function Pet({ host, p, size }: { host: FriendsHost; p: { species: string; variant?: string; seed?: number; grow?: number }; size: string }) {
  return (
    <span className={`${STAGE} ${size}`}>
      {known(p.species) && <Pic cover id={`${p.species}:${p.variant}:${p.seed}:${p.grow}`} draw={(img) => showThumb(img, fishThumb(host.renderer, p.species as SpeciesId, p.variant, false, p.seed, p.grow))} />}
    </span>
  );
}
const Initial = ({ name }: { name: string }) => <span className="tw:grid tw:size-10 tw:flex-none tw:place-items-center tw:rounded-full tw:bg-gold/16 tw:text-[17px] tw:font-semibold tw:text-gold">{name.slice(0, 1).toUpperCase()}</span>;
const Say = ({ children }: { children: ReactNode }) => <span className="tw:mb-3 tw:block tw:px-1 tw:text-[13.5px] tw:leading-snug tw:text-dim">{children}</span>;

function seenText(iso: string, online: boolean) {
  if (online) return "Online";
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `Seen ${min} Min Ago`;
  if (min < 60 * 24) return `Seen ${Math.floor(min / 60)} Hr Ago`;
  const days = Math.floor(min / 1440);
  return `Seen ${days} ${days === 1 ? "Day" : "Days"} Ago`;
}

/** One player: name, tanks and pets, and whether they're online (tap to see their tanks). A friend who hasn't added you
 *  back shows only their name: the server doesn't say more about them. */
function Player({ p, host, aside }: { p: FriendInfo; host: FriendsHost; aside?: ReactNode }) {
  const shown = p.addedYou !== false && "lastSeen" in p ? p : null;
  return (
    <div>
      <div className="tw:flex tw:items-center tw:gap-2 tw:py-1">
        <button type="button" data-player={p.id} onClick={() => host.open(p)} className="tw:-mx-1.5 tw:flex tw:min-h-14 tw:min-w-0 tw:flex-1 tw:items-center tw:gap-3 tw:rounded-[13px] tw:px-1.5 tw:py-1 tw:text-left tw:hover:bg-ink/6">
          <Initial name={p.name} />
          <span className="tw:min-w-0 tw:flex-1">
            <span className="tw:block tw:truncate tw:text-[15px] tw:font-semibold">{p.name}</span>
            <span className="tw:block tw:text-[12.5px] tw:leading-snug tw:text-dim">
              {shown ? <>{shown.tanks} {shown.tanks === 1 ? "Habitat" : "Habitats"} · {inhabitants(shown.pets)} · <span className={shown.online ? "tw:text-leaf" : ""}>{seenText(shown.lastSeen, shown.online)}</span></> : "Hasn't added you back yet."}
            </span>
          </span>
          {!aside && <Chevron to="right" />}
        </button>
        {aside}
      </div>
    </div>
  );
}

export interface FriendsList {
  name: string | null;
  signedIn: boolean;
  /** a name was picked, and the server hasn't answered yet */
  waiting: boolean;
  /** what is wrong with your name */
  issue: string | null;
  addedYou: PlayerInfo[];
  friends: FriendInfo[] | null;
  loading: boolean;
  error: string | null;
  /** the add-friend box: what is typed, the answer to the last try, and whether one is running */
  typed: string;
  answer: { text: string; bad: boolean } | null;
  adding: boolean;
}

export function Friends({ host, d }: { host: FriendsHost; d: FriendsList }) {
  return (
    <div>
      <Card>
        <div>
          <div className="tw:flex tw:items-center tw:gap-3 tw:py-2.5">
            <Initial name={d.name ?? "?"} />
            <span className="tw:min-w-0 tw:flex-1">
              <span className="tw:block tw:text-[12.5px] tw:text-dim">You</span>
              <span className="tw:block tw:truncate tw:text-[16px] tw:font-semibold">{d.name ?? "No Name Yet"}</span>
            </span>
            <Button onClick={host.askName} kind={d.name ? "plain" : "main"}>{d.name ? "Rename" : "Pick a Name"}</Button>
          </div>
        </div>
      </Card>
      {d.issue && <div className="tw:mb-3"><Note tone="warn">{d.issue}</Note></div>}
      {!d.signedIn ? <Say>{d.waiting ? "Signing you in… friends show up here once you're connected." : "Pick a player name to add friends. Your friends add you with it too."}</Say> : (
        <>
          <form className="tw:mb-2 tw:flex tw:gap-2" onSubmit={(e) => {
            e.preventDefault();
            host.add(d.typed);
          }}>
            {/* (typing must not trigger game shortcuts. 16 px text: iPhones zoom in on anything smaller) */}
            <input type="text" aria-label="Friend's Player Name" maxLength={16} placeholder="Friend's Player Name" autoComplete="off" autoCapitalize="off" spellCheck={false} value={d.typed} onChange={(e) => host.type(e.target.value)} onKeyDown={(e) => e.stopPropagation()} className="tw:min-h-11 tw:min-w-0 tw:flex-1 tw:rounded-[13px] tw:border-0 tw:bg-black/22 tw:px-3.5 tw:text-base tw:text-ink tw:inset-ring tw:inset-ring-ink/20 tw:placeholder:text-dim" />
            <button type="submit" disabled={d.adding} className="tw:min-h-11 tw:flex-none tw:rounded-[13px] tw:bg-gold tw:px-3.5 tw:text-[13.5px] tw:font-semibold tw:text-night tw:disabled:opacity-50">{d.adding ? "Adding…" : "Add Friend"}</button>
          </form>
          {d.answer ? <div className="tw:mb-4"><Note tone={d.answer.bad ? "bad" : "good"}>{d.answer.text}</Note></div> : <Say>Tell your friends your player name so they can add you. Only players you add can see your habitats and send you pets.</Say>}
          {d.addedYou.length > 0 && (
            <Section title="Added You" count={d.addedYou.length}>
              <Card>{d.addedYou.map((p) => <Player key={p.id} p={p} host={host} aside={<Button kind="main" onClick={() => host.add(p.name)}>Add Back</Button>} />)}</Card>
            </Section>
          )}
          <Section title="Friends" count={d.friends?.length || undefined} aside={<Button onClick={host.refresh} disabled={d.loading}>Refresh</Button>}>
            {d.loading && !d.friends ? <Say>Waking up the server… this can take up to a minute the first time.</Say>
              : d.error ? <Note tone="warn">{d.error}</Note>
              : !d.friends?.length ? <Empty title="No Friends Yet">Ask a friend for their player name and add it above.</Empty>
              : <Card>{d.friends.map((p) => <Player key={p.id} p={p} host={host} />)}</Card>}
          </Section>
        </>
      )}
    </div>
  );
}

export function Offers({ host, incoming, outgoing }: { host: FriendsHost; incoming: Offer[]; outgoing: Offer[] }) {
  if (!incoming.length && !outgoing.length) return <div className="tw:pt-1"><Empty title="No Offers">Open a friend to give, sell or trade them a pet.</Empty></div>;
  const part = (title: string, all: Offer[]) => all.length > 0 && <Section title={title} count={all.length}>{all.map((o) => <OfferCard key={o.id} host={host} o={o} />)}</Section>;
  return <div>{part("Offers for You", incoming)}{part("Waiting for an Answer", outgoing)}</div>;
}

function OfferCard({ host, o }: { host: FriendsHost; o: Offer }) {
  const [busy, setBusy] = useState(false);
  const pet = `${o.pet.name} the ${petLabel(o.pet)}`, want = o.want ? `${o.want.name} the ${petLabel(o.want)}` : "", price = "$" + fmtMoney(o.price ?? 0);
  const text = o.mine === "to"
    ? { gift: `${o.from.name} wants to give you ${pet}.`, sale: `${o.from.name} wants to sell you ${pet} for ${price}.`, trade: `${o.from.name} offers ${pet} for your ${want}.` }[o.kind]
    : { gift: `${pet} is waiting for ${o.to.name} to say yes.`, sale: `${pet} is for sale to ${o.to.name} for ${price}: waiting for an answer.`, trade: `Your ${pet} for ${o.to.name}'s ${want}: waiting for an answer.` }[o.kind];
  const press = (how: "accept" | "decline" | "cancel") => async () => {
    sound.click();
    setBusy(true);
    await host.answer(o, how);
    setBusy(false);
  };
  const picture = (p: PetRef) => <Pet host={host} p={p} size="tw:h-14 tw:w-18 tw:rounded-[12px]" />;
  return (
    <div className="tw:mb-2.5 tw:rounded-[18px] tw:bg-card tw:p-3.5 tw:inset-ring tw:inset-ring-line">
      <span className="tw:flex tw:items-center tw:gap-3 tw:text-[20px] tw:text-gold">
        {picture(o.pet)}<Icon name={o.kind === "gift" ? "gift" : "swap"} />
        {o.kind === "trade" && o.want && picture(o.want)}
        {o.kind === "sale" && <span className="tw:text-[17px] tw:font-semibold tw:tabular-nums">{price}</span>}
      </span>
      <span className="tw:my-2.5 tw:block tw:text-[14px] tw:leading-snug">{text}</span>
      <Buttons>
        {o.mine === "to" ? (
          <>
            <Button wide disabled={busy} onClick={press("decline")}>No Thanks</Button>
            <Button wide kind="main" disabled={busy} onClick={press("accept")}>{{ gift: "Accept", sale: `Buy ${price}`, trade: "Trade" }[o.kind]}</Button>
          </>
        ) : <Button wide disabled={busy} onClick={press("cancel")}>Take Back</Button>}
      </Buttons>
    </div>
  );
}

const Send = ({ host, to }: { host: FriendsHost; to: VisitedPlayer }) => (
  <div className="tw:mb-3"><Buttons><Button wide kind="main" onClick={() => host.gift(to)}>Give a Pet</Button><Button wide onClick={() => host.sell(to)}>Sell a Pet</Button></Buttons></div>
);
const TANK_THUMB = { tiny: "tankExtra", small: "tankS", medium: "tankM", large: "tankL" } as const;

/** a friend's page: their habitats, and what you can send them (`p`: null while it loads) */
export function Friend({ host, who, p, error, signedIn, friend }: { host: FriendsHost; who: { id: string; name: string }; p: VisitedPlayer | null; error: string | null; signedIn: boolean; friend: boolean }) {
  return (
    <div>
      {!p ? (error ? <div className="tw:mb-3"><Note tone="warn">{error}</Note></div> : <Say>Loading their habitats…</Say>) : (
        <>
          <Say>{seenText(p.lastSeen, p.online)}</Say>
          {signedIn && p.tanks.length > 0 && <Send host={host} to={p} />}
          {!p.tanks.length && <Empty title="No Habitats Yet">{p.name} hasn't shared a habitat yet.</Empty>}
          {p.tanks.map((t, i) => {
            const alive = t.fish.filter((f) => !f.dead);
            return (
              <button key={i} type="button" aria-label={`Visit ${t.name}`} onClick={() => host.visit(p, i)} className="tw:mb-2.5 tw:flex tw:w-full tw:items-center tw:gap-3 tw:rounded-[18px] tw:bg-card tw:p-3 tw:text-left tw:inset-ring tw:inset-ring-line tw:transition-colors tw:hover:bg-ink/12">
                <span className={`${STAGE} tw:h-20 tw:w-26 tw:rounded-[13px]`}><Pic id={t.tank} draw={(img) => showThumb(img, itemThumb(host.renderer, TANK_THUMB[t.tank]))} /></span>
                <span className="tw:min-w-0 tw:flex-1">
                  <span className="tw:block tw:truncate tw:text-[16px] tw:font-semibold">{t.name}</span>
                  <span className="tw:block tw:text-[12.5px] tw:text-dim">{TANK_SIZES[t.tank].name} · {inhabitants(alive.length)}</span>
                  <span className="tw:mt-1.5 tw:flex tw:gap-1 tw:overflow-hidden">{alive.slice(0, 5).map((f) => <Pet key={f.id} host={host} p={f} size="tw:h-7 tw:w-9 tw:rounded-[8px]" />)}</span>
                </span>
                <span className="tw:flex tw:items-center tw:gap-1 tw:text-[13.5px] tw:font-semibold tw:text-gold">Visit<Chevron to="right" /></span>
              </button>
            );
          })}
        </>
      )}
      {/* remove them from your friends, or add them (someone who added you) */}
      {signedIn && (p || error) && (
        <div className="tw:mt-4 tw:flex">{friend ? <Button wide kind="danger" onClick={() => host.remove(who)}>Remove from Friends</Button> : <Button wide kind="main" onClick={() => host.add(who.name)}>Add as a Friend</Button>}</div>
      )}
    </div>
  );
}

/** the pets of the tank you are visiting: offer one of yours for one of them */
export function VisitPets({ host, to, pets, signedIn }: { host: FriendsHost; to: VisitedPlayer; pets: FishSave[]; signedIn: boolean }) {
  return (
    <div>
      {signedIn ? <Send host={host} to={to} /> : <Say>Pick a player name (Friends button) to send gifts, sales and trades.</Say>}
      {!pets.length ? <Empty title="No Inhabitants Yet">No inhabitants in this habitat.</Empty> : (
        <>
          <Say>Like one of {to.name}'s pets? Offer one of yours for it.</Say>
          <Card>
            {pets.map((f) => (
              <div key={f.id}>
                <div className="tw:flex tw:items-center tw:gap-3 tw:py-2">
                  <Pet host={host} p={f} size="tw:h-12 tw:w-15 tw:rounded-[11px]" />
                  <span className="tw:min-w-0 tw:flex-1">
                    <span className="tw:block tw:truncate tw:text-[15px] tw:font-semibold">{f.name}</span>
                    <span className="tw:block tw:truncate tw:text-[12.5px] tw:text-dim">{f.grow !== undefined && f.grow < 1 && "Baby "}{petLabel(f)}</span>
                  </span>
                  {signedIn && <Button onClick={() => host.trade(to, f)}>Trade</Button>}
                </div>
              </div>
            ))}
          </Card>
        </>
      )}
    </div>
  );
}
