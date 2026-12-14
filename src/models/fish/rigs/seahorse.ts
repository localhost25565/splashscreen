// Seahorse (Hippocampus), after photos: an upright, laterally flattened body built from bony rings, a horse-like head
// set at a right angle on an arched neck, a long tube snout, a knobbly crown (coronet), a round pot belly in front
// and a long tail curling forward into a grasping coil. It swims upright, pushed by a fast-fluttering dorsal fin on
// its back and steered by two tiny fins behind the eyes; the body barely bends.
//
// One loft runs from the snout tip to the tail tip through the head, neck, belly and tail (no joints, closed at both
// ends). The fins are thin membranes on their own pivots, so they can flutter.
import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group, MathUtils, Matrix4, Mesh, MeshStandardMaterial, DoubleSide, Vector3 } from "three";
import { SPECIES, seedSex } from "#config";
import { blob, combine, valueNoise, type V3 } from "#models/critters/kit";
import type { FishModel } from "..";
import { fin, tmpColor, type P2 } from "#models/fish/kit";
import { idleUniforms, rigModel } from "./kit";

const sm = MathUtils.smoothstep;

interface Look { body: number; ring: number; belly: number; fleck: number; fin: number }
const LOOKS: Record<string, Look> = {
  yellow: { body: 0xf0bc2c, ring: 0xb98614, belly: 0xf8dc70, fleck: 0x6a4a14, fin: 0xf6e2a0 },
  black: { body: 0x2e2a26, ring: 0x171412, belly: 0x4a443c, fleck: 0xb8b0a0, fin: 0x8a847a },
  red: { body: 0xd8462c, ring: 0x9a2a18, belly: 0xf08a5a, fleck: 0xf8e0c0, fin: 0xf4b090 },
};

/** the spine, snout tip → tail tip, in the side plane (x = 0): y up, z forward */
const SPINE: V3[] = [
  [0, 0.355, 0.255], [0, 0.365, 0.185], [0, 0.37, 0.115], [0, 0.36, 0.05], [0, 0.31, -0.005], [0, 0.23, -0.005],
  [0, 0.13, 0.04], [0, 0.03, 0.05], [0, -0.06, 0.02], [0, -0.14, -0.03], [0, -0.22, -0.045], [0, -0.285, -0.02],
  [0, -0.305, 0.03], [0, -0.28, 0.07], [0, -0.24, 0.072], [0, -0.222, 0.045],
];

/** half-depth (in the side plane) along the loft: snout, head, neck, pot belly, then the tail tapering away */
function depthAt(u: number) {
  const k = [[0, 0.017], [0.11, 0.02], [0.17, 0.05], [0.25, 0.05], [0.31, 0.04], [0.42, 0.07], [0.5, 0.07], [0.6, 0.045], [0.75, 0.028], [1, 0.009]];
  let i = 1;
  while (i < k.length - 1 && u > k[i][0]) i++;
  const f = sm(u, k[i - 1][0], k[i][0]);
  return MathUtils.lerp(k[i - 1][1], k[i][1], f);
}
/** half-width (across the body): a little flattened, except the round snout */
const widthAt = (u: number) => depthAt(u) * MathUtils.lerp(1, 0.68, sm(u, 0.1, 0.2));

/**
 * A closed loft along the spine with an elliptical cross-section (width across, depth in the side plane), rounded to a
 * point at both ends. `paint(u, ang, p, out)`: u along the spine, ang around (0 = the animal's front / belly side).
 */
