// Yellow seahorse (Hippocampus kuda), after photos: an upright fish in a coat of bony rings, eleven round its trunk and
// some thirty-six down its tail, with low knobs where they cross the ridges that run the length of it. A horse's head is
// set at an angle on an arched neck: deep cheeks, a tube of a snout, eyes on little turrets that look about each on its
// own, and a low crown bent back. A deep belly, and a long square tail that coils forward and holds on.
// It swims upright, pushed by a clear fin fluttering on its lower back and steered by two small ones behind its cheeks.
//   - One skin over bones (hide.ts) for the trunk, neck, head, eyes and fins. A wave runs along each fin.
//   - The tail has no bones: it is one smooth curve, worked out here each frame (hanging in a loose coil, or wound round
//     what it holds: uGrip, uStem…) and followed in the vertex shader (TAIL).
//   - A father's pouch, on the front of the root of his tail, swells with the brood (uGravid).
// Built standing up, its tail straight down, 1 unit from its crown to the tip of its tail (how a seahorse's height is
// measured); the root of the tail is at 0.
import { Box3, BufferGeometry, Color, Float32BufferAttribute, MathUtils, MeshDepthMaterial, RGBADepthPacking, type SkinnedMesh, Vector3 } from "three";
import { SPECIES, seedSex } from "#config";
import type { V3 } from "#models/critters/kit";
import { valueNoise } from "#models/critters/kit";
import { loft, through } from "#models/critters/loft";
import { BONY, VEIL } from "#models/critters/skin";
import type { FishModel } from "..";
import type { FishUniforms } from "#models/fish/swimMaterial";
import { eyeball, hideFor, wear, type HideBuilder } from "./hide";
import { idleUniforms, rigModel } from "./kit";

const { clamp, lerp, smoothstep: sm, damp } = MathUtils;

/** the uniforms a seahorse's pet sets on top of the usual mood ones (read here, not by the shader) */
export interface SeahorseUniforms extends FishUniforms {
  /** 0..1 how firmly its tail is wound round the stem at uStem (in its body's space), which runs along uStemDir and is uStemR thick */
  uGrip: { value: number };
  uStem: { value: Vector3 };
  uStemDir: { value: Vector3 };
  uStemR: { value: number };
  /** 0..1 how far it draws its free tail up, close to the bottom */
  uTuck: { value: number };
}
/** where it holds on, from the root of its tail: how far in front of it the stem is, and how far down the tail goes round it */
export const HOLD = { ahead: 0.135, below: 0.17 };

interface Look { body: number; back: number; belly: number; spot: number; crown: number; fin: number; iris: number; fine: number }
const LOOKS: Record<string, Look> = {
  yellow: { body: 0xeab22e, back: 0xc67a1e, belly: 0xf6e6ae, spot: 0x3c2812, crown: 0x9c5c1c, fin: 0xf3e2ae, iris: 0xd2b265, fine: 74 },
  black: { body: 0x4d453d, back: 0x2c2622, belly: 0x8b8074, spot: 0x0c0a09, crown: 0x1f1a17, fin: 0xb0a698, iris: 0xa9976f, fine: 66 },
  red: { body: 0xc64a2c, back: 0x8f2b1b, belly: 0xeaae88, spot: 0x4a140d, crown: 0x7a2417, fin: 0xf0b89c, iris: 0xd9a866, fine: 72 },
};

/** the tail: its length, and half its thickness `s` of the way down */
const TAIL = 0.63;
const thick = (s: number) => 0.0035 + 0.0275 * Math.pow(Math.max(0, 1 - s / TAIL), 0.85);
/** how many rings lie above a point (11 down the trunk, 36 down the tail, closer together toward its tip) */
const RINGS = 11, NECK = 0.265;
const tailRing = (s: number) => RINGS + 36 * (1 - Math.pow(Math.max(0, 1 - s / TAIL), 1.35));
const downTail = (ring: number) => TAIL * (1 - Math.pow(Math.max(0, 1 - (ring - RINGS) / 36), 1 / 1.35));

// ------------------------------------------------------------------ shapes

/** one cross-section: its middle (y, z), its reach to the back, the front and the side, how square it is, and which ring it is in */
interface Row { y: number; z: number; back: number; front: number; w: number; square: number; ring: number }

/**
 * A closed skin over cross-sections in the side plane. `a` runs round each from the back (0) to the belly (π). `out` pushes
 * a point outward; `paint` colors it.
 */
