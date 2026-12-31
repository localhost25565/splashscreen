// A small pretend world for one test: a clock, an internet, a server with an empty database, and as many devices as the test
// asks for. The game's and the server's code in it are the real ones (see bundles.ts); only what surrounds them is pretend.
// The same name always gives the same world, down to the last random number.
import { createHash, timingSafeEqual } from "node:crypto";
import { SERVER, startGame, startServer } from "./bundles";
import { bytesFrom, Clock, mathWith, seeded, START } from "./clock";
import * as database from "./database";
import { Memory, page } from "./page";
import type { Game } from "./game";

/** how long a trip over the pretend internet takes (ms) */
const TRIP = 20;

/** what can go wrong with a request:
 *  - `unreachable`: it never gets to the server;
 *  - `answer lost`: the server does it, but the answer never arrives;
 *  - `silence`: the server does it, and the device waits until it gives up;
 *  - `held`: it hangs on the way until the test lets it through (`Held.deliver`), maybe long after the device gave up;
 *  - `server error`: the server answers 500 without doing it;
 *  - `error after`: the server does it, but answers 500;
 *  - `not our server`: something else answers with a web page. */
export type Fault = "unreachable" | "answer lost" | "silence" | "held" | "server error" | "error after" | "not our server";

/** a request stuck on the way */
export interface Held {
  what: string;
  deliver(): Promise<void>;
}

export class World {
  readonly clock = new Clock();
  readonly devices: Device[] = [];
  /** every request, in order: what came of the test, for comparing two runs */
  readonly log: string[] = [];
  /** errors and warnings nobody expected: a test fails if there are any */
  readonly problems: string[] = [];
  /** requests stuck on the way */
  readonly held: Held[] = [];
  /** to do when the test is over, also when it failed */
  readonly atEnd: (() => Promise<void>)[] = [];
  private busy = 0;
  private turn: Promise<unknown> = Promise.resolve();
  private server: { answer(req: Request): Promise<Response>; stop(): Promise<void> } | null = null;
  private callers = new WeakMap<Request, string>();
  private starts = 0;

  private constructor(readonly name: string, private env: Record<string, string>) {}

  static async make(name: string, env: Record<string, string> = {}): Promise<World> {
    const w = new World(name, env);
    await database.fresh(name);
    await w.startServer();
    return w;
  }

  // ---- time
  /** count something under way, so the clock waits for it */
  track<T>(p: Promise<T>): Promise<T> {
    this.busy++;
    const end = () => void this.busy--;
    p.then(end, end);
    return p;
  }
  /** wait until everything that can happen at this moment has happened */
  async settle() {
    for (let quiet = 0; quiet < 3; quiet = this.busy ? 0 : quiet + 1) await new Promise((r) => setImmediate(r));
  }
  /** let time go by: every timer due goes off in its turn, and what it starts is finished before the next one */
  async pass(ms: number) {
    const until = this.clock.now + ms;
    await this.settle();
    for (let t; (t = this.clock.take(until)); ) {
      t.run();
      await this.settle();
    }
    this.clock.now = Math.max(this.clock.now, until);
  }
  /** wait for something a device does that may need time to pass (a timeout) */
  async finish<T>(p: Promise<T>, longest = 5 * 60_000): Promise<T> {
    let done = false;
    const end = () => void (done = true);
    p.then(end, end);
    const until = this.clock.now + longest;
    for (;;) {
      await this.settle();
      if (done) return p;
      const t = this.clock.take(until);
      if (!t) throw new Error("It never finished.");
      t.run();
    }
  }

