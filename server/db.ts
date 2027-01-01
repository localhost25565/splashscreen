// Postgres storage for the multiplayer server: players (with a snapshot of their tanks) and offers (gifts and trades).
// Uses Bun's built-in Postgres client, so the server needs no npm packages.
import { SQL } from "bun";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set (postgres://user:pass@host:5432/db)");
  process.exit(1);
}
export const sql = new SQL(url);

/** Create the tables if they aren't there yet (safe to run on every start). */
export async function migrate() {
  await sql`
    create table if not exists players (
      id          uuid primary key default gen_random_uuid(),
      name        text not null,
      name_key    text not null unique,
      token_hash  text not null unique,
      tanks       jsonb not null default '[]'::jsonb,
      tank_count  int not null default 0,
      pet_count   int not null default 0,
      created_at  timestamptz not null default now(),
      updated_at  timestamptz,
      last_seen   timestamptz not null default now()
    )`;
  await sql`create index if not exists players_last_seen on players (last_seen desc)`;
  await sql`
    create table if not exists offers (
      id            uuid primary key,
      from_id       uuid not null references players(id) on delete cascade,
      to_id         uuid not null references players(id) on delete cascade,
      kind          text not null,
      pet           jsonb not null,
      want_id       int,
      want_preview  jsonb,
      want_pet      jsonb,
      status        text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled', 'expired')),
      from_settled  boolean not null default false,
      to_settled    boolean not null default false,
      created_at    timestamptz not null default now(),
      decided_at    timestamptz
    )`;
  // a friends list per player: one-way (you add them); someone who added you shows up under "Added you"
  await sql`
    create table if not exists friends (
      player_id   uuid not null references players(id) on delete cascade,
      friend_id   uuid not null references players(id) on delete cascade,
      created_at  timestamptz not null default now(),
      primary key (player_id, friend_id)
    )`;
  await sql`create index if not exists friends_friend on friends (friend_id)`;
  // sales came later: a price on the offer, and "sale" as a kind (older databases had a gift/trade-only check)
  await sql`alter table offers add column if not exists price int`;
  // the player's own picture for the frame beside their tank, shown to visitors (a small WebP or JPEG data URL)
  await sql`alter table players add column if not exists photo text`;
  await sql`
    do $$ begin
      if not exists (select 1 from pg_constraint where conname = 'offers_kind_check' and pg_get_constraintdef(oid) like '%sale%') then
        alter table offers drop constraint if exists offers_kind_check;
        alter table offers add constraint offers_kind_check check (kind in ('gift', 'trade', 'sale'));
      end if;
    exception when duplicate_object then null; -- another instance starting at the same moment added it
    end $$`;
  // one-time transfer codes: a saved game parked for a few minutes so another device can pick it up
  await sql`
    create table if not exists transfers (
      code        text primary key,
      data        text not null,
      expires_at  timestamptz not null
    )`;
  // further tokens of a player, beside the one in players: one for each code made on the admin page (transfers.ts)
  await sql`
    create table if not exists device_tokens (
      token_hash  text primary key,
      player_id   uuid not null references players(id) on delete cascade,
      created_at  timestamptz not null default now()
    )`;
  // cloud saves: each player's whole saved game, so several devices signed in as one player play the same game.
  // `rev` goes up by one on every upload; an upload names the rev it was based on and is refused if that isn't the
  // latest (compare-and-set), so one device can never silently overwrite another's newer progress.
  await sql`
    create table if not exists saves (
      player_id     uuid primary key references players(id) on delete cascade,
      data          text not null,
      rev           bigint not null,
      device        text not null default '',
      device_label  text not null default '',
      updated_at    timestamptz not null default now()
    )`;
  // pets that left in an accepted offer since removed by purgeOffers: just enough to refuse the same pet again from a
  // device that never caught up
  await sql`
    create table if not exists gone_pets (
      from_id  uuid not null references players(id) on delete cascade,
      pet_id   numeric not null,
      species  text not null,
      seed     float8
    )`;
  await sql`create index if not exists gone_pets_from on gone_pets (from_id, pet_id)`;
  // the Market: pets for sale to anyone. The copy in `pet` is what a buyer gets; the pet stays locked in the seller's tank
  // until its game has applied what became of the listing (seller_settled)
  await sql`
    create table if not exists listings (
      id              uuid primary key,
      seller_id       uuid not null references players(id) on delete cascade,
      buyer_id        uuid references players(id) on delete cascade,
      pet             jsonb not null,
      price           int not null,
      status          text not null default 'open' check (status in ('open', 'sold', 'cancelled', 'expired')),
      seller_settled  boolean not null default false,
      buyer_settled   boolean not null default false,
      created_at      timestamptz not null default now(),
      decided_at      timestamptz
    )`;
  await sql`create index if not exists listings_open on listings (created_at desc) where status = 'open'`;
  await sql`create index if not exists listings_seller on listings (seller_id)`;
  await sql`create index if not exists listings_buyer on listings (buyer_id) where buyer_id is not null`;
  await sql`create index if not exists offers_from on offers (from_id) where not from_settled`;
  await sql`create index if not exists offers_to on offers (to_id) where not to_settled`;
}

