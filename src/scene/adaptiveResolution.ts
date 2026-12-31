// Adaptive resolution: the frame loop reports each frame's time, and the picture is drawn a step softer while frames are slow
// and a step sharper again while they are steady. Each graphics quality (graphics.ts) has its own ceiling, and Auto drops from
// High to Low when even the softest picture can't keep up. Frames that come slowly for another reason (iPhone Low Power Mode)
// change nothing. The numbers are in config/autoGraphics.ts.
import { AUTO } from "#config/autoGraphics";

export interface ResolutionHost {
  /** the sharpest this quality may draw (device pixels per point) */
  ceiling(): number;
  /** draw this sharp from now on */
  set(ratio: number): void;
  /** ms this device needs to make one frame as it is drawn now (measured on the spot: it takes a few frames' time) */
  frameCost(): number;
  /** Auto is on High, so it could go down to Low */
  canStepDown(): boolean;
  stepDown(): void;
}

/** frames in each look at the speed */
const WINDOW = 90;

export class AdaptiveResolution {
  private ratio = 1;
  /** highest ratio we are still willing to try */
  private ceiling = 1;
  private frameAcc = 0;
  private frameN = 0;
  /** seconds since the start, and until the next change may come */
  private clock = 0;
  private cooldown = 4;
  private goodWindows = 0;
  private slowWindows = 0;
  private lastRaise = -99;
  /** something else held frames back at this pace (seconds a frame), when that was last found out */
  private held = { pace: 0, at: -99 };

  constructor(private readonly host: ResolutionHost) {}

  /** the quality changed (or the game begins): start from its sharpest, or from `ratio` */
  start(ratio = Infinity) {
    this.ceiling = this.host.ceiling();
    this.change(Math.min(this.ceiling, ratio), 4);
    this.slowWindows = 0;
    this.held.pace = 0;
  }

  private change(ratio: number, wait: number) {
    this.ratio = ratio;
    this.host.set(ratio);
    this.cooldown = wait;
    this.goodWindows = 0;
  }

  /** frames come this slowly, but this device could make them faster: something else holds them back */
  private heldBack(pace: number) {
    const { held } = this;
    // (known already: measuring it again would cost a hitch each time. Once a minute is enough)
    if (held.pace && Math.abs(pace / held.pace - 1) < 0.15 && this.clock - held.at < 60) return true;
    const is = this.host.frameCost() <= AUTO.heldMs;
    this.held = { pace: is ? pace : 0, at: this.clock };
    return is;
  }

  /** one frame took `dt` seconds */
  update(dt: number) {
    this.frameAcc += dt;
    this.clock += dt;
    this.cooldown -= dt;
    if (++this.frameN < WINDOW) return;
    const pace = this.frameAcc / this.frameN;
    this.frameAcc = this.frameN = 0;
    const ready = this.cooldown <= 0, softest = this.ratio <= 1;
    if (pace < 1 / AUTO.sharpenFrom) {
      this.slowWindows = 0;
      if (this.ratio >= this.ceiling) return void (this.goodWindows = 0);
      // steady for ~7s: win the sharpness back
      if (++this.goodWindows >= 5 && ready) {
        this.change(Math.min(this.ceiling, this.ratio + 0.25), 4);
        this.lastRaise = this.clock;
      }
      return;
    }
    this.goodWindows = 0;
    if (!ready) return;
    if (!softest) {
      this.slowWindows = 0;
      if (pace <= 1 / AUTO.softenBelow || this.heldBack(pace)) return;
      // dropped soon after a raise: that level is too heavy, stop trying it
      if (this.clock - this.lastRaise < 30) this.ceiling = Math.max(1, this.ratio - 0.25);
      return this.change(Math.max(1, this.ratio - 0.25), 3);
    }
    // the softest picture and still slow, ~3 windows in a row: High is too heavy here
    this.slowWindows = pace > 1 / AUTO.lowBelow && this.host.canStepDown() ? this.slowWindows + 1 : 0;
    if (this.slowWindows < 3) return;
    this.slowWindows = 0;
    if (!this.heldBack(pace)) this.host.stepDown();
  }
}
