// Java Fern: a creeping rhizome lying on the gravel, held by dark hairy roots, with long lance-shaped leaves rising
// from it on short stalks. Each leaf has a wavy edge, a raised midrib and faint slanting side veins; the youngest is
// small and pale at the growing end of the rhizome.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CubicBezierCurve3, Curve, TubeGeometry, Vector3 } from "three";
import { lerpHex, merge, rng } from "#models/geo";

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** A round tube along `curve` with radius(u) and color(u, point) set along it, smooth-shaded. */
function taper(curve: Curve<Vector3>, segs: number, radial: number, radius: (u: number) => number, color: (u: number, p: Vector3, out: Color) => void) {
  const g = new TubeGeometry(curve, segs, 1, radial, false);
  const pos = g.getAttribute("position") as BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const center = v(0, 0, 0), p = v(0, 0, 0), c = new Color();
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    curve.getPointAt(u, center);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      p.fromBufferAttribute(pos, k).sub(center).multiplyScalar(radius(u)).add(center);
      pos.setXYZ(k, p.x, p.y, p.z);
      color(u, p, c);
      col.set([c.r, c.g, c.b], k * 3);
    }
  }
  g.setAttribute("color", new BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  return g.toNonIndexed();
}

/** where the columns of vertices sit across a blade: -1 and 1 are its edges, 0 the midrib */
const ACROSS = [-1, -0.62, -0.24, 0, 0.24, 0.62, 1];
const ROWS = 22;
/** how far along its midline the stalk ends and the blade starts */
const STALK = 0.08;

interface Leaf {
  /** where it sits along the rhizome, 0..1 */
  at: number;
  /** the way it leans (0 = +x, π/2 = +z) */
  lean: number;
  height: number;
  reach: number;
  /** half the blade's widest width */
  width: number;
  /** how far the blade turns about its own midline, so it doesn't vanish edge-on */
  twist: number;
  young?: boolean;
}

/** One frond from `base`: the stalk and midrib (a tapering tube) and the blade on both sides of it. */
function frond(base: Vector3, leaf: Leaf, phase: number): BufferGeometry[] {
  const { lean, height, reach, width, twist, young } = leaf;
  const out = v(Math.cos(lean), 0, Math.sin(lean));
  const point = (d: number, y: number) => base.clone().addScaledVector(out, d * reach).add(v(0, y * height, 0));
  const curve = new CubicBezierCurve3(base, point(0.28, 0.4), point(0.5, 0.98), point(1, 0.83));
  const across = v(0, 1, 0).cross(out).normalize();

  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const t = v(0, 0, 0), back = v(0, 0, 0), side = v(0, 0, 0), face = v(0, 0, 0), p = v(0, 0, 0), c = new Color(), tint = new Color();
  const n = ACROSS.length;
  for (let i = 0; i <= ROWS; i++) {
    const a = i / ROWS; // 0 at the foot of the blade, 1 at its tip
    const u = STALK + a * (1 - STALK);
    const mid = curve.getPointAt(u);
    curve.getTangentAt(u, t);
    back.crossVectors(across, t).normalize();
    const turn = twist * (0.4 + 0.6 * a);
    side.copy(across).multiplyScalar(Math.cos(turn)).addScaledVector(back, Math.sin(turn));
    face.crossVectors(t, side).normalize(); // out of the upper face
    // lance-shaped: narrow at the foot, widest before halfway, drawn out to a point
    const half = (width / 0.86) * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(a, 0.75))), 0.9) * (1 - 0.3 * a);
    for (const s of ACROSS) {
      const wave = Math.sin(a * height * 11 + phase + (s > 0 ? 1.9 : 0)) * width * 0.55 * s * s * Math.sin(Math.PI * a);
      p.copy(mid).addScaledVector(side, s * half).addScaledVector(face, half * 0.34 * Math.abs(s) ** 1.5 + wave);
      pos.push(p.x, p.y, p.z);
      lerpHex(young ? 0x5c9a30 : 0x23601d, young ? 0xb2e05e : 0x57a832, 0.15 + a * 0.85, c);
      // side veins slant forward from the midrib to the edge
      const vein = Math.sin((a * height - Math.abs(s) * half * 1.5) * 20 + phase);
      if (s !== 0) c.multiplyScalar(1 - 0.28 * Math.max(0, vein));
      c.lerp(tint.setHex(0x8fcf4a), 0.35 * s ** 4); // the thin edge lets the light through
      col.push(c.r, c.g, c.b);
    }
    if (i < ROWS) {
      for (let j = 0; j + 1 < n; j++) {
        const q = i * n + j;
        idx.push(q, q + 1, q + n, q + 1, q + n + 1, q + n);
      }
    }
  }
  const blade = new BufferGeometry();
  blade.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  blade.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  blade.setIndex(idx);
  blade.computeVertexNormals();

  const thick = 0.014 + width * 0.09;
  const olive = new Color(0x53682a);
  const rib = taper(curve, 12, 4, (u) => (u > 0.96 ? 0.002 : thick * (1 - u) + 0.004), (u, _p, o) => {
    // the stalk leaves the rhizome in the rhizome's own olive, then darkens into the midrib
    lerpHex(young ? 0x5c8a2c : 0x325517, young ? 0x9cc84c : 0x3f6b1e, u, o);
    o.lerp(olive, Math.max(0, 1 - u / 0.16));
  });
  return [blade.toNonIndexed(), rib];
}

