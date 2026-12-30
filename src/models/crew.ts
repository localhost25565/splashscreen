// The cleanup crew and the dead leaves they eat, built in code. Each is 1 long, its head toward +x, standing on y = 0.
// `aLeg` says how a vertex moves when it walks: its step's phase, and how far it swings (0 where the limb joins).
// The fine surface is drawn per pixel (scene/crewSkin.ts).
import { Color, Float32BufferAttribute, MathUtils, SphereGeometry, Vector3, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CrewId } from "#config/crew";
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

const merge = (parts: BufferGeometry[]) => {
  for (const g of parts) {
    g.deleteAttribute("aRoot");
    g.deleteAttribute("uv");
  }
  const out = mergeGeometries(parts, false)!;
  for (const g of parts) g.dispose();
  return out;
};

/** a value eased through [u, value] pairs */
const curve = (u: number, pts: [number, number][]) => {
  let i = 1;
  while (i < pts.length - 1 && pts[i][0] < u) i++;
  const [a, x] = pts[i - 1], [b, y] = pts[i];
  return MathUtils.lerp(x, y, MathUtils.smoothstep(u, a, b));
};

interface IsopodLook {
  shell: number;
  /** the thin skirt round the shell, where light comes through */
  skirt: number;
  head: number;
  leg: number;
  feeler: number;
  /** the points at its tail */
  points: number;
}
const ISOPODS = {
  isopod: { shell: 0xc9681c, skirt: 0xe0a05a, head: 0xa04e14, leg: 0xe6c49a, feeler: 0x9c5a2c, points: 0xf0b56a },
  isopodBlue: { shell: 0x5f6a88, skirt: 0x9298ad, head: 0x4d5672, leg: 0xb4b2c2, feeler: 0x3c3f50, points: 0xb98a63 },
  // (its cream patches are drawn per pixel, scene/crewSkin.ts)
  isopodPied: { shell: 0x3c2d2b, skirt: 0xb9a48c, head: 0x33241f, leg: 0xcdbda6, feeler: 0x4a3630, points: 0xc29668 },
} satisfies Record<string, IsopodLook>;

/**
 * A powdery isopod (Porcellionides pruinosus), from photos: a long smooth oval, domed, of seven plates about as long as each
 * other, each lapping over the next, with a small head sunk into the first; then a tail of short plates that is suddenly
 * narrower, ending in a small triangle between two long spear points. Pale legs mostly under the shell, and two long
 * elbowed antennae, dark with pale joints.
 */
