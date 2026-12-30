// Stonework for ornaments: walls laid stone by stone round any outline (a round tower, a keep with rounded corners), with
// arched openings, battlements and slate roofs. Every stone is a worn, pillowed block of its own shade in a dark joint,
// the way a painted resin or carved ornament looks, so it reads as stone with or without the showcase look's fine grain.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, MathUtils, SplineCurve, Vector2, Vector3 } from "three";
import { valueNoise } from "#models/critters/kit";
import { rng } from "#models/geo";
import { weld } from "./kit";

const { smoothstep, lerp } = MathUtils;
const TAU = Math.PI * 2;

/** a point on an outline: where it is and which way is out, `s` along it (counterclockwise from the front, seen from above) */
export type Outline = { length: number; corners: number[]; at: (s: number) => [x: number, z: number, nx: number, nz: number] };

export function roundOutline(cx: number, cz: number, r: number): Outline {
  return { length: TAU * r, corners: [], at: (s) => [cx + Math.sin(s / r) * r, cz + Math.cos(s / r) * r, Math.sin(s / r), Math.cos(s / r)] };
}

/** a rectangle with softly rounded corners: half-width a, half-depth b */
export function boxOutline(cx: number, cz: number, a: number, b: number, r = 0.025): Outline {
  const arc = (r * Math.PI) / 2, sides = [2 * (a - r), 2 * (b - r), 2 * (a - r), 2 * (b - r)], length = 4 * arc + sides[0] * 2 + sides[1] * 2;
  const dirs: [number, number, number, number][] = [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0]]; // along (x, z), out (x, z)
  const corners: number[] = [];
  let c = sides[0] / 2 + arc / 2;
  for (let i = 0; i < 4; i++) {
    corners.push(c);
    c += arc + sides[(i + 1) % 4];
  }
  return {
    length, corners,
    at: (s) => {
      let k = (((s + sides[0] / 2) % length) + length) % length;
      for (let i = 0; i < 4; i++) {
        const [ax, az, ox, oz] = dirs[i], half = sides[i] / 2, far = i % 2 ? a : b;
        if (k <= sides[i]) return [cx + ax * (k - half) + ox * far, cz + az * (k - half) + oz * far, ox, oz];
        k -= sides[i];
        if (k <= arc) {
          const t = k / r, nx = ox * Math.cos(t) + ax * Math.sin(t), nz = oz * Math.cos(t) + az * Math.sin(t);
          return [cx + ax * half + ox * (far - r) + nx * r, cz + az * half + oz * (far - r) + nz * r, nx, nz];
        }
        k -= arc;
      }
      return [cx, cz + b, 0, 1];
    },
  };
}

/** an arched opening in a wall: its middle along the outline, its foot, half-width, and height up to where the arch springs */
export interface Opening {
  s: number;
  y: number;
  w: number;
  h: number;
  /** how wide the stones that frame it are */
  frame: number;
  /** boards of a wooden door */
  planks?: number;
}

export interface WallSpec {
  y0: number;
  y1: number;
  course: number;
  stone: number;
  /** how far the stones stand out of the joints */
  depth?: number;
  /** how far the wall leans out at height y */
  lean?: (y: number) => number;
  openings?: Opening[];
}

type Map3 = (u: number, v: number, d: number, out: Vector3) => void;

export class Masonry {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly idx: number[] = [];
  private readonly r: () => number;
  private readonly c = new Color();
  private readonly t = new Color();
  private readonly p = new Vector3();

  constructor(private readonly seed: number, private readonly stones: number[], private readonly joint: number) {
    this.r = rng(seed);
  }

  private vert(p: Vector3, c: Color) {
    this.pos.push(p.x, p.y, p.z);
    this.col.push(c.r, c.g, c.b);
    return this.pos.length / 3 - 1;
  }

  /** the shade of the next stone */
  private shade(out: Color) {
    return out.setHex(this.stones[Math.floor(this.r() * this.stones.length)]).multiplyScalar(0.86 + this.r() * 0.28);
  }

