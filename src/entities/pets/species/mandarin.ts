// Mandarinfish: glides slowly along the bottom and over the rocks, walking on its big pelvic fins, with short stops to
// peck at tiny things living on the stone.
import { Blenny } from "./blenny";

export class Mandarin extends Blenny {
  private peckT = 0;

  protected override get stay() {
    return 1.5 + Math.random() * 4;
  }
  /** it keeps to the bottom nearly all the way, not hopping like a blenny */
  protected override get landing() {
    return 2.5;
  }

  protected override stroke(dt: number) {
    return super.stroke(dt) * (this.feeding ? 1 : 0.75);
  }

  protected override nod(dt: number) {
    this.peckT -= dt;
    if (this.peckT < -1.2 - Math.sin(this.look * 3) * 0.6) this.peckT = 0.35;
    return this.peckT > 0 ? 0.55 : 0;
  }
}