  // ---- the server
  private async startServer() {
    const random = seeded(`${this.name}/server/${++this.starts}`), { clock } = this;
    await database.setTime(clock.now);
    const sql = database.connect();
    const timers: number[] = [];
    let answer: ((req: Request) => Promise<Response>) | null = null;
    // (each query counts as under way, also those the server doesn't wait for, like its daily cleaning)
    const SQL = function () {
      const run = <T>(what: () => Promise<T>) => {
        const p = this_.track(database.setTime(clock.now).then(what));
        p.catch(() => {});
        return p;
      };
      const ask = (text: TemplateStringsArray, ...values: unknown[]) => run(() => sql(text, ...values));
      return Object.assign(ask, { begin: (f: (tx: unknown) => Promise<unknown>) => run(() => sql.begin(f)) });
    };
    const this_ = this;
    const every = (f: () => void, ms: number) => {
      const id = clock.add(f, ms, true);
      timers.push(id);
      return id;
    };
    await startServer({
      __bun: { SQL },
      __crypto: { createHash, timingSafeEqual, randomBytes: (n: number) => Buffer.from(bytesFrom(random, n)) },
      Bun: {
        serve: (o: { fetch(req: Request): Promise<Response> }) => {
          answer = (req) => o.fetch(req);
          return { port: 0, requestIP: (req: Request) => ({ address: this.callers.get(req) ?? "?" }) };
        },
        file: () => "(the admin page)",
      },
      process: { env: { DATABASE_URL: "postgres://pretend", ...this.env }, exit: (n: number) => { throw new Error(`The server stopped (${n})`); } },
      Date: clock.date(),
      Math: mathWith(random),
      setInterval: every,
      setTimeout: (f: () => void, ms: number) => clock.add(f, ms, false),
      clearTimeout: (id: number) => clock.drop(id),
      clearInterval: (id: number) => clock.drop(id),
      fetch: () => Promise.reject(new Error("The server doesn't call anyone.")),
      console: { log() {}, info() {}, debug() {}, warn: (...a: unknown[]) => this.problem("server", a), error: (...a: unknown[]) => this.problem("server", a) },
    });
    await this.settle();
    this.server = {
      answer: answer!,
      stop: async () => {
        for (const id of timers) clock.drop(id);
        await sql.close();
      },
    };
  }
  /** the server goes to sleep and wakes up: it forgets what it kept in memory, the database stays */
  async restartServer() {
    await this.settle();
    await this.server?.stop();
    await this.startServer();
  }
  /** the server's database is lost: it starts again with an empty one */
  async loseDatabase() {
    await this.settle();
    await this.server?.stop();
    await database.fresh(`${this.name}/again`);
    await this.startServer();
  }
  /** ask the database directly */
  ask<T = Record<string, any>>(query: string, params: unknown[] = []) {
    return database.ask<T>(query, params);
  }

  /** a request reaches the server. They are taken one at a time, in the order they were sent */
  request(who: string, method: string, path: string, headers: Record<string, string> = {}, body?: string): Promise<{ status: number; text: string; headers: Headers }> {
    const run = this.turn.then(async () => {
      this.clock.now += TRIP;
      const req = new Request(SERVER + path, { method, headers: { ...headers, ...(body === undefined ? {} : { "content-length": String(Buffer.byteLength(body)) }) }, body });
      this.callers.set(req, who);
      const res = await this.server!.answer(req);
      const text = await res.text();
      this.log.push(`${this.clock.now - START} ${who} ${method} ${path} ${body?.length ?? 0} → ${res.status} ${Bun.hash(text).toString(36)}`);
      return { status: res.status, text, headers: res.headers };
    });
    this.turn = run.catch(() => {});
    return this.track(run);
  }

  // ---- devices
  /** a new device with nothing on it (or with this saved game). It isn't started yet */
  device(name: string, save?: unknown): Device {
    const d = new Device(this, name);
    if (save !== undefined) d.storage.setItem("vivaria.save.v1", typeof save === "string" ? save : JSON.stringify(save));
    this.devices.push(d);
    return d;
  }
  /** a device whose player has signed up as `name`, with these pets and this much money (in cents) and nothing else */
  async player(name: string, pets: string[] = [], cents = 0, tank: "tiny" | "small" | "medium" | "large" = "medium"): Promise<Device> {
    const d = this.device(name, emptySave(this.clock.now, tank, cents));
    await d.open();
    for (const p of pets) d.game.addPet({ name: p });
    await this.finish(d.game.mp.register(name));
    await this.pass(1000);
    return d;
  }
  /** these players add each other as friends */
  async befriend(...players: Device[]) {
    for (const a of players) for (const b of players) if (a !== b) await this.finish(a.game.mp.addFriend(b.playerName));
  }

