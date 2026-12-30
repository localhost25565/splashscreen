// Eggs: a clutch as laid by each kind of egg layer, built from little smooth balls (instanced, so a clutch is one or
// two draw calls); what is in them is worked out per pixel (scene/eggSkin.ts). Laid out in the clutch's own frame: +y
// points out of the surface the eggs stick to. Fish eggs are drawn about twice as big as in life, so that you can see the
// young grow in them; the big ones (axolotl, snail, turtle) are their real size.
//   scatter  loose eggs caught among plant leaves (tetras, barbs, goldfish, axolotls, frogs)
//   clutch   a mystery snail's packed, grape-like clutch on the glass above the water
//   single   an assassin snail's few lone capsules, or a nerite's scattered white dots
//   nest     a betta's raft of bubbles at the surface, with tiny eggs tucked under it
//   patch    a neat oval of eggs in rows on a cleaned spot (angelfish, cichlids, clownfish, damsels, blennies)
//   turtle   a few big, white, leathery eggs on dry land
import { Color, Group, InstancedMesh, Matrix4, Quaternion, SphereGeometry, Vector3 } from "three";
import type { EggDef, EggInside } from "#config";
import { rng } from "#models/geo";
import { bubbleMaterial, eggMaterial, type EggMaterial } from "#scene/eggSkin";

/** one shared, smooth egg (and bubble) */
const EGG = new SphereGeometry(1, 20, 14);
const BUBBLE = new SphereGeometry(1, 16, 11);

const _m = new Matrix4();
const _q = new Quaternion();
const _p = new Vector3();
const _s = new Vector3();
const UP = new Vector3(0, 1, 0);

export interface EggLayout {
  /** egg centers and radii (x, y, z, r) and a stretch along y (elongated eggs) */
  eggs: [number, number, number, number, number][];
  /** bubbles of a nest (x, y, z, r) */
  bubbles: [number, number, number, number][];
}

/** what a species' eggs are like close up */
export function eggInside(e: EggDef): EggInside {
  return e.inside ?? (e.look === "clutch" ? "chalk" : e.look === "turtle" ? "leather" : e.look === "single" ? (e.dud ? "hard" : "snail") : "fish");
}