function loft(paint: (u: number, ang: number, p: Vector3, out: Color) => void, rings = 140, sides = 40) {
  const curve = new CatmullRomCurve3(SPINE.map((p) => new Vector3(...p)));
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const P = new Vector3(), T = new Vector3(), N = new Vector3(), X = new Vector3(1, 0, 0), q = new Vector3(), c = new Color();
  for (let i = 0; i <= rings; i++) {
    const u = i / rings;
    curve.getPointAt(u, P);
    curve.getTangentAt(u, T);
    N.crossVectors(X, T).normalize(); // in the side plane, square to the spine
    // ease both ends to a point, like a hemisphere
    const e = Math.min(1, Math.sqrt(Math.min(u, 1 - u) / 0.015));
    const w = widthAt(u) * e, d = depthAt(u) * e;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      q.copy(P).addScaledVector(X, Math.sin(a) * w).addScaledVector(N, Math.cos(a) * d);
      pos.push(q.x, q.y, q.z);
      paint(u, a, q, c);
      col.push(c.r, c.g, c.b);
    }
  }
  // split each quad along the diagonal whose corners match in color best, so freckles and grooves paint as soft
  // shapes rather than saw-toothed ones (see alignDiagonals in ../kit)
  const d2 = (p: number, q: number) => (col[p * 3] - col[q * 3]) ** 2 + (col[p * 3 + 1] - col[q * 3 + 1]) ** 2 + (col[p * 3 + 2] - col[q * 3 + 2]) ** 2;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + ((j + 1) % sides);
      if (d2(a, b + sides) + 1e-6 < d2(b, a + sides)) idx.push(a, a + sides, b + sides, a, b + sides, b);
      else idx.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geo: g, curve };
}

