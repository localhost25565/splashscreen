// Eggs: a clutch as laid by each kind of egg layer, built from little smooth spheres (instanced, so a clutch is one or
// two draw calls). Laid out in the clutch's own frame: +y points out of the surface the eggs stick to.
//   scatter  loose eggs caught among plant leaves (tetras, barbs, goldfish, axolotls, frogs)
//   clutch   a mystery snail's packed, grape-like clutch on the glass above the water
//   single   an assassin snail's few lone capsules, or a nerite's scattered white dots
//   nest     a betta's raft of bubbles at the surface, with tiny eggs tucked under it
//   patch    a neat oval of eggs in rows on a cleaned spot (angelfish, cichlids, clownfish, damsels, blennies)
//   turtle   a few big, white, leathery eggs on dry land
import { Color, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from "three";
import type { EggLook } from "#config";
import { rng } from "#models/geo";

/** one shared, smooth egg (and bubble) */
const EGG = new SphereGeometry(1, 12, 9);
const BUBBLE = new SphereGeometry(1, 10, 7);

const _m = new Matrix4();
const _q = new Quaternion();
const _p = new Vector3();
const _s = new Vector3();
const _c = new Color();
const UP = new Vector3(0, 1, 0);

export interface EggLayout {
  /** egg centers and radii (x, y, z, r) and a stretch along y (elongated eggs) */
  eggs: [number, number, number, number, number][];
  /** bubbles of a nest (x, y, z, r) */
  bubbles: [number, number, number, number][];
}

/** Where each egg goes, for `n` eggs of a look; `seed` makes a clutch the same after a reload. */
export function eggLayout(look: EggLook, n: number, seed: number): EggLayout {
  const r = rng(seed);
  const eggs: EggLayout["eggs"] = [];
  const bubbles: EggLayout["bubbles"] = [];
  const around = (rx: number, ry: number, rz: number) => {
    // a random point inside an ellipsoid
    for (;;) {
      const x = r() * 2 - 1, y = r() * 2 - 1, z = r() * 2 - 1;
      if (x * x + y * y + z * z <= 1) return [x * rx, y * ry, z * rz];
    }
  };
  if (look === "scatter") {
    // loose and sticky: each egg on its own, a few clumped, spread through the leaves
    for (let i = 0; i < n; i++) {
      const [x, y, z] = around(0.16, 0.12, 0.16);
      eggs.push([x, y, z, 0.014 + r() * 0.004, 1]);
    }
  } else if (look === "clutch") {
    // packed tight, like a bunch of grapes stuck flat to the glass
    for (let i = 0; i < n; i++) {
      const [x, y, z] = around(0.075, 0.035, 0.05);
      eggs.push([x, y + 0.03, z, 0.017 + r() * 0.003, 1]);
    }
  } else if (look === "single") {
    // lone capsules, well apart
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = 0.05 + r() * 0.12;
      eggs.push([Math.cos(a) * d, 0.012, Math.sin(a) * d, 0.016, 0.8]);
    }
  } else if (look === "nest") {
    // a raft of bubbles hanging under the surface (+y is down into the water here), the eggs tucked in among them
    const bn = 34;
    for (let i = 0; i < bn; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.2;
      const br = 0.022 + r() * 0.022;
      bubbles.push([Math.cos(a) * d, br * 0.6 + r() * 0.03, Math.sin(a) * d * 0.8, br]);
    }
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.13;
      eggs.push([Math.cos(a) * d, 0.05 + r() * 0.03, Math.sin(a) * d * 0.8, 0.009, 1]);
    }
  } else if (look === "patch") {
    // rows, side by side, in an oval
    const step = 0.03;
    const cols = Math.ceil(Math.sqrt(n * 1.8));
    let i = 0;
    for (let row = 0; i < n && row < 40; row++) {
      for (let c = 0; c < cols && i < n; c++) {
        const x = (c - (cols - 1) / 2) * step + (row % 2) * step * 0.5;
        const z = (row - Math.sqrt(n / 1.8) / 2) * step * 0.87;
        if ((x / (cols * step * 0.55)) ** 2 + (z / (Math.sqrt(n / 1.8) * step * 0.6)) ** 2 > 1.2) continue;
        eggs.push([x + (r() - 0.5) * 0.004, 0.011, z + (r() - 0.5) * 0.004, 0.013, 1]);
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
  material: MeshStandardMaterial;
  /** the eggs' own color, which `develop` darkens */
  base: Color;
  layout: EggLayout;
}

export function buildEggs(look: EggLook, color: number, n: number, seed: number, normal: Vector3): EggModel {
  const layout = eggLayout(look, n, seed);
  const root = new Group();
  root.quaternion.setFromUnitVectors(UP, normal);
  const turtle = look === "turtle";
  // eggs are a little see-through (the young show through), turtle eggs are chalky
  const material = new MeshStandardMaterial({ color, roughness: turtle ? 0.85 : 0.35, metalness: 0, transparent: !turtle, opacity: turtle ? 1 : 0.88 });
  const eggs = new InstancedMesh(EGG, material, layout.eggs.length);
  layout.eggs.forEach(([x, y, z, rr, st], i) => {
    _q.identity();
    if (st !== 1) _q.setFromAxisAngle(UP, (i * 2.3) % Math.PI);
    _m.compose(_p.set(x, y, z), _q, _s.set(rr, rr * (look === "single" ? 1.25 : 1), rr * st));
    eggs.setMatrixAt(i, _m);
    // each egg a shade lighter or darker than the next
    eggs.setColorAt(i, _c.setScalar(0.88 + ((i * 37) % 11) / 45));
  });
  root.add(eggs);
  let bubbles: InstancedMesh | null = null;
  if (layout.bubbles.length) {
    const bm = new MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false });
    bubbles = new InstancedMesh(BUBBLE, bm, layout.bubbles.length);
    layout.bubbles.forEach(([x, y, z, rr], i) => {
      // squashed a little where they press together
      _m.compose(_p.set(x, y, z), _q.identity(), _s.set(rr, rr * 0.8, rr));
      bubbles!.setMatrixAt(i, _m);
    });
    root.add(bubbles);
  }
  return { root, eggs, bubbles, material, base: new Color(color), layout };
}

/** Show `left` eggs (eaten ones vanish) and how far along they are: they darken as the young inside grow eyes. */
export function showEggs(m: EggModel, left: number, t: number, fade = 1) {
  m.eggs.count = Math.max(0, Math.min(left, m.layout.eggs.length));
  m.material.color.copy(m.base).multiplyScalar(1 - 0.3 * t * t);
  if (m.material.transparent) m.material.opacity = 0.88 * fade;
  else if (fade < 1) {
    m.material.transparent = true;
    m.material.opacity = fade;
  }
  if (m.bubbles) (m.bubbles.material as MeshStandardMaterial).opacity = 0.42 * fade;
}

export function disposeEggs(m: EggModel) {
  m.root.removeFromParent();
  m.material.dispose();
  m.eggs.dispose();
  if (m.bubbles) {
    (m.bubbles.material as MeshStandardMaterial).dispose();
    m.bubbles.dispose();
  }
}
