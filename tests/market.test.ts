// The Market: pets for sale to anyone. Whatever goes wrong on the way, a pet is in exactly one game, it is paid for once, and
// the one on sale stays in its tank just as it was.
import { describe, expect } from "bun:test";
import { seeded } from "./kit/clock";
import { DAY, HOUR, MINUTE, vivaria, type Device, type World } from "./kit";
import { allAccountedFor, buy, catchUp, centsOf, list, lockedOn, offer, onSale, petsOf, secondDevice, takeOff } from "./kit/trading";

/** Ann with two guppies to sell, and Bob and Cyd with money. They don't know each other */
async function setUp(w: World) {
  const ann = await w.player("Ann", ["Nemo", "Dory"]), bob = await w.player("Bob", ["Gus"], 1000), cyd = await w.player("Cyd", ["Pip"], 1000);
  await catchUp(w);
  return { ann, bob, cyd, all: [ann, bob, cyd] };
}
const PETS = ["Nemo", "Dory", "Gus", "Pip"];
const CYCLE_SECS = (d: Device) => d.game.state.time; // (read, never assumed)

describe("a sale", () => {
  vivaria("the pet stays with the seller until someone buys it, then moves once and is paid for once", async (w) => {
    const { ann, bob, all } = await setUp(w);
    expect(await list(w, ann, "Nemo", 450)).toBeNull();
    await catchUp(w);
    expect(petsOf(ann)).toEqual(["Dory", "Nemo"]);
    expect(lockedOn(ann)).toEqual(["Nemo"]);
    expect(await onSale(w, ann)).toEqual([]); // (your own isn't offered to you)
    const [l] = await onSale(w, bob);
    expect([l.pet.name, l.price, l.seller, l.mine]).toEqual(["Nemo", 450, "Ann", false]);
    expect(await buy(w, bob, "Nemo")).toBeNull();
    expect(petsOf(bob)).toEqual(["Gus", "Nemo"]);
    expect(centsOf(bob)).toBe(550);
    await catchUp(w);
    expect(petsOf(ann)).toEqual(["Dory"]);
    expect(centsOf(ann)).toBe(450);
    expect(ann.said.join()).toContain("was sold on the Market: you earned $4.50");
    expect(await onSale(w, bob)).toEqual([]);
    await allAccountedFor(w, all, PETS, 2000);
  });

  vivaria("two buyers at the same moment: one gets it, the other keeps the money", async (w) => {
    const { ann, bob, cyd, all } = await setUp(w);
    await list(w, ann, "Nemo", 450);
    const l1 = (await onSale(w, bob))[0], l2 = (await onSale(w, cyd))[0];
    const answers = await w.finish(Promise.all([bob.game.mp.market.buy(l1), cyd.game.mp.market.buy(l2)]));
    expect(answers).toEqual([null, "Someone else just bought that pet"]);
    expect([centsOf(bob), centsOf(cyd)]).toEqual([550, 1000]);
    await allAccountedFor(w, all, PETS, 2000);
  });

  vivaria("made while the seller is away for days finishes when they are back", async (w) => {
    const { ann, bob, cyd, all } = await setUp(w);
    await list(w, ann, "Nemo", 450);
    await ann.close();
    expect(await buy(w, bob, "Nemo")).toBeNull();
    for (const d of [bob, cyd]) await d.close();
    await w.pass(45 * DAY);
    ann.setOnline(false);
    await ann.open();
    // (no internet yet: the pet is there, and still locked)
    expect(petsOf(ann)).toEqual(["Dory", "Nemo"]);
    expect(ann.game.sellPet("Nemo")).toContain("on sale on the Market");
    ann.setOnline(true);
    await catchUp(w);
    expect(petsOf(ann)).toEqual(["Dory"]);
    expect(centsOf(ann)).toBe(450);
    await allAccountedFor(w, all, PETS, 2000);
  });

  vivaria("ends after seven days: nobody can buy it, and the pet is free again", async (w) => {
    const { ann, bob, cyd, all } = await setUp(w);
    await list(w, ann, "Nemo", 450);
    const [l] = await onSale(w, bob);
    for (const d of all) await d.close();
    await w.pass(7 * DAY + MINUTE);
    ann.setOnline(false);
    for (const d of [ann, bob, cyd]) await d.open();
    await catchUp(w);
    expect(await onSale(w, bob)).toEqual([]);
    expect(await w.finish(bob.game.mp.market.buy(l))).toBe("That pet isn't for sale anymore");
    expect(centsOf(bob)).toBe(1000);
    expect(lockedOn(ann)).toEqual(["Nemo"]);
    ann.setOnline(true);
    await catchUp(w);
    expect(lockedOn(ann)).toEqual([]);
    expect(ann.said.join()).toContain("Nobody bought Nemo in 7 days");
    await allAccountedFor(w, all, PETS, 2000);
  });

  vivaria("taken off sale: the pet is free, and can be listed again after one day in the game", async (w) => {
    const { ann, bob, all } = await setUp(w);
    await list(w, ann, "Nemo", 450);
    const [l] = await onSale(w, bob);
    expect(await takeOff(w, ann, "Nemo")).toBeNull();
    expect(lockedOn(ann)).toEqual([]);
    expect(await w.finish(bob.game.mp.market.buy(l))).toBe("That pet isn't for sale anymore");
    expect(await list(w, ann, "Nemo", 300)).toContain("just came off sale");
    expect(await list(w, ann, "Dory", 300)).toBeNull(); // (only that pet waits)
    await takeOff(w, ann, "Dory");
    await ann.reload(); // (closing the game doesn't shorten the wait)
    await catchUp(w);
    expect(await list(w, ann, "Nemo", 300)).toContain("just came off sale");
    const from = CYCLE_SECS(ann);
    ann.game.state.time += 19 * 60;
    expect(await list(w, ann, "Nemo", 300)).toContain("just came off sale");
    ann.game.state.time = from + 20 * 60 + 1;
    for (const f of ann.game.fish) f.hunger = f.health = 90;
    expect(await list(w, ann, "Nemo", 300)).toBeNull();
    expect(await buy(w, bob, "Nemo")).toBeNull();
    await allAccountedFor(w, all, PETS, 2000);
  });
});

