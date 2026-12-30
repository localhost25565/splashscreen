// The pebbles, beads, chips and crumbs themselves: real little solids standing on the bed and piled against the glass,
// so gravel doesn't look like a picture of gravel. One instanced draw call for each kind. Sand is too fine to model: it
// stays as the bed's own grain (substrateSkin.ts).
import { BufferAttribute, Color, Group, IcosahedronGeometry, InstancedMesh, MeshStandardMaterial, Object3D, type Mesh } from "three";
import { MATERIALS, floorHeight, glassFloor, groundTop, type Material } from "./ground";
import { layerDef } from "./look";
import { SHARE_ATTRIBUTES } from "./substrateSkin";

/** step: from one piece to the next; flat: how squashed; rough: lumps on it */
const KINDS: Partial<Record<Material, { step: number; flat: number; rough: number; detail: number; shine: number }>> = {
  river: { step: 0.15, flat: 0.6, rough: 0, detail: 1, shine: 0.55 },
  neon: { step: 0.095, flat: 1, rough: 0, detail: 1, shine: 0.12 },
  volcanic: { step: 0.095, flat: 0.8, rough: 0.4, detail: 1, shine: 0.95 },
  gravel: { step: 0.085, flat: 0.7, rough: 0.35, detail: 0, shine: 0.75 },
  aqua: { step: 0.08, flat: 0.9, rough: 0, detail: 1, shine: 1 },
  soil: { step: 0.075, flat: 0.85, rough: 0.4, detail: 0, shine: 1 },
};
/** most pieces of one kind (on a bigger floor they are a little bigger and further apart) */
const MAX = 7000;

const rand = (a: number, b: number, c: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** an instanced mesh of one kind's pieces, room for `max` */
function pieceMesh(k: NonNullable<(typeof KINDS)[Material]>, max: number) {
  const geo = new IcosahedronGeometry(1, k.detail), p = geo.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    // (the same lump for every copy of a corner, so it stays closed)
    const f = 1 + (rand(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50), Math.round(p.getZ(i) * 50)) - 0.5) * k.rough * 2;
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
  }
  if (k.rough) geo.computeVertexNormals();
  return new InstancedMesh(geo, new MeshStandardMaterial({ roughness: k.shine }), max);
}

/** the colors one kind's pieces come in, and the one `seed` gets */
function pieceColor(m: Material, seed: number, out: Color) {
  const d = layerDef(m), tones = m === "neon" || m === "river" ? d.speck! : [d.a, d.b, ...(d.speck ?? [d.accent])];
  return out.setHex(tones[Math.floor(rand(seed, 13, 14) * tones.length)]).multiplyScalar(0.8 + 0.35 * rand(seed, 15, 16));
}

/** the pieces lying on a small heap of `m` (the pictures in the Shop), `height(x, z)` its surface; null for sand, which
 *  is too fine to model */
export function heapPieces(m: Material, radius: number, height: (x: number, z: number) => number): InstancedMesh | null {
  const k = KINDS[m];
  if (!k) return null;
  const s = k.step, n = Math.ceil(radius / s), mesh = pieceMesh(k, (2 * n + 1) ** 2);
  const dummy = new Object3D(), color = new Color();
  let count = 0;
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const seed = (i + n) * 131 + j + n;
      const x = (i + (rand(i, j, 1) - 0.5) * 0.8) * s, z = (j + (rand(j, i, 2) - 0.5) * 0.8) * s;
      // (a ragged foot: the last ring only here and there)
      if (Math.hypot(x, z) > radius * (0.94 + 0.14 * rand(seed, 3, 4))) continue;
      const r = s * (0.5 + 0.22 * rand(seed, 1, 2)), long = 0.85 + 0.35 * rand(seed, 11, 12);
      dummy.position.set(x, height(x, z) + s * 0.12, z);
      dummy.rotation.set((rand(seed, 5, 6) - 0.5) * 0.8, rand(seed, 7, 8) * 6.3, (rand(seed, 9, 10) - 0.5) * 0.8);
      dummy.scale.set(r * long, r * k.flat, r / long);
      dummy.updateMatrix();
      mesh.setMatrixAt(count, dummy.matrix);
      mesh.setColorAt(count, pieceColor(m, seed, color));
      count++;
    }
  mesh.count = count;
  return mesh;
}

