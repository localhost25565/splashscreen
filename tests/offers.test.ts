// Gifts, sales and trades between players, when all goes well: two or three real games and the real server.
import { describe, expect } from "bun:test";
import { DAY, HOUR, MINUTE, vivaria, type World } from "./kit";
import { accept, allAccountedFor, cancel, catchUp, centsOf, decline, offer, petsOf, waiting } from "./kit/trading";

async function twoFriends(w: World, annPets = ["Nemo", "Dory"], bobPets = ["Gus"], bobCents = 5000) {
  const ann = await w.player("Ann", annPets, 1000), bob = await w.player("Bob", bobPets, bobCents);
  await w.befriend(ann, bob);
  return { ann, bob, all: [ann, bob] };
}

describe("a gift", () => {
  vivaria("moves to the friend once they accept", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    const nemo = ann.game.pet("Nemo");
    expect(await offer(w, ann, bob, "Nemo")).toBeNull();
    expect(petsOf(ann)).toEqual(["Dory"]);
    expect(ann.saved.mpOut.map((o: any) => o.pet.name)).toEqual(["Nemo"]);
    await catchUp(w);
    expect(petsOf(bob)).toEqual(["Gus"]);
    expect(await accept(w, bob, "Nemo")).toBeNull();
    expect(petsOf(bob)).toEqual(["Gus", "Nemo"]);
    const there = bob.game.pet("Nemo");
    for (const k of ["species", "variant", "seed", "hunger", "happiness", "health"] as const) expect(there[k]).toEqual(nemo[k]);
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 6000);
    expect(ann.said.filter((m) => m.includes("welcomed Nemo"))).toHaveLength(1);
    expect(bob.said.filter((m) => m.includes("Nemo") && m.includes("moved into"))).toHaveLength(1);
  });

  vivaria("comes home when it is declined", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    await offer(w, ann, bob, "Nemo");
    await catchUp(w);
    expect(await decline(w, bob, "Nemo")).toBeNull();
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 6000);
    expect(petsOf(ann)).toEqual(["Dory", "Nemo"]);
    expect(ann.said.filter((m) => m.startsWith("Bob said no thanks"))).toHaveLength(1);
  });

  vivaria("comes home when it is taken back, and can't be accepted then", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    await offer(w, ann, bob, "Nemo");
    await catchUp(w);
    const late = waiting(bob, "Nemo");
    expect(await cancel(w, ann, "Nemo")).toBeNull();
    expect(petsOf(ann)).toEqual(["Dory", "Nemo"]);
    expect(await w.finish(bob.game.mp.accept(late))).toBe("This offer was canceled");
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 6000);
    expect(petsOf(bob)).toEqual(["Gus"]);
  });

  vivaria("can't be taken back once it is accepted", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    await offer(w, ann, bob, "Nemo");
    await catchUp(w);
    const mine = waiting(ann, "Nemo");
    await accept(w, bob, "Nemo");
    expect(await w.finish(ann.game.mp.cancel(mine))).toBe("Too late: they already answered");
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 6000);
    expect(petsOf(bob)).toEqual(["Gus", "Nemo"]);
  });

  vivaria("comes home after a week without an answer", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    await offer(w, ann, bob, "Nemo");
    await ann.close();
    await bob.close();
    await w.pass(7 * DAY - HOUR);
    await bob.open();
    await w.pass(MINUTE);
    expect(waiting(bob, "Nemo").status).toBe("pending");
    await bob.close();
    await w.pass(2 * HOUR);
    await ann.open();
    await w.pass(MINUTE);
    expect(petsOf(ann)).toEqual(["Dory", "Nemo"]);
    expect(ann.said.filter((m) => m.startsWith("Bob didn't answer in time"))).toHaveLength(1);
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 6000);
  });

  vivaria("waits while the game is in the middle of something", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    await offer(w, ann, bob, "Nemo");
    await catchUp(w);
    await accept(w, bob, "Nemo");
    ann.game.busy = true;
    await catchUp(w);
    expect(ann.saved.mpOut).toHaveLength(1);
    ann.game.busy = false;
    await catchUp(w);
    expect(ann.saved.mpOut).toHaveLength(0);
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 6000);
  });

  vivaria("arrives in your own game while you visit someone", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    await offer(w, ann, bob, "Nemo");
    await catchUp(w);
    const annsPlace = await w.finish(bob.game.mp.player(ann.game.mp.profile!.id));
    expect(annsPlace.tanks[0].fish.map((f) => f.name)).toEqual(["Dory"]);
    bob.game.visit(annsPlace.tanks);
    expect(bob.game.fish.map((f) => f.name)).toEqual(["Dory"]);
    expect(await accept(w, bob, "Nemo")).toBeNull();
    // (their fish is on screen, yours is on the disk)
    expect(petsOf(bob)).toEqual(["Gus", "Nemo"]);
    bob.game.leaveVisit();
    expect(bob.game.fish.map((f) => f.name).sort()).toEqual(["Gus", "Nemo"]);
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 6000);
  });

  vivaria("needs both players to be friends, and room to live in", async (w) => {
    const ann = await w.player("Ann", ["Nemo"]), bob = await w.player("Bob", ["Gus"], 0, "tiny");
    await w.finish(ann.game.mp.addFriend("Bob"));
    expect(await offer(w, ann, bob, "Nemo")).toStartWith("They haven't added you back yet");
    expect(petsOf(ann)).toEqual(["Nemo"]);
    await w.finish(bob.game.mp.addFriend("Ann"));
    while (bob.game.mp["host"].hasRoom()) bob.game.addPet({ name: `Bob's ${bob.game.fish.length}` });
    expect(await offer(w, ann, bob, "Nemo")).toBeNull();
    await catchUp(w);
    expect(await accept(w, bob, "Nemo")).toBe("All your habitats are full. Make some room first.");
    bob.game.removePet("Gus");
    expect(await accept(w, bob, "Nemo")).toBeNull();
    expect(petsOf(bob)).toContain("Nemo");
  });

  vivaria("goes to the tank that suits it: a saltwater fish to the saltwater tank", async (w) => {
    const { ann, bob } = await twoFriends(w);
    bob.game.addTank("Reef", "large");
    bob.game.state.tanks[1].env.salt = 0.025;
    ann.game.addPet({ name: "Marlin", species: "clown" });
    await offer(w, ann, bob, "Marlin");
    await catchUp(w);
    expect(await accept(w, bob, "Marlin")).toBeNull();
    expect(bob.saved.tanks.map((t: any) => t.fish.map((f: any) => f.name))).toEqual([["Gus"], ["Marlin"]]);
  });
});