describe("what can go on sale", () => {
  vivaria("only healthy, well-fed adults, three at most, and never the last pet", async (w) => {
    const ann = await w.player("Ann", ["Nemo"]);
    await catchUp(w);
    expect(await list(w, ann, "Nemo", 100)).toContain("the last pet you have");
    for (const n of ["Bea", "Cal", "Dot"]) ann.game.addPet({ name: n });
    ann.game.addPet({ name: "Tiny", grow: 0.5 });
    ann.game.addPet({ name: "Ill", health: 40, sick: true });
    ann.game.addPet({ name: "Thin", hunger: 50 });
    ann.game.addPet({ name: "Weak", health: 65 });
    ann.game.addPet({ name: "Mum", brood: { t: 0.2, sire: "" } });
    for (const [n, why] of [["Tiny", "still growing"], ["Ill", "is sick"], ["Thin", "Feed Thin to 70% first"], ["Weak", "It takes 70%"], ["Mum", "carrying young"]]) expect(await list(w, ann, n, 100)).toContain(why);
    for (const p of [0, -5, 1.5, 1_000_000]) expect(await list(w, ann, "Nemo", p)).toContain("Prices go from");
    for (const n of ["Nemo", "Bea", "Cal"]) expect(await list(w, ann, n, 100)).toBeNull();
    expect(await list(w, ann, "Nemo", 100)).toContain("already on sale");
    expect(await list(w, ann, "Dot", 100)).toContain("the most at once");
    // nothing of that got to the server, and it refuses the same by itself
    expect(await w.ask("select status from listings")).toHaveLength(3);
    const token = ann.game.mp.profile!.token;
    const ask = (pet: object) => w.request("Ann", "POST", "/api/market", { authorization: `Bearer ${token}` }, JSON.stringify({ id: crypto.randomUUID(), price: 100, pet: { ...ann.game.pet("Dot"), ...pet } }));
    expect((await ask({ grow: 0.5 })).status).toBe(400);
    expect((await ask({ sick: true })).status).toBe(400);
    expect((await ask({ hunger: 20 })).status).toBe(400);
    expect((await ask({ dead: true })).status).toBe(400);
    expect((await ask({})).text).toContain("You already have 3 pets on sale");
    for (const n of ["Nemo", "Bea", "Cal"]) await takeOff(w, ann, n);
  });

  vivaria("a pet can't be sold and given away at once, whichever comes first", async (w) => {
    const { ann, bob, all } = await setUp(w);
    await w.befriend(ann, bob);
    await list(w, ann, "Nemo", 450);
    expect(await offer(w, ann, bob, "Nemo")).toContain("on sale on the Market");
    expect(ann.game.sellPet("Nemo")).toContain("on sale on the Market");
    // Bob wants Nemo for Gus: Ann can't say yes while Nemo is on sale
    expect(await offer(w, bob, ann, "Gus", { want: "Nemo" })).toBeNull();
    await catchUp(w);
    const o = ann.game.mp.incoming[0];
    expect(await w.finish(ann.game.mp.accept(o))).toContain("on sale on the Market");
    // ... nor would the server take it
    const say = await w.request("Ann", "POST", `/api/offers/${o.id}/accept`, { authorization: `Bearer ${ann.game.mp.profile!.token}` }, JSON.stringify({ sales: true, pet: ann.game.pet("Nemo") }));
    expect([say.status, say.text]).toEqual([409, '{"error":"That pet is on sale on the Market"}']);
    await w.finish(ann.game.mp.decline(o));
    // the other way round: on its way to Bob, so not for sale
    ann.next(/^POST \/api\/offers$/, "error after");
    await offer(w, ann, bob, "Dory");
    expect(await list(w, ann, "Dory", 100)).toContain("may be on the way to a friend");
    await catchUp(w);
    for (const x of [...bob.game.mp.incoming]) await w.finish(bob.game.mp.decline(x));
    await allAccountedFor(w, all, PETS, 2000);
  });
});