/** Where each egg goes, for `n` eggs of a species; `seed` makes a clutch the same after a reload. */
export function eggLayout(def: EggDef, n: number, seed: number): EggLayout {
  const { look } = def, r = rng(seed);
  const eggs: EggLayout["eggs"] = [];
  const bubbles: EggLayout["bubbles"] = [];
  const around = (rx: number, ry: number, rz: number): [number, number, number] => {
    // a random point inside an ellipsoid
    for (;;) {
      const x = r() * 2 - 1, y = r() * 2 - 1, z = r() * 2 - 1;
      if (x * x + y * y + z * z <= 1) return [x * rx, y * ry, z * rz];
    }
  };
  if (look === "scatter") {
    // loose and sticky: each egg on its own or stuck to the next, spread through the leaves
    const size = def.r ?? 0.0125;
    for (let i = 0; i < n; i++) {
      const rr = size * (0.92 + r() * 0.16);
      let at = around(0.16, 0.12, 0.16);
      if (i % 3 && eggs.length) {
        // stuck to the one before it
        const [x, y, z, r0] = eggs[eggs.length - 1], [dx, dy, dz] = around(1, 1, 1), l = Math.hypot(dx, dy, dz) || 1, d = (rr + r0) * 0.96;
        at = [x + (dx / l) * d, y + (dy / l) * d, z + (dz / l) * d];
      }
      // (none inside another)
      for (let k = 0; k < 12 && eggs.some(([x, y, z, q]) => Math.hypot(x - at[0], y - at[1], z - at[2]) < (rr + q) * 0.9); k++) at = around(0.18, 0.13, 0.18);
      eggs.push([at[0], at[1], at[2], rr, 1]);
    }
  } else if (look === "clutch") {
    // packed tight, like a bunch of grapes stuck flat to the glass: they press on one another until each has its place
    const at: [number, number, number, number][] = [];
    for (let i = 0; i < n; i++) at.push([...around(0.085, 0.03, 0.055), 0.0165 + r() * 0.002]);
    for (let k = 0; k < 40; k++)
      for (let i = 0; i < n; i++) {
        const a = at[i];
        // drawn together, and back against the glass
        a[0] *= 0.985; a[1] = Math.max(a[3] * 0.75, a[1] * 0.97); a[2] *= 0.98;
        for (let j = 0; j < i; j++) {
          const b = at[j], dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2], d = Math.hypot(dx, dy, dz) || 1e-4, over = ((a[3] + b[3]) * 0.93 - d) / 2;
          if (over <= 0) continue;
          for (const [c, v] of [dx, dy, dz].entries()) { a[c] += (v / d) * over; b[c] -= (v / d) * over; }
        }
      }
    for (const [x, y, z, rr] of at) eggs.push([x, Math.max(rr * 0.7, y), z, rr, 1]);
  } else if (look === "single") {
    // lone capsules, well apart
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = 0.05 + r() * 0.12;
      // (a nerite's: hard oval domes, a millimeter and a half long)
      if (def.dud) eggs.push([Math.cos(a) * d, 0.003, Math.sin(a) * d, 0.0085 + r() * 0.002, 1.35]);
      else eggs.push([Math.cos(a) * d, 0.0105, Math.sin(a) * d, 0.0135, 1]);
    }
  } else if (look === "nest") {
    // a raft of bubbles hanging under the surface (+y is down into the water here), the eggs tucked in among them
    // (he blows them one by one: a few millimeters each, side by side, a second layer in the middle)
    const bn = 90;
    for (let i = 0; i < bn; i++) {
      const br = 0.013 + r() * r() * 0.02;
      for (let k = 0; k < 10; k++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.2, up = i > 55 ? 0.03 : 0;
        const x = Math.cos(a) * d * (up ? 0.6 : 1), z = Math.sin(a) * d * (up ? 0.5 : 0.8), y = br * 0.55 + up;
        if (k < 9 && bubbles.some(([bx, by, bz, q]) => Math.hypot(bx - x, by - y, bz - z) < (br + q) * 0.82)) continue;
        bubbles.push([x, y, z, br]);
        break;
      }
    }
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.13;
      eggs.push([Math.cos(a) * d, 0.028 + r() * 0.028, Math.sin(a) * d * 0.8, 0.0095, 1]);
    }
  } else if (look === "patch") {
    // rows, side by side, in an oval
    // (glued on by one end, tall eggs lean a little, all with the flow)
    const size = def.r ?? 0.0125, step = size * 2.25, tall = def.tall ?? 1;
    const cols = Math.ceil(Math.sqrt(n * 1.8));
    let i = 0;
    for (let row = 0; i < n && row < 40; row++) {
      for (let c = 0; c < cols && i < n; c++) {
        const x = (c - (cols - 1) / 2) * step + (row % 2) * step * 0.5;
        const z = (row - Math.sqrt(n / 1.8) / 2) * step * 0.87;
        if ((x / (cols * step * 0.55)) ** 2 + (z / (Math.sqrt(n / 1.8) * step * 0.6)) ** 2 > 1.2) continue;
        eggs.push([x + (r() - 0.5) * 0.004, size * tall * 0.88, z + (r() - 0.5) * 0.004, size, 1]);
        i++;
      }
    }
  } else {
    // turtle eggs: big (2.6 cm long), white and oblong, lying in a little group
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n)) * Math.PI * 2 + r(), d = n > 1 ? 0.14 : 0;
      eggs.push([Math.cos(a) * d, 0.076, Math.sin(a) * d, 0.076, 1.7]);
    }
  }
  return { eggs, bubbles };
}

