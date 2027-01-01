// The pebbles, beads, chips and crumbs themselves: real little solids standing on the bed and piled against the glass,
// so gravel doesn't look like a picture of gravel. One instanced draw call for each kind. Sand is too fine to model: it
// stays as the bed's own grain (substrateSkin.ts).
import { bowlRadius } from "#config";
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, MeshStandardMaterial, Object3D, Vector3, type Mesh } from "three";
import { MATERIALS, floorHeight, glassFloor, groundTop, type Material } from "./ground";
import { layerDef } from "./look";
import { SHARE_ATTRIBUTES } from "./substrateSkin";
import { natural, NOISE } from "./surfaceDetail";

/** step: from one piece to the next; flat: how squashed; rough: lumps on it; worn: how round its corners look, and clear: how
 *  much light gets through it, on High */
const KINDS: Partial<Record<Material, { step: number; flat: number; rough: number; detail: number; shine: number; worn: number; clear: number }>> = {
  river: { step: 0.15, flat: 0.6, rough: 0, detail: 1, shine: 0.55, worn: 0.9, clear: 0.06 },
  neon: { step: 0.095, flat: 1, rough: 0, detail: 1, shine: 0.12, worn: 1, clear: 0.3 },
  volcanic: { step: 0.095, flat: 0.8, rough: 0.4, detail: 1, shine: 0.95, worn: 0.35, clear: 0 },
  gravel: { step: 0.085, flat: 0.7, rough: 0.35, detail: 0, shine: 0.75, worn: 0.72, clear: 0.12 },
  aqua: { step: 0.08, flat: 0.9, rough: 0, detail: 1, shine: 1, worn: 0.8, clear: 0 },
  soil: { step: 0.075, flat: 0.85, rough: 0.4, detail: 0, shine: 1, worn: 0.4, clear: 0 },
};
/** most pieces of one kind (on a bigger floor they are a little bigger and further apart) */
const MAX = 7000;

const rand = (a: number, b: number, c: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** What a piece looks like up close on High: tumbled round at its corners, mottled, a little light
 *  coming through it. (The plain look and Low keep the plain solids.) `round` 0..1: how worn it is */
function pieceSkin(mat: MeshStandardMaterial, round: number, clear: number) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNatural = natural;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPiece, vPieceOut;\nvarying float vPieceId;")
      .replace("#include <project_vertex>", `#include <project_vertex>
vPiece = position;
#ifdef USE_INSTANCING
  vPieceId = fract(dot(instanceMatrix[3].xyz, vec3(12.7, 31.1, 7.3)));
  vPieceOut = normalMatrix * (mat3(instanceMatrix) * position / vec3(dot(instanceMatrix[0], instanceMatrix[0]), dot(instanceMatrix[1], instanceMatrix[1]), dot(instanceMatrix[2], instanceMatrix[2])));
#else
  vPieceId = 0.0;
  vPieceOut = normalMatrix * position;
#endif`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uNatural;\nvarying vec3 vPiece, vPieceOut;\nvarying float vPieceId;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
float pcRough = roughness;
vec3 pcOut = vec3(0.0);
if (uNatural > 0.01) {
  vec3 p = vPiece * 1.6 + vPieceId * 57.0;
  float px = length(fwidth(vPiece)), near = 1.0 - smoothstep(0.12, 0.4, px);
  vec4 cloud = sdNoise(p), grain = sdNoise(p * 6.0);
  // clouds and bands of other minerals, and a fine grain
  vec3 c = diffuseColor.rgb * (0.72 + 0.5 * cloud.x) * (1.0 + 0.55 * (grain.x - 0.5) * near);
  float band = smoothstep(0.62, 0.8, sdNoise(vec3(p.y * 2.6 + cloud.x * 1.5, vPieceId * 9.0, 2.0)).x) * step(0.45, vPieceId);
  c = mix(c, c * 0.45 + vec3(0.16, 0.145, 0.12), band * 0.55);
  diffuseColor.rgb = mix(diffuseColor.rgb, c, uNatural);
  pcOut = cloud.yzw * 0.05 + grain.yzw * 0.09 * near;
  pcRough = mix(roughness, clamp(roughness * (0.62 + 0.5 * cloud.x), 0.1, 1.0), uNatural);
}`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = pcRough;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
if (uNatural > 0.01) normal = normalize(mix(normal, normalize(vPieceOut), ${round.toFixed(2)} * uNatural) - mat3(viewMatrix) * pcOut * uNatural);`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
reflectedLight.directDiffuse += uNatural * ${clear.toFixed(2)} * saturate(0.5 - 0.5 * dot(normal, directionalLights[0].direction)) * directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb * vec3(1.15, 0.95, 0.7);
#endif`);
  };
  mat.customProgramCacheKey = () => `piece${round}/${clear}`;
  return mat;
}

