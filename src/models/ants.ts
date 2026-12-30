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

type Paint = (u: number, side: number, up: number, out: Color) => void;
/** a station of a loft: x, the middle's height, half its width, half its height */
type Ring = [number, number, number, number];

/** a closed body part along x through `rings` (tail to head), eased between them; `blunt`: how square its two ends are */
function loft(rings: Ring[], paint: Paint, o: { n?: number; segs?: number; blunt?: [number, number]; shape?: (u: number, p: Vector3, half: number) => void } = {}) {
  const N = o.n ?? 28, S = o.segs ?? 18, [ba, bb] = o.blunt ?? [2, 2], m = new Mesher(), p = new Vector3(), c = new Color();
  const line = path(rings.map((r) => v(r[0], r[1], 0)), N), girth = path(rings.map((r) => v(r[2], r[3], 0)), N);
  const rows: number[][] = [];
  for (let i = 0; i <= N; i++) {
    // (rings crowd toward both ends, so the caps are round)
    const u = 0.5 - 0.5 * Math.cos((i / N) * Math.PI), f = u * N, k = Math.min(N - 1, Math.floor(f)), t = f - k;
    const mid = line[k].clone().lerp(line[k + 1], t), g = girth[k].clone().lerp(girth[k + 1], t);
    const cap = Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, 1 - 2 * u), ba)), 0.5) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, 2 * u - 1), bb)), 0.5);
    rows.push(Array.from({ length: S }, (_, q) => {
      const a = (q / S) * Math.PI * 2, y = Math.sin(a), z = Math.cos(a);
      p.set(mid.x, mid.y + y * g.y * cap, z * g.x * cap);
      o.shape?.(u, p, g.x);
      paint(u, z, y, c);
      return m.vert(p, c);
    }));
  }
  for (let i = 0; i < N; i++)
    for (let q = 0; q < S; q++) {
      const k = (q + 1) % S;
      m.tri(rows[i][q], rows[i + 1][q], rows[i][k]);
      m.tri(rows[i][k], rows[i + 1][q], rows[i + 1][k]);
    }
  return legged(m.build());
}

/** a fine upright hair */
function hair(at: Vector3, to: Vector3, c: Color) {
  const m = new Mesher();
  m.tube([at, at.clone().lerp(to, 0.5), to], 3, (u) => 0.0032 * (1 - 0.8 * u), (_u, _a, _n, _p, o) => o.copy(c));
  return legged(m.build());
}

interface Build {
  body: number;
  /** thighs and shins, and the paler feet and joints */
  legs: number;
  feet: number;
  head: number;
  /** the head: its length, half its width at the back and at the jaws, half its depth, how deep the notch in its back is */
  skull: { len: number; back: number; front: number; deep: number; notch: number };
  eye: { size: number; at: number };
  /** the trunk, from the waist to the neck */
  trunk: Ring[];
  /** two beads at the waist (harvester ants) or one upright scale (garden ants) */
  nodes: 1 | 2;
  /** the gaster, from its tip to the waist, and how pointed the tip is */
  gaster: Ring[];
  tip: number;
  /** how long the legs are, and how thick the thighs */
  leg: number;
  thigh: number;
  /** where the pairs of legs join, front to back */
  hips: [number, number, number];
  hairs: number;
  queen?: boolean;
}

