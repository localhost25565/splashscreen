// Gifts, sales and trades when things go wrong: requests that get lost, answers that never come, a server that breaks, games
// that close in the middle. However it goes, no pet and no cent may be lost or doubled.
import { describe, expect } from "bun:test";
import { HOUR, MINUTE, vivaria, type Device, type Fault, type World } from "./kit";
import { seeded } from "./kit/clock";
import { accept, allAccountedFor, cancel, catchUp, centsOf, decline, offer, petsOf, waiting } from "./kit/trading";

const FAULTS: Fault[] = ["unreachable", "answer lost", "silence", "held", "server error", "error after", "not our server"];
/** every request an offer goes through */
const REQUESTS: [string, RegExp][] = [
  ["sending", /^POST \/api\/offers$/],
  ["accepting", /^POST .*\/accept$/],
  ["reporting it done", /^POST .*\/settle$/],
  ["asking for offers", /^GET \/api\/offers/],
];

for (const kind of ["gift", "sale", "trade"] as const) describe(`a ${kind}`, () => {
  for (const fault of FAULTS) vivaria(`survives any request that ends in "${fault}"`, async (w) => {
    const mine = REQUESTS.map((_, i) => `Ann's ${i}`), theirs = REQUESTS.map((_, i) => `Bob's ${i}`);
    const ann = await w.player("Ann", mine, 1000), bob = await w.player("Bob", theirs, 9000);
    await w.befriend(ann, bob);
    for (const [i, [, request]] of REQUESTS.entries()) {
      const pet = `Ann's ${i}`;
      for (const d of [ann, bob]) d.next(request, fault);
      const how = kind === "sale" ? { price: 700 + i } : kind === "trade" ? { want: `Bob's ${i}` } : {};
      await offer(w, ann, bob, pet, how);
      await catchUp(w);
      // (it may not have been sent at all: the player tries once more)
      if (ann.game.pets().some((p) => p.name === pet)) expect(await offer(w, ann, bob, pet, how)).toBeNull();
      await catchUp(w);
      await accept(w, bob, pet);
      await catchUp(w);
      if (bob.game.mp.incoming.length) await accept(w, bob, pet);
      await catchUp(w);
    }
    await allAccountedFor(w, [ann, bob], [...mine, ...theirs], 10_000);
    expect(petsOf(bob)).toEqual(kind === "trade" ? mine : [...mine, ...theirs].sort());
  });
});

describe("a Buy with no answer", () => {
  async function onSale(w: World) {
    const ann = await w.player("Ann", ["Nemo"], 1000), bob = await w.player("Bob", [], 5000);
    await w.befriend(ann, bob);
    await offer(w, ann, bob, "Nemo", { price: 2000 });
    await catchUp(w);
    return { ann, bob, check: () => allAccountedFor(w, [ann, bob], ["Nemo"], 6000) };
  }

  vivaria("that did go through: the pet still arrives, paid once", async (w) => {
    const { bob, check } = await onSale(w);
    bob.next(/accept/, "answer lost");
    expect(await accept(w, bob, "Nemo")).toContain("$20.00 is set aside");
    expect(centsOf(bob)).toBe(3000);
    await catchUp(w);
    expect(petsOf(bob)).toEqual(["Nemo"]);
    expect(centsOf(bob)).toBe(3000);
    await check();
  });

  vivaria("that never got there, then taken off sale: the money comes back", async (w) => {
    const { ann, bob, check } = await onSale(w);
    bob.trouble = "unreachable";
    await accept(w, bob, "Nemo");
    expect(centsOf(bob)).toBe(3000);
    await catchUp(w);
    expect(centsOf(bob)).toBe(3000);
    await cancel(w, ann, "Nemo");
    bob.trouble = null;
    await catchUp(w);
    expect(centsOf(bob)).toBe(5000);
    expect(bob.said.filter((m) => m.includes("your $20.00 came back"))).toHaveLength(1);
    expect(petsOf(ann)).toEqual(["Nemo"]);
    await check();
  });

  vivaria("that arrives an hour late, after the pet was taken off sale", async (w) => {
    const { ann, bob, check } = await onSale(w);
    bob.next(/accept/, "held");
    await accept(w, bob, "Nemo");
    bob.setOnline(false);
    await w.pass(HOUR);
    await cancel(w, ann, "Nemo");
    await w.held.shift()!.deliver();
    bob.setOnline(true);
    await catchUp(w);
    expect(centsOf(bob)).toBe(5000);
    await check();
  });

  vivaria("and the game closed before the answer: the next start settles it", async (w) => {
    const { bob, check } = await onSale(w);
    bob.next(/accept/, "silence");
    void bob.game.mp.accept(waiting(bob, "Nemo"));
    await w.settle();
    bob.crash();
    expect(centsOf(bob)).toBe(3000);
    await w.pass(MINUTE);
    await bob.open();
    await catchUp(w);
    expect(petsOf(bob)).toEqual(["Nemo"]);
    expect(centsOf(bob)).toBe(3000);
    await check();
  });

  vivaria("can't be spent twice by tapping Buy again", async (w) => {
    const { bob, check } = await onSale(w);
    bob.next(/accept/, "unreachable");
    await accept(w, bob, "Nemo");
    expect(await accept(w, bob, "Nemo")).toBeNull();
    expect(centsOf(bob)).toBe(3000);
    await check();
  });
});

