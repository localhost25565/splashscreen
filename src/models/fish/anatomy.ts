// Lifelike fish anatomy: the body's outline taken from photos, a gill cover, mouth and nostrils, eyes with an iris and
// a pupil, and fins held up by rays. A LifeDesign describes one species' look; buildLife() turns it into one mesh whose
// scales, rays and eyes are finished per pixel by lifeMaterial.ts.
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import type { SpeciesId } from "#config";
import { hash3 } from "#models/critters/kit";
import { sample } from "./kit";

const { clamp, lerp, smoothstep } = MathUtils;

/** what a part is made of, told to the shader in aSkin.w */
export const SKIN = 0, FIN = 1, EYE = 2, THREAD = 3;

/** where a point of the skin sits: t 0 (tail root) .. 1 (snout), v -1 (belly) .. 1 (back), and its position (body length 1) */
export interface SkinSpot {
  t: number;
  v: number;
  x: number;
  y: number;
  z: number;
  /** set by the skin: how much of the design's `gleam` color sits in the middle of the scales here (0..1) */
  gleam: number;
}

/** paints a fin: `s` 0..1 from its first ray to its last, `u` 0 (root) .. 1 (edge). May return how solid it is (default 1) */
export type FinPaint = (s: number, u: number, y: number, z: number, out: Color) => number | void;

/** [s, y, z]: a point the fin's edge passes through, `s` 0 (tip of the first ray) .. 1 (tip of the last) */
export type EdgePoint = [number, number, number];

export interface RayFin {
  /** where the first and the last ray leave the body: t along it, and how far inside the outline the root is buried */
  from: number;
  to: number;
  sunk?: number;
  /** "top" and "bottom" fins stand on the body's outline; "tail" fans out of the tail root (from / to are then its share of the root's height, 1 .. -1) */
  on: "top" | "bottom" | "tail";
  edge: EdgePoint[];
  rays: number;
  /** the first this many (0..1 of the fin) are stiff spines, which don't branch */
  spines?: number;
  /** how far the rays bow forward before sweeping back, as a share of their length */
  bow?: number;
  /** soft folds across the fin, as a share of its length */
  ripple?: number;
  /** how far it leans to one side (radians), so big fins that overlap pass each other instead of cutting through */
  lean?: number;
  /** how far the skin is cut back between the rays (0..1 of their length): a crowntail betta's fringe */
  fringe?: number;
  /** drawn twice, side by side, leaning this far apart (radians): a fancy goldfish's tail and anal fins */
  twin?: number;
  paint: FinPaint;
  /** how bright the design's `gleam` flecks are on its scaly foot (0..1) */
  gleam?(s: number, u: number, y: number, z: number): number;
  /** rows of points from root to edge (default 9), and columns across the rays (default 1.5 a ray): more for painted patterns */
  rows?: number;
  cols?: number;
}

/** a fin whose rays stand free for most of their length, or single feelers and flaps (a lionfish's spines, wings and tassels) */
export interface Plume {
  /** drawn on both sides (paths given for the side of +x) */
  mirror?: boolean;
  /** each ray a tapering rod `r` thick along its own path [x, y, z] (body length 1). `web`: how much of it (0..1) the skin
   *  toward the next ray covers. `feather` how wide the strip of skin along it is at u, toward `lay` and away from it */
  rays: { path: [number, number, number][]; r: number; web?: number; feather?(u: number): [number, number] }[];
  /** the way from one ray to the next, roughly: the feathers lie along it */
  lay: [number, number, number];
  /** `s` 0..1 from the first ray to the last, `u` 0..1 along it, `part` "ray", "web" or "feather". May return how solid the skin is */
  paint(s: number, u: number, part: "ray" | "web" | "feather", out: Color): number | void;
  /** folded away (a sick fish's spines, a swimming one's wings), each ray has turned this far (radians) round an axis at its root */
  fold?: { axis: [number, number, number]; angle: number };
  /** they are its pectoral fins: they beat gently, and fold with uGill instead of with the mood */
  wing?: boolean;
}

export interface LifeDesign {
  id: SpeciesId;
  /** cache key when a species has several looks (defaults to id) */
  key?: string;
  /** the outline at keys from the tail root (0) to the snout (1): back, belly and half-width, in body lengths */
  shape: { t: number[]; top: number[]; bot: number[]; w: number[]; /** 0..1 how sharp the back's ridge is, all along or at each key (below 0: broader than an ellipse) */ ridge?: number | number[] };
  /** points along and around the body (default 64 × 36); a third value 0..1 spreads the rings evenly, for bands */
  res?: [number, number, number?];
  /** scales: rows from back to belly, columns from gill to tail, how dark their edges are (0..1), and how far forward they
   *  reach over the head (t, default 0.8) */
  scales: { rows: number; cols: number; edge: number; to?: number; /** their rims in a color of their own, and how strongly */ rim?: number; rimAmt?: number; /** they run on over the whole head, up to the lips */ head?: boolean; /** how far out they cover the dorsal, anal and tail fins (0..1 of the rays), as in reef fish whose fins grow out of the body without a seam */ fins?: number };
  /** the color of the bright fleck on single scales, where the skin asks for it (SkinSpot.gleam) */
  gleam?: number;
  /** how much the flecks tint the skin from afar, where they are too small to see one by one (default 0.3) */
  gleamFar?: number;
  /** the gill cover's rear edge: an arc round (t, y) with radii back and up */
  gill: { t: number; y: number; back: number; up: number; /** how high up the opening shows (share of `up`, default all of it): short in tangs, low on the cheek */ slit?: number };
  /** up to two marks with crisp edges (a mask, bands, a wedge), drawn per pixel over the skin and the middle fins. `at` tells
   *  how far outside each one a spot is (below 0: in it), in body lengths; `u` is 0 on the body, else how far out on a fin.
   *  The first lies over the second. (See `mark` in designs/finPaint.ts for tracing one from a photo.) */
  marks?: { colors: [number, number?]; at(t: number, y: number, u: number, on: "skin" | RayFin["on"], out: [number, number], /** how far from the midline, for marks that cross the back */ x: number): void };
  /** the mouth: its corner (t, y) and the height of the lips at the snout */
  mouth: { t: number; y: number; lip: number; /** how far the lower jaw drops when it is wide open (radians; left out, by how long the mouth is) */ gape?: number };
  /** the lower jaw juts this far past the snout, and swells out to the sides */
  jaw?: { out: number; wide?: number };
  /** a row of small teeth along the lower lip: how many a side, and how long */
  teeth?: { n: number; len: number };
  /** the skin under the gill covers that a displaying betta spreads (uGill) */
  beard?: number;
  nostril?: { t: number; y: number };
  /** `iris` its color, `pupil` its share of the eye, `out` how far it bulges (default 0.3 of its radius) */
  eye: { t: number; y: number; r: number; iris: number; rim?: number; pupil?: number; out?: number; /** the pupil's color (default black; pink on albinos) */ dark?: number };
  /** a flatfish: both eyes are on its left side (+x), each looking its own way, and its right side is the flat one it lies on
   *  (`under` how thick that half is, compared with the other). `relief` raises the left side round the eyes */
  flat?: { eyes: { t: number; y: number; to: [number, number, number] }[]; under: number; relief(t: number, y: number): number };
  /** its adult length compared with the species' (default 1): a short-tailed line, a smaller sex */
  long?: number;
  /** color of the skin; returns how much it shines like silver there (0..1) */
  skin(at: SkinSpot, out: Color): number;
  fins: RayFin[];
  /** a small fatty fin without rays between the dorsal fin and the tail (tetras) */
  adipose?: { t: number; h: number; len: number; color: number };
  /** (left out where `plumes` make up the pectoral fins) */
  pectoral?: { t: number; y: number; len: number; width: number; paint: FinPaint; /** radians it stands off the flank */ off?: number; /** radians its tip drops */ drop?: number; /** default 11 */ rays?: number; /** points across and along it */ cols?: number; rows?: number; /** a broad fan on a wide foot, with a rounded edge: how wide the foot is (0..1 of the fin) */ fan?: number };
  pelvic?: { t: number; len: number; width: number; paint: FinPaint; splay?: number; back?: number; /** default 7 */ rays?: number; /** points across and along it: more for painted patterns */ cols?: number; rows?: number };
  plumes?: Plume[];
  /** long soft threads: their path in body lengths [x, y, z], mirrored to the other side */
  threads?: { path: [number, number, number][]; r: number; color: number; tip: number }[];
  /** one long soft ray trailing from the tip of a fin on the midline (a Moorish idol's streamer): its path as [y, z], and
   *  its thickness where it leaves the fin. The swimming room it needs is kept apart from the body's (`trail`) */
  streamer?: { path: [number, number][]; r: number; color: number; tip: number };
  /** small hard blades and thorns on the skin, on both sides: a tang's folded tail spine, an angelfish's cheek spine, an
   *  idol's horns. Rooted at (t, y), `len` long and `h` thick; `turn` where they point (radians: 0 to the tail, + upward),
   *  `out` how far they stand off the skin (radians), `lens` pointed at both ends, lying in its groove */
  spurs?: { t: number; y: number; len: number; h: number; turn?: number; out?: number; lens?: boolean; color: number; tip?: number }[];
  /** long thin spines all over the skin, lying back along it: `gap` how far apart they are, `len` how long the one at (t, v) is
   *  (0 = none there), `r` how thick */
  spines?: { gap: number; len(t: number, v: number): number; r: number; tip: number };
  /** the ball a pufferfish swells into (uGill 0..1): its middle `y` and radius `r`. The skin between `from` and `to` (t) becomes
   *  the ball, the face and the tail root stay as they are, and the spines stand up on it */
  swell?: { from: number; to: number; y: number; r: number };
  /** swim wave shape (default: k 3.6, front 0.2, amp 1, start 0.35 of the way back from the nose) */
  wave?: { k?: number; front?: number; amp?: number; start?: number };
  glow?: number;
  shine?: number;
  /** 0..1 how much the shine shifts color with the angle */
  sheen?: number;
  /** how solid the fin skin between the rays is (default 0.35): nearly 1 for fish with colored, solid fins (bettas,
   *  goldfish, cichlids), low only for those whose fins really are like glass (neon tetras) */
  web?: number;
}