  // ---- checks
  problem(where: string, args: unknown[]) {
    this.problems.push(`${where}: ${args.map((a) => (a instanceof Error ? `${a.name}: ${a.message}` : String(a))).join(" ")}`);
  }

  /** the end of a test: everything that is left, as one short print that must be the same in every run */
  async end(): Promise<string> {
    for (const f of this.atEnd.splice(0)) await f();
    await this.settle();
    const left: unknown[] = [this.clock.now, this.log, await database.dump()];
    for (const d of this.devices) {
      left.push(d.name, [...d.storage.map].sort(([a], [b]) => (a < b ? -1 : 1)), d.said);
      d.crash();
    }
    await this.server?.stop();
    this.server = null;
    if (this.problems.length) throw new Error(`Unexpected complaints:\n${this.problems.join("\n")}`);
    if (process.env.VIVARIA_SHOW) console.log(this.log.join("\n"));
    return Bun.hash(JSON.stringify(left)).toString(36);
  }
}

/** a phone or computer: its storage stays while its page comes and goes */
export class Device {
  readonly storage = new Memory();
  /** what the player was told, over every page load */
  readonly said: string[] = [];
  userAgent = "Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36";
  /** the next requests that match go wrong, once each */
  private faults: { match: RegExp; fault: Fault }[] = [];
  /** every request goes wrong like this until it is set back to null */
  trouble: Fault | null = null;
  private online = true;
  private loads = 0;
  private open_: { game: Game; names: ReturnType<typeof page>; alive: boolean; timers: Set<number> } | null = null;

  constructor(readonly world: World, readonly name: string) {}

  /** the running game */
  get game(): Game {
    if (!this.open_) throw new Error(`${this.name} is closed`);
    return this.open_.game;
  }
  get isOpen() {
    return !!this.open_;
  }
  get playerName() {
    return this.game.mp.name!;
  }

