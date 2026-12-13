// Porcupine pufferfish: hovers and steers with its little fins, big eyes on whatever moves. A real fright (a tap
// right by it, a chase) makes it gulp water and swell into a round ball of spines; it bobs about slowly like that
// for a few seconds, then lets the water out.
import { MathUtils, type Vector3 } from "three";
import { Fish } from "#entities/pets/fish";

export class PorcupinePuffer extends Fish {
  private puffT = 0;
  private puff = 0;

  override scare(from: Vector3, secs: number) {
    super.scare(from, secs);
    if (!this.sick && !this.dead && secs > 0.8) this.puffT = 4 + Math.random() * 3;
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
    this.puff = MathUtils.damp(this.puff, this.puffT > 0 ? 1 : 0, this.puffT > 0 ? 6 : 1.2, dt);
    const k = this.puff;
    this.model.body.scale.set(1 + 0.75 * k, 1 + 0.85 * k, 1 + 0.2 * k);
    if (k > 0.05) this.model.uniforms.uAmp.value *= 1 - 0.8 * k;
  }
}