  /** age: damp and algae climbing from the foot, soot-dark patches, chalky wear where it stands out */
  private weather(p: Vector3, c: Color, out: number) {
    const n = valueNoise(p.x * 5, p.y * 4, p.z * 5, this.seed), f = valueNoise(p.x * 17, p.y * 17, p.z * 17, this.seed + 3);
    c.multiplyScalar(0.7 + 0.5 * n);
    c.lerp(this.t.setHex(0xc9bfa6), out * smoothstep(f, 0.55, 0.95) * 0.45);
    c.lerp(this.t.setHex(0x4c5a2c), smoothstep(n + 0.55 - p.y * 1.25, 0.55, 1.05) * 0.7);
  }

  /** one stone: a block pillowed at its edges, between joints at depth 0. `cuts`: extra points across it (0..1) to bend at */
  block(map: Map3, u0: number, u1: number, v0: number, v1: number, depth: number, cuts: number[] = [], color?: number) {
    const w = Math.abs(u1 - u0), h = Math.abs(v1 - v0), e = 0.011;
    const bu = Math.min(0.3, e / Math.max(w, 1e-4)), bv = Math.min(0.3, e / Math.max(h, 1e-4));
    const us = [0, bu, ...cuts.filter((k) => k > bu + 0.04 && k < 0.96 - bu), 1 - bu, 1], vs = [0, bv, 1 - bv, 1];
    const base = this.pos.length / 3, stone = new Color();
    if (color === undefined) this.shade(stone);
    else stone.setHex(color).multiplyScalar(0.8 + this.r() * 0.4);
    const deep = depth * (0.8 + this.r() * 0.4), j = () => (this.r() - 0.5) * 0.004;
    for (let b = 0; b < 4; b++) {
      for (let a = 0; a < us.length; a++) {
        const edge = a === 0 || b === 0 || a === us.length - 1 || b === 3;
        map(lerp(u0, u1, us[a]) + (edge ? 0 : j()), lerp(v0, v1, vs[b]) + (edge ? 0 : j()), edge ? 0 : deep + j() * 0.7, this.p);
        if (edge) this.c.setHex(this.joint);
        else this.c.copy(stone).multiplyScalar(b === 2 ? 1.1 : 0.92);
        this.weather(this.p, this.c, edge ? 0 : 1);
        this.vert(this.p, this.c);
      }
    }
    const n = us.length;
    for (let b = 0; b < 3; b++) for (let a = 0; a + 1 < n; a++) {
      const i = base + b * n + a;
      this.idx.push(i, i + 1, i + n, i + 1, i + n + 1, i + n);
    }
  }

  /** a loose block, all six sides: battlements, steps, sills. `size` is width (along the wall), height, depth */
  chunk(at: [number, number, number], size: [number, number, number], yaw = 0, color?: number) {
    const g = weld(new BoxGeometry(1, 1, 1, 2, 2, 2)), q = g.getAttribute("position") as BufferAttribute, base = this.pos.length / 3;
    const stone = new Color(), cs = Math.cos(yaw), sn = Math.sin(yaw), e = Math.min(0.007, Math.min(...size) * 0.12);
    if (color === undefined) this.shade(stone);
    else stone.setHex(color).multiplyScalar(0.85 + this.r() * 0.3);
    for (let i = 0; i < q.count; i++) {
      const k = [q.getX(i), q.getY(i), q.getZ(i)], far = k.filter((x) => Math.abs(x) > 0.4).length;
      const [x, y, z] = k.map((x, a) => x * size[a] - (Math.abs(x) > 0.4 && far > 1 ? Math.sign(x) * e * (far === 2 ? 1 : 1.5) * (0.6 + this.r() * 0.8) : 0));
      this.p.set(at[0] + x * cs + z * sn, at[1] + y, at[2] - x * sn + z * cs);
      this.c.copy(stone).multiplyScalar(far > 1 ? 1.12 : 0.95).multiplyScalar(k[1] < -0.4 ? 0.6 : 1);
      this.weather(this.p, this.c, far > 1 ? 1 : 0.4);
      this.vert(this.p, this.c);
    }
    const ix = g.index!;
    for (let i = 0; i < ix.count; i++) this.idx.push(base + ix.getX(i));
    g.dispose();
  }

