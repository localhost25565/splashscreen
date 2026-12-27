// The mystery, ramshorn, trumpet, assassin and bladder snails, lifelike: a coiled shell (coil.ts) carried the way that
// species carries it, on one soft body: a flat sole, a neck that rises into the opening, a snout, and feelers with the eyes
// at their foot, as every water snail has them. The shell is 1 long; +Z is forward, the ground is y = 0, and since the
// snail faces +Z its own right side is -X.
import { type BufferGeometry, BufferAttribute, BufferGeometry as Geometry, Color, Float32BufferAttribute, MathUtils, Vector3 } from "three";
import type { SpeciesId } from "#config";
import { carry, coil, type Coil } from "./coil";
import { blob, lerpColor, valueNoise, type V3 } from "./kit";
import { loft, through } from "./loft";
import type { CritterParts } from "./index";
import { FLESH, SPIRAL, WET_EYE, fuse, made } from "./skin";

const { smoothstep, lerp, clamp } = MathUtils;

interface Look {
  /** the shell: its color low on the whorl, by the seam, and its markings' color */
  shell: number;
  seam: number;
  mark: number;
  inside: number;
  door: number;
  /** the body, its darker back, and how thickly it is speckled (dark above 0, golden below 0) */
  flesh: number;
  back: number;
  specks: number;
  pattern: [number, number];
}

interface Form {
  coil: Omit<Coil, "paint" | "inside" | "door">;
  /** the way the spire points and the way the opening faces */
  tip: V3;
  open: V3;
  /** where the middle of the lip comes: height over the ground, and how far forward */
  lipY: number;
  lipZ: number;
  /** the sole: back end, front end, half its width */
  tail: number;
  nose: number;
  wide: number;
  /** half the neck's width where it goes into the shell */
  neck: number;
  /** the head: how long and how wide the snout is */
  snout: number;
  face: number;
  /** the long feelers: length, thickness at the root, how far they stand up and out */
  feel: { long: number; thick: number; up: number; out: number };
  /** a second, shorter pair at the mouth (mystery snails) */
  palps?: number;
  /** the breathing tube: along these points (the snail's left) */
  siphon?: { pts: V3[]; r: number };
  eye: number;
  /** the door sits on the back of the foot */
  lid?: number;
}