/** the same lump with its corners worn off: every edge is bent once, outward, and every corner pulled in */
function wornShape(geo: BufferGeometry) {
  const p = geo.getAttribute("position"), out: number[] = [];
  const corner = (i: number) => new Vector3().fromBufferAttribute(p, i);
  const edge = (a: Vector3, b: Vector3) => {
    const m = a.clone().add(b).multiplyScalar(0.5), l = m.length();
    return m.multiplyScalar((l + 0.55 * ((a.length() + b.length()) / 2 - l)) / l);
  };
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)], [ab, bc, ca] = [edge(a, b), edge(b, c), edge(c, a)];
    for (const v of [a, b, c]) v.multiplyScalar(0.9);
    for (const v of [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca]) out.push(v.x, v.y, v.z);
  }
  const worn = new BufferGeometry();
  worn.setAttribute("position", new Float32BufferAttribute(out, 3));
  worn.computeVertexNormals();
  return worn;
}

/** an instanced mesh of one kind's pieces, room for `max` */
function pieceMesh(k: NonNullable<(typeof KINDS)[Material]>, max: number) {
  const geo = new IcosahedronGeometry(1, k.detail), p = geo.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    // (the same lump for every copy of a corner, so it stays closed)
    const f = 1 + (rand(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50), Math.round(p.getZ(i) * 50)) - 0.5) * k.rough * 2;
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
  }
  if (k.rough) geo.computeVertexNormals();
  return new InstancedMesh(geo, pieceSkin(new MeshStandardMaterial({ roughness: k.shine }), k.worn, k.clear), max);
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

  /** gravel and soil with their corners worn off (High, config/finish.ts), or as plain solids */
  const shapes = [...meshes].filter(([m]) => !KINDS[m]!.detail).map(([, mesh]) => ({ mesh, plain: mesh.geometry, worn: null as BufferGeometry | null }));
  function wear(on: boolean) {
    for (const s of shapes) {
      s.mesh.geometry = on ? (s.worn ??= wornShape(s.plain)) : s.plain;
      if (on) continue;
      s.worn?.dispose();
      s.worn = null;
    }
  }

  /** round places without pieces on top (x, z and radius, one after another), and the pieces lifted from them */
  let cleared: readonly number[] = [];
  const lifted = new Map<InstancedMesh, { i: number; was: number[] }[]>(), tops = new Map<InstancedMesh, number>();
  function clear(spots: readonly number[]) {
    for (const [mesh, list] of lifted) {
      for (const { i, was } of list) mesh.instanceMatrix.array.set(was, i * 16);
      if (list.length) mesh.instanceMatrix.needsUpdate = true;
    }
    lifted.clear();
    cleared = spots;
    if (!spots.length) return;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < spots.length; k += 3) {
      x0 = Math.min(x0, spots[k] - spots[k + 2]);
      x1 = Math.max(x1, spots[k] + spots[k + 2]);
      z0 = Math.min(z0, spots[k + 1] - spots[k + 2]);
      z1 = Math.max(z1, spots[k + 1] + spots[k + 2]);
    }
    for (const mesh of meshes.values()) {
      const at = mesh.instanceMatrix.array as Float32Array, list: { i: number; was: number[] }[] = [];
      for (let i = 0; i < (tops.get(mesh) ?? 0); i++) {
        const o = i * 16, x = at[o + 12], z = at[o + 14];
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
        for (let k = 0; k < spots.length; k += 3) {
          if (Math.hypot(x - spots[k], z - spots[k + 1]) > spots[k + 2]) continue;
          list.push({ i, was: Array.from(at.subarray(o, o + 16)) });
          at.fill(0, o, o + 12);
          break;
        }
      }
      if (!list.length) continue;
      lifted.set(mesh, list);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** `bed` is the tank's starting material; `sides` are the bed's cut edges behind the glass */
  function update(bed: number, floor: Mesh, sides: Mesh[]) {
    const counts = new Map<Material, number>();
    floor.geometry.computeBoundingBox();
    const box = floor.geometry.boundingBox!, round = sides.length === 1;
    const radius = (box.max.x - box.min.x) / 2, area = (box.max.x - box.min.x) * (box.max.z - box.min.z);
    const step = (m: Material) => Math.max(KINDS[m]!.step, Math.sqrt(area / (MAX * 0.8)));

    function put(m: Material, x: number, y: number, z: number, seed: number, turn: number, depth: number, lean = 0) {
      const mesh = meshes.get(m)!, n = counts.get(m) ?? 0;
      if (n >= MAX) return;
      const k = KINDS[m]!;
      const r = step(m) * (0.5 + 0.22 * rand(seed, 1, 2));
      dummy.position.set(x, y, z);
      // (on top they tumble; against the glass they lie flat to it)
      if (depth < 1) dummy.rotation.set(lean, turn, rand(seed, 3, 4) * 6.3, "YXZ");
      else dummy.rotation.set((rand(seed, 5, 6) - 0.5) * 0.8, rand(seed, 7, 8) * 6.3, (rand(seed, 9, 10) - 0.5) * 0.8, "XYZ");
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
          if (round && Math.hypot(x, z) > bowlRadius(y) - s * 0.5) continue; // (the ground is lower here, and the bowl narrower)
          put(m, x, y + s * 0.12, z, seed, 0, 1);
        }
    }

    for (const [m, mesh] of meshes) tops.set(mesh, counts.get(m) ?? 0);

    // down the cut edges: rows of them in each layer of its own material, at the same places however it is shaped
    sides.forEach((side, sideAt) => {
      side.updateMatrix();
      const pos = side.geometry.getAttribute("position"), mat = side.geometry.getAttribute("aMat");
      const a = new Object3D().position, b = a.clone(), lowA = a.clone(), lowB = a.clone(), at = a.clone();
      const columns: number[] = side.geometry.userData.columns;
      let along = 0;
      for (let c = 0; c + 1 < columns.length; c++) {
        // (as wide as its widest quad: the bowl's columns widen with the glass)
        let width = 0;
        for (let v = columns[c]; v < columns[c + 1]; v += 6) for (const k of [0, 2]) {
          a.fromBufferAttribute(pos, v + k).applyMatrix4(side.matrix);
          b.fromBufferAttribute(pos, v + (k ? 5 : 1)).applyMatrix4(side.matrix);
          width = Math.max(width, Math.hypot(b.x - a.x, b.z - a.z));
        }
        for (let v = columns[c]; v < columns[c + 1]; v += 6) {
          // (a quad: foot left, foot right, top left, top left, foot right, top right)
          const index = mat.getX(v) < 0 ? bed : mat.getX(v), m = MATERIALS[index];
          lowA.fromBufferAttribute(pos, v).applyMatrix4(side.matrix);
          lowB.fromBufferAttribute(pos, v + 1).applyMatrix4(side.matrix);
          a.fromBufferAttribute(pos, v + 2).applyMatrix4(side.matrix);
          b.fromBufferAttribute(pos, v + 5).applyMatrix4(side.matrix);
          if (!meshes.has(m) || Math.max(a.y - lowA.y, b.y - lowB.y) < 0.02) continue;
          const s = step(m), turn = Math.atan2(-(lowB.z - lowA.z), lowB.x - lowA.x);
          // (the bowl's glass leans out below its middle and back in above it)
          const lean = round ? Math.atan2(Math.hypot(a.x, a.z) - Math.hypot(lowA.x, lowA.z), Math.max(0.01, a.y - lowA.y)) : 0;
          for (let i = Math.ceil(along / s); i * s < along + width; i++) {
            const u = (i * s - along) / width;
            const low = lowA.y + (lowB.y - lowA.y) * u, high = a.y + (b.y - a.y) * u;
            for (let j = Math.floor((low - glassFloor()) / (s * 0.85)) - 1; ; j++) {
              const seed = i * 977 + j * 31 + sideAt * 7 + index * 7717;
              const y = glassFloor() + (j + 0.5 + (i % 2) * 0.4 + (rand(seed, 19, 20) - 0.5) * 0.5) * s * 0.85;
              if (y > high + s) break; // (they are jittered: a later one may still lie lower)
              if (y > high || y < low || y < glassFloor() + 0.04) continue;
              const k = (y - low) / Math.max(0.01, high - low);
              at.copy(lowA).lerp(lowB, u).lerp(a.clone().lerp(b, u), k);
              put(m, at.x, y, at.z, seed, turn, 0.35, lean);
            }
          }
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
    lifted.clear(); // (they have all been laid anew)
    clear(cleared);
  }

  return { group, update, wear, clear };
}
