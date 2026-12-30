// Shapes the lifelike shelled animals are made of: skins stretched over rings (a shrimp's shell and tail plates), rounded
// lofts along a curved line (claws, thick legs, flat paddles), a crab's domed shell, fans of fine hair and balls of fluff.
// Every part says what it is made of (aSkin, see skin.ts). All of them are closed surfaces, except the hair, which is a
// sheet with two faces.
//   +Z = forward, +Y = up, +X = the animal's right.
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, MathUtils, SphereGeometry, Vector3 } from "three";
import { type V3, valueNoise } from "./kit";
import { CHITIN, CRUST, FLUFF, HAIR } from "./skin";

const { clamp, lerp, smoothstep } = MathUtils;

/** one cross-section of a body: where it is (z, y), its reach up, down and sideways */
export interface Ring {
  z: number;
  y: number;
  up: number;
  down: number;
  w: number;
}

/** Added to aSkin.x of parts that carry their animal's markings, which skin.ts paints per pixel (see PATTERN there). */
export const MARKED = 10;

export interface HullOptions {
  /** how thin or see-through it is (aSkin.z) */
  thin?: number | ((k: number, up: number) => number);
  kind?: number;
  /** carries the animal's markings */
  marked?: boolean;
  /** how flat the sides hang below the middle: 1 round, lower squarer */
  square?: number;
  /** pushes a point out (1 = as it is): ridges and bumps */
  bump?: (k: number, up: number, side: number) => number;
}

/** Skin over rings from head to tail: rounded on top, flatter down the sides. Closed at both ends. */
export function hull(rings: Ring[], radial: number, paint: (k: number, up: number, o: Color, side: number) => void, opt: HullOptions = {}): BufferGeometry {
  const pos: number[] = [], col: number[] = [], skin: number[] = [], idx: number[] = [];
  const c = new Color(), n = rings.length, { thin = 0, kind = CHITIN, marked = false, square = 0.72, bump } = opt;
  const put = (k: number, up: number, side: number, z: number) => {
    paint(k, up, c, side);
    col.push(c.r, c.g, c.b);
    skin.push(marked ? z + MARKED : 0, marked ? up : 0, typeof thin === "number" ? thin : thin(k, up), kind);
  };
  rings.forEach((r, i) => {
    const a = rings[Math.max(0, i - 1)], b = rings[Math.min(n - 1, i + 1)];
    const tilt = Math.atan2(b.y - a.y, Math.abs(b.z - a.z) + 1e-4); // the ring stands square to the line of the body
    for (let j = 0; j < radial; j++) {
      const g = (j / radial) * Math.PI * 2, k = Math.cos(g), s = Math.sin(g), out = bump ? bump(i / (n - 1), k, s) : 1;
      const h = (k > 0 ? r.up * k : r.down * k) * out;
      const side = Math.sign(s) * Math.pow(Math.abs(s), k > 0 ? 1 : square);
      pos.push(r.w * side * out, r.y + h * Math.cos(tilt), r.z + h * Math.sin(tilt));
      put(i / (n - 1), k, s, r.z);
    }
  });
  for (let i = 0; i + 1 < n; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j, b = i * radial + ((j + 1) % radial);
      idx.push(a, b, a + radial, b, b + radial, a + radial);
    }
  }
  for (const i of [0, n - 1]) {
    const m = pos.length / 3, r = rings[i];
    pos.push(0, r.y, r.z);
    put(i / (n - 1), 0, 0, r.z);
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j, b = i * radial + ((j + 1) % radial);
      if (i) idx.push(a, b, m);
      else idx.push(b, a, m);
    }
  }
  return surface(pos, col, skin, idx);
}

