// Vivaria admin, at /admin: a page for giving players money, supplies, gear, decor and pets, and for making
// any player a transfer code.
//
// Kept apart from the game on purpose: the multiplayer server (server/index.ts) loads this folder only if it is there,
// and the game's site (netlify.toml) passes /admin through to the server. Delete this folder to remove it (and, if you
// like, those few lines, and the gift table: `drop table admin_gifts`). It only READS the game's catalog (src/config) to
// know which pets and items exist.
//
// How a gift reaches a player: it waits on the server (table admin_gifts) until the player's game collects it with its
// offers, about once a minute, and adds it to the running game the way a friend's gift arrives ("makeGift" below).
// The save isn't replaced, so the player is never asked which game to keep. The game has to be a version that knows
// admin gifts (src/net/multiplayer.ts, AdminGift); an older one leaves them waiting. A player who is offline
// gets it when they next open the game; until then it can be taken back.
//
// Sign in with ADMIN_USER / ADMIN_PASS (defaults below).
import { sql } from "../server/db";
import { codeForPlayer } from "../server/transfers";
import { randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { CATALOG, SPECIES, TANK_SIZES, sgOf, waterKind, type SpeciesId, type TankSize } from "#config";

const USER = process.env.ADMIN_USER ?? "money";
const PASS = process.env.ADMIN_PASS || "monetmonet";
const SESSION_HOURS = 12;
/** a player is online when their game checked in this recently (the game checks in every minute while it is open;
 *  the same 3 minutes as ONLINE_MS in server/index.ts) */
const ONLINE_MIN = 3;
/** most players listed at once: those online, then the ones seen last (a search finds the rest) */
const LIST_MAX = 200;

// Every gift, waiting for the player's game or delivered, in a table of its own (drop it with this app:
// `drop table admin_gifts`).
let ready: Promise<unknown> | null = null;
const setup = () => (ready ??= sql`
  create table if not exists admin_gifts (
    id         uuid primary key default gen_random_uuid(),
    at         timestamptz not null default now(),
    player_id  uuid not null references players(id) on delete cascade,
    player     text not null,
    what       text not null,
    data       jsonb not null,
    done_at    timestamptz
  )`.then(() => sql`create index if not exists admin_gifts_waiting on admin_gifts (player_id) where done_at is null`).catch((e) => {
    ready = null; // try again on the next request
    throw e;
  }));

// ---- the catalog, as the page needs it
const MAX_PETS = 100; // per tank: sanitizeSave keeps no more (src/save.ts)
const MAX_ITEMS = 200;
const STORE_MAX = 9999; // supplies and storage counts top out here in a save
const ITEM_KINDS = new Set(["plant", "decor"]);
const items = CATALOG.filter((c) => !c.extraTank);
const byId = new Map(items.map((c) => [c.id, c]));
const TANK_GEAR: Record<string, TankSize> = { tankS: "small", tankM: "medium", tankL: "large" };
const SIZE_ORDER: TankSize[] = ["tiny", "small", "medium", "large"];

const catalog = {
  species: Object.values(SPECIES)
    .map((s) => ({ id: s.id, name: s.name, variants: s.variants.map((v) => ({ id: v.id, name: v.name })) }))
    .sort((a, b) => a.name.localeCompare(b.name)),
  items: items
    .filter((c) => c.kind !== "food" && c.kind !== "care")
    .map((c) => ({ id: c.id, kind: c.kind, name: c.name }))
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name)),
  sizes: Object.fromEntries(Object.entries(TANK_SIZES).map(([k, v]) => [k, { name: v.name, maxPets: v.maxPets, maxItems: v.maxItems }])),
};