export function createPieces() {
  const group = new Group();
  const dummy = new Object3D(), color = new Color();
  const meshes = new Map<Material, InstancedMesh>();
  for (const m of MATERIALS) {
    const k = KINDS[m];
    if (!k) continue;
    const mesh = pieceMesh(k, MAX);
    mesh.count = 0;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.raycast = () => {}; // (the brush and taps go to the bed)
    meshes.set(m, mesh);
    group.add(mesh);
  }

  /** `bed` is the tank's starting material; `sides` are the bed's cut edges behind the glass */
  function update(bed: number, floor: Mesh, sides: Mesh[]) {
    const counts = new Map<Material, number>();
    floor.geometry.computeBoundingBox();
    const box = floor.geometry.boundingBox!, round = sides.length === 1;
    const radius = (box.max.x - box.min.x) / 2, area = (box.max.x - box.min.x) * (box.max.z - box.min.z);
    const step = (m: Material) => Math.max(KINDS[m]!.step, Math.sqrt(area / (MAX * 0.8)));

    function put(m: Material, x: number, y: number, z: number, seed: number, turn: number, depth: number) {
      const mesh = meshes.get(m)!, n = counts.get(m) ?? 0;
      if (n >= MAX) return;
      const k = KINDS[m]!;
      const r = step(m) * (0.5 + 0.22 * rand(seed, 1, 2));
      dummy.position.set(x, y, z);
      // (on top they tumble; against the glass they lie flat to it)
      if (depth < 1) dummy.rotation.set(0, turn, rand(seed, 3, 4) * 6.3);
      else dummy.rotation.set((rand(seed, 5, 6) - 0.5) * 0.8, rand(seed, 7, 8) * 6.3, (rand(seed, 9, 10) - 0.5) * 0.8);
      const long = 0.85 + 0.35 * rand(seed, 11, 12);
      if (depth < 1) dummy.scale.set(r * long, r / long, r * depth);
      else dummy.scale.set(r * long, r * k.flat, r / long);
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
      mesh.setColorAt(n, pieceColor(m, seed, color));
      counts.set(m, n + 1);
    }

    // over the top: each kind on its own jittered grid, thinning out where it meets another
    for (const m of meshes.keys()) {
      const index = MATERIALS.indexOf(m), s = step(m);
      // (only what has been laid somewhere: looking over the floor for each kind would slow sculpting)
      const laid = floor.geometry.getAttribute(SHARE_ATTRIBUTES[Math.floor(index / 3)]);
      let any = false;
      for (let i = 0; i < laid.count && !any; i++) any = laid.getComponent(i, index % 3) > 0;
      if (!any) continue;
      for (let i = 0; box.min.x + i * s < box.max.x; i++)
        for (let j = 0; box.min.z + j * s < box.max.z; j++) {
          const seed = i * 131 + j + index * 7717;
          const x = box.min.x + (i + 0.5 + (rand(i, j, index) - 0.5) * 0.8) * s, z = box.min.z + (j + 0.5 + (rand(j, i, index) - 0.5) * 0.8) * s;
          if (x > box.max.x - s * 0.5 || z > box.max.z - s * 0.5 || (round && Math.hypot(x, z) > radius - s * 0.5)) continue;
          let share = 0;
          for (const [top, w] of groundTop(x, z)) if ((top < 0 ? bed : top) === index) share += w;
          if (share <= 0 || rand(seed, 17, 18) > share) continue;
          const y = floorHeight(x, z);
          if (y < glassFloor() + 0.06) continue; // (bare glass)
          put(m, x, y + s * 0.12, z, seed, 0, 1);
        }
    }

    // down the cut edges: rows of them in each layer of its own material, at the same places however it is shaped
    sides.forEach((side, sideAt) => {
      side.updateMatrix();
      const pos = side.geometry.getAttribute("position"), mat = side.geometry.getAttribute("aMat");
      const a = new Object3D().position, b = a.clone(), lowA = a.clone(), lowB = a.clone(), at = a.clone();
      let along = 0;
      const rows = MATERIALS.length + 1;
      for (let q = 0, col = 0; q < pos.count; q += rows * 6, col++) {
        const next: number[] = [];
        let width = 0;
        for (let l = 0; l < rows; l++) {
          // (a layer's quad: foot left, foot right, top left, top left, foot right, top right)
          const v = q + l * 6, index = mat.getX(v) < 0 ? bed : mat.getX(v), m = MATERIALS[index];
          lowA.fromBufferAttribute(pos, v).applyMatrix4(side.matrix);
          lowB.fromBufferAttribute(pos, v + 1).applyMatrix4(side.matrix);
          a.fromBufferAttribute(pos, v + 2).applyMatrix4(side.matrix);
          b.fromBufferAttribute(pos, v + 5).applyMatrix4(side.matrix);
          width = Math.hypot(lowB.x - lowA.x, lowB.z - lowA.z);
          if (!meshes.has(m) || Math.max(a.y - lowA.y, b.y - lowB.y) < 0.02) continue;
          const s = step(m), turn = Math.atan2(-(lowB.z - lowA.z), lowB.x - lowA.x);
          for (let i = Math.ceil(along / s); i * s < along + width; i++) {
            const u = (i * s - along) / width;
            const low = lowA.y + (lowB.y - lowA.y) * u, high = a.y + (b.y - a.y) * u;
            for (let j = Math.floor((low - glassFloor()) / (s * 0.85)); ; j++) {
              const seed = i * 977 + j * 31 + sideAt * 7 + index * 7717;
              const y = glassFloor() + (j + 0.5 + (i % 2) * 0.4 + (rand(seed, 19, 20) - 0.5) * 0.5) * s * 0.85;
              if (y > high) break;
              if (y < low || y < glassFloor() + 0.04) continue;
              const k = (y - low) / Math.max(0.01, high - low);
              at.copy(lowA).lerp(lowB, u).lerp(a.clone().lerp(b, u), k);
              put(m, at.x, y, at.z, seed, turn, 0.35);
            }
          }
          next.push(l);
        }
        along += width;
      }
    });

    for (const [m, mesh] of meshes) {
      mesh.count = counts.get(m) ?? 0;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  return { group, update };
}