function surface(pos: number[], col: number[], skin: number[], idx: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setAttribute("aSkin", new Float32BufferAttribute(skin, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** a small round knob, light on triangles: there are dozens on every shrimp */
export function knob(at: V3, r: number, color: number): BufferGeometry {
  const g = new SphereGeometry(r, 7, 5).translate(...at), c = new Color(color), n = g.getAttribute("position").count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new BufferAttribute(col, 3));
  return g;
}

/** a smooth curve through numbers, `u` 0..1 from the first to the last */
export function through(v: number[], u: number): number {
  const x = clamp(u, 0, 1) * (v.length - 1), i = Math.min(v.length - 2, Math.floor(x)), t = x - i;
  const p1 = v[i], p2 = v[i + 1], p0 = v[i - 1] ?? 2 * p1 - p2, p3 = v[i + 2] ?? 2 * p2 - p1;
  const m1 = (p2 - p0) / 2, m2 = (p3 - p1) / 2, a = t * t, b = a * t;
  return (2 * b - 3 * a + 1) * p1 + (b - 2 * a + t) * m1 + (3 * a - 2 * b) * p2 + (b - a) * m2;
}

export interface Loft {
  /** the line it follows */
  pts: V3[];
  /** half its width (sideways) and half its height at each point */
  r: ([number, number] | number)[];
  /** which way is up for its cross-section (default +Y; must not run along the line) */
  up?: V3;
  /** points round it (default 14) and rings for each stretch between two points (default 5) */
  radial?: number;
  rings?: number;
  /** a color, or a function of how far along (0..1) and which side (x across, y up, both -1..1) */
  paint: number | ((u: number, x: number, y: number, o: Color) => void);
  /** pushes a point out (1 = as it is): teeth, ridges, warts */
  bump?: (u: number, x: number, y: number) => number;
  /** how round its two ends are, as a share of the radius there (default 1 = a ball; 0 = cut flat) */
  ends?: [number, number];
  kind?: number;
  thin?: number;
  marked?: boolean;
  /** squarer cross-section below 1 (a crab's flat palm) */
  square?: number;
}

const _t = new Vector3(), _s = new Vector3(), _v = new Vector3(), _u = new Vector3(), _p = new Vector3();

/** One rounded, closed shape along a curved line, its cross-section an oval that may change all the way. */
export function loft(l: Loft): BufferGeometry {
  const { pts, radial = 14, rings = 5, ends = [1, 1], kind = CHITIN, thin = 0, marked = false, square = 1 } = l;
  const spans = pts.length - 1, N = spans * rings, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), zs = pts.map((p) => p[2]);
  const rx = l.r.map((r) => (typeof r === "number" ? r : r[0])), ry = l.r.map((r) => (typeof r === "number" ? r : r[1]));
  const pos: number[] = [], col: number[] = [], skin: number[] = [], idx: number[] = [], c = new Color();
  const fixed = typeof l.paint === "number" ? new Color(l.paint) : null;
  _u.set(...(l.up ?? [0, 1, 0]));
  let rows = 0;
  /** a ring at u, its size `k`, moved `out` along the line */
  const ring = (u: number, k: number, out: number) => {
    _p.set(through(xs, u), through(ys, u), through(zs, u));
    const e = 0.01, a = Math.max(0, u - e), b = Math.min(1, u + e);
    _t.set(through(xs, b) - through(xs, a), through(ys, b) - through(ys, a), through(zs, b) - through(zs, a)).normalize();
    _s.crossVectors(_u, _t).normalize();
    _v.crossVectors(_t, _s);
    _p.addScaledVector(_t, out);
    const w = Math.max(1e-4, through(rx, u)) * k, h = Math.max(1e-4, through(ry, u)) * k;
    for (let j = 0; j < radial; j++) {
      const g = (j / radial) * Math.PI * 2, x = Math.cos(g), y = Math.sin(g), f = l.bump ? 1 + (l.bump(u, x, y) - 1) * k : 1;
      const qx = square === 1 ? x : Math.sign(x) * Math.pow(Math.abs(x), square), qy = square === 1 ? y : Math.sign(y) * Math.pow(Math.abs(y), square);
      pos.push(_p.x + (_s.x * qx * w + _v.x * qy * h) * f, _p.y + (_s.y * qx * w + _v.y * qy * h) * f, _p.z + (_s.z * qx * w + _v.z * qy * h) * f);
      if (fixed) c.copy(fixed);
      else (l.paint as Exclude<Loft["paint"], number>)(u, x, y, c);
      col.push(c.r, c.g, c.b);
      skin.push(marked ? MARKED : 0, 0, thin, kind);
    }
    rows++;
  };
  const size = (u: number) => Math.min(Math.max(1e-4, through(rx, u)), Math.max(1e-4, through(ry, u)));
  const CAP = 4;
  for (let i = 0; i < CAP; i++) {
    const a = (i / CAP) * (Math.PI / 2);
    ring(0, Math.max(0.02, Math.sin(a)), -Math.cos(a) * size(0) * ends[0]);
  }
  for (let i = 0; i <= N; i++) ring(i / N, 1, 0);
  for (let i = CAP - 1; i >= 0; i--) {
    const a = (i / CAP) * (Math.PI / 2);
    ring(1, Math.max(0.02, Math.sin(a)), Math.cos(a) * size(1) * ends[1]);
  }
  for (let i = 0; i + 1 < rows; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j, b = i * radial + ((j + 1) % radial);
      idx.push(a, b, a + radial, b, b + radial, a + radial);
    }
  }
  // the two poles
  for (const i of [0, rows - 1]) {
    for (let j = 1; j + 1 < radial; j++) {
      const a = i * radial, b = a + j, d = a + j + 1;
      if (i) idx.push(a, b, d);
      else idx.push(a, d, b);
    }
  }
  return surface(pos, col, skin, idx);
}