function barrel(rows: Row[], radial: number, out: (r: Row, a: number, x: number, u: number) => number, paint: (r: Row, a: number, y: number, z: number, x: number, o: Color) => void): BufferGeometry {
  const pos: number[] = [], col: number[] = [], skin: number[] = [], idx: number[] = [], c = new Color(), n = rows.length;
  const put = (r: Row, x: number, y: number, z: number, a: number) => {
    paint(r, a, y, z, x, c);
    pos.push(x, y, z);
    col.push(c.r, c.g, c.b);
    skin.push(r.ring, 0, 0, BONY);
  };
  rows.forEach((r, i) => {
    const p = rows[Math.max(0, i - 1)], q = rows[Math.min(n - 1, i + 1)], len = Math.hypot(q.y - p.y, q.z - p.z) || 1;
    const ty = (q.y - p.y) / len, tz = (q.z - p.z) / len; // along the body; (−tz, ty) points out of its back
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2, k = Math.cos(a), s = Math.sin(a);
      const kk = Math.sign(k) * Math.pow(Math.abs(k), r.square), ss = Math.sign(s) * Math.pow(Math.abs(s), r.square);
      const f = out(r, a > Math.PI ? Math.PI * 2 - a : a, ss * r.w, i / (n - 1)), h = (k > 0 ? r.back : r.front) * kk * f, x = ss * r.w * f;
      put(r, x, r.y - tz * h, r.z + ty * h, a);
    }
  });
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < radial; j++) {
    const a = i * radial + j, b = i * radial + ((j + 1) % radial);
    idx.push(a, b, a + radial, b, b + radial, a + radial);
  }
  for (const i of [0, n - 1]) {
    const m = pos.length / 3;
    put(rows[i], 0, rows[i].y, rows[i].z, Math.PI / 2);
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j, b = i * radial + ((j + 1) % radial);
      if (i) idx.push(a, b, m);
      else idx.push(b, a, m);
    }
  }
  return finish(pos, col, skin, idx);
}

function finish(pos: number[], col: number[], skin: number[], idx: number[]) {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setAttribute("aSkin", new Float32BufferAttribute(skin, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** a clear fin of fine rays: at `u` along its root it runs from `root(u)` out along `way(u)`; seen from both sides */
function veil(root: (u: number) => V3, way: (u: number) => V3, rays: number, color: number, rim: number): BufferGeometry {
  const cols = rays * 2, rows = 7, pos: number[] = [], col: number[] = [], skin: number[] = [], idx: number[] = [], c0 = new Color(color), c1 = new Color(rim), c = new Color();
  for (let face = 0; face < 2; face++) for (let i = 0; i <= cols; i++) {
    const u = i / cols, r = root(u), d = way(u);
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      pos.push(r[0] + d[0] * v, r[1] + d[1] * v, r[2] + d[2] * v);
      c.copy(c0).lerp(c1, sm(v, 0, 0.45));
      col.push(c.r, c.g, c.b);
      skin.push(u * (rays - 1) + 0.5, v, 0, VEIL);
    }
  }
  const half = (cols + 1) * (rows + 1);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const a = i * (rows + 1) + j, b = a + rows + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1, half + a, half + a + 1, half + b, half + a + 1, half + b + 1, half + b);
  }
  return finish(pos, col, skin, idx);
}

// ------------------------------------------------------------------ the head's own frame

const HEAD = { y: 0.326, z: -0.036, pitch: 0.6, len: 0.212 };
const dirY = -Math.sin(HEAD.pitch), dirZ = Math.cos(HEAD.pitch);
/** a point `s` of the way from the back of the head to the tip of the snout, `up` above its middle line and `x` to the side */
const onHead = (s: number, up: number, x = 0): V3 => [x, HEAD.y + dirY * s * HEAD.len + dirZ * up, HEAD.z + dirZ * s * HEAD.len - dirY * up];
const EYE = { s: 0.35, up: 0.0095, x: 0.0215, r: 0.0152 };

// (y, middle z, back, front, side), from inside the head down to the root of the tail
const TRUNK: [number, number, number, number, number][] = [
  [0.334, -0.022, 0.02, 0.02, 0.018], [0.326, -0.041, 0.026, 0.027, 0.0215], [0.303, -0.054, 0.0275, 0.029, 0.0235], [0.27, -0.05, 0.03, 0.034, 0.027], [0.236, -0.03, 0.036, 0.046, 0.0335], [0.198, -0.008, 0.045, 0.063, 0.041],
  [0.16, 0.008, 0.053, 0.077, 0.047], [0.12, 0.012, 0.055, 0.08, 0.049], [0.08, 0.01, 0.051, 0.069, 0.045], [0.04, 0.004, 0.042, 0.049, 0.037], [0, 0, 0.033, 0.034, 0.0295],
];
/** the trunk's cross-section `u` of the way down it, and at height y */
function trunkOf(u: number): Omit<Row, "ring" | "square"> {
  const at = (k: number) => through(TRUNK.map((r) => r[k]), u);
  return { y: at(0), z: at(1), back: at(2), front: at(3), w: at(4) };
}
function trunkAt(y: number) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 22; i++) {
    const m = (lo + hi) / 2;
    if (through(TRUNK.map((r) => r[0]), m) > y) lo = m;
    else hi = m;
  }
  return { ...trunkOf(lo), y, u: lo };
}

