// `vivaria(name, …)` is a test in a fresh pretend world. See wiki/testing.md.
import { appendFileSync } from "node:fs";
import { test } from "bun:test";
import { World } from "./world";

/** a test that takes longer than this (ms) is stuck: a whole run on a busy computer can be slow */
const LONGEST = 120_000;
const PRINTS = process.env.VIVARIA_PRINTS;

/** leave a print of how a test ended, for scripts/repeatTests.ts to compare from run to run */
export function print(name: string, what: string) {
  if (PRINTS) appendFileSync(PRINTS, `${name}\t${what}\n`);
}

export function vivaria(name: string, run: (w: World) => Promise<void>, env?: Record<string, string>) {
  test(name, inWorld(name, run, env), LONGEST);
}
/** A bug the game has today: the test says what should happen, and is expected to fail. Once the bug is fixed, Bun
 *  reports it here: change it to a plain `vivaria` then. */
export function knownBug(name: string, run: (w: World) => Promise<void>) {
  test.failing(`known bug: ${name}`, inWorld(name, run), LONGEST);
}
function inWorld(name: string, run: (w: World) => Promise<void>, env?: Record<string, string>) {
  return async () => {
    const w = await World.make(name, env);
    try {
      await run(w);
    } catch (e) {
      // (leave nothing running for the next test)
      print(`${name} (failed)`, await w.end().catch((more) => String(more)));
      throw e;
    }
    print(name, await w.end());
  };
}

export { World, Device, emptySave, type Fault } from "./world";
export { START } from "./clock";
export type { Game } from "./game";
export const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