describe("a game that closes at once, without saving", () => {
  vivaria("right after sending: the pet doesn't stay in both places", async (w) => {
    const ann = await w.player("Ann", ["Nemo"]), bob = await w.player("Bob");
    await w.befriend(ann, bob);
    ann.next(/^POST \/api\/offers$/, "silence");
    const g = ann.game;
    void g.mp.send({ id: bob.game.mp.profile!.id, name: "Bob" }, g.ref(g.pet("Nemo")));
    await w.settle();
    ann.crash();
    expect(petsOf(ann)).toEqual(["Nemo"]);
    await catchUp(w);
    await accept(w, bob, "Nemo");
    await ann.open();
    await catchUp(w);
    expect(petsOf(ann)).toEqual([]);
    await allAccountedFor(w, [ann, bob], ["Nemo"], 0);
  });

  vivaria("right after accepting: the pet is there at the next start, once", async (w) => {
    const ann = await w.player("Ann", ["Nemo"]), bob = await w.player("Bob");
    await w.befriend(ann, bob);
    await offer(w, ann, bob, "Nemo");
    await catchUp(w);
    bob.next(/settle/, "unreachable");
    await accept(w, bob, "Nemo");
    bob.crash();
    await bob.open();
    await catchUp(w);
    expect(bob.said.filter((m) => m.includes("Nemo the"))).toHaveLength(1);
    await allAccountedFor(w, [ann, bob], ["Nemo"], 0);
  });
});

describe("a server that loses its database", () => {
  vivaria("sends the waiting pets home, and everyone signs up again", async (w) => {
    const ann = await w.player("Ann", ["Nemo", "Dory"], 100), bob = await w.player("Bob", ["Gus"], 200);
    await w.befriend(ann, bob);
    await offer(w, ann, bob, "Nemo");
    await catchUp(w);
    await w.loseDatabase();
    await w.pass(10 * MINUTE);
    expect(petsOf(ann)).toEqual(["Dory", "Nemo"]);
    expect(ann.said.filter((m) => m.startsWith("The pet post office lost track of Nemo"))).toHaveLength(1);
    expect((await w.ask("select name from players order by name")).map((p) => p.name)).toEqual(["Ann", "Bob"]);
    await allAccountedFor(w, [ann, bob], ["Nemo", "Dory", "Gus"], 300);
  });

  vivaria("doesn't swallow the money of a Buy it hadn't answered", async (w) => {
    const ann = await w.player("Ann", ["Nemo"], 0), bob = await w.player("Bob", [], 3000);
    await w.befriend(ann, bob);
    await offer(w, ann, bob, "Nemo", { price: 3000 });
    await catchUp(w);
    bob.next(/accept/, "unreachable");
    await accept(w, bob, "Nemo");
    await w.loseDatabase();
    await w.pass(10 * MINUTE);
    expect(centsOf(bob)).toBe(3000);
    await allAccountedFor(w, [ann, bob], ["Nemo"], 3000);
  });
});