describe("a buyer needs", () => {
  vivaria("a habitat that suits the pet, with room, and the money", async (w) => {
    const ann = await w.player("Ann", ["Nemo", "Dory"]), bob = await w.player("Bob", [], 449, "tiny");
    await catchUp(w);
    ann.game.addPet({ name: "Reefy", species: "clown" });
    ann.game.addPet({ name: "Big", species: "goldfish" });
    await list(w, ann, "Reefy", 10);
    await list(w, ann, "Big", 10);
    await list(w, ann, "Nemo", 450);
    expect(await buy(w, bob, "Reefy")).toContain("needs a habitat with salt water");
    expect(await buy(w, bob, "Big")).toContain("or bigger with fresh water");
    expect(await buy(w, bob, "Nemo")).toBe("You need $4.50. You have $4.49.");
    expect(w.log.filter((x) => x.includes("/buy"))).toEqual([]);
    bob.game.addTank("Pond", "large");
    expect(await buy(w, bob, "Big")).toBeNull();
    expect(bob.saved.tanks[1].fish.map((f: any) => f.name)).toEqual(["Big"]); // (in the one that suits it)
    for (const n of ["Reefy", "Nemo"]) await takeOff(w, ann, n);
    await allAccountedFor(w, [ann, bob], ["Nemo", "Dory", "Reefy", "Big"], 449);
  });
});