const FIN = { from: 0.032, to: 0.142 };

function build(b: HideBuilder, look: Look, male: boolean) {
  const base = new Color(look.body), back = new Color(look.back), belly = new Color(look.belly), crown = new Color(look.crown);
  const trunk = b.bone([0, 0, 0]), chest = b.bone([0, 0.13, 0.005], trunk), neck = b.bone([0, 0.25, -0.038], chest), head = b.bone([0, 0.318, -0.036], neck);
  const eyes = [1, -1].map((s) => b.bone(onHead(EYE.s, EYE.up, s * EYE.x), head));

  // ---- trunk, neck and tail: one skin. Rings stand up in the middle, with a knob where each ridge crosses them
  const rows: Row[] = [];
  const nape = trunkAt(NECK).u;
  for (let i = 0; i <= 16; i++) rows.push({ ...trunkOf((nape * i) / 16), square: 1, ring: -1 + i / 16 });
  for (let i = 1; i <= RINGS * 7; i++) {
    const ring = i / 7;
    rows.push({ ...trunkAt(NECK * (1 - ring / RINGS)), square: lerp(1, 0.86, ring / RINGS), ring });
  }
  for (let i = 1; i <= 36 * 5; i++) {
    const ring = RINGS + i / 5, s = downTail(ring), r = i === 180 ? 0.0012 : thick(s);
    rows.push({ y: -s, z: 0, back: r, front: r, w: r * 0.88, square: lerp(0.86, 0.74, sm(s, 0, 0.1)), ring });
  }
  const ridgesT = [0.44, 1.2, 1.98, Math.PI], ridgesL = [Math.PI / 4, (Math.PI * 3) / 4];
  const ridge = (a: number, tail: number) => {
    const near = (l: number[], w: number) => l.reduce((m, r) => Math.max(m, Math.exp(-(((a - r) / w) ** 2))), 0);
    return lerp(near(ridgesT, 0.15), near(ridgesL, 0.22), tail);
  };
  const skinned = barrel(rows, 56, (r, a) => {
    if (r.ring < 0) return 1;
    const tail = sm(r.ring, RINGS - 1.5, RINGS + 1), g = (r.ring % 1) - 0.5, hump = Math.exp(-((g / 0.24) ** 2)), k = ridge(a, tail), on = sm(r.ring, 0, 1.5);
    return 1 + on * (hump * (0.028 + 0.075 * k) + 0.024 * k - 0.012);
  }, (r, a, y, z, _x, o) => {
    const down = Math.cos(a), clouds = valueNoise(z * 22, y * 22, a * 1.2, 3);
    o.copy(base).lerp(back, sm(down, -0.1, 0.95) * 0.75).lerp(belly, sm(-down, 0.15, 0.85) * (r.ring < RINGS ? 0.85 : 0.55));
    // darker saddles down the tail
    if (r.ring > RINGS) o.lerp(back, sm(Math.sin(r.ring * 0.72), 0.35, 0.9) * 0.4 * (1 - sm(-down, -0.2, 0.9)));
    o.multiplyScalar(0.86 + 0.28 * clouds);
  });
  b.along([[0, 0, 0], [0, 0.13, 0.005], [0, 0.25, -0.038], [0, 0.34, -0.045]], [trunk, chest, neck], 0.5, skinned);

  // ---- the head
  const HS = [0, 0.05, 0.12, 0.2, 0.28, 0.36, 0.43, 0.5, 0.58, 0.7, 0.82, 0.91, 0.97, 1];
  const col = (v: number[]) => (s: number) => {
    let i = 1;
    while (i < HS.length - 1 && s > HS[i]) i++;
    const f = (s - HS[i - 1]) / (HS[i] - HS[i - 1]), p = v[Math.max(0, i - 2)], q = v[i - 1], r = v[i], t = v[Math.min(HS.length - 1, i + 1)];
    return Math.max(0.001, q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - t + f * (3 * (q - r) + t - p))));
  };
  const upTo = col([0.006, 0.027, 0.036, 0.038, 0.0365, 0.031, 0.0235, 0.0172, 0.0144, 0.0134, 0.0134, 0.0149, 0.0144, 0.005]);
  const downTo = col([0.006, 0.03, 0.042, 0.047, 0.043, 0.032, 0.022, 0.017, 0.0146, 0.0137, 0.0139, 0.0157, 0.0158, 0.006]);
  const wide = col([0.005, 0.022, 0.0285, 0.031, 0.0295, 0.0255, 0.02, 0.0158, 0.0136, 0.0128, 0.0127, 0.0137, 0.013, 0.005]);
  const headRows: Row[] = Array.from({ length: 73 }, (_, i) => {
    const s = i / 72, [, y, z] = onHead(s, 0);
    return { y, z, back: upTo(s), front: downTo(s), w: wide(s), square: 1, ring: -2 };
  });
  const local = (y: number, z: number) => ({ s: ((y - HEAD.y) * dirY + (z - HEAD.z) * dirZ) / HEAD.len, up: (y - HEAD.y) * dirZ - (z - HEAD.z) * dirY });
  const skull = barrel(headRows, 64, (r, a, x, s) => {
    const up = Math.cos(a) * (a < Math.PI / 2 ? r.back : r.front), side = Math.abs(x) > 0.004 ? 1 : 0;
    const e = Math.hypot((s - EYE.s) * HEAD.len, up - EYE.up), g = Math.hypot((s - 0.165) * HEAD.len * 0.9, up + 0.012);
    // a turret under the eye, the rounded gill cover, a low bump on the bridge of the nose
    return 1 + side * (0.3 * Math.exp(-((e / 0.0165) ** 2)) + 0.13 * (1 - sm(g, 0.018, 0.029))) + 0.16 * Math.exp(-(((s - 0.47) / 0.035) ** 2 + (a / 0.5) ** 2)) + 0.05 * Math.sin(Math.max(0, s - 0.1) * 60) * (1 - sm(s, 0.2, 0.32)) * Math.exp(-((a / 0.6) ** 2));
  }, (_r, a, y, z, x, o) => {
    const { s, up } = local(y, z), down = Math.cos(a), g = Math.hypot((s - 0.165) * HEAD.len * 0.9, up + 0.012), e = Math.hypot((s - EYE.s) * HEAD.len, up - EYE.up);
    o.copy(base).lerp(back, sm(down, 0, 0.95) * 0.7).lerp(belly, sm(-down, 0.1, 0.9) * 0.6);
    // pale bands round the snout, a dark rim behind the gill cover, thin dark lines raying out from the eye
    o.lerp(belly, sm(Math.sin(s * 52 + 0.6), 0.5, 0.95) * sm(s, 0.48, 0.6) * 0.5);
    if (Math.abs(x) > 0.004) {
      o.lerp(crown, (1 - sm(Math.abs(g - 0.0275), 0.0008, 0.0035)) * 0.6 * (1 - sm(s, 0.17, 0.26)));
      const ray = Math.atan2(up - EYE.up, (s - EYE.s) * HEAD.len);
      o.lerp(crown, sm(Math.sin(ray * 9), 0.55, 0.95) * sm(e, 0.016, 0.02) * (1 - sm(e, 0.03, 0.045)) * 0.42);
    }
    o.multiplyScalar(0.88 + 0.24 * valueNoise(z * 34, y * 34, x * 34, 5));
    // the mouth: a small slit across the tip, turned up
    o.lerp(tint.setHex(0x1c120d), sm(s, 0.955, 0.985) * (1 - sm(Math.abs(up - 0.0035), 0.0012, 0.0036)) * 0.9);
  });
  b.on(head, skull);

  // ---- the crown: a low knob bent back, with five blunt points round a hollow top; small knobs over the eyes and cheeks
  const top = onHead(0.15, 0.027), tip = onHead(0.035, 0.054);
  b.on(head, tag(loft({
    pts: [top, [0, lerp(top[1], tip[1], 0.5), lerp(top[2], tip[2], 0.42)], tip], r: [[0.0155, 0.019], [0.0105, 0.0125], [0.0112, 0.0128]], radial: 30, rings: 8, ends: [1, 0.4], up: [0, 0, 1],
    bump: (u, x, y) => 1 + 0.2 * sm(u, 0.55, 0.95) * Math.cos(Math.atan2(y, x) * 5),
    paint: (u, _x, _y, o) => o.copy(base).lerp(back, 0.6).lerp(crown, sm(u, 0.3, 1) * 0.8),
  })));
  const knob = (at: V3, r: number, to: V3) => tag(loft({ pts: [[at[0] - to[0] * r, at[1] - to[1] * r, at[2] - to[2] * r], at, [at[0] + to[0] * r, at[1] + to[1] * r, at[2] + to[2] * r]], r: [r * 1.4, r, r * 0.5], radial: 10, rings: 3, up: [1, 0, 0.2], paint: (u, _x, _y, o) => o.copy(base).lerp(crown, u * 0.8) }));
  for (const s of [1, -1]) {
    b.on(head, knob(onHead(0.29, 0.031, s * 0.017), 0.0042, [s * 0.4, 0.9, 0]), knob(onHead(0.15, -0.032, s * 0.0235), 0.0042, [s * 0.75, -0.66, 0]));
    b.on(neck, knob([s * 0.0285, 0.258, -0.03], 0.0045, [s * 0.95, 0.1, 0.25]));
  }

  // ---- eyes, looking out to the sides and a little ahead
  [1, -1].forEach((s, i) => b.on(eyes[i], eyeball(onHead(EYE.s, EYE.up, s * EYE.x), EYE.r, [s, 0.05, 0.22], look.iris, 0.4)));

  // ---- the fins, each on bones along its root for a wave to run through
  const spine = (y: number): V3 => { const r = trunkAt(y); return [0, y, r.z - r.back + 0.004]; };
  const FN = 5, finAt = (u: number) => spine(lerp(FIN.from, FIN.to, u));
  const finBones = Array.from({ length: FN }, (_, i) => b.bone(finAt(i / FN), trunk));
  b.along(Array.from({ length: FN + 1 }, (_, i) => finAt(i / FN)), finBones, 0.5, veil(finAt, (u) => {
    const h = 0.062 * Math.pow(Math.sin(Math.PI * lerp(0.13, 0.9, u)), 0.55), a = lerp(-0.62, 0.5, u);
    return [0, Math.sin(a) * h, -Math.cos(a) * h];
  }, 18, look.body, look.fin));
  const ears: number[][] = [];
  for (const s of [1, -1]) {
    const at = (u: number): V3 => onHead(0.045, lerp(-0.021, 0.013, u), s * 0.02), PN = 3;
    const bones = Array.from({ length: PN }, (_, i) => b.bone(at(i / PN), head));
    ears.push(bones);
    b.along(Array.from({ length: PN + 1 }, (_, i) => at(i / PN)), bones, 0.5, veil(at, (u) => {
      const a = lerp(-0.75, 0.75, u), l = 0.04 * (0.82 + 0.18 * Math.sin(Math.PI * u));
      const o = onHead(0, Math.sin(a) * l), n = onHead(0, 0), back0 = Math.cos(a) * l;
      return [s * back0 * 0.72, o[1] - n[1] - dirY * back0 * 0.69, o[2] - n[2] - dirZ * back0 * 0.69];
    }, 15, look.body, look.fin));
  }

  // ---- a father's pouch, half sunk in the root of the tail: smooth and pale, and it swells with the brood
  if (male) {
    const rowsP: Row[] = Array.from({ length: 27 }, (_, i) => {
      const u = i / 26, r = Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2));
      return { y: lerp(0.022, -0.128, u), z: 0.014, back: 0.018 * r + 0.0005, front: 0.036 * r + 0.0005, w: 0.0265 * r + 0.0005, square: 1, ring: -2 };
    });
    const pouch = barrel(rowsP, 40, () => 1, (_r, a, y, z, _x, o) => o.copy(base).lerp(belly, sm(-Math.cos(a), -0.2, 0.7) * 0.8).multiplyScalar(0.92 + 0.16 * valueNoise(z * 40, y * 40, 2)));
    const p = pouch.getAttribute("position"), to = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i) - 0.014, k = sm(z, -0.012, 0.012);
      to.set([x * 1.1 * k, (y + 0.053) * 0.22 * k, z * 1.5 * k], i * 3);
    }
    pouch.setAttribute("aTo", new Float32BufferAttribute(to, 3));
    b.on(trunk, pouch);
  }
}
const tint = new Color();
/** a loft of the same bony skin, without rings */
function tag(g: BufferGeometry) {
  const a = g.getAttribute("aSkin");
  for (let i = 0; i < a.count; i++) a.setXYZW(i, -2, 0, 0, BONY);
  return g;
}

