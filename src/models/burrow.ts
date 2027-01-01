// A crab's burrow in parts, each 1 in radius at the mouth: the opening (a flat disc; its shaft is worked out per pixel in
// scene/burrowSkin.ts), the ring of mud pressed up round it, and the lumps the crab carries out.
import { BufferAttribute, BufferGeometry, CircleGeometry, IcosahedronGeometry } from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { valueNoise } from "./critters/kit";

export const buildHole = (): BufferGeometry => new CircleGeometry(1.25, 48).rotateX(-Math.PI / 2);

/** lumpy and uneven, steep inside and sloping off outside; higher toward the heap (+Z) */
export function buildRing(): BufferGeometry {
  const N = 96, pos: number[] = [], idx: number[] = [];
  // how far out, how high, and how rough each ring of points is
  const shape: [number, number, number][] = [[0.9, -0.3, 0.3], [0.95, -0.02, 0.5], [1.04, 0.16, 1], [1.2, 0.25, 1], [1.4, 0.2, 1], [1.62, 0.1, 1], [1.85, 0.02, 0.6], [2.1, -0.3, 0]];
  shape.forEach(([r, h, rough], j) => {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
      const big = valueNoise(x * 1.7 + 3, z * 1.7, 5) - 0.5, lump = valueNoise(x * r * 4.2, z * r * 4.2, 9) - 0.5, grit = valueNoise(x * r * 9, z * r * 9, 2) - 0.5;
      const out = r + (big * 0.22 + lump * 0.16) * (j < 2 ? 0.3 : 1), tall = h * (0.8 + 0.35 * z + big * 0.9) + rough * (lump * 0.26 + grit * 0.1);
      pos.push(x * out, tall, z * out);
      if (!j) continue;
      const b = (j - 1) * N, c = j * N, n = (i + 1) % N;
      idx.push(b + i, c + i, b + n, b + n, c + i, c + n);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** a handful of mud squeezed round, with dents where the legs held it */
export function buildLump(): BufferGeometry {
  const ball = new IcosahedronGeometry(1, 5);
  ball.deleteAttribute("uv");
  ball.deleteAttribute("normal");
  const g = mergeVertices(ball, 1e-4), p = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.62 + 0.42 * valueNoise(x * 1.5 + 4, y * 1.5, z * 1.5) + 0.34 * valueNoise(x * 3.4, y * 3.4 + 7, z * 3.4) + 0.16 * valueNoise(x * 7.5 + 2, y * 7.5, z * 7.5);
    p.setXYZ(i, x * k, y * k * 0.92, z * k);
  }
  g.computeVertexNormals();
  return g;
}
