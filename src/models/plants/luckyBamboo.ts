// Lucky Bamboo (Dracaena sanderiana): three stiff, straight cane stalks cut to stepped heights, as it is sold. Each
// stalk is ringed with pale nodes, waxed over its cut top, and puts out one or two thin side shoots near the top that
// end in a spiral of long, glossy, lance-shaped leaves. Grown in water, it sends out a tangle of red-orange roots.
//
// The canes don't bend in the current: only the leaves stir, each shoot about the point where it leaves its cane
// (the `aRoot` attribute, read by plantMat's sway).
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, LatheGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { lerpHex, merge, rng } from "#models/geo";

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** aRoot for parts that never sway */
const STILL = 99;

/** Keep the geometry's own normals (a lathe's are smooth across its seam), add colors, drop uvs, unindex. */
function colorize(geo: BufferGeometry, fn: (p: Vector3, out: Color) => void) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.getAttribute("position") as BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const p = v(0, 0, 0), c = new Color();
  for (let i = 0; i < pos.count; i++) {
    fn(p.fromBufferAttribute(pos, i), c);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  return g;
}

interface Stalk {
  x: number;
  z: number;
  height: number;
  radius: number;
  /** a slight lean, radians (toward +x, +z) */
  tx: number;
  tz: number;
  /** where its nodes start and how far apart they are */
  node0: number;
  gap: number;
}

/** how far a node's raised ring and pale band reach either side of it */
const BAND = 0.035;
/** rows on the cane: close enough that a node band spans a few of them */
const ROW = 0.012;

/** One cane: a closed lathe from below the gravel to its domed, waxed top, with raised pale nodes. */
function cane(s: Stalk): BufferGeometry {
  const { height: h, radius: r } = s;
  const nodes: number[] = [];
  for (let y = s.node0; y < h - 0.12; y += s.gap) nodes.push(y);
  const near = (y: number) => Math.min(...nodes.map((n) => Math.abs(y - n)));
  const bump = (y: number) => Math.exp(-((near(y) / (BAND * 0.55)) ** 2));

  // profile, bottom to top: closed under the gravel, straight with a ring at each node, rounded over the cut top
  const prof: Vector2[] = [new Vector2(0, -0.12)];
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    prof.push(new Vector2(r * Math.sin(a), -0.12 + 0.04 * (1 - Math.cos(a))));
  }
  for (let y = -0.06; y < h - 0.03; y += ROW) prof.push(new Vector2(r * (1 + 0.07 * bump(y)), y));
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    prof.push(new Vector2(r * Math.cos(a), h - 0.03 + 0.03 * Math.sin(a)));
  }
  const g = new LatheGeometry(prof, 18);

  const r2 = rng(Math.round(s.height * 100));
  const streak = r2() * 6;
  const geo = colorize(g, (p, o) => {
    if (p.y > h - 0.022) return o.setHex(0xcbb978); // the wax seal over the cut
    lerpHex(0x2d6e22, 0x4d9a34, Math.min(1, Math.max(0, p.y) / h + 0.15), o);
    // fine lengthwise streaks in the skin
    const ang = Math.atan2(p.z, p.x);
    o.multiplyScalar(1 - 0.06 * Math.max(0, Math.sin(ang * 9 + streak + p.y * 0.8)));
    // each node: a pale yellow-green band, with a thin dark line just under it
    const d = near(p.y);
    if (d < BAND) {
      const t = 1 - d / BAND;
      o.lerp(lerpHex(0x8fae44, 0xc2cf6a, 0.5, new Color()), t * t * 0.8);
    }
    const under = nodes.some((n) => p.y < n && n - p.y < BAND * 1.4 && n - p.y > BAND * 0.6);
    if (under) o.multiplyScalar(0.82);
  });
  // lean the cane and stand it on its spot
  geo.rotateX(s.tz);
  geo.rotateZ(-s.tx);
  geo.translate(s.x, 0, s.z);
  geo.computeBoundingSphere();
  return geo;
}

/** a point on a leaning cane at height y, at its surface facing `ang` pushed in by `inset` */
function onCane(s: Stalk, y: number, ang: number, inset: number) {
  const p = v(Math.cos(ang) * (s.radius - inset), y, Math.sin(ang) * (s.radius - inset));
  p.applyAxisAngle(v(1, 0, 0), s.tz).applyAxisAngle(v(0, 0, 1), -s.tx);
  return p.add(v(s.x, 0, s.z));
}