const NO_MARK: [number, number] = [1, 1];

/** collects the parts of one fish into a single indexed mesh with everything the fish shaders read */
class Flesh {
  pos: number[] = [];
  col: number[] = [];
  skin: number[] = [];
  alpha: number[] = [];
  pec: number[] = [];
  mem: number[] = [];
  gleam: number[] = [];
  mark: number[] = [];
  /** [point, offset x, y, z] of points that move out when the gill covers spread, or a puffer swells */
  gill: [number, number, number, number][] = [];
  /** [point, offset x, y, z, inside] of points that move as the mouth opens wide (`inside` 1: the flesh within, 0: the lips) */
  gape: [number, number, number, number, number][] = [];
  idx: number[] = [];
  /** points of stiff parts, which moods and the water don't move, and of parts that fold in a way of their own (`gill`) */
  rigid = new Set<number>();
  folds = new Set<number>();

  add(x: number, y: number, z: number, c: Color, skin: [number, number, number, number], alpha = 1, pec = 0, gleam = 0, mark: [number, number] = NO_MARK) {
    this.pos.push(x, y, z);
    this.col.push(c.r, c.g, c.b);
    this.skin.push(...skin);
    this.alpha.push(pec ? alpha * 0.55 : alpha); // (the pectoral fins are the clearest: they beat all the time and must not hide the flank)
    this.pec.push(pec);
    this.gleam.push(gleam);
    this.mark.push(mark[0], mark[1]);
    this.mem.push(skin[3] === FIN ? 1 : 0);
    return this.pos.length / 3 - 1;
  }
  /** how different two points' colors are */
  apart(a: number, b: number) {
    const k = this.col;
    return (k[a * 3] - k[b * 3]) ** 2 + (k[a * 3 + 1] - k[b * 3 + 1]) ** 2 + (k[a * 3 + 2] - k[b * 3 + 2]) ** 2;
  }
  /** a sheet of (rows + 1) × (cols + 1) points, already added row by row from `base` */
  sheet(base: number, rows: number, cols: number) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = base + r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
        // (split along the painted edge, like the body)
        if (this.apart(a, e) + 1e-6 < this.apart(b, d)) this.idx.push(a, b, e, a, e, d);
        else this.idx.push(a, b, d, b, e, d);
      }
    }
  }
}

/** values between keys, on a smooth curve */
const at = (keys: number[], ts: number[], t: number) => sample(keys, ts, t);

export interface LifeBuilt {
  geo: BufferGeometry;
  /** the outline at t */
  top(t: number): number;
  bot(t: number): number;
  /** how far behind the body the tail reaches */
  tailEnd: number;
  /** the same for a streamer, how high it runs as it passes the tail root, and which of the mesh's points are the streamer's (from, to) */
  trail?: { end: number; y: number; from: number; to: number };
  /** the sheets of its fins on the midline: where each one's points begin, row by row from root to edge (tests/fins.test.ts) */
  sheets: { on: RayFin["on"]; base: number; rows: number; cols: number; twin: boolean }[];
}

