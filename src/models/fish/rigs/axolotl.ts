// Axolotl, proportioned after a reference model: a slightly flattened round head with small dot eyes (black; pink on
// albinos) and a thin smiling mouth; three soft gill lobes fanned back each side (pale down the middle, pink scalloped edges) (pale at the root, colored at
// the tip); a slim body with short stubby legs (the front pair right behind the head); and a long tadpole tail, over
// half the length, a tall narrow blade tapering to a point along the belly line.
// Body and tail are ONE smooth loft, so there is no seam: the tail swims by bending that mesh with a wave that
// travels down it (see `animate`). Legs paddle when it potters about and tuck back along the body when it swims fast.
// Looks: a color morph (`MORPHS`: the pigment) × a pattern painted over it (`patternPainter`); GFP fluoresces green.
import { BufferGeometry, Color, Float32BufferAttribute, Group, MathUtils, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Object3D } from "three";
import { SPECIES, parseAxolotl, type AxolotlColor, type AxolotlPattern } from "#config";
import { blob, combine, hash3, limb, valueNoise, type V3 } from "#models/critters/kit";
import { padBounds, paint } from "#models/geo";
import type { FishModel } from "..";
import { bodyGeometry, paintLoft, sample, type Profile } from "#models/fish/kit";
import { idleUniforms, rigModel } from "./kit";
import { fishFx } from "#models/fish/swimMaterial";

const sm = MathUtils.smoothstep;
const _c = new Color();
const _q = new Quaternion();
const _v = new Vector3();
const FWD = new Vector3(0, 0, 1);

/** A color morph: the pigment it has. Patterns are painted with `mark` (and `pale` for the lighter patches). */
interface Morph {
  body: number;
  belly: number;
  /** gills fade from `gill` at the root to `gillTip` at the edge */
  gill: number;
  gillTip: number;
  /** pattern pigment: dark spots, patches, lines and bands (pale yellow on albinos, which have no dark pigment) */
  mark: number;
  /** the lighter shade of mottled and marbled patches, and the ground of a piebald */
  pale: number;
  /** eye color (default black); albinos have no dark pigment, so their eyes are pink */
  eye?: number;
  /** fluorescent color under blue light (GFP) */
  glow?: number;
}

const MORPHS: Record<AxolotlColor, Morph> = {
  wild: { body: 0x625e40, belly: 0xa59c78, gill: 0x8a5a55, gillTip: 0xb86a66, mark: 0x26261a, pale: 0x8f8a5e },
  leucistic: { body: 0xfff4f2, belly: 0xffe9ec, gill: 0xffe4e8, gillTip: 0xf2677f, mark: 0x3e3438, pale: 0xffffff },
  albino: { body: 0xfbf6ec, belly: 0xfff3ea, gill: 0xffe6e4, gillTip: 0xee6a7a, mark: 0xead08c, pale: 0xffffff, eye: 0xd0506a },
  golden: { body: 0xf6d675, belly: 0xfff3c4, gill: 0xfff0dc, gillTip: 0xee8468, mark: 0xc8902e, pale: 0xfff2bc, eye: 0xc8506a },
  melanoid: { body: 0x24252c, belly: 0x34363f, gill: 0x4a3a52, gillTip: 0x7a5a80, mark: 0x0d0d11, pale: 0x4c4c56 },
  copper: { body: 0xc07a50, belly: 0xe8b48c, gill: 0xf0c8a8, gillTip: 0xd45a44, mark: 0x7a4a2c, pale: 0xe2ac82, eye: 0x8a2a36 },
  gfp: { body: 0xf6f6e8, belly: 0xfcf2ea, gill: 0xffe2e2, gillTip: 0xf07a86, mark: 0x3e3c34, pale: 0xffffff, glow: 0x46ff5a },
};

/**
 * Body + tail cross-sections, front to back, after the reference (slimmed a little): [z, half-width, half-height, center y].
 * Nose is at z 0.37 (in the head), tail tip at -0.9. The belly runs nearly flat; the tail is taller than it is wide.
 */
const TRUNK: [number, number, number, number][] = [
  [0.14, 0.092, 0.105, -0.035],
  [0.02, 0.1, 0.115, -0.062],
  [-0.09, 0.104, 0.108, -0.08],
  [-0.19, 0.08, 0.094, -0.095],
  [-0.3, 0.054, 0.09, -0.104],
  [-0.46, 0.044, 0.09, -0.116],
  [-0.63, 0.033, 0.075, -0.138],
  [-0.77, 0.017, 0.04, -0.164],
  [-0.9, 0.003, 0.005, -0.182],
];
const FRONT = 0.16, BACK = -0.9;
/** where the tail starts to bend, and how long the bending part is */
const TAIL_Z0 = -0.12, TAIL_LEN = TAIL_Z0 - BACK;

