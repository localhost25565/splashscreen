// The step 1 tests of the v3 plan: `bun run v3`, then open the address it prints (wiki/v3-plan.md). Throwaway: none of this
// is in the game, and the game's build doesn't know about it.
//
// It bundles the game as the real build does (small and in production mode, so the speed is the real one) with two changes
// made on the way through, never in the files: the game hands out its insides (`__game`, as the dev server does), and it asks
// the test for each frame. Everything is served from memory to this computer and its own network; nothing is uploaded.
import { networkInterfaces } from "node:os";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const HERE = import.meta.dir, ROOT = join(HERE, "../../.."), KEEP = join(ROOT, ".scratch/v3-results.json");
const PORT = Number(process.env.PORT) || 3005;

function swap(text: string, from: string, to: string) {
  if (text.split(from).length !== 2) throw new Error(`The game changed: expected exactly one "${from}". Update src/dev/v3/serve.ts.`);
  return text.replace(from, () => to);
}

console.log("Building the tests…");
const built = await Bun.build({
  entrypoints: ["game.ts", "touch.ts", "menu.ts"].map((f) => join(HERE, f)).concat(join(ROOT, "src/styles.css"), join(HERE, "v3.css")),
  minify: true,
  splitting: true,
  target: "browser",
  publicPath: "/",
  naming: { entry: "[name].[ext]", chunk: "chunk-[hash].[ext]", asset: "asset-[hash].[ext]" },
  define: { "process.env.NODE_ENV": '"production"', __MP_SERVER__: '""' },
  plugins: [{
    name: "v3",
    setup(b) {
      b.onLoad({ filter: /[\\/]src[\\/]main\.ts$/ }, async ({ path }) => {
        let text = await Bun.file(path).text();
        text = swap(text, 'if (process.env.NODE_ENV !== "production") {', "{");
        text = swap(text, "loopId = loopWin.requestAnimationFrame(frame);", "loopId = (window as any).__v3next(frame, loopWin);");
        return { contents: text, loader: "ts" };
      });
    },
  }],
});
if (!built.success) {
  for (const log of built.logs) console.error(log);
  process.exit(1);
}
const files = new Map(built.outputs.map((o) => [o.path.replace(/^\.?\/*/, "/"), o]));

// ---- pages
const guard = `<script>${(await Bun.file(join(HERE, "guard.js")).text()).replaceAll("</script", "<\\/script")}</script>`;
const read = (f: string) => Bun.file(join(HERE, f)).text();
const page = (body: string, cls: string, title: string, script: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8">${guard}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#0e1819">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Vivaria tests">
<title>${title}</title><link rel="stylesheet" href="/v3.css"></head><body class="${cls}">${body}<script type="module" src="${script}"></script></body></html>`;
// the game's own page, with the guard ahead of everything in it
let game = await Bun.file(join(ROOT, "index.html")).text();
game = swap(game, '<meta charset="UTF-8" />', `<meta charset="UTF-8" />${guard}`);
game = swap(game, '<link rel="stylesheet" href="./src/styles.css" />', '<link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/v3.css">');
game = swap(game, "./src/main.ts", "/game.js");
const pages: Record<string, string> = {
  "/": page(await read("menu.html"), "v3menu", "Vivaria step 1 tests", "/menu.js"),
  "/touch": page(await read("touch.html"), "v3touch", "Touch test", "/touch.js"),
  "/game": game,
};

// ---- results: kept in .scratch (never committed), so a phone's numbers end up on this computer
let results: unknown[] = [];
try {
  results = await Bun.file(KEEP).json();
} catch { /* the first run */ }
const fresh = { "Cache-Control": "no-store" };

const server = Bun.serve({
  port: PORT,
  hostname: "0.0.0.0",
  maxRequestBodySize: 300_000,
  async fetch(req) {
    const path = new URL(req.url).pathname;
    if (path === "/results") {
      if (req.method === "POST") {
        const r = await req.json().catch(() => null);
        if (!r || typeof r !== "object" || !Array.isArray(r.slices) || !r.total) return new Response("Not a result", { status: 400 });
        results = [...results, r].slice(-200);
        await mkdir(join(ROOT, ".scratch"), { recursive: true });
        await Bun.write(KEEP, JSON.stringify(results));
        console.log(`Result: ${r.how}, ${r.tank} gal, ${r.gfx}: ${Number(r.total.fps).toFixed(1)} frames a second`);
      }
      return Response.json(results, { headers: fresh });
    }
    if (pages[path]) return new Response(pages[path], { headers: { "Content-Type": "text/html; charset=utf-8", ...fresh } });
    const f = files.get(path);
    return f ? new Response(f, { headers: fresh }) : new Response("Not found", { status: 404 });
  },
});

console.log(`\nOn this computer:            http://localhost:${server.port}`);
for (const list of Object.values(networkInterfaces())) for (const a of list ?? []) if (a.family === "IPv4" && !a.internal) console.log(`On a phone on the same Wi-Fi: http://${a.address}:${server.port}`);
console.log(`Results are kept in ${KEEP}\nPress Ctrl+C to stop.`);