/** A round tube along a curve, radius(u) tapering, colored by u; `cap` closes its far end with a dome. */
function stem(curve: CatmullRomCurve3, segs: number, radius: (u: number) => number, color: (u: number, o: Color) => void) {
  const radial = 6;
  const g = new TubeGeometry(curve, segs, 1, radial, false);
  const pos = g.getAttribute("position") as BufferAttribute;
  const center = v(0, 0, 0), p = v(0, 0, 0);
  const us: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    curve.getPointAt(u, center);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      p.fromBufferAttribute(pos, k).sub(center).multiplyScalar(radius(u)).add(center);
      pos.setXYZ(k, p.x, p.y, p.z);
      us[k] = u;
    }
  }
  g.computeVertexNormals();
  const col = new Float32Array(pos.count * 3);
  const c = new Color();
  for (let k = 0; k < pos.count; k++) {
    color(us[k], c);
    col.set([c.r, c.g, c.b], k * 3);
  }
  g.setAttribute("color", new BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  return g.toNonIndexed();
}

/** where the columns sit across a leaf: -1 and 1 its edges, 0 the midrib */
const ACROSS = [-1, -0.55, -0.2, 0, 0.2, 0.55, 1];
const LEAF_ROWS = 16;

/**
 * One lance-shaped leaf from `base`, heading out along `dir` (rising) and arching over: clasping and narrow at its
 * foot, widest a third of the way, drawn out to a point. The blade is creased into a shallow channel along the midrib,
 * glossy dark green with a paler midrib and paler foot.
 */