// ------------------------------------------------------------------ the shells and how they are carried
const FORMS: Partial<Record<SpeciesId, Form>> = {
  // a big globe with a low, stepped spire
  mystery: {
    coil: { turns: 4.6, grows: 2.05, out: 0.2, drop: 0.655, a: 0.285, b: 0.355, dir: 1, shoulder: 0.32, base: 0.1, worn: 3, round: 40, rings: [54, 22] },
    tip: [-0.62, 0.3, -0.72], open: [0.34, -0.84, -0.42], lipY: 0.17, lipZ: 0.12,
    tail: -0.62, nose: 0.47, wide: 0.27, neck: 0.17, snout: 0.2, face: 0.12,
    feel: { long: 0.85, thick: 0.02, up: 0.3, out: 0.55 }, palps: 0.34,
    siphon: { pts: [[0.06, 0.12, 0.38], [0.14, 0.15, 0.45], [0.19, 0.23, 0.5], [0.2, 0.35, 0.5]], r: 0.025 },
    eye: 0.017, lid: 0.2,
  },
  // a flat coil on its edge, every whorl in view
  ramshorn: {
    coil: { turns: 4.2, grows: 1.95, out: 0.3, drop: 0, a: 0.19, b: 0.2, dir: 1, flare: 0.05, worn: 9, round: 36, rings: [52, 26] },
    tip: [-0.94, 0.33, 0.04], open: [0, -0.88, -0.48], lipY: 0.17, lipZ: 0.1,
    tail: -0.36, nose: 0.42, wide: 0.14, neck: 0.145, snout: 0.13, face: 0.085,
    feel: { long: 0.42, thick: 0.013, up: 0.25, out: 0.5 }, eye: 0.013,
  },
  // a long, slim cone dragged along behind
  mts: {
    coil: { turns: 10.5, grows: 1.32, out: 0.085, drop: 0.84, a: 0.108, b: 0.165, dir: 1, shoulder: 0.1, base: 0.22, worn: 6.5, round: 28, rings: [36, 18] },
    tip: [-0.2, -0.05, -0.98], open: [0.7, -0.7, 0], lipY: 0.09, lipZ: 0.12,
    tail: -0.22, nose: 0.4, wide: 0.085, neck: 0.062, snout: 0.15, face: 0.05,
    feel: { long: 0.17, thick: 0.009, up: 0.1, out: 0.5 }, eye: 0.0095, lid: 0.075,
  },
  // a ribbed, striped spindle, its breathing trunk held out ahead
  assassin: {
    coil: { turns: 7.4, grows: 1.5, out: 0.098, drop: 0.775, a: 0.15, b: 0.235, dir: 1, shoulder: 0.12, base: 0.46, ribs: [12, 0.13], worn: 5, round: 30, rings: [84, 36] },
    tip: [-0.26, 0.2, -0.94], open: [0.62, -0.76, 0], lipY: 0.12, lipZ: 0.12,
    tail: -0.5, nose: 0.4, wide: 0.125, neck: 0.085, snout: 0.09, face: 0.06,
    feel: { long: 0.2, thick: 0.012, up: 0.12, out: 0.55 },
    siphon: { pts: [[0.045, 0.14, 0.3], [0.06, 0.2, 0.42], [0.05, 0.27, 0.54], [0.03, 0.37, 0.64], [0.02, 0.45, 0.68]], r: 0.028 },
    eye: 0.011, lid: 0.09,
  },
  // a thin, glassy egg with a short point, wound to the left
  pond: {
    coil: { turns: 4.4, grows: 2.25, out: 0.105, drop: 0.63, a: 0.25, b: 0.37, dir: -1, base: 0.26, worn: 9, round: 36, rings: [48, 20] },
    tip: [0.36, 0.36, -0.86], open: [-0.5, -0.82, -0.3], lipY: 0.09, lipZ: 0.08,
    tail: -0.62, nose: 0.42, wide: 0.16, neck: 0.16, snout: 0.12, face: 0.1,
    feel: { long: 0.46, thick: 0.012, up: 0.24, out: 0.55 }, eye: 0.014,
  },
};

const BLACK_LID = 0x2a1c12, HOLLOW = 0x120c08;
const LOOKS: Partial<Record<SpeciesId, Record<string, Look>>> = {
  mystery: {
    gold: { shell: 0xe0a21e, seam: 0xf2c84e, mark: 0xb0700e, inside: 0xf0d890, door: 0x8a5a2a, flesh: 0xe9c98a, back: 0xd7a860, specks: -0.85, pattern: [SPIRAL.bands, 0.22] },
    ivory: { shell: 0xd9cdb2, seam: 0xf0e8d6, mark: 0xb6a47e, inside: 0xf4eee0, door: 0x9a7a52, flesh: 0xefe4cc, back: 0xdccbaa, specks: -0.3, pattern: [SPIRAL.bands, 0.2] },
    blue: { shell: 0x54647e, seam: 0x8794a8, mark: 0x222c42, inside: 0xaab4c4, door: 0x4e3a2c, flesh: 0x5e6066, back: 0x2e3138, specks: -0.7, pattern: [SPIRAL.bands, 0.7] },
    purple: { shell: 0x9c5a76, seam: 0xc88e98, mark: 0x3e1430, inside: 0xc8a0ac, door: 0x5a3a2a, flesh: 0xe6bd7e, back: 0xcf9c58, specks: -0.9, pattern: [SPIRAL.bands, 0.92] },
  },
  ramshorn: {
    brown: { shell: 0x7a4c22, seam: 0x5a3416, mark: 0x20130a, inside: 0x6a4626, door: HOLLOW, flesh: 0x5c4c40, back: 0x2c241f, specks: 0, pattern: [SPIRAL.freckles, 11] },
    red: { shell: 0xb63a20, seam: 0x8c2414, mark: 0x7a1a10, inside: 0xb05030, door: 0x3a0c08, flesh: 0xd8543e, back: 0xb23426, specks: 0, pattern: [SPIRAL.freckles, 13] },
    pink: { shell: 0xe08f8c, seam: 0xc96a6e, mark: 0xb8484e, inside: 0xe8a8a0, door: 0x5a1c1c, flesh: 0xeda69c, back: 0xd97e7a, specks: 0, pattern: [SPIRAL.freckles, 13] },
    blue: { shell: 0x8b95a8, seam: 0x67738c, mark: 0x3a455c, inside: 0x9aa8bc, door: 0x1c2234, flesh: 0x8a90a0, back: 0x4e566a, specks: 0, pattern: [SPIRAL.freckles, 12] },
  },
  mts: { trumpet: { shell: 0x9c8258, seam: 0xb59c70, mark: 0x55260f, inside: 0xb9a582, door: BLACK_LID, flesh: 0x77706a, back: 0x37322e, specks: 0.8, pattern: [SPIRAL.flecks, 1] } },
  assassin: { assassin: { shell: 0xd9a428, seam: 0xe6bd4c, mark: 0x2c1108, inside: 0xc9a468, door: BLACK_LID, flesh: 0xcfc4a2, back: 0xa99c7c, specks: 1, pattern: [SPIRAL.stripes, 1] } },
  pond: { pond: { shell: 0xb98a48, seam: 0xa8692c, mark: 0x1d1712, inside: 0xc49a60, door: HOLLOW, flesh: 0x8d8778, back: 0x4c463e, specks: 0.5, pattern: [SPIRAL.mantle, 13] } },
};

