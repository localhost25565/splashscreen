// Fish food, as plain shapes that scene/crumbSkin.ts bends into the real thing: a sheet that is snapped, creased and
// curled into a flake, a ball that is pressed into a rough pellet, and a pinch of newly hatched brine shrimp. Each piece
// is bent by its own number, so no two flakes or pellets are alike.
import { BufferAttribute, BufferGeometry, SphereGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "./geo";

/** a flat sheet, 1 in radius, facing +y: fine enough to crease */
function sheet(rings = 7, segs = 30): BufferGeometry {
  const pos: number[] = [0, 0, 0], idx: number[] = [];
  for (let r = 1; r <= rings; r++)
    for (let k = 0; k < segs; k++) {
      const a = ((k + (r % 2) * 0.5) / segs) * Math.PI * 2, d = r / rings;
      pos.push(Math.cos(a) * d, 0, Math.sin(a) * d);
    }
  const at = (r: number, k: number) => 1 + (r - 1) * segs + ((k + segs) % segs);
  for (let k = 0; k < segs; k++) {
    idx.push(0, at(1, k + 1), at(1, k));
    for (let r = 1; r < rings; r++) {
      // (every other ring is turned half a step)
      const o = r % 2;
      idx.push(at(r, k), at(r, k + 1), at(r + 1, k + o), at(r, k + 1), at(r + 1, k + 1 + o), at(r + 1, k + o));
    }
  }
  const g = new BufferGeometry(), up = new Float32Array(pos.length);
  for (let i = 1; i < up.length; i += 3) up[i] = 1;
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new BufferAttribute(up, 3));
  g.setIndex(idx);
  return g;
}

/** what a brine shrimp's vertices belong to (`aPart`; see crumbSkin.ts) */
export const BUG = { BODY: 0, OAR_LEFT: -1, OAR_RIGHT: 1, EYE: 2 } as const;

/**
 * A few newly hatched brine shrimp, a millimeter long each: a pear-shaped body, a red eye and the two long feelers they row
 * with. Each is modeled at the origin, facing +z; `aBug` says where in the pinch it swims, `aPart` which part of
 * which one it is.
 */
function nauplii(count = 5): BufferGeometry {
  const r = rng(77), parts: BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, y = r() * 2 - 1, d = 0.3 + 0.7 * r(), k = Math.sqrt(1 - y * y) * d;
    const at = [Math.cos(a) * k, y * d * 0.7, Math.sin(a) * k];
    const add = (g: BufferGeometry, part: number) => {
      const n = g.getAttribute("position").count;
      const bug = new Float32Array(n * 3), of = new Float32Array(n * 2);
      for (let v = 0; v < n; v++) {
        bug.set(at, v * 3);
        of.set([part, (i + 0.5) / count], v * 2);
      }
      g.setAttribute("aBug", new BufferAttribute(bug, 3));
      g.setAttribute("aPart", new BufferAttribute(of, 2));
      g.deleteAttribute("uv");
      parts.push(g);
    };
    const body = new SphereGeometry(1, 8, 7).rotateX(Math.PI / 2), p = body.getAttribute("position") as BufferAttribute;
    for (let v = 0; v < p.count; v++) {
      // round and blunt in front, drawn out to a tail behind
      const z = p.getZ(v), w = 0.052 * (1 - 0.42 * Math.max(0, -z));
      p.setXYZ(v, p.getX(v) * w, p.getY(v) * w, z * 0.1 - 0.02);
    }
    body.computeVertexNormals();
    add(body, BUG.BODY);
    add(new SphereGeometry(0.017, 6, 4).translate(0, 0.036, 0.062), BUG.EYE);
    for (const s of [-1, 1]) {
      // a feeler: a thin three-sided spike, bent back at the elbow
      const g = new BufferGeometry(), pts = [[0.035, 0.045, 0.013], [0.11, 0.06, 0.009], [0.17, 0.02, 0.001]];
      const pos: number[] = [], nor: number[] = [], idx: number[] = [];
      pts.forEach(([x, z, w]) => {
        for (let k = 0; k < 3; k++) {
          const b = (k / 3) * Math.PI * 2;
          pos.push(s * x, Math.cos(b) * w, z + Math.sin(b) * w);
          nor.push(0, Math.cos(b), Math.sin(b));
        }
      });
      for (let j = 0; j < 2; j++)
        for (let k = 0; k < 3; k++) {
          const u = j * 3 + k, v = j * 3 + ((k + 1) % 3);
          idx.push(u, v, u + 3, v, v + 3, u + 3);
        }
      g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
      g.setIndex(idx);
      add(g, s);
    }
  }
  return mergeGeometries(parts, false)!;
}

export const FOOD = {
  flake: sheet(),
  /** pressed into a short, rough cylinder in the shader */
  pellet: new SphereGeometry(1, 24, 18).deleteAttribute("uv"),
  brine: nauplii(),
};
