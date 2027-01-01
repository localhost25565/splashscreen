// The multiplayer server by itself: who may see and do what, what runs out, and what it cleans up. Requests are made by hand.
import { describe, expect } from "bun:test";
import { DAY, HOUR, MINUTE, vivaria, type World } from "./kit";

interface Person { id: string; name: string; token: string; ask(method: string, path: string, body?: unknown): Promise<any> }
/** someone signed up, who can ask the server for things. Answers carry their status as `$` */
async function person(w: World, name: string): Promise<Person> {
  const p = { name } as Person;
  p.ask = async (method, path, body) => {
    const r = await w.request(name, method, "/api" + path, p.token ? { authorization: "Bearer " + p.token } : {}, body === undefined ? undefined : JSON.stringify(body));
    return { $: r.status, ...JSON.parse(r.text) };
  };
  return Object.assign(p, await p.ask("POST", "/register", { name }));
}
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const pet = (id = 1, more: object = {}) => ({ id, species: "guppy", variant: "red", seed: id / 10, name: `Pet ${id}`, health: 100, ...more });
const gift = (to: Person, n: number, more: object = {}) => ({ id: uuid(n), to: to.id, kind: "gift", pet: pet(n), ...more });

async function friends(w: World, ...names: string[]) {
  const all: Person[] = [];
  for (const n of names) all.push(await person(w, n));
  for (const a of all) for (const b of all) if (a !== b) await a.ask("POST", "/friends", { name: b.name });
  return all;
}

describe("names and sign-in", () => {
  vivaria("a name belongs to one player, whatever its capitals", async (w) => {
    const ann = await person(w, "Ann");
    expect(await (await person(w, "ANN")).ask("GET", "/me")).toMatchObject({ $: 401 });
    expect(await ann.ask("GET", "/me")).toEqual({ $: 200, id: ann.id, name: "Ann" });
    const bob = await person(w, "Bob");
    expect(await bob.ask("PUT", "/me", { name: "aNn" })).toMatchObject({ $: 409, error: "That name is taken" });
    expect(await ann.ask("PUT", "/me", { name: "Annie" })).toMatchObject({ $: 200, name: "Annie" });
    expect(await bob.ask("PUT", "/me", { name: "Ann" })).toMatchObject({ $: 200 });
  });

  vivaria("odd names and unknown tokens are refused", async (w) => {
    const bob = await person(w, "Bob");
    for (const name of ["ab", "a".repeat(17), "<b>Hi</b>", "", 5, null]) expect(await bob.ask("PUT", "/me", { name })).toMatchObject({ $: 400 });
    expect(await bob.ask("PUT", "/me", { name: "  Zoë   K. " })).toMatchObject({ $: 200, name: "Zoë K." });
    bob.token = "0".repeat(64);
    for (const path of ["/me", "/friends", "/offers", "/save"]) expect(await bob.ask("GET", path)).toMatchObject({ $: 401 });
  });

  vivaria("ten sign-ups an hour from one address, then again an hour later", async (w) => {
    const up = async (i: number) => (await w.request("one address", "POST", "/api/register", {}, JSON.stringify({ name: `Player ${i}` }))).status;
    for (let i = 0; i < 10; i++) expect(await up(i)).toBe(200);
    expect(await up(10)).toBe(429);
    expect((await w.request("another", "POST", "/api/register", {}, '{"name":"Player 10"}')).status).toBe(200);
    await w.pass(HOUR + MINUTE);
    expect(await up(11)).toBe(200);
  });
});

