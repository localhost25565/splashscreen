// The ants, their brood and their food, built in code. An ant is 1 long from its jaws to the tip of its gaster, its head
// toward +x, standing on y = 0. `aLeg` says how a vertex moves when it walks (as for the cleanup crew, models/crew.ts):
// its step's phase, and how far it swings. The fine surface is drawn per pixel (scene/antSkin.ts).
import { Color, Float32BufferAttribute, MathUtils, SphereGeometry, Vector3, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Mesher, path } from "./scape/mesher";

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

function legged(g: BufferGeometry, phase = 0, root?: Vector3, reach = 1, much = 1) {
  const p = g.getAttribute("position"), out = new Float32Array(p.count * 2), at = new Vector3();
  for (let i = 0; i < p.count; i++) {
    out[i * 2] = phase;
    out[i * 2 + 1] = root ? MathUtils.clamp(at.fromBufferAttribute(p, i).distanceTo(root) / reach, 0, 1) * much : 0;
  }
  g.setAttribute("aLeg", new Float32BufferAttribute(out, 2));
  return g;
}

/** a rounded body part: an ellipsoid with radii (rx, ry, rz), colored by where on it a point is (-1..1 each way) */
function part(at: Vector3, rx: number, ry: number, rz: number, color: (nx: number, ny: number, nz: number, out: Color) => void, tilt = 0, w = 16, h = 12) {
  const g = new SphereGeometry(1, w, h), p = g.getAttribute("position"), col = new Float32Array(p.count * 3), c = new Color();
  for (let i = 0; i < p.count; i++) {
    color(p.getX(i), p.getY(i), p.getZ(i), c);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.scale(rx, ry, rz).rotateZ(tilt).translate(at.x, at.y, at.z);
  g.computeVertexNormals();
  return legged(g);
}

/** a limb through `pts`, thinning from r0 to r1, closed at both ends (its root sits inside the body) */
function limb(pts: Vector3[], r0: number, r1: number, c: Color, phase: number, much: number, segs = 12) {
  const m = new Mesher(), line = path(pts, segs);
  m.tube(line, 5, (u) => (u === 0 || u === 1 ? 0.001 : MathUtils.lerp(r0, r1, u)), (_u, _a, _n, _p, o) => o.copy(c));
  let long = 0;
  for (let i = 1; i < pts.length; i++) long += pts[i].distanceTo(pts[i - 1]);
  return legged(m.build(), phase, pts[0], long, much);
}

function merge(parts: BufferGeometry[]) {
  for (const g of parts) {
    g.deleteAttribute("aRoot");
    g.deleteAttribute("uv");
  }
  const out = mergeGeometries(parts, false)!;
  for (const g of parts) g.dispose();
  return out;
}

interface Build {
  /** head, trunk and gaster color; legs; the head's own */
  body: number;
  legs: number;
  head: number;
  /** how big the head, the trunk and the gaster are (1: a plain worker's) */
  headK: number;
  trunkK: number;
  gasterK: number;
  /** two nodes at the waist (harvester ants) or one upright scale (garden ants) */
  nodes: 1 | 2;
  queen?: boolean;
}

function ant(b: Build): BufferGeometry {
  const body = new Color(b.body), legs = new Color(b.legs), head = new Color(b.head), dark = new Color(0x0d0807), h = b.headK, t = b.trunkK, gk = b.gasterK;
  const flat = (c: Color) => (_x: number, _y: number, _z: number, o: Color) => void o.copy(c);
  const hx = 0.29, hy = 0.19;
  const parts = [
    // the head, broad at the back, and its jaws
    part(v(hx, hy, 0), 0.125 * h, 0.09 * h, 0.115 * h, (x, _y, _z, o) => void o.copy(head).lerp(dark, MathUtils.smoothstep(x, 0.6, 1) * 0.6), -0.2, 20, 14),
    // the trunk (mesosoma), humped at the front, narrower behind
    part(v(0.1, 0.2, 0), 0.1 * t, 0.075 * t, 0.072 * t, flat(body), 0.05),
    part(v(-0.01, 0.185, 0), 0.085 * t, 0.058 * t, 0.055 * t, flat(body)),
    // the gaster: a drop shape, its plates' hind edges paler
    part(v(-0.31 - (gk - 1) * 0.04, 0.19 + (gk - 1) * 0.03, 0), 0.17 * gk, 0.115 * gk, 0.125 * gk, (x, _y, _z, o) => {
      const band = Math.max(0, 1 - Math.abs(((x + 1) * 2.1) % 1 - 0.5) * 9);
      o.copy(body).lerp(legs, band * 0.45);
    }, 0.08, 24, 16),
  ];
  if (b.nodes === 2) parts.push(part(v(-0.095, 0.185, 0), 0.032, 0.042, 0.032, flat(body)), part(v(-0.145, 0.175, 0), 0.034, 0.038, 0.04, flat(body)));
  else parts.push(part(v(-0.115, 0.195, 0), 0.022, 0.062, 0.042, flat(body), 0.15), limb([v(-0.06, 0.18, 0), v(-0.115, 0.16, 0), v(-0.18, 0.18, 0)], 0.026, 0.026, body, 0, 0));
  if (b.queen) {
    // where her wings came off, and three small eyes on her crown
    for (const s of [-1, 1]) parts.push(part(v(0.07, 0.255, s * 0.055), 0.04, 0.012, 0.016, flat(legs)));
    for (const [x, z] of [[0.3, 0], [0.27, 0.03], [0.27, -0.03]]) parts.push(part(v(x, hy + 0.086 * h, z), 0.012, 0.01, 0.012, flat(dark)));
  }
  for (const s of [-1, 1]) {
    // compound eyes
    parts.push(part(v(hx + 0.015, hy + 0.025 * h, s * 0.1 * h), 0.03, 0.026, 0.02, flat(dark)));
    // jaws, curving in
    const jx = hx + 0.105 * h;
    parts.push(limb([v(jx - 0.02, hy - 0.045, s * 0.055 * h), v(jx + 0.045 * h, hy - 0.06, s * 0.05 * h), v(jx + 0.06 * h, hy - 0.065, s * 0.004)], 0.028 * h, 0.009, head, 0, 0, 8));
    // elbowed antennae: a long first joint up and out, then a feeling end
    const root = v(hx + 0.09 * h, hy + 0.035, s * 0.035);
    parts.push(limb([root, v(hx + 0.08, 0.34, s * 0.17), v(hx + 0.1, 0.355, s * 0.2), v(hx + 0.2, 0.28, s * 0.23), v(hx + 0.3, 0.16, s * 0.2)], 0.014, 0.012, legs, s > 0 ? 0.6 : 3.7, 0.55, 20));
    // six long legs from the trunk, the knees up and the feet spread; they step three and three
    const legAt: [number, number, number, number][] = [[0.14, 0.33, 0.42, 0.22], [0.07, 0.08, 0.06, 0.3], [0.0, -0.26, -0.4, 0.27]];
    legAt.forEach(([x0, knee, foot, out], i) => {
      const phase = (i % 2 === (s > 0 ? 0 : 1) ? 0 : Math.PI);
      parts.push(limb([
        v(x0, 0.165, s * 0.035),
        v((x0 + knee) / 2, 0.25, s * out * 0.62),
        v(knee, 0.2, s * out * 0.82),
        v((knee + foot) / 2, 0.055, s * out),
        v(foot, 0.008, s * (out + 0.05)),
        v(foot + (i === 0 ? 0.06 : -0.05), 0.006, s * (out + 0.09)),
      ], 0.024 * (b.queen ? 1.2 : 1), 0.007, legs, phase, 1, 18));
    });
  }
  return merge(parts);
}

const MESSOR = { body: 0x17100d, legs: 0x35201a, nodes: 2 as const };
const LASIUS = { body: 0x2b211b, legs: 0x4a362a, head: 0x261d18, nodes: 1 as const };

export const ANT_GEO = {
  harvester: {
    worker: ant({ ...MESSOR, head: 0x2a1510, headK: 1, trunkK: 1, gasterK: 1 }),
    major: ant({ ...MESSOR, head: 0x8e1f10, headK: 1.45, trunkK: 1.05, gasterK: 0.92 }),
    queen: ant({ ...MESSOR, head: 0x3a1610, headK: 1.05, trunkK: 1.5, gasterK: 1.35, queen: true }),
  },
  garden: {
    worker: ant({ ...LASIUS, headK: 0.95, trunkK: 1, gasterK: 1 }),
    major: null,
    queen: ant({ ...LASIUS, headK: 0.95, trunkK: 1.5, gasterK: 1.4, queen: true }),
  },
};

/** an ant grub or pupa, a plain oval 1 long (the harvester's pupae are naked and cream, the garden ant's in tan cocoons) */
export const BROOD_GEO = part(v(0, 0.22, 0), 0.5, 0.22, 0.22, (x, _y, _z, o) => void o.setHex(0xffffff).multiplyScalar(1 - 0.12 * Math.max(0, x)), 0, 12, 8);
/** a seed, 1 long: plump, pointed at one end, with a crease */
export const SEED_GEO = (() => {
  const g = part(v(0, 0, 0), 0.5, 0.26, 0.32, (x, y, z, o) => void o.setHex(0xffffff).multiplyScalar(y > 0 && Math.abs(z) < 0.14 ? 0.55 : 1 - 0.2 * Math.abs(x)), 0, 14, 10);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const k = 1 - 0.55 * Math.max(0, p.getX(i) * 2) ** 2;
    p.setXYZ(i, p.getX(i), p.getY(i) * k + 0.22, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
})();
/** a drop of honey, 1 across, sitting on the ground */
export const DROP_GEO = part(v(0, 0.14, 0), 0.5, 0.26, 0.5, (_x, _y, _z, o) => void o.setHex(0xffffff), 0, 20, 12);
/** a grain of dug soil, 1 across */
export const GRAIN_GEO = (() => {
  const g = part(v(0, 0.3, 0), 0.5, 0.4, 0.5, (x, _y, z, o) => void o.setHex(0xffffff).multiplyScalar(0.85 + 0.15 * Math.sin(x * 5 + z * 4)), 0, 7, 5);
  return g;
})();
