// The cleanup crew and the dead leaves they eat, built in code. Each is 1 long, its head toward +x, standing on y = 0.
// `aLeg` says how a vertex moves when it walks: its step's phase, and how far it swings (0 where the limb joins).
// The fine surface is drawn per pixel (scene/crewSkin.ts).
import { Color, Float32BufferAttribute, MathUtils, SphereGeometry, Vector3, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { valueNoise } from "./critters/kit";
import { Mesher, path } from "./scape/mesher";

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** give every vertex its step: `swing` from how far it is from the root */
function legged(g: BufferGeometry, phase = 0, root?: Vector3, reach = 1, much = 1) {
  const p = g.getAttribute("position"), out = new Float32Array(p.count * 2), at = new Vector3();
  for (let i = 0; i < p.count; i++) {
    out[i * 2] = phase;
    out[i * 2 + 1] = root ? MathUtils.clamp(at.fromBufferAttribute(p, i).distanceTo(root) / reach, 0, 1) * much : 0;
  }
  g.setAttribute("aLeg", new Float32BufferAttribute(out, 2));
  return g;
}

/** a jointless limb through `pts`, thinning from r0 to r1, closed at both ends (its root sits inside the body) */
function limb(pts: Vector3[], r0: number, r1: number, c: Color, phase: number, much: number, segs = 10) {
  const m = new Mesher(), line = path(pts, segs);
  m.tube(line, 5, (u) => (u === 0 ? 0.001 : MathUtils.lerp(r0, r1, u)), (_u, _a, _n, _p, o) => o.copy(c));
  let long = 0;
  for (let i = 1; i < pts.length; i++) long += pts[i].distanceTo(pts[i - 1]);
  return legged(m.build(), phase, pts[0], long, much);
}

/**
 * The body: one closed shell along x, its width, height and underside given by u (0 tail .. 1 head). `plates` are the u
 * where the segments end: each plate's hind edge stands a little proud over the next.
 */
function trunk(
  o: { width: (u: number) => number; height: (u: number) => number; belly: number; base: number; plates: number[]; lip: number },
  color: (u: number, up: number, edge: number, p: Vector3, out: Color) => void,
) {
  const m = new Mesher(), RINGS = 64, SEGS = 20, p = new Vector3(), c = new Color();
  const ring = (i: number) => {
    const u = i / RINGS;
    // (where along its plate: 0 just behind the hind edge of the one in front, 1 at its own front edge)
    let a = 0, b = 1;
    for (const at of o.plates) {
      if (at <= u) a = at;
      else { b = at; break; }
    }
    const t = (u - a) / (b - a), proud = 1 + o.lip * (1 - t) ** 2 - o.lip * 0.4;
    const ends = Math.sqrt(Math.max(0, 1 - Math.abs(2 * u - 1) ** 6));
    const w = o.width(u) * ends * proud, h = o.height(u) * ends * proud;
    return Array.from({ length: SEGS }, (_, j) => {
      const g = (j / SEGS) * Math.PI * 2, s = Math.sin(g), co = Math.cos(g);
      p.set(u - 0.5, o.base + (s > 0 ? s * h : s * o.belly * ends), co * w);
      color(u, s, Math.max(0, 1 - t * 5), p, c);
      return m.vert(p, c);
    });
  };
  const rings = Array.from({ length: RINGS + 1 }, (_, i) => ring(i));
  for (let i = 0; i < RINGS; i++)
    for (let j = 0; j < SEGS; j++) {
      const k = (j + 1) % SEGS;
      m.tri(rings[i][j], rings[i + 1][j], rings[i][k]);
      m.tri(rings[i][k], rings[i + 1][j], rings[i + 1][k]);
    }
  return legged(m.build());
}

/** a round bead (an eye) */
function bead(at: Vector3, r: number, c: Color) {
  const g = new SphereGeometry(r, 8, 6).translate(at.x, at.y, at.z), n = g.getAttribute("position").count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  return legged(g);
}

const merge = (parts: BufferGeometry[]) => {
  for (const g of parts) {
    g.deleteAttribute("aRoot");
    g.deleteAttribute("uv");
  }
  const out = mergeGeometries(parts, false)!;
  for (const g of parts) g.dispose();
  return out;
};

/**
 * A powder orange isopod: a flattish oval of seven overlapping plates behind a small round head, a narrower tail with two
 * points, seven pairs of pale legs and two long elbowed antennae.
 */
function isopod(): BufferGeometry {
  const orange = new Color(0xd9761f), deep = new Color(0xa84f14), pale = new Color(0xf0b267), bloom = new Color(0xe4cfc4), leg = new Color(0xe8cfae);
  const curve = (u: number, pts: [number, number][]) => {
    let i = 1;
    while (i < pts.length - 1 && pts[i][0] < u) i++;
    const [a, x] = pts[i - 1], [b, y] = pts[i];
    return MathUtils.lerp(x, y, MathUtils.smoothstep(u, a, b));
  };
  const parts = [
    trunk({
      width: (u) => curve(u, [[0, 0.07], [0.12, 0.13], [0.24, 0.19], [0.34, 0.255], [0.62, 0.265], [0.8, 0.21], [0.86, 0.15], [0.93, 0.16], [1, 0.11]]),
      height: (u) => curve(u, [[0, 0.04], [0.2, 0.1], [0.45, 0.17], [0.7, 0.17], [0.86, 0.12], [0.93, 0.13], [1, 0.08]]),
      belly: 0.045, base: 0.09, lip: 0.1,
      plates: [0.05, 0.1, 0.15, 0.2, 0.25, 0.33, 0.42, 0.51, 0.6, 0.69, 0.77, 0.85],
    }, (u, up, edge, p, o) => {
      o.copy(orange).lerp(deep, MathUtils.smoothstep(valueNoise(p.x * 14, p.z * 14, 1, 3), 0.4, 0.85) * 0.7);
      o.lerp(bloom, MathUtils.smoothstep(valueNoise(p.x * 23, p.z * 23, 2, 9), 0.55, 0.9) * 0.55); // (the powdery bloom)
      o.lerp(pale, Math.max(edge * 0.55, 1 - MathUtils.smoothstep(up, -0.1, 0.35)));
      if (u > 0.86) o.lerp(deep, 0.35); // the head is darker
    }),
    bead(v(0.42, 0.15, 0.115), 0.028, new Color(0x1c1410)),
    bead(v(0.42, 0.15, -0.115), 0.028, new Color(0x1c1410)),
  ];
  for (let s = -1; s <= 1; s += 2) {
    for (let i = 0; i < 7; i++) {
      const x = -0.2 + i * 0.087, lean = (i - 3) * 0.028;
      parts.push(limb([v(x, 0.085, s * 0.14), v(x + lean * 0.5, 0.12, s * 0.27), v(x + lean, 0.05, s * 0.33), v(x + lean * 1.3, 0.008, s * 0.37)], 0.024, 0.009, leg, i * 1.9 + (s > 0 ? Math.PI : 0), 1));
    }
    // antennae: out and forward, then bent at the elbow
    parts.push(limb([v(0.44, 0.13, s * 0.06), v(0.56, 0.17, s * 0.19), v(0.66, 0.15, s * 0.27), v(0.82, 0.07, s * 0.24), v(0.94, 0.04, s * 0.29)], 0.022, 0.007, deep, s > 0 ? 0.7 : 3.4, 0.7, 16));
    parts.push(limb([v(-0.45, 0.085, s * 0.035), v(-0.56, 0.065, s * 0.09)], 0.028, 0.008, pale, 0, 0));
  }
  return merge(parts);
}

/**
 * A springtail: a soft white, long body in a few segments, a big head with two thick antennae, six short legs, and the
 * forked tail it springs with folded under its end.
 */
function springtail(): BufferGeometry {
  const white = new Color(0xf2efe6), cream = new Color(0xded7c4);
  const parts = [
    trunk({
      width: (u) => 0.085 + 0.055 * Math.exp(-(((u - 0.34) / 0.2) ** 2)) + 0.035 * Math.exp(-(((u - 0.86) / 0.09) ** 2)),
      height: (u) => 0.085 + 0.06 * Math.exp(-(((u - 0.34) / 0.22) ** 2)) + 0.035 * Math.exp(-(((u - 0.86) / 0.09) ** 2)),
      belly: 0.075, base: 0.15, lip: 0.09, plates: [0.17, 0.3, 0.5, 0.62, 0.74],
    }, (_u, up, edge, p, o) => {
      o.copy(white).lerp(cream, MathUtils.smoothstep(valueNoise(p.x * 17, p.z * 17, p.y * 17, 4), 0.45, 0.8));
      o.lerp(cream, Math.max(edge * 0.8, 1 - MathUtils.smoothstep(up, -0.7, 0.2)));
    }),
    // the spring, folded forward under the tail
    limb([v(-0.33, 0.12, 0), v(-0.28, 0.045, 0), v(-0.12, 0.055, 0.02)], 0.035, 0.012, cream, 0, 0),
    limb([v(-0.33, 0.12, 0), v(-0.28, 0.045, -0.01), v(-0.12, 0.055, -0.04)], 0.035, 0.012, cream, 0, 0),
  ];
  for (let s = -1; s <= 1; s += 2) {
    for (let i = 0; i < 3; i++) {
      const x = 0.02 + i * 0.12;
      parts.push(limb([v(x, 0.12, s * 0.07), v(x + (i - 1) * 0.04, 0.12, s * 0.2), v(x + (i - 1) * 0.08, 0.008, s * 0.27)], 0.03, 0.012, cream, i * 2.1 + (s > 0 ? Math.PI : 0), 1));
    }
    parts.push(limb([v(0.44, 0.18, s * 0.05), v(0.57, 0.24, s * 0.12), v(0.7, 0.2, s * 0.18), v(0.8, 0.12, s * 0.2)], 0.035, 0.018, white, s > 0 ? 0.5 : 3, 0.8));
  }
  return merge(parts);
}

/**
 * A dead leaf, 1 long and curled: an oval blade with a stalk, cupped and buckled as it dried, its edges eaten ragged.
 * `uv`: along the blade and across it (-1..1), for its veins.
 */
function leaf(): BufferGeometry {
  const m = new Mesher(), N = 24, M = 7, uv: number[] = [], c = new Color(), p = new Vector3();
  const tan = new Color(0x8c6234), dark = new Color(0x4d3018), ochre = new Color(0xa9813f);
  const rows: number[][] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const half = 0.29 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.82)), 0.85) * (1 + 0.12 * (valueNoise(u * 9, 1, 2, 5) - 0.5)) + 0.004;
    rows.push(Array.from({ length: M * 2 + 1 }, (_, j) => {
      const k = (j - M) / M;
      p.set(u - 0.5, 0.012 + 0.11 * k * k * half * 3 + 0.09 * (2 * u - 1) ** 2 + 0.03 * (valueNoise(u * 5, k * 3, 3, 7) - 0.5), k * half);
      c.copy(tan).lerp(dark, MathUtils.smoothstep(valueNoise(u * 6, k * 2.5, 4, 11), 0.45, 0.8)).lerp(ochre, MathUtils.smoothstep(valueNoise(u * 4, k * 3, 5, 13), 0.55, 0.85));
      c.multiplyScalar(1 - 0.35 * MathUtils.smoothstep(Math.abs(k), 0.7, 1));
      uv.push(u, k);
      return m.vert(p, c);
    }));
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M * 2; j++) {
      m.tri(rows[i][j], rows[i][j + 1], rows[i + 1][j]);
      m.tri(rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
    }
  // the stalk
  m.tube(path([v(-0.66, 0.03, 0.04), v(-0.56, 0.07, 0.01), v(-0.44, 0.075, 0), v(-0.2, 0.035, 0)], 10), 5, (u) => (u === 0 ? 0.001 : 0.016 * (1 - 0.7 * u)), (_u, _a, _n, _p, o) => o.copy(dark));
  const g = m.build();
  g.deleteAttribute("aRoot");
  while (uv.length < g.getAttribute("position").count * 2) uv.push(0, 0);
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return g;
}

export const CREW_GEO = { isopod: isopod(), springtail: springtail() };
export const LEAF_GEO = leaf();