export const isFreshwaterSnail = (species: SpeciesId) => !!FORMS[species];
const lookOf = (species: SpeciesId, variant: string) => LOOKS[species]![variant] ?? Object.values(LOOKS[species]!)[0];

function shellOf(species: SpeciesId, L: Look) {
  const c = new Color();
  return coil({
    ...FORMS[species]!.coil, inside: L.inside, door: L.door,
    paint: (k, v, o) => {
      lerpColor(L.seam, L.shell, smoothstep(v, 0.05, 0.6), o);
      // the youngest shell, by the lip, is the palest
      o.lerp(c.setHex(L.seam), 0.35 * (1 - smoothstep(k, 0, 0.22)));
    },
  });
}

/** the shell's color and markings, for its shader */
export const spireMarks = (species: SpeciesId, variant: string) => {
  const L = lookOf(species, variant);
  return { mark: L.mark, pattern: L.pattern };
};

/** An empty shell, lying on the ground the way it comes to rest. */
export function emptySpire(species: SpeciesId, variant: string): BufferGeometry {
  const f = FORMS[species]!, L = lookOf(species, variant);
  const { geo } = shellOf(species, { ...L, door: HOLLOW });
  // a flat coil lies on its side; a cone lies along the ground, its last whorl and its tip both touching
  geo.applyMatrix4(species === "ramshorn" ? carry(1, new Vector3(0.06, 1, 0.04), new Vector3(0, 0, 1)) : carry(f.coil.dir, new Vector3(0, -0.22, -1), new Vector3(f.coil.dir, -0.25, 0)));
  // (nothing dark shows through a bladder snail's shell any more)
  if (species === "pond") {
    const s = geo.getAttribute("aSkin") as BufferAttribute;
    for (let i = 0; i < s.count; i++) s.setX(i, s.getX(i) + 2);
  }
  geo.computeVertexNormals();
  return geo;
}

// ------------------------------------------------------------------ the soft body
/**
 * Sole, skirt and neck in one piece: a flat, thin-edged foot, broad in front and drawn out behind, rising in the middle
 * into the neck that goes up inside the shell.
 */