describe("friends", () => {
  vivaria("nobody sees your tanks until you add them", async (w) => {
    const ann = await person(w, "Ann"), bob = await person(w, "Bob");
    await bob.ask("PUT", "/me/tanks", { tanks: [{ name: "Bob's", fish: [pet(3)] }], photo: null });
    expect((await ann.ask("POST", "/friends", { name: "bob" })).friend).toEqual({ id: bob.id, name: "Bob", addedYou: false });
    expect(await ann.ask("GET", `/players/${bob.id}`)).toMatchObject({ $: 403 });
    expect(await ann.ask("POST", "/offers", gift(bob, 1))).toMatchObject({ $: 403 });
    expect((await bob.ask("GET", "/friends")).addedYou.map((p: any) => p.name)).toEqual(["Ann"]);
    expect((await bob.ask("GET", "/offers")).addedYou).toBe(1);
    await bob.ask("POST", "/friends", { name: "Ann" });
    expect((await ann.ask("GET", `/players/${bob.id}`)).tanks[0].name).toBe("Bob's");
    expect((await ann.ask("GET", "/friends")).friends[0]).toMatchObject({ name: "Bob", pets: 1, online: true, addedYou: true });
    await bob.ask("DELETE", `/friends/${ann.id}`);
    expect(await ann.ask("GET", `/players/${bob.id}`)).toMatchObject({ $: 403 });
  });
});

