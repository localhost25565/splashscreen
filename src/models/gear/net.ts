// The aquarium net you steer with the Net tool: a wire rim on a long coated handle, and a soft mesh bag that trails
// behind it. The bag is one closed-ended surface whose vertices are laid out again every frame (shapeBag), drawn twice:
// as fine strands (lines) and as a faint skin, so it reads as netting without any texture.
// Local axes: the rim lies in the XY plane around the origin, the handle runs up +Y, the opening faces +Z.
import {
  BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, DoubleSide, Group, LineBasicMaterial, LineSegments, Mesh,
  MeshStandardMaterial, SphereGeometry, TubeGeometry, Vector3,
} from "three";
import { lerpHex, merge, paint, solid } from "#models/geo";
import { decorMat } from "#scene/materials";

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

function frame(r: number, len: number) {
  const pts: Vector3[] = [];
  for (let i = 0; i < 40; i++) pts.push(rimPoint((i / 40) * Math.PI * 2, r, new Vector3()));
  const rim = new TubeGeometry(new CatmullRomCurve3(pts, true), 80, 0.022, 8, true);
  const top = r * RIM_RATIO;
  const grip = Math.min(1.5, len * 0.5);
  const rod = new CapsuleGeometry(0.03, len, 6, 12).translate(0, top + len / 2, 0);
  const handle = new CapsuleGeometry(0.06, grip, 8, 16).translate(0, top + len - grip / 2, 0);
  const green = (_x: number, y: number, _z: number, o: Parameters<typeof lerpHex>[3]) => lerpHex(0x1f8a63, 0x46c08a, (y - top) / len, o);
  return merge([
    solid(rim, 0x2c9c72),
    paint(rod, green, true),
    paint(handle, (_x, y, _z, o) => lerpHex(0x17695a, 0x2aa287, (y - (top + len - grip)) / grip, o), true),
    // the ferrule that joins the rod to the rim (it swallows both)
    paint(new SphereGeometry(0.058, 14, 10).scale(1.5, 1, 0.9).translate(0, top, 0), (_x, _y, _z, o) => o.setHex(0x17695a), true),
  ]);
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
    this.root.add(new Mesh(this.solidGeo, decorMat));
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