/** A clutch's model: the eggs (and a nest's bubbles), turned so +y points along `normal`. */
export interface EggModel {
  root: Group;
  eggs: InstancedMesh;
  bubbles: InstancedMesh | null;
  material: EggMaterial;
  layout: EggLayout;
}

/** Clear eggs are drawn from the farthest to the nearest, or the ones behind would be missing. Re-ordered as the view moves. */
function farthestFirst(mesh: InstancedMesh, at: Matrix4[]) {
  const order = at.map((_, i) => i), far = new Float32Array(at.length), eye = new Vector3(), last = new Vector3(NaN, 0, 0);
  let shown = -1;
  mesh.onBeforeRender = (_r, _s, camera) => {
    mesh.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
    if (shown === mesh.count && eye.distanceToSquared(last) < 1e-4 * eye.lengthSq()) return;
    last.copy(eye);
    shown = mesh.count;
    at.forEach((m, i) => (far[i] = i < shown ? eye.distanceToSquared(_p.setFromMatrixPosition(m)) : -1)); // (eaten ones go last)
    order.sort((a, b) => far[b] - far[a]);
    order.forEach((i, k) => mesh.setMatrixAt(k, at[i]));
    mesh.instanceMatrix.needsUpdate = true;
  };
}

export function buildEggs(def: EggDef, n: number, seed: number, normal: Vector3): EggModel {
  const { look } = def, inside = eggInside(def), layout = eggLayout(def, n, seed), tall = def.tall ?? 1;
  const root = new Group();
  root.quaternion.setFromUnitVectors(UP, normal);
  const material = eggMaterial(inside, new Color(def.color), tall !== 1);
  const eggs = new InstancedMesh(EGG, material, layout.eggs.length);
  const at = layout.eggs.map(([x, y, z, rr, st], i) => {
    _q.identity();
    if (st !== 1) _q.setFromAxisAngle(UP, (i * 2.3) % Math.PI);
    else if (tall !== 1) _q.setFromUnitVectors(UP, _s.set(0.16 + 0.05 * Math.sin(i * 1.7), 1, 0.05 * Math.sin(i * 2.9)).normalize());
    return new Matrix4().compose(_p.set(x, y, z), _q, _s.set(rr, rr * (def.dud ? 0.6 : look === "single" ? 0.85 : tall), rr * st));
  });
  at.forEach((m, i) => eggs.setMatrixAt(i, m));
  if (material.transparent) {
    farthestFirst(eggs, at);
    eggs.renderOrder = 1.6; // (after the water behind them, before the surface)
  } else eggs.castShadow = eggs.receiveShadow = true;
  root.add(eggs);
  let bubbles: InstancedMesh | null = null;
  if (layout.bubbles.length) {
    bubbles = new InstancedMesh(BUBBLE, bubbleMaterial(), layout.bubbles.length);
    bubbles.renderOrder = 1.7;
    layout.bubbles.forEach(([x, y, z, rr], i) => {
      // squashed a little where they press together
      _m.compose(_p.set(x, y, z), _q.identity(), _s.set(rr, rr * 0.8, rr));
      bubbles!.setMatrixAt(i, _m);
    });
    root.add(bubbles);
  }
  return { root, eggs, bubbles, material, layout };
}

/** Show `left` eggs (eaten ones vanish) and how far along the young inside are, 0..1; `fade` below 1 fades them out. */
export function showEggs(m: EggModel, left: number, t: number, fade = 1) {
  m.eggs.count = Math.max(0, Math.min(left, m.layout.eggs.length));
  m.material.userData.t.value = t;
  m.material.userData.fade.value = fade;
  if (fade < 1) m.material.transparent = true;
  if (m.bubbles) (m.bubbles.material as EggMaterial).userData.fade.value = fade;
}

export function disposeEggs(m: EggModel) {
  m.root.removeFromParent();
  m.material.dispose();
  m.eggs.dispose();
  if (m.bubbles) {
    (m.bubbles.material as EggMaterial).dispose();
    m.bubbles.dispose();
  }
}