describe("offers", () => {
  vivaria("only the two players in one can see or answer it", async (w) => {
    const [ann, bob, cat] = await friends(w, "Ann", "Bob", "Cat");
    expect(await ann.ask("POST", "/offers", gift(bob, 1))).toMatchObject({ $: 200 });
    expect((await cat.ask("GET", "/offers?sales=1&all=1")).offers).toEqual([]);
    for (const what of ["accept", "decline", "cancel"]) expect((await cat.ask("POST", `/offers/${uuid(1)}/${what}`, {})).$).toBeGreaterThanOrEqual(400);
    expect(await ann.ask("POST", `/offers/${uuid(1)}/accept`, {})).toMatchObject({ $: 403 });
    expect(await bob.ask("POST", `/offers/${uuid(1)}/cancel`, {})).toMatchObject({ $: 409 });
    await cat.ask("POST", `/offers/${uuid(1)}/settle`);
    expect(await bob.ask("POST", `/offers/${uuid(1)}/accept`, {})).toMatchObject({ $: 200, offer: { status: "accepted", settled: false } });
  });

  vivaria("the same request twice is one offer, and one accept", async (w) => {
    const [ann, bob] = await friends(w, "Ann", "Bob");
    const [a, b] = await Promise.all([ann.ask("POST", "/offers", gift(bob, 1)), ann.ask("POST", "/offers", gift(bob, 1))]);
    expect(b.offer).toEqual(a.offer);
    const yes = () => bob.ask("POST", `/offers/${uuid(1)}/accept`, {});
    const [c, d] = await Promise.all([yes(), yes()]);
    expect(d.offer).toEqual(c.offer);
    expect((await w.ask("select 1 from offers")).length).toBe(1);
    // someone else can't use the same id
    expect(await bob.ask("POST", "/offers", gift(ann, 1))).toMatchObject({ $: 409 });
  });

  vivaria("accepted and taken back at the same moment: whichever comes first counts", async (w) => {
    const [ann, bob] = await friends(w, "Ann", "Bob");
    for (const n of [1, 2]) await ann.ask("POST", "/offers", gift(bob, n));
    const yes = (n: number) => bob.ask("POST", `/offers/${uuid(n)}/accept`, {}), back = (n: number) => ann.ask("POST", `/offers/${uuid(n)}/cancel`, {});
    expect((await Promise.all([yes(1), back(1)])).map((r) => r.$)).toEqual([200, 409]);
    expect((await Promise.all([back(2), yes(2)])).map((r) => r.$)).toEqual([200, 409]);
  });

  vivaria("a pet that went to someone can't be sent again, even after its offer was cleaned away", async (w) => {
    const [ann, bob, cat] = await friends(w, "Ann", "Bob", "Cat");
    await ann.ask("POST", "/offers", gift(bob, 1));
    await bob.ask("POST", `/offers/${uuid(1)}/accept`, {});
    const again = () => ann.ask("POST", "/offers", gift(cat, 9, { pet: pet(1) }));
    expect(await again()).toMatchObject({ $: 409 });
    for (const p of [ann, bob]) await p.ask("POST", `/offers/${uuid(1)}/settle`);
    await w.pass(32 * DAY);
    expect(await w.ask("select 1 from offers")).toEqual([]);
    expect(await again()).toMatchObject({ $: 409 });
    expect(await ann.ask("POST", "/offers", gift(cat, 9))).toMatchObject({ $: 200 });
  });

  vivaria("an outcome a game hasn't heard of is kept however long it takes", async (w) => {
    const [ann, bob] = await friends(w, "Ann", "Bob");
    await ann.ask("POST", "/offers", gift(bob, 1, { kind: "sale", price: 500 }));
    await bob.ask("POST", `/offers/${uuid(1)}/accept`, { sales: true });
    await bob.ask("POST", `/offers/${uuid(1)}/settle`);
    await w.pass(90 * DAY);
    await w.restartServer();
    expect((await ann.ask("GET", "/offers?sales=1")).offers[0]).toMatchObject({ status: "accepted", price: 500, settled: false });
  });

  vivaria("run out after seven days", async (w) => {
    const [ann, bob] = await friends(w, "Ann", "Bob");
    await ann.ask("POST", "/offers", gift(bob, 1));
    await w.pass(7 * DAY - MINUTE);
    expect((await bob.ask("GET", "/offers")).offers[0].status).toBe("pending");
    await w.pass(2 * MINUTE);
    expect((await bob.ask("GET", "/offers")).offers).toEqual([]);
    expect((await ann.ask("GET", "/offers")).offers[0].status).toBe("expired");
    expect(await bob.ask("POST", `/offers/${uuid(1)}/accept`, {})).toMatchObject({ $: 409 });
  });

  vivaria("bad ones are refused", async (w) => {
    const [ann, bob] = await friends(w, "Ann", "Bob");
    const bad = async (more: object, status: number) => expect(await ann.ask("POST", "/offers", gift(bob, 1, more))).toMatchObject({ $: status });
    for (const price of [0, -5, 1.5, 1_000_000, "9", undefined]) await bad({ kind: "sale", price }, 400);
    await bad({ kind: "loan" }, 400);
    await bad({ to: ann.id }, 400);
    await bad({ to: uuid(77) }, 404);
    await bad({ pet: pet(1, { dead: true }) }, 400);
    await bad({ pet: pet(1, { note: "x".repeat(5000) }) }, 400);
    await bad({ pet: { id: "1", species: "guppy", name: "x" } }, 400);
    await bad({ kind: "trade", wantId: 5 }, 409); // (Bob has no such pet)
    expect(await w.ask("select 1 from offers")).toEqual([]);
  });

  vivaria("a trade takes only the pet that was asked for", async (w) => {
    const [ann, bob] = await friends(w, "Ann", "Bob");
    await bob.ask("PUT", "/me/tanks", { tanks: [{ fish: [pet(5), pet(6)] }] });
    await ann.ask("POST", "/offers", gift(bob, 1, { kind: "trade", wantId: 5 }));
    expect(await bob.ask("POST", `/offers/${uuid(1)}/accept`, { pet: pet(6) })).toMatchObject({ $: 400 });
    expect(await bob.ask("POST", `/offers/${uuid(1)}/accept`, { pet: pet(5) })).toMatchObject({ $: 200, offer: { status: "accepted" } });
    expect((await ann.ask("GET", "/offers")).offers[0].wantPet).toMatchObject({ id: 5, name: "Pet 5" });
  });
});

describe("the cloud save", () => {
  vivaria("never lets an older copy replace a newer one", async (w) => {
    const [ann, bob] = await friends(w, "Ann", "Bob");
    const put = (base: number, cents: number) => ann.ask("PUT", "/save", { base, data: JSON.stringify({ version: 2, cents }), device: "aaaaaaaa", label: "Phone" });
    expect(await ann.ask("GET", "/save")).toEqual({ $: 200, rev: 0 });
    // two devices send at the same moment
    expect((await Promise.all([put(0, 1), put(0, 2)])).map((r) => r.$)).toEqual([200, 409]);
    expect((await Promise.all([put(1, 3), put(1, 4)])).map((r) => r.$)).toEqual([200, 409]);
    expect(JSON.parse((await ann.ask("GET", "/save")).data).cents).toBe(3);
    expect((await ann.ask("GET", "/save?have=2")).data).toBeUndefined();
    expect(await bob.ask("GET", "/save")).toEqual({ $: 200, rev: 0 });
    for (const data of ["{", "[]", '{"version":3}', 5]) expect(await ann.ask("PUT", "/save", { base: 2, data })).toMatchObject({ $: 400 });
    expect(await ann.ask("PUT", "/save", { base: 2, data: JSON.stringify({ version: 2, x: "x".repeat(1_000_000) }) })).toMatchObject({ $: 413 });
  });
});

