// Words the gift, sale and trade tests share.
import { expect } from "bun:test";
import type { Device, World } from "./world";

const MINUTE = 60_000;

/** the living pets on a device's disk, by name */
export const petsOf = (d: Device): string[] =>
  d.saved.tanks.flatMap((t: any) => t.fish).filter((f: any) => !f.dead).map((f: any) => f.name).sort();
/** ... and how much money is there, in cents */
export const centsOf = (d: Device): number => d.saved.cents;

/** offer a pet: a gift, a sale (`price`) or a trade (`want`, one of their pets). Returns the game's answer (null: sent) */
export function offer(w: World, from: Device, to: Device, pet: string, how: { price?: number; want?: string } = {}) {
  const g = from.game;
  const want = how.want ? to.game.ref(to.game.pet(how.want)) : undefined;
  return w.finish(g.mp.send({ id: to.game.mp.profile!.id, name: to.playerName }, g.ref(g.pet(pet)), want, how.price));
}
/** the offer of this pet waiting for an answer on a device */
export function waiting(d: Device, pet: string) {
  const o = d.game.mp.offers.find((x) => x.pet.name === pet && x.status === "pending");
  if (!o) throw new Error(`${d.name} has no offer of ${pet}`);
  return o;
}
export const accept = (w: World, d: Device, pet: string) => w.finish(d.game.mp.accept(waiting(d, pet)));
export const decline = (w: World, d: Device, pet: string) => w.finish(d.game.mp.decline(waiting(d, pet)));
export const cancel = (w: World, d: Device, pet: string) => w.finish(d.game.mp.cancel(waiting(d, pet)));

/** a second device signed in as the same player, with a transfer code */
export async function secondDevice(w: World, first: Device, name: string): Promise<Device> {
  const d = w.device(name);
  await d.open();
  const code = await w.finish(first.game.makeCode());
  void d.game.useCode(code);
  await catchUp(w);
  return d;
}

/** time enough for every game to hear of everything */
export const catchUp = (w: World) => w.pass(3 * MINUTE);

/** The internet is fine again and everyone has caught up: every pet is in exactly one game, nobody's money came from
 *  nowhere or vanished, and nothing is left at the post office. */
export async function allAccountedFor(w: World, players: Device[], pets: string[], cents: number) {
  for (const h of w.held.splice(0)) await h.deliver();
  for (const d of players) {
    d.trouble = null;
    d.setOnline(true);
    if (!d.isOpen) await d.open();
  }
  await w.pass(6 * MINUTE);
  for (const d of players) await d.reload();
  await catchUp(w);
  expect(players.flatMap(petsOf).sort()).toEqual([...pets].sort());
  expect(players.reduce((n, d) => n + centsOf(d), 0)).toBe(cents);
  for (const d of players) {
    expect(d.saved.mpOut ?? []).toEqual([]);
    expect((d.saved.mpDone ?? []).filter((k: string) => k.startsWith("paid:") && !d.saved.mpDone.includes("got:" + k.slice(5)))).toEqual([]);
  }
}