export function buildSeahorse(seed?: number, variant?: string): FishModel {
  const look = LOOKS[variant ?? "yellow"] ?? LOOKS.yellow;
  const sd = (seed ?? 0) % 997;
  const def = SPECIES.seahorse;
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 });
  const finMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, transparent: true, opacity: 0.5, side: DoubleSide, depthWrite: false });
  const root = new Group();
  const body = new Group();
  root.add(body);

  // ---- the body: bony rings (dark grooves), a paler belly, freckles; a dark mouth at the snout's tip
  const { geo, curve } = loft((u, ang, p, o) => {
    o.setHex(look.body);
    const front = Math.cos(ang); // 1 on the belly / throat side
    o.lerp(tmpColor.setHex(look.belly), sm(front, 0.2, 0.9) * sm(u, 0.3, 0.42) * (1 - sm(u, 0.55, 0.62)) * 0.7);
    // ring grooves: closer together down the tail
    const n = u < 0.3 ? 0 : 34 + 40 * sm(u, 0.55, 1);
    const groove = n ? 1 - sm(Math.abs(Math.sin(u * n * Math.PI)), 0.0, 0.35) : 0;
    o.lerp(tmpColor.setHex(look.ring), groove * 0.55);
    // little freckles: the peaks of smooth noise, so each one is a small soft dot (hash cells painted square ones)
    o.lerp(tmpColor.setHex(look.fleck), sm(valueNoise(p.x * 45, p.y * 45, p.z * 45, sd), 0.72, 0.82) * 0.6);
    o.lerp(tmpColor.setHex(0x1a1210), 1 - sm(u, 0.004, 0.012)); // the mouth
  });
  const parts: BufferGeometry[] = [geo];

  // ---- the head: the back of the skull swelling out behind the eyes, the knobbly crown, the eyes
  const head = curve.getPointAt(0.2);
  parts.push(blob([0, head.y + 0.005, head.z - 0.035], [0.034, 0.046, 0.05], look.body, [0.3, 0, 0], [10, 8]));
  parts.push(blob([0, head.y + 0.045, head.z - 0.045], [0.013, 0.022, 0.016], look.ring, [0.4, 0, 0], [7, 6]));
  for (const [dy, dz] of [[0.064, -0.04], [0.058, -0.06], [0.06, -0.025]]) parts.push(blob([0, head.y + dy, head.z + dz], [0.008, 0.012, 0.008], look.ring, [0, 0, 0], [6, 5]));
  // gill-cover cheek bumps and the eyes, on both sides
  for (const s of [1, -1]) {
    parts.push(blob([s * 0.022, head.y - 0.01, head.z - 0.02], [0.018, 0.024, 0.024], look.body, [0, 0, 0], [8, 6]));
    parts.push(blob([s * 0.03, head.y + 0.012, head.z + 0.012], [0.014, 0.016, 0.016], 0x101014, [0, 0, 0], [9, 7]));
    parts.push(blob([s * 0.042, head.y + 0.018, head.z + 0.017], [0.004, 0.004, 0.004], 0xffffff, [0, 0, 0], [5, 4]));
  }
  body.add(new Mesh(combine(parts), mat));

  // ---- a male's brood pouch: a smooth bulge on the front of the trunk below the belly, a little full always and
  // swelling round while he carries young (uGravid). It sits half buried in the body so it never floats free.
  const male = seedSex(seed ?? 0) === "m";
  let pouch: Group | null = null;
  if (male) {
    const pu = 0.58, at = curve.getPointAt(pu), tan = curve.getTangentAt(pu);
    // (down the trunk the spine runs tail-ward, so the side plane normal points back: flip it to the front)
    const front = new Vector3().crossVectors(tan, new Vector3(1, 0, 0)).normalize();
    pouch = new Group();
    pouch.position.copy(at).addScaledVector(front, depthAt(pu) * 0.42);
    // local y along the spine, local z out of the front
    pouch.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(tan, front), tan, front));
    const d = depthAt(pu), w = widthAt(pu);
    pouch.add(new Mesh(blob([0, 0, 0], [w * 0.78, d * 1.45, d * 0.9], (_x, _y, z, o) => {
      // pale on the front where it stretches, the body color where it melts into the trunk
      o.setHex(look.body).lerp(tmpColor.setHex(look.belly), 0.75 * sm(z, -0.2, 0.7));
    }, [0, 0, 0], [18, 14]), mat));
    body.add(pouch);
  }

  // ---- fins: the dorsal on the back over the belly, and a tiny pectoral behind each eye, each on its own pivot
  const finGeo = (outline: P2[], c0: number, c1: number) => {
    const g = fin([0, 0], outline, c0, c1, 24);
    for (const k of ["aAlpha", "aMem"]) g.deleteAttribute(k);
    return g;
  };
  const back = curve.getPointAt(0.47);
  const dorsal = new Group();
  dorsal.position.set(0, back.y, back.z - depthAt(0.47) * 0.85);
  dorsal.add(new Mesh(finGeo([[0.05, 0.01], [0.05, -0.04], [0.0, -0.065], [-0.05, -0.045], [-0.055, 0.01]], look.body, look.fin), finMat));
  body.add(dorsal);
  const pecs: Group[] = [];
  for (const s of [1, -1]) {
    const g = new Group();
    g.position.set(s * 0.024, head.y - 0.02, head.z - 0.05);
    g.rotation.y = s * 0.6;
    g.add(new Mesh(finGeo([[0.015, 0.004], [0.016, -0.022], [-0.004, -0.03], [-0.016, -0.012], [-0.012, 0.004]], look.fin, 0xffffff), finMat));
    body.add(g);
    pecs.push(g);
  }

  // ---- animation: the dorsal fin a blur of flutter while it moves, a slow ripple at rest; a gentle bob
  let t = Math.random() * 10;
  const animate = (dt: number, move: number) => {
    t += dt;
    const sick = uniforms.uClamp.value, keen = uniforms.uFlare.value;
    const rate = (6 + 30 * Math.min(1, move) + 6 * keen) * (1 - 0.7 * sick);
    dorsal.rotation.y = Math.sin(t * rate) * (0.25 + 0.3 * Math.min(1, move)) * (1 - 0.6 * sick);
    for (let i = 0; i < pecs.length; i++) pecs[i].rotation.z = (i ? -1 : 1) * Math.sin(t * rate * 0.8 + i) * 0.4 * (1 - 0.6 * sick);
    // the head nods a little as it hunts; drawn in and hunched when unwell
    body.rotation.x = Math.sin(t * 0.9) * 0.04 + 0.12 * sick;
    if (pouch) {
      // the pouch fills out forward and down as the young grow (they rock it gently as he breathes)
      const g = uniforms.uGravid!.value;
      const s = 1 + g * (0.75 + 0.03 * Math.sin(t * 2.1));
      pouch.scale.set(1 + g * 0.3, 1 + g * 0.3, s);
    }
  };

  const uniforms = { ...idleUniforms(), uGravid: { value: 0 } };
  return rigModel(def, seed, { root, body, material: mat, uniforms, animate }, { length: 0.4, total: 0.45, noseZ: 0.3, radius: 0.32, up: 0.43, down: 0.32 });
}