describe("gifts from the admin page", () => {
  const ADMIN = { ADMIN_USER: "owner", ADMIN_PASS: "a password" };
  async function signIn(w: World) {
    const r = await w.request("owner", "POST", "/admin/api/login", { "content-type": "application/json" }, JSON.stringify({ user: "owner", pass: "a password" }));
    const cookie = r.headers.get("set-cookie")!.split(";")[0];
    return (path: string, body: unknown) => w.request("owner", "POST", "/admin/api" + path, { "content-type": "application/json", cookie }, JSON.stringify(body));
  }

  vivaria("need the password", async (w) => {
    const ann = await w.player("Ann"), path = `/admin/api/players/${ann.game.mp.profile!.id}/grant`;
    expect((await w.request("x", "POST", path, { "content-type": "application/json" }, '{"cents":500}')).status).toBe(401);
    expect((await w.request("x", "POST", "/admin/api/login", { "content-type": "application/json" }, '{"user":"owner","pass":"no"}')).status).toBe(401);
  }, ADMIN);

  vivaria("arrive once, also when the answers get lost", async (w) => {
    const ann = await w.player("Ann", ["Nemo"], 1000), post = await signIn(w);
    ann.next(/^POST .*done$/, "unreachable");
    ann.next(/^GET \/api\/offers/, "answer lost");
    const r = await post(`/players/${ann.game.mp.profile!.id}/grant`, { cents: 500, food: { flake: 5 }, item: { id: "fern", n: 2 }, pet: { species: "guppy", name: "Gift", n: 1 } });
    expect(r.status).toBe(200);
    await w.pass(3 * MINUTE);
    await ann.reload();
    await w.pass(3 * MINUTE);
    const s = ann.saved;
    expect(s).toMatchObject({ cents: 1500, food: { flake: 15 } });
    expect(s.tanks[0].fish.map((f: any) => f.name)).toEqual(["Nemo", "Gift"]);
    expect(s.tanks[0].items.map((i: any) => i.id)).toEqual(["fern", "fern"]);
    expect((await w.ask("select done_at from admin_gifts")).every((g) => g.done_at)).toBe(true);
  }, ADMIN);

  vivaria("wait for a player who is offline, however long, and come once to all their devices", async (w) => {
    const ann = await w.player("Ann", ["Nemo"], 1000), post = await signIn(w), id = ann.game.mp.profile!.id;
    await w.pass(2 * MINUTE);
    const tablet = w.device("Tablet");
    await tablet.open();
    void tablet.game.useCode(JSON.parse((await post(`/players/${id}/code`, {})).text).code);
    await w.pass(3 * MINUTE);
    // both are played on their own, so one copy of the game has to be picked later
    for (const d of [ann, tablet]) d.setOnline(false);
    ann.game.state.food.flake += 1;
    tablet.game.state.food.flake += 2;
    for (const d of [ann, tablet]) d.tap();
    await w.pass(10 * MINUTE);
    expect((await post(`/players/${id}/grant`, { cents: 500, pet: { species: "guppy", name: "Gift" } })).status).toBe(200);
    const wrong = JSON.parse((await post(`/players/${id}/grant`, { cents: 9900 })).text).id;
    expect((await post(`/players/${id}/takeback`, { gift: wrong })).status).toBe(200);
    // (given five weeks ago: longer than a game catching up looks back)
    await w.ask("update admin_gifts set at = at - interval '35 days'");
    // the tablet gets the gift; then the copy without it is picked
    tablet.setOnline(true);
    await w.pass(5 * MINUTE);
    expect(tablet.saved.cents).toBe(1500);
    ann.setOnline(true);
    await w.pass(5 * MINUTE);
    expect(ann.game.conflicts).toHaveLength(1);
    void ann.game.cloud.choose("mine");
    await w.pass(5 * MINUTE);
    for (const d of [ann, tablet]) {
      await d.reload();
      await w.pass(3 * MINUTE);
      expect(d.saved).toMatchObject({ cents: 1500, food: { flake: 11 } });
      expect(d.saved.tanks[0].fish.map((f: any) => f.name)).toEqual(["Nemo", "Gift"]);
    }
    const [g, ...more] = await w.ask("select id, done_at from admin_gifts");
    expect(more).toHaveLength(0);
    expect(g.done_at).toBeTruthy();
    expect((await post(`/players/${id}/takeback`, { gift: g.id })).status).toBe(409);
  }, ADMIN);

  vivaria("a transfer code made there brings an offline player's game to a new device, and the old one stays signed in", async (w) => {
    const ann = await w.player("Ann", ["Nemo"], 1000), post = await signIn(w), id = ann.game.mp.profile!.id;
    await w.pass(2 * MINUTE);
    ann.setOnline(false);
    await w.pass(10 * MINUTE);
    const r = await post(`/players/${id}/code`, {});
    expect(r.status).toBe(200);
    const { code } = JSON.parse(r.text);
    const tablet = w.device("Tablet"), other = w.device("Other");
    await tablet.open();
    await other.open();
    void tablet.game.useCode(code);
    await w.pass(3 * MINUTE);
    expect(tablet.game.mp.profile).toMatchObject({ id, name: "Ann" });
    expect(tablet.game.mp.profile!.token).not.toBe(ann.game.mp.profile!.token);
    expect(tablet.saved.cents).toBe(1000);
    await expect(w.finish(other.game.useCode(code))).rejects.toThrow("That code isn't valid anymore");
    // both devices play the one game
    ann.setOnline(true);
    tablet.game.state.cents += 500;
    tablet.tap();
    await w.pass(3 * MINUTE);
    expect(ann.game.mp.profile!.id).toBe(id);
    expect(ann.saved.cents).toBe(1500);
    expect(ann.game.conflicts).toHaveLength(0);
    expect(tablet.game.conflicts).toHaveLength(0);
  }, ADMIN);

  vivaria("the player list has everyone, those online first and then the ones seen last", async (w) => {
    const list = async (q: string) => JSON.parse((await w.request("owner", "GET", "/admin/api/players?q=" + q, { cookie })).text);
    const names = async (q: string) => (await list(q)).players.map((p: any) => p.name);
    for (const name of ["Zed", "Ann", "Bob"]) {
      await person(w, name);
      await w.pass(10 * MINUTE);
    }
    await person(w, "Cat");
    const r = await w.request("owner", "POST", "/admin/api/login", { "content-type": "application/json" }, '{"user":"owner","pass":"a password"}');
    const cookie = r.headers.get("set-cookie")!.split(";")[0];
    expect(await list("")).toMatchObject({ all: 4, online: 1 });
    expect(await names("")).toEqual(["Cat", "Bob", "Ann", "Zed"]);
    expect(await names("&show=online")).toEqual(["Cat"]);
    expect(await names("&show=offline")).toEqual(["Bob", "Ann", "Zed"]);
    expect(await list("z")).toMatchObject({ all: 1, online: 0, players: [{ name: "Zed", online: false }] });
  }, ADMIN);

  vivaria("transfer codes need a sign-in and a cloud save", async (w) => {
    const ann = await w.player("Ann"), path = `/players/${ann.game.mp.profile!.id}/code`, post = await signIn(w);
    expect((await w.request("x", "POST", "/admin/api" + path, { "content-type": "application/json" }, "{}")).status).toBe(401);
    await w.ask("delete from saves");
    expect((await post(path, {})).status).toBe(409);
  }, ADMIN);
});
