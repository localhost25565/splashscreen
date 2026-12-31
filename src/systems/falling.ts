// A piece that is carried hangs a little over the ground, and when it is let go it sinks, touches down and tips into the place
// it rests in (systems/resting.ts). Only what you see: where it stands is decided the moment it is let go, and everything else
// in the game already goes by that. So only the matrix it is drawn with is moved; its position stays the resting one.
import { MathUtils, Matrix4, Quaternion, Vector3, type Mesh } from "three";

/** how high a carried piece hangs */
const CARRY = 0.2;
/** how fast a stone sinks at most (water holds it back), and how quickly it gets there */
const SINK = 2.2, PULL = 9;

interface Fall {
  up: number;
  /** how high it is drawn */
  y: number;
  v: number;
  carried: boolean;
  /** how it hung, before it tipped into place */
  from: Quaternion;
  /** how far it has tipped: 0 as it hung .. 1 as it rests, a little past and back again on the way */
  k: number;
  kv: number;
  landed: boolean;
}
const _p = new Vector3(), _q = new Quaternion(), _m = new Matrix4();

export class Falling {
  private readonly now = new Map<Mesh, Fall>();
  /** show it at all (not with Reduce Motion: pieces are then where they belong at once) */
  on = false;
  /** a piece touched the ground */
  onLand: ((m: Mesh) => void) | null = null;
  /** a piece lies still where it belongs */
  onRest: ((m: Mesh) => void) | null = null;

  has(m: Mesh) {
    return this.now.has(m);
  }

  /** it is carried, `straight`: over the place where it would come to rest now */
  carry(m: Mesh, straight: Quaternion) {
    if (!this.on) return;
    let f = this.now.get(m);
    if (!f) this.now.set(m, (f = { up: 0, y: m.position.y, v: 0, carried: true, from: m.quaternion.clone(), k: 0, kv: 0, landed: false }));
    // (what it hangs over changes suddenly at a stone's edge; the hand doesn't)
    f.up = f.y - m.position.y;
    f.carried = true;
    f.landed = false;
    f.k = f.kv = f.v = 0;
    if (f.from.angleTo(straight) > 1e-3) f.from.slerp(straight, 0.35);
    m.matrixWorldAutoUpdate = false;
  }
  /** let it go (or, `up`: put it in from above): it now stands where it will rest */
  drop(m: Mesh, from: Quaternion, up?: number) {
    let f = this.now.get(m);
    if (!f) {
      if (up === undefined || !this.on) return;
      this.now.set(m, (f = { up, y: m.position.y + up, v: 0, carried: false, from, k: 0, kv: 0, landed: false }));
    }
    f.carried = false;
    f.from = from.clone();
    f.up = Math.max(0, f.y - m.position.y);
    f.k = 0;
    m.matrixWorldAutoUpdate = false;
  }

  /** put a piece where it stands, now */
  land(m: Mesh) {
    if (!this.now.delete(m)) return;
    m.matrixWorldAutoUpdate = true;
    m.updateMatrixWorld(true);
    this.onRest?.(m);
  }
  landAll() {
    for (const m of [...this.now.keys()]) this.land(m);
  }
  /** it was taken out of the tank */
  forget(m: Mesh) {
    if (this.now.delete(m)) m.matrixWorldAutoUpdate = true;
  }

  update(dt: number) {
    for (const [m, f] of this.now) {
      if (f.carried) {
        f.up += (CARRY - f.up) * (1 - Math.exp(-dt * 12));
      } else {
        const tilt = f.from.angleTo(m.quaternion);
        if (f.up > 0) {
          f.v = Math.min(SINK, f.v + PULL * dt);
          f.up -= f.v * dt;
          if (f.up <= 0) {
            f.up = 0;
            f.landed = true;
            this.onLand?.(m);
          }
        }
        // it tips once its lowest side is about to touch, and rocks a little before it lies still
        const steps = Math.max(1, Math.ceil(dt * 120));
        if (f.up < 0.05) for (let i = 0; i < steps; i++) {
          f.kv += ((1 - f.k) * 130 - f.kv * 11) * (dt / steps);
          f.k += f.kv * (dt / steps);
        }
        if (!f.up && (tilt < 1e-3 || (Math.abs(f.k - 1) < 0.004 && Math.abs(f.kv) < 0.03))) {
          this.land(m);
          continue;
        }
      }
      _q.copy(f.from).slerp(m.quaternion, MathUtils.clamp(f.k, 0, 1));
      if (f.k > 1) _q.copy(m.quaternion).slerp(f.from, 1 - f.k); // (past it, the other way)
      f.y = m.position.y + f.up;
      _p.copy(m.position).y = f.y;
      _m.compose(_p, _q, m.scale);
      m.matrixWorld.multiplyMatrices(m.parent!.matrixWorld, _m);
    }
  }
}