export interface LegLook {
  leg: number;
  /** rings round the joints */
  knee: number;
  /** the underside */
  belly: number;
  /** the claw it stands on */
  tip?: number;
}

/**
 * A sturdy jointed leg (or a claw's arm) in one skin: it swells between its joints. `pts` are its joints from the hip to the
 * tip, `r` its thickness there. `wart` sets it with bumps that high.
 */
export function jointed(pts: V3[], r: ([number, number] | number)[], c: LegLook, o: { wart?: number; kind?: number; thin?: number; radial?: number; rings?: number; up?: V3; marked?: boolean; swell?: number; seed?: number } = {}): BufferGeometry {
  const { wart = 0, swell = 1.14, seed = 4 } = o, line: V3[] = [], radii: [number, number][] = [];
  const two = (i: number): [number, number] => (typeof r[i] === "number" ? [r[i] as number, r[i] as number] : (r[i] as [number, number]));
  pts.forEach((p, i) => {
    const [a, b] = two(i), pinch = i && i < pts.length - 1 ? 0.92 : 1;
    line.push(p);
    radii.push([a * pinch, b * pinch]);
    if (i + 1 === pts.length) return;
    const [a1, b1] = two(i + 1);
    line.push([(p[0] + pts[i + 1][0]) / 2, (p[1] + pts[i + 1][1]) / 2, (p[2] + pts[i + 1][2]) / 2]);
    radii.push([((a + a1) / 2) * swell, ((b + b1) / 2) * swell]);
  });
  const n = pts.length - 1, extra = new Color();
  return loft({
    pts: line, r: radii, radial: o.radial ?? 14, rings: o.rings ?? 7, kind: o.kind ?? (wart ? CRUST : CHITIN), thin: o.thin ?? (wart ? 1 : 0.3), up: o.up ?? [0, 0.3, 1], marked: o.marked,
    bump: wart ? (u, x, y) => 1 + wart * smoothstep(valueNoise(u * 26, x * 2.6, y * 2.6, seed), 0.55, 0.85) * (1 - smoothstep(u, 0.8, 0.95)) : undefined,
    paint: (u, x, y, out) => {
      out.setHex(c.leg).lerp(extra.setHex(c.belly), smoothstep(-y, 0.2, 1) * 0.35);
      const j = Math.abs(u * n - Math.round(u * n)); // rings at the joints, a claw of its own color at the tip
      out.lerp(extra.setHex(c.knee), (1 - smoothstep(j, 0.03, 0.11)) * 0.75);
      if (c.tip !== undefined) out.lerp(extra.setHex(c.tip), smoothstep(u, 0.93, 0.99) * 0.85);
      if (wart) out.multiplyScalar(0.85 + 0.35 * valueNoise(u * 26, x * 2.6, y * 2.6, seed));
    },
  });
}

export interface ShellTop {
  /** the shell's middle, and how far it reaches up and down from there */
  at: V3;
  top: number;
  belly: number;
  /** its edge seen from above: [x, z] at angle a (0 = straight ahead, turning right); `rim` 1 at the very edge, 0 further in */
  outline: (a: number, rim: number) => [number, number];
  /** raises and lowers the back, by place (x, z against the outline, -1..1) */
  relief?: (x: number, z: number) => number;
  /** x, z as above, y the way the surface faces (1 up, -1 down), rim 1 at the edge */
  paint: (x: number, y: number, z: number, rim: number, o: Color) => void;
  thin?: number;
}