describe("a pet on sale", () => {
  vivaria("can't get sick, starve, die, breed or be eaten, and earns nothing at midnight", async (w) => {
    const ann = await w.player("Ann", [], 0, "large");
    const g = ann.game;
    for (const [name, species] of [["Shrimpy", "cherry"], ["Mia", "guppy"], ["Max", "guppy"], ["Claw", "crayfish"], ["Horn", "ramshorn"], ["Assa", "assassin"]] as const) if (g.config.SPECIES[species as never]) g.addPet({ name, species: species as never });
    await catchUp(w);
    for (const n of ["Shrimpy", "Mia", "Horn"]) expect(await list(w, ann, n, 100)).toBeNull();
    const before = ["Shrimpy", "Mia", "Horn"].map((n) => g.pet(n)).map(({ hunger, health, happiness }) => ({ hunger, health, happiness }));
    for (let i = 0; i < 40; i++) {
      Object.assign(g.state.env, { cleanliness: 5, oxygen: 3, temp: 10 });
      ann.play(20);
    }
    expect(["Shrimpy", "Mia", "Horn"].map((n) => g.pet(n)).map(({ hunger, health, happiness }) => ({ hunger, health, happiness }))).toEqual(before);
    expect(g.pet("Max").health).toBeLessThan(80);
    expect(g.pets().some((p) => p.brood && p.name === "Mia")).toBe(false);
    // away for hours, twice
    for (let i = 0; i < 2; i++) {
      await ann.close();
      await w.pass(5 * HOUR);
      await ann.open();
      await catchUp(w);
    }
    const now = ["Shrimpy", "Mia", "Horn"].map((n) => ann.game.pet(n));
    expect(now.map(({ hunger, health, happiness }) => ({ hunger, health, happiness }))).toEqual(before);
    for (const n of ["Shrimpy", "Mia", "Horn"]) expect(await takeOff(w, ann, n)).toBeNull();
    // (free again: it is hungry like the others from now on)
    ann.play(60);
    expect(ann.game.pet("Mia").hunger).toBeLessThan(before[1].hunger);
  });

  vivaria("earns nothing at midnight, and still takes up its place", async (w) => {
    const midnight = async (listed: boolean) => {
      const d = await w.player(listed ? "Ann" : "Bob", ["Nemo", "Dory"]);
      await catchUp(w);
      if (listed) await list(w, d, "Nemo", 100);
      const g = d.game;
      Object.assign(g.state.env, { cleanliness: 100, oxygen: 100, temp: 25 });
      g.state.paidDay = undefined;
      d.play(0.1);
      g.state.paidDay!--;
      const load = g.tank.envInputs().bioload;
      const had = g.state.cents;
      d.play(0.1);
      return { paid: g.state.cents - had, load };
    };
    const without = await midnight(true), full = await midnight(false);
    expect(without.paid).toBeGreaterThan(0);
    expect(without.paid).toBeLessThan(full.paid);
    expect(without.load).toBe(full.load);
  });
});