  /** a wall laid in courses round an outline */
  wall(o: Outline, w: WallSpec) {
    const lean = w.lean ?? (() => 0), depth = w.depth ?? 0.014;
    const map: Map3 = (s, y, d, out) => {
      const [x, z, nx, nz] = o.at(s), k = lean(y) + d;
      out.set(x + nx * k, y, z + nz * k);
    };
    const rows = Math.max(1, Math.round((w.y1 - w.y0) / w.course)), ch = (w.y1 - w.y0) / rows;
    for (let i = 0; i < rows; i++) {
      const y0 = w.y0 + i * ch, y1 = y0 + ch;
      // where the joints fall: long and short stones by turns at the corners, the rest shared out between them
      const joints: number[] = [];
      if (o.corners.length) {
        const q = [0.38, 0.72].map((k) => k * w.stone);
        o.corners.forEach((c, k) => {
          const next = k + 1 < o.corners.length ? o.corners[k + 1] : o.corners[0] + o.length;
          const a = c + q[(i + k) % 2], b = next - q[(i + k) % 2], n = Math.max(1, Math.round((b - a) / w.stone));
          for (let j = 0; j <= n; j++) joints.push(lerp(a, b, j / n) + (j > 0 && j < n ? (this.r() - 0.5) * w.stone * 0.35 : 0));
        });
        joints.push(joints[0] + o.length);
      } else {
        const n = Math.max(5, Math.round(o.length / w.stone)), off = (i % 2) * 0.5 + this.r() * 0.15;
        const inner = Array.from({ length: n }, (_, j) => ((j + off + (this.r() - 0.5) * 0.3) / n) * o.length);
        joints.push(...inner, inner[0] + o.length);
      }
      for (let j = 0; j + 1 < joints.length; j++) this.lay(o, map, joints[j], joints[j + 1], y0, y1, depth, w.openings ?? []);
    }
    for (const k of w.openings ?? []) this.frame(map, k, depth);
    this.core(o, w.y0, w.y1, lean);
  }

  /** lay one stone, cut back where it would cover an opening */
  private lay(o: Outline, map: Map3, a: number, b: number, y0: number, y1: number, depth: number, openings: Opening[]) {
    const mid = (y0 + y1) / 2;
    for (const k of openings) {
      const over = mid - (k.y + k.h), r = k.w + k.frame * 0.55;
      if (mid < k.y || over > r) continue;
      const half = over > 0 ? Math.sqrt(r * r - over * over) : r;
      for (const turn of [-o.length, 0, o.length]) {
        const l = k.s + turn - half, e = k.s + turn + half;
        if (b <= l || a >= e) continue;
        if (l - a > 0.012) this.lay(o, map, a, l, y0, y1, depth, []);
        if (b - e > 0.012) this.lay(o, map, e, b, y0, y1, depth, []);
        return;
      }
    }
    const cuts: number[] = [];
    for (const c of o.corners) for (const turn of [0, o.length]) for (const d of [-0.02, 0, 0.02]) {
      const f = (c + turn + d - a) / (b - a);
      if (f > 0 && f < 1) cuts.push(f);
    }
    if (!o.corners.length) cuts.push(0.5);
    this.block(map, a, b, y0, y1, depth, cuts);
  }