export function buildLife(d: LifeDesign): LifeBuilt {
  const { t: ts, top, bot, w } = d.shape, rk = d.shape.ridge ?? 0.35;
  const ridgeAt = (t: number) => (typeof rk === "number" ? rk : at(rk, ts, clamp(t, 0, 1)));
  const f = new Flesh(), c = new Color();
  const T = (t: number) => at(top, ts, clamp(t, 0, 1)), B = (t: number) => at(bot, ts, clamp(t, 0, 1)), W = (t: number) => Math.max(0.002, at(w, ts, clamp(t, 0, 1)));
  const Z = (t: number) => t - 0.5;
  /** the mouth line's height at t, as the shader draws it */
  const lipY = (t: number) => {
    const k = clamp((t - d.mouth.t) / (1 - d.mouth.t), 0, 1);
    return lerp(d.mouth.y, d.mouth.lip, k * k * (3 - 2 * k));
  };
  /** a point of the skin: a = angle from the back (0) round to the belly (π), on the right side; `out` pushes it off the skin */
  const surface = (t: number, a: number, out: Vector3) => {
    const hi = T(t), lo = B(t), mid = (hi + lo) / 2, h = (hi - lo) / 2;
    const s = Math.sin(a), k = Math.cos(a), ridge = ridgeAt(t);
    // fuller than an ellipse on the flank, narrowing to a ridge along the back
    const side = Math.sign(s) * Math.pow(Math.abs(s), 0.92) * (1 - ridge * 0.4 * smoothstep(k, 0.1, 1));
    // the tail root ends in a rounded edge, so the skin runs out into the fin without a cut
    const end = clamp(1 - t / 0.09, 0, 1);
    out.set(W(t) * side, mid + h * k, Z(t) - 0.035 * end * end * (1 - k * k));
    if (d.flat) out.x = out.x < 0 ? out.x * d.flat.under : out.x + d.flat.relief(t, out.y) * smoothstep(s, 0, 0.35);
    if (d.jaw && t > d.mouth.t - 0.02) {
      // everything below the mouth line moves forward, the lip most
      const low = 1 - smoothstep(out.y, lipY(t) - 0.02, lipY(t) - 0.002);
      const j = low * smoothstep(t, d.mouth.t - 0.02, d.mouth.t + (1 - d.mouth.t) * 0.7);
      out.z += d.jaw.out * j * (0.55 + 0.45 * smoothstep(out.y, lo, lipY(t)));
      out.x += Math.sign(out.x) * (d.jaw.wide ?? 0) * j * (1 - smoothstep(t, 0.97, 1));
    }
    return out;
  };

  // ---- the mouth opens in the shader (uGape): the lower jaw turns down about its corner, the lips push forward a little
  const mouthLen = 1 - d.mouth.t, gapeMost = d.mouth.gape ?? clamp(0.03 / mouthLen, 0.42, 0.66), hinge = d.mouth.t - 0.3 * mouthLen - 0.004;
  /** how far the point (t, y, z) moves when the mouth is wide open; `low` 1 on the lower jaw, 0 above it (left out, by its height) */
  const jawMove = (t: number, y: number, z: number, low?: number): [number, number] => {
    const on = smoothstep(t, d.mouth.t - 0.008, d.mouth.t + 0.25 * mouthLen), lip = lipY(t);
    // (behind the corner the cheek gives way softly; from there on the lips part cleanly)
    const below = low ?? 1 - smoothstep(y, lip - lerp(0.035, 0.0012, on), lip + lerp(0.006, 0.0012, on));
    const front = clamp((t - d.mouth.t) / mouthLen, 0, 1), push = 0.1 * mouthLen * front * Math.exp(-(((y - lip) / 0.03) ** 2));
    // (only the jaw itself turns all the way: the throat under it just gives a little)
    const deep = 1 - 0.85 * smoothstep(lip - y, 0.5 * mouthLen + 0.008, 2.4 * mouthLen + 0.05);
    const a = gapeMost * smoothstep(t, hinge - 0.07, d.mouth.t + 0.3 * mouthLen) * below * deep, dy = y - d.mouth.y, dz = z - Z(hinge);
    const up = gapeMost * 0.16 * front * (1 - below) * mouthLen * Math.exp(-(((y - lip) / 0.03) ** 2));
    return [dy * Math.cos(a) - dz * Math.sin(a) - dy + up, dz * Math.cos(a) + dy * Math.sin(a) - dz + push];
  };
  /** the points added since `from` go along with the jaw in one piece, if they are rooted on it at (t, y) */
  const onJaw = (from: number, t: number, y: number) => {
    const [my, mz] = jawMove(clamp(t, 0, 1), y, Z(t));
    if (Math.abs(my) + Math.abs(mz) > 1e-5) for (let i = from; i < f.pos.length / 3; i++) f.gape.push([i, 0, my, mz, 0]);
  };

  // the same point once a puffer has swollen up: the skin between `from` and `to` spread evenly over a ball
  const ball = new Vector3();
  const swollen = (t: number, a: number, out: Vector3) => {
    surface(t, a, out);
    const sw = d.swell;
    if (!sw || t <= sw.from || t >= sw.to) return out;
    const phi = ((t - sw.from) / (sw.to - sw.from)) * Math.PI, k = Math.sin(phi), half = (sw.to - sw.from) / 2;
    const h = (T(t) - B(t)) / 2, mid = (T(t) + B(t)) / 2;
    /** the larger of the two, running softly from one into the other */
    const over = (own: number) => { const b = sw.r * k, e = lerp(0.09, 0.14, smoothstep(phi, 0.9, 2.2)) * k; return (own + b + Math.sqrt((own - b) ** 2 + e * e)) / 2; };
    ball.set(over(W(t)) * Math.sin(a), lerp(mid, sw.y, smoothstep(k, 0, 0.9)) + over(h) * Math.cos(a), Z((sw.from + sw.to) / 2) - half * Math.cos(phi));
    return out.lerp(ball, smoothstep(k, 0, 0.25));
  };
  /** how the skin turns and moves as it swells at (t, a), for what grows on it (on the side of +x) */
  const frame = (on: (t: number, a: number, o: Vector3) => Vector3, t: number, a: number) => {
    const o = on(t, a, new Vector3()), back = on(t - 0.012, a, new Vector3()).sub(on(t + 0.012, a, new Vector3())).normalize();
    const up = on(t, a - 0.06, new Vector3()).sub(on(t, a + 0.06, new Vector3())).normalize();
    const n = new Vector3().crossVectors(back, up).normalize();
    if (n.x * Math.sin(a) + n.y * Math.cos(a) < 0) n.negate();
    up.crossVectors(n, back);
    return { o, back, n, up };
  };
  /** the points added since `from` go along with the skin at (t, a) in one piece; `side` -1 for the mirrored one */
  const ride = (from: number, t: number, a: number, side = 1, turn = 1) => {
    if (!d.swell || t <= d.swell.from || t >= d.swell.to) return;
    const f0 = frame(surface, t, a), f1 = frame(swollen, t, a), m0 = new Matrix4().makeBasis(f0.back, f0.up, f0.n), m1 = new Matrix4().makeBasis(f1.back, f1.up, f1.n);
    const rot = new Quaternion().slerp(new Quaternion().setFromRotationMatrix(m1.multiply(m0.transpose())), turn), v = new Vector3();
    for (let i = from; i < f.pos.length / 3; i++) {
      v.set(f.pos[i * 3] * side, f.pos[i * 3 + 1], f.pos[i * 3 + 2]).sub(f0.o).applyQuaternion(rot).add(f1.o);
      f.gill.push([i, v.x * side - f.pos[i * 3], v.y - f.pos[i * 3 + 1], v.z - f.pos[i * 3 + 2]]);
    }
  };

  // ---------------------------------------------------------------- body
  const [rings, radial, even = 0.35] = d.res ?? [64, 36];
  const p = new Vector3(), q = new Vector3();
  const rowsAt = new Array<number>(radial + 1);
  // round the mouth the points are drawn together along the line of the lips: one row on each lip, and two between them that
  // fold in as the flesh inside when it opens
  const halfWay = radial / 2, lipAngle = (t: number, off: number) => Math.acos(clamp((lipY(t) + off - (T(t) + B(t)) / 2) / ((T(t) - B(t)) / 2), -0.96, 0.96));
  const lipRow = clamp(Math.round((lipAngle(d.mouth.t, 0) / Math.PI) * halfWay), 3, halfWay - 4);
  /** how far round (0 back .. π belly) each point of the ring at t is */
  const angles = (t: number, o: number[]) => {
    const near = smoothstep(t, d.mouth.t - 0.07, d.mouth.t - 0.004), k = clamp((t - d.mouth.t) / mouthLen, 0, 1), gap = Math.min(lerp(0.0014, 0.0036, k), (T(t) - B(t)) * 0.12);
    const lips = [1, 0.35, -0.35, -1].map((s) => lipAngle(t, s * gap));
    for (let i = 0; i <= halfWay; i++) {
      const a = (i / halfWay) * Math.PI;
      const to = i < lipRow ? (i / (lipRow - 1)) * lips[0] : i > lipRow + 1 ? lerp(lips[3], Math.PI, (i - lipRow - 2) / (halfWay - lipRow - 2)) : lips[i - lipRow + 1];
      o[i] = lerp(a, i === lipRow - 1 ? lips[0] : to, near);
    }
    return o;
  };
  /** the point just added is row `i` of the ring at t: where the open mouth takes it */
  const mouthMove = (t: number, i: number) => {
    if (t < hinge - 0.07) return;
    const inside = (i === lipRow || i === lipRow + 1) && t > d.mouth.t ? 1 : 0, n = f.pos.length / 3 - 1, k = clamp((t - d.mouth.t) / mouthLen, 0, 1);
    const [my, mz] = jawMove(t, p.y, p.z, t > d.mouth.t + 0.25 * mouthLen ? (i > lipRow ? 1 : 0) : undefined);
    const deep = inside * smoothstep(k, 0, 0.3);
    f.gape.push([n, -p.x * 0.5 * deep, my, mz - deep * mouthLen * 1.15 * k, inside]);
  };
  const turnAt = new Array<number>(halfWay + 1);
  const spot: SkinSpot = { t: 0, v: 0, x: 0, y: 0, z: 0, gleam: 0 };
  const paint = (t: number, v: number) => {
    spot.t = t; spot.v = v; spot.x = p.x; spot.y = p.y; spot.z = p.z; spot.gleam = 0;
    return d.skin(spot, c);
  };
  const mark: [number, number] = [1, 1];
  const markAt = (t: number, y: number, u: number, on: "skin" | RayFin["on"], x = 0) => {
    mark[0] = mark[1] = 1;
    d.marks?.at(t, y, u, on, mark, x);
    return mark;
  };
  const base = f.pos.length / 3;
  for (let r = 0; r <= rings; r++) {
    const u = r / rings;
    const t = lerp(0.5 - 0.5 * Math.cos(u * Math.PI), u, even);
    // how far round each point is, measured along the skin, so the rows of scales are evenly spread
    let run = 0;
    angles(t, turnAt);
    for (let i = 0; i <= halfWay; i++) {
      surface(t, turnAt[i], p);
      if (i) run += p.distanceTo(q);
      rowsAt[i] = run;
      q.copy(p);
    }
    for (let i = 0; i < radial; i++) {
      const half = i <= halfWay ? i : radial - i, a = i <= halfWay ? turnAt[half] : Math.PI * 2 - turnAt[half];
      surface(t, a, p);
      const v = Math.cos(a);
      const gloss = paint(t, v);
      f.add(p.x, p.y, p.z, c, [(1 - t) * d.scales.cols, (rowsAt[half] / Math.max(1e-5, run)) * d.scales.rows, gloss, SKIN], 1, 0, spot.gleam, markAt(p.z + 0.5, p.y, 0, "skin", p.x));
      if (d.swell) {
        swollen(t, a, q).sub(p);
        f.gill.push([f.pos.length / 3 - 1, q.x, q.y, q.z]);
      }
      mouthMove(t, half);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let i = 0; i < radial; i++) {
      const a = base + r * radial + i, b = base + r * radial + ((i + 1) % radial), e = a + radial, g = b + radial;
      // split each quad along its painted edge, so bands and marks don't saw-tooth
      if (f.apart(a, g) + 1e-6 < f.apart(b, e)) f.idx.push(a, g, b, a, e, g);
      else f.idx.push(a, e, b, b, e, g);
    }
  }
  {
    // the tail end closes in a point
    const t = 0;
    p.set(0, (T(t) + B(t)) / 2, Z(t) - 0.036);
    const gloss = paint(t, 0);
    const tip = f.add(p.x, p.y, p.z, c, [(1 - t) * d.scales.cols, d.scales.rows / 2, gloss, SKIN], 1, 0, 0, markAt(p.z + 0.5, p.y, 0, "skin"));
    for (let i = 0; i < radial; i++) f.idx.push(base + i, base + ((i + 1) % radial), tip);
  }
  {
    // the snout is closed from side to side, row by row, so the lips and the mouth run right round its front
    const last = base + rings * radial, mid = new Array<number>(halfWay + 1);
    angles(1, turnAt);
    for (let i = 0; i <= halfWay; i++) {
      if (i === 0 || i === halfWay) { mid[i] = last + i; continue; }
      surface(1, turnAt[i], p);
      const x = p.x;
      p.x = 0;
      p.z += 0.004 * Math.sin(turnAt[i]);
      const gloss = paint(1, Math.cos(turnAt[i])), from = (last + i) * 4;
      mid[i] = f.add(0, p.y, p.z, c, [f.skin[from], f.skin[from + 1], gloss, SKIN], 1, 0, 0, markAt(p.z + 0.5, p.y, 0, "skin"));
      p.x = x * 0.2;
      mouthMove(1, i);
      f.gape[f.gape.length - 1][1] = 0;
    }
    for (let i = 0; i < halfWay; i++) {
      const r0 = last + i, r1 = last + i + 1, l0 = last + ((radial - i) % radial), l1 = last + radial - i - 1;
      if (i) f.idx.push(r0, mid[i], r1);
      if (i < halfWay - 1) f.idx.push(r1, i ? mid[i] : r0, mid[i + 1]);
      if (i) f.idx.push(l0, l1, mid[i]);
      if (i < halfWay - 1) f.idx.push(l1, mid[i + 1], i ? mid[i] : l0);
    }
  }

  // ---------------------------------------------------------------- eyes: a clear dome over a flat iris, set in the skin
  {
    const { r, out = 0.3, pupil = 0.6 } = d.eye;
    const n = new Vector3(), e1 = new Vector3(), e2 = new Vector3();
    const iris = new Color(d.eye.iris), rim = new Color(d.eye.rim ?? 0x20211f);
    const eyes: { t: number; y: number; side: number; to?: [number, number, number] }[] = d.flat ? d.flat.eyes.map((e) => ({ ...e, side: 1 })) : [1, -1].map((side) => ({ t: d.eye.t, y: d.eye.y, side }));
    for (const { t, y, side, to } of eyes) {
      const hi = T(t), lo = B(t), a = Math.acos(clamp((y - (hi + lo) / 2) / ((hi - lo) / 2), -1, 1));
      surface(t, a, p);
      surface(t + 0.02, a, e1).sub(surface(t - 0.02, a, q));
      surface(t, a + 0.1, e2).sub(surface(t, a - 0.1, q));
      n.crossVectors(e2, e1).normalize();
      if (n.x < 0) n.negate();
      n.y *= 0.5; // eyes look out to the side, not up or ahead along the skin
      n.z *= 0.45;
      if (to) n.set(...to);
      n.normalize();
      const nx = n.clone(), fwd = new Vector3(0, 0, 1);
      nx.x *= side;
      const px = fwd.addScaledVector(nx, -fwd.dot(nx)).normalize(), py = new Vector3().crossVectors(nx, px).multiplyScalar(side);
      if (py.y < 0) py.negate();
      const RINGS = d.flat ? [0, 0.3, 0.55, 0.75, 0.9, 1, 1.1, 1.1, 1.2, 1.08] : [0, 0.3, 0.55, 0.75, 0.9, 1, 1.14], N = 34;
      const b0 = f.pos.length / 3;
      RINGS.forEach((k, ri) => {
        // the dome's height over the skin; the last ring dips under it
        // (a flatfish's stands on a turret: a lid of skin round it, then the turret's side down into the head)
        const up = (k > 1 ? (d.flat ? [0.1, 0.1, -0.3, -1.8][ri - 6] : -0.3) : Math.sqrt(1 - k * k) * out) - 0.08, lid = ri > 6;
        c.copy(k > 1 ? rim : iris);
        for (let i = 0; i < (ri ? N : 1); i++) {
          const g = (i / N) * Math.PI * 2, ex = Math.cos(g) * k, ey = Math.sin(g) * k;
          q.set(p.x * side, p.y, p.z).addScaledVector(px, ex * r).addScaledVector(py, ey * r).addScaledVector(nx, up * r);
          f.add(q.x, q.y, q.z, c, lid ? [ex, ey, 0.05, SKIN] : [ex, ey, pupil, EYE]);
        }
      });
      const flip = new Vector3().crossVectors(px, py).dot(nx) < 0;
      const tri = (i: number, j: number, k: number) => (flip ? f.idx.push(i, k, j) : f.idx.push(i, j, k));
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        tri(b0, b0 + 1 + i, b0 + 1 + j);
        for (let ri = 1; ri < RINGS.length - 1; ri++) {
          const o = b0 + 1 + (ri - 1) * N;
          tri(o + i, o + N + i, o + j);
          tri(o + j, o + N + i, o + N + j);
        }
      }
      ride(b0, t, a, side, 0.5);
    }
  }

  // ---------------------------------------------------------------- fins on the outline and the tail
  let tailEnd = -0.5;
  const sheets: LifeBuilt["sheets"] = [];
  const drawFin = (fin: RayFin, twin = 0) => {
    const cols = fin.cols ?? Math.max(8, Math.round(fin.rays * (fin.fringe ? 3 : 1.5))), rows = fin.rows ?? 9;
    const ks = fin.edge.map((e) => e[0]), ys = fin.edge.map((e) => e[1]), zs = fin.edge.map((e) => e[2]);
    const b0 = f.pos.length / 3, sunk = fin.sunk ?? 0.02, bow = fin.bow ?? 0.1, ripple = fin.ripple ?? 0.03;
    for (let r = 0; r <= rows; r++) {
      const u = r / rows;
      for (let i = 0; i <= cols; i++) {
        const s = i / cols, t = lerp(fin.from, fin.to, s);
        let y0: number, z0: number;
        if (fin.on === "tail") {
          const hi = T(0.02), lo = B(0.02);
          y0 = lerp((hi + lo) / 2, t > 0 ? hi : lo, Math.abs(t) * 0.86);
          z0 = Z(0.035);
        } else {
          y0 = fin.on === "top" ? T(t) - sunk : B(t) + sunk;
          z0 = Z(t);
        }
        const y1 = at(ys, ks, s), z1 = at(zs, ks, s), len = Math.hypot(y1 - y0, z1 - z0);
        const arc = bow * len * 4 * u * (1 - u) * 0.5;
        const y = lerp(y0, y1, u) + (fin.on === "tail" ? 0 : Math.sign(y1 - y0) * arc * 0.35), z = lerp(z0, z1, u) + arc * (fin.on === "tail" ? 0 : 1);
        let x = ripple * len * u * u * Math.sin(s * 9 + (fin.on === "bottom" ? 2 : 0.6));
        x += Math.sin(fin.lean ?? 0) * len * u;
        if (twin) {
          // the two sheets meet along their upper edge and lean apart below it, each cupped a little
          const lean = (fin.twin ?? 0) * (fin.on === "tail" ? 0.12 + 0.88 * smoothstep(s, 0, 0.75) : 1);
          x = twin * (0.004 + Math.sin(lean) * len * u * (1 - 0.25 * u)) + x * 0.8;
        }
        const a = fin.paint(s, u, y, z, c);
        f.add(x, y, z, c, [s * (fin.rays - 1) + 0.5, u, s < (fin.spines ?? 0) ? 1 : -(fin.fringe ?? 0), FIN], typeof a === "number" ? a : 1, 0, fin.gleam?.(s, u, y, z) ?? 0, markAt(z + 0.5, y, u, fin.on));
        if (fin.on === "tail") tailEnd = Math.min(tailEnd, z);
      }
    }
    f.sheet(b0, rows, cols);
    sheets.push({ on: fin.on, base: b0, rows, cols, twin: !!twin });
    if (fin.on !== "tail") ride(b0, (fin.from + fin.to) / 2, fin.on === "top" ? 0 : Math.PI);
  };
  for (const fin of d.fins) {
    if (!fin.twin) drawFin(fin);
    else for (const side of [1, -1]) drawFin(fin, side);
  }
  if (d.adipose) {
    // a soft little flap without rays
    const { t, h, len } = d.adipose, b0 = f.pos.length / 3, C = 8, R = 3;
    for (let r = 0; r <= R; r++) {
      for (let i = 0; i <= C; i++) {
        const s = i / C, u = r / R, y0 = T(t - s * len * 0.6) - 0.012;
        c.setHex(d.adipose.color);
        f.add(0, y0 + (h + 0.012) * u * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.9)), 0.8), Z(t) - s * len - u * len * 0.45, c, [0.5, u * 0.9, 1, FIN], 0.9);
      }
    }
    f.sheet(b0, R, C);
  }

  // ---------------------------------------------------------------- paired fins: a fan of rays from a short root
  const paired = (t: number, y: number, len: number, width: number, paintFin: FinPaint, turn: { off: number; drop: number; roll: number }, pec: number, rays: number, cols = Math.round(rays * 1.5), rows = 7, fan?: number) => {
    const mid = (T(t) + B(t)) / 2, h = (T(t) - B(t)) / 2, a = Math.acos(clamp((y - mid) / h, -0.98, 0.98));
    surface(t, a, p);
    for (const side of [1, -1]) {
      const b0 = f.pos.length / 3;
      for (let r = 0; r <= rows; r++) {
        const u = r / rows;
        for (let i = 0; i <= cols; i++) {
          const s = i / cols, k = (s - 0.5) * 2;
          // flat first: rays fan back (-z) from a short upright root, the upper ones longest
          const reach = len * (fan === undefined ? 1 - 0.34 * k * k - 0.16 * s : 1 - 0.55 * k ** 4 - 0.1 * s) * u, open = k * width * (fan === undefined ? 0.08 + 0.92 * Math.pow(u, 0.85) : lerp(fan, 1 - 0.12 * k * k, Math.pow(u, 0.75)));
          const fy = -open * 0.5 - 0.1 * len * u * u, fz = -reach + 0.004;
          const cup = 0.1 * len * u * (1 - k * k) + 0.02 * len * Math.sin(s * 11) * u * u;
          // stand it off the flank, let the tip drop
          let vy = fy, vz = fz, vx = cup;
          [vy, vz] = [vy * Math.cos(turn.drop) + vz * Math.sin(turn.drop), vz * Math.cos(turn.drop) - vy * Math.sin(turn.drop)];
          [vx, vz] = [vx * Math.cos(turn.off) - vz * Math.sin(turn.off), vz * Math.cos(turn.off) + vx * Math.sin(turn.off)];
          [vx, vy] = [vx * Math.cos(turn.roll) - vy * Math.sin(turn.roll), vy * Math.cos(turn.roll) + vx * Math.sin(turn.roll)];
          const x = (p.x * 0.9 + vx) * side, yy = p.y + vy, z = p.z + vz;
          const al = paintFin(s, u, yy, z, c);
          f.add(x, yy, z, c, [s * (rays - 1) + 0.5, u, 0, FIN], typeof al === "number" ? al : 1, pec ? u * side : 0);
        }
      }
      f.sheet(b0, rows, cols);
      ride(b0, t, a, side);
    }
  };
  if (d.pelvic) paired(d.pelvic.t, B(d.pelvic.t) * 0.94 + T(d.pelvic.t) * 0.06, d.pelvic.len, d.pelvic.width, d.pelvic.paint, { off: 0.2, drop: d.pelvic.back ?? 0.8, roll: -(d.pelvic.splay ?? 0.35) }, 0, d.pelvic.rays ?? 7, d.pelvic.cols, d.pelvic.rows);
  if (d.pectoral) paired(d.pectoral.t, d.pectoral.y, d.pectoral.len, d.pectoral.width, d.pectoral.paint, { off: d.pectoral.off ?? 0.7, drop: d.pectoral.drop ?? 0.35, roll: 0 }, 1, d.pectoral.rays ?? 11, d.pectoral.cols, d.pectoral.rows, d.pectoral.fan);

  // ---------------------------------------------------------------- free rays, with skin between them only near their roots
  for (const pl of d.plumes ?? []) {
    const lay0 = new Vector3(...pl.lay), axis = pl.fold && new Vector3(...pl.fold.axis).normalize(), n = pl.rays.length;
    const curves = pl.rays.map((ray) => {
      const keys = ray.path.map((_, i) => i / (ray.path.length - 1)), xs = [0, 1, 2].map((k) => ray.path.map((q0) => q0[k]));
      return (u: number, o: Vector3) => o.set(at(xs[0], keys, u), at(xs[1], keys, u), at(xs[2], keys, u));
    });
    const roots = curves.map((cv) => cv(0, new Vector3())), away = new Vector3(), tan = new Vector3(), across = new Vector3(), over = new Vector3(), was = new Vector3();
    /** how a point near rays i and i + 1 (k of the way over) moves as they fold */
    const folding = (i: number, k: number, pt: Vector3, side: number, idx: number) => {
      f.folds.add(idx);
      if (!axis) return;
      away.set(0, 0, 0);
      for (const [j, share] of [[i, 1 - k], [Math.min(n - 1, i + 1), k]] as const) if (share > 0) away.addScaledVector(was.copy(pt).sub(roots[j]).applyAxisAngle(axis, pl.fold!.angle).add(roots[j]), share);
      away.sub(pt);
      f.gill.push([idx, away.x * side, away.y, away.z]);
    };
    const pec = (u: number, side: number) => (pl.wing ? Math.max(0.01, u) * 0.6 * side : 0), solid = pl.wing ? 1 / 0.55 : 1;
    for (const side of pl.mirror ? [1, -1] : [1]) {
      pl.rays.forEach((ray, i) => {
        const s = n > 1 ? i / (n - 1) : 0, N = 6, L = 34, b0 = f.pos.length / 3;
        const dir = (u: number) => {
          curves[i](Math.min(1, u + 0.02), tan).sub(curves[i](Math.max(0, u - 0.02), was)).normalize();
          across.copy(lay0).addScaledVector(tan, -lay0.dot(tan)).normalize();
          over.crossVectors(tan, across);
        };
        // the rod
        for (let r = 0; r <= L; r++) {
          const u = r / L, rad = ray.r * (1 - 0.8 * u) * (r === L ? 0.1 : 1);
          dir(u);
          for (let j = 0; j < N; j++) {
            const g = (j / N) * Math.PI * 2;
            curves[i](u, p).addScaledVector(across, Math.cos(g) * rad).addScaledVector(over, Math.sin(g) * rad);
            pl.paint(s, u, "ray", c);
            folding(i, 0, p, side, f.add(p.x * side, p.y, p.z, c, [0, u, 0.3, THREAD], solid, pec(u, side)));
          }
        }
        for (let r = 0; r < L; r++) for (let j = 0; j < N; j++) {
          const a0 = b0 + r * N + j, b = b0 + r * N + ((j + 1) % N);
          if (side > 0) f.idx.push(a0, b, a0 + N, b, b + N, a0 + N);
          else f.idx.push(a0, a0 + N, b, b, a0 + N, b + N);
        }
        // the strip of skin along it
        if (ray.feather) {
          const b1 = f.pos.length / 3, R = 30, C = 4;
          for (let r = 0; r <= R; r++) {
            const u = r / R, [w0, w1] = ray.feather(u);
            dir(u);
            for (let j = 0; j <= C; j++) {
              const k = (j / C) * 2 - 1, wide = k > 0 ? w0 * k : w1 * k;
              curves[i](u, p).addScaledVector(across, wide).addScaledVector(over, 0.14 * Math.abs(wide));
              const al = pl.paint(s, u, "feather", c);
              folding(i, 0, p, side, f.add(p.x * side, p.y, p.z, c, [0.5 + k * 0.5, u, 1, FIN], (typeof al === "number" ? al : 1) * solid, pec(u, side)));
            }
          }
          f.sheet(b1, R, C);
        }
        // the skin to the next ray, dipping between the two
        if (ray.web && i < n - 1) {
          const b1 = f.pos.length / 3, R = 14, C = 8, next = pl.rays[i + 1].web ?? ray.web;
          for (let r = 0; r <= R; r++) for (let j = 0; j <= C; j++) {
            const k = j / C, u = (r / R) * lerp(ray.web, next, k) * (1 - 0.34 * Math.sin(k * Math.PI));
            curves[i](u, p).lerp(curves[i + 1](u, q), k);
            const al = pl.paint(lerp(s, (i + 1) / (n - 1), k), u, "web", c);
            folding(i, k, p, side, f.add(p.x * side, p.y, p.z, c, [k + 0.5, 0.3 * (r / R), 1, FIN], (typeof al === "number" ? al : 1) * solid, pec(u, side)));
          }
          f.sheet(b1, R, C);
        }
      });
    }
  }

  // ---------------------------------------------------------------- threads
  for (const th of d.threads ?? []) {
    const keys = th.path.map((_, i) => i / (th.path.length - 1));
    const N = 6, L = 22, tip = new Color(th.tip);
    for (const side of [1, -1]) {
      const b0 = f.pos.length / 3;
      const pt = (u: number, o: Vector3) => o.set(at(th.path.map((k) => k[0]), keys, u) * side, at(th.path.map((k) => k[1]), keys, u), at(th.path.map((k) => k[2]), keys, u));
      for (let r = 0; r <= L; r++) {
        const u = r / L, rad = th.r * (1 - 0.86 * u);
        pt(u, p);
        c.setHex(th.color).lerp(tip, u);
        for (let i = 0; i < N; i++) {
          const g = (i / N) * Math.PI * 2;
          f.add(p.x + Math.cos(g) * rad * 0.7, p.y, p.z + Math.sin(g) * rad, c, [0, u, 0.3, THREAD]);
        }
      }
      for (let r = 0; r < L; r++) for (let i = 0; i < N; i++) {
        const a = b0 + r * N + i, b = b0 + r * N + ((i + 1) % N);
        f.idx.push(a, b, a + N, b, b + N, a + N);
      }
      onJaw(b0, th.path[0][2] + 0.5, th.path[0][1]);
    }
  }

  let trail: LifeBuilt["trail"];
  if (d.streamer) {
    const { path, r, color, tip } = d.streamer, keys = path.map((_, i) => i / (path.length - 1)), ys = path.map((k) => k[0]), zs = path.map((k) => k[1]);
    const N = 7, L = 48, end = new Color(tip), b0 = f.pos.length / 3;
    for (let i = 0; i <= L; i++) {
      const u = i / L, y = at(ys, keys, u), z = at(zs, keys, u), rad = r * smoothstep(u, -0.01, 0.2) * (1 - 0.8 * u) * (i === L ? 0.05 : 1);
      // the ring stands square to the path
      const a = Math.max(0, u - 0.01), b = Math.min(1, u + 0.01), dy = at(ys, keys, b) - at(ys, keys, a), dz = at(zs, keys, b) - at(zs, keys, a), l = Math.hypot(dy, dz) || 1;
      c.setHex(color).lerp(end, u);
      for (let j = 0; j < N; j++) {
        const g = (j / N) * Math.PI * 2, k = Math.sin(g) * rad;
        f.add(Math.cos(g) * rad * 0.6, y + (dz / l) * k, z - (dy / l) * k, c, [0, u, 0.3, THREAD]);
      }
    }
    for (let i = 0; i < L; i++) for (let j = 0; j < N; j++) {
      const a = b0 + i * N + j, b = b0 + i * N + ((j + 1) % N);
      f.idx.push(a, b, a + N, b, b + N, a + N);
    }
    trail = { end: Math.min(...zs), y: at([...ys].reverse(), [...zs].reverse(), -0.5), from: b0, to: f.pos.length / 3 };
  }

  // ---------------------------------------------------------------- spines and horns on the skin
  for (const sp of d.spurs ?? []) {
    const hi = T(sp.t), lo = B(sp.t), a = Math.acos(clamp((sp.y - (hi + lo) / 2) / ((hi - lo) / 2), -1, 1));
    const root = new Vector3(), along = new Vector3(), up = new Vector3(), n = new Vector3(), dir = new Vector3(), side = new Vector3();
    surface(sp.t, a, root);
    along.copy(surface(sp.t - 0.012, a, p)).sub(surface(sp.t + 0.012, a, q)).normalize();
    up.copy(surface(sp.t, a - 0.08, p)).sub(surface(sp.t, a + 0.08, q)).normalize();
    n.crossVectors(along, up).normalize();
    if (n.x < 0) n.negate();
    const turn = sp.turn ?? 0, out = sp.out ?? 0, tip = new Color(sp.tip ?? sp.color), N = 8, R = sp.lens ? 12 : 8;
    dir.copy(along).multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn)).normalize();
    side.crossVectors(n, dir).normalize();
    dir.multiplyScalar(Math.cos(out)).addScaledVector(n, Math.sin(out)).normalize();
    n.crossVectors(dir, side).normalize();
    for (const s of [1, -1]) {
      const b0 = f.pos.length / 3;
      for (let i = 0; i <= R; i++) {
        const u = i / R, w = sp.lens ? Math.pow(Math.sin(Math.PI * clamp(u, 0.004, 0.996)), 0.75) : (1 - u) * (1 - 0.25 * u) + 0.02;
        // (a thorn starts under the skin, a folded blade lies half sunk in it)
        q.copy(root).addScaledVector(dir, sp.lens ? (u - 0.5) * sp.len : (u * 1.25 - 0.25) * sp.len);
        c.setHex(sp.color).lerp(tip, u);
        for (let j = 0; j < N; j++) {
          const g = (j / N) * Math.PI * 2;
          p.copy(q).addScaledVector(side, Math.cos(g) * sp.h * 0.5 * w).addScaledVector(n, Math.sin(g) * sp.h * (sp.lens ? 0.42 : 0.5) * w);
          f.add(p.x * s, p.y, p.z, c, [0, u, 0.3, THREAD]);
        }
      }
      for (let i = 0; i < R; i++) for (let j = 0; j < N; j++) {
        const a0 = b0 + i * N + j, b = b0 + i * N + ((j + 1) % N);
        if (s > 0) f.idx.push(a0, a0 + N, b, b, a0 + N, b + N);
        else f.idx.push(a0, b, a0 + N, b, b + N, a0 + N);
      }
    }
  }

  // ---------------------------------------------------------------- a puffer's spines: folded back along the skin, standing up on the ball
  if (d.spines) {
    const { gap, len, r, tip } = d.spines, N = 5, R = 4, ivory = new Color(tip), root = new Color(), w0 = new Vector3(), w1 = new Vector3();
    let row = 0, spineMove: [number, number] = [0, 0];
    for (let t = 0.98; t > 0.03; t -= gap, row++) {
      // (evenly spread round the body, each row filling the gaps of the last)
      let round = 0;
      for (let i = 0; i <= 24; i++) { surface(t, (i / 24) * Math.PI, p); if (i) round += p.distanceTo(q); q.copy(p); }
      const n = Math.max(2, Math.round((round * 2) / gap));
      for (let i = 0; i < n; i++) {
        const jit = (k: number) => hash3(row, i, k) - 0.5;
        let a = ((i + (row % 2) * 0.5 + jit(1) * 0.35) / n) * Math.PI * 2;
        const tt = t + jit(2) * gap * 0.4, L = len(tt, Math.cos(a)) * (1 + jit(3) * 0.3);
        if (L <= 0) continue;
        a = (a + Math.PI * 2) % (Math.PI * 2);
        const s = a > Math.PI ? -1 : 1, b = s < 0 ? Math.PI * 2 - a : a, f0 = frame(surface, tt, b), f1 = d.swell ? frame(swollen, tt, b) : f0;
        // at rest it lies back, a little proud of the skin; swollen it stands up, leaning back slightly
        const lie = 0.2 + jit(4) * 0.12, d0 = f0.back.clone().multiplyScalar(Math.cos(lie)).addScaledVector(f0.n, Math.sin(lie)).addScaledVector(f0.up, jit(5) * 0.25).normalize();
        const d1 = f1.n.clone().addScaledVector(f1.back, 0.18 + jit(6) * 0.2).addScaledVector(f1.up, jit(7) * 0.2).normalize();
        const e0 = f0.up.clone().addScaledVector(d0, -f0.up.dot(d0)).normalize(), g0 = new Vector3().crossVectors(d0, e0), e1 = f1.up.clone().addScaledVector(d1, -f1.up.dot(d1)).normalize(), g1 = new Vector3().crossVectors(d1, e1);
        p.copy(f0.o);
        paint(tt, Math.cos(b));
        root.copy(c);
        const b0 = f.pos.length / 3;
        for (let k = 0; k <= R; k++) {
          const u = k / R, rad = k === R ? r * 0.06 : r * (1 - 0.72 * u) * (k ? 1 : 1.5), at0 = (u * 1.12 - 0.12) * L;
          c.copy(root).lerp(ivory, smoothstep(u, 0, 0.55));
          for (let j = 0; j < N; j++) {
            const g = (j / N) * Math.PI * 2, x = Math.cos(g) * rad, y = Math.sin(g) * rad;
            w0.copy(f0.o).addScaledVector(d0, at0).addScaledVector(e0, x).addScaledVector(g0, y);
            const v = f.add(w0.x * s, w0.y, w0.z, c, [0, u, 0.3, THREAD]);
            f.rigid.add(v);
            if (k === 0 && j === 0) spineMove = jawMove(tt, f0.o.y, f0.o.z);
            if (Math.abs(spineMove[0]) > 1e-5) f.gape.push([v, 0, spineMove[0], spineMove[1], 0]);
            if (!d.swell) continue;
            w1.copy(f1.o).addScaledVector(d1, at0).addScaledVector(e1, x).addScaledVector(g1, y).sub(w0);
            f.gill.push([v, w1.x * s, w1.y, w1.z]);
          }
        }
        for (let k = 0; k < R; k++) for (let j = 0; j < N; j++) {
          const a0 = b0 + k * N + j, a1 = b0 + k * N + ((j + 1) % N);
          if (s > 0) f.idx.push(a0, a1, a0 + N, a1, a1 + N, a0 + N);
          else f.idx.push(a0, a0 + N, a1, a1, a0 + N, a1 + N);
        }
      }
    }
  }

  // ---------------------------------------------------------------- teeth: thin blades standing on the lower lip
  if (d.teeth) {
    const { n, len } = d.teeth, ivory = new Color(0xf2ecd8), root = new Color(0xb9a888);
    for (const side of [1, -1]) {
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n, t = lerp(d.mouth.t + 0.012, 0.9995, 1 - (1 - k) ** 1.9);
        const hi = T(t), lo = B(t), y = lipY(t) - 0.004, a = Math.acos(clamp((y - (hi + lo) / 2) / ((hi - lo) / 2), -1, 1));
        surface(t, a, p);
        surface(t + (t < 0.99 ? 0.004 : -0.004), a, q).sub(p);
        const L = len * (0.7 + 0.3 * k), along = Math.hypot(q.x, q.z) || 1, ax = (q.x / along) * L * 0.3, az = (q.z / along) * L * 0.3;
        const b0 = f.pos.length / 3, sk: [number, number, number, number] = [0, 0, 0.3, THREAD], x = p.x * side, out = 0.0022 * side;
        f.add(x + ax * side + out, p.y - L * 0.35, p.z + az, root, sk);
        f.add(x - ax * side + out, p.y - L * 0.35, p.z - az, root, sk);
        f.add(x + out * 2.4, p.y + L * 0.05, p.z, ivory, sk);
        f.add(x + out * 1.2, p.y + L * 0.65, p.z, ivory, sk);
        f.idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3, b0 + 2, b0 + 1, b0 + 3);
        const [my, mz] = jawMove(t, p.y, p.z, 1);
        for (let j = b0; j < b0 + 4; j++) f.gape.push([j, 0, my, mz, 0]);
      }
    }
  }

  // ---------------------------------------------------------------- the beard: skin folded away under each gill cover
  if (d.beard !== undefined) {
    const g = d.gill, R = 6, C = 14, dark = new Color(d.beard), edge = dark.clone().lerp(new Color(0x08060a), 0.6);
    for (const side of [1, -1]) {
      const b0 = f.pos.length / 3;
      for (let r = 0; r <= R; r++) {
        const u = r / R;
        for (let i = 0; i <= C; i++) {
          // round the cover's rear edge, from its upper corner down to under the chin
          const phi = lerp(1.0, -2.0, i / C), e = 0.55 + 0.5 * u;
          const t = clamp(g.t - Math.cos(phi) * g.back * e, 0.05, 0.97), y = clamp(g.y + Math.sin(phi) * g.up * e, B(t) * 0.97, T(t) * 0.97);
          const hi = T(t), lo = B(t);
          surface(t, Math.acos(clamp((y - (hi + lo) / 2) / ((hi - lo) / 2), -1, 1)), p);
          const open = u ** 1.2, low = smoothstep(-Math.sin(phi), -0.2, 0.9);
          c.copy(dark).lerp(edge, u);
          const at0 = f.add(p.x * side * 0.8, p.y * 0.92, p.z, c, [i * 0.8, u, 0, FIN], 1.4);
          f.gill.push([at0, side * open * (0.11 - 0.05 * low), -open * 0.13 * low - 0.01 * u, open * 0.045 * Math.cos(phi)]);
        }
      }
      f.sheet(b0, R, C);
    }
  }

  // ---------------------------------------------------------------- into one mesh
  const geo = new BufferGeometry();
  const n = f.pos.length / 3;
  geo.setAttribute("position", new Float32BufferAttribute(f.pos, 3));
  geo.setAttribute("color", new Float32BufferAttribute(f.col, 3));
  geo.setAttribute("aSkin", new Float32BufferAttribute(f.skin, 4));
  geo.setAttribute("aAlpha", new Float32BufferAttribute(f.alpha, 1));
  geo.setAttribute("aPec", new Float32BufferAttribute(f.pec, 1));
  geo.setAttribute("aMem", new Float32BufferAttribute(f.mem, 1));
  geo.setAttribute("aGleam", new Float32BufferAttribute(f.gleam, 1));
  geo.setAttribute("aMark", new Float32BufferAttribute(f.mark, 2));
  const gill = new Float32Array(n * 3);
  for (const [i, x, y, z] of f.gill) gill.set([x, y, z], i * 3);
  geo.setAttribute("aGill", new BufferAttribute(gill, 3));
  const gape = new Float32Array(n * 4);
  for (const [i, x, y, z, inside] of f.gape) gape.set([x, y, z, inside], i * 4);
  geo.setAttribute("aGape", new BufferAttribute(gape, 4));
  geo.setIndex(n > 65535 ? new BufferAttribute(new Uint32Array(f.idx), 1) : new BufferAttribute(new Uint16Array(f.idx), 1));
  // aFin: how far a point stands out past the body (0 on it .. 1 at long fin tips), so fins trail and ripple behind it;
  // aFold: the same above / below the body only, signed, so moods can clamp or flare the fins
  const fin = new Float32Array(n), fold = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = f.pos[i * 3], y = f.pos[i * 3 + 1], z = f.pos[i * 3 + 2], kind = f.skin[i * 4 + 3];
    if (kind === SKIN || kind === EYE || f.rigid.has(i)) continue;
    // (a streamer goes up and down in one piece with the tip of the fin it grows from)
    const past = trail && i >= trail.from && i < trail.to && z < -0.5;
    const t = clamp(z + 0.5, 0, 1), hi = T(t), lo = B(t), dy = y > hi ? y - hi : y < lo ? y - lo : 0;
    fin[i] = clamp(Math.hypot(Math.max(0, Math.abs(x) - W(t)), dy, Math.max(0, -0.5 - z)) / 0.55, 0, 1);
    fold[i] = f.folds.has(i) ? 0 : past ? trail!.y - T(0) : dy;
  }
  geo.setAttribute("aFin", new BufferAttribute(fin, 1));
  geo.setAttribute("aFold", new BufferAttribute(fold, 1));
  if (d.swell) {
    // which way the swollen skin faces
    const full = geo.clone(), at0 = full.getAttribute("position");
    for (let i = 0; i < n; i++) at0.setXYZ(i, f.pos[i * 3] + gill[i * 3], f.pos[i * 3 + 1] + gill[i * 3 + 1], f.pos[i * 3 + 2] + gill[i * 3 + 2]);
    full.computeVertexNormals();
    geo.setAttribute("aSwell", full.getAttribute("normal"));
  }
  geo.computeVertexNormals();
  // (the folded flesh of a shut mouth can lie so flat that it faces nowhere: it looks ahead)
  const nor = geo.getAttribute("normal");
  for (const [i] of f.gape) if (Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i)) < 0.5) nor.setXYZ(i, 0, 0, 1);
  return { geo, top: T, bot: B, tailEnd, trail, sheets };
}
