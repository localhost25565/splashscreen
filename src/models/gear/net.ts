// The aquarium net you steer with the Net tool: a wire rim on a long coated handle, and a soft mesh bag that trails
// behind it. The bag is one closed-ended surface whose vertices are laid out again every frame (shapeBag), drawn twice:
// as fine strands (lines) and as a faint skin, so it reads as netting without any texture.
// Local axes: the rim lies in the XY plane around the origin, the handle runs up +Y, the opening faces +Z.
import { BufferAttribute, BufferGeometry, DoubleSide, Group, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { gearMat } from "#scene/materials";
import { GearMesher, TAU, v3 } from "./kit";

/** strands round the bag, and rings from the rim to its tip */
const AROUND = 40, RINGS = 16;
/** the rim's half height for a half width of 1 */
export const RIM_RATIO = 0.76;

/** a point on the rim (a rounded rectangle), `a` radians round it, for half width `r` */
export function rimPoint(a: number, r: number, out: Vector3) {
  const c = Math.cos(a), s = Math.sin(a);
  const k = 1 / Math.pow(Math.pow(Math.abs(c), 3) + Math.pow(Math.abs(s), 3), 1 / 3);
  return out.set(c * k * r, s * k * r * RIM_RATIO, 0);
}

const _p = new Vector3();
/** the bag's middle line: straight back out of the rim, then down to the tip */
export function bagLine(tip: Vector3, t: number, out: Vector3) {
  const back = -0.55 * tip.length();
  const u = 1 - t;
  return out.set(tip.x * t * t, tip.y * t * t, 2 * u * t * back + tip.z * t * t);
}
/** how wide the bag is at t (1 at the rim, 0 at its rounded tip) */
export const bagWidth = (t: number) => Math.pow(Math.max(0, 1 - Math.pow(t, 2.6)), 0.55);

/** the wire is coated in green vinyl; the grip is molded plastic, with ridges and a loop to hang it by */
const COAT = 0x1d7a55, GRIP = 0x15564a;
function frame(r: number, len: number) {
  const m = new GearMesher(), top = r * RIM_RATIO, grip = Math.min(1.1, len * 0.45), end = top + len, Y = v3(0, 1, 0);
  const rim: Vector3[] = [];
  for (let i = 0; i <= 72; i++) rim.push(rimPoint((i / 72 + 0.25) * TAU, r, new Vector3()));
  rim[72].copy(rim[0]);
  m.plastic(0.65).tube(rim, 0.016, 10, COAT);
  // both ends of the wire run on up the handle, twisted round each other
  const turns = len * 3.2, steps = Math.ceil(turns * 12);
  for (const s of [0, Math.PI]) {
    const wire = [v3(s ? -0.05 : 0.05, top - 0.004, 0), v3(s ? -0.03 : 0.03, top + 0.03, 0)];
    for (let i = 0; i <= steps; i++) {
      const k = i / steps, a = s + k * turns * TAU;
      wire.push(v3(Math.cos(a) * 0.016, top + 0.07 + (len - grip * 0.5 - 0.07) * k, Math.sin(a) * 0.016));
    }
    m.plastic(0.65).tube(wire, 0.0165, 8, COAT);
  }
  const g = end - grip, ridges: [number, number][] = [[0, 0], [0.034, 0], [0.046, 0.03]];
  for (let i = 0; i < 9; i++) {
    const y = 0.12 + i * ((grip - 0.24) / 9), h = (grip - 0.24) / 9;
    ridges.push([0.052, y], [0.052, y + h * 0.55], [0.046, y + h * 0.65], [0.046, y + h * 0.92]);
  }
  ridges.push([0.05, grip - 0.08], [0.036, grip], [0, grip]);
  m.plastic(0.35).lathe(v3(0, g, 0), Y, ridges, 24, GRIP, 0.006);
  const loop: Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = -Math.PI / 2 + (i / 24) * TAU;
    loop.push(v3(Math.cos(a) * 0.055, end + 0.04 + Math.sin(a) * 0.07, 0));
  }
  loop[24].copy(loop[0]);
  m.plastic(0.65).tube(loop, 0.013, 8, COAT);
  return m.build();
}

export class NetModel {
  readonly root = new Group();
  private readonly pos: Float32Array;
  private readonly bag = new BufferGeometry();
  private readonly solidGeo: BufferGeometry;
  private readonly strands = new LineBasicMaterial({ color: 0x1c7a58, transparent: true, opacity: 0.8 });
  private readonly skin = new MeshStandardMaterial({ color: 0x58c99a, transparent: true, opacity: 0.24, side: DoubleSide, depthWrite: false, roughness: 0.9 });
  private readonly lineGeo = new BufferGeometry();

  /** `r`: the rim's half width; `len`: the handle's length */
  constructor(readonly r: number, len: number) {
    this.solidGeo = frame(r, len);
    this.root.add(new Mesh(this.solidGeo, gearMat));
    this.pos = new Float32Array((RINGS + 1) * AROUND * 3);
    const attr = new BufferAttribute(this.pos, 3);
    const tri: number[] = [], line: number[] = [];
    for (let i = 0; i <= RINGS; i++) {
      for (let j = 0; j < AROUND; j++) {
        const a = i * AROUND + j, b = i * AROUND + ((j + 1) % AROUND);
        if (i < RINGS) {
          tri.push(a, b, a + AROUND, b, b + AROUND, a + AROUND);
          line.push(a, a + AROUND);
        }
        if (i > 0) line.push(a, b);
      }
    }
    this.bag.setAttribute("position", attr).setIndex(tri);
    this.lineGeo.setAttribute("position", attr).setIndex(line);
    const skin = new Mesh(this.bag, this.skin), strands = new LineSegments(this.lineGeo, this.strands);
    // (the bag changes shape every frame: skip culling by its first bounds; drawn before the water's surface)
    skin.frustumCulled = strands.frustumCulled = false;
    skin.renderOrder = strands.renderOrder = 1;
    this.root.add(skin, strands);
    this.shapeBag(new Vector3(0, -r * 0.7, -r * 1.3));
  }

  /** lay the bag out so its tip is at `tip` (local) */
  shapeBag(tip: Vector3) {
    const c = new Vector3();
    let k = 0;
    for (let i = 0; i <= RINGS; i++) {
      const t = i / RINGS, w = bagWidth(t);
      bagLine(tip, t, c);
      for (let j = 0; j < AROUND; j++) {
        rimPoint((j / AROUND) * Math.PI * 2, this.r, _p);
        this.pos[k++] = c.x + _p.x * w;
        this.pos[k++] = c.y + _p.y * w;
        this.pos[k++] = c.z;
      }
    }
    this.bag.attributes.position.needsUpdate = true;
    this.bag.computeVertexNormals();
  }

  dispose() {
    this.root.removeFromParent();
    this.solidGeo.dispose();
    this.bag.dispose();
    this.lineGeo.dispose();
    this.strands.dispose();
    this.skin.dispose();
  }
}