/** cross-section at z, linearly between the measured ones */
function trunkAt(z: number): [number, number, number] {
  for (let i = 0; i < TRUNK.length - 1; i++) {
    const [z0, w0, h0, y0] = TRUNK[i], [z1, w1, h1, y1] = TRUNK[i + 1];
    if (z <= z0 && z >= z1) {
      const t = (z0 - z) / (z0 - z1);
      return [w0 + (w1 - w0) * t, h0 + (h1 - h0) * t, y0 + (y1 - y0) * t];
    }
  }
  const e = z > TRUNK[0][0] ? TRUNK[0] : TRUNK[TRUNK.length - 1];
  return [e[1], e[2], e[3]];
}

/** the whole trunk (neck → tail tip) as one smooth loft */
function trunkLoft(skin: (vy: number, x: number, y: number, z: number, o: Color) => void, fine: boolean) {
  const K = 12;
  const t: number[] = [], h: number[] = [], w: number[] = [], y: number[] = [];
  for (let i = 0; i < K; i++) {
    const u = i / (K - 1); // 0 = tail tip → 1 = neck
    const [hw, hh, yc] = trunkAt(BACK + (FRONT - BACK) * u);
    t.push(u); w.push(hw); h.push(hh); y.push(yc);
  }
  const len = FRONT - BACK;
  const P: Profile = { len, t, h, w, y };
  // fine patterns (small dots, thin lines) need closer vertices to stay round and crisp; the rest keep the lighter mesh
  const g = fine ? bodyGeometry(P, 120, 46) : bodyGeometry(P, 84, 32);
  g.translate(0, 0, (FRONT + BACK) / 2);
  return paintLoft(g, (x, yy, z, o) => {
    const u = MathUtils.clamp((z - BACK) / len, 0, 1);
    const hh = sample(P.h, P.t, u) || 0.01;
    skin(MathUtils.clamp((yy - sample(P.y!, P.t, u)) / hh, -1, 1), x, yy, z, o);
  });
}

/**
 * A smooth arm / leg from a (round, radius r0) to b, where it flattens into a wide, thin wrist (half-width wristW,
 * half-height wristH) the same size as the palm, so the flat star hand placed at b carries straight on from it.
 * Colored c0 → c1 along its length. The limbs run mostly sideways, so the flattening ends up horizontal, like the hand.
 */
function armLoft(a: V3, b: V3, r0: number, wristW: number, wristH: number, c0: number, c1: number) {
  _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = _v.length();
  const P: Profile = {
    len,
    t: [0, 0.35, 0.7, 1],
    w: [r0, r0 * 0.8, wristW * 1.1, wristW],
    h: [r0, r0 * 0.72, wristH * 1.5, wristH],
  };
  const g = bodyGeometry(P, 16, 14);
  g.translate(0, 0, len / 2); // root at the origin, tip along +z
  const out = paint(g, (_x, _y, z, o) => o.setHex(c0).lerp(_c.setHex(c1), sm(z / len, 0.3, 1)), true);
  out.applyQuaternion(_q.setFromUnitVectors(FWD, _v.normalize()));
  out.translate(a[0], a[1], a[2]);
  return out;
}

/**
 * One gill along +z, in the game's smooth style: a soft, flattened lobe whose edges ripple in rounded scallops, with
 * soft, fairly thick filaments (the real gill's fimbriae) fanning off both edges. Pale down the middle, pink toward the edges and tip, a
 * deeper pink on the crest of each scallop. Rounded at both ends, so it is one closed surface.
 */