  // ---- the page
  /** open the game (`online`: also start its check-ins with the server) */
  async open(checkIns = true): Promise<Game> {
    await this.load(checkIns);
    await this.world.settle();
    return this.game;
  }
  private async load(checkIns: boolean) {
    if (this.open_) throw new Error(`${this.name} is already open`);
    const { world } = this, { clock } = world;
    const random = seeded(`${world.name}/${this.name}/${++this.loads}`);
    const life = { alive: true, timers: new Set<number>() };
    const names = page({
      storage: this.storage,
      userAgent: this.userAgent,
      timers: {
        set: (run, ms, repeat) => {
          if (!life.alive) return 0;
          const id = clock.add(run, ms, repeat);
          life.timers.add(id);
          return id;
        },
        clear: (id) => clock.drop(id),
      },
      Date: clock.date(),
      Math: mathWith(random),
      bytes: (n) => bytesFrom(random, n),
      now: () => clock.now,
      fetch: ((to: string, how?: RequestInit) => this.fetch(life, to, how)) as typeof fetch,
      reload: () => {
        // (as in a browser: the page is told it is going, then starts again)
        this.goodbye();
        this.crash();
        void world.track(this.load(checkIns));
      },
      problem: (kind, args) => world.problem(`${this.name}: ${kind}`, args),
    });
    names.navigator.onLine = this.online;
    let start: (() => Game) | null = null;
    await startGame({ ...names, __hand: (f: () => Game) => void (start = f) });
    const game = start!();
    // (what the player is told is kept after the page is gone)
    this.said.push(...game.messages);
    const push = game.messages.push.bind(game.messages);
    game.messages.push = (...m: string[]) => (this.said.push(...m), push(...m));
    this.open_ = Object.assign(life, { game, names });
    if (checkIns) game.start();
  }
  private goodbye() {
    const p = this.open_;
    if (!p) return;
    this.hide();
    p.names.window.dispatchEvent(new Event("pagehide"));
    p.game.save();
  }
  /** put the game in the background, as switching apps does */
  hide() {
    const { document } = this.open_!.names;
    document.hidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    this.game.save();
  }
  /** close the game the normal way: it saves first */
  async close() {
    this.goodbye();
    await this.world.settle();
    this.crash();
  }
  /** the page is gone at once, without saving: what it was waiting for never comes back to it */
  crash() {
    const p = this.open_;
    if (!p) return;
    p.alive = false;
    for (const id of p.timers) this.world.clock.drop(id);
    this.open_ = null;
  }
  async reload() {
    await this.close();
    return this.open();
  }
  /** a tap: what the game saves right after it counts as the player's own doing */
  tap() {
    this.open_!.names.window.dispatchEvent(new Event("pointerdown"));
    this.game.save();
  }
  /** run the game `seconds` long in equal steps of 1/60 s */
  play(seconds: number) {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      this.world.clock.now += 1000 / 60;
      this.game.frame(1 / 60);
    }
    this.world.clock.now = Math.round(this.world.clock.now);
  }
  /** what is on this device's disk */
  get saved(): any {
    return JSON.parse(this.storage.getItem("vivaria.save.v1") ?? "null");
  }

  // ---- its internet
  setOnline(on: boolean) {
    this.online = on;
    if (!this.open_) return;
    const { navigator, window } = this.open_.names;
    navigator.onLine = on;
    window.dispatchEvent(new Event(on ? "online" : "offline"));
  }
  /** the next request that looks like `match` ("POST /api/offers") goes wrong */
  next(match: RegExp, fault: Fault) {
    this.faults.push({ match, fault });
  }

  private fetch(page: { alive: boolean }, to: string, how: RequestInit = {}): Promise<Response> {
    const { world } = this;
    if (!to.startsWith(SERVER + "/")) {
      world.problem(this.name, [`tried to reach ${to}`]);
      return Promise.reject(new TypeError("Failed to fetch"));
    }
    const path = to.slice(SERVER.length), method = how.method ?? "GET", what = `${method} ${path}`;
    const i = this.faults.findIndex((f) => f.match.test(what));
    const fault = !this.online ? "unreachable" : i >= 0 ? this.faults.splice(i, 1)[0].fault : this.trouble;
    const send = () => world.request(this.name, method, path, how.headers as Record<string, string>, how.body as string | undefined);
    if (fault) world.log.push(`${world.clock.now - START} ${this.name} ${what}: ${fault}`);
    return new Promise((yes, no) => {
      // (a page that is gone hears nothing more)
      const fail = () => page.alive && no(new TypeError("Failed to fetch"));
      const answer = (status: number, text: string) => page.alive && yes(new Response(text, { status }));
      how.signal?.addEventListener("abort", () => page.alive && no(new DOMException("The operation was aborted.", "AbortError")));
      if (fault === "unreachable") fail();
      else if (fault === "server error") answer(500, '{"error":"Server error"}');
      else if (fault === "not our server") answer(200, "<!doctype html><title>Welcome to the hotel Wi-Fi</title>");
      else if (fault === "held") world.held.push({ what, deliver: async () => void (await send()) });
      else send().then((r) => {
        if (fault === "answer lost") fail();
        else if (fault === "error after") answer(500, '{"error":"Server error"}');
        else if (fault !== "silence") answer(r.status, r.text);
      }, fail);
    });
  }
}

/** a saved game with one empty tank */
export function emptySave(now: number, tank: string, cents = 0) {
  return {
    version: 2, active: 0, cents, medicine: 1, nextId: 10, time: 0, savedAt: now, food: { flake: 10, pellet: 0, brine: 0 }, stats: { earned: 0, fed: 0, scrubbed: 0 },
    look: { owned: ["bg:classic", "sub:sand", "scape:given"] },
    tanks: [{ name: "Habitat 1", tank, fish: [], items: [], gear: [], gearV: 2, env: { cleanliness: 95, oxygen: 90, temp: 25, targetTemp: 25, bubblerOn: true, heaterOn: true, chillerOn: true, lightOn: true, waste: [] }, look: { background: "classic", substrate: "sand" }, savedAt: now, since: now }],
  };
}