function isopod(look: IsopodLook): BufferGeometry {
  const shell = new Color(look.shell), skirt = new Color(look.skirt), head = new Color(look.head), leg = new Color(look.leg), feeler = new Color(look.feeler), points = new Color(look.points);
  const m = new Mesher(), SEGS = 26, p = new Vector3(), c = new Color(), rows: number[][] = [];
  // from the tail: the triangle, five short plates, seven long ones, the head: [where it starts, half its width there and at
  // its front, how high the dome is, how far its hind corners reach back]
  const plates: [number, number, number, number, number][] = [
    [0, 0.012, 0.06, 0.035, 0], [0.045, 0.088, 0.1, 0.062, 0.012], [0.078, 0.104, 0.112, 0.074, 0.014], [0.111, 0.116, 0.122, 0.084, 0.014], [0.144, 0.122, 0.126, 0.09, 0.016], [0.177, 0.127, 0.13, 0.097, 0.016],
    [0.21, 0.172, 0.186, 0.115, 0.034], [0.3, 0.188, 0.198, 0.127, 0.02], [0.396, 0.2, 0.206, 0.134, 0.016], [0.495, 0.207, 0.208, 0.137, 0.012], [0.594, 0.208, 0.203, 0.136, 0.008], [0.69, 0.203, 0.19, 0.129, 0.004], [0.782, 0.19, 0.142, 0.117, 0],
    [0.895, 0.124, 0.112, 0.092, 0],
  ];
  const ring = (x: number, w: number, h: number, corner: number, paint: (up: number, side: number, o: Color) => void) => {
    rows.push(Array.from({ length: SEGS }, (_, j) => {
      const g = (j / SEGS) * Math.PI * 2, up = Math.sin(g), side = Math.cos(g);
      // (a dome above, a shallow keel below; the skirt between them is thin)
      p.set(x - corner * Math.abs(side) ** 7, 0.075 + (up > 0 ? h * up ** 0.92 : 0.028 * Math.min(1, w / 0.12) * up), side * w);
      paint(up, side, c);
      return m.vert(p, c);
    }));
  };
  plates.forEach(([x0, w0, w1, h, corner], k) => {
    const last = k === plates.length - 1, x1 = last ? 1 : plates[k + 1][0], long = x1 - x0, tint = last ? head : shell;
    const steps = last ? 9 : long > 0.05 ? 5 : 3;
    // the step down from the plate in front: a dark seam
    if (k) ring(x0 - 0.0005, plates[k - 1][2] * 0.95, plates[k - 1][3] * 0.955, corner, (up, _s, o) => void o.copy(tint).multiplyScalar(up > 0 ? 0.4 : 0.9));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, cap = last ? Math.sqrt(Math.max(0, 1 - t ** 3.4)) : 1;
      const w = MathUtils.lerp(w0, w1, t) * cap * (1 - 0.018 * t), high = (last ? h * (1 - 0.25 * t) * cap : MathUtils.lerp(h, k + 1 < plates.length && !last ? Math.min(h, plates[k + 1][3]) * 0.975 : h, t));
      ring(x0 + long * (last ? Math.sin((t * Math.PI) / 2) : t) * (last ? 1 : 0.985), k === 0 && i === 0 ? 0.001 : w, k === 0 && i === 0 ? 0.001 : high, corner * (1 - t), (up, side, o) => {
        o.copy(tint);
        // the hind edge is a little paler, and so is the skirt; underneath it is all pale
        o.lerp(skirt, Math.max(0.35 * (1 - t) ** 3, last ? 0 : 0.75 * MathUtils.smoothstep(Math.abs(side), 0.955, 1)));
        if (up < -0.05) o.copy(k ? leg : shell);
      });
    }
  });
  for (let i = 0; i + 1 < rows.length; i++)
    for (let j = 0; j < SEGS; j++) {
      const k = (j + 1) % SEGS;
      m.tri(rows[i][j], rows[i + 1][j], rows[i][k]);
      m.tri(rows[i][k], rows[i + 1][j], rows[i + 1][k]);
    }
  const body = m.build().translate(-0.5, 0, 0);
  const parts = [legged(body)];
  for (let s = -1; s <= 1; s += 2) {
    // eyes: small, dark and flat, on the sides of the head
    const eye = new SphereGeometry(0.017, 8, 6).scale(1.15, 0.9, 0.55).rotateY(s * 0.35).translate(0.435, 0.122, s * 0.101), n = eye.getAttribute("position").count;
    eye.setAttribute("color", new Float32BufferAttribute(new Float32Array(n * 3).fill(0.012), 3));
    eye.deleteAttribute("uv");
    parts.push(legged(eye));
    for (let i = 0; i < 7; i++) {
      const x = -0.235 + i * 0.096, lean = (i - 3) * 0.034;
      parts.push(limb([v(x, 0.06, s * 0.09), v(x + lean * 0.4, 0.07, s * 0.17), v(x + lean, 0.042, s * 0.222), v(x + lean * 1.4, 0.006, s * 0.255)], 0.014, 0.006, leg, i * 1.9 + (s > 0 ? Math.PI : 0), 1));
    }
    // antennae: stout to the elbow, then a thinner whip
    const f = new Mesher(), line = path([v(0.455, 0.085, s * 0.045), v(0.5, 0.105, s * 0.1), v(0.58, 0.13, s * 0.155), v(0.67, 0.1, s * 0.175), v(0.76, 0.05, s * 0.2), v(0.85, 0.02, s * 0.235)], 22);
    f.tube(line, 5, (u) => (u === 0 ? 0.001 : u < 0.55 ? 0.0135 - 0.004 * u : 0.0092 - 0.005 * (u - 0.55)), (u, _a, _n, _p, o) => {
      const joint = Math.max(...[0.2, 0.4, 0.62, 0.8].map((at) => Math.exp(-(((u - at) / 0.03) ** 2))), MathUtils.smoothstep(u, 0.93, 1));
      o.copy(feeler).lerp(leg, joint * 0.85);
    });
    parts.push(legged(f.build(), s > 0 ? 0.7 : 3.4, line[0], 0.45, 0.6));
    // the spear points at the tail
    parts.push(limb([v(-0.44, 0.075, s * 0.05), v(-0.52, 0.068, s * 0.068), v(-0.6, 0.055, s * 0.085)], 0.017, 0.003, points, 0, 0, 6));
  }
  return merge(parts);
}