// ------------------------------------------------------------------ the tail

const SEG = 36, STEP = TAIL / SEG;
/** follows the tail's curve: `uTailP` where it runs, `uTailN` which way its front faces there */
const TAIL_PARS = /* glsl */ `
uniform vec3 uTailP[${SEG + 1}];
uniform vec3 uTailN[${SEG + 1}];
uniform float uPouch;
attribute vec3 aRest;
#ifdef TAIL_SWELLS
attribute vec3 aTo;
#endif
void tailFrame(float s, out vec3 at, out vec3 along, out vec3 front) {
  float k = clamp(s, 0.0, ${TAIL.toFixed(4)}) / ${STEP.toFixed(6)};
  int i = int(min(k, ${(SEG - 1).toFixed(1)}));
  float f = k - float(i);
  vec3 b = uTailP[i], c = uTailP[i + 1], a = i > 0 ? uTailP[i - 1] : b + vec3(0.0, ${STEP.toFixed(6)}, 0.0), d = i < ${SEG - 1} ? uTailP[i + 2] : 2.0 * c - b;
  at = b + 0.5 * f * (c - a + f * (2.0 * a - 5.0 * b + 4.0 * c - d + f * (3.0 * (b - c) + d - a)));
  along = normalize(0.5 * (c - a) + f * (2.0 * a - 5.0 * b + 4.0 * c - d) + 1.5 * f * f * (3.0 * (b - c) + d - a));
  front = mix(uTailN[i], uTailN[i + 1], f);
  front = normalize(front - along * dot(front, along));
}`;
const TAIL_NORMAL = /* glsl */ `
if (aRest.y < 0.0) {
  vec3 tAt, tAlong, tFront;
  tailFrame(-aRest.y, tAt, tAlong, tFront);
  objectNormal = cross(tFront, tAlong) * objectNormal.x - tAlong * objectNormal.y + tFront * objectNormal.z;
}`;
const TAIL_POINT = /* glsl */ `
transformed = aRest;
#ifdef TAIL_SWELLS
transformed += aTo * uPouch;
#endif
if (transformed.y < 0.0) {
  vec3 tAt, tAlong, tFront;
  tailFrame(-transformed.y, tAt, tAlong, tFront);
  transformed = tAt + tAlong * max(0.0, -transformed.y - ${TAIL.toFixed(4)}) + cross(tFront, tAlong) * transformed.x + tFront * transformed.z;
}`;