function gillLobe(len: number, c0: number, c1: number, seed: number) {
  const pale = new Color(c0).lerp(new Color(0xffffff), 0.25), paleTip = new Color(c0).lerp(new Color(c1), 0.4);
  const pink = new Color(c1).lerp(new Color(c0), 0.12), deep = new Color(c1).offsetHSL(0, 0.1, -0.08);
  const SCALLOPS = 7, phase = hash3(seed, 1, 2) * Math.PI;
  const bend = (u: number) => 0.1 * len * u * u; // the tip curls a touch toward +y
  const N = 72, M = 20; // along (enough rings for crisp notches between the scallops) × around
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  /** how far out the scallop at u bulges (0 in a notch .. 1 on a crest), and the lobe's half-width there */
  const crestAt = (u: number) => Math.pow(Math.abs(Math.sin(Math.PI * SCALLOPS * u + phase)), 0.6) * sm(u, 0.12, 0.35);
  const halfW = (u: number) => 0.026 * (0.8 + 0.25 * u) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.02)), 0.4) * (0.82 + 0.38 * crestAt(u));
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    // blunt, domed ends; rounded bumps along both edges with a clear notch between each, fading out toward the root
    const crest = crestAt(u);
    const hw = halfW(u), ht = hw * 0.4;
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      const edge = Math.abs(Math.cos(a));
      _c.copy(pale).lerp(paleTip, sm(u, 0.1, 1));
      _c.lerp(pink, sm(edge + u * 0.4, 0.4, 0.85) * sm(u, 0.05, 0.22));
      _c.lerp(deep, sm(edge, 0.6, 0.95) * (0.35 + 0.65 * crest) * sm(u, 0.1, 0.3) * 0.9);
      pos.push(Math.sin(a) * ht, Math.cos(a) * hw + bend(u), u * len);
      col.push(_c.r, _c.g, _c.b);
    }
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j, b = a + M + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }

  // ---- filaments: soft, fairly thick strands fanning off both edges, rooted inside the lobe's rim. Each is a smooth
  // 5-sided tube that tapers to a rounded tip and curves toward the gill's tip; deep pink at the root, a lighter pink
  // at the tip, so they read soft rather than spiky
  const SIDES = 5;
  const tipC = new Color(c1).lerp(new Color(c0), 0.3);
  const n1 = new Vector3(), n2 = new Vector3(), p = new Vector3(), d = new Vector3();
  const strand = (root: Vector3, out: Vector3, flen: number, r0: number) => {
    const T = [0, 0.3, 0.6, 0.85, 0.96];
    const R = [1, 0.85, 0.7, 0.55, 0.38];
    const base = pos.length / 3;
    for (let k = 0; k < T.length; k++) {
      const t = T[k];
      // the direction swings toward +z (the gill's tip) along the strand, so it curves
      d.copy(out).lerp(new Vector3(0, out.y * 0.4, 1), 0.35 * t).normalize();
      p.copy(root).addScaledVector(out, flen * t).add(new Vector3(0, 0, flen * 0.3 * t * t));
      n1.set(1, 0, 0).cross(d).normalize();
      n2.copy(d).cross(n1).normalize();
      _c.copy(deep).lerp(tipC, sm(t, 0.2, 1));
      for (let j = 0; j < SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2, r = r0 * R[k];
        pos.push(p.x + (n1.x * Math.cos(a) + n2.x * Math.sin(a)) * r, p.y + (n1.y * Math.cos(a) + n2.y * Math.sin(a)) * r, p.z + (n1.z * Math.cos(a) + n2.z * Math.sin(a)) * r);
        col.push(_c.r, _c.g, _c.b);
      }
    }
    // a rounded end: one point just past the last ring
    p.addScaledVector(d, r0 * 0.45);
    pos.push(p.x, p.y, p.z);
    col.push(tipC.r, tipC.g, tipC.b);
    const tip = pos.length / 3 - 1;
    for (let k = 0; k < T.length - 1; k++)
      for (let j = 0; j < SIDES; j++) {
        const a0 = base + k * SIDES + j, a1 = base + k * SIDES + ((j + 1) % SIDES);
        idx.push(a0, a1, a0 + SIDES, a1, a1 + SIDES, a0 + SIDES);
      }
    const last = base + (T.length - 1) * SIDES;
    for (let j = 0; j < SIDES; j++) idx.push(last + j, last + ((j + 1) % SIDES), tip);
    for (let j = 1; j < SIDES - 1; j++) idx.push(base, base + j + 1, base + j); // cap the root (inside the lobe)
  };
  const COUNT = 18; // per side
  for (const sy of [1, -1]) {
    for (let k = 0; k < COUNT; k++) {
      const h = hash3(seed, k, sy), h2 = hash3(k, seed + 3, sy);
      const u = 0.14 + (0.82 * (k + 0.4 * h)) / COUNT;
      // longest past the middle, shorter at both ends (a feather's outline)
      const flen = len * 0.2 * Math.pow(Math.sin(Math.PI * Math.min(1, (u - 0.06) / 1.0)), 0.6) * (0.85 + 0.3 * h2);
      const tilt = (h - 0.5) * 0.9; // some lift off the flat, to either face
      const out = new Vector3(Math.sin(tilt) * 0.5, sy * Math.cos(tilt), 0.6 + 0.3 * u).normalize();
      strand(new Vector3(0, sy * halfW(u) * 0.75 + bend(u), u * len), out, flen, 0.0042);
    }
  }

  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * A flat star-shaped hand: `toes` pointed triangular fingers fanned out in front of a small round palm, lying in the
 * XZ plane with the fingers pointing toward +z. Slightly domed on top so it catches the light, thin at the edges.
 */