describe("a sale", () => {
  vivaria("moves the pet one way and the money the other", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    expect(await offer(w, ann, bob, "Nemo", { price: 1234 })).toBeNull();
    await catchUp(w);
    expect(centsOf(ann)).toBe(1000);
    expect(await accept(w, bob, "Nemo")).toBeNull();
    expect(centsOf(bob)).toBe(5000 - 1234);
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 6000);
    expect(petsOf(bob)).toEqual(["Gus", "Nemo"]);
    expect(centsOf(ann)).toBe(2234);
    expect(ann.said.filter((m) => m.includes("you earned $12.34"))).toHaveLength(1);
  });

  vivaria("needs enough money", async (w) => {
    const { ann, bob, all } = await twoFriends(w, undefined, undefined, 500);
    await offer(w, ann, bob, "Nemo", { price: 501 });
    await catchUp(w);
    expect(await accept(w, bob, "Nemo")).toBe("You need $5.01 to buy Nemo. You have $5.00.");
    expect(centsOf(bob)).toBe(500);
    await decline(w, bob, "Nemo");
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 1500);
  });

  vivaria("taken back just before the friend taps Buy costs them nothing", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    await offer(w, ann, bob, "Nemo", { price: 900 });
    await catchUp(w);
    await cancel(w, ann, "Nemo");
    expect(await accept(w, bob, "Nemo")).toBe("This offer was canceled");
    expect(centsOf(bob)).toBe(5000);
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 6000);
  });

  vivaria("bought with two quick taps is paid once", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    await offer(w, ann, bob, "Nemo", { price: 900 });
    await catchUp(w);
    const o = waiting(bob, "Nemo");
    await w.finish(Promise.all([bob.game.mp.accept(o), bob.game.mp.accept(o)]));
    expect(centsOf(bob)).toBe(4100);
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 6000);
  });

  vivaria("has a price from $0.01 to $9,999.99", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    expect(await offer(w, ann, bob, "Nemo", { price: 1_000_000 })).toBe("Prices go from $0.01 to $9,999.99");
    expect(await offer(w, ann, bob, "Nemo", { price: 1.5 })).toBe("Prices go from $0.01 to $9,999.99");
    expect(petsOf(ann)).toEqual(["Dory", "Nemo"]);
    expect(await offer(w, ann, bob, "Nemo", { price: 1 })).toBeNull();
    await catchUp(w);
    await accept(w, bob, "Nemo");
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 6000);
  });
});

