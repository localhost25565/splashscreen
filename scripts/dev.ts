// The dev server (`bun run dev`): the game from its source, reloading as files change, and the v3 tests at /v3-test/ as the build
// has them (src/dev/v3/, throwaway: they are built the first time the page is opened; restart to build them again).
import game from "../index.html";
import { buildTests } from "../src/dev/v3/build";

let tests: ReturnType<typeof buildTests> | null = null;
const wanted = Number(process.env.PORT) || 3000;
const serve = (port: number) => Bun.serve({
  port,
  development: true,
  routes: {
    "/v3-test": (req) => Response.redirect(new URL("/v3-test/", req.url).href, 302),
    "/v3-test/*": async (req) => {
      const path = new URL(req.url).pathname.slice("/v3-test/".length) || "index.html";
      try {
        const f = (await (tests ??= buildTests())).get(path);
        if (f === undefined) return new Response("Not found", { status: 404 });
        return new Response(f, { headers: { "Cache-Control": "no-store", ...(path.endsWith(".html") ? { "Content-Type": "text/html; charset=utf-8" } : {}) } });
      } catch (e) {
        tests = null;
        console.error(e);
        return new Response(`The v3 tests couldn't be built.\n\n${e}`, { status: 500 });
      }
    },
    "/*": game,
  },
});
// (the port is taken: the next free one, unless a certain one was asked for)
function start() {
  for (let port = wanted; ; port++) {
    try {
      return serve(port);
    } catch (e) {
      if (process.env.PORT || (e as { code?: string }).code !== "EADDRINUSE" || port > wanted + 20) throw e;
    }
  }
}
const server = start();
console.log(`Vivaria:       http://localhost:${server.port}\nThe v3 tests:  http://localhost:${server.port}/v3-test/`);
