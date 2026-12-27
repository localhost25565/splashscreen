// Builds the gear, the basking platform and the breeder box: molded boxes with eased edges, parts turned on a lathe,
// suction cups, coils, cords and clear acrylic. Every vertex says what it is made of (`aGear`), which scene/gearSkin.ts
// draws per pixel. What is clear goes in a group of its own, drawn with a see-through material.
import { Box3, type BufferGeometry, Matrix4, Vector3 } from "three";
import { CraftMesher, type Paint } from "#models/decor/craft";
import { TAU, v3 } from "#models/reef/kit";
import { GEAR, PRINT } from "#scene/gearSkin";

export { GEAR, PRINT, TAU, v3 };
export type { Paint };

/** the way a cord takes out of the tank, from where it leaves a model (in the model's own space); `r`: how thick it is */
export type Route = (from: Vector3, r: number) => Vector3[];

export const BLACK = 0x1b1f22, CHARCOAL = 0x2c3236, STEEL = 0x9aa3a8, VINYL = 0xc9dcda, ACRYLIC = 0xbfe0e2;
const X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1);

/** the matrix that stands a piece built along y on `at`, facing along `axis` */
export const facing = (at: Vector3, axis: Vector3) => {
  const y = axis.clone().normalize(), x = new Vector3().crossVectors(y, Math.abs(y.z) > 0.9 ? Y : Z).normalize(), z = new Vector3().crossVectors(x, y);
  return new Matrix4().makeBasis(x, y, z).setPosition(at);
};

/** points round a smooth line through `pts`, `n` of them */
export function curve(pts: Vector3[], n: number): Vector3[] {
  // (evenly spaced in length, so a cord's rings are too)
  const fine: Vector3[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], l = p1.distanceTo(p2);
    const m1 = p2.clone().sub(p0).multiplyScalar(l / Math.max(1e-6, p1.distanceTo(p0) + l)), m2 = p3.clone().sub(p1).multiplyScalar(l / Math.max(1e-6, l + p3.distanceTo(p2)));
    for (let k = 0; k < 16; k++) {
      const t = k / 16, t2 = t * t, t3 = t2 * t;
      fine.push(new Vector3().addScaledVector(p1, 2 * t3 - 3 * t2 + 1).addScaledVector(m1, t3 - 2 * t2 + t).addScaledVector(p2, -2 * t3 + 3 * t2).addScaledVector(m2, t3 - t2));
    }
  }
  fine.push(pts[pts.length - 1].clone());
  const far = [0];
  for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + fine[i].distanceTo(fine[i - 1]));
  const out: Vector3[] = [];
  for (let k = 0, i = 0; k <= n; k++) {
    const want = (far[far.length - 1] * k) / n;
    while (i < fine.length - 2 && far[i + 1] < want) i++;
    out.push(fine[i].clone().lerp(fine[i + 1], Math.min(1, (want - far[i]) / Math.max(1e-9, far[i + 1] - far[i]))));
  }
  return out;
}

/** the points of a finely drawn line that it takes to keep its shape: one for every few degrees it turns */
function bends(line: Vector3[]): Vector3[] {
  const out = [line[0]], way = line[1].clone().sub(line[0]).normalize(), d = new Vector3();
  for (let i = 1; i + 1 < line.length; i++) {
    d.subVectors(line[i + 1], line[i]).normalize();
    if (d.dot(way) > 0.988 && line[i].distanceTo(out[out.length - 1]) < 0.6) continue;
    out.push(line[i]);
    way.copy(d);
  }
  out.push(line[line.length - 1]);
  return out;
}

export interface BoxShape {
  /** how round its four upright edges are */
  corner?: number;
  /** ... and its top and bottom edges */
  ease?: number;
  /** how much smaller its top is, across and front to back (1 = the same) */
  top?: [number, number];
  /** ... and how far the top is shifted that way */
  lean?: [number, number];
}