/**
 * The model itself is kept with its tail loosely coiled, for whatever doesn't draw it with the shader above (an outline, the
 * box round it for a picture). `aRest` is where each point is on the straight tail, which is what the shader bends.
 */
function coilAtRest(g: BufferGeometry) {
  if (g.getAttribute("aRest")) return;
  const at = g.getAttribute("position"), P = [new Vector3()], D: Vector3[] = [], p = new Vector3(), front = new Vector3(), side = new Vector3();
  g.setAttribute("aRest", at.clone());
  for (let i = 0, a = 0; i < SEG; i++) {
    const s = (i + 0.5) * STEP;
    a += STEP * lerp(1.1, 1 / lerp(0.062, 0.02, clamp((s - 0.3) / (TAIL - 0.3), 0, 1)), sm(s, 0.23, 0.35));
    D.push(new Vector3(0.13 * sm(s, 0.3, 0.45), -Math.cos(a), Math.sin(a)).normalize());
    P.push(P[i].clone().addScaledVector(D[i], STEP));
  }
  for (let n = 0; n < at.count; n++) {
    p.fromBufferAttribute(at, n);
    if (p.y >= 0) continue;
    const k = Math.min(-p.y / STEP, SEG), i = Math.min(SEG - 1, Math.floor(k)), d = D[i];
    front.set(0, d.z, -d.y).normalize();
    side.crossVectors(front, d);
    const { x, z } = p;
    p.copy(P[i]).addScaledVector(d, (k - i) * STEP).addScaledVector(side, x).addScaledVector(front, z);
    at.setXYZ(n, p.x, p.y, p.z);
  }
}