// Every request of a sale, with every way it can go wrong.
describe("over a bad connection", () => {
  for (const fault of ["unreachable", "answer lost", "silence", "server error", "error after", "not our server"] as const) {
    vivaria(`listing: ${fault}`, async (w) => {
      const { ann, bob, all } = await setUp(w);
      ann.next(/^POST \/api\/market$/, fault);
      expect(await list(w, ann, "Nemo", 450)).toContain("The server didn't answer");
      expect(ann.game.sellPet("Nemo")).toContain("on sale"); // (locked until it is known)
      ann.crash();
      await ann.open();
      await catchUp(w);
      const got = fault === "answer lost" || fault === "silence" || fault === "error after";
      expect(lockedOn(ann)).toEqual(got ? ["Nemo"] : []);
      expect((await onSale(w, bob)).length).toBe(got ? 1 : 0);
      if (!got) expect(await list(w, ann, "Nemo", 450)).toBeNull(); // (never on sale, so nothing to wait for)
      expect(await buy(w, bob, "Nemo")).toBeNull();
      await allAccountedFor(w, all, PETS, 2000);
    });
    vivaria(`buying: ${fault}`, async (w) => {
      const { ann, bob, all } = await setUp(w);
      await list(w, ann, "Nemo", 450);
      bob.next(/buy$/, fault);
      expect(await buy(w, bob, "Nemo")).toContain("Your $4.50 is set aside");
      expect(centsOf(bob)).toBe(550);
      bob.crash();
      await bob.open();
      await catchUp(w);
      expect(petsOf(bob)).toEqual(["Gus", "Nemo"]);
      await allAccountedFor(w, all, PETS, 2000);
      expect(centsOf(bob)).toBe(550);
    });
    vivaria(`taking off sale: ${fault}`, async (w) => {
      const { ann, bob, all } = await setUp(w);
      await list(w, ann, "Nemo", 450);
      ann.next(/cancel$/, fault);
      expect(await takeOff(w, ann, "Nemo")).toContain("stays on sale until it does");
      ann.crash();
      await ann.open();
      await catchUp(w);
      const got = fault === "answer lost" || fault === "silence" || fault === "error after";
      expect(lockedOn(ann)).toEqual(got ? [] : ["Nemo"]);
      if (!got) expect(await buy(w, bob, "Nemo")).toBeNull();
      await allAccountedFor(w, all, PETS, 2000);
    });
  }

  vivaria("a listing stuck on the way can't open after the game gave up on it", async (w) => {
    const { ann, bob, all } = await setUp(w);
    ann.next(/^POST \/api\/market$/, "held");
    expect(await list(w, ann, "Nemo", 450)).toContain("The server didn't answer");
    await catchUp(w);
    expect(lockedOn(ann)).toEqual([]);
    expect(ann.game.sellPet("Nemo")).toBeNull();
    for (const h of w.held.splice(0)) await h.deliver();
    expect(await onSale(w, bob)).toEqual([]);
    await allAccountedFor(w, all, ["Dory", "Gus", "Pip"], 2000);
  });

  vivaria("a buy stuck on the way counts once, though the game asked again", async (w) => {
    const { ann, bob, cyd, all } = await setUp(w);
    await list(w, ann, "Nemo", 450);
    bob.next(/buy$/, "held");
    expect(await buy(w, bob, "Nemo")).toContain("set aside");
    bob.setOnline(false);
    expect(await buy(w, cyd, "Nemo")).toBeNull();
    for (const h of w.held.splice(0)) await h.deliver();
    bob.setOnline(true);
    await catchUp(w);
    expect(centsOf(bob)).toBe(1000); // (Cyd was first, so the money came back)
    expect(bob.said.join()).toContain("no longer for sale, so your $4.50 came back");
    await allAccountedFor(w, all, PETS, 2000);
  });

  vivaria("without internet nothing can be listed, bought or taken off", async (w) => {
    const { ann, bob, all } = await setUp(w);
    await list(w, ann, "Nemo", 450);
    const [l] = await onSale(w, bob);
    ann.setOnline(false);
    bob.setOnline(false);
    expect(await list(w, ann, "Dory", 100)).toContain("needs the internet");
    expect(await takeOff(w, ann, "Nemo")).toContain("needs the internet");
    expect(await w.finish(bob.game.mp.market.buy(l))).toContain("needs the internet");
    expect([lockedOn(ann), centsOf(bob)]).toEqual([["Nemo"], 1000]);
    await allAccountedFor(w, all, PETS, 2000);
  });

  vivaria("bought just as the seller takes it off: it is sold", async (w) => {
    const { ann, bob, all } = await setUp(w);
    await list(w, ann, "Nemo", 450);
    expect(await buy(w, bob, "Nemo")).toBeNull();
    expect(await takeOff(w, ann, "Nemo")).toBeNull();
    expect([petsOf(ann), centsOf(ann)]).toEqual([["Dory"], 450]);
    await allAccountedFor(w, all, PETS, 2000);
  });

  vivaria("the server's database is lost: the pet is free again, and no money is gone", async (w) => {
    const { ann, bob, all } = await setUp(w);
    await list(w, ann, "Nemo", 450);
    bob.next(/buy$/, "unreachable");
    await buy(w, bob, "Nemo");
    bob.setOnline(false);
    await w.loseDatabase();
    bob.setOnline(true);
    await w.pass(10 * MINUTE);
    expect(lockedOn(ann)).toEqual([]);
    expect(centsOf(bob)).toBe(1000);
    await allAccountedFor(w, all, PETS, 2000);
  });

  vivaria("the server restarts on the database it has, and an older game isn't told of the Market", async (w) => {
    const { ann, bob, all } = await setUp(w);
    await list(w, ann, "Nemo", 450);
    await w.restartServer();
    const old = await w.request("old", "GET", "/api/offers?sales=1", { authorization: `Bearer ${ann.game.mp.profile!.token}` });
    expect(Object.keys(JSON.parse(old.text))).toEqual(["offers", "addedYou"]);
    expect(await buy(w, bob, "Nemo")).toBeNull();
    await allAccountedFor(w, all, PETS, 2000);
  });

  vivaria("an older server without a Market changes nothing", async (w) => {
    const { ann, all } = await setUp(w);
    const { market } = ann.game.mp;
    await list(w, ann, "Nemo", 450);
    await market.apply(undefined, market.now());
    expect(market.available).toBe(false);
    expect(lockedOn(ann)).toEqual(["Nemo"]);
    await catchUp(w);
    expect(market.available).toBe(true);
    await allAccountedFor(w, all, PETS, 2000);
  });

  vivaria("sold while the seller swims as a pet or visits: applied as soon as it can be", async (w) => {
    const { ann, bob, all } = await setUp(w);
    await list(w, ann, "Nemo", 450);
    ann.game.busy = true;
    await buy(w, bob, "Nemo");
    await catchUp(w);
    expect(petsOf(ann)).toEqual(["Dory", "Nemo"]);
    ann.game.busy = false;
    await catchUp(w);
    expect(petsOf(ann)).toEqual(["Dory"]);
    await list(w, bob, "Nemo", 450);
    bob.game.visit(ann.game.state.tanks);
    expect(await buy(w, ann, "Nemo")).toBeNull();
    await catchUp(w);
    bob.game.leaveVisit();
    expect(bob.game.pets().map((p) => p.name)).toEqual(["Gus"]);
    await allAccountedFor(w, all, PETS, 2000);
  });
});