/** A crab's shell: a low dome over an outline seen from above, with a rounded rim and a flatter belly. */
export function carapace(c: ShellTop): BufferGeometry {
  const AROUND = 144, ROWS = 30, pos: number[] = [], col: number[] = [], skin: number[] = [], idx: number[] = [], o = new Color();
  for (let i = 0; i <= ROWS; i++) {
    const f = (i / ROWS) * Math.PI, out = Math.pow(Math.max(0, Math.sin(f)), 0.72), up = Math.cos(f), h = Math.sign(up) * Math.pow(Math.abs(up), 0.8), rim = Math.pow(Math.max(0, Math.sin(f)), 7);
    for (let j = 0; j < AROUND; j++) {
      const a = (j / AROUND) * Math.PI * 2, [ex, ez] = c.outline(a, rim), x = Math.sin(a) * out, z = Math.cos(a) * out;
      const lift = up > 0 && c.relief ? c.relief(x, z) * Math.pow(up, 0.4) : 0;
      pos.push(c.at[0] + ex * out, c.at[1] + (up > 0 ? c.top : c.belly) * h + lift, c.at[2] + ez * out);
      c.paint(x, h, z, rim, o);
      col.push(o.r, o.g, o.b);
      skin.push(MARKED + z, up, c.thin ?? 0.5, CRUST);
    }
  }
  for (let i = 0; i < ROWS; i++) for (let j = 0; j < AROUND; j++) {
    const a = i * AROUND + j, b = i * AROUND + ((j + 1) % AROUND);
    if (i) idx.push(a, a + AROUND, b);
    if (i < ROWS - 1) idx.push(b, a + AROUND, b + AROUND);
  }
  const g = surface(pos, col, skin, idx), nor = g.getAttribute("normal") as BufferAttribute;
  // the middle of the back and of the belly are one point each: smooth, not a star of creases
  for (const from of [0, ROWS * AROUND]) {
    _v.set(0, 0, 0);
    for (let j = 0; j < AROUND; j++) _v.add(_p.fromBufferAttribute(nor, from + j));
    _v.normalize();
    for (let j = 0; j < AROUND; j++) nor.setXYZ(from + j, _v.x, _v.y, _v.z);
  }
  return g;
}

/**
 * A fan of fine hair, spread like a dish: what a filter-feeding shrimp catches its food with. `facing` is the way it opens,
 * `along` the way its middle hairs point, `fold` where they all point when it is shut (aTo leads there; the joint shader
 * folds it).
 */
export function hairFan(at: V3, facing: V3, along: V3, r: number, spread: number, hairs: number, root: number, tip: number, fold: V3 = along): BufferGeometry {
  const D = new Vector3(...facing).normalize(), A = new Vector3(...along).normalize(), B = new Vector3(), F = new Vector3(...fold).normalize(), F1 = new Vector3(), F2 = new Vector3();
  A.addScaledVector(D, -A.dot(D)).normalize();
  B.crossVectors(D, A);
  F1.crossVectors(F, Math.abs(F.x) > 0.8 ? A : new Vector3(1, 0, 0)).normalize();
  F2.crossVectors(F, F1);
  const COLS = 30, ROWS = 7;
  const pos: number[] = [], to: number[] = [], col: number[] = [], skin: number[] = [], idx: number[] = [], open = new Vector3(), shut = new Vector3(), c = new Color(), c1 = new Color(tip);
  for (let i = 0; i <= COLS; i++) {
    const a = lerp(-spread, spread, i / COLS), k = a / spread, len = r * (1 - 0.22 * k * k);
    for (let j = 0; j <= ROWS; j++) {
      const u = j / ROWS, l = len * u;
      open.copy(A).multiplyScalar(Math.cos(a) * l).addScaledVector(B, Math.sin(a) * l).addScaledVector(D, r * (0.42 * u * u - 0.02 * Math.cos(k * 9)));
      shut.copy(F).multiplyScalar(l * 0.95).addScaledVector(F1, Math.sin(a) * r * 0.16 * Math.sin(u * 2.6)).addScaledVector(F2, Math.cos(a) * r * 0.12 * Math.sin(u * 2.6));
      pos.push(at[0] + open.x, at[1] + open.y, at[2] + open.z);
      to.push(shut.x - open.x, shut.y - open.y, shut.z - open.z);
      c.setHex(root).lerp(c1, u);
      col.push(c.r, c.g, c.b);
      skin.push((i / COLS) * hairs, u, 0, HAIR);
    }
  }
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
    const a = i * (ROWS + 1) + j, b = a + ROWS + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  // the other face: the same points again, so it is lit from its own side
  const n = pos.length / 3, m = idx.length;
  pos.push(...pos);
  to.push(...to);
  col.push(...col);
  skin.push(...skin);
  for (let i = 0; i < m; i += 3) idx.push(idx[i] + n, idx[i + 2] + n, idx[i + 1] + n);
  const g = surface(pos, col, skin, idx);
  g.setAttribute("aTo", new Float32BufferAttribute(to, 3));
  return g;
}

