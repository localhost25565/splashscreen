// The cloud save: one player's game on two devices.
import { describe, expect } from "bun:test";
import { DAY, MINUTE, vivaria, type Device, type World } from "./kit";
import { seeded } from "./kit/clock";
import { accept, allAccountedFor, catchUp, centsOf, decline, offer, petsOf, secondDevice } from "./kit/trading";

/** Ann on a phone and a laptop, and her friend Bob */
async function setUp(w: World) {
  const phone = await w.player("Ann", ["Nemo", "Dory"], 1000), bob = await w.player("Bob", ["Gus"], 5000);
  await w.befriend(phone, bob);
  const laptop = await secondDevice(w, phone, "Laptop");
  return { phone, laptop, bob };
}
/** the player does something: earns a little money */
function earn(d: Device, cents: number) {
  d.game.state.cents += cents;
  d.tap();
}

describe("two devices", () => {
  vivaria("a transfer code brings the whole game and the player's name, once", async (w) => {
    const { phone, laptop } = await setUp(w);
    expect(laptop.game.mp.profile).toEqual(phone.game.mp.profile);
    expect(petsOf(laptop)).toEqual(["Dory", "Nemo"]);
    expect(centsOf(laptop)).toBe(1000);
    const code = await w.finish(phone.game.makeCode());
    const tablet = w.device("Tablet"), other = w.device("Other");
    await tablet.open();
    await other.open();
    void tablet.game.useCode(code);
    await catchUp(w);
    expect(petsOf(tablet)).toEqual(["Dory", "Nemo"]);
    await expect(w.finish(other.game.useCode(code))).rejects.toThrow("That code isn't valid anymore");
    const late = await w.finish(phone.game.makeCode());
    await w.pass(16 * MINUTE);
    await expect(w.finish(other.game.useCode(late))).rejects.toThrow("That code isn't valid anymore");
  });

  vivaria("what is done on one is there on the other a little later", async (w) => {
    const { phone, laptop } = await setUp(w);
    earn(phone, 500);
    await w.pass(2 * MINUTE);
    expect(centsOf(laptop)).toBe(1500);
    earn(laptop, -300);
    await w.pass(2 * MINUTE);
    expect(centsOf(phone)).toBe(1200);
    expect(phone.game.conflicts).toHaveLength(0);
    expect(laptop.game.conflicts).toHaveLength(0);
  });

  for (const keep of ["mine", "theirs"] as const) vivaria(`played on both while apart: it asks, and "${keep}" keeps that whole game`, async (w) => {
    const { phone, laptop } = await setUp(w);
    laptop.setOnline(false);
    earn(phone, 500);
    earn(laptop, 70);
    await w.pass(5 * MINUTE);
    expect([centsOf(phone), centsOf(laptop)]).toEqual([1500, 1070]);
    laptop.setOnline(true);
    await w.pass(MINUTE);
    expect(laptop.game.conflicts).toHaveLength(1);
    expect(laptop.game.conflicts[0]).toMatchObject({ mine: { cents: 1070 }, theirs: { cents: 1500 } });
    // nothing is overwritten until the player chooses
    expect([centsOf(phone), centsOf(laptop)]).toEqual([1500, 1070]);
    void laptop.game.cloud.choose(keep);
    await w.pass(3 * MINUTE);
    const kept = keep === "mine" ? 1070 : 1500;
    expect([centsOf(phone), centsOf(laptop)]).toEqual([kept, kept]);
  });

  vivaria("an upload whose answer was lost isn't taken for another device's", async (w) => {
    const { phone, laptop } = await setUp(w);
    for (const fault of ["answer lost", "error after", "silence"] as const) {
      phone.next(/^PUT \/api\/save/, fault);
      earn(phone, 100);
      await w.pass(3 * MINUTE);
    }
    expect(phone.game.conflicts).toHaveLength(0);
    expect([centsOf(phone), centsOf(laptop)]).toEqual([1300, 1300]);
  });

  vivaria("a pet given away on one leaves the other too, and can't be given twice", async (w) => {
    const { phone, laptop, bob } = await setUp(w);
    laptop.setOnline(false);
    await offer(w, phone, bob, "Nemo");
    await catchUp(w);
    await accept(w, bob, "Nemo");
    await catchUp(w);
    expect(petsOf(laptop)).toContain("Nemo");
    // the laptop hasn't heard of it: its first request is the same gift again
    laptop.game.state.cents += 1;
    laptop.tap();
    laptop.setOnline(true);
    const g = laptop.game;
    const nemo = g.pets().find((p) => p.name === "Nemo")!;
    const answer = w.finish(g.mp.send({ id: bob.game.mp.profile!.id, name: "Bob" }, g.ref(nemo)));
    expect(await answer).toContain("already went to someone from your other device");
    await w.pass(MINUTE);
    if (g.conflicts.length) void g.cloud.choose("mine");
    await catchUp(w);
    expect(petsOf(laptop)).toEqual(["Dory"]);
    expect(petsOf(phone)).toEqual(["Dory"]);
    expect(petsOf(bob)).toEqual(["Gus", "Nemo"]);
  });

  vivaria("a sale made on one is paid once, whichever game is kept", async (w) => {
    const { phone, laptop, bob } = await setUp(w);
    laptop.setOnline(false);
    await offer(w, phone, bob, "Nemo", { price: 800 });
    await catchUp(w);
    await accept(w, bob, "Nemo");
    await catchUp(w);
    earn(phone, 1);
    earn(laptop, 2);
    await w.pass(MINUTE);
    laptop.setOnline(true);
    await w.pass(MINUTE);
    void laptop.game.cloud.choose("mine");
    await w.pass(4 * MINUTE);
    for (const d of [phone, laptop]) {
      expect(centsOf(d)).toBe(1802);
      expect(petsOf(d)).toEqual(["Dory"]);
    }
  });

  vivaria("the cloud save switched off keeps the devices apart", async (w) => {
    const { phone, laptop } = await setUp(w);
    laptop.game.cloud.setOn(false);
    earn(phone, 500);
    earn(laptop, 1);
    await w.pass(5 * MINUTE);
    expect([centsOf(phone), centsOf(laptop)]).toEqual([1500, 1001]);
  });

  vivaria("a device back after ten days picks up the newest game", async (w) => {
    const { phone, laptop, bob } = await setUp(w);
    await bob.close();
    await laptop.close();
    await w.pass(MINUTE); // (the phone hears of what the laptop sent as it closed)
    earn(phone, 4000);
    await w.pass(MINUTE);
    await phone.close();
    await w.pass(10 * DAY);
    await laptop.open();
    await catchUp(w);
    expect(centsOf(laptop)).toBe(5000);
    expect(laptop.game.conflicts).toHaveLength(0);
  });

  vivaria("something done on one just after the other closed is asked about, not lost", async (w) => {
    const { phone, laptop } = await setUp(w);
    laptop.play(10);
    await laptop.close();
    earn(phone, 4000);
    await w.pass(MINUTE);
    expect(phone.game.conflicts).toHaveLength(1);
    expect(centsOf(phone)).toBe(5000);
    void phone.game.cloud.choose("mine");
    await w.pass(MINUTE);
    await laptop.open();
    await catchUp(w);
    expect(centsOf(laptop)).toBe(5000);
  });
});