// ---- sessions
const sessions = new Map<string, number>(); // token hash -> expiry (ms)
const hashTok = (t: string) => createHash("sha256").update(t).digest("hex");
const same = (a: string, b: string) => {
  const x = createHash("sha256").update(a).digest();
  const y = createHash("sha256").update(b).digest();
  return timingSafeEqual(x, y);
};
function sessionOf(req: Request): boolean {
  const m = /(?:^|;\s*)adm=([a-f0-9]{64})/.exec(req.headers.get("cookie") ?? "");
  if (!m) return false;
  const h = hashTok(m[1]);
  const exp = sessions.get(h);
  if (!exp || exp < Date.now()) {
    sessions.delete(h);
    return false;
  }
  return true;
}
const tries = new Map<string, { n: number; at: number }>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const t = tries.get(ip);
  if (!t || now - t.at > 60_000) {
    tries.set(ip, { n: 1, at: now });
    return false;
  }
  return ++t.n > 8;
}

class HttpError extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const int = (v: unknown, min: number, max: number, what: string) => {
  if (v === undefined || v === null || v === "") return 0;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${what}: a whole number from ${min} to ${max}`);
  return n;
};
const money = (c: number) => `${c < 0 ? "-" : ""}$${(Math.abs(c) / 100).toFixed(2)}`;

// ---- reading a save
type Save = Record<string, any>;
/** the player's cloud save (null when it can't be read: an old version of the game, or not a save) */
function readSave(text: string): Save | null {
  try {
    const s = JSON.parse(text);
    return isObj(s) && s.version === 2 && Array.isArray(s.tanks) && s.tanks.length ? s : null;
  } catch {
    return null;
  }
}
const waterOf = (t: Save) => waterKind(sgOf(Number(t?.env?.salt) || 0, Number(t?.env?.evap) || 0));

function summary(s: Save) {
  return {
    cents: s.cents ?? 0,
    food: s.food ?? {},
    medicine: s.medicine ?? 0,
    conditioner: s.conditioner ?? 0,
    saltMix: s.saltMix ?? 0,
    storage: s.storage ?? {},
    active: s.active ?? 0,
    tanks: s.tanks.map((t: Save, i: number) => ({
      i,
      name: t.name ?? `Tank ${i + 1}`,
      size: t.tank ?? "medium",
      water: waterOf(t),
      gear: Array.isArray(t.gear) ? t.gear : [],
      items: Array.isArray(t.items) ? t.items.map((it: Save) => it.id) : [],
      pets: Array.isArray(t.fish)
        ? t.fish.map((f: Save) => ({ name: f.name, species: SPECIES[f.species as SpeciesId]?.name ?? f.species, variant: f.variant, dead: !!f.dead, grow: f.grow ?? 1 }))
        : [],
    })),
  };
}

// ---- making a gift
// A gift is queued in admin_gifts. The player's game picks it up with its offers (GET /api/offers, about once a
// minute: server/index.ts asks giftsFor), adds it to the running game the way a friend's gift arrives, remembers it in
// the save (`gift:<id>` in mpDone, so it is never added twice) and tells the server (giftDone). Nothing in the save is
// replaced, so the player is never asked which game to keep.
const PET_NAMES = ["Bubbles", "Finn", "Coral", "Pebble", "Splash", "Nemo", "Ripple", "Sunny", "Mochi", "Pip", "Kelp", "Luna", "Ziggy", "Biscuit", "Tango", "Maple"];

/** what the game receives (the same shape as AdminGift in src/net/multiplayer.ts) */
interface Gift {
  what: string;
  cents?: number;
  food?: { flake?: number; pellet?: number; brine?: number };
  medicine?: number;
  conditioner?: number;
  saltMix?: number;
  /** plants and decor go into tank `tank` (decor into the storage under the tanks with `storage`); gear (and what it
   *  needs) is fitted to tank `tank` */
  item?: { id: string; n: number; tank: number; storage?: true };
  /** pets, given like a friend's gift (into the tank on screen if it suits them, else one that does) */
  pets?: { species: string; variant: string; seed: number; name: string; grow?: number; hunger: number; happiness: number; health: number; id: number; x: number; y: number; z: number }[];
}

/** check the page's request and turn it into a gift */
function makeGift(g: Save, tanks: number): Gift {
  const out: Gift = { what: "" };
  const done: string[] = [];
  if (g.cents) {
    out.cents = int(g.cents, -1e9, 1e9, "Money");
    done.push(money(out.cents));
  }
  for (const k of ["flake", "pellet", "brine"] as const) {
    const n = int(g.food?.[k], -9999, 9999, `${k} food`);
    if (!n) continue;
    (out.food ??= {})[k] = n;
    done.push(`${n} ${k} food`);
  }
  const careName = { medicine: "medicine", conditioner: "water conditioner", saltMix: "salt mix" };
  for (const k of ["medicine", "conditioner", "saltMix"] as const) {
    const n = int(g[k], -9999, 9999, k);
    if (!n) continue;
    out[k] = n;
    done.push(`${n} ${careName[k]}`);
  }
  if (g.item) {
    const c = byId.get(String(g.item.id));
    if (!c || c.kind === "food" || c.kind === "care" || c.kind === "tool") throw new HttpError(400, "Unknown item");
    const n = c.kind === "gear" ? 1 : int(g.item.n ?? 1, 1, 50, "How many");
    const tank = int(g.item.tank, 0, Math.max(0, tanks - 1), "Tank");
    const storage = c.kind === "decor" && g.item.where === "storage";
    out.item = { id: c.id, n, tank, ...(storage ? { storage: true as const } : {}) };
    if (c.kind === "gear") {
      const chain: string[] = [];
      for (let id: string | undefined = c.id; id && byId.has(id); id = byId.get(id)!.requires) chain.unshift(id);
      done.push(chain.map((id) => byId.get(id)!.name).join(" + "));
    } else done.push(`${n > 1 ? n + " × " : ""}${c.name}${storage ? " (in the storage)" : ""}`);
  }
  if (g.pet) {
    if (!Object.prototype.hasOwnProperty.call(SPECIES, String(g.pet.species))) throw new HttpError(400, "Unknown species");
    const sp = SPECIES[String(g.pet.species) as SpeciesId];
    const v = g.pet.variant ? sp.variants.find((x) => x.id === g.pet.variant) : null;
    if (g.pet.variant && !v) throw new HttpError(400, "Unknown look for that species");
    const n = int(g.pet.n ?? 1, 1, 30, "How many");
    const baby = g.pet.baby === true;
    const base = typeof g.pet.name === "string" ? g.pet.name.replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 16) : "";
    out.pets = [];
    for (let i = 0; i < n; i++) {
      const look = v ?? sp.variants[Math.floor(Math.random() * sp.variants.length)];
      const name = base ? (n > 1 ? `${base.slice(0, 13)} ${i + 1}` : base) : PET_NAMES[Math.floor(Math.random() * PET_NAMES.length)];
      out.pets.push({ id: 0, species: sp.id, variant: look.id, seed: Math.random(), ...(baby ? { grow: 0.35 } : {}), name, hunger: 70, happiness: 85, health: 100, x: 0, y: 1, z: 0 });
    }
    done.push(`${n > 1 ? n + " × " : /^[AEIOU]/.test(sp.name) ? "an " : "a "}${sp.name}${v ? ` (${v.name})` : ""}${baby ? (n > 1 ? " babies" : " baby") : ""}`);
  }
  if (!done.length) throw new HttpError(400, "Nothing to give");
  out.what = done.join(", ");
  return out;
}

/** gifts collected how long ago are listed again for a game catching up on another copy of its save (as offers are). Counted from
 *  when it was collected: it may have waited for weeks before that */
const REPLAY_DAYS = 30;

/** the gifts the player's game hasn't picked up yet (with `all`: also those of the last 30 days, marked `settled`) */
export async function giftsFor(player: string, all: boolean): Promise<(Gift & { id: string; settled: boolean })[]> {
  await setup();
  const rows = await sql`select id, data, done_at from admin_gifts
                         where player_id = ${player} and (done_at is null or (${all} and done_at > now() - make_interval(days => ${REPLAY_DAYS})))
                         order by done_at desc nulls first, at limit 50`;
  return rows.map((r: Save) => ({ ...(typeof r.data === "string" ? JSON.parse(r.data) : r.data), id: r.id, settled: r.done_at !== null }));
}

/** the player's game added this gift */
export async function giftDone(player: string, id: string) {
  if (!UUID.test(id)) return;
  await setup();
  await sql`update admin_gifts set done_at = now() where id = ${id.toLowerCase()} and player_id = ${player} and done_at is null`;
}

// ---- routes
async function readJson(req: Request): Promise<Save> {
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) throw new HttpError(415, "JSON only");
  const t = await req.text();
  if (t.length > 20_000) throw new HttpError(413, "Too much data");
  try {
    const v = JSON.parse(t);
    if (!isObj(v)) throw 0;
    return v;
  } catch {
    throw new HttpError(400, "Bad JSON");
  }
}

async function api(req: Request, path: string, ip: string): Promise<Response> {
  await setup();
  if (path === "/admin/api/login" && req.method === "POST") {
    if (tooMany(ip)) throw new HttpError(429, "Too many tries: wait a minute");
    const b = await readJson(req);
    if (!same(String(b.user ?? ""), USER) || !same(String(b.pass ?? ""), PASS)) throw new HttpError(401, "Wrong user or password");
    const tok = randomBytes(32).toString("hex");
    sessions.set(hashTok(tok), Date.now() + SESSION_HOURS * 3600_000);
    return Response.json({ ok: true }, { headers: { "Set-Cookie": `adm=${tok}; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=${SESSION_HOURS * 3600}${req.url.startsWith("https:") || req.headers.get("x-forwarded-proto") === "https" ? "; Secure" : ""}` } });
  }
  if (path === "/admin/api/logout" && req.method === "POST") {
    const m = /(?:^|;\s*)adm=([a-f0-9]{64})/.exec(req.headers.get("cookie") ?? "");
    if (m) sessions.delete(hashTok(m[1]));
    return Response.json({ ok: true }, { headers: { "Set-Cookie": "adm=; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=0" } });
  }
  if (!sessionOf(req)) throw new HttpError(401, "Sign in");

  if (path === "/admin/api/catalog" && req.method === "GET") return Response.json(catalog);

  if (path === "/admin/api/players" && req.method === "GET") {
    const ask = new URL(req.url).searchParams;
    const show = ask.get("show") ?? "all"; // or "online" / "offline"
    const q = (ask.get("q") ?? "").trim().toLowerCase().slice(0, 32);
    const like = `%${q.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
    const rows = await sql`
      select p.id, p.name, p.pet_count, p.tank_count, p.last_seen, p.last_seen > now() - make_interval(mins => ${ONLINE_MIN}) as online, s.rev, s.updated_at as saved_at, s.device_label
      from players p left join saves s on s.player_id = p.id
      where p.name_key like ${like} and (${show === "all"} or (p.last_seen > now() - make_interval(mins => ${ONLINE_MIN})) = ${show === "online"})
      order by online desc, case when p.last_seen > now() - make_interval(mins => ${ONLINE_MIN}) then null else p.last_seen end desc, p.name_key limit ${LIST_MAX}`;
    const [n] = await sql`select count(*)::int as all, (count(*) filter (where last_seen > now() - make_interval(mins => ${ONLINE_MIN})))::int as online from players where name_key like ${like}`;
    return Response.json({ players: rows, all: n.all, online: n.online });
  }

