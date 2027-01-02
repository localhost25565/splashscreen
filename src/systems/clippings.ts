// The pieces of leaf a cut takes off a plant: they spin away from the blades, float up to the water's surface (or fall, above
// it), and are gone after a few seconds, as if you had picked them out. Only to be seen: nothing of it is saved.
import { Color, DoubleSide, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { keepInTank, TANK } from "#config";
import { LeafMesher, rows, v3, VEIN } from "#models/plants/blade";
import { floorHeight } from "#scene/ground";

const MANY = 48;
const _m = new Matrix4(), _q = new Quaternion(), _s = new Vector3(), _w = new Vector3();

/** a scrap of leaf, 1 long: cut straight across at one end, pointed at the other, folded along its midrib and a little curled */
function scrap() {
  const m = new LeafMesher(), us = rows(7);
  m.blade({
    line: us.map((u) => v3(u - 0.5, Math.sin(u * 2.4) * 0.12, 0)), us, side: v3(0, 0, 1), cols: 2, kind: VEIN.PLAIN,
    half: (u) => 0.13 * Math.sqrt(Math.max(0, 1 - u ** 3)),
    lift: (_u, k, w) => Math.abs(k) * w * 0.35,
    paint: (_u, k, c) => void c.setScalar(k ? 1 : 1.25),
  });
  return m.build();
}

export class Clippings {
  readonly mesh = new InstancedMesh(scrap(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: DoubleSide }), MANY);
  private readonly bits = Array.from({ length: MANY }, () => ({ t: 0, size: 0, at: new Vector3(), v: new Vector3(), axis: new Vector3(0, 1, 0), turn: 0, spin: 0 }));
  private next = 0;

  constructor() {
    this.mesh.setColorAt(0, new Color(1, 1, 1));
    this.clear();
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }

  /** these come off now */
  drop(pieces: { at: Vector3; color: Color }[]) {
    for (const p of pieces) {
      const i = this.next++ % MANY, b = this.bits[i];
      b.t = 2.6 + Math.random() * 1.6;
      b.size = 0.13 + Math.random() * 0.16;
      b.at.copy(p.at);
      b.v.set(Math.random() - 0.5, Math.random() * 0.5, Math.random() - 0.5).multiplyScalar(0.9);
      b.axis.randomDirection();
      b.turn = Math.random() * 6.28;
      b.spin = (Math.random() - 0.5) * 7;
      this.mesh.setColorAt(i, p.color);
    }
    if (pieces.length) this.mesh.instanceColor!.needsUpdate = true;
  }

  clear() {
    for (const b of this.bits) b.t = 0;
    this.mesh.visible = false;
  }

  update(dt: number, time: number) {
    let any = false;
    this.bits.forEach((b, i) => {
      if (b.t > 0) {
        b.t -= dt;
        const wet = b.at.y < TANK.level - 0.03, floor = floorHeight(b.at.x, b.at.z) + 0.02, slow = Math.exp(-dt * (wet ? 2.2 : 0.8));
        b.v.multiplyScalar(slow);
        // (cut leaves float)
        b.v.y += dt * (wet ? 1.5 : b.at.y > TANK.level + 0.03 ? -5 : 0);
        b.spin *= slow;
        b.turn += b.spin * dt;
        b.at.addScaledVector(b.v, dt);
        if (wet) b.at.x += Math.sin(time * 2.1 + i) * 0.05 * dt;
        keepInTank(b.at, b.at.y, 0.12);
        if (wet && b.at.y > TANK.level - 0.03) b.at.y = TANK.level - 0.02, (b.v.y = 0);
        if (b.at.y < floor) b.at.y = floor, b.v.set(0, 0, 0), (b.spin = 0);
      }
      const k = b.t > 0 ? b.size * Math.min(1, b.t / 0.6) : 0;
      any ||= k > 0;
      this.mesh.setMatrixAt(i, _m.compose(_w.copy(b.at), _q.setFromAxisAngle(b.axis, b.turn), _s.setScalar(k)));
    });
    this.mesh.visible = any;
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
