// The real game, whole page and all, in a real browser that nobody sees (Bun.WebView with Chrome or Edge). It gets a browser
// profile of its own, thrown away afterwards, and an address no other page has, so it can't touch a real saved game.
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Clock } from "./clock";
import { World } from "./world";

const ROOT = join(import.meta.dir, "../..");

/** the browser to use, or null if this computer has none (Safari alone can't be used) */
export const CHROME = [
  process.env.BUN_CHROME_PATH,
  "/opt/pw-browsers/chromium",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  ...[process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA].flatMap((d) => (d ? [join(d, "Google/Chrome/Application/chrome.exe"), join(d, "Microsoft/Edge/Application/msedge.exe")] : [])),
].find((p): p is string => !!p && existsSync(p)) ?? null;

let files: Promise<Map<string, Blob>> | null = null;
/** the game's page as the real build makes it, with the insides handed out for checks (`__game`, as on the dev server) */
const build = () => (files ??= (async () => {
  const built = await Bun.build({ entrypoints: [join(ROOT, "index.html")], target: "browser", publicPath: "/", define: { "process.env.NODE_ENV": '"development"', __MP_SERVER__: '""' } });
  if (!built.success) throw new AggregateError(built.logs, "Couldn't bundle the game");
  return new Map(built.outputs.map((o) => [o.path.replace(/^\.?\/*/, "/"), o as Blob]));
})());

export class BrowserGame {
  private closed = false;
  private constructor(private w: World, private view: Bun.WebView, private server: Bun.Server<undefined>, private clock: Clock) {}

  /** open the game with these things on the device; `draws`: it can be asked for a picture (slower) */
  static async open(w: World, who: string, storage: Record<string, unknown>, draws = false) {
    const all = await build(), script = await Bun.file(join(import.meta.dir, "pageClock.js")).text();
    const seed = Number(Bun.hash.xxHash32(`${w.name}/${who}`)) | 0;
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      async fetch(req) {
        const { pathname, search } = new URL(req.url);
        if (pathname === "/seed") return new Response("<!doctype html><title>seed</title>", { headers: { "Content-Type": "text/html" } });
        if (pathname.startsWith("/api/")) {
          w.clock.now = Math.max(w.clock.now, Math.floor(Number(req.headers.get("x-test-now"))));
          const auth = req.headers.get("authorization"), body = await req.text();
          const r = await w.request(who, req.method, pathname + search, auth ? { authorization: auth } : {}, body || undefined);
          return new Response(r.text, { status: r.status });
        }
        if (pathname === "/") {
          const html = await all.get("/index.html")!.text();
          const put = `<meta charset="UTF-8" />\n<script>${script.replace("__NOW__", String(w.clock.now)).replace("__SEED__", String(seed)).replace("__DRAWS__", String(draws))}</script>`;
          return new Response(html.replace('<meta charset="UTF-8" />', () => put), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
        }
        const f = all.get(pathname);
        return f ? new Response(f) : new Response("Not found", { status: 404 });
      },
    });
    const view = new Bun.WebView({
      width: 480,
      height: 320,
      // (`url: false`: never the browser the person at this computer has open)
      backend: { type: "chrome", url: false, path: CHROME!, argv: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio", "--lang=en-US",
        // (nor any other address: no updates, no reports)
        "--disable-background-networking", "--disable-component-update", "--disable-sync", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"] },
    });
    const g = new BrowserGame(w, view, server, w.clock);
    w.atEnd.push(() => g.close());
    await view.navigate(`${server.url}seed`);
    const keep = { "vivaria.gfx.v1": "low", ...storage };
    await view.evaluate(`(() => { localStorage.clear(); for (const [k, v] of Object.entries(${JSON.stringify(keep)})) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); return 1; })()`);
    await g.reload();
    return g;
  }
  /** load the page (again), up to its first frames */
  async reload() {
    await this.view.navigate(`${this.server.url}?server=${encodeURIComponent(this.server.url.origin)}`);
    await this.play(0.5);
    if (!(await this.ask("!!window.__game && window.__booted === true"))) throw new Error(`The game didn't start: ${await this.ask("__test.problems.join()")}`);
  }
  /** what an expression gives in the page (`game`: the game's insides) */
  ask<T = any>(expression: string): Promise<T> {
    return this.view.evaluate<T>(expression.replace(/\bgame\b/g, "window.__game"));
  }
  /** wait for the answers still on their way, with the clock standing still (after a press that asks the server something) */
  async settled() {
    await this.ask("__test.settled()");
  }
  async play(seconds: number) {
    const now = await this.ask<number>(`__test.play(${seconds})`);
    this.clock.now = Math.max(this.clock.now, Math.floor(now));
  }
  /** do something in the game that takes a while */
  until<T = any>(expression: string): Promise<T> {
    return this.ask<T>(`__test.until(${expression})`);
  }
  saved(): Promise<any> {
    return this.ask(`JSON.parse(localStorage.getItem("vivaria.save.v1"))`);
  }
  /** the page as a PNG, to look at it when a test fails */
  screenshot() {
    return this.view.screenshot({ encoding: "buffer" });
  }
  async close() {
    if (this.closed) return;
    this.closed = true;
    this.w.log.push(`the page's saved game: ${Bun.hash(JSON.stringify(await this.saved())).toString(36)}`);
    const problems = await this.ask<string[]>("__test.problems");
    this.view.close();
    await this.server.stop(true);
    if (problems.length) this.w.problem("browser", problems);
  }
}