// Ann plays on a phone and a laptop.
describe("on two devices", () => {
  async function both(w: World) {
    const { ann: phone, bob, cyd } = await setUp(w);
    const laptop = await secondDevice(w, phone, "laptop");
    await catchUp(w);
    return { phone, laptop, bob, cyd };
  }
  const same = async (w: World, phone: Device, laptop: Device, others: Device[]) => {
    for (let i = 0; i < 4; i++) {
      for (const d of [phone, laptop]) if (d.game.cloud.conflict) void d.game.cloud.choose("mine");
      await catchUp(w);
    }
    expect({ pets: petsOf(laptop), cents: centsOf(laptop), locked: lockedOn(laptop) }).toEqual({ pets: petsOf(phone), cents: centsOf(phone), locked: lockedOn(phone) });
    await allAccountedFor(w, [phone, ...others], PETS, 2000);
  };

  vivaria("listed on one, it is locked on both; sold, it leaves both and is paid once", async (w) => {
    const { phone, laptop, bob, cyd } = await both(w);
    expect(await list(w, phone, "Nemo", 450)).toBeNull();
    await catchUp(w);
    expect(lockedOn(laptop)).toEqual(["Nemo"]);
    expect(await list(w, laptop, "Nemo", 100)).toContain("already on sale");
    await buy(w, bob, "Nemo");
    await catchUp(w);
    for (const d of [phone, laptop]) expect([petsOf(d), centsOf(d)]).toEqual([["Dory"], 450]);
    await same(w, phone, laptop, [bob, cyd]);
  });

  vivaria("listed on both in the same moment, it is on sale once", async (w) => {
    const { phone, laptop, bob, cyd } = await both(w);
    const go = (d: Device) => d.game.mp.market.sell(d.game.ref(d.game.pet("Nemo")), 450);
    const answers = await w.finish(Promise.all([go(phone), go(laptop)]));
    expect(answers.sort()).toEqual(["That pet is on sale on the Market", null] as never);
    expect(await onSale(w, bob)).toHaveLength(1);
    await buy(w, bob, "Nemo");
    await same(w, phone, laptop, [bob, cyd]);
  });

  vivaria("sold on one, and given away on the other before it heard", async (w) => {
    const { phone, laptop, bob, cyd } = await both(w);
    await w.befriend(phone, bob);
    await list(w, phone, "Nemo", 450);
    laptop.game.cloud.setOn(false); // (it never hears of the lock from the cloud save)
    laptop.crash();
    await buy(w, cyd, "Nemo");
    laptop.next(/^GET \/api\/offers/, "server error");
    await laptop.open();
    if (laptop.game.pets().some((p) => p.name === "Nemo")) expect(await offer(w, laptop, bob, "Nemo")).not.toBeNull();
    laptop.game.cloud.setOn(true);
    await same(w, phone, laptop, [bob, cyd]);
  });

  vivaria("taken off on one while the other was away", async (w) => {
    const { phone, laptop, bob, cyd } = await both(w);
    await list(w, phone, "Nemo", 450);
    await catchUp(w);
    await laptop.close();
    expect(await takeOff(w, phone, "Nemo")).toBeNull();
    await catchUp(w);
    await laptop.open();
    await catchUp(w);
    expect(lockedOn(laptop)).toEqual([]);
    await same(w, phone, laptop, [bob, cyd]);
  });
});