function ant(b: Build): BufferGeometry {
  const body = new Color(b.body), legs = new Color(b.legs), feet = new Color(b.feet), head = new Color(b.head), dark = new Color(0x080505), pale = new Color(0xb09a78);
  // (a colony is drawn by the hundred, its queen once: she gets more points)
  const d = b.queen ? 1.6 : 1;
  const flat = (c: Color): Paint => (_u, _s, _y, o) => void o.copy(c);
  const neck = b.trunk[b.trunk.length - 1], tail = b.gaster[b.gaster.length - 1], waist = b.trunk[0], sk = b.skull;
  const parts = [
    loft(b.trunk, flat(body), { n: Math.round(20 * d), segs: Math.round(14 * d) }),
    // the gaster: overlapping plates, each with a thin paler hind edge
    loft(b.gaster, (u, _s, _y, o) => {
      const at = [0.2, 0.4, 0.62].reduce((d, e) => Math.min(d, Math.abs(u - e)), 1);
      o.copy(body).lerp(feet, 0.4 * Math.max(0, 1 - at * 40));
    }, { n: Math.round(26 * d), segs: Math.round(16 * d), blunt: [b.tip, 2] }),
  ];
  // the waist, run well into the trunk and the gaster
  const wx = waist[0] + 0.03, tx = tail[0] - 0.03, wy = waist[1] - 0.012, ty = tail[1] - 0.01, at = (k: number) => MathUtils.lerp(wx, tx, k);
  parts.push(limb([v(wx, wy, 0), v(at(0.5), Math.min(wy, ty) - 0.012, 0), v(tx, ty, 0)], 0.017, 0.017, body, 0, 0));
  if (b.nodes === 2) parts.push(part(v(at(0.4), wy + 0.012, 0), 0.024, 0.034, 0.026, (_x, _y, _z, o) => void o.copy(body), 0, 10, 8), part(v(at(0.72), ty + 0.006, 0), 0.026, 0.032, 0.036, (_x, _y, _z, o) => void o.copy(body), 0, 10, 8));
  else parts.push(part(v(at(0.5), wy + 0.022, 0), 0.015, 0.05, 0.036, (_x, _y, _z, o) => void o.copy(body), 0.12));

  // ---- the head hangs from the neck, its face sloping down to the jaws
  const TILT = -0.5, from = v(neck[0] - 0.012, neck[1] + 0.012, 0);
  /** a point on the head (x forward along it, y up from its middle) in the ant's space */
  const on = (x: number, y: number, z: number) => v(x * Math.cos(TILT) - y * Math.sin(TILT), x * Math.sin(TILT) + y * Math.cos(TILT), z).add(from);
  const skull = loft([
    [0, 0, sk.back * 0.86, sk.deep * 0.8],
    [sk.len * 0.3, 0.002, sk.back * 1.0, sk.deep],
    [sk.len * 0.62, 0, MathUtils.lerp(sk.back, sk.front, 0.35), sk.deep * 0.94],
    [sk.len, -0.004, sk.front, sk.deep * 0.62],
  ], (u, _s, _y, o) => void o.copy(head).lerp(dark, 0.45 * MathUtils.smoothstep(u, 0.86, 1)), {
    n: Math.round(22 * d), segs: Math.round(18 * d), blunt: [3.2, 5],
    shape: (u, p, half) => (p.x += sk.notch * Math.max(0, 1 - (p.z / (half * 0.75)) ** 2) * Math.max(0, 1 - u * 3.2)),
  });
  skull.rotateZ(TILT).translate(from.x, from.y, 0);
  parts.push(skull);
  for (const s of [-1, 1]) {
    // compound eyes, set into the sides of the head
    const e = part(v(0, 0, 0), b.eye.size * 1.15, b.eye.size, b.eye.size * 0.6, (_x, _y, _z, o) => void o.copy(dark), 0, 10, 7);
    const ez = MathUtils.lerp(sk.back, sk.front, Math.max(0, b.eye.at - 0.3) * 0.8) * 0.93, ep = on(sk.len * b.eye.at, sk.deep * 0.4, s * ez);
    parts.push(e.rotateX(-s * 0.45).rotateZ(TILT).translate(ep.x, ep.y, ep.z));
    // broad jaws that close on each other
    const jaw = new Mesher(), jl = sk.front * 0.62;
    jaw.tube(path([on(sk.len * 0.84, -sk.deep * 0.2, s * sk.front * 0.6), on(sk.len + jl * 0.3, -sk.deep * 0.28, s * sk.front * 0.58), on(sk.len + jl * 0.75, -sk.deep * 0.36, s * sk.front * 0.34), on(sk.len + jl * 0.95, -sk.deep * 0.4, s * sk.front * 0.08)], 8), 6, (u) => (u === 0 ? 0.001 : sk.front * (0.4 - 0.26 * u * u)), (u, _a, _n, _p, o) => o.copy(head).lerp(dark, 0.3 + 0.5 * u));
    parts.push(legged(jaw.build()));
    // elbowed antennae: one long joint up and out, then a bent whip that thickens a little to its end
    const r0 = on(sk.len * 0.72, sk.deep * 0.72, s * sk.front * 0.42), el = v(r0.x + 0.05, r0.y + 0.1, r0.z + s * 0.14);
    const feel = new Mesher(), whip = [r0, el.clone().lerp(r0, 0.4), el, v(el.x + 0.07, el.y - 0.025, el.z + s * 0.025), v(el.x + 0.15, el.y - 0.1, el.z + s * 0.02), v(el.x + 0.2, el.y - 0.18, el.z - s * 0.005)];
    feel.tube(path(whip, Math.round(15 * d)), 5, (u) => (u === 0 ? 0.001 : u < 0.38 ? 0.0078 : 0.0082 + 0.0036 * u), (u, _a, _n, _p, o) => o.copy(legs).lerp(feet, u * 0.8));
    parts.push(legged(feel.build(), s > 0 ? 0.6 : 3.7, r0, 0.42, 0.55));
    // six legs: a thigh up and out to the knee, a shin down, a long thin foot; they step three and three
    const L = b.leg, reach = [[0.13, 0.25, 0.2], [0.02, -0.02, 0.27], [-0.14, -0.33, 0.24]];
    reach.forEach(([knee, foot, out], i) => {
      const x = b.hips[i], hy = 0.155, root = v(x, hy, s * 0.03), leg = new Mesher();
      const line = path([root, v(x + knee * 0.35 * L, hy + 0.045, s * out * 0.42 * L), v(x + knee * L, hy + 0.09 * L, s * out * 0.85 * L), v(x + (knee * 0.6 + foot * 0.4) * L, hy * 0.72 + 0.02, s * out * 1.06 * L), v(x + foot * L, 0.026, s * out * 1.32 * L), v(x + (foot + Math.sign(foot) * 0.05) * L, 0.008, s * out * 1.5 * L), v(x + (foot + Math.sign(foot) * 0.1) * L, 0.006, s * out * 1.62 * L)], Math.round(17 * d));
      leg.tube(line, 5, (u) => {
        if (u === 0) return 0.001;
        const thigh = Math.exp(-(((u - 0.17) / 0.12) ** 2)), shin = Math.exp(-(((u - 0.5) / 0.11) ** 2));
        return 0.0075 + b.thigh * thigh + b.thigh * 0.42 * shin - 0.0025 * u;
      }, (u, _a, _n, _p, o) => o.copy(legs).lerp(feet, Math.max(MathUtils.smoothstep(u, 0.6, 0.8), 0.7 * Math.exp(-(((u - 0.345) / 0.035) ** 2)))));
      parts.push(legged(leg.build(), i % 2 === (s > 0 ? 0 : 1) ? 0 : Math.PI, root, 0.5 * L, 1));
    });
  }
  if (b.queen) {
    // where her wings came off, and three small eyes on her crown
    const [x, y, w, h] = b.trunk[Math.floor(b.trunk.length / 2)];
    for (const s of [-1, 1]) for (const k of [0, 1]) parts.push(part(v(x - 0.01 - k * 0.05, y + h * 0.55, s * w * 0.8), 0.018, 0.008, 0.008, (_x, _y, _z, o) => void o.copy(feet), 0, 10, 6));
    for (const [k, z] of [[0.4, 0], [0.3, 0.02], [0.3, -0.02]]) {
      const p = on(sk.len * k, sk.deep * 0.97, z);
      parts.push(part(p, 0.007, 0.006, 0.007, (_x, _y, _z, o) => void o.copy(pale), 0, 8, 6));
    }
  }
  // stiff hairs, mostly on the gaster's hind half and the crown
  for (let i = 0; i < b.hairs; i++) {
    const a = 0.35 + ((i * 0.618) % 1) * 2.44, k = i / b.hairs, up = Math.sin(a), side = Math.cos(a);
    if (i % 4 === 3) {
      const p = on(sk.len * (0.1 + 0.6 * k), sk.deep * 0.92 * up, sk.back * 0.9 * side);
      parts.push(hair(p, p.clone().add(v(-0.004, 0.032 * up, 0.03 * side)), pale));
      continue;
    }
    const f = 0.12 + 0.66 * k, g = path(b.gaster.map((r) => v(r[0], r[1], 0)), 20)[Math.round(f * 20)], w = path(b.gaster.map((r) => v(r[2], r[3], 0)), 20)[Math.round(f * 20)];
    const cap = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 1 - 2 * f), b.tip)));
    const p = v(g.x, g.y + up * w.y * cap * 0.97, side * w.x * cap * 0.97);
    parts.push(hair(p, p.clone().add(v(-0.018, 0.036 * up, 0.034 * side)), pale));
  }
  // (made one long, jaws to tip, whatever its parts add up to)
  const out = merge(parts), end = b.gaster[0][0], front = on(sk.len + sk.front * 0.7, -sk.deep * 0.38, 0).x, k = 1 / (front - end);
  return out.translate(-(front + end) / 2, 0, 0).scale(k, k, k);
}