function leaf(base: Vector3, dir: Vector3, len: number, width: number, droop: number, twist: number): BufferGeometry {
  const out = v(dir.x, 0, dir.z).normalize();
  const rise = dir.y;
  const pts = [0, 0.33, 0.66, 1].map((u) => base.clone().addScaledVector(out, u * len * 0.85).add(v(0, u * len * rise - u * u * droop, 0)));
  const curve = new CatmullRomCurve3(pts);
  const across = v(0, 1, 0).cross(out).normalize();
  const t = v(0, 0, 0), up = v(0, 0, 0), side = v(0, 0, 0), p = v(0, 0, 0), c = new Color();
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const n = ACROSS.length;
  for (let i = 0; i <= LEAF_ROWS; i++) {
    const a = i / LEAF_ROWS;
    const mid = curve.getPointAt(a);
    curve.getTangentAt(a, t);
    up.crossVectors(t, across).normalize().negate();
    const turn = twist * a;
    side.copy(across).multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn));
    const face = v(0, 0, 0).crossVectors(t, side).normalize().negate();
    if (face.y < 0) face.negate();
    const half = width * 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(a, 0.62)), 0.85) * (0.35 + 0.65 * Math.min(1, a * 6));
    for (const s of ACROSS) {
      p.copy(mid).addScaledVector(side, s * half).addScaledVector(face, half * 0.32 * s * s);
      pos.push(p.x, p.y, p.z);
      lerpHex(0x5c9c34, 0x247a26, Math.min(1, a * 3), c); // pale where it clasps the shoot
      c.lerp(new Color(0x3c9632), a * 0.4);
      if (s === 0) c.lerp(new Color(0x8cc455), 0.45); // the midrib
      else c.multiplyScalar(1 - 0.05 * Math.abs(Math.sin(s * 9 + a * 4))); // faint parallel veins
      col.push(c.r, c.g, c.b);
    }
    if (i < LEAF_ROWS) {
      for (let j = 0; j + 1 < n; j++) {
        const q = i * n + j;
        idx.push(q, q + 1, q + n, q + 1, q + n + 1, q + n);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/** A side shoot from a cane's node: a thin green stem curving up out of the cane, crowned by a spiral of leaves. */
function shoot(s: Stalk, y: number, ang: number, len: number, leaves: number, seed: number): BufferGeometry[] {
  const r = rng(seed);
  const from = onCane(s, y, ang, s.radius * 0.6); // starts well inside the cane
  const out = v(Math.cos(ang), 0, Math.sin(ang));
  // out of the cane, then curving up and away from it (never back toward it)
  const away = (d: number, y: number) => from.clone().addScaledVector(out, s.radius * 0.6 + d).add(v(0, y, 0));
  const tip = away(len * 0.6, len);
  const curve = new CatmullRomCurve3([from, away(0.05, 0.03), away(len * 0.32, len * 0.45), tip]);
  const parts: BufferGeometry[] = [];
  const sr = (u: number) => 0.022 * (1 - 0.35 * u);
  parts.push(stem(curve, 16, sr, (u, o) => lerpHex(0x3f8a2c, 0x5aa83a, u, o)));
  // close its tip with a little bud of the same radius
  const bud = stem(new CatmullRomCurve3([tip, tip.clone().add(curve.getTangentAt(1).multiplyScalar(0.035))]), 4, (u) => sr(1) * Math.sqrt(Math.max(0, 1 - u * u)), (_u, o) => o.setHex(0x6cb444));
  parts.push(bud);
  // leaves: a spiral around the top of the shoot, the outer ones longest and most arched
  for (let i = 0; i < leaves; i++) {
    const u = 0.62 + (i / leaves) * 0.38;
    const at = curve.getPointAt(u);
    const a = ang + i * 2.4 + (r() - 0.5) * 0.5;
    const inner = i / (leaves - 1);
    const L = 0.9 - inner * 0.38 + r() * 0.1;
    const dir = v(Math.cos(a), 0.6 + inner * 0.8, Math.sin(a));
    parts.push(leaf(at, dir, L, 0.15 - inner * 0.035, L * (0.6 - inner * 0.4), (r() - 0.5) * 1.2));
  }
  return parts;
}

/** Fine red-orange water roots wandering out from a cane's foot over the gravel and down into it; each starts inside
 *  the cane and ends well under the gravel, so neither end shows. */
function roots(s: Stalk, seed: number): BufferGeometry[] {
  const r = rng(seed);
  const out: BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + r() * 0.7;
    const from = onCane(s, 0.05 + r() * 0.06, ang, s.radius * 0.5);
    const dir = v(Math.cos(ang), 0, Math.sin(ang));
    const sideways = v(-dir.z, 0, dir.x);
    const len = 0.2 + r() * 0.22;
    const pts = [from];
    // a gentle wander across the top of the gravel, then down into it
    const wav = r() * 6;
    for (let k = 1; k <= 5; k++) {
      const u = k / 5;
      const p = from.clone().addScaledVector(dir, s.radius * 0.5 + 0.02 + len * u).addScaledVector(sideways, Math.sin(u * 4 + wav) * 0.035 * u);
      p.y = k < 4 ? 0.05 + 0.015 * Math.sin(u * 7 + wav) : k === 4 ? 0.02 : -0.1;
      pts.push(p);
    }
    out.push(stem(new CatmullRomCurve3(pts), 24, (u) => 0.0095 * (1 - 0.5 * u), (u, o) => lerpHex(0xa8441f, 0xe2904c, u, o)));
  }
  return out;
}

const STALKS: Stalk[] = [
  { x: 0, z: -0.04, height: 2.45, radius: 0.085, tx: 0.015, tz: -0.02, node0: 0.3, gap: 0.42 },
  { x: 0.19, z: 0.09, height: 1.85, radius: 0.08, tx: 0.04, tz: 0.02, node0: 0.22, gap: 0.38 },
  { x: -0.14, z: 0.13, height: 1.3, radius: 0.076, tx: -0.035, tz: 0.03, node0: 0.26, gap: 0.36 },
];

export function luckyBamboo(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  /** each part's sway anchor (aRoot), in step with `parts` */
  const anchors: number[] = [];
  const add = (gs: BufferGeometry[], anchor: number) => {
    for (const g of gs) {
      parts.push(g);
      anchors.push(anchor);
    }
  };
  STALKS.forEach((s, k) => {
    add([cane(s)], STILL);
    add(roots(s, 11 + k), STILL);
    // shoots from the top two nodes, on different sides
    const nodes: number[] = [];
    for (let y = s.node0; y < s.height - 0.12; y += s.gap) nodes.push(y);
    const top = nodes[nodes.length - 1];
    add(shoot(s, top, 0.6 + k * 2.1, 0.42, 7, 31 + k), top);
    if (nodes.length > 2) {
      const lower = nodes[nodes.length - 2];
      add(shoot(s, lower, 0.6 + k * 2.1 + 2.8, 0.3, 5, 47 + k), lower);
    }
  });
  const counts = parts.map((g) => g.getAttribute("position").count);
  const geo = merge(parts);
  const root = new Float32Array(geo.getAttribute("position").count);
  let o = 0;
  counts.forEach((n, i) => {
    root.fill(anchors[i], o, o + n);
    o += n;
  });
  geo.setAttribute("aRoot", new BufferAttribute(root, 1));
  return geo;
}