// Two sellers (one on two devices) and two buyers do anything at all, over a connection that keeps failing.
describe("anything at all", () => {
  for (let day = 1; day <= (Number(process.env.VIVARIA_DAYS) || 8); day++) vivaria(`on the Market, day ${day}: no pet or money is lost or doubled`, async (w) => {
    const dice = seeded(`market ${day}`), two = day % 2 === 0;
    const roll = (n: number) => Math.floor(dice() * n), pick = <T,>(a: T[]): T => a[roll(a.length)];
    const { ann, bob, cyd, all } = await setUp(w);
    await w.befriend(ann, bob);
    const anns = two ? [ann, await secondDevice(w, ann, "laptop")] : [ann];
    const devices = [...anns, bob, cyd];
    const choose = () => {
      for (const d of devices) if (d.isOpen && d.game.cloud.conflict) void d.game.cloud.choose(d.game.cloud.conflict.theirs && roll(2) ? "theirs" : "mine");
    };
    const wares = new Map<Device, Awaited<ReturnType<typeof onSale>>>();
    for (let step = 0; step < 45; step++) {
      const d = pick(devices);
      if (!d.isOpen) {
        await d.open();
        continue;
      }
      if (!roll(3)) d.next(/^(GET|PUT|POST) /, pick(["unreachable", "answer lost", "server error", "silence", "error after", ...(two ? [] : ["held" as const])] as const));
      const { mp } = d.game, { market } = mp, what = roll(12), mine = d.game.pets();
      if (what <= 2 && mine.length) void market.sell(d.game.ref(pick(mine)), 1 + roll(500));
      else if (what <= 5) {
        // (what a player buys may have been looked at a while ago)
        const seen = wares.get(d);
        if (seen?.length) void market.buy(pick(seen));
        void market.browse({ sort: "new" }).then((r) => wares.set(d, r.listings), () => {});
      } else if (what === 6 && market.mine.length) void market.takeOff(pick(market.mine));
      else if (what === 7) d.tap();
      else if (what === 8) roll(2) ? await d.close() : d.crash();
      else if (what === 9) d.setOnline(roll(2) === 1);
      else if (what === 10 && d !== cyd && mine.length) {
        const to = d === bob ? ann : bob;
        void mp.send({ id: JSON.parse(to.storage.getItem("vivaria.player")!).profile.id, name: to.name }, d.game.ref(pick(mine)));
      } else if (what === 11 && mp.incoming.length) void (roll(2) ? mp.accept(pick(mp.incoming)) : mp.decline(pick(mp.incoming)));
      if (!roll(15)) await w.restartServer();
      if (roll(3)) await w.pass(roll(120) * 1000);
      else await w.settle();
      choose();
    }
    for (let i = 0; i < 6; i++) {
      for (const h of w.held.splice(0)) await h.deliver();
      for (const d of devices) {
        d["faults"].length = 0;
        if (!d.isOpen) await d.open();
        d.setOnline(true);
        if (i) for (const o of [...d.game.mp.incoming]) await w.finish(d.game.mp.decline(o));
      }
      await catchUp(w);
      choose();
      await catchUp(w);
    }
    if (two) expect({ pets: petsOf(anns[1]), cents: centsOf(anns[1]) }).toEqual({ pets: petsOf(ann), cents: centsOf(ann) });
    await allAccountedFor(w, all, PETS, 2000);
  });
});