  const m = /^\/admin\/api\/players\/([^/]+)(\/grant|\/code|\/takeback)?$/.exec(path);
  if (m) {
    if (!UUID.test(m[1])) throw new HttpError(404, "No such player");
    const id = m[1].toLowerCase();
    if (!m[2] && req.method === "GET") {
      const [p] = await sql`select id, name, last_seen from players where id = ${id}`;
      if (!p) throw new HttpError(404, "No such player");
      const [s] = await sql`select data, rev, updated_at, device_label from saves where player_id = ${id}`;
      const log = await sql`select id, at, what, done_at from admin_gifts where player_id = ${id} order by done_at desc nulls first, at desc limit 50`;
      const online = Date.now() - new Date(p.last_seen).getTime() < ONLINE_MIN * 60_000;
      const save = s ? readSave(s.data) : null;
      return Response.json({ id: p.id, name: p.name, lastSeen: p.last_seen, online, hasSave: !!s, save: save ? { rev: Number(s.rev), updatedAt: s.updated_at, device: s.device_label, ...summary(save) } : null, log });
    }
    if (m[2] === "/code" && req.method === "POST") {
      await readJson(req); // (JSON only, as every other change)
      const made = await codeForPlayer(id);
      if (made === "no save") throw new HttpError(409, "This player has no cloud save, so there is no game to hand over");
      if (!made) throw new HttpError(503, "Try again in a moment");
      return Response.json(made);
    }
    if (m[2] === "/grant" && req.method === "POST") {
      const g = await readJson(req);
      const [p] = await sql`select name from players where id = ${id}`;
      if (!p) throw new HttpError(404, "No such player");
      const [s] = await sql`select data from saves where player_id = ${id}`;
      const gift = makeGift(g, (s && readSave(s.data)?.tanks.length) || 1);
      const [r] = await sql`insert into admin_gifts (player_id, player, what, data) values (${id}, ${p.name}, ${gift.what}, ${JSON.stringify(gift)}::text::jsonb) returning id`;
      return Response.json({ id: r.id, what: gift.what });
    }
    // a gift their game hasn't collected yet
    if (m[2] === "/takeback" && req.method === "POST") {
      const gift = String((await readJson(req)).gift);
      const gone = UUID.test(gift) ? await sql`delete from admin_gifts where id = ${gift.toLowerCase()} and player_id = ${id} and done_at is null returning id` : [];
      if (!gone.length) throw new HttpError(409, "Too late: their game has it already");
      return Response.json({ ok: true });
    }
  }
  if (path === "/admin/api/log" && req.method === "GET") return Response.json(await sql`select at, player, what, done_at from admin_gifts order by at desc limit 100`);
  throw new HttpError(404, "Not found");
}