// Ann plays on two devices and trades with Bob, over a bad connection; when it asks which game to keep, either is picked.
describe("anything at all on two devices", () => {
  for (let day = 1; day <= (Number(process.env.VIVARIA_DAYS) || 6); day++) vivaria(`two devices, day ${day}: no pet or money is lost or doubled`, async (w) => {
    const dice = seeded(`devices ${day}`);
    const roll = (n: number) => Math.floor(dice() * n), pick = <T,>(a: T[]): T => a[roll(a.length)];
    const { phone, laptop, bob } = await setUp(w), anns = [phone, laptop], all = [...anns, bob];
    const ids = { Ann: phone.game.mp.profile!.id, Bob: bob.game.mp.profile!.id };
    const choose = () => {
      for (const d of all) if (d.isOpen && d.game.cloud.conflict) void d.game.cloud.choose(d.game.cloud.conflict.theirs && roll(2) ? "theirs" : "mine");
    };
    for (let step = 0; step < 40; step++) {
      const a = pick(all), to = anns.includes(a) ? "Bob" : "Ann";
      if (!a.isOpen) {
        await a.open();
        continue;
      }
      if (!roll(4)) a.next(/^(GET|PUT|POST) (?!\/api\/offers$)/, pick(["unreachable", "answer lost", "server error"] as const));
      const { mp } = a.game, what = roll(9), mine = a.game.pets();
      if (what <= 2 && mine.length) void mp.send({ id: ids[to], name: to }, a.game.ref(pick(mine)), undefined, roll(2) ? 1 + roll(500) : undefined);
      else if (what <= 4 && mp.incoming.length) void mp.accept(pick(mp.incoming));
      else if (what === 5 && mp.incoming.length) void mp.decline(pick(mp.incoming));
      else if (what === 6) a.tap();
      else if (what === 7) await a.close();
      else if (what === 8) a.setOnline(roll(2) === 1);
      if (roll(3)) await w.pass(roll(120) * 1000);
      else await w.settle();
      choose();
    }
    for (let i = 0; i < 6; i++) {
      for (const d of all) {
        d["faults"].length = 0;
        if (!d.isOpen) await d.open();
        d.setOnline(true);
        if (i) for (const o of [...d.game.mp.incoming]) await w.finish(d.game.mp.decline(o));
      }
      await catchUp(w);
      choose();
      await catchUp(w);
    }
    expect({ pets: petsOf(laptop), cents: centsOf(laptop) }).toEqual({ pets: petsOf(phone), cents: centsOf(phone) });
    await allAccountedFor(w, [phone, bob], ["Nemo", "Dory", "Gus"], 6000);
  });
});
