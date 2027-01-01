// The empty shells shrimp leave when they molt: clear, split behind the head, lying on their side on the bottom. Shrimp pick
// them apart for the minerals (Critter), and what is left falls to pieces in a few minutes. Only what you see and a bite of
// food: they don't foul the water and aren't saved.
import { type Camera, Group, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from "three";
import type { Pet } from "#entities/pets/pet";
import { moltedShell } from "#models/critters";
import { floorHeight } from "#scene/ground";
import { moltMaterial, type MoltMaterial } from "#scene/moltSkin";

/** seconds until one has fallen to pieces by itself, and how much of it one bite takes */
const LASTS = 260, BITE = 0.16;
const MOST = 8;
const _v = new Vector3();

interface Molt {
  mesh: Mesh<Mesh["geometry"], MoltMaterial>;
  /** how much is left, 1 .. 0 */
  left: number;
  /** seconds since it was shed */
  age: number;
  turn: number;
  /** the height its middle comes to rest at */
  rest: number;
  /** which side it falls to */
  side: number;
}

export class MoltSystem {
  readonly group = new Group();
  readonly list: Molt[] = [];
  constructor(private readonly floor: (x: number, z: number) => number = floorHeight) {}

  /** `f` has just slipped out of its old shell */
  add(f: Pet) {
    if (this.list.length >= MOST) this.drop(0);
    const geo = moltedShell(f.def.id, f.variant), k = f.model.root.scale.x, box = geo.boundingBox!;
    const mesh = new Mesh(geo, moltMaterial()) as Molt["mesh"];
    mesh.renderOrder = 1.5; // (clear, like a ghost shrimp: after the water behind it)
    mesh.scale.setScalar(k);
    mesh.position.copy(f.pos);
    const fwd = _v.set(0, 0, 1).applyQuaternion(f.model.root.quaternion);
    this.list.push({ mesh, left: 1, age: 0, turn: Math.atan2(fwd.x, fwd.z), rest: k * 0.16 * (box.max.y - box.min.y), side: Math.random() < 0.5 ? 1 : -1 });
    this.group.add(mesh);
    this.lay(this.list[this.list.length - 1]);
  }

  /** it tips over onto its side as the shrimp leaves it */
  private lay(m: Molt) {
    const k = MathUtils.smoothstep(m.age, 0.1, 1.5), p = m.mesh.position;
    m.mesh.rotation.set(0, m.turn, m.side * 1.25 * k, "YXZ");
    p.y = this.floor(p.x, p.z) + 0.01 + m.rest * k;
    m.mesh.material.userData.left.value = m.left;
  }

  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i];
      m.age += dt;
      m.left -= dt / LASTS;
      if (m.left <= 0.04) this.drop(i);
      else this.lay(m);
    }
  }

  /** the nearest one within `maxD` of p */
  near(p: Vector3, out: Vector3, maxD: number): boolean {
    let best = maxD;
    for (const m of this.list) {
      const d = m.mesh.position.distanceTo(p);
      if (m.age < 3 || d >= best) continue;
      best = d;
      out.copy(m.mesh.position);
    }
    return best < maxD;
  }
  /** a bite out of one within r of p */
  eat(p: Vector3, r: number): boolean {
    const m = this.list.find((m) => m.mesh.position.distanceTo(p) < r);
    if (m) m.left -= BITE;
    return !!m;
  }

  /** take away those under a screen point; returns how many */
  scrub(px: number, py: number, radius: number, camera: Camera, w: number, h: number) {
    const was = this.list.length;
    for (let i = was - 1; i >= 0; i--) {
      _v.copy(this.list[i].mesh.position).project(camera);
      if (Math.hypot((_v.x * 0.5 + 0.5) * w - px, (-_v.y * 0.5 + 0.5) * h - py) < radius + 14) this.drop(i);
    }
    return was - this.list.length;
  }

  private drop(i: number) {
    const [m] = this.list.splice(i, 1);
    this.group.remove(m.mesh);
    m.mesh.material.dispose();
  }
  clear() {
    while (this.list.length) this.drop(0);
  }
}