export class GearMesher extends CraftMesher {
  private readonly clearIdx: number[] = [];
  private body: Box3 | null = null;

  override tri(a: number, b: number, c: number) {
    if (this.kind >= GEAR.CLEAR) this.clearIdx.push(a, b, c);
    else super.tri(a, b, c);
  }

  /** how many vertices there are so far, and new skin (its first two numbers) for those made since */
  mark() {
    return this.pos.length / 3;
  }
  reskin(from: number, skin: (p: Vector3) => [number, number]) {
    // (in the space the piece was made in)
    const back = this.frame.clone().invert(), p = new Vector3();
    for (let i = from; i < this.pos.length / 3; i++) [this.craft[i * 4], this.craft[i * 4 + 1]] = skin(p.fromArray(this.pos, i * 3).applyMatrix4(back));
  }

  plastic(gloss = 0.4, own = 0) {
    return this.of(GEAR.PLASTIC, gloss, own);
  }
  metal(polish = 0.2, own = 0) {
    return this.of(GEAR.METAL, polish, own);
  }
  rubber() {
    return this.of(GEAR.RUBBER);
  }
  /** clear stuff: how much its faces cover, and its cut edges, where light comes out */
  clear(cover = 0.08, edge: number | null = null) {
    this.rim = edge;
    return this.of(GEAR.CLEAR, cover);
  }

