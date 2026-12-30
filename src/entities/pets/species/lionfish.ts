// Red lionfish: drifts with its wide feathered fins held open like wings. It lays them back along its body when it swims
// off, when it passes close by the glass and when it is unwell, and throws them wide open to drive its prey into a corner.
import { MathUtils, Vector3 } from "three";
import { TANK } from "#config";
import { Fish } from "#entities/pets/fish";

const _side = new Vector3();

export class Lionfish extends Fish {
  /** how far the wings are laid back (0 open .. 1 along the body) */
  private folded = 0;

  protected override pose(dt: number, speed: number) {
    const u = this.model.uniforms, L = this.model.length, p = this.pos;
    // how much room there is to either side, compared with what the open wings take up
    _side.set(1, 0, 0).applyQuaternion(this.model.root.quaternion).setY(0).normalize();
    const reach = Math.min(
      (TANK.w / 2 - Math.abs(p.x)) / Math.max(0.02, Math.abs(_side.x)),
      (TANK.d / 2 - Math.abs(p.z)) / Math.max(0.02, Math.abs(_side.z)),
    );
    const tight = 1 - MathUtils.smoothstep(reach, 0.3 * L, 0.68 * L);
    const away = this.excitement > 0.5 ? 0 : 0.75 * MathUtils.smoothstep(speed / L, 0.25, 0.8);
    this.folded = MathUtils.damp(this.folded, Math.max(tight, away, 0.8 * u.uClamp.value), 3.5, dt);
    u.uGill!.value = this.folded;
  }
}