/**
 * A plump springtail (family Neanuridae), from photos: a broad, soft, slow body of nine fat rings, each a row of round knobs
 * with a stiff pale hair on them, a small wedge of a head with two short cone feelers, and six stubby pale legs. It has no
 * fork under its tail.
 */
function plump(skin: number, groove: number, leg: number, hairs: number): BufferGeometry {
  const top = new Color(skin), low = new Color(groove), pale = new Color(leg), white = new Color(hairs);
  const m = new Mesher(), RINGS = 58, SEGS = 32, N = 9, p = new Vector3(), c = new Color();
  const half = (u: number) => curve(u, [[0, 0.12], [0.12, 0.175], [0.4, 0.205], [0.62, 0.185], [0.8, 0.135], [0.9, 0.105], [1, 0.05]]);
  /** the body's surface: u along it (0 tail .. 1 head), g round it */
  const at = (u: number, g: number, out: Vector3) => {
    const seg = Math.min(1, u / 0.86) * N, t = seg % 1, body = u < 0.86, fat = body ? Math.sin(Math.PI * t) ** 0.6 : 0.75;
    const up = Math.sin(g), side = Math.cos(g), knob = body && up > -0.15 ? Math.cos(g * 6) ** 2 * fat : 0;
    const ends = Math.sqrt(Math.max(0, 1 - Math.abs(2 * u - 1) ** 5)), r = half(u) * ends * (0.84 + 0.13 * fat + 0.055 * knob);
    out.set(u - 0.5, 0.075 + (up > 0 ? up * r * 0.86 : up * 0.05 * ends), side * r);
    return { fat, knob, up };
  };
  const rows = Array.from({ length: RINGS + 1 }, (_, i) => Array.from({ length: SEGS }, (_, j) => {
    const { fat, knob, up } = at(i / RINGS, (j / SEGS) * Math.PI * 2, p);
    c.copy(low).lerp(top, MathUtils.clamp(0.25 + 0.6 * fat + 0.3 * knob, 0, 1));
    if (up < -0.2) c.lerp(pale, 0.4);
    return m.vert(p, c);
  }));
  for (let i = 0; i < RINGS; i++)
    for (let j = 0; j < SEGS; j++) {
      const k = (j + 1) % SEGS;
      m.tri(rows[i][j], rows[i + 1][j], rows[i][k]);
      m.tri(rows[i][k], rows[i + 1][j], rows[i + 1][k]);
    }
  const parts = [legged(m.build())], q = new Vector3();
  // a hair on each knob
  for (let i = 0; i < N; i++)
    for (const k of [0, 1, 2, 4, 5, 6]) {
      const u = ((i + 0.5) / N) * 0.86, g = MathUtils.clamp((k * Math.PI) / 6, 0.06, Math.PI - 0.06);
      at(u, g, p);
      const long = i === 0 || k === 0 || k === 6 ? 0.075 : 0.045, h = new Mesher();
      q.set(p.x - 0.02, p.y + Math.sin(g) * long, p.z + Math.cos(g) * long);
      h.tube([p.clone(), q.clone()], 3, (t) => 0.0042 * (1 - 0.7 * t), (_u, _a, _n, _p, o) => o.copy(white));
      parts.push(legged(h.build()));
    }
  for (let s = -1; s <= 1; s += 2) {
    for (let i = 0; i < 3; i++) {
      const x = 0.0 + i * 0.13;
      parts.push(limb([v(x, 0.06, s * 0.07), v(x + (i - 1) * 0.02, 0.07, s * 0.15), v(x + (i - 1) * 0.045 + 0.01, 0.006, s * 0.215)], 0.026, 0.01, pale, i * 2.1 + (s > 0 ? Math.PI : 0), 0.8, 7));
    }
    parts.push(limb([v(0.42, 0.095, s * 0.025), v(0.49, 0.105, s * 0.06), v(0.57, 0.1, s * 0.1)], 0.028, 0.011, top, s > 0 ? 0.5 : 3, 0.4, 7));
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

export const CREW_GEO: Record<CrewId, BufferGeometry> = {
  springtail: springtail(),
  isopod: isopod(ISOPODS.isopod),
  isopodBlue: isopod(ISOPODS.isopodBlue),
  isopodPied: isopod(ISOPODS.isopodPied),
  springtailOrange: plump(0xf2683a, 0xd24a1c, 0xe9d3bd, 0xf3e6d6),
  springtailBlue: plump(0x71859c, 0x3f5068, 0xa9b3bf, 0xe6ebef),
};
export const LEAF_GEO = leaf();