// Harvester ants (Messor barbarus), from photos: near black and glossy, a big square head, a long slim trunk, two beads at
// the waist and a round gaster. The majors' dark red heads are wider than anything else on them.
const MESSOR = { body: 0x100c0b, legs: 0x1d1412, feet: 0x5a2c1c, nodes: 2 as const, tip: 2, leg: 1.05, hips: [0.13, 0.055, -0.005] as [number, number, number], eye: { size: 0.024, at: 0.5 }, thigh: 0.0125, hairs: 16 };
const MESSOR_TRUNK: Ring[] = [[-0.075, 0.172, 0.03, 0.03], [-0.02, 0.19, 0.04, 0.046], [0.045, 0.2, 0.045, 0.05], [0.115, 0.213, 0.062, 0.062], [0.175, 0.205, 0.052, 0.05], [0.215, 0.195, 0.026, 0.028]];
// Black garden ants (Lasius niger): smaller, brown black under a silky down, a smaller rounded head with bigger eyes, a short
// humped trunk with a dip behind the shoulders, one upright scale at the waist and a long pointed gaster.
const LASIUS = { body: 0x1c1512, legs: 0x3d291d, feet: 0x7d5936, head: 0x1b1411, nodes: 1 as const, tip: 1.8, leg: 0.9, hips: [0.125, 0.065, 0.015] as [number, number, number], eye: { size: 0.031, at: 0.42 }, thigh: 0.0105, hairs: 22 };

