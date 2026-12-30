// Porcupine pufferfish: hovers and steers with its little fins, big eyes on whatever moves. A real fright (a tap
// right by it, a chase) makes it gulp water: a few quick gulps, each swelling it a little more, until it is a round
// ball with every spine standing up. It bobs about like that, hardly able to swim, then slowly lets the water out.
import type { Doing } from "../doing";
import { MathUtils, type Vector3 } from "three";
import { Fish } from "#entities/pets/fish";
import type { PetWorld } from "#entities/pets/world";
import { keepInTank } from "#config";

export class PorcupinePuffer extends Fish {
  private puffT = 0;
  private puff = 0;
  /** water taken in so far (0..1), and seconds to the next gulp */
  private water = 0;
  private gulpT = 0;
  /** how far it reaches above and below its middle with no water in it, at the length it has now */
  private slim = { length: 0, up: 0, down: 0 };

  protected override get habit(): Doing | null {
    return this.puffT > 0 ? "puff" : null;
  }

  override scare(from: Vector3, secs: number) {
    super.scare(from, secs);
    if (!this.sick && !this.dead && secs > 0.8) this.puffT = 4 + Math.random() * 3;
  }

  /** a ball needs more room from the glass than a slim fish lying along it */
  override clampToTank(w?: PetWorld) {
    super.clampToTank(w);
    if (this.puff > 0.05) keepInTank(this.pos, this.pos.y, 0.5 * this.model.length * this.puff);
  }

  /** puffed up, it can barely swim */
  protected override stroke(dt: number) {
    this.puffT -= dt;
    return 1 - 0.75 * this.puff;
  }

  protected override get excitement() {
    return this.puff > 0.5 ? 1 : super.excitement;
  }

  protected override pose(dt: number) {
    this.gulpT -= dt;
    if (this.puffT <= 0) this.water = MathUtils.damp(this.water, 0, 1.1, dt);
    else if (this.gulpT <= 0 && this.water < 1) {
      this.water = Math.min(1, this.water + 0.26);
      this.gulpT = 0.24 + Math.random() * 0.1;
    }
    this.puff = MathUtils.damp(this.puff, this.water, 11, dt);
    const k = this.puff < 0.002 ? 0 : this.puff, m = this.model, u = m.uniforms;
    u.uGill!.value = k;
    // the room it takes up grows with it, so the ball stays clear of the floor, the glass and the surface
    const L = m.length, s = this.slim;
    if (s.length !== L) this.slim = { length: L, up: m.up, down: m.down };
    m.up = MathUtils.lerp(this.slim.up, 0.5 * L, k);
    m.down = MathUtils.lerp(this.slim.down, 0.55 * L, k);
    if (k === 0) return;
    // a ball can't wave or bend: only its fins beat
    u.uAmp.value *= 1 - 0.85 * k;
    u.uBend.value *= 1 - 0.85 * k;
    u.uHead!.value *= 1 - 0.85 * k;
  }
}