describe("a trade", () => {
  vivaria("swaps the two pets", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    expect(await offer(w, ann, bob, "Nemo", { want: "Gus" })).toBeNull();
    await catchUp(w);
    expect(await accept(w, bob, "Nemo")).toBeNull();
    expect(petsOf(bob)).toEqual(["Nemo"]);
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 6000);
    expect(petsOf(ann)).toEqual(["Dory", "Gus"]);
  });

  vivaria("can't be accepted once the wanted pet is gone", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    await offer(w, ann, bob, "Nemo", { want: "Gus" });
    await catchUp(w);
    bob.game.removePet("Gus");
    expect(await accept(w, bob, "Nemo")).toStartWith("Gus isn't in your habitats anymore");
    await decline(w, bob, "Nemo");
    await allAccountedFor(w, all, ["Nemo", "Dory"], 6000);
  });

  vivaria("for a pet two friends want goes to only one of them", async (w) => {
    const { ann, bob } = await twoFriends(w);
    const cat = await w.player("Cat", ["Kelp"]);
    await w.befriend(cat, bob);
    await offer(w, ann, bob, "Nemo", { want: "Gus" });
    await offer(w, cat, bob, "Kelp", { want: "Gus" });
    await catchUp(w);
    expect(await accept(w, bob, "Kelp")).toBeNull();
    expect(await accept(w, bob, "Nemo")).toStartWith("Gus isn't in your habitats anymore");
    await decline(w, bob, "Nemo");
    await allAccountedFor(w, [ann, bob, cat], ["Nemo", "Dory", "Gus", "Kelp"], 6000);
    expect(petsOf(cat)).toEqual(["Gus"]);
    expect(petsOf(bob)).toEqual(["Kelp"]);
  });
});

describe("offers", () => {
  vivaria("the same pet can't be offered to two friends", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    const cat = await w.player("Cat");
    await w.befriend(ann, cat);
    const { mp } = ann.game, nemo = ann.game.ref(ann.game.pet("Nemo"));
    const [one, two] = await w.finish(Promise.all([
      mp.send({ id: bob.game.mp.profile!.id, name: "Bob" }, nemo),
      mp.send({ id: cat.game.mp.profile!.id, name: "Cat" }, nemo),
    ]));
    expect(one).toBeNull();
    expect(two).toBe("That pet is already on its way to someone");
    await catchUp(w);
    await accept(w, bob, "Nemo");
    await allAccountedFor(w, [...all, cat], ["Nemo", "Dory", "Gus"], 6000);
  });

  vivaria("ten can wait for an answer at once, not more", async (w) => {
    const names = Array.from({ length: 11 }, (_, i) => `Fish ${i + 1}`);
    const { ann, bob, all } = await twoFriends(w, names, []);
    for (const n of names.slice(0, 10)) expect(await offer(w, ann, bob, n)).toBeNull();
    expect(await offer(w, ann, bob, "Fish 11")).toBe("You already have 10 offers waiting for an answer");
    await catchUp(w);
    for (const n of names.slice(0, 5)) expect(await accept(w, bob, n)).toBeNull();
    for (const n of names.slice(5, 10)) expect(await decline(w, bob, n)).toBeNull();
    await allAccountedFor(w, all, names, 6000);
    expect(petsOf(bob)).toHaveLength(5);
  });

  vivaria("a pet that comes back is alive and can be offered again", async (w) => {
    const { ann, bob, all } = await twoFriends(w);
    for (let i = 0; i < 3; i++) {
      expect(await offer(w, ann, bob, "Nemo")).toBeNull();
      await catchUp(w);
      await decline(w, bob, "Nemo");
      await catchUp(w);
    }
    await offer(w, ann, bob, "Nemo");
    await catchUp(w);
    await accept(w, bob, "Nemo");
    await catchUp(w);
    // and on: from the friend back to its first owner
    expect(await offer(w, bob, ann, "Nemo")).toBeNull();
    await catchUp(w);
    expect(await accept(w, ann, "Nemo")).toBeNull();
    await allAccountedFor(w, all, ["Nemo", "Dory", "Gus"], 6000);
    expect(petsOf(ann)).toEqual(["Dory", "Nemo"]);
  });
});