export const ANT_GEO = {
  harvester: {
    worker: ant({ ...MESSOR, head: 0x1a0d0a, skull: { len: 0.215, back: 0.106, front: 0.082, deep: 0.076, notch: 0.012 }, trunk: MESSOR_TRUNK, gaster: [[-0.455, 0.17, 0.105, 0.094], [-0.36, 0.18, 0.112, 0.1], [-0.27, 0.186, 0.108, 0.098], [-0.19, 0.184, 0.09, 0.084]] }),
    major: ant({ ...MESSOR, head: 0x4a150d, skull: { len: 0.27, back: 0.17, front: 0.125, deep: 0.115, notch: 0.034 }, eye: { size: 0.021, at: 0.52 }, trunk: MESSOR_TRUNK.map(([x, y, w, h]): Ring => [x, y + 0.015, w * 1.12, h * 1.12]), gaster: [[-0.445, 0.175, 0.105, 0.094], [-0.355, 0.185, 0.113, 0.102], [-0.27, 0.19, 0.108, 0.098], [-0.19, 0.187, 0.09, 0.084]] }),
    queen: ant({ ...MESSOR, head: 0x36100b, queen: true, leg: 0.86, thigh: 0.0135, skull: { len: 0.2, back: 0.112, front: 0.086, deep: 0.08, notch: 0.014 }, eye: { size: 0.025, at: 0.5 },
      trunk: [[-0.09, 0.18, 0.04, 0.045], [-0.04, 0.205, 0.075, 0.08], [0.04, 0.222, 0.095, 0.1], [0.13, 0.222, 0.092, 0.096], [0.19, 0.205, 0.066, 0.066], [0.22, 0.195, 0.03, 0.03]],
      gaster: [[-0.6, 0.17, 0.115, 0.1], [-0.47, 0.185, 0.135, 0.122], [-0.33, 0.195, 0.133, 0.122], [-0.21, 0.19, 0.105, 0.098]] }),
  },
  garden: {
    worker: ant({ ...LASIUS, skull: { len: 0.19, back: 0.086, front: 0.056, deep: 0.066, notch: 0.006 },
      trunk: [[-0.02, 0.165, 0.034, 0.03], [0.02, 0.185, 0.045, 0.05], [0.062, 0.186, 0.04, 0.042], [0.11, 0.207, 0.058, 0.06], [0.165, 0.202, 0.052, 0.05], [0.205, 0.19, 0.024, 0.026]],
      gaster: [[-0.47, 0.158, 0.075, 0.066], [-0.35, 0.18, 0.108, 0.097], [-0.23, 0.192, 0.117, 0.106], [-0.105, 0.187, 0.1, 0.092]] }),
    major: null,
    queen: ant({ ...LASIUS, queen: true, leg: 0.78, thigh: 0.012, skull: { len: 0.165, back: 0.085, front: 0.058, deep: 0.064, notch: 0.006 }, eye: { size: 0.027, at: 0.42 },
      trunk: [[-0.06, 0.18, 0.045, 0.05], [-0.02, 0.2, 0.082, 0.082], [0.06, 0.216, 0.104, 0.1], [0.14, 0.213, 0.098, 0.092], [0.19, 0.198, 0.06, 0.058], [0.215, 0.188, 0.028, 0.03]],
      gaster: [[-0.65, 0.16, 0.1, 0.085], [-0.5, 0.185, 0.14, 0.121], [-0.32, 0.2, 0.152, 0.132], [-0.14, 0.19, 0.12, 0.11]] }),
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
