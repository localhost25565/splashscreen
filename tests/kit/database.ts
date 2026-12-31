// The tests' database: PGlite, which is Postgres itself running inside this program, in memory. The server's own database
// code talks to it over a line that exists only on this computer, so nothing here can reach a real database.
import { PGlite } from "@electric-sql/pglite";
import { SQL } from "bun";

const pg = await PGlite.create();
/** the setting the database's clock reads (see fresh) */
const CLOCK = "vivaria.now";

/** a new line to the database forgets what the last one had prepared, and uses the tests' now() and ids before Postgres's own */
async function greet() {
  await pg.exec("discard all");
  await pg.exec("set search_path = public, pg_catalog; set timezone = 'UTC'");
  await pg.query("select set_config($1, $2, false)", [CLOCK, time]);
}
let time = "0";

/** Empty the database: every table goes, and ids are handed out from the start again. */
export async function fresh(seed: string) {
  await pg.exec(`
    drop schema if exists public cascade;
    create schema public;
    create sequence public.test_ids;
    create function public.now() returns timestamptz language sql stable as
      $$ select pg_catalog.to_timestamp(pg_catalog.current_setting('${CLOCK}')::float8 / 1000) $$;
    create function public.gen_random_uuid() returns uuid language sql volatile as
      $$ select pg_catalog.md5('${seed.replaceAll("'", "''")}' || pg_catalog.nextval('public.test_ids'))::uuid $$;
  `);
}

/** what now() says in the database */
export async function setTime(ms: number) {
  if (time === String(ms)) return;
  time = String(ms);
  await pg.query("select set_config($1, $2, false)", [CLOCK, time]);
}

/** ask the database directly (for a test's checks) */
export async function ask<T = Record<string, any>>(query: string, params: unknown[] = []): Promise<T[]> {
  return (await pg.query<T>(query, params)).rows;
}

/** everything in it, as text, to compare two runs */
export async function dump(): Promise<string> {
  const tables = await ask<{ t: string }>("select tablename as t from pg_catalog.pg_tables where schemaname = 'public' order by 1");
  let out = "";
  for (const { t } of tables) out += `${t}\n${(await ask<{ r: string }>(`select x::text as r from public."${t}" x order by 1`)).map((x) => x.r).join("\n")}\n`;
  return out;
}

// ---- the line: Postgres's own messages, passed on whole and one after another
interface Line {
  waiting: Buffer;
  greeted: boolean;
  turn: Promise<unknown>;
}
const lines = Bun.listen<Line>({
  hostname: "127.0.0.1",
  port: 0,
  socket: {
    open(s) {
      s.data = { waiting: Buffer.alloc(0), greeted: false, turn: Promise.resolve() };
    },
    data(s, chunk) {
      const line = s.data;
      line.waiting = Buffer.concat([line.waiting, chunk]);
      const whole: Buffer[] = [];
      for (;;) {
        // (every message starts with a letter and its length, except the first, which has only its length)
        const at = line.greeted ? 1 : 0;
        if (line.waiting.length < at + 4) break;
        const n = at + line.waiting.readInt32BE(at);
        if (line.waiting.length < n) break;
        whole.push(line.waiting.subarray(0, n));
        line.waiting = line.waiting.subarray(n);
        if (!line.greeted) {
          line.greeted = true;
          line.turn = line.turn.then(greet);
        }
      }
      if (!whole.length) return;
      line.turn = line.turn.then(async () => {
        for (const m of whole) {
          if (m[0] === 0x58) return; // ("X": the client is leaving)
          send(s, await pg.execProtocolRaw(m));
        }
      }).catch((e) => {
        console.error("test database", e);
        s.end(); // (the server's query fails at once instead of waiting)
      });
    },
    drain: (s) => flush(s),
    error(_, e) {
      console.error("test database line", e);
    },
  },
});
const queued = new WeakMap<object, Buffer>();
type Sock = Parameters<NonNullable<Parameters<typeof Bun.listen<Line>>[0]["socket"]["drain"]>>[0];
function send(s: Sock, bytes: Uint8Array) {
  queued.set(s, Buffer.concat([queued.get(s) ?? Buffer.alloc(0), bytes]));
  flush(s);
}
function flush(s: Sock) {
  const b = queued.get(s);
  if (!b?.length) return;
  const n = s.write(b);
  queued.set(s, b.subarray(Math.max(0, n)));
}
lines.unref();

/** the server's database client: Bun's own, over one line so the order of things is always the same */
export const connect = () => new SQL({ adapter: "postgres", hostname: "127.0.0.1", port: lines.port, username: "postgres", password: "postgres", database: "postgres", tls: false, max: 1, idleTimeout: 0 });
