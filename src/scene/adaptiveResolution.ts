// Adaptive resolution: the frame loop reports each frame's time, and the render resolution steps down while frames are
// slow and back up while they are steady. Each graphics quality (graphics.ts) has its own ceiling, and Auto mode drops
// to Low when even the lowest resolution can't keep up.
import { graphics } from "../graphics";
import type { Stage } from "./stage";

export class AdaptiveResolution {
  private pr: number;
  /** highest ratio we are still willing to try */
  private prCeil: number;
  private frameAcc = 0;
  private frameN = 0;
  private prCooldown = 4;
  private goodWindows = 0;
  private lastRaise = -99;
  private slowWindows = 0;

  /** `onLowered` is told when Auto graphics stepped down to Low */
  constructor(private readonly stage: Stage, private readonly onLowered: () => void) {
    this.pr = this.prCeil = stage.maxPixelRatio;
    // Low / High graphics: each quality has its own resolution ceiling; the adaptive loop works below it
    graphics.onChange(() => {
      this.pr = this.prCeil = graphics.maxPixelRatio();
      stage.setPixelRatio(this.pr);
      this.prCooldown = 4;
      this.goodWindows = 0;
    });
  }

  /** one frame took `rawDt` seconds; `time` is the game clock (state.time) */
  update(rawDt: number, time: number) {
    const stage = this.stage;
    this.frameAcc += rawDt;
    this.frameN++;
    this.prCooldown -= rawDt;
    if (this.frameN < 90) return;
    const avg = this.frameAcc / this.frameN;
    // already at the lowest resolution and still under ~40 fps for ~3 windows in a row: High is too heavy here (Auto only)
    this.slowWindows = this.pr <= 1 && this.prCooldown <= 0 && avg > 1 / 40 ? this.slowWindows + 1 : 0;
    if (this.slowWindows >= 3 && graphics.reportSlow()) {
      this.slowWindows = 0;
      this.onLowered();
    } else if (this.prCooldown <= 0 && avg > 1 / 50 && this.pr > 1) {
      // dropped soon after a raise: that level is too heavy, stop trying it
      if (time - this.lastRaise < 30) this.prCeil = Math.max(1, this.pr - 0.25);
      this.pr = Math.max(1, this.pr - 0.25);
      stage.setPixelRatio(this.pr);
      this.prCooldown = 3;
      this.goodWindows = 0;
    } else if (avg < 1 / 57 && this.pr < this.prCeil) {
      // steady 57+ fps for ~7s: win the sharpness back
      if (++this.goodWindows >= 5 && this.prCooldown <= 0) {
        this.pr = Math.min(this.prCeil, this.pr + 0.25);
        stage.setPixelRatio(this.pr);
        this.prCooldown = 4;
        this.goodWindows = 0;
        this.lastRaise = time;
      }
    } else this.goodWindows = 0;
    this.frameAcc = 0;
    this.frameN = 0;
  }
}