// Three friends doing anything, in any order, over a connection that fails every third time. Each number is another day.
// (VIVARIA_DAYS=200 bun test tests/trouble.test.ts -t "anything" looks further)
describe("anything at all", () => {
  for (let day = 1; day <= (Number(process.env.VIVARIA_DAYS) || 12); day++) vivaria(`day ${day}: no pet or money is lost or doubled`, async (w) => {
    const dice = seeded(`day ${day}`);
    const roll = (n: number) => Math.floor(dice() * n), pick = <T,>(a: T[]): T => a[roll(a.length)];
    const pets = Array.from({ length: 9 }, (_, i) => `Pet ${i}`);
    const all: Device[] = [];
    for (let i = 0; i < 3; i++) all.push(await w.player(["Ann", "Bob", "Cat"][i], pets.slice(i * 3, i * 3 + 3), 2000));
    await w.befriend(...all);
    const doing: Promise<unknown>[] = [];
    for (let step = 0; step < 60; step++) {
      const a = pick(all), b = pick(all.filter((x) => x !== a));
      if (!a.isOpen) {
        if (roll(2)) await a.open();
        continue;
      }
      if (!roll(3)) {
        const fault = pick(FAULTS);
        // (an offer that arrives long after the player gave up on it can be accepted before it is taken back)
        a.next(fault === "held" ? /^(?!POST \/api\/offers$)/ : /^/, fault);
      }
      const { mp } = a.game, what = roll(12);
      const mine = a.game.pets(), inbox = mp.incoming, sent = mp.offers.filter((o) => o.mine === "from" && o.status === "pending");
      // (a call may hang until time passes: the day goes on meanwhile)
      const go = (p: Promise<unknown>) => void doing.push(p);
      if (what <= 3 && mine.length) {
        const p = pick(mine), want = what === 0 && b.isOpen ? b.game.pets()[0] : undefined;
        const id = (await w.ask("select id from players where name = $1", [b.name]))[0].id;
        go(mp.send({ id, name: b.name }, a.game.ref(p), want && a.game.ref(want), what === 1 ? 1 + roll(900) : undefined));
      } else if (what <= 6 && inbox.length) go(mp.accept(pick(inbox)));
      else if (what === 7 && inbox.length) go(mp.decline(pick(inbox)));
      else if (what === 8 && sent.length) go(mp.cancel(pick(sent)));
      else if (what === 9) a.crash();
      else if (what === 10) await a.close();
      else if (what === 11 && w.held.length) await w.held.splice(roll(w.held.length), 1)[0].deliver();
      if (roll(3)) await w.pass(roll(90) * 1000);
      else await w.settle();
    }
    // the connection is fine again, and whatever still waits for an answer gets one
    for (const h of w.held.splice(0)) await h.deliver();
    for (const d of all) {
      if (!d.isOpen) await d.open();
      d["faults"].length = 0;
    }
    await catchUp(w);
    for (const d of all) for (const o of [...d.game.mp.incoming]) await w.finish(roll(2) ? d.game.mp.accept(o) : d.game.mp.decline(o));
    await catchUp(w);
    for (const d of all) for (const o of [...d.game.mp.incoming]) await w.finish(d.game.mp.decline(o));
    await allAccountedFor(w, all, pets, 6000);
  });
});

// The server can take an offer whose pet has already left the sender's game: that game then takes the offer back.
describe("an offer whose send got no answer", () => {
  vivaria("isn't made twice when it is sent again and the first request arrives long after", async (w) => {
    const ann = await w.player("Ann", ["Nemo"]), bob = await w.player("Bob");
    await w.befriend(ann, bob);
    ann.next(/^POST \/api\/offers$/, "held");
    expect(await offer(w, ann, bob, "Nemo")).toBe("Can't reach the server.");
    // she tries again, he says no, Nemo is home again; then the first try arrives after all
    expect(await offer(w, ann, bob, "Nemo")).toBeNull();
    await catchUp(w);
    await decline(w, bob, "Nemo");
    await catchUp(w);
    await w.held.shift()!.deliver();
    await catchUp(w);
    expect(bob.game.mp.incoming).toEqual([]);
    await allAccountedFor(w, [ann, bob], ["Nemo"], 0);
  });

  vivaria("is taken back when the pet was sent to someone else instead", async (w) => {
    const ann = await w.player("Ann", ["Nemo"]), bob = await w.player("Bob"), cid = await w.player("Cid");
    await w.befriend(ann, bob);
    await w.befriend(ann, cid);
    ann.next(/^POST \/api\/offers$/, "held");
    expect(await offer(w, ann, bob, "Nemo")).toBe("Can't reach the server.");
    expect(await offer(w, ann, cid, "Nemo")).toBeNull();
    await catchUp(w);
    await decline(w, cid, "Nemo");
    await catchUp(w);
    await w.held.shift()!.deliver();
    await catchUp(w);
    expect(bob.game.mp.incoming).toEqual([]);
    expect(ann.game.mp.offers).toEqual([]);
    await allAccountedFor(w, [ann, bob, cid], ["Nemo"], 0);
  });

  for (const how of ["answer lost", "error after", "held"] as Fault[]) {
    vivaria(`is taken back when the pet was sold to the Shop (${how})`, async (w) => {
      const ann = await w.player("Ann", ["Nemo"]), bob = await w.player("Bob");
      await w.befriend(ann, bob);
      ann.next(/^POST \/api\/offers$/, how);
      expect(await offer(w, ann, bob, "Nemo")).not.toBeNull();
      ann.game.removePet("Nemo"); // (as selling it to the Shop does)
      for (const h of w.held.splice(0)) await h.deliver();
      await catchUp(w);
      expect(bob.game.mp.incoming).toEqual([]);
      await allAccountedFor(w, [ann, bob], [], 0);
    });
  }

  vivaria("is taken back after the game was closed in between, and when taking it back fails at first", async (w) => {
    const ann = await w.player("Ann", ["Nemo"]), bob = await w.player("Bob");
    await w.befriend(ann, bob);
    ann.next(/^POST \/api\/offers$/, "answer lost");
    expect(await offer(w, ann, bob, "Nemo")).toBe("Can't reach the server.");
    ann.game.removePet("Nemo");
    ann.crash();
    ann.next(/cancel$/, "unreachable");
    await ann.open();
    await catchUp(w);
    await catchUp(w);
    expect(bob.game.mp.incoming).toEqual([]);
    await allAccountedFor(w, [ann, bob], [], 0);
  });

  vivaria("stands when the pet is still there: it leaves at the next check-in", async (w) => {
    const ann = await w.player("Ann", ["Nemo"]), bob = await w.player("Bob");
    await w.befriend(ann, bob);
    ann.next(/^POST \/api\/offers$/, "answer lost");
    expect(await offer(w, ann, bob, "Nemo")).toBe("Can't reach the server.");
    await catchUp(w);
    expect(petsOf(ann)).toEqual([]);
    await accept(w, bob, "Nemo");
    await allAccountedFor(w, [ann, bob], ["Nemo"], 0);
    expect(petsOf(bob)).toEqual(["Nemo"]);
  });
});

