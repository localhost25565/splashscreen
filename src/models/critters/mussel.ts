// The two freshwater mussels, lifelike and made after photos: the swan mussel (Anodonta cygnea) and the triangle sail mussel
// (Hyriopsis cumingii). The shell is 1 long.
//
// A mussel's shell grows at its edge only, a line at a time, and every line it ever grew is a smaller copy of the edge
// today, rolled up toward the beak. So a valve is drawn just so: `u` runs along the edge, from the back end of the hinge
// round the belly to its front end, `s` out from the beak (0) to the edge (1), and each line is turned a little further out
// than the next one (valve() below). Growth rings, the worn beak and the folds of the sail then fall in place by
// themselves; skin.ts paints them per pixel (VALVE, NACRE).
//
// Inside, two lobes of soft mantle line the valves and meet along the gape. At the back end they part twice: a small smooth
// slit where the water leaves and, under it, a long one fringed with feelers (papillae) where it comes in. The foot, a
// tongue of muscle, comes out between the valves at the buried front end.
//
// How it stands and moves, as in life: dug in front end down, the back end up in the water, gaping a little to filter it. It
// ploughs on its foot: the foot reaches forward into the gravel, swells its tip into an anchor, then contracts and pulls the
// shell after it in a lurch. A knock or a shadow and it draws in its mantle and shuts in a blink, opening again only slowly.
//
// The whole animal but its foot is one mesh, built twice over the same grid: shut, and open (a morph target).
import { type BufferGeometry, BufferGeometry as Geometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group, MathUtils, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { adultLength, sizeFromSeed, type SpeciesId } from "#config";
import { idleUniforms } from "#models/fish/rigs/kit";
import type { BivalveModel } from "./bivalve";
import { limb, valueNoise, type V3 } from "./kit";
import { loft } from "./loft";
import { shellPearl } from "./pearl";
import { FLESH, NACRE, SHELLS, VALVE, critterSkin, fuse, illOf, made, skinKey } from "./skin";

const { smoothstep, lerp, clamp } = MathUtils;

// ------------------------------------------------------------ the species' shapes and colors
export interface Form {
  /** the edge of a valve, from the back end of the hinge round the belly to its front end: [along (+ = front), down from the hinge] */
  edge: [number, number][];
  /** the beak, where it began */
  umbo: [number, number];
  /** how far the shell rolls up toward its beak: the more, the fatter it is */
  roll: number;
  /** how thick the shell is */
  thick: number;
  /** where it stopped growing for a winter, from the beak (0) to the edge (1) */
  winters: number[];
  /** folds fanning out from the beak over the back: how many, how high, and where along the edge they end */
  folds?: [number, number, number];
  /** the back edge of the sail is ragged and hollowed out: how far (along the edge) */
  ragged: number;
  /** the elastic band behind the beak that springs the valves open: from, to, how thick (a sail hides it) */
  ligament?: [[number, number], [number, number], number];
  /** where the soft edges begin (a place on the edge), the middle of the slits water leaves and enters by, and half their length */
  lips: [number, number];
  out: [number, number, number];
  in: [number, number, number];
  /** where a pearl shows in the gape */
  pearl: [number, number];
  /** how it stands: front end tipped down, leaning back (radians), and how much of its height is dug in */
  tip: number;
  lean: number;
  sunk: number;
}

interface Look {
  /** the outer skin from the beak to the edge */
  skin: [number, number, number, number];
  /** the winter lines and dark bands; how strongly green rays show */
  mark: number;
  rays: number;
  /** mother of pearl, its blush, and the bare rim round it */
  nacre: number;
  blush: number;
  rim: number;
  /** mantle, the pigment along the slits, the feelers' tips, the foot */
  mantle: number;
  pigment: number;
  feeler: number;
  foot: number;
}

const FORMS: Partial<Record<SpeciesId, Form>> = {
  // a long oval, rounded in front and drawn out to a blunt point behind; big, light and swollen
  swanMussel: {
    edge: [
      [-0.17, -0.035], [-0.28, 0.022], [-0.38, 0.105], [-0.46, 0.2], [-0.5, 0.285], [-0.485, 0.352], [-0.42, 0.408], [-0.3, 0.462], [-0.14, 0.505],
      [0.04, 0.52], [0.2, 0.5], [0.34, 0.435], [0.44, 0.335], [0.495, 0.2], [0.478, 0.085], [0.42, 0.02], [0.36, 0],
    ],
    umbo: [0.2, -0.004], roll: 1, thick: 0.011, winters: [0.2, 0.36, 0.52, 0.66, 0.78, 0.87, 0.94], ragged: 0,
    ligament: [[0.13, -0.004], [-0.1, -0.023], 0.0095],
    lips: [-0.3, 0.035], out: [-0.42, 0.148, 0.036], in: [-0.497, 0.296, 0.085], pearl: [-0.455, 0.384],
    tip: 0.52, lean: -0.26, sunk: 0.34,
  },
  // flatter, with a tall thin sail standing up from the back of the hinge, both valves' halves of it grown together
  triangleMussel: {
    edge: [
      [0.13, -0.335], [0.05, -0.355], [-0.05, -0.32], [-0.15, -0.225], [-0.26, -0.095], [-0.37, 0.03], [-0.455, 0.125], [-0.5, 0.21], [-0.485, 0.29], [-0.4, 0.355], [-0.24, 0.402],
      [-0.05, 0.426], [0.15, 0.42], [0.32, 0.375], [0.44, 0.29], [0.497, 0.175], [0.495, 0.07], [0.462, 0.008],
    ],
    umbo: [0.29, 0.004], roll: 0.74, thick: 0.013, winters: [0.16, 0.28, 0.4, 0.51, 0.61, 0.7, 0.78, 0.85, 0.91, 0.96], folds: [15, 0.0075, 0.36], ragged: 0.03,
    lips: [-0.38, 0.042], out: [-0.445, 0.112, 0.036], in: [-0.497, 0.235, 0.075], pearl: [-0.46, 0.316],
    tip: 0.4, lean: -0.2, sunk: 0.3,
  },
};

const LOOKS: Partial<Record<SpeciesId, Record<string, Look>>> = {
  swanMussel: {
    olive: { skin: [0x9a8a54, 0xa39a45, 0x747432, 0x34371c], mark: 0x2b2814, rays: 0.4, nacre: 0xdfe6ec, blush: 0xe9dccf, rim: 0x6c6a4a, mantle: 0xd8b98a, pigment: 0x5a4a34, feeler: 0xe4dcc8, foot: 0xf2cfa2 },
    amber: { skin: [0xb08a52, 0xc79a3e, 0xa06a26, 0x54341a], mark: 0x4a2812, rays: 0.1, nacre: 0xe6e6ea, blush: 0xecd8c8, rim: 0x7e5c34, mantle: 0xe0bc8a, pigment: 0x6a4628, feeler: 0xecdcc4, foot: 0xf3cc9a },
  },
  triangleMussel: {
    brown: { skin: [0x7a5430, 0x4e2f1a, 0x2a1a12, 0x17120e], mark: 0x0e0a08, rays: 0.12, nacre: 0xece6e6, blush: 0xefcfcc, rim: 0x2e241c, mantle: 0xcfa478, pigment: 0x33241a, feeler: 0xc9a47c, foot: 0xeec29a },
    jade: { skin: [0xa39a6a, 0x87874f, 0x5d673c, 0x373d28], mark: 0x1c2213, rays: 0.95, nacre: 0xe9ece8, blush: 0xe2d2e6, rim: 0x3a4630, mantle: 0xd2b084, pigment: 0x3a3a22, feeler: 0xd8c49a, foot: 0xeec8a0 },
  },
};

export const isMussel = (species: SpeciesId) => !!FORMS[species];
const lookOf = (species: SpeciesId, variant: string) => LOOKS[species]![variant] ?? Object.values(LOOKS[species]!)[0];

// ------------------------------------------------------------ the shell
/** the outside stands this far off the seam: half the edge's thickness, both valves shut */
export const LIP = 0.0055;
/** how far each valve swings out at the belly when it is fully open (more for a harvest) */
const GAPE = 0.075;
const _c = new Color();

export class Valves {
  private readonly line: Vector3[];
  readonly long: number;
  readonly umbo: [number, number];
  /** where the gape is widest behind: the slits */
  private readonly back: Vector3;

  constructor(readonly f: Form) {
    const curve = new CatmullRomCurve3(f.edge.map(([a, b]) => new Vector3(a, b, 0)), false, "centripetal");
    this.line = curve.getSpacedPoints(400);
    this.long = curve.getLength();
    this.umbo = f.umbo;
    this.back = new Vector3(f.in[0], f.in[1], 0);
  }
  /** the edge at u */
  at(u: number, out: Vector3) {
    const x = clamp(u, 0, 1) * 400, i = Math.min(399, Math.floor(x));
    return out.copy(this.line[i]).lerp(this.line[i + 1], x - i);
  }
  /** the place on the edge nearest (a, b) */
  find(a: number, b: number) {
    let best = 0, d = 9;
    this.line.forEach((p, i) => {
      const e = Math.hypot(p.x - a, p.y - b);
      if (e < d) { d = e; best = i; }
    });
    return best / 400;
  }
  /** how far the beak is from the edge at u */
  span(u: number) {
    const p = this.at(u, new Vector3());
    return Math.hypot(p.x - this.umbo[0], p.y - this.umbo[1]);
  }
  /** how far each valve swings out at (a, b) when it is open; the hinge and the sail over it stay shut */
  gape(a: number, b: number) {
    return GAPE * (0.5 * (b + Math.sqrt(b * b + 0.0016)) - 0.02 + 0.23 * Math.exp(-((a - this.back.x) ** 2 + (b - this.back.y) ** 2) / 0.022));
  }
  /** how many winters old the shell was at s */
  age(s: number) {
    const w = this.f.winters;
    let from = 0;
    for (let i = 0; i < w.length; i++) {
      if (s < w[i]) return i + (s - from) / (w[i] - from);
      from = w[i];
    }
    return w.length + (0.8 * (s - from)) / (1 - from);
  }
  /**
   * A point of the left valve, shut: `u` along the edge, `s` out from the beak. The line grown at s is the edge drawn s times
   * as big and turned outward by the roll of the shell. x = out from the seam, y = -b, z = a.
   */
  point(u: number, s: number, out: Vector3, relief = true) {
    const { roll, folds, ragged } = this.f, [ua, ub] = this.umbo;
    // the sail's front edge is broken off: its lines stop short of the straight line to the beak
    const from = ragged * smoothstep(s, 0.12, 0.4) * (1 - smoothstep(s, 0.8, 1) * 0.7) * (0.72 + 0.75 * valueNoise(s * 26, 3, 1));
    const p = this.at(from + (1 - from) * u, out), v = p.y - ub, turn = Math.min(2.45, -roll * Math.log(Math.max(s, 1e-3)));
    // what stands over the hinge (the sail) stays flat; the rest rolls
    const deep = 0.5 * (v + Math.sqrt(v * v + 0.0036)), shut = Math.pow(smoothstep(Math.min(u, 1 - u) * this.long, 0, 0.07), 0.6);
    let x = s * deep * Math.sin(turn) * shut + LIP;
    if (relief) {
      // a shallow step where it stopped for the winter
      const age = this.age(s), near = age - Math.round(age);
      if (Math.round(age) > 0) x -= 0.0022 * Math.exp(-((near / 0.09) ** 2)) * smoothstep(s, 0.15, 0.4) * shut;
      x += 0.004 * (valueNoise(u * 9, s * 7, 2, 5) - 0.5) * smoothstep(s, 0.2, 0.6) * (1 - smoothstep(s, 0.93, 1));
      if (folds) {
        const [n, high, end] = folds, w = (u / end) * n + 0.35 * valueNoise(u * 20, s * 9, 7);
        x += high * Math.pow(Math.sin(w * Math.PI) ** 2, 1.3) * smoothstep(s, 0.25, 0.75) * smoothstep(u, 0, 0.03) * (1 - smoothstep(u, end * 0.8, end)) * (0.55 + 0.9 * valueNoise(u * 14, s * 11, 9));
      }
    }
    return out.set(x, -(ub + s * (v - deep * (1 - Math.cos(turn)))), ua + s * (p.x - ua));
  }
  /** the same point on the inside of the shell; under the beak, where it curls up tight, it runs straight in to the hinge */
  inside(u: number, s: number, out: Vector3): Vector3 {
    if (s < 0.36) return this.inside(u, 0.36, out).lerp(new Vector3(LIP * 0.6, -this.umbo[1] - 0.004, this.umbo[0]), 1 - Math.max(0, s - 0.16) / 0.2);
    const e = 0.006, a = new Vector3(), b = new Vector3(), n = new Vector3();
    this.point(Math.min(1, u + e), s, a, false).sub(this.point(Math.max(0, u - e), s, n, false));
    this.point(u, s + e, b, false).sub(this.point(u, Math.max(0.01, s - e), n, false));
    n.crossVectors(b, a).normalize();
    if (n.x < 0) n.negate();
    const t = this.f.thick * (0.3 + 0.7 * smoothstep(1 - s, 0, 0.12));
    this.point(u, s, out, false).addScaledVector(n, -t);
    out.x = Math.max(0.0008, out.x);
    return out;
  }
}

/** a sheet over a grid of places along (us) and across (ss) the shell, faces outward for the left valve (`flip`: inward) */
export function sheet(us: number[], ss: number[], at: (u: number, s: number, i: number, j: number) => Vector3, paint: (u: number, s: number, o: Color, j: number) => void, skin: (u: number, s: number, j: number) => [number, number, number, number], flip = false): BufferGeometry {
  const pos: number[] = [], col: number[] = [], sk: number[] = [], idx: number[] = [], n = us.length;
  ss.forEach((s, j) => us.forEach((u, i) => {
    const p = at(u, s, i, j);
    pos.push(p.x, p.y, p.z);
    paint(u, s, _c, j);
    col.push(_c.r, _c.g, _c.b);
    sk.push(...skin(u, s, j));
  }));
  for (let j = 0; j + 1 < ss.length; j++) for (let i = 0; i + 1 < n; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    if (flip) idx.push(a, c, b, b, c, d);
    else idx.push(a, b, c, b, d, c);
  }
  const g = new Geometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setAttribute("aSkin", new Float32BufferAttribute(sk, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** the other valve: the same shape in the mirror */
export function mirrored(g: BufferGeometry): BufferGeometry {
  const m = g.clone(), p = m.getAttribute("position"), n = m.getAttribute("normal"), idx = m.index!;
  for (let i = 0; i < p.count; i++) {
    p.setX(i, -p.getX(i));
    n.setX(i, -n.getX(i));
  }
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i);
    idx.setX(i, idx.getX(i + 1));
    idx.setX(i + 1, a);
  }
  return m;
}

export const steps = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** one valve: its skin, its edge and the mother of pearl inside. `open` 0..1 */
function valve(v: Valves, L: Look, open: number, fine = 1): BufferGeometry[] {
  const f = v.f, tint = new Color();
  const out = (u: number, s: number) => {
    const p = v.point(u, s, new Vector3());
    p.x += open * v.gape(p.z, -p.y);
    return p;
  };
  const within = (u: number, s: number) => {
    const p = v.inside(u, s, new Vector3());
    p.x += open * v.gape(p.z, -p.y);
    return p;
  };
  // more points where the folds are
  const N = Math.round(118 * fine), ends = f.folds ? f.folds[2] : 0.3;
  const us = [...steps(0, ends, Math.round(N * (f.folds ? 0.58 : 0.36))), ...steps(ends, 1, Math.round(N * (f.folds ? 0.42 : 0.64))).slice(1)];
  // rings by how far the shell has turned: crowded at the beak
  const R = Math.round(76 * fine), full = 2.45;
  const ss = [0.002, ...steps(1, 0, R).map((t) => Math.exp((-full / f.roll) * Math.pow(t, 1.5)))];
  const skinAt = (u: number, s: number, o: Color) => {
    const [a, b, c, d] = L.skin, k = s + 0.05 * (valueNoise(u * 6, s * 4, 1, 3) - 0.5);
    o.setHex(a).lerp(tint.setHex(b), smoothstep(k, 0.12, 0.42)).lerp(tint.setHex(c), smoothstep(k, 0.4, 0.8)).lerp(tint.setHex(d), smoothstep(k, 0.8, 1));
    // darker over the back slope, where the skin is thickest
    o.lerp(tint.setHex(d), 0.45 * (1 - smoothstep(u, 0.08, 0.3)) * smoothstep(s, 0.2, 0.6));
  };
  const VS = (u: number, s: number): [number, number, number, number] => [s, u, v.age(s), VALVE];
  const parts = [sheet(us, ss, out, skinAt, VS)];
  // its edge: skin rolled over the rim, all the way round (hinge and sail included)
  const rim = (o: Color, j: number) => { o.lerp(tint.setHex(L.rim), j * 0.35).multiplyScalar(0.8); };
  const over = (u: number, s: number, j: number) => {
    const a = out(u, s), b = within(u, s);
    return j === 1 ? a.lerp(b, 0.5).addScaledVector(new Vector3(0, a.y + v.umbo[1], a.z - v.umbo[0]).normalize(), 0.002) : j ? b : a;
  };
  parts.push(sheet(us, [0, 1, 2], (u, _s, _i, j) => over(u, 1, j), (u, _s, o, j) => { skinAt(u, 1, o); rim(o, j); }, (u) => [1, u, 0.5, VALVE]));
  const inner = ss.filter((s) => s > 0.16).filter((_, i, a) => i % 2 === 0 || i === a.length - 1);
  for (const u of [0, 1]) parts.push(sheet([0, 1, 2], inner, (_u, s, i) => over(u, s, i), (i, s, o) => { skinAt(u, s, o); rim(o, i); }, (_i, s) => [s, u, 0.5, VALVE], u === 0));
  // mother of pearl, with the scars of the two muscles that shut it and the line where the mantle was fastened
  const scars: [number, number, number, number][] = [[lerp(v.umbo[0], 0.5, 0.62), lerp(v.umbo[1], 0.52, 0.32), 0.055, 0.075], [-0.33, f.folds ? 0.115 : 0.15, 0.075, 0.055]];
  parts.push(sheet(us.filter((_, i) => i % 2 === 0 || i === us.length - 1), inner, within, (u, s, o) => {
    const p = within(u, s), n = valueNoise(p.z * 7, p.y * 7, 9);
    o.setHex(L.nacre).lerp(tint.setHex(L.blush), 0.75 * smoothstep(n, 0.35, 0.75) + 0.2 * (1 - smoothstep(s, 0.3, 0.7)));
    for (const [a, b, ra, rb] of scars) o.multiplyScalar(1 - 0.14 * (1 - smoothstep(Math.hypot((p.z - a) / ra, (-p.y - b) / rb), 0.75, 1.05)));
    o.multiplyScalar(1 - 0.12 * Math.exp(-(((s - 0.86) / 0.012) ** 2)));
    o.lerp(tint.setHex(L.rim), smoothstep(s + 0.012 * valueNoise(u * 40, 1, 2), 0.962, 0.985) * 0.85);
  }, (u, s) => [s, u, 1 - smoothstep(s, 0.955, 0.985), NACRE], true));
  return parts;
}

// ------------------------------------------------------------ the soft parts between the valves
/** 1 inside the slit round `mid`, falling to 0 at its ends */
const slit = (u: number, mid: number, half: number, k = 0.5) => Math.pow(Math.max(0, 1 - ((u - mid) / half) ** 2), k);

/** the left lobe of the mantle: it lines the edge of the valve and meets the other in the gape, but for the two slits */
function mantle(v: Valves, L: Look, open: number): BufferGeometry[] {
  const f = v.f, c = new Color(), P = v.long;
  const from = v.find(...f.lips), out = v.find(f.out[0], f.out[1]), inn = v.find(f.in[0], f.in[1]), lo = f.out[2] / P, li = f.in[2] / P;
  const edge = new Vector3(), wall = new Vector3();
  /** half the slit's width, and how far the lobe's edge stands out past the shell */
  const wide = (u: number) => 0.0012 + open * (0.62 * slit(u, out, lo) * gap(u) + 0.86 * slit(u, inn, li) * gap(u));
  const gap = (u: number) => { v.at(u, edge); return LIP + v.gape(edge.x, edge.y); };
  const stands = (u: number) => lerp(-0.05, -0.006 + 0.02 * slit(u, out, lo * 1.7, 1) + 0.019 * slit(u, inn, li * 1.12, 0.7), open);
  // across the lobe, from the wall of the shell to its edge and back down inside the slit: [how far in from the shell's edge, or
  // out with the lobe's own edge (`k` of it), and where between the shell and the slit]
  const rows: [number, number, number][] = [[0.15, 0, -1], [0.1, 0, -1], [0.06, 0, -1], [0.03, 0, -0.95], [0.012, 0.15, 0.1], [0, 0.55, 0.3], [0, 0.88, 0.62], [0, 1, 0.86], [0, 0.96, 1], [0.004, 0.72, 1.04], [0.014, 0.4, 1.02], [0.05, 0, 0.9], [0.1, 0, 0.7], [0.15, 0, 0.3], [0.17, 0, 0]];
  const us = [...new Set([...steps(from, 0.985, 74), ...steps(out - lo, out + lo, 16), ...steps(inn - li, inn + li, 30)])].sort((a, b) => a - b).filter((u) => u >= from);
  const at = (u: number, j: number, q: Vector3) => {
    const [deep, k, x] = rows[j], r = v.span(u), s = 1 + (k * stands(u) - deep - (open ? 0 : 0.012)) / r;
    v.inside(u, Math.min(s, 0.995), wall);
    v.at(u, edge);
    const w = wide(u), half = Math.min(gap(u) * open + LIP, wall.x + open * v.gape(wall.z, -wall.y)) - 0.0018;
    // (beyond the shell's edge it goes straight on, away from the beak)
    q.set(0, -(v.umbo[1] + (edge.y - v.umbo[1]) * s), v.umbo[0] + (edge.x - v.umbo[0]) * s);
    if (s < 0.995) q.set(0, wall.y, wall.z);
    q.x = x < 0 ? Math.max(0.0006, (wall.x + open * v.gape(wall.z, -wall.y) - 0.0018) * -x) : j > 10 ? w * x + (1 - x) * 0.0004 : lerp(half, w, Math.min(1, x)) * (x > 1 ? x : 1);
    return q;
  };
  const near = (u: number) => Math.max(slit(u, out, lo * 1.5, 1), slit(u, inn, li * 1.25, 1));
  const lobe = sheet(us, rows.map((_, j) => j), (u, _s, _i, j) => at(u, j, new Vector3()), (u, _s, o, j) => {
    const k = near(u), t = j / (rows.length - 1), blot = valueNoise(u * 90, j * 0.6, 4);
    o.setHex(L.mantle).multiplyScalar(0.92);
    // pigment along the edge, in blotches, thickest round the slits
    o.lerp(c.setHex(L.pigment), smoothstep(t, 0.2, 0.42) * (1 - smoothstep(t, 0.62, 0.8)) * (0.22 + 0.62 * k) * (0.5 + 0.9 * blot));
    // and going dark inside
    o.multiplyScalar(1 - 0.86 * smoothstep(t, 0.66, 0.9));
  }, () => [0, 0, 0.12, FLESH]);
  const parts = [lobe];
  // the feelers along the lower slit, in two uneven rows: one leaning out, one across the opening like a sieve
  const M = 24, a = new Vector3(), away = new Vector3();
  for (let i = 0; i < M; i++) for (const row of [0, 1]) {
    const u = inn + li * 0.97 * (((i + 0.5 + row * 0.5 + 0.7 * (valueNoise(i * 2.3, row * 7, 6) - 0.5)) / (M + 0.25)) * 2 - 1), h = valueNoise(i * 3.1, row * 5, 2);
    at(u, row ? 9 : 7, a);
    v.at(u, edge);
    away.set(0, -(edge.y - v.umbo[1]), edge.x - v.umbo[0]).normalize();
    const len = (row ? 0.0105 : 0.012) * (0.45 + 1.1 * h) * lerp(0.35, 1, open) * (0.6 + 0.4 * slit(u, inn, li)), root: V3 = [a.x, a.y - away.y * 0.003, a.z - away.z * 0.003];
    const tip: V3 = [Math.max(0.0008, a.x + len * (row ? -0.6 : 0.3 - 0.5 * h)), a.y + away.y * len, a.z + away.z * len + len * 0.5 * (valueNoise(i * 1.7, row * 3, 8) - 0.5)];
    parts.push(...made([limb(root, tip, 0.0031, 0.0015, (_x, y, _z, o) => { o.setHex(L.mantle).lerp(c.setHex(L.pigment), 0.45).lerp(c.setHex(L.feeler), smoothstep(y, -0.5, 0.4)); }, 4)], FLESH));
  }
  return parts;
}

/** the elastic band behind the beak: dark, horny, joining the valves along the hinge */
function ligament(f: Form): BufferGeometry[] {
  if (!f.ligament) return [];
  const [[a0, b0], [a1, b1], r] = f.ligament, at = (t: number): V3 => [0, -lerp(b0, b1, t) + r * 0.25 * Math.sin(Math.PI * t), lerp(a0, a1, t)];
  return [loft({ pts: [at(0), at(0.3), at(0.7), at(1)], r: [[r * 0.6, r * 0.7], [r, r], [r * 0.85, r * 0.85], [r * 0.35, r * 0.4]], radial: 12, rings: 5, kind: FLESH, paint: (u, _x, _y, o) => o.setHex(0x3a2614).multiplyScalar(0.8 + 0.35 * valueNoise(u * 14, 1, 2)) })];
}

/** everything but the foot, shut (0) or open (1): the same points either way */
function animal(v: Valves, L: Look, open: number): BufferGeometry {
  const half = [...valve(v, L, open), ...mantle(v, L, open)];
  return fuse([...half, ...half.map(mirrored), ...ligament(v.f)]);
}

// ------------------------------------------------------------ the foot
/** how far the foot reaches from its root inside the shell when fully out */
const FOOT_LEN = 0.42;

/**
 * The foot in its own frame: from its root (the origin, deep in the shell) forward along -X and down into the gravel. A
 * thick tongue, narrow from side to side, broadest past its middle and rounded off. The model stretches it along X to push it
 * out and draw it in.
 */
function footGeometry(L: Look): BufferGeometry {
  const c = new Color();
  const g = loft({
    pts: [[0.05, 0.004, 0], [-0.05, 0, 0], [-0.15, -0.006, 0], [-0.25, -0.02, 0], [-0.34, -0.044, 0], [-0.4, -0.068, 0]],
    r: [[0.026, 0.05], [0.029, 0.062], [0.03, 0.067], [0.029, 0.064], [0.023, 0.05], [0.013, 0.027]],
    radial: 22, rings: 8, kind: FLESH, ends: [1, 0.8],
    paint: (u, x, y, o) => {
      o.setHex(L.mantle).multiplyScalar(0.85).lerp(c.setHex(L.foot), smoothstep(u, 0.1, 0.45));
      // paler along the sole, and faintly banded where the muscle bunches up
      o.lerp(c.setHex(0xf4dcc0), 0.35 * smoothstep(-y, 0.1, 0.9) * smoothstep(u, 0.3, 0.6));
      o.multiplyScalar(0.93 + 0.07 * Math.sin(u * 46 + x * 2));
    },
  });
  return fuse([g]);
}

// ------------------------------------------------------------ assembly
interface Built {
  geo: BufferGeometry;
  foot: BufferGeometry;
  /** the foot's root, in the model's frame */
  root: Vector3;
  frame: Matrix4;
  up: number;
}
const cache = new Map<string, Built>();

/**
 * How it stands (the ground at y 0, its left side toward +Z, the front end to -X): on its edge, tipped front end down and
 * leaning back a little, and dug in.
 */
function posture(v: Valves): Matrix4 {
  const { tip, lean, sunk } = v.f;
  const m = new Matrix4().makeRotationX(lean).multiply(new Matrix4().makeRotationZ(tip)).multiply(new Matrix4().makeBasis(new Vector3(0, 0, 1), new Vector3(0, 1, 0), new Vector3(-1, 0, 0)));
  let low = Infinity, high = -Infinity;
  for (let i = 0; i <= 200; i++) {
    const p = v.at(i / 200, new Vector3()), y = new Vector3(0, -p.y, p.x).applyMatrix4(m).y;
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  return m.setPosition(0, -(low + sunk * (high - low)), 0);
}

function built(species: SpeciesId, variant: string): Built {
  const key = species + ":" + variant;
  let b = cache.get(key);
  if (b) return b;
  const v = new Valves(FORMS[species]!), L = lookOf(species, variant), frame = posture(v);
  // (built the way it stands, so the box round it fits snugly)
  const geo = animal(v, L, 0).applyMatrix4(frame), wide = animal(v, L, 1).applyMatrix4(frame), from = geo.getAttribute("position"), to = wide.getAttribute("position"), move = new Float32Array(from.count * 3);
  for (let i = 0; i < move.length; i++) move[i] = to.array[i] - from.array[i];
  geo.morphAttributes.position = [new Float32BufferAttribute(move, 3)];
  geo.morphTargetsRelative = true;
  // (lit as it is when open: that is how it is nearly always seen)
  geo.setAttribute("normal", wide.getAttribute("normal"));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  // the foot comes out at the front-most place on the edge that is just above the gravel; its root is well back inside
  const exit = new Vector3(9, 0, 0), p = new Vector3();
  let up = 0;
  for (let i = 0; i <= 300; i++) {
    v.at(i / 300, p);
    p.set(0, -p.y, p.x).applyMatrix4(frame);
    up = Math.max(up, p.y);
    if (p.y > 0.005 && p.y < 0.06 && p.x < exit.x) exit.copy(p);
  }
  b = { geo, foot: footGeometry(L), root: exit.add(new Vector3(0.14, 0.02, 0)), frame, up };
  cache.set(key, b);
  return b;
}

const KINDS = [FLESH, VALVE, NACRE];
/** its skin, with the shell's markings: `seed` moves the bands and the worn patches about, so no two are alike */
function skinOf(species: SpeciesId, variant: string, seed: number) {
  const L = lookOf(species, variant), m = new MeshStandardMaterial({ vertexColors: true });
  const at = new Vector3((seed * 0.37) % 7, (seed * 0.61) % 5, (seed * 0.23) % 3);
  m.onBeforeCompile = (shader) => critterSkin(shader, KINDS, new Color(L.mark), [species === "swanMussel" ? SHELLS.oval : SHELLS.sail, L.rays], at, undefined, illOf(m));
  m.customProgramCacheKey = () => "critter" + skinKey(KINDS);
  return m;
}

export function buildMussel(species: SpeciesId, variant: string, seed = 0): BivalveModel {
  const b = built(species, variant), f = FORMS[species]!;
  const material = skinOf(species, variant, seed);
  const root = new Group(), body = new Group(), frame = new Group();
  root.add(body);
  // (holds the pearl, placed as on the shell before it is tipped)
  frame.matrix.copy(b.frame);
  frame.matrixAutoUpdate = false;
  body.add(frame);
  const shell = new Mesh(b.geo, material);
  shell.morphTargetInfluences = [0.6];
  body.add(shell);
  // the foot: in the body's frame, hidden until it's pushed out
  const foot = new Group();
  foot.position.copy(b.root);
  foot.add(new Mesh(b.foot, material));
  foot.visible = false;
  body.add(foot);
  let footExt = 0, footWant = 0, footAnchor = 0;

  // the pearl, held between the lobes of the mantle in the gape, just under the lower slit
  const [pa, pb] = f.pearl, shown = new Vector3(0, -pb, pa), hidden = new Vector3(0, -lerp(pb, f.umbo[1], 0.22), lerp(pa, f.umbo[0], 0.22)), home = shown.clone();
  const pearl = shellPearl(root, frame, home, material);

  const uniforms = idleUniforms();
  let open = 0.6, t = Math.random() * 10, breath = Math.random() * 6;
  const animate = (dt: number, _move: number, _swim: number, tuck = 0) => {
    t += dt;
    // open: slowly (a few seconds); shut: in a blink. A harvest holds it wide.
    const want = pearl.rising ? 1.8 : (1 - tuck) * (1 - 0.6 * uniforms.uClamp.value);
    open = MathUtils.damp(open, want, want < open ? 14 : 0.7, dt || 1);
    // the slits and the mantle's edge breathe in and out with the gape
    breath += dt * (1.3 + 0.6 * open);
    shell.morphTargetInfluences![0] = open * (1 + 0.06 * Math.sin(breath));
    // it can't be out further than the valves let it (snapping shut draws it in at once)
    footExt = Math.min(MathUtils.damp(footExt, footWant, 6, dt || 1), open * 1.6);
    foot.visible = footExt > 0.02;
    foot.scale.set(Math.max(0.02, footExt), (0.75 + 0.25 * footExt) * (1 + 0.25 * footAnchor), (0.75 + 0.25 * footExt) * (1 + 0.7 * footAnchor));
    // the tip feels about a little as it reaches
    foot.rotation.z = 0.06 * Math.sin(t * 0.9) * (1 - footAnchor);
    foot.rotation.y = 0.05 * Math.sin(t * 0.63 + 1) * (1 - footAnchor);
    home.lerpVectors(hidden, shown, smoothstep(open, 0.1, 0.9));
    pearl.update(dt, open - 0.15);
  };

  const s = adultLength(species) * sizeFromSeed(seed);
  root.scale.setScalar(s);
  const model: BivalveModel = {
    root, body, material, uniforms,
    length: s, total: s, noseZ: 0.5 * s, radius: 0.55 * s, up: b.up * s, down: 0, solid: true,
    animate,
    setPearl: pearl.set,
    harvest: pearl.harvest,
    pearlWorld: pearl.world,
    get openness() { return open; },
    setFoot: (ext, anchor) => { footWant = clamp(ext, 0, 1); footAnchor = clamp(anchor, 0, 1); },
    footReach: FOOT_LEN,
  };
  animate(0, 0, 0, 0);
  for (const part of frame.children) if (!part.visible) part.scale.setScalar(0.05); // (its panel picture is framed by all its parts, unseen ones too)
  return model;
}

/**
 * A dead mussel's empty shell on the gravel. A swan mussel's stays joined at the hinge and falls open, mother of pearl up; a
 * sail mussel's comes apart: one half on its back, the other face down beside it.
 */
export function emptyMussel(species: SpeciesId, variant: string): BufferGeometry {
  const f = FORMS[species]!, v = new Valves(f), L = lookOf(species, variant);
  const left = valve(v, L, 0, 0.8), right = left.map(mirrored), turn = new Matrix4(), place = new Matrix4();
  const put = (parts: BufferGeometry[], m: Matrix4) => parts.forEach((g) => g.applyMatrix4(m));
  if (!f.folds) {
    // each half swings out about the hinge: the line from the beak to its back end
    const [[a, b]] = f.edge, [ua, ub] = f.umbo, level = new Matrix4().makeRotationX(-Math.atan2(ub - b, ua - a)).multiply(new Matrix4().makeTranslation(0, ub, -ua));
    const band = ligament(f);
    for (const parts of [left, right, band]) put(parts, level);
    put(left, turn.makeRotationZ(1.42 - Math.PI));
    put(right, turn.makeRotationZ(Math.PI - 1.42));
    put(band, turn.makeRotationZ(Math.PI));
    return fuse([...left, ...right, ...band]);
  }
  put(left, place.makeRotationZ(-Math.PI / 2 - 0.04));
  put(right, place.makeRotationY(0.5).multiply(turn.makeRotationZ(-Math.PI / 2 + 0.12)).setPosition(0.86, 0, 0.12));
  // both lie on the ground
  for (const parts of [left, right]) {
    const low = Math.min(...parts.map((g) => { g.computeBoundingBox(); return g.boundingBox!.min.y; }));
    put(parts, turn.makeTranslation(0, -low, 0));
  }
  return fuse([...left, ...right]);
}
/** what an empty shell is drawn with */
export const emptyMusselMaterial = (species: SpeciesId, variant: string) => skinOf(species, variant, 3);