  /** a molded box standing on `at` (the middle of its underside): w across x, h up, d across z */
  box(at: Vector3, w: number, h: number, d: number, paint: Paint, o: BoxShape = {}) {
    const ease = Math.min(o.ease ?? 0.02, h / 2.01, w / 2.01, d / 2.01), corner = Math.max(ease, Math.min(o.corner ?? 0.03, w / 2, d / 2)), [tw, td] = o.top ?? [1, 1], [lx, lz] = o.lean ?? [0, 0];
    const STEPS = corner > 0.05 ? 6 : 4, p = new Vector3(), n = new Vector3();
    const ring = (y: number, inset: number, flat: number, up: number) => {
      const out: number[] = [], k = y / h, a = (w / 2) * (1 + (tw - 1) * k), b = (d / 2) * (1 + (td - 1) * k);
      let along = 0;
      const last = new Vector3();
      for (let c = 0; c < 4; c++)
        for (let i = 0; i <= STEPS; i++) {
          const m = c * (Math.PI / 2) + Math.PI / 4, t = ((c + i / STEPS) * Math.PI) / 2, r = corner - inset;
          p.set(at.x + lx * k + Math.sign(Math.cos(m)) * (a - corner) + Math.cos(t) * r, at.y + y, at.z + lz * k + Math.sign(Math.sin(m)) * (b - corner) + Math.sin(t) * r);
          n.set(Math.cos(t) * flat, up, Math.sin(t) * flat).normalize();
          if (out.length) along += p.distanceTo(last);
          last.copy(p);
          out.push(this.vert(p, this.hue(paint, k, out.length / (4 * STEPS + 4), p), y, along, n));
        }
      return out;
    };
    const rows: number[][] = [], E = 3;
    // (t: how far each rounded edge has turned, from upright to flat)
    for (let i = E; i >= 0; i--) {
      const t = (i / E) * (Math.PI / 2);
      rows.push(ring(ease * (1 - Math.sin(t)), ease * (1 - Math.cos(t)), Math.cos(t), -Math.sin(t)));
    }
    for (let i = 0; i <= E; i++) {
      const t = (i / E) * (Math.PI / 2);
      rows.push(ring(h - ease * (1 - Math.sin(t)), ease * (1 - Math.cos(t)), Math.cos(t), Math.sin(t)));
    }
    const N = rows[0].length;
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < N; k++) {
      const a = rows[i][k], b = rows[i][(k + 1) % N], c = rows[i + 1][k], e = rows[i + 1][(k + 1) % N];
      this.tri(a, c, b);
      this.tri(b, c, e);
    }
    const lo = rows[0], hi = rows[rows.length - 1];
    for (let k = 1; k + 1 < N; k++) {
      this.tri(lo[0], lo[k], lo[k + 1]);
      this.tri(hi[0], hi[k + 1], hi[k]);
    }
  }

  /** something turned on a lathe: [how wide, how far along `axis` from `p`], its corners rounded off by `ease`. Start and end
   *  at 0 wide to close it. Run it up the outside. */
  lathe(p: Vector3, axis: Vector3, profile: [number, number][], sides: number, paint: Paint, ease = 0.01) {
    // each corner becomes a short curve, so the light turns there and the faces beside it stay flat
    const pts: [number, number][] = [];
    profile.forEach((q, i) => {
      const a = profile[i - 1], b = profile[i + 1];
      if (!a || !b) return void pts.push(q);
      const la = Math.hypot(q[0] - a[0], q[1] - a[1]), lb = Math.hypot(b[0] - q[0], b[1] - q[1]);
      const cos = ((q[0] - a[0]) * (b[0] - q[0]) + (q[1] - a[1]) * (b[1] - q[1])) / Math.max(1e-9, la * lb);
      if (cos > 0.93) return void pts.push(q); // (part of a curve already)
      const e = Math.min(ease, la * 0.45, lb * 0.45), at = (r: [number, number], l: number, k: number): [number, number] => [q[0] + ((r[0] - q[0]) * k) / l, q[1] + ((r[1] - q[1]) * k) / l];
      const s = at(a, la, e), t = at(b, lb, e);
      pts.push(at(a, la, e * 1.6), s, [(s[0] + t[0] + 2 * q[0]) / 4, (s[1] + t[1] + 2 * q[1]) / 4], t, at(b, lb, e * 1.6));
    });
    const f = axis.clone().normalize(), x = new Vector3().crossVectors(f, Math.abs(f.y) > 0.9 ? X : Y).normalize(), y = new Vector3().crossVectors(f, x), q = new Vector3(), rows: number[][] = [];
    let along = 0;
    pts.forEach(([r, h], i) => {
      if (i) along += Math.hypot(r - pts[i - 1][0], h - pts[i - 1][1]);
      const row: number[] = [];
      for (let k = 0; k <= sides; k++) {
        const w = (k / sides) * TAU;
        q.copy(p).addScaledVector(f, h).addScaledVector(x, Math.cos(w) * r).addScaledVector(y, Math.sin(w) * r);
        // (round it, then along it: the way a lathe brushes metal; froth reads the same two)
        row.push(this.kind >= GEAR.FROTH && this.kind < GEAR.PRINT ? this.vert(q, this.hue(paint, i / (pts.length - 1), k / sides, q), along, w * r) : this.vert(q, this.hue(paint, i / (pts.length - 1), k / sides, q), w * Math.max(r, 0.02), along));
      }
      this.pairs.push([row[0], row[sides]]);
      rows.push(row);
    });
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < sides; k++) {
      const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k], e = rows[i + 1][k + 1];
      if (pts[i][0] > 1e-5) this.tri(a, b, c);
      if (pts[i + 1][0] > 1e-5) this.tri(b, e, c);
    }
  }

  /** a wire wound round `p` along y: `r` wide, `turns` of it from y0 to y1 */
  coil(p: Vector3, r: number, wire: number, turns: number, y0: number, y1: number, paint: Paint, round = 14, sides = 6) {
    const n = Math.round(turns * round);
    this.tube(Array.from({ length: n + 1 }, (_, i) => v3(p.x + Math.cos((i / round) * TAU) * r, p.y + y0 + ((y1 - y0) * i) / n, p.z + Math.sin((i / round) * TAU) * r)), wire, sides, paint);
  }

  /** a soft suction cup stuck to something at `at`, its stalk reaching out along `out` for `long` */
  cup(at: Vector3, out: Vector3, r: number, long: number) {
    this.clear(0.5).lathe(at, out, [[0, 0.004], [r * 0.7, 0.003], [r, 0], [r * 0.98, r * 0.07], [r * 0.72, r * 0.24], [r * 0.42, r * 0.42], [r * 0.3, r * 0.6], [r * 0.3, long], [0, long]], 36, VINYL, 0.006);
  }

  /** a print or a display: a flat card at `p`, `right` and `up` its full width and height */
  card(p: Vector3, right: Vector3, up: Vector3, which: number, paint: Paint = 0xffffff, own = 0) {
    this.of(GEAR.PRINT, which, own).sheet({ rows: 1, cols: 1, thick: 0.002, paint, at: (u, v, o) => o.copy(p).addScaledVector(right, u - 0.5).addScaledVector(up, v - 0.5) });
  }

  /** a cord or hose from `from` on its way out of the tank. Everything made so far is the piece itself (its size is
   *  what the Move tool goes by). Returns where the cord ends */
  lead(from: Vector3, route: Route | undefined, r: number, paint: Paint, o: { clear?: number; ribs?: number; sides?: number; plug?: boolean } = {}) {
    this.stop();
    const pts = route ? route(from, r) : [from, v3(from.x + 0.01, from.y + 0.13, from.z - 0.02), v3(from.x + 0.05, from.y + 0.2, from.z - 0.16), v3(from.x + 0.12, from.y + 0.02, from.z - 0.3)];
    let long = 0;
    for (let i = 1; i < pts.length; i++) long += pts[i].distanceTo(pts[i - 1]);
    // close rings where it bends, few where it runs straight
    const line = bends(curve(pts, Math.max(24, Math.round(long / 0.03))));
    if (o.clear) this.clear(o.clear);
    else this.rubber();
    this.tube(line, r, o.sides ?? 8, paint);
    const end = line[line.length - 1];
    if (route && o.plug !== false) this.plug(end, end.clone().sub(line[line.length - 2]).normalize());
    return end;
  }

  /** a rough little cube: a grain of salt */
  grain(p: Vector3, r: number, turn: number, paint: Paint) {
    this.moved(new Matrix4().makeRotationY(turn).premultiply(new Matrix4().makeRotationX(turn * 1.7)).setPosition(p), () => this.beam([v3(0, 0, -r), v3(0, 0, r)], r * 1.7, r * 1.9, Y, paint, 0.3));
  }

  /** the plug on the end of a cord, lying on the ground behind the tank */
  private plug(at: Vector3, way: Vector3) {
    way.y = 0;
    way.normalize();
    this.rubber().lathe(at.clone().addScaledVector(way, -0.02), way, [[0, 0], [0.028, 0], [0.036, 0.12], [0.075, 0.16], [0.09, 0.21], [0.09, 0.32], [0, 0.32]], 14, BLACK, 0.015);
    for (const s of [-1, 1]) {
      const side = v3(-way.z * 0.04 * s, 0, way.x * 0.04 * s).add(at);
      this.metal(0.8).beam([side.clone().addScaledVector(way, 0.28), side.clone().addScaledVector(way, 0.46)], 0.012, 0.05, Y, 0xb99a5a, 0.3);
    }
  }

  /** the piece itself ends here: what comes after (cords) is left out of its size */
  stop() {
    if (this.body) return;
    this.body = new Box3();
    const p = new Vector3();
    for (let i = 0; i < this.pos.length; i += 3) this.body.expandByPoint(p.set(this.pos[i], this.pos[i + 1], this.pos[i + 2]));
  }

  override build(): BufferGeometry {
    this.stop();
    const solid = this.idx.length, all = this.clearIdx.length;
    for (const i of this.clearIdx) this.idx.push(i);
    const g = super.build();
    g.setAttribute("aGear", g.getAttribute("aCraft"));
    g.deleteAttribute("aCraft");
    if (all) {
      g.addGroup(0, solid, 0);
      g.addGroup(solid, all, 1);
    }
    g.userData.body = this.body;
    return g;
  }
}