  /** the stones round an opening, and the dark hollow (or the door) in it */
  private frame(map: Map3, k: Opening, depth: number) {
    const spring = k.y + k.h, out = depth * 1.75, n = k.w > 0.06 ? 9 : 5, seg = 10;
    const arch: Map3 = (a, r, d, o) => map(k.s + Math.sin(a) * r, spring + Math.cos(a) * r, d, o);
    for (let i = 0; i < n; i++) this.block(arch, -Math.PI / 2 + (i / n) * Math.PI, -Math.PI / 2 + ((i + 1) / n) * Math.PI, k.w, k.w + k.frame * (i === (n - 1) / 2 ? 1.25 : 1), out, [0.5]);
    const m = Math.max(1, Math.round(k.h / 0.055));
    for (const side of [-1, 1]) for (let i = 0; i < m; i++) {
      const wide = k.frame * (i % 2 ? 1 : 1.3), a = side < 0 ? k.s - k.w - wide : k.s + k.w;
      this.block(map, a, a + wide, k.y + (i / m) * k.h, k.y + ((i + 1) / m) * k.h, out);
    }
    // its sides run back into the dark
    const line: [number, number][] = [[k.s - k.w, k.y], [k.s - k.w, spring]];
    for (let i = 1; i < seg; i++) line.push([k.s - Math.cos((i / seg) * Math.PI) * k.w, spring + Math.sin((i / seg) * Math.PI) * k.w]);
    line.push([k.s + k.w, spring], [k.s + k.w, k.y]);
    const base = this.pos.length / 3, back = -0.05;
    for (const [s, y] of line) {
      map(s, y, 0.004, this.p);
      this.vert(this.p, this.c.setHex(this.joint));
      map(s, y, back, this.p);
      this.vert(this.p, this.c.setHex(0x0b0a09));
    }
    for (let i = 0; i + 1 < line.length; i++) {
      const a = base + i * 2;
      this.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const fan = this.pos.length / 3;
    for (const [s, y] of line) {
      map(s, y, back, this.p);
      this.vert(this.p, this.c.setHex(0x0b0a09));
    }
    for (let i = 1; i + 1 < line.length; i++) this.idx.push(fan, fan + i + 1, fan + i);
    for (let i = 0; i < (k.planks ?? 0); i++) {
      const u = (-1 + (2 * i) / k.planks!) * k.w, v = (-1 + (2 * (i + 1)) / k.planks!) * k.w, top = spring + Math.sqrt(Math.max(0, k.w * k.w - Math.min(u * u, v * v))) * 0.97;
      this.block((s, y, d, o) => map(k.s + s, y, back + 0.016 + d, o), u, v, k.y, top, 0.01, [], 0x5a3c22);
    }
  }

  /** a dark lining just inside the wall, so no joint lets light through */
  private core(o: Outline, y0: number, y1: number, lean: (y: number) => number) {
    const n = o.corners.length ? 32 : 18, base = this.pos.length / 3, deep = o.corners.length ? -0.055 : -0.058;
    for (const y of [y0, y1]) for (let i = 0; i < n; i++) {
      const [x, z, nx, nz] = o.at((i / n) * o.length), k = lean(y) + deep;
      this.vert(this.p.set(x + nx * k, y, z + nz * k), this.c.setHex(0x0b0a09));
    }
    for (let i = 0; i < n; i++) {
      const a = base + i, b = base + ((i + 1) % n);
      this.idx.push(a, b, a + n, b, b + n, a + n);
    }
  }

  /** battlements round the top of a wall: a parapet on a jutting course, a floor inside it, and a tooth on every other stone */
  battlements(o: Outline, y: number, out: number, count: number, tooth: [h: number, low: number]) {
    const step = o.length / count, thick = 0.04;
    for (let i = 0; i < count; i++) {
      const s = (i + 0.5) * step, [x, z, nx, nz] = o.at(s), yaw = Math.atan2(nx, nz), k = out - thick / 2, wide = step * (1 + (o.corners.length ? 0.05 : out / (o.length / TAU))) + 0.004;
      this.chunk([x + nx * k, y + tooth[1] / 2, z + nz * k], [wide, tooth[1], thick], yaw);
      if (i % 2 === 0) this.chunk([x + nx * k, y + (tooth[0] + tooth[1] * 0.5) / 2, z + nz * k], [wide * 0.94, tooth[0] - tooth[1] * 0.5, thick * 1.06], yaw);
    }
    const [cx, cz] = this.middle(o), n = 28, base = this.pos.length / 3;
    this.vert(this.p.set(cx, y + 0.012, cz), this.shade(this.c).multiplyScalar(0.6));
    for (let i = 0; i < n; i++) {
      const [x, z, nx, nz] = o.at((i / n) * o.length);
      this.vert(this.p.set(x + nx * (out - 0.02), y + 0.008, z + nz * (out - 0.02)), this.c.setHex(this.joint));
    }
    for (let i = 0; i < n; i++) this.idx.push(base, base + 1 + i, base + 1 + ((i + 1) % n));
  }

  private middle(o: Outline): [number, number] {
    const a = o.at(0), b = o.at(o.length / 2);
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  }

  /** a pointed roof of overlapping slates, flaring a little at the eaves, with a finial */
  spire(cx: number, cz: number, y0: number, y1: number, r: number, tones: number[]) {
    const rows = Math.max(5, Math.round((y1 - y0) / 0.055)), h = y1 - y0;
    const rad = (t: number) => r * (Math.pow(1 - t, 1.12) * 0.94 + 0.06 * Math.pow(1 - Math.min(1, t * 3), 2)) + 0.004;
    const put = (a: number, t: number, d: number) => this.p.set(cx + Math.sin(a) * (rad(t) + d), y0 + t * h + d * 0.35, cz + Math.cos(a) * (rad(t) + d));
    for (let i = 0; i < rows; i++) {
      const t0 = i / rows, t1 = Math.min(0.995, (i + 1.45) / rows), n = Math.max(6, Math.round((TAU * rad(t0)) / 0.066));
      for (let j = 0; j < n; j++) {
        const a0 = ((j + (i % 2) * 0.5) / n) * TAU, da = (TAU / n) * 0.985, base = this.pos.length / 3, drop = (this.r() - 0.3) * 0.16 / rows, lift = 0.01 + this.r() * 0.006;
        const slate = new Color(tones[Math.floor(this.r() * tones.length)]).multiplyScalar(0.8 + this.r() * 0.45);
        const M = 4;
        for (const row of [0, 1, 2]) for (let m = 0; m <= M; m++) {
          // the lower edge is cut round, with a thickness that catches the light
          const f = m / M, round = Math.pow(Math.abs(f - 0.5) * 2, 2.4) * 0.3 / rows;
          const t = row === 2 ? t1 : t0 + round - drop;
          put(a0 + da * f, Math.max(0, t), row === 0 ? lift - 0.012 : row === 1 ? lift : 0.001);
          this.c.copy(slate).multiplyScalar(row === 0 ? 0.35 : row === 1 ? 1.2 : 0.7);
          const g = valueNoise(this.p.x * 9, this.p.y * 7, this.p.z * 9, this.seed + 21);
          this.c.lerp(this.t.setHex(0x5b6a34), smoothstep(g, 0.62, 0.9) * 0.55).multiplyScalar(0.75 + 0.45 * g);
          this.vert(this.p, this.c);
        }
        const W = M + 1;
        for (let k = 0; k < 2; k++) for (let m = 0; m < M; m++) {
          const a = base + k * W + m;
          this.idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W);
        }
      }
    }
    // the dark boards under the slates: without them, light shows through the joints
    const ring = 26, up = 14, under = this.pos.length / 3;
    for (let i = 0; i <= up; i++) for (let j = 0; j < ring; j++) {
      put((j / ring) * TAU, (i / up) * 0.985, -0.003);
      this.vert(this.p, this.c.setHex(0x14161a));
    }
    for (let i = 0; i < up; i++) for (let j = 0; j < ring; j++) {
      const a = under + i * ring + j, b = under + i * ring + ((j + 1) % ring);
      this.idx.push(a, b, a + ring, b, b + ring, a + ring);
    }
    // the eaves, closed from below, and the finial: a turned stem, a ball and a point
    const n = 24, base = this.pos.length / 3;
    this.vert(this.p.set(cx, y0 + 0.02, cz), this.c.setHex(0x1a1611));
    for (let i = 0; i < n; i++) this.vert(this.p.set(cx + Math.sin((i / n) * TAU) * (r + 0.006), y0 + 0.004, cz + Math.cos((i / n) * TAU) * (r + 0.006)), this.c.setHex(0x2a241c));
    for (let i = 0; i < n; i++) this.idx.push(base, base + 1 + ((i + 1) % n), base + 1 + i);
    this.lathe(cx, cz, y1 - 0.035, [[0.02, 0], [0.013, 0.02], [0.012, 0.035], [0.024, 0.046], [0.028, 0.06], [0.021, 0.076], [0.009, 0.086], [0.006, 0.12], [0.0005, 0.155]], 0x8b7a4e);
  }

  /** a small turned shape on a vertical axis: [radius, height] from the bottom up */
  lathe(cx: number, cz: number, y: number, line: [number, number][], color: number) {
    const n = 22, base = this.pos.length / 3;
    line = new SplineCurve(line.map(([r, h]) => new Vector2(r, h))).getPoints(line.length * 3).map((p) => [Math.max(0.0004, p.x), p.y]);
    for (const [r, h] of line) for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      this.vert(this.p.set(cx + Math.sin(a) * r, y + h, cz + Math.cos(a) * r), this.c.setHex(color).multiplyScalar(0.75 + 0.5 * valueNoise(this.p.x * 30, this.p.y * 30, this.p.z * 30, 4)));
    }
    for (let k = 0; k + 1 < line.length; k++) for (let i = 0; i < n; i++) {
      const a = base + k * n + i, b = base + k * n + ((i + 1) % n);
      this.idx.push(a, b, a + n, b, b + n, a + n);
    }
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}
