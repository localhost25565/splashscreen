// Splashscreen admin: a separate little web app for giving players money, supplies, gear, decor and pets.
//
// It is kept apart from the game on purpose (nothing in src/ or server/ imports it), so deleting this folder removes
// it. It only READS the game's catalog (src/config) to know which pets and items exist.
//
// How a gift reaches a player: the game keeps each online player's whole save on the multiplayer server (table
// `saves`, see src/net/cloud.ts). This app edits that cloud save directly and bumps its revision, as if another
// device had played. The player's game notices the newer revision at its next check-in (about once a minute, or when
// the tab comes back) and reloads onto it. If that device has played since its last sync, the player is asked which
// game to keep instead ("Admin gift" vs this device); picking their own device drops the gift.
// Players without a cloud save (offline only, or cloud sync off) can't be reached. Gifts go to online players only
// (their game checked in within the last few minutes), so it picks the gift up right away.
//
// Run:  DATABASE_URL=postgres://… bun admin/server.ts      (from the repository root; port ADMIN_PORT, default 8790)
// Sign in with ADMIN_USER / ADMIN_PASS (defaults below).
import { SQL } from "bun";
import { randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { CATALOG, SPECIES, TANK_SIZES, sgOf, waterKind, type SpeciesId, type TankSize } from "#config";

const USER = process.env.ADMIN_USER ?? "money";
const PASS = process.env.ADMIN_PASS ?? "monetmonet";
const PORT = Number(process.env.ADMIN_PORT ?? process.env.PORT ?? 8790);
const SESSION_HOURS = 12;
/** a player is online when their game checked in this recently (the game checks in every minute while it is open;
 *  the same 3 minutes as ONLINE_MS in server/index.ts) */
const ONLINE_MIN = 3;

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set (the multiplayer server's Postgres: postgres://user:pass@host:5432/db)");
  process.exit(1);
}
const sql = new SQL(url);

// A log of every gift, in a table of its own (drop it with this app: `drop table admin_log`).
await sql`
  create table if not exists admin_log (
    id         bigserial primary key,
    at         timestamptz not null default now(),
    player_id  uuid not null,
    player     text not null,
    what       text not null
  )`;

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
    .map((s) => ({ id: s.id, name: s.name, kind: s.kind, schooling: s.schooling, variants: s.variants.map((v) => ({ id: v.id, name: v.name })) }))
    .sort((a, b) => a.name.localeCompare(b.name)),
  items: items
    .filter((c) => c.kind !== "food" && c.kind !== "care")
    .map((c) => ({ id: c.id, kind: c.kind, name: c.name, requires: c.requires ?? null }))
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
function parseSave(text: string): Save {
  const s = JSON.parse(text);
  if (!isObj(s) || s.version !== 2 || !Array.isArray(s.tanks) || !s.tanks.length) throw new HttpError(409, "This player's save is from an old version of the game: it can be changed once they play again");
  return s;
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

// ---- applying a gift
const rnd = (a: number, b: number) => +(a + Math.random() * (b - a)).toFixed(2);
const PET_NAMES = ["Bubbles", "Finn", "Coral", "Pebble", "Splash", "Nemo", "Ripple", "Sunny", "Mochi", "Pip", "Kelp", "Luna", "Ziggy", "Biscuit", "Tango", "Maple"];

/** apply a gift to the save in place; returns a line for the log */
function apply(s: Save, g: Save): string {
  const done: string[] = [];
  const tankAt = (i: unknown) => {
    const n = int(i, 0, s.tanks.length - 1, "Tank");
    const t = s.tanks[n];
    t.fish ??= [];
    t.items ??= [];
    t.gear ??= [];
    return t as Save;
  };
  s.nextId = Math.max(Number(s.nextId) || 10, 10);

  if (g.cents) {
    const c = int(g.cents, -1e9, 1e9, "Money");
    s.cents = Math.min(1e9, Math.max(0, (Number(s.cents) || 0) + c));
    done.push(`${money(c)} (now ${money(s.cents)})`);
  }
  for (const k of ["flake", "pellet", "brine"] as const) {
    const n = int(g.food?.[k], -9999, 9999, `${k} food`);
    if (!n) continue;
    s.food ??= { flake: 0, pellet: 0, brine: 0 };
    s.food[k] = Math.min(9999, Math.max(0, (Number(s.food[k]) || 0) + n));
    done.push(`${n} ${k}`);
  }
  for (const k of ["medicine", "conditioner", "saltMix"] as const) {
    const n = int(g[k], -9999, 9999, k);
    if (!n) continue;
    s[k] = Math.min(9999, Math.max(0, (Number(s[k]) || 0) + n));
    done.push(`${n} ${k}`);
  }
  if (g.item) {
    const c = byId.get(String(g.item.id));
    if (!c || c.kind === "food" || c.kind === "care") throw new HttpError(400, "Unknown item");
    const n = int(g.item.n ?? 1, 1, 50, "How many");
    if (c.kind === "decor" && g.item.where === "storage") {
      s.storage ??= {};
      s.storage[c.id] = Math.min(STORE_MAX, (Number(s.storage[c.id]) || 0) + n);
      done.push(`${n} × ${c.name} to storage`);
    } else if (ITEM_KINDS.has(c.kind)) {
      const t = tankAt(g.item.tank);
      if (t.items.length + n > MAX_ITEMS) throw new HttpError(400, `A tank holds at most ${MAX_ITEMS} items`);
      const size = TANK_SIZES[(t.tank as TankSize) ?? "medium"] ?? TANK_SIZES.medium;
      for (let i = 0; i < n; i++) t.items.push({ uid: s.nextId++, id: c.id, x: rnd(-size.w * 0.35, size.w * 0.35), z: rnd(-size.d * 0.3, size.d * 0.3), rot: rnd(0, 6.28) });
      done.push(`${n} × ${c.name} in ${t.name}`);
    } else if (c.kind === "gear") {
      const t = tankAt(g.item.tank);
      // the gear it needs comes along (Lv 3 brings Lv 2 and Lv 1)
      const chain: string[] = [];
      for (let id: string | undefined = c.id; id && byId.has(id); id = byId.get(id)!.requires) chain.unshift(id);
      for (const id of chain) if (!t.gear.includes(id)) t.gear.push(id);
      const size = TANK_GEAR[c.id];
      if (size && SIZE_ORDER.indexOf(size) > SIZE_ORDER.indexOf(t.tank ?? "tiny")) t.tank = size;
      done.push(`${chain.map((id) => byId.get(id)!.name).join(" + ")} for ${t.name}`);
    }
  }
  if (g.pet) {
    const sp = SPECIES[String(g.pet.species) as SpeciesId];
    if (!sp || !Object.prototype.hasOwnProperty.call(SPECIES, String(g.pet.species))) throw new HttpError(400, "Unknown species");
    const v = g.pet.variant ? sp.variants.find((x) => x.id === g.pet.variant) : null;
    if (g.pet.variant && !v) throw new HttpError(400, "Unknown look for that species");
    const n = int(g.pet.n ?? 1, 1, 30, "How many");
    const t = tankAt(g.pet.tank);
    if (t.fish.length + n > MAX_PETS) throw new HttpError(400, `A tank holds at most ${MAX_PETS} pets in a save`);
    const size = TANK_SIZES[(t.tank as TankSize) ?? "medium"] ?? TANK_SIZES.medium;
    const baby = g.pet.baby === true;
    const base = typeof g.pet.name === "string" ? g.pet.name.replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 16) : "";
    for (let i = 0; i < n; i++) {
      const look = v ?? sp.variants[Math.floor(Math.random() * sp.variants.length)];
      const name = base ? (n > 1 ? `${base.slice(0, 13)} ${i + 1}` : base) : PET_NAMES[Math.floor(Math.random() * PET_NAMES.length)];
      t.fish.push({
        id: s.nextId++,
        species: sp.id,
        variant: look.id,
        seed: Math.random(),
        ...(baby ? { grow: 0.35 } : {}),
        since: Date.now(),
        name,
        hunger: 70,
        happiness: 85,
        health: 100,
        x: rnd(-size.w * 0.3, size.w * 0.3),
        y: +(size.h * 0.55).toFixed(2),
        z: rnd(-size.d * 0.2, size.d * 0.2),
      });
    }
    done.push(`${n} × ${sp.name}${v ? ` (${v.name})` : ""}${baby ? " babies" : ""} in ${t.name}`);
  }
  if (!done.length) throw new HttpError(400, "Nothing to give");
  return done.join(", ");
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
  if (path === "/api/login" && req.method === "POST") {
    if (tooMany(ip)) throw new HttpError(429, "Too many tries: wait a minute");
    const b = await readJson(req);
    if (!same(String(b.user ?? ""), USER) || !same(String(b.pass ?? ""), PASS)) throw new HttpError(401, "Wrong user or password");
    const tok = randomBytes(32).toString("hex");
    sessions.set(hashTok(tok), Date.now() + SESSION_HOURS * 3600_000);
    return Response.json({ ok: true }, { headers: { "Set-Cookie": `adm=${tok}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_HOURS * 3600}${req.url.startsWith("https:") || req.headers.get("x-forwarded-proto") === "https" ? "; Secure" : ""}` } });
  }
  if (path === "/api/logout" && req.method === "POST") {
    const m = /(?:^|;\s*)adm=([a-f0-9]{64})/.exec(req.headers.get("cookie") ?? "");
    if (m) sessions.delete(hashTok(m[1]));
    return Response.json({ ok: true }, { headers: { "Set-Cookie": "adm=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" } });
  }
  if (!sessionOf(req)) throw new HttpError(401, "Sign in");

  if (path === "/api/catalog" && req.method === "GET") return Response.json(catalog);

  if (path === "/api/players" && req.method === "GET") {
    const q = (new URL(req.url).searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 32);
    const like = `%${q.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
    const rows = await sql`
      select p.id, p.name, p.pet_count, p.tank_count, p.last_seen, s.rev, s.updated_at as saved_at, s.device_label
      from players p left join saves s on s.player_id = p.id
      where p.name_key like ${like} and p.last_seen > now() - make_interval(mins => ${ONLINE_MIN})
      order by p.name_key limit 200`;
    return Response.json(rows);
  }

  const m = /^\/api\/players\/([^/]+)(\/grant)?$/.exec(path);
  if (m) {
    if (!UUID.test(m[1])) throw new HttpError(404, "No such player");
    const id = m[1].toLowerCase();
    if (!m[2] && req.method === "GET") {
      const [p] = await sql`select id, name, last_seen from players where id = ${id}`;
      if (!p) throw new HttpError(404, "No such player");
      const [s] = await sql`select data, rev, updated_at, device_label from saves where player_id = ${id}`;
      const log = await sql`select at, what from admin_log where player_id = ${id} order by at desc limit 20`;
      const online = Date.now() - new Date(p.last_seen).getTime() < ONLINE_MIN * 60_000;
      return Response.json({ id: p.id, name: p.name, lastSeen: p.last_seen, online, save: s ? { rev: Number(s.rev), updatedAt: s.updated_at, device: s.device_label, ...summary(parseSave(s.data)) } : null, log });
    }
    if (m[2] && req.method === "POST") {
      const g = await readJson(req);
      const out = await sql.begin(async (tx) => {
        const [p] = await tx`select name, last_seen > now() - make_interval(mins => ${ONLINE_MIN}) as online from players where id = ${id}`;
        if (!p) throw new HttpError(404, "No such player");
        if (!p.online) throw new HttpError(409, "This player is offline: gifts go to online players only");
        const [s] = await tx`select data from saves where player_id = ${id} for update`;
        if (!s) throw new HttpError(409, "This player has no cloud save yet (they play offline only, or turned cloud sync off)");
        const save = parseSave(s.data);
        const what = apply(save, g);
        save.savedAt = Date.now();
        const [r] = await tx`update saves set data = ${JSON.stringify(save)}, rev = rev + 1, device = 'admin', device_label = 'Admin gift', updated_at = now()
                             where player_id = ${id} returning rev`;
        await tx`insert into admin_log (player_id, player, what) values (${id}, ${p.name}, ${what})`;
        return { rev: Number(r.rev), what };
      });
      return Response.json(out);
    }
  }
  if (path === "/api/log" && req.method === "GET") return Response.json(await sql`select at, player, what from admin_log order by at desc limit 100`);
  throw new HttpError(404, "Not found");
}

const page = Bun.file(new URL("./index.html", import.meta.url));
const server = Bun.serve({
  port: PORT,
  async fetch(req, srv) {
    const path = new URL(req.url).pathname;
    const ip = srv.requestIP(req)?.address ?? "?";
    const sec = { "Cache-Control": "no-store", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" };
    if (!path.startsWith("/api/")) {
      if (path !== "/" && path !== "/index.html") return new Response("Not found", { status: 404 });
      return new Response(page, { headers: { ...sec, "Content-Type": "text/html; charset=utf-8" } });
    }
    try {
      const r = await api(req, path, ip);
      for (const [k, v] of Object.entries(sec)) r.headers.set(k, v);
      return r;
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status, headers: sec });
      console.error(req.method, path, e);
      return Response.json({ error: "Server error" }, { status: 500, headers: sec });
    }
  },
});
console.log(`Splashscreen admin → http://localhost:${server.port}`);
