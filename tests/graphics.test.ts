// Auto graphics: how the picture gets softer and sharper with the device's speed, on pretend devices whose speed is known.
import { describe, expect, test } from "bun:test";
import { AUTO } from "#config/autoGraphics";
import { AdaptiveResolution } from "#scene/adaptiveResolution";

/** A device that needs `cost(ratio, high)` ms for a frame, on a screen that shows one every `tick` ms at best. */
class Device {
  ratio = 0;
  high = true;
  measured = 0;
  tick = 1000 / 60;
  readonly res: AdaptiveResolution;
  constructor(public cost: (ratio: number, high: boolean) => number, readonly auto = true, readonly sharpest = 2) {
    this.res = new AdaptiveResolution({
      ceiling: () => (this.high ? sharpest : Math.min(sharpest, 1.25)),
      set: (r) => (this.ratio = r),
      frameCost: () => (this.measured++, this.cost(this.ratio, this.high)),
      canStepDown: () => this.auto && this.high,
      stepDown: () => {
        this.high = false;
        this.res.start();
      },
    });
    this.res.start();
  }
  /** seconds of play: a frame that isn't ready in time waits for the screen's next turn */
  play(seconds: number) {
    for (let t = 0; t < seconds; ) {
      const dt = (Math.ceil(this.cost(this.ratio, this.high) / this.tick - 1e-9) * this.tick) / 1000;
      this.res.update(dt);
      t += dt;
    }
    return this;
  }
}

describe("sharpness follows the device's speed", () => {
  test("a fast device keeps the sharpest picture and is never measured", () => {
    const d = new Device(() => 5).play(120);
    expect([d.ratio, d.high, d.measured]).toEqual([2, true, 0]);
  });
  test("a slower one draws softer until it keeps up, and stays on High", () => {
    const d = new Device((r) => 7 * r * r).play(180); // (16.7 ms at a ratio of about 1.5)
    expect(d.ratio).toBe(1.5);
    expect(d.high).toBe(true);
  });
  test("one that can't draw High at all goes to Low in Auto", () => {
    const d = new Device((r, high) => (high ? 40 : 8) * r * r).play(60);
    expect([d.high, d.ratio]).toEqual([false, 1.25]);
  });
  test("... but not when the player chose High", () => {
    const d = new Device((r) => 40 * r * r, false).play(60);
    expect([d.high, d.ratio]).toEqual([true, 1]);
    const { measured } = d;
    d.play(600);
    expect(d.measured).toBe(measured); // (measuring costs a hitch: not again and again when nothing would change)
  });
  test("it gets its sharpness back after a slow spell", () => {
    let busy = true;
    const d = new Device((r) => (busy ? 12 : 4) * r).play(12);
    expect(d.ratio).toBeLessThan(2);
    busy = false;
    expect(d.play(60).ratio).toBe(2);
  });
  test("a sharpness that proved too much soon after it was raised isn't tried again", () => {
    const d = new Device((r) => 12 * r).play(300);
    expect(d.ratio).toBe(1.25);
  });
});

describe("iPhone Low Power Mode (30 frames a second at most)", () => {
  test("changes neither sharpness nor quality", () => {
    const d = new Device((r) => 3 * r * r);
    d.tick = 1000 / 30;
    d.play(600);
    expect([d.ratio, d.high]).toEqual([2, true]);
    expect(d.measured).toBeLessThanOrEqual(11); // (about once a minute)
    d.tick = 1000 / 60;
    expect(d.play(60).ratio).toBe(2);
  });
  test("a device that is slow besides still draws softer", () => {
    const d = new Device((r) => 9 * r * r);
    d.tick = 1000 / 30;
    d.play(120);
    expect(d.ratio).toBeLessThan(2);
    expect(9 * d.ratio * d.ratio).toBeLessThanOrEqual(AUTO.heldMs + 1e-9);
    expect(d.high).toBe(true);
  });
});