function starHand(toes: number, ro: number, ri: number, spread: number, th: number, color: number) {
  // outline, going round: finger tip, valley, finger tip, ... then an arc round the back of the palm
  const ring: [number, number][] = [];
  const step = spread / (toes - 1);
  for (let i = 0; i < toes; i++) {
    const a = -spread / 2 + i * step;
    ring.push([Math.sin(a) * ro, Math.cos(a) * ro]);
    if (i < toes - 1) {
      const m = a + step / 2;
      ring.push([Math.sin(m) * ri, Math.cos(m) * ri]);
    }
  }
  const back = 7;
  for (let i = 1; i < back; i++) {
    const a = spread / 2 + step * 0.35 + ((Math.PI * 2 - spread - step * 0.7) * i) / back;
    ring.push([Math.sin(a) * ri * 0.95, Math.cos(a) * ri * 0.95]);
  }
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  _c.setHex(color);
  const n = ring.length;
  // top face: center raised, rim at 0; bottom face: a flatter dome underneath
  for (const [side, h] of [[1, th], [-1, th * 0.5]] as const) {
    const base = pos.length / 3;
    pos.push(0, side * h, 0);
    col.push(_c.r, _c.g, _c.b);
    for (const [x, z] of ring) {
      pos.push(x, 0, z);
      col.push(_c.r, _c.g, _c.b);
    }
    for (let i = 0; i < n; i++) {
      const a = base + 1 + i, b = base + 1 + ((i + 1) % n);
      // ring runs clockwise seen from above, so (center, a, b) faces up
      if (side > 0) idx.push(base, a, b);
      else idx.push(base, b, a);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Paints one of the patterns over the base color `o` at a point: vy (-1 belly .. 1 back), position x y z (model units,
 * nose toward +z) and `head` (1 on the head). Everything is soft value noise, so edges are rounded, never square
 * cells, and each pet's pattern differs with its seed. Features are kept wider than the trunk's vertex spacing (~0.013).
 */
/** patterns with small dots or thin lines: built on a finer mesh */
const FINE = new Set<AxolotlPattern>(["speckled", "freckled", "reticulated"]);

/**
 * How near a point is to the border between irregular cells (jittered-grid Worley noise, `f` cells per unit): the gap
 * between the nearest and second-nearest cell centers, 0 right on a border, in cell widths.
 */
function cellEdge(x: number, y: number, z: number, f: number, sd: number) {
  x *= f; y *= f; z *= f;
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let d1 = 9, d2 = 9;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++)
      for (let c = -1; c <= 1; c++) {
        const cx = ix + a, cy = iy + b, cz = iz + c;
        const dx = cx + hash3(cx + sd, cy, cz) - x, dy = cy + hash3(cx, cy + sd, cz + 7) - y, dz = cz + hash3(cx + 3, cy, cz + sd) - z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
  return d2 - d1;
}

/**
 * Round dots, one in some of the cells of a jittered grid (`f` cells per unit): `density` 0..1 of the cells get one, of
 * radius rMin..rMax cell widths. 1 inside a dot, 0 outside, with a soft rim.
 */
function dots(x: number, y: number, z: number, f: number, sd: number, density: number, rMin: number, rMax: number) {
  x *= f; y *= f; z *= f;
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let best = 0;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++)
      for (let c = -1; c <= 1; c++) {
        const cx = ix + a, cy = iy + b, cz = iz + c;
        const h = hash3(cx + 11, cy + sd, cz - 5);
        if (h >= density) continue;
        const r = rMin + (rMax - rMin) * (h / density);
        // keep the dot inside its cell's neighborhood: centers jitter by up to half a cell
        const dx = cx + 0.25 + 0.5 * hash3(cx + sd, cy, cz) - x, dy = cy + 0.25 + 0.5 * hash3(cx, cy + sd, cz + 7) - y, dz = cz + 0.25 + 0.5 * hash3(cx + 3, cy, cz + sd) - z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        best = Math.max(best, 1 - sm(d, r * 0.7, r));
      }
  return best;
}

type Painter = (vy: number, x: number, y: number, z: number, head: number, o: Color) => void;
function patternPainter(pattern: AxolotlPattern, L: Morph, sd: number): Painter {
  const n = (x: number, y: number, z: number, f: number, k: number) => valueNoise(x * f, y * f, z * f, sd + k);
  /** pigment sits on the back and flanks, little of it on the belly */
  const backK = (vy: number, lo = -0.55) => sm(vy, lo, 0.25);
  const mark = new Color(L.mark), pale = new Color(L.pale);
  switch (pattern) {
    case "solid":
      // one even color: only a faint, wide shading so it isn't flat plastic
      return (vy: number, x: number, y: number, z: number, _h: number, o: Color) => o.lerp(mark, 0.1 * n(x, y, z, 6, 1) * backK(vy));
    case "speckled":
      // small round dots scattered all over the back and flanks
      return (vy: number, x: number, y: number, z: number, _h: number, o: Color) => o.lerp(mark, dots(x, y, z, 24, sd, 0.7, 0.22, 0.4) * backK(vy) * 0.9);
    case "mottled":
      // irregular light and dark patches, both soft-edged
      return (vy: number, x: number, y: number, z: number, _h: number, o: Color) => {
        const v = 0.7 * n(x, y, z, 13, 4) + 0.3 * n(x, y, z, 29, 5);
        const k = backK(vy, -0.8);
        o.lerp(mark, sm(v, 0.55, 0.66) * k * 0.8);
        o.lerp(pale, sm(-v, -0.42, -0.32) * k * 0.65);
      };
    case "freckled":
      // small dark freckles crowded on the head and along the back, thinning down the flanks and toward the tail
      return (vy: number, x: number, y: number, z: number, head: number, o: Color) => {
        const dense = Math.max(head, sm(vy, 0.1, 0.8)) * (0.5 + 0.5 * sm(z, -0.6, 0.1));
        o.lerp(mark, dots(x, y, z, 32, sd + 1, 0.25 + 0.6 * dense, 0.22, 0.33) * backK(vy, -0.3));
      };
    case "marbled": {
      // soft swirls of shades blending into each other: the noise is warped by more noise, so the shapes stream and curl
      return (vy: number, x: number, y: number, z: number, _h: number, o: Color) => {
        const w = n(x, y, z, 7, 7) - 0.5;
        const v = n(x + w * 0.2, y + w * 0.15, z - w * 0.25, 11, 8);
        const k = backK(vy, -0.8);
        o.lerp(mark, sm(v, 0.5, 0.72) * k * 0.6);
        o.lerp(pale, sm(-v, -0.48, -0.28) * k * 0.55);
      };
    }
    case "piebald": {
      // a pale ground with a few big, clearly edged patches of the full color (darkened a touch), mostly up top
      const ground = new Color(L.pale).lerp(new Color(0xffffff), 0.35), patch = new Color(L.body).lerp(mark, 0.55);
      return (vy: number, x: number, y: number, z: number, _h: number, o: Color) => {
        const v = 0.8 * n(x, y, z, 8, 9) + 0.2 * n(x, y, z, 21, 10);
        o.copy(ground).lerp(patch, sm(v, 0.53, 0.6) * sm(vy, -0.4, 0.2));
      };
    }
    case "reticulated":
      // a net of dark lines over the back and flanks: the edges between irregular cells, each cell's middle left clear
      return (vy: number, x: number, y: number, z: number, _h: number, o: Color) => {
        const w = (n(x, y, z, 9, 11) - 0.5) * 0.02; // a little wobble so the lines aren't ruler-straight
        const e = cellEdge(x + w, y, z - w, 15, sd);
        o.lerp(mark, (1 - sm(e, 0.12, 0.3)) * backK(vy, -0.35) * 0.85);
      };
    case "banded":
      // dark saddles across the back and tail, a little wavy, fading down the flanks
      return (vy: number, x: number, y: number, z: number, _h: number, o: Color) => {
        const wob = (n(x, y, z, 9, 13) - 0.5) * 0.06;
        const b = Math.sin(((z + wob) / 0.17) * Math.PI * 2);
        o.lerp(mark, sm(b, 0.15, 0.45) * sm(vy, -0.35, 0.3) * 0.85);
      };
  }
}

/**
 * GFP: the skin fluoresces green. A faint green cast under white light; under blue light or moonlight the green takes
 * over (its own light, whatever the lamp's color), and in the night glow pass (systems/fishGlow.ts) it draws as flat
 * green. Dark bits (eyes, mouth, dark pattern marks) stay dark.
 */
function fluoresce(m: MeshStandardMaterial, glow: number) {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uGfp = { value: new Color(glow) };
    shader.uniforms.uFxLight = fishFx.light;
    shader.uniforms.uFxBlue = fishFx.blue;
    shader.uniforms.uGlowPass = fishFx.glowPass;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uGfp; uniform float uFxLight; uniform float uFxBlue; uniform float uGlowPass;")
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>
        float gfpTop = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
        float gfpLit = smoothstep(0.25, 0.6, gfpTop);
        gl_FragColor.rgb += uGfp * gfpLit * 0.05 * (0.4 + uFxLight);
        float gfpRound = 0.65 + 0.35 * abs(dot(normalize(normal), normalize(vViewPosition)));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uGfp * gfpLit * gfpRound, uFxBlue * 0.85);
        if (uGlowPass > 0.5) gl_FragColor.rgb = uGfp * gfpLit;`);
  };
  m.customProgramCacheKey = () => "axolotl-gfp";
}

// The pieces that move together (one pivot, one material) are merged into a single mesh: one draw call (and one
// shadow draw) per pivot rather than one per blob, so the 41 pieces of the mouth draw as one. All parts but the tail
// are rigid, so normal frustum culling is safe; the tail's bounds are grown to cover its swing (buildAxolotl).
const mesh = (g: BufferGeometry[], mat: MeshStandardMaterial, parent: Object3D) => {
  const m = new Mesh(combine(g), mat);
  parent.add(m);
  return m;
};

export function buildAxolotl(seed?: number, variant?: string): FishModel {
  const look = parseAxolotl(variant);
  const L = MORPHS[look.color.id];
  const sd = (seed ?? 0) % 997;
  const def = SPECIES.axolotl;
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 });
  // the gill lobes are thin: draw both sides so a squashed edge never looks see-through
  const gillMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, side: 2 });
  if (L.glow !== undefined) for (const m of [mat, gillMat]) fluoresce(m, L.glow);
  const root = new Group();
  const body = new Group();
  body.position.z = 0.265; // center the model on its middle (nose 0.37 → tail tip -0.9) so it turns around it
  root.add(body);

  /** skin color from vy (-1 belly .. 1 back), the position (for the pattern) and `head` (1 on the head, where freckles crowd) */
  const paintPattern = patternPainter(look.pattern.id, L, sd);
  const fine = FINE.has(look.pattern.id);
  const skinAt = (vy: number, x: number, y: number, z: number, o: Color, head = 0) => {
    o.setHex(L.body);
    paintPattern(vy, x, y, z, head, o);
    o.lerp(_c.setHex(L.belly), sm(-vy, 0.0, 0.8) * (look.pattern.id === "piebald" ? 0.45 : 0.8));
  };
  /** the same for blobs, whose paint gets the unit-sphere position (y is already -1..1) */
  const skin = (x: number, y: number, z: number, o: Color) => skinAt(y, x * 0.15, y * 0.15, z * 0.15 + 0.2, o, 1);

  // ---- head: round and a little flattened, a touch wider than the body
  const HC: V3 = [0, -0.005, 0.215], HR: V3 = [0.17, 0.122, 0.155];
  /** a point on the head's surface in direction n (unit-ish), pushed out by `out` */
  const onHead = (nx: number, ny: number, nz: number, out = 1): V3 => {
    const l = Math.hypot(nx, ny, nz);
    return [HC[0] + (HR[0] * nx * out) / l, HC[1] + (HR[1] * ny * out) / l, HC[2] + (HR[2] * nz * out) / l];
  };
  // head, eyes and mouth are rigid on the body: one mesh (drawn once the mouth is added below)
  const face: BufferGeometry[] = [blob(HC, HR, skin, [0, 0, 0], fine ? [56, 36] : [40, 26])];

  // ---- body + tail: one seamless loft. Keep its rest shape so the tail can be bent each frame.
  const trunk = mesh([trunkLoft((vy, x, y, z, o) => skinAt(vy, x, y, z, o, sm(z, 0.02, 0.14)), fine)], mat, body);
  const tPos = trunk.geometry.getAttribute("position") as Float32BufferAttribute;
  const tNor = trunk.geometry.getAttribute("normal") as Float32BufferAttribute;
  const restPos = Float32Array.from(tPos.array as Float32Array);
  const restNor = Float32Array.from(tNor.array as Float32Array);
  // measured at rest, then grown: the tail tip swings up to ~0.13 to either side (see `animate`)
  padBounds(trunk.geometry, 1, 0.2);
  // The bend depends only on a vertex's rest z, and the loft's vertices sit on rings of equal z: list the rings once, so
  // each frame works the wave out per ring (a few dozen) instead of per vertex (thousands)
  const ringZ: number[] = [];
  const ringOf = new Int32Array(restPos.length / 3).fill(-1);
  {
    const seen = new Map<number, number>();
    for (let v = 0; v < ringOf.length; v++) {
      const z = restPos[v * 3 + 2];
      if (z >= TAIL_Z0) continue;
      let r = seen.get(z);
      if (r === undefined) {
        r = ringZ.length;
        ringZ.push(z);
        seen.set(z, r);
      }
      ringOf[v] = r;
    }
  }
  const ringOff = new Float64Array(ringZ.length), ringCos = new Float64Array(ringZ.length), ringSin = new Float64Array(ringZ.length);

  // ---- eyes: small dots on the sides of the head, set high and forward (black, pink on albinos)
  for (const s of [1, -1] as const) {
    face.push(blob(onHead(s * 0.8, 0.38, 0.5, 0.995), [0.009, 0.019, 0.019], L.eye ?? 0x1c1c20, [0, 0, 0], [12, 10]));
  }

  // ---- mouth: a thin dark line set into the face, curving up at the corners (flush, so it reads as a mouth)
  const mouth: BufferGeometry[] = [];
  let prev: V3 | null = null;
  for (let k = -10; k <= 10; k++) {
    const a = (k / 10) * 0.85; // swing round the head
    const e = -0.28 + 0.18 * (k / 10) ** 2; // corners lift
    const p = onHead(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e), 0.993);
    const r = 0.0032 + 0.0032 * (1 - Math.abs(k / 10));
    if (prev) mouth.push(limb(prev, p, r, r, 0x6e2a32, 6));
    mouth.push(blob(p, [r, r, r], 0x6e2a32, [0, 0, 0], [6, 5])); // round joints, no gaps
    prev = p;
  }
  mesh([...face, ...mouth], mat, body);

  // ---- gills: three soft lobes per side with rounded, scalloped edges, rooted just inside the head, fanned up / out / down-out and back
  const gills: { sw: Group; s: 1 | -1; k: number }[] = [];
  /** direction (out, up, back), roll (flat side faces the fan) and length per leaf: top, middle, bottom */
  const FAN: { d: V3; roll: number; len: number }[] = [
    { d: [0.45, 1.0, -0.55], roll: 1.25, len: 0.2 },
    { d: [1.0, 0.35, -0.5], roll: 0.6, len: 0.22 },
    { d: [1.0, -0.25, -0.45], roll: 0.1, len: 0.19 },
  ];
  for (const s of [1, -1] as const) {
    FAN.forEach(({ d: [dx, dy, dz], roll, len }, k) => {
      const g = new Group();
      const at = onHead(s * 0.9, 0.42 - k * 0.3, -0.3, 0.9);
      g.position.set(at[0], at[1], at[2]);
      g.rotation.order = "YXZ";
      g.rotation.set(-Math.asin(dy / Math.hypot(dx, dy, dz)), Math.atan2(s * dx, dz), s * roll);
      const sw = new Group();
      g.add(sw);
      const leaf = new Mesh(gillLobe(len, L.gill, L.gillTip, sd + k * 7 + (s > 0 ? 0 : 3)), gillMat);
      sw.add(leaf);
      body.add(g);
      gills.push({ sw, s, k });
    });
  }

  // ---- short stubby legs at belly level, rooted inside the body: front pair right behind the head, hind pair mid-body.
  // Each is one smooth tapered capsule with a soft flat hand and four small pointed fingers.
  const legs: { g: Group; s: 1 | -1; hind: boolean }[] = [];
  for (const s of [1, -1] as const) {
    for (const hind of [false, true]) {
      const g = new Group();
      g.position.set(s * (hind ? 0.07 : 0.065), hind ? -0.12 : -0.1, hind ? -0.09 : 0.12);
      const end: V3 = hind ? [s * 0.1, -0.045, -0.03] : [s * 0.1, -0.055, 0.03];
      // the arm slims into a flat wrist thinner than the palm and ends just under the palm's center, so its rounded
      // end is hidden inside the palm: no pinch, the hand just flares out of the wrist
      const r0: V3 = [-s * 0.02, 0.01, 0];
      const dl = Math.hypot(end[0] - r0[0], end[1] - r0[1], end[2] - r0[2]);
      const wristEnd: V3 = [end[0] + ((end[0] - r0[0]) / dl) * 0.006, end[1] - 0.004, end[2] + ((end[2] - r0[2]) / dl) * 0.006];
      const parts: BufferGeometry[] = [armLoft(r0, wristEnd, 0.03, 0.014, 0.0055, L.body, L.belly)];
      // a flat star hand: four fingers in front, five toes behind, fanned out and forward (front) / back (hind)
      const hand = starHand(hind ? 5 : 4, 0.05, 0.024, hind ? 2.5 : 2.3, 0.011, L.belly);
      hand.rotateX(0.18); // tip the fingers down a touch, onto the gravel
      hand.rotateY(Math.atan2(s * 0.1, hind ? -0.07 : 0.07));
      hand.translate(end[0], end[1] - 0.002, end[2]);
      parts.push(hand);
      mesh(parts, mat, g);
      body.add(g);
      legs.push({ g, s, hind });
    }
  }

  // ---- animation ------------------------------------------------------------------------------------------------
  // `move` is the swim speed. A wave travels from the hips to the tail tip, bigger and quicker the faster it goes; the
  // head counter-sways a little; legs paddle while pottering and fold back against the body when swimming fast.
  let t = Math.random() * 10, phase = Math.random() * 6;
  let swim = 0; // eased 0..1 swim amount
  let flick = 0;
  const wave = (z: number, amp: number) => {
    if (z >= TAIL_Z0) return 0;
    const d = TAIL_Z0 - z, u = d / TAIL_LEN;
    return amp * Math.pow(u, 1.5) * Math.sin(phase - d * 7);
  };
  const animate = (dt: number, move: number) => {
    t += dt;
    const sp = Math.min(1.5, Math.max(0, move));
    swim += (sm(sp, 0.15, 0.7) - swim) * Math.min(1, dt * 3);
    phase += dt * (2.2 + sp * 6);
    const amp = 0.035 + 0.075 * swim + 0.02 * Math.min(1, sp);

    // bend the tail: shift each vertex sideways by the wave and turn its normal to match the slope
    for (let r = 0; r < ringZ.length; r++) {
      const z = ringZ[r];
      const slope = (wave(z + 0.004, amp) - wave(z - 0.004, amp)) / 0.008;
      const c = 1 / Math.sqrt(1 + slope * slope); // cos / sin of the bend angle
      ringOff[r] = wave(z, amp);
      ringCos[r] = c;
      ringSin[r] = slope * c;
    }
    const p = tPos.array as Float32Array, n = tNor.array as Float32Array;
    for (let v = 0, i = 0; v < ringOf.length; v++, i += 3) {
      const r = ringOf[v];
      if (r < 0) continue; // ahead of the tail: never moves
      const c = ringCos[r], s = ringSin[r];
      p[i] = restPos[i] + ringOff[r];
      const nx = restNor[i], nz = restNor[i + 2];
      n[i] = nx * c + nz * s;
      n[i + 2] = -nx * s + nz * c;
    }
    tPos.needsUpdate = true;
    tNor.needsUpdate = true;
    body.rotation.y = -Math.sin(phase) * (0.02 + 0.03 * swim); // the head counters the tail a touch

    // mood: stressed or sick, the gills curl forward and barely move; excited, they flick quickly
    const low = uniforms.uClamp.value, hi = uniforms.uFlare.value;
    flick += dt * 11 * hi;
    // the gills have their own material: keep their health and stress tint in step with the skin
    gillMat.color.copy(mat.color);
    gillMat.emissive.copy(mat.emissive);
    for (const { sw, s, k } of gills) {
      sw.rotation.x = Math.sin(t * 2.4 + k * 0.9 + (s > 0 ? 0 : 1.7)) * (0.1 + 0.05 * swim) * (1 - 0.7 * low) + Math.sin(flick + k) * 0.22 * hi;
      sw.rotation.y = Math.sin(t * 1.9 + k * 1.3 + s) * 0.08 - s * 0.7 * low;
    }
    for (const { g, s, hind } of legs) {
      const paddle = Math.sin(t * (2.2 + sp * 2) + (hind ? Math.PI : 0) + (s > 0 ? 0 : Math.PI * 0.5)) * 0.35 * (1 - swim);
      g.rotation.y = s * (swim * (hind ? 1.0 : 1.15) + paddle); // fold back along the body when swimming
      g.rotation.z = s * swim * 0.25;
    }
  };

  const uniforms = idleUniforms();
  return rigModel(def, seed, { root, body, material: mat, uniforms, animate }, { length: 0.6, total: 1.27, noseZ: 0.635, radius: 0.42, up: 0.3, down: 0.2 });
}