// Until the server says yes or no, a friend may be getting the pet: it can't go to the Shop as well.
describe("a pet whose send got no answer", () => {
  vivaria("can't be sold to the Shop while offline, and goes to the friend only", async (w) => {
    const ann = await w.player("Ann", ["Nemo", "Dory"]), bob = await w.player("Bob");
    await w.befriend(ann, bob);
    ann.next(/^POST \/api\/offers$/, "answer lost");
    expect(await offer(w, ann, bob, "Nemo")).toBe("Can't reach the server.");
    ann.setOnline(false);
    expect(ann.game.sellPet("Nemo")).toContain("may be on the way to a friend");
    expect(ann.game.sellPet("Dory")).toBeNull();
    // (closing the game changes nothing)
    ann.crash();
    await ann.open();
    await w.pass(HOUR);
    expect(ann.game.sellPet("Nemo")).not.toBeNull();
    await accept(w, bob, "Nemo");
    ann.setOnline(true);
    await catchUp(w);
    await allAccountedFor(w, [ann, bob], ["Nemo"], 0);
    expect(petsOf(bob)).toEqual(["Nemo"]);
    expect(ann.saved.mpDone.filter((k: string) => k.startsWith("hold:"))).toEqual([]);
  });

  for (const restart of [false, true]) vivaria(`can be sold again once the server turns out not to know of it${restart ? " (after a restart)" : ""}`, async (w) => {
    const ann = await w.player("Ann", ["Nemo"]), bob = await w.player("Bob");
    await w.befriend(ann, bob);
    ann.next(/^POST \/api\/offers$/, "unreachable");
    expect(await offer(w, ann, bob, "Nemo")).not.toBeNull();
    expect(ann.game.sellPet("Nemo")).not.toBeNull();
    if (restart) {
      ann.crash();
      await ann.open();
    }
    await w.pass(4 * MINUTE);
    expect(ann.game.sellPet("Nemo")).toBeNull();
    await allAccountedFor(w, [ann, bob], [], 0);
  });

  vivaria("isn't held after a clear no, nor once it came home again", async (w) => {
    const ann = await w.player("Ann", ["Nemo"]), bob = await w.player("Bob");
    await w.befriend(ann, bob);
    await w.finish(bob.game.mp.removeFriend(ann.game.mp.profile!.id));
    expect(await offer(w, ann, bob, "Nemo")).not.toBeNull();
    expect(ann.game.mp.waiting(ann.game.ref(ann.game.pet("Nemo")))).toBeNull();
    await w.befriend(ann, bob);
    await offer(w, ann, bob, "Nemo");
    await catchUp(w);
    await decline(w, bob, "Nemo");
    await catchUp(w);
    expect(ann.game.sellPet("Nemo")).toBeNull();
    await allAccountedFor(w, [ann, bob], [], 0);
  });
});