export interface PlayerRow {
  id: string;
  name: string;
  tanks: unknown;
  /** the picture in the frame beside their tank (a small WebP or JPEG data URL), or null for the fish drawing */
  photo: string | null;
  tank_count: number;
  pet_count: number;
  updated_at: Date | null;
  last_seen: Date;
}

export interface OfferRow {
  id: string;
  from_id: string;
  to_id: string;
  from_name: string;
  to_name: string;
  kind: "gift" | "trade" | "sale";
  pet: Record<string, unknown>;
  /** a sale's price in cents (the buyer's game pays it, the seller's game is paid) */
  price: number | null;
  want_id: number | null;
  want_preview: Record<string, unknown> | null;
  want_pet: Record<string, unknown> | null;
  status: "pending" | "accepted" | "declined" | "cancelled" | "expired";
  from_settled: boolean;
  to_settled: boolean;
  created_at: Date;
  decided_at: Date | null;
}

export interface ListingRow {
  id: string;
  seller_id: string;
  buyer_id: string | null;
  seller_name: string;
  /** an empty object: taken off sale before the listing itself ever arrived */
  pet: Record<string, unknown>;
  price: number;
  status: "open" | "sold" | "cancelled" | "expired";
  seller_settled: boolean;
  buyer_settled: boolean;
  created_at: Date;
  decided_at: Date | null;
}

/** a Market listing nobody bought comes off sale after this many days */
export const LISTING_DAYS = 7;

/** offers older than this that nobody answered expire, and the pet goes back to its owner */
export const OFFER_DAYS = 7;

/** finished offers are removed this many days after they were decided, once both games have applied them. It is also
 *  how far back a finished offer is listed again for a device catching up, so none is removed while still listed. */
export const OFFER_KEEP_DAYS = 30;

/** Remove the old finished offers and Market listings; returns how many. An offer a game hasn't applied yet (not settled on both sides)
 *  stays however old it is, so its pet and its money still arrive. One statement, so a pet's record in gone_pets is
 *  written together with its offer's removal or not at all. */
export async function purgeOffers(): Promise<number> {
  const [{ n }] = await sql`
    with old as (
      delete from offers
      where status <> 'pending' and from_settled and to_settled and decided_at < now() - make_interval(days => ${OFFER_KEEP_DAYS})
      returning from_id, to_id, status, pet, want_pet
    ), sold as (
      delete from listings
      where status <> 'open' and seller_settled and buyer_settled and decided_at < now() - make_interval(days => ${OFFER_KEEP_DAYS})
      returning seller_id, status, pet
    ), gone as (
      select from_id as id, pet from old where status = 'accepted'
      union all select to_id, want_pet from old where status = 'accepted' and want_pet is not null
      union all select seller_id, pet from sold where status = 'sold'
    ), kept as (
      insert into gone_pets (from_id, pet_id, species, seed)
      select id, (pet->>'id')::numeric, pet->>'species', case when jsonb_typeof(pet->'seed') = 'number' then (pet->>'seed')::float8 end
      from gone
    )
    select ((select count(*) from old) + (select count(*) from sold))::int as n`;
  return n;
}

/** how long a transfer code stays valid */
export const TRANSFER_MINUTES = 15;
