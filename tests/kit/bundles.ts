// The game's code and the server's code, each bundled once and then started as often as a test likes. Every start is a new
// copy with its own memory (as a page load or a server restart is), handed the pretend clock, storage and network by name:
// inside it, `Date`, `localStorage`, `fetch` and so on are the tests' own.
import { join } from "node:path";

const ROOT = join(import.meta.dir, "../..");
/** where the pretend server lives: an address that can't exist */
export const SERVER = "https://server.vivaria.invalid";

type Start = (names: Record<string, unknown>) => Promise<void>;
async function bundle(entry: string, how: Partial<Bun.BuildConfig>): Promise<Start> {
  const built = await Bun.build({ entrypoints: [join(ROOT, entry)], format: "esm", ...how } as Bun.BuildConfig);
  if (!built.success) throw new AggregateError(built.logs, `Couldn't bundle ${entry}`);
  const code = `"use strict";\n${await built.outputs[0].text()}\n//# sourceURL=${entry}`;
  const Async = (async () => {}).constructor as new (...a: string[]) => (...a: unknown[]) => Promise<void>;
  const made = new Map<string, (...a: unknown[]) => Promise<void>>();
  return (names) => {
    const keys = Object.keys(names), id = keys.join();
    if (!made.has(id)) made.set(id, new Async(...keys, code));
    return made.get(id)!(...Object.values(names));
  };
}

/** what the server gets instead of Bun's and Node's own modules (server/db.ts, server/index.ts, admin/index.ts) */
const pretend: Record<string, string> = {
  bun: "export const SQL = __bun.SQL;",
  "node:crypto": "export const { createHash, randomBytes, timingSafeEqual } = __crypto;",
};

export const [startGame, startServer] = await Promise.all([
  // (as players get it: production mode, with a server address built in)
  bundle("tests/kit/game.ts", { target: "browser", define: { "process.env.NODE_ENV": '"production"', __MP_SERVER__: JSON.stringify(SERVER) } }),
  bundle("server/index.ts", {
    target: "browser", // (as plain code: for Bun, its own modules would be left as imports)
    define: { "import.meta.url": '"file:///vivaria-tests/admin/index.ts"' },
    plugins: [{
      name: "pretend",
      setup(b) {
        b.onResolve({ filter: /^(bun|node:crypto)$/ }, ({ path }) => ({ path, namespace: "pretend" }));
        b.onLoad({ filter: /.*/, namespace: "pretend" }, ({ path }) => ({ contents: pretend[path], loader: "js" }));
      },
    }],
  }),
]);
