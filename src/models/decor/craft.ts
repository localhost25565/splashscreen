// Builds things people made, piece by piece: squared beams, round spars and ropes, thin sheets (boards, sails, leaves),
// studs, coins and cut stones. Every vertex says what it is made of (`aCraft`), which scene/craftSkin.ts draws per pixel.
import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from "three";
import { TAU, type Solid } from "#models/reef/kit";
import { CRAFT } from "#scene/craftSkin";

export { CRAFT };
/** a color, or one worked out for each spot (u and v as the piece runs) */
export type Paint = number | ((u: number, v: number, p: Vector3, out: Color) => void);

const _c = new Color(), _q = new Vector3(), _m = new Vector3(), _t = new Vector3(), _n = new Vector3(), _b = new Vector3();

export interface Sheet {
  rows: number;
  cols: number;
  /** where the middle of the sheet runs, u and v 0..1 (its front faces du × dv) */
  at: (u: number, v: number, out: Vector3) => void;
  thick: number | ((u: number, v: number) => number);
  paint: Paint;
  /** the back, when it is not the same */
  back?: Paint;
  /** where on its skin a spot is (default: u and v) */
  skin?: (u: number, v: number) => [number, number];
  /** false where the sheet is torn away */
  keep?: (u: number, v: number) => boolean;
}

export class CraftMesher {
  protected readonly pos: number[] = [];
  protected readonly col: number[] = [];
  protected readonly craft: number[] = [];
  protected readonly idx: number[] = [];
  protected readonly face = new Map<number, Vector3>();
  protected readonly pairs: [number, number][] = [];
  protected readonly frame = new Matrix4();
  protected kind = 0;
  protected wide = 0;
  /** the third number of a sheet's cut edges, when it is not the same as its faces' (clear acrylic) */
  protected rim: number | null = null;

  /** what the pieces made after this are made of: `wide` is the third number of its skin, `own` tells one piece from the next (0..1) */
  of(kind: number, wide = 0, own = 0) {
    this.kind = kind + (own - Math.floor(own)) * 0.39;
    this.wide = wide;
    return this;
  }
  /** everything `make` builds is put in its place by `m` */
  moved(m: Matrix4, make: () => void) {
    const keep = this.frame.clone();
    this.frame.multiply(m);
    make();
    this.frame.copy(keep);
  }

  vert(p: Vector3, c: Color, a: number, b: number, n?: Vector3) {
    _q.copy(p).applyMatrix4(this.frame);
    this.pos.push(_q.x, _q.y, _q.z);
    this.col.push(c.r, c.g, c.b);
    this.craft.push(a, b, this.wide, this.kind);
    const i = this.pos.length / 3 - 1;
    if (n) this.face.set(i, n.clone().transformDirection(this.frame));
    return i;
  }
  tri(a: number, b: number, c: number) {
    this.idx.push(a, b, c);
  }
  protected hue(paint: Paint, u: number, v: number, p: Vector3) {
    if (typeof paint === "number") _c.setHex(paint);
    else paint(u, v, p, _c);
    return _c;
  }