function foot(f: Form, at: Vector3, top: number, paint: (x: number, y: number, z: number, o: Color) => void): BufferGeometry {
  const ROWS = 40, SIDE = 13, UNDER = 8;
  const pos: number[] = [], col: number[] = [], idx: number[] = [], c = new Color();
  const wide = [0.03, 0.42, 0.72, 0.88, 0.96, 1, 1.02, 1, 0.97, 0.95], n = SIDE * 2 + UNDER - 1;
  for (let r = 0; r <= ROWS; r++) {
    // rows crowd together at both ends, so the outline closes round
    const t = 0.5 - 0.5 * Math.cos((r / ROWS) * Math.PI), z = lerp(f.tail, f.nose, t);
    const ripple = 1 + 0.018 * Math.sin(z * 27) + 0.012 * Math.sin(z * 47 + 1);
    // broad and round in front
    const w = f.wide * Math.max(0.02, through(wide, t) * Math.sqrt(1 - clamp((t - 0.8) / 0.2, 0, 0.9995) ** 2)) * ripple;
    const near = Math.exp(-(((z - at.z) / (f.neck * 1.15)) ** 2)), along = smoothstep(t, 0.02, 0.3) * (1 - smoothstep(t, 0.93, 1));
    const edge = 0.008 + 0.028 * along, back = edge + f.wide * (0.03 + 0.39 * along), H = lerp(back, top, near), neck = lerp(w * 0.55, f.neck, near);
    const lean = at.x * near;
    // half a cross-section: out from the top of the neck, down its side, over the skirt to the thin edge
    const px = [0, neck * 0.62, neck * 0.96, neck * 1.04, lerp(neck, w, 0.55), w * 0.95, w], py = [H, H * 0.985, lerp(edge, H, 0.72), lerp(edge, H, 0.36), edge * 1.7, edge * 0.95, 0.006];
    for (let j = 0; j < n; j++) {
      let x: number, y: number;
      if (j < SIDE * 2 - 1) {
        const s = j / (SIDE - 1) - 1, u = Math.abs(s); // left edge .. top .. right edge
        x = through(px, u) * (s < 0 ? 1 : -1);
        y = Math.max(0.004, through(py, u));
        x += lean * smoothstep(y, edge, H + 1e-3);
      } else {
        const s = (j - (SIDE * 2 - 1) + 1) / (UNDER + 1);
        x = lerp(-w, w, s) * 0.97;
        y = 0.003;
      }
      pos.push(x, y, z);
      paint(x, y < 0.0035 ? -1 : y, z, c);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let r = 0; r < ROWS; r++) for (let j = 0; j < n; j++) {
    const a = r * n + j, b = r * n + ((j + 1) % n);
    idx.push(a, b, a + n, b, b + n, a + n);
  }
  for (const r of [0, ROWS]) {
    const m = pos.length / 3;
    pos.push(0, 0.01, r ? f.nose : f.tail);
    paint(0, 0.01, r ? f.nose : f.tail, c);
    col.push(c.r, c.g, c.b);
    for (let j = 0; j < n; j++) {
      const a = r * n + j, b = r * n + ((j + 1) % n);
      if (r) idx.push(a, b, m);
      else idx.push(a, m, b);
    }
  }
  const g = new Geometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Tags a soft feeler so it sways: rooted at `root`, `long` from there to its tip (joint 13, index.ts). */
function sways(g: BufferGeometry, root: V3, long: number, phase: number) {
  const p = g.getAttribute("position"), a = new Float32Array(p.count * 4), r = new Vector3(...root), v = new Vector3();
  for (let i = 0; i < p.count; i++) a.set([clamp(v.fromBufferAttribute(p, i).distanceTo(r) / long, 0, 1), phase, -9, 13], i * 4);
  g.setAttribute("aJ", new BufferAttribute(a, 4));
  return g;
}

/** One soft feeler from its root to a hair-thin tip. */
export function feeler(pts: V3[], r0: number, r1: number, phase: number, paint: (u: number, o: Color) => void): BufferGeometry {
  const r = pts.map((_, i) => lerp(r0, r1, Math.pow(i / (pts.length - 1), 0.7)));
  let long = 0;
  for (let i = 1; i < pts.length; i++) long += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
  return sways(loft({ pts, r, radial: 9, rings: 6, kind: FLESH, paint: (u, _x, _y, o) => paint(u, o) }), pts[0], long, phase);
}

export function buildFreshwaterSnail(species: SpeciesId, variant: string): CritterParts {
  const f = FORMS[species]!, L = lookOf(species, variant), c = new Color();
  // ---------------------------------------------------------------- the shell, set down on the back
  const { geo: shell, lip } = shellOf(species, L), turn = carry(f.coil.dir, new Vector3(...f.tip), new Vector3(...f.open));
  shell.applyMatrix4(turn);
  lip.applyMatrix4(turn);
  shell.computeBoundingBox();
  const by = new Vector3(-lip.x, f.lipY - lip.y, f.lipZ - lip.z);
  // (no part of it may sink into the ground)
  by.y = Math.max(by.y, 0.035 - shell.boundingBox!.min.y);
  shell.translate(by.x, by.y, by.z);
  lip.add(by);

  // ---------------------------------------------------------------- the body
  const soft = (x: number, y: number, z: number, o: Color) => {
    if (y < 0) {
      // the sole: pale, a little darker toward the edge
      lerpColor(L.flesh, 0xd8cdb4, 0.2, o).multiplyScalar(1 - 0.22 * smoothstep(Math.abs(x) / f.wide, 0.55, 1));
      return;
    }
    lerpColor(L.flesh, L.back, smoothstep(y, 0.02, f.wide * 0.55) * 0.9, o);
    o.multiplyScalar(0.84 + 0.32 * valueNoise(x * 14, y * 14, z * 11, 3));
  };
  const body: BufferGeometry[] = made([foot(f, new Vector3(lip.x, 0, lip.z), lip.y + 0.05, soft)], FLESH, L.specks);
  // (the sole has no specks)
  const sole = body[0].getAttribute("aSkin") as BufferAttribute, ys = body[0].getAttribute("position");
  for (let i = 0; i < sole.count; i++) if (ys.getY(i) < 0.0035) sole.setZ(i, 0);
  if (f.lid) {
    // its door rides on the back of the foot while it is out
    const z = lerp(f.tail, lip.z - f.neck, 0.52), r = f.lid * 0.5;
    body.push(...made([blob([0, f.wide * 0.42 + 0.037, z], [r * 0.78, 0.011, r], (x, _y, zz, o) => o.setHex(L.door).multiplyScalar(0.7 + 0.3 * Math.hypot(x, zz) + 0.14 * Math.sin(Math.hypot(x - 0.2, zz) * 26)), [-0.1, 0, 0], [16, 6])], 0));
  }

  // ---------------------------------------------------------------- the head (its own piece: it turns and bobs)
  const hz = f.nose - 0.06, hy = f.wide * 0.3 + 0.03, w = f.face;
  const flesh = (u: number, x: number, y: number, o: Color) => {
    lerpColor(L.flesh, L.back, smoothstep(y, -0.3, 0.9), o);
    o.multiplyScalar(0.86 + 0.28 * valueNoise(x * 3 + u * 5, y * 3, u * 9, 5));
    // lighter lips
    if (u > 0.8) o.lerp(c.setHex(L.flesh), 0.5 * smoothstep(u, 0.8, 1));
  };
  const nose = f.snout;
  const head: BufferGeometry[] = [
    // from deep in the neck out over the front of the foot, then down to the mouth
    loft({
      pts: [[lip.x * 0.7, hy + w * 0.35, hz - f.neck * 1.7], [0, hy + w * 0.35, hz - f.neck * 0.7], [0, hy + w * 0.12, hz + 0.02], [0, hy - w * 0.1, hz + nose * 0.62], [0, hy * 0.62, hz + nose]],
      r: [[f.neck * 0.8, f.neck * 0.62], [w * 1.12, w * 0.92], [w * 1.06, w * 0.8], [w * 0.8, w * 0.52], [w * 0.62, w * 0.36]],
      radial: 20, rings: 6, kind: FLESH, thin: L.specks, paint: flesh,
    }),
  ];
  const { long, thick, up, out } = f.feel;
  const pale = (u: number, o: Color) => {
    lerpColor(L.back, L.flesh, 0.25 + 0.6 * u, o).multiplyScalar(0.92 + 0.12 * Math.sin(u * 40));
  };
  for (const s of [1, -1] as const) {
    // the long feelers, rising from the sides of the head and curving out and forward
    const x = s * w * 0.72, y = hy + w * 0.62, z = hz + nose * 0.08, k = s > 0 ? 1 : 0.93;
    const at = (t: number, lift: number): V3 => [x + s * long * out * k * (t * 0.75 + 0.25 * t * t), y + long * up * lift, z + long * k * (t * 0.62 + 0.1 * Math.sin(t * 5 + s))];
    head.push(feeler([[s * w * 0.45, y - w * 0.32, z - 0.012], at(0.12, 0.3), at(0.35, 0.72), at(0.65, 0.98), at(1, 0.9)], thick, thick * 0.16, s * 1.9 + 2, pale));
    // the eye: a dark bead on a low stub at the feeler's foot, on the outside (on the inside in ramshorns and bladder snails)
    const side = species === "ramshorn" || species === "pond" ? -1 : 1, e = f.eye, ex = x + s * side * (e * (side > 0 ? 1.6 : 1.9)), ey = side > 0 ? y + e * 0.1 : hy + w * 0.86, ez = z + e * 1.1;
    head.push(...made([blob([ex, ey - e * 0.5, ez - e * 0.4], [e * 1.5, e * 1.5, e * 1.5], (_x, yy, _z, o) => lerpColor(L.flesh, L.back, 0.3 + 0.3 * yy, o), [0, 0, 0], [8, 6])], FLESH));
    head.push(...made([blob([ex + s * side * e * 0.25, ey + e * 0.35, ez + e * 0.35], [e, e, e], 0x08080a, [0, 0, 0], [7, 5])], WET_EYE));
    if (f.palps) {
      // the lips of a mystery snail are drawn out into a second pair of feelers, which tap along the ground
      const q = f.palps, a: V3 = [s * w * 0.4, hy * 0.62, hz + nose * 0.92];
      head.push(feeler([[s * w * 0.3, hy * 0.62, hz + nose * 0.6], a, [a[0] + s * q * 0.18, 0.045, a[2] + q * 0.4], [a[0] + s * q * 0.38, 0.035, a[2] + q * 0.75], [a[0] + s * q * 0.66, 0.05, a[2] + q]], thick * 1.25, thick * 0.22, s * 2.6 + 5, pale));
    }
  }
  if (f.siphon) {
    // the breathing tube: a rolled fold of the mantle, open at the end
    const { pts, r } = f.siphon, n = pts.length;
    let long = 0;
    for (let i = 1; i < n; i++) long += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
    const end = pts[n - 1], before = pts[n - 2], d = new Vector3(end[0] - before[0], end[1] - before[1], end[2] - before[2]).normalize();
    const tubeR = pts.map((_, i) => r * lerp(1.15, 0.8, i / (n - 1)));
    head.push(sways(loft({ pts, r: tubeR, up: [0, 0, 1], radial: 14, rings: 7, ends: [1, 0.35], kind: FLESH, thin: L.specks, paint: (u, x, y, o) => {
      flesh(0.4, x, y * 0.5, o);
      o.lerp(c.setHex(L.flesh), 0.3 * u);
    } }), pts[0], long * 1.7, 9));
    const hole = tubeR[n - 1] * 0.6, back = tubeR[n - 1] * -0.17, m: V3 = [end[0] + d.x * back, end[1] + d.y * back, end[2] + d.z * back];
    head.push(sways(made([blob(m, [hole, hole, hole], 0x1a1210, [0, 0, 0], [8, 6])], 0)[0], pts[0], long * 1.7, 9));
  }

  shell.computeBoundingBox();
  const mid = shell.boundingBox!.getCenter(new Vector3()), core = shell.boundingBox!.clone(), footGeo = fuse(body);
  footGeo.computeBoundingBox();
  core.union(footGeo.boundingBox!);
  return {
    body: fuse([shell]),
    core,
    foot: footGeo,
    // the soft parts shrink into the last whorl, just behind the lip
    withdraw: [lerp(lip.x, mid.x, 0.3), lerp(lip.y, mid.y, 0.35), lerp(lip.z, mid.z, 0.3)],
    head: fuse(head),
    hip: [0, hy, hz - f.neck * 0.8],
    mark: L.mark,
    pattern: L.pattern,
    span: 1,
  };
}