/** one stiff hair: where it stands, which way it points, how long it is */
export interface Bristle {
  at: V3;
  dir: V3;
  len: number;
}

/** Stiff bristles (a reef lobster's shell, the fringes of a mantis shrimp): thin, three-sided, drooping a little (`sag`). */
export function bristles(list: Bristle[], r: number, root: number, tip: number, sag = 0.12): BufferGeometry {
  const pos: number[] = [], col: number[] = [], skin: number[] = [], idx: number[] = [], c0 = new Color(root), c1 = new Color(tip), c = new Color();
  const d = new Vector3(), a = new Vector3(), b = new Vector3();
  for (const h of list) {
    const base = pos.length / 3;
    d.set(...h.dir).normalize();
    a.crossVectors(d, Math.abs(d.y) > 0.8 ? _u.set(1, 0, 0) : _u.set(0, 1, 0)).normalize();
    b.crossVectors(d, a);
    [0, 0.55, 1].forEach((u, row) => {
      const y = -sag * h.len * u * u, thick = r * (1 - 0.92 * u);
      c.copy(c0).lerp(c1, u);
      for (let j = 0; j < 3; j++) {
        const g = (j / 3) * Math.PI * 2, x = Math.cos(g) * thick, z = Math.sin(g) * thick;
        pos.push(h.at[0] + d.x * h.len * u + a.x * x + b.x * z, h.at[1] + d.y * h.len * u + a.y * x + b.y * z + y, h.at[2] + d.z * h.len * u + a.z * x + b.z * z);
        col.push(c.r, c.g, c.b);
        skin.push(0, 0, 0.9, CHITIN);
        if (row) {
          const p = base + (row - 1) * 3 + j, q = base + (row - 1) * 3 + ((j + 1) % 3);
          idx.push(p, q, p + 3, q, q + 3, p + 3);
        }
      }
    });
  }
  return surface(pos, col, skin, idx);
}

/**
 * A long, soft feeler in one skin that sways more and more toward its tip (joint kind 15: aJ.x how far out along it, aJ.y
 * which one). Its root stays put, so it never comes off the face.
 */
export function feeler(pts: V3[], r0: number, r1: number, paint: Loft["paint"], phase: number, o: { radial?: number; rings?: number; thin?: number } = {}): BufferGeometry {
  const radial = o.radial ?? 7, rings = o.rings ?? 9, n = pts.length - 1;
  const g = loft({ pts, r: pts.map((_, i) => lerp(r0, r1, Math.pow(i / n, 0.8))), radial, rings, paint, thin: o.thin ?? 0.8 }), count = g.getAttribute("position").count, a = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) a.set([clamp((Math.floor(i / radial) - 4) / (n * rings), 0, 1), phase, 0, 15], i * 4);
  g.setAttribute("aJ", new BufferAttribute(a, 4));
  return g;
}

/**
 * A ball of soft fluff (radii r, the down `len` long): balls inside each other, each a little bigger and thinner than the
 * last, on which skin.ts leaves only the tufts standing.
 */
export function fuzz(at: V3, r: V3, len: number, root: number, tip: number): BufferGeometry {
  const LAYERS = 20, pos: number[] = [], nor: number[] = [], col: number[] = [], skin: number[] = [], idx: number[] = [], c0 = new Color(root), c1 = new Color(tip), c = new Color();
  const ball = new SphereGeometry(1, 18, 12), p = ball.getAttribute("position"), n = p.count;
  for (let k = 0; k <= LAYERS; k++) {
    const t = k / LAYERS, base = pos.length / 3;
    c.copy(c0).lerp(c1, smoothstep(t, 0, 0.8));
    for (let i = 0; i < n; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      pos.push(at[0] + x * (r[0] + len * t), at[1] + y * (r[1] + len * t) - len * 0.18 * t * t, at[2] + z * (r[2] + len * t));
      nor.push(x, y, z);
      col.push(c.r, c.g, c.b);
      skin.push(x, y, t, FLUFF + 0.3 * z);
    }
    for (let i = 0; i < ball.index!.count; i++) idx.push(base + ball.index!.getX(i));
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setAttribute("aSkin", new Float32BufferAttribute(skin, 4));
  g.setIndex(idx);
  return g;
}