  /** a thin sheet with two sides and closed edges, also round its holes */
  sheet(o: Sheet) {
    const { rows, cols } = o, at: Vector3[] = [], out: Vector3[] = [], w = cols + 1, thick = (u: number, v: number) => (typeof o.thick === "number" ? o.thick : o.thick(u, v));
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) o.at(i / rows, j / cols, at[i * w + j] = new Vector3());
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      _t.subVectors(at[Math.min(rows, i + 1) * w + j], at[Math.max(0, i - 1) * w + j]);
      _b.subVectors(at[i * w + Math.min(cols, j + 1)], at[i * w + Math.max(0, j - 1)]);
      _n.crossVectors(_t, _b);
      // (where the sheet runs to a point it has no way to face of its own: it takes its neighbor's)
      if (_n.lengthSq() < 1e-14) _n.copy(out[(i ? i - 1 : 0) * w + j] ?? out[out.length - 1] ?? _t.set(0, 1, 0));
      out.push(_n.clone().normalize());
    }
    for (let j = 0; j < w; j++) if (rows > 1 && out[j].dot(out[w + j]) < 0.2) out[j].copy(out[w + j]);
    const side = (s: number, i: number, j: number, paint: Paint, n?: Vector3) => {
      const u = i / rows, v = j / cols, k = i * w + j;
      _m.copy(at[k]).addScaledVector(out[k], (s * thick(u, v)) / 2);
      const [a, b] = o.skin?.(u, v) ?? [u, v];
      return this.vert(_m, this.hue(paint, u, v, _m), a, b, n);
    };
    const front: number[] = [], back: number[] = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) front.push(side(1, i, j, o.paint));
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) back.push(side(-1, i, j, o.back ?? o.paint));
    const there = (i: number, j: number) => i >= 0 && j >= 0 && i < rows && j < cols && (o.keep?.((i + 0.5) / rows, (j + 0.5) / cols) ?? true);
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      if (!there(i, j)) continue;
      const a = i * w + j, b = a + w;
      this.tri(front[a], front[b], front[a + 1]);
      this.tri(front[a + 1], front[b], front[b + 1]);
      this.tri(back[a], back[a + 1], back[b]);
      this.tri(back[a + 1], back[b + 1], back[b]);
      const rim = (i0: number, j0: number, i1: number, j1: number) => {
        const face = this.wide;
        this.wide = this.rim ?? face;
        const p = side(1, i0, j0, o.paint), q = side(1, i1, j1, o.paint), r = side(-1, i0, j0, o.paint), s = side(-1, i1, j1, o.paint);
        this.tri(p, q, r);
        this.tri(q, s, r);
      };
      if (!there(i - 1, j)) rim(i, j, i, j + 1);
      if (!there(i + 1, j)) rim(i + 1, j + 1, i + 1, j);
      if (!there(i, j - 1)) rim(i + 1, j, i, j);
      if (!there(i, j + 1)) rim(i, j + 1, i + 1, j + 1);
    }
  }

  /** a flat board: from `p`, one way `du` (its grain), the other `dv`, cut into `boards` boards */
  board(p: Vector3, du: Vector3, dv: Vector3, thick: number, boards: number, kind: number, paint: Paint, own = 0, back?: Paint) {
    const a = du.length(), b = dv.length();
    this.of(kind, boards > 0 ? b / boards : 0, own);
    this.sheet({ rows: 1, cols: 1, thick, paint, back, at: (u, v, o) => o.copy(p).addScaledVector(du, u).addScaledVector(dv, v), skin: (u, v) => [u * a, v * b * 0.9999] });
  }

  /** a squared beam along a line, or round a ring: `wide` across `up`, `high` along it, its edges eased by `ease` */
  beam(line: Vector3[], wide: number | ((u: number) => number), high: number | ((u: number) => number), up: Vector3 | ((u: number) => Vector3), paint: Paint, ease = 0.2) {
    const n = line.length, rows: number[][] = [], loop = n > 3 && line[0].distanceTo(line[n - 1]) < 1e-5;
    let along = 0;
    const ring = (i: number, cap: number) => {
      const u = i / (n - 1);
      _t.subVectors(line[i < n - 1 ? i + 1 : loop ? 1 : i], line[i ? i - 1 : loop ? n - 2 : 0]).normalize();
      _b.crossVectors(_t, typeof up === "function" ? up(u) : up).normalize();
      _n.crossVectors(_b, _t);
      const w = (typeof wide === "number" ? wide : wide(u)) / 2, h = (typeof high === "number" ? high : high(u)) / 2, r = Math.min(w, h) * ease * 2, out: number[] = [];
      let round = 0; // how far round the beam: the grain must run on over its edges
      // eight corners: each edge of the beam is a narrow bevel between two flat faces
      const at = [[w - r, h, 0, 1], [w, h - r, 1, 0], [w, r - h, 1, 0], [w - r, -h, 0, -1], [r - w, -h, 0, -1], [-w, r - h, -1, 0], [-w, h - r, -1, 0], [r - w, h, 0, 1], [w - r, h, 0, 1]];
      at.forEach(([x, y, nx, ny], k) => {
        _m.copy(line[i]).addScaledVector(_b, x).addScaledVector(_n, y);
        const f = new Vector3().addScaledVector(_b, nx).addScaledVector(_n, ny);
        if (cap) f.copy(_t).multiplyScalar(cap);
        if (k) round += Math.hypot(x - at[k - 1][0], y - at[k - 1][1]);
        out.push(this.vert(_m, this.hue(paint, u, k / 8, _m), cap ? x : along, cap ? y : round, f));
      });
      return out;
    };
    for (let i = 0; i < n; i++) {
      if (i) along += line[i].distanceTo(line[i - 1]);
      rows.push(ring(i, 0));
    }
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k < 8; k++) {
      const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k], d = rows[i + 1][k + 1];
      this.tri(a, b, c);
      this.tri(b, d, c);
    }
    if (loop) return; // (a ring has no ends to close)
    const s = ring(0, -1), e = ring(n - 1, 1);
    for (let k = 1; k < 7; k++) {
      this.tri(s[0], s[k + 1], s[k]);
      this.tri(e[0], e[k], e[k + 1]);
    }
  }

  /** a round spar, rope, horn or pipe along a line, closed at both ends */
  tube(line: Vector3[], rad: number | ((u: number) => number), sides: number, paint: Paint, o: { squash?: number; up?: Vector3 } = {}) {
    const n = line.length, rows: number[][] = [], rope = Math.floor(this.kind) === CRAFT.ROPE;
    // (its grain, or its staves, run straight along it: they are spaced by its widest place)
    const girth = Math.max(...line.map((_, i) => (typeof rad === "number" ? rad : rad(i / (n - 1))))) * TAU;
    let along = 0;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), r = typeof rad === "number" ? rad : rad(u);
      if (i) along += line[i].distanceTo(line[i - 1]);
      _t.subVectors(line[Math.min(n - 1, i + 1)], line[Math.max(0, i - 1)]).normalize();
      if (!i) _n.crossVectors(_t, o.up ?? (Math.abs(_t.y) > 0.9 ? _q.set(1, 0, 0) : _q.set(0, 1, 0))).normalize();
      else _n.addScaledVector(_t, -_n.dot(_t)).normalize();
      _b.crossVectors(_t, _n);
      const row: number[] = [];
      for (let k = 0; k <= sides; k++) {
        const w = (k / sides) * TAU;
        _m.copy(line[i]).addScaledVector(_n, Math.cos(w) * r).addScaledVector(_b, Math.sin(w) * r * (o.squash ?? 1));
        row.push(this.vert(_m, this.hue(paint, u, k / sides, _m), along, (k / sides) * (rope ? 1 : girth * 0.99999)));
      }
      this.pairs.push([row[0], row[sides]]);
      rows.push(row);
    }
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k < sides; k++) {
      const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k], d = rows[i + 1][k + 1];
      this.tri(a, b, c);
      this.tri(b, d, c);
    }
    for (const end of [0, n - 1]) {
      const u = end ? 1 : 0, r = typeof rad === "number" ? rad : rad(u);
      if (r < 1e-4) continue;
      const mid = this.vert(line[end], this.hue(paint, u, 0, line[end]), 0, 0), ring = rows[end].map((q) => {
        const i = this.pos.length / 3;
        for (let k = 0; k < 3; k++) {
          this.pos.push(this.pos[q * 3 + k]);
          this.col.push(this.col[q * 3 + k]);
        }
        this.craft.push(this.craft[q * 4], r, this.wide, this.kind);
        return i;
      });
      for (let k = 0; k < sides; k++) end ? this.tri(mid, ring[k], ring[k + 1]) : this.tri(mid, ring[k + 1], ring[k]);
    }
  }
  /** a straight one */
  rod(a: Vector3, b: Vector3, rad: number | ((u: number) => number), sides: number, paint: Paint, steps = 1) {
    this.tube(Array.from({ length: steps + 1 }, (_, i) => a.clone().lerp(b, i / steps)), rad, sides, paint);
  }
  /** something turned on a lathe: [how far along `axis` from `p`, how wide there] */
  turned(p: Vector3, axis: Vector3, profile: [number, number][], sides: number, paint: Paint) {
    this.tube(profile.map(([h]) => p.clone().addScaledVector(axis, h)), (u) => profile[Math.round(u * (profile.length - 1))][1], sides, paint);
  }

  /** a ball, or an egg (r along x, y, z) */
  ball(p: Vector3, r: number | Vector3, sides: number, rings: number, paint: Paint) {
    const rr = typeof r === "number" ? _t.set(r, r, r).clone() : r, rows: number[][] = [];
    for (let i = 0; i <= rings; i++) {
      const row: number[] = [], f = (i / rings) * Math.PI;
      for (let k = 0; k <= sides; k++) {
        const w = (k / sides) * TAU, n = new Vector3(Math.sin(f) * Math.cos(w), Math.cos(f), Math.sin(f) * Math.sin(w));
        _m.copy(n).multiply(rr).add(p);
        row.push(this.vert(_m, this.hue(paint, i / rings, k / sides, _m), (i / rings) * rr.y * Math.PI, (k / sides) * TAU * rr.x, n.clone().divide(rr).normalize()));
      }
      rows.push(row);
    }
    for (let i = 0; i < rings; i++) for (let k = 0; k < sides; k++) {
      const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k], d = rows[i + 1][k + 1];
      if (i) this.tri(a, b, c);
      if (i < rings - 1) this.tri(b, d, c);
    }
  }
  /** the round head of a nail or rivet, standing out of a surface facing `n` */
  stud(p: Vector3, n: Vector3, r: number, paint: Paint, sides = 7) {
    const f = n.clone().normalize(), x = new Vector3().crossVectors(f, Math.abs(f.y) > 0.9 ? _t.set(1, 0, 0) : _t.set(0, 1, 0)).normalize(), y = new Vector3().crossVectors(f, x);
    const ring = (h: number, w: number) => Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * TAU, d = new Vector3().addScaledVector(x, Math.cos(a)).addScaledVector(y, Math.sin(a));
      _m.copy(p).addScaledVector(d, w * r).addScaledVector(f, h * r);
      return this.vert(_m, this.hue(paint, 0, 0, _m), _m.x, _m.y, d.multiplyScalar(w).addScaledVector(f, 0.25 + h));
    });
    const low = ring(-0.1, 1), high = ring(0.5, 0.72);
    _m.copy(p).addScaledVector(f, r * 0.75);
    const top = this.vert(_m, this.hue(paint, 0, 0, _m), _m.x, _m.y, f);
    for (let k = 0; k < sides; k++) {
      const e = (k + 1) % sides;
      this.tri(low[k], low[e], high[k]);
      this.tri(low[e], high[e], high[k]);
      this.tri(high[k], high[e], top);
    }
  }
  /** a coin lying at `p`, facing `n` */
  coin(p: Vector3, n: Vector3, r: number, thick: number, paint: Paint, own: number, sides = 14) {
    const f = n.clone().normalize(), x = new Vector3().crossVectors(f, Math.abs(f.y) > 0.9 ? _t.set(1, 0, 0) : _t.set(0, 1, 0)).normalize(), y = new Vector3().crossVectors(f, x);
    const ring = (h: number, coin: boolean, dir?: number) => Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * TAU, d = new Vector3().addScaledVector(x, Math.cos(a)).addScaledVector(y, Math.sin(a));
      _m.copy(p).addScaledVector(d, r).addScaledVector(f, h);
      return this.vert(_m, this.hue(paint, 0, 0, _m), coin ? Math.cos(a) : 0, coin ? Math.sin(a) : 0, dir ? f.clone().multiplyScalar(dir) : d);
    });
    this.of(CRAFT.GOLD, 0, own);
    const a = ring(-thick / 2, false), b = ring(thick / 2, false);
    this.of(CRAFT.GOLD, 1, own);
    const top = ring(thick / 2, true, 1), low = ring(-thick / 2, true, -1);
    for (let k = 0; k < sides; k++) {
      const e = (k + 1) % sides;
      this.tri(a[k], a[e], b[k]);
      this.tri(a[e], b[e], b[k]);
      if (k > 0 && k < sides - 1) {
        this.tri(top[0], top[k], top[e]);
        this.tri(low[0], low[e], low[k]);
      }
    }
  }
  /** a brilliant-cut stone: a flat table, a girdle and a point below, every facet flat */
  gem(p: Vector3, up: Vector3, r: number, paint: Paint, own: number) {
    this.of(CRAFT.GEM, 0, own);
    const f = up.clone().normalize(), x = new Vector3().crossVectors(f, Math.abs(f.y) > 0.9 ? _t.set(1, 0, 0) : _t.set(0, 1, 0)).normalize(), y = new Vector3().crossVectors(f, x), N = 8;
    const at = (h: number, w: number, k: number) => {
      const a = (k / N) * TAU;
      return p.clone().addScaledVector(f, h * r).addScaledVector(x, Math.cos(a) * w * r).addScaledVector(y, Math.sin(a) * w * r);
    };
    const flat = (...q: Vector3[]) => {
      const v = q.map((o) => this.vert(o, this.hue(paint, 0, 0, o), o.x, o.y));
      for (let k = 1; k + 1 < v.length; k++) this.tri(v[0], v[k], v[k + 1]);
    };
    flat(...Array.from({ length: N }, (_, k) => at(0.34, 0.56, k)));
    for (let k = 0; k < N; k++) {
      flat(at(0.34, 0.56, k), at(0, 1, k + 0.5), at(0.34, 0.56, k + 1));
      flat(at(0, 1, k - 0.5), at(0, 1, k + 0.5), at(0.34, 0.56, k));
      flat(at(0, 1, k + 0.5), at(0, 1, k - 0.5), at(-0.75, 0, 0));
    }
  }

  /** a carved solid (reef/kit.ts carve), painted by `paint`; `skin` gives the three numbers of its skin */
  solid(s: Solid, kind: number, paint: (p: Vector3, n: Vector3, open: number, out: Color) => void, skin: (p: Vector3, n: Vector3, open: number) => [number, number, number]) {
    const base = this.pos.length / 3;
    s.at.forEach((p, i) => {
      paint(p, s.out[i], s.open[i], _c);
      const [a, b, w] = skin(p, s.out[i], s.open[i]);
      this.of(kind, w);
      this.vert(p, _c, a, b);
    });
    for (let i = 0; i < s.tris.length; i += 3) this.tri(base + s.tris[i], base + s.tris[i + 1], base + s.tris[i + 2]);
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.col, 3));
    g.setAttribute("aCraft", new Float32BufferAttribute(this.craft, 4));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    const n = g.getAttribute("normal");
    for (const [i, j] of this.pairs) {
      _n.set(n.getX(i) + n.getX(j), n.getY(i) + n.getY(j), n.getZ(i) + n.getZ(j)).normalize();
      n.setXYZ(i, _n.x, _n.y, _n.z);
      n.setXYZ(j, _n.x, _n.y, _n.z);
    }
    for (const [i, f] of this.face) n.setXYZ(i, f.x, f.y, f.z);
    return g;
  }
}
