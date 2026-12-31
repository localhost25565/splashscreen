// What pushes the plants' leaves aside (systems/leafBend.ts): the pets, the hand tool in the tank, and in Play mode the camera,
// so the leaves part before it. Each is a few rounded bars, about as thick as its body.
import { Quaternion, Vector3, type Camera } from "three";
import type { Pet } from "#entities/pets";
import type { HandTools } from "#systems/handTools";
import type { Bar } from "#systems/leafBend";

const _a = new Vector3(), _b = new Vector3(), _q = new Quaternion();
/** faster than this it didn't move there, it was put there (a cut to another view) */
const JUMP = 25;

export class Pushers {
  private readonly bars: Bar[] = [];
  private n = 0;
  /** where each stood a moment ago, for its speed */
  private readonly was = new Map<unknown, Vector3>();

  private add(a: Vector3, b: Vector3, r: number, v: Vector3, holds?: number) {
    const bar = (this.bars[this.n++] ??= { a: new Vector3(), b: new Vector3(), r: 0, v: new Vector3() });
    bar.a.copy(a);
    bar.b.copy(b);
    bar.r = r;
    bar.v.copy(v);
    bar.holds = holds;
  }

  /** an animal's body: a bar from nose to tail, and for a tall fish one more from its back to its belly */
  private pet(f: Pet) {
    const m = f.model, root = m.root, thick = Math.max(0.02, Math.min(m.length * 0.45, m.girth ?? m.length * 0.12)), nose = m.noseZ - thick, tail = m.noseZ - m.length + thick;
    _q.copy(root.quaternion);
    const bar = (y0: number, z0: number, y1: number, z1: number, r: number) =>
      this.add(_a.set(0, y0, z0).applyQuaternion(_q).add(root.position), _b.set(0, y1, z1).applyQuaternion(_q).add(root.position), r, f.vel, f.holds);
    bar(0, Math.max(nose, tail), 0, Math.min(nose, tail), thick);
    if (m.up + m.down > m.length * 0.7) {
      const mid = m.noseZ - m.length * 0.55, slim = thick * 0.55;
      bar(m.up * 0.42, mid, -m.down * 0.42, mid, thick * 0.8);
      bar(m.up - slim, mid - m.length * 0.3, m.up * 0.42, mid, slim);
      bar(-m.down * 0.42, mid, -m.down * 0.8, mid - m.length * 0.2, slim);
    }
  }

  private readonly vel = new Vector3();
  private speed(of: unknown, at: Vector3, dt: number) {
    const was = this.was.get(of);
    this.vel.set(0, 0, 0);
    if (was) {
      if (dt > 0) this.vel.subVectors(at, was).divideScalar(dt);
      if (this.vel.length() > JUMP) this.vel.set(0, 0, 0);
      was.copy(at);
    } else this.was.set(of, at.clone());
    return this.vel;
  }

  gather(dt: number, pets: readonly Pet[], hands: HandTools, camera: Camera | null): readonly Bar[] {
    this.n = 0;
    for (const f of pets) this.pet(f);
    const r = hands.reach(_a, _b);
    if (r) {
      const v = this.speed(hands, _a, dt);
      this.add(_a, _b, r, v);
    } else this.was.delete(hands);
    if (camera) {
      const v = this.speed("camera", camera.position, dt);
      this.add(camera.position, camera.position, 0.22, v);
    } else this.was.delete("camera");
    this.bars.length = this.n;
    return this.bars;
  }
}