const REACH = new Box3(new Vector3(-0.4, -0.7, -0.45), new Vector3(0.4, 0.42, 0.5));
const v0 = new Vector3(), v1 = new Vector3(), e1 = new Vector3(), e2 = new Vector3(), q0 = new Vector3(), q1 = new Vector3(), t1 = new Vector3(), last = new Vector3(), dir = new Vector3(), nrm = new Vector3();

/** the curve the tail follows when it winds round a stem: where it runs and which way its front (the stem's side) lies */
function windRound(P: Vector3[], N: Vector3[], stem: Vector3, up: Vector3, r: number, side: number) {
  // e1: from the stem to the body, square to the stem; e2: the way round
  e1.copy(stem).negate().addScaledVector(up, stem.dot(up));
  if (e1.lengthSq() < 1e-8) e1.set(0, 0, -1);
  e1.normalize();
  e2.crossVectors(up, e1).multiplyScalar(side);
  let h = 0, s = 0, next = 0;
  const helix = (a: number, o: Vector3) => o.copy(stem).addScaledVector(up, h).addScaledVector(e1, Math.cos(a) * (r + thick(s))).addScaledVector(e2, Math.sin(a) * (r + thick(s)));
  const emit = (p: Vector3, n: Vector3) => {
    // (evenly spaced along the curve)
    const d = last.distanceTo(p);
    while (next <= SEG && s + d >= next * STEP - 1e-9) {
      const k = d > 1e-9 ? clamp((next * STEP - s) / d, 0, 1) : 0;
      P[next].copy(last).lerp(p, k);
      N[next].copy(n);
      next++;
    }
    s += d;
    last.copy(p);
  };
  // down from the root and round onto the stem in one bend
  const a0 = 0.55;
  s = 0.2;
  helix(a0, q1);
  t1.copy(e1).multiplyScalar(-Math.sin(a0)).addScaledVector(e2, Math.cos(a0)).addScaledVector(up, -0.75).normalize();
  const m = q1.length();
  s = 0;
  last.set(0, 0, 0);
  for (let i = 0; i <= 28; i++) {
    const u = i / 28, u2 = u * u, u3 = u2 * u;
    q0.set(0, -m * (u3 - 2 * u2 + u) * 1.15, 0).addScaledVector(q1, 3 * u2 - 2 * u3).addScaledVector(t1, (u3 - u2) * m * 1.15);
    v1.copy(e1).multiplyScalar(-Math.cos(a0 * u)).addScaledVector(e2, -Math.sin(a0 * u));
    emit(q0, v1.lerp(v0.set(0, 0, 1), (1 - u) * (1 - u)).normalize());
  }
  // then round and round it, each turn under the last
  for (let a = a0; next <= SEG && a < 40; a += 0.14) {
    h -= 0.14 * ((r + thick(s)) * 0.75 * Math.exp(-(a - a0) / 0.7) + thick(s) * 0.36);
    helix(a + 0.14, q0);
    emit(q0, v1.copy(e1).multiplyScalar(-Math.cos(a + 0.14)).addScaledVector(e2, -Math.sin(a + 0.14)));
  }
}