const page = Bun.file(new URL("./index.html", import.meta.url));
/** the page's own code (app.tsx, in React), bundled the first time someone opens it */
let code: Promise<string> | null = null;
async function bundle(): Promise<string> {
  const built = await Bun.build({ entrypoints: [Bun.fileURLToPath(new URL("./app.tsx", import.meta.url))], target: "browser", minify: true, define: { "process.env.NODE_ENV": '"production"' } });
  if (!built.success) throw new Error(built.logs.join("\n"));
  return built.outputs[0].text();
}
const SEC = { "Cache-Control": "no-store", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" };

/** answer a request for /admin or anything under it (`ip`: the caller's address, for the sign-in limit) */
export async function handleAdmin(req: Request, path: string, ip: string): Promise<Response> {
  if (!path.startsWith("/admin/api/")) {
    if (path === "/admin/app.js") {
      try {
        return new Response(await (code ??= bundle()), { headers: { ...SEC, "Content-Type": "text/javascript; charset=utf-8" } });
      } catch (e) {
        code = null; // try again on the next request
        console.error("admin page", e);
        return new Response("Server error", { status: 500, headers: SEC });
      }
    }
    if (path !== "/admin" && path !== "/admin/") return new Response("Not found", { status: 404, headers: SEC });
    return new Response(page, { headers: { ...SEC, "Content-Type": "text/html; charset=utf-8" } });
  }
  try {
    const r = await api(req, path, ip);
    for (const [k, v] of Object.entries(SEC)) r.headers.set(k, v);
    return r;
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status, headers: SEC });
    console.error("admin", req.method, path, e);
    return Response.json({ error: "Server error" }, { status: 500, headers: SEC });
  }
}