export function javaFern(): BufferGeometry {
  const r = rng(7);
  const parts: BufferGeometry[] = [];

  // ---- the rhizome: a knobbly green-brown stem creeping over the gravel, rounded off at both ends
  const spine = new CatmullRomCurve3([v(-0.3, 0.08, 0.04), v(-0.11, 0.11, -0.05), v(0.1, 0.09, 0.05), v(0.3, 0.11, -0.02)]);
  parts.push(
    taper(
      spine, 30, 10,
      (u) => 0.075 * Math.sqrt(Math.max(0, 1 - Math.abs(2 * u - 1) ** 6)) * (1 + 0.08 * Math.sin(u * 30)),
      (u, p, o) => {
        lerpHex(0x3f4a1c, 0x67782c, u, o);
        if (Math.sin(p.x * 83 + p.y * 61) * Math.sin(p.z * 97 + p.x * 31) > 0.3) o.multiplyScalar(0.55); // brown scales
      },
    ),
  );

  // ---- roots: fine dark hairs curling off its sides down into the gravel
  for (let i = 0; i < 24; i++) {
    const from = spine.getPointAt(0.04 + (i / 23) * 0.92);
    const a = (i % 2 ? 1 : -1) * (Math.PI / 2) + (r() - 0.5) * 2.2;
    const len = 0.09 + r() * 0.1;
    const step = (d: number, turn: number, y: number) => v(from.x + Math.cos(a + turn) * d, y, from.z + Math.sin(a + turn) * d);
    const bend = (r() - 0.5) * 1.1;
    const root = new CatmullRomCurve3([from, step(len * 0.65, 0, from.y - 0.02 + r() * 0.04), step(len, bend * 0.5, 0.035), step(len * 1.15, bend, -0.04)]);
    parts.push(taper(root, 4, 3, (u) => 0.01 - 0.008 * u, (u, _p, o) => lerpHex(0x2b1d10, 0x624826, u, o)));
  }

  // ---- leaves, tallest in the middle of the clump, each leaning its own way
  const leaves: Leaf[] = [
    { at: 0.3, lean: 3.3, height: 2.45, reach: 0.6, width: 0.15, twist: 0.9 },
    { at: 0.5, lean: 1.65, height: 2.75, reach: 0.28, width: 0.155, twist: -0.25 },
    { at: 0.68, lean: 5.95, height: 2.3, reach: 0.64, width: 0.145, twist: -0.9 },
    { at: 0.42, lean: 4.55, height: 2.1, reach: 0.56, width: 0.15, twist: 0.3 },
    { at: 0.14, lean: 2.75, height: 1.6, reach: 0.62, width: 0.14, twist: -0.8 },
    { at: 0.8, lean: 0.4, height: 1.65, reach: 0.64, width: 0.15, twist: 0.8 },
    { at: 0.6, lean: 1.25, height: 1.35, reach: 0.54, width: 0.125, twist: 0.6 },
    { at: 0.24, lean: 4.1, height: 1.5, reach: 0.5, width: 0.115, twist: -0.5 },
    { at: 0.88, lean: 5.2, height: 1.05, reach: 0.48, width: 0.105, twist: -0.6 },
    { at: 0.09, lean: 2.2, height: 0.95, reach: 0.46, width: 0.1, twist: 0.5 },
    { at: 0.95, lean: 0.9, height: 0.65, reach: 0.17, width: 0.062, twist: 0.4, young: true },
  ];
  for (const leaf of leaves) {
    const base = spine.getPointAt(leaf.at);
    base.y += 0.02; // the stalk starts inside the rhizome
    parts.push(...frond(base, leaf, r() * 6));
  }
  return merge(parts);
}