// ------------------------------------------------------------------ the animal

export function buildSeahorse(seed?: number, variant?: string): FishModel {
  const id = variant && LOOKS[variant] ? variant : "yellow", look = LOOKS[id], sd = seed ?? 0, male = seedSex(sd) === "m";
  const hide = hideFor(`seahorse-${id}-${male ? "m" : "f"}`, (b) => build(b, look, male));
  coilAtRest(hide.geometry);
  const { root, body, bones, material } = wear(hide, { mark: look.spot, pattern: [40, look.fine], seed: sd, clear: true }, REACH);

  // ---- the tail's curve goes to the skin's shader, and to the one that draws its shadow
  const points = Array.from({ length: SEG + 1 }, (_, i) => new Vector3(0, -i * STEP, 0)), fronts = points.map(() => new Vector3(0, 0, 1));
  const tail = { uTailP: { value: points }, uTailN: { value: fronts }, uPouch: { value: 0 } };
  const follow = (shader: { uniforms: Record<string, unknown>; vertexShader: string }) => {
    Object.assign(shader.uniforms, tail);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${male ? "#define TAIL_SWELLS\n" : ""}${TAIL_PARS}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${TAIL_NORMAL}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${TAIL_POINT}`);
  };
  const skin = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => { skin.call(material, shader, renderer); follow(shader); shader.vertexShader = shader.vertexShader.replace("vCr = position;", "vCr = aRest;"); };
  material.customProgramCacheKey = () => (male ? "hide-seahorse-m" : "hide-seahorse");
  const shade = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  shade.onBeforeCompile = follow;
  shade.customProgramCacheKey = () => (male ? "seahorse-shade-m" : "seahorse-shade");
  body.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) o.customDepthMaterial = shade; });

  // ---- animation
  const v = (value = 0) => ({ value });
  const uniforms: SeahorseUniforms = { ...idleUniforms(), uGravid: v(), uGrip: v(), uStem: { value: new Vector3(0, -HOLD.below, HOLD.ahead) }, uStemDir: { value: new Vector3(0, 1, 0) }, uStemR: v(0.03), uTuck: v() };
  const [, chest, neck, head, eyeL, eyeR] = bones, fin = bones.slice(6, 11), ears = [bones.slice(11, 14), bones.slice(14, 17)];
  const held = points.map(() => new Vector3()), heldN = points.map(() => new Vector3(0, 0, 1));
  const side = sd % 2 ? 1 : -1, looks = [0, 1].map(() => ({ x: 0, y: 0, next: Math.random() * 2 }));
  let t = Math.random() * 10, beat = 0, go = 0, nod = 0, nodTo = 0, nodT = 1;
  const animate = (dt: number, move: number) => {
    t += dt;
    const sick = uniforms.uClamp.value, keen = uniforms.uFlare.value, grip = uniforms.uGrip.value;
    go = dt > 0 ? damp(go, Math.min(1, move), 3, dt) : Math.min(1, move);
    // a wave runs up the back fin, faster than the eye follows when it swims; the two small ones flicker in time
    beat += dt * (7 + 30 * go + 8 * keen) * (1 - 0.65 * sick);
    const wave = (0.16 + 0.34 * go + 0.1 * keen) * (1 - 0.6 * sick);
    fin.forEach((b, i) => { b.rotation.y = Math.sin(beat - i * 1.25) * wave; });
    ears.forEach((e, k) => e.forEach((b, i) => { b.rotation.y = (k ? -1 : 1) * (0.12 + Math.sin(beat * 0.9 - i * 1.1 + k * 0.5) * wave * 1.1 - 0.55 * sick); }));
    // it looks about: the head turns and nods now and then, each eye on its own
    nodT -= dt;
    if (nodT <= 0) { nodTo = (Math.random() - 0.5) * 0.3; nodT = 1.5 + Math.random() * 4; }
    nod = damp(nod, nodTo * (1 - sick), 2, dt);
    head.rotation.set(0.04 * Math.sin(t * 0.8) + nod * 0.7 + 0.34 * sick - 0.16 * keen + 0.1 * go, nod * 0.8, 0);
    neck.rotation.x = 0.03 * Math.sin(t * 0.8 - 0.4) + 0.2 * sick - 0.08 * keen;
    chest.rotation.x = 0.02 * Math.sin(t * 0.8 - 0.8) + 0.12 * sick;
    looks.forEach((e, i) => {
      e.next -= dt;
      if (e.next <= 0) { e.x = (Math.random() - 0.5) * 0.7; e.y = (Math.random() - 0.5) * 0.9; e.next = 0.5 + Math.random() * (sick > 0.5 ? 6 : 2.6); }
      const b = i ? eyeR : eyeL;
      b.rotation.set(damp(b.rotation.x, e.x, 14, dt), damp(b.rotation.y, e.y, 14, dt), 0);
    });
    // it leans into its way as it swims, and rocks a little where it hangs
    body.rotation.x = Math.sin(t * 0.7) * 0.03 + 0.22 * go * (1 - grip) + 0.1 * sick;
    tail.uPouch.value = uniforms.uGravid!.value * (1 + 0.04 * Math.sin(t * 2.1));

    // ---- the tail: hanging, it curls forward into a loose coil that opens and closes a little, and trails as it swims
    const breathe = Math.sin(t * 0.55), tuck = uniforms.uTuck.value, s0 = (0.3 - 0.1 * sick + 0.05 * go + 0.015 * breathe) * (1 - 0.7 * tuck), r0 = 0.062 + 0.02 * go * (1 - tuck) - 0.008 * sick + 0.004 * breathe + 0.012 * tuck, r1 = 0.02 + 0.012 * go;
    if (grip > 0.001) windRound(held, heldN, uniforms.uStem.value, uniforms.uStemDir.value, uniforms.uStemR.value, side);
    let a = -0.5 * go * (1 - grip) * (1 - tuck) + 0.05 * Math.sin(t * 0.7 - 0.6);
    const lean = a;
    for (let i = 0; i < SEG; i++) {
      const s = (i + 0.5) * STEP, coil = lerp(r0, r1, clamp((s - s0) / (TAIL - s0), 0, 1));
      const bend = lerp(1.1 + 0.5 * Math.sin(t * 0.7 - s * 6) * (1 - sick), 1 / coil, sm(s, s0 - 0.07, s0 + 0.05));
      a += bend * STEP;
      // (straight down at the very root, where it leaves the trunk; each turn of the coil a little beside the last)
      const root = sm(s, 0, 0.07), w = lean * root + (a - lean);
      dir.set(side * 0.13 * sm(s, s0, s0 + 0.15), -Math.cos(w), Math.sin(w)).normalize();
      nrm.set(0, Math.sin(w), Math.cos(w));
      if (grip > 0.001) {
        const g = sm(grip * 1.7 - (0.7 * i) / SEG, 0, 1);
        v0.copy(held[i + 1]).sub(held[i]).normalize();
        dir.lerp(v0, g).normalize();
        nrm.lerp(heldN[i + 1], g);
      }
      points[i + 1].copy(points[i]).addScaledVector(dir, STEP);
      fronts[i + 1].copy(nrm).addScaledVector(dir, -nrm.dot(dir)).normalize();
    }
  };

  return rigModel(SPECIES.seahorse, seed, { root, body, material, uniforms, animate }, { length: 0.3, total: 1, noseZ: 0.14, radius: 0.24, up: 0.385, down: 0.4, girth: 0.05, mouthY: 0.23, real: 1 });
}
