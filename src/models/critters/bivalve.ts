// Pearl shellfish: the Akoya pearl oyster (Pinctada fucata) and two freshwater mussels, the swan mussel (Anodonta
// cygnea) and the triangle sail mussel (Hyriopsis cumingii), made after photos.
//
// Each is two valves hinged along a straight line (the valve frame's Z axis). A valve is lofted from its outline: rings
// run from the umbo (the beak by the hinge, the oldest part) out to the margin, bulging most at the umbo. Outside it
// wears the animal's skin (periostracum) with growth bands and ridges; the edge is a thin lip; inside is mother of
// pearl, a pale, rainbow-sheened nacre (MeshPhysicalMaterial's iridescence), ringed on the oyster by a dark
// non-nacreous rim. Two mantle lobes line the valves and part with them, their fringed edges showing in the gape; a
// soft body between them closes the view through.
//
//   oyster: lies on its right (flatter) valve, held to the ground by a tuft of byssus threads, its hinge with two little
//           "ears" at the back; the upper valve lifts to gape toward the front. Brown with pale rays and scaly frills.
//   mussel: dug in front end first, the back end raised, two siphons open at it (a fringed inhalant one, a smooth
//           exhalant one above): both valves part along the seam. The triangle sail mussel has a tall wing on its hinge.
//
// How they move (as in life): a mussel ploughs on its foot, a pale muscular tongue it pushes out between the valves at
// the buried front end: it reaches forward into the gravel, swells its tip into an anchor, then contracts and pulls the
// shell after it in a lurch, nose dipping, and reaches out again. Otherwise they lie still, gaping a little to filter the water, the mantle edge and siphons
// breathing in and out; a knock or a shadow and the valves snap shut in a blink, opening again only slowly. A ready
// pearl sits in the gape at the mantle edge, catching the light now and then (a twinkle). When it's harvested the
// shell opens wide and the pearl rises out.
import {
  AdditiveBlending, Box3, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Group, MathUtils, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, Vector3, type Camera, type Object3D,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PEARL_COLORS, SPECIES, type PearlColor, type PearlShape, type SpeciesId } from "#config";
import type { FishModel } from "#models/fish";
import { idleUniforms } from "#models/fish/rigs/kit";
import { blob, tube, valueNoise, type V3 } from "./kit";

const sm = MathUtils.smoothstep;
const TAU = Math.PI * 2;
const _c = new Color();
const _d = new Color();
const _v = new Vector3();
const _q = new Quaternion();

// ------------------------------------------------------------ the species' shapes and colors
interface ShellLook {
  /** outer skin: its base color, the dark growth bands, the worn umbo, and (oyster) the pale rays */
  skin: number;
  band: number;
  umbo: number;
  ray?: number;
  /** nacre inside, the blush toward its middle, and the oyster's dark rim */
  nacre: number;
  blush: number;
  rim?: number;
  /** mantle lobes, their fringed edge and the tips of the fringe */
  mantle: number;
  fringe: number;
  tip: number;
}

interface ShellSpec {
  /** outline of a valve, closed, as (a, b): a along the length (+ = front, the anterior end), b down from the hinge */
  outline: [number, number][];
  umbo: [number, number];
  /** how far each valve bulges out (left, right) */
  depth: [number, number];
  /** growth ridges across the valve, and how raised they are */
  ridges: number;
  ridge: number;
  /** the oyster's scaly frills along the margin (count, size) */
  frills?: [number, number];
  /** pale rays from the umbo (oyster) */
  rays?: number;
  oyster: boolean;
  /** where the valves pivot, b (default 0): the sail mussel's fused wing stands above its hinge line, so it pivots higher */
  hinge?: number;
  /** where the pearl sits (a, b) in the gape */
  pearlAt: [number, number];
  looks: Record<string, ShellLook>;
}

const SPECS: Partial<Record<SpeciesId, ShellSpec>> = {
  akoya: {
    // a rounded square, a little taller than long, the straight hinge drawn out into a small front ear (with the
    // byssal notch under it) and a short back wing
    outline: [
      [0.3, -0.005], [0.39, 0.0], [0.4, 0.045], [0.34, 0.1], [0.38, 0.2], [0.46, 0.38], [0.47, 0.6], [0.39, 0.82], [0.22, 0.96], [0, 1.01],
      [-0.22, 0.97], [-0.39, 0.84], [-0.47, 0.64], [-0.49, 0.42], [-0.48, 0.2], [-0.52, 0.06], [-0.58, 0.0], [-0.3, -0.012], [0.0, -0.012],
    ],
    umbo: [0.1, 0.03], depth: [0.13, 0.085], ridges: 13, ridge: 0.006, frills: [56, 0.008], rays: 7, oyster: true,
    pearlAt: [0, 0.8],
    looks: {
      brown: { skin: 0x6e5a3a, band: 0x3f3020, umbo: 0xa89a7a, ray: 0xb7a274, nacre: 0xeae7e4, blush: 0xd9dce8, rim: 0x4a3a26, mantle: 0xb9a68e, fringe: 0x3a2a20, tip: 0xd8c4a0 },
      green: { skin: 0x4e5c38, band: 0x2c3520, umbo: 0x9aa07c, ray: 0x9fb67c, nacre: 0xe6ebe6, blush: 0xd2e2dc, rim: 0x33402a, mantle: 0xb0a88a, fringe: 0x302a1e, tip: 0xd4cca4 },
    },
  },
  swanMussel: {
    // a long oval: the front rounded, the back bluntly pointed, a low wing rising behind the umbo
    outline: [
      [0.22, -0.01], [0.36, 0.03], [0.46, 0.14], [0.49, 0.28], [0.44, 0.41], [0.3, 0.51], [0.06, 0.56], [-0.2, 0.53], [-0.4, 0.44], [-0.5, 0.32],
      [-0.49, 0.2], [-0.4, 0.08], [-0.22, -0.04], [0.0, -0.035],
    ],
    umbo: [0.2, 0.02], depth: [0.14, 0.14], ridges: 16, ridge: 0.004, oyster: false,
    pearlAt: [-0.41, 0.3],
    looks: {
      olive: { skin: 0x6a6c3a, band: 0x3e4022, umbo: 0xb7a878, nacre: 0xe4eaf0, blush: 0xf0dcd2, mantle: 0xe2b483, fringe: 0x8a5a32, tip: 0xf0d8b8 },
      amber: { skin: 0x9a7436, band: 0x5e4420, umbo: 0xcfb888, nacre: 0xeae8ee, blush: 0xf2d6c6, mantle: 0xe6b886, fringe: 0x86522c, tip: 0xf2dcbc },
    },
  },
  triangleMussel: {
    // long and low, with a tall thin triangular sail rising from the hinge behind the umbo
    outline: [
      [0.3, -0.005], [0.42, 0.06], [0.48, 0.18], [0.45, 0.3], [0.31, 0.39], [0.06, 0.43], [-0.2, 0.43], [-0.4, 0.37], [-0.5, 0.25], [-0.48, 0.13],
      [-0.4, 0.02], [-0.32, -0.16], [-0.2, -0.31], [-0.06, -0.2], [0.1, -0.06],
    ],
    umbo: [0.22, 0.01], depth: [0.11, 0.11], ridges: 18, ridge: 0.0035, oyster: false, hinge: -0.31,
    pearlAt: [-0.4, 0.23],
    looks: {
      brown: { skin: 0x3f3324, band: 0x211a12, umbo: 0x9c8a6c, nacre: 0xf2eae6, blush: 0xf4d4d0, mantle: 0xe8b88a, fringe: 0x7c4a2a, tip: 0xf2dcc0 },
      jade: { skin: 0x2e4a36, band: 0x18281c, umbo: 0x8aa088, nacre: 0xeef0ec, blush: 0xe6d6ea, mantle: 0xe4b88c, fringe: 0x704a2c, tip: 0xf0dcc0 },
    },
  },
};

export const isBivalveModel = (species: SpeciesId) => !!SPECS[species];

// ------------------------------------------------------------ valves
const AROUND = 96;
const RINGS = 40;
const LIP = 0.009;
const THICK = 0.022;
/** how the valve bulges from the umbo (s = 0, 1) to the margin (s = 1, 0) */
const dome = (s: number) => Math.pow(Math.max(0, 1 - Math.pow(s, 2.2)), 0.65);

interface Outline {
  pts: Vector3[];
  /** frills: how far out the margin pokes at each point (oyster) */
  frill: number[];
}

function sampleOutline(spec: ShellSpec): Outline {
  const curve = new CatmullRomCurve3(spec.outline.map(([a, b]) => new Vector3(a, b, 0)), true, "centripetal");
  const pts = curve.getSpacedPoints(AROUND).slice(0, AROUND);
  const frill = pts.map((_, i) => {
    if (!spec.frills) return 0;
    const u = i / AROUND;
    // scaly spines along the free margin only (not the hinge line)
    const free = sm(pts[i].y, 0.06, 0.2);
    return free * spec.frills[1] * Math.pow(0.5 + 0.5 * Math.cos(u * spec.frills[0] * TAU), 3) * (0.6 + 0.4 * valueNoise(u * 40, 1, 2));
  });
  return { pts, frill };
}

/** (a, b) of the outline at index i and ring s, with any frill pushed out at the margin */
function planar(o: Outline, spec: ShellSpec, i: number, s: number, out: Vector3) {
  const p = o.pts[i % AROUND];
  const f = 1 + o.frill[i % AROUND] * sm(s, 0.9, 1) * 3;
  return out.set(spec.umbo[0] + (p.x - spec.umbo[0]) * s * f, spec.umbo[1] + (p.y - spec.umbo[1]) * s * f, 0);
}

/** a grid of rings (s) × points round the outline, wrapping round; `pos(i, s, out)` places each, `paint` colors it */
function loft(ss: number[], pos: (i: number, s: number, out: Vector3) => void, paint: (i: number, s: number, out: Color) => void, flip: boolean) {
  const n = ss.length;
  const P = new Float32Array(n * AROUND * 3), C = new Float32Array(n * AROUND * 3);
  for (let r = 0; r < n; r++) {
    for (let i = 0; i < AROUND; i++) {
      const k = (r * AROUND + i) * 3;
      pos(i, ss[r], _v);
      P[k] = _v.x; P[k + 1] = _v.y; P[k + 2] = _v.z;
      paint(i, ss[r], _c);
      C[k] = _c.r; C[k + 1] = _c.g; C[k + 2] = _c.b;
    }
  }
  const idx: number[] = [];
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < AROUND; i++) {
      const a = r * AROUND + i, b = r * AROUND + ((i + 1) % AROUND), c = a + AROUND, d = b + AROUND;
      if (flip) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(P, 3));
  g.setAttribute("color", new BufferAttribute(C, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const rings = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

interface Valve {
  /** outside skin + lip (shell material) */
  outer: BufferGeometry;
  /** mother of pearl (nacre material) */
  inner: BufferGeometry;
  /** the mantle lobe lining it, with its fringed edge (soft material) */
  mantle: BufferGeometry;
}

/**
 * One valve in the valve frame: the hinge along Z (a), the valve hanging down from it (-y = b), bulging out to
 * `side` × x. Built for the left valve (side 1) and mirrored for the right (side -1), faces turned to suit.
 */
function buildValve(spec: ShellSpec, o: Outline, look: ShellLook, side: 1 | -1): Valve {
  const d = side > 0 ? spec.depth[0] : spec.depth[1];
  // (the outline runs round the other way to the faces' winding: the left valve's outside needs them turned)
  const flip = side > 0;
  const p = new Vector3();
  // growth ridges: raised a little toward the margin (young shell is smooth at the umbo)
  const ridgeAt = (s: number, i: number) => spec.ridge * sm(s, 0.15, 0.5) * Math.pow(0.5 + 0.5 * Math.sin(s * spec.ridges * TAU + valueNoise(i * 0.08, 3, 1) * 2), 3);
  const place = (i: number, s: number, h: number, out: Vector3) => {
    planar(o, spec, i, s, p);
    return out.set(side * h, -p.y, p.x);
  };
  const skin = (i: number, s: number, out: Color) => {
    const u = i / AROUND;
    planar(o, spec, i, s, p);
    // growth bands: darker rings, irregular in width
    const band = sm(0.5 + 0.5 * Math.sin(s * spec.ridges * 0.5 * TAU + valueNoise(s * 6, u * 4, 7) * 3), 0.55, 0.95);
    out.setHex(look.skin).lerp(_d.setHex(look.band), band * 0.55 + 0.25 * sm(s, 0.6, 1));
    if (spec.rays && look.ray) {
      // pale rays fanning out from the umbo
      const ang = Math.atan2(p.y - spec.umbo[1], p.x - spec.umbo[0]);
      const ray = sm(Math.sin(ang * spec.rays * 2 + valueNoise(s * 3, 2, 5)), 0.35, 0.85);
      out.lerp(_d.setHex(look.ray), ray * 0.55 * sm(s, 0.1, 0.4));
    }
    // a soft mottle, and the old umbo worn pale
    out.multiplyScalar(0.88 + 0.24 * valueNoise(p.x * 14, p.y * 14, side * 5));
    out.lerp(_d.setHex(look.umbo), (1 - sm(s, 0.05, 0.3)) * 0.8);
  };
  const outerH = (i: number, s: number) => LIP + (d - LIP) * dome(s) + ridgeAt(s, i);
  const innerH = (s: number) => Math.max(0.001, (d - THICK) * dome(s));
  // the outside, then the lip: down the edge from the outside margin to the inside one
  const outer = mergeGeometries([
    loft(rings(0.002, 1, RINGS), (i, s, out) => place(i, s, outerH(i, s), out), skin, flip),
    loft([0, 0.5, 1], (i, t, out) => place(i, 1, MathUtils.lerp(outerH(i, 1), 0.001, t), out), (i, t, out) => { skin(i, 1, out); out.multiplyScalar(0.8 + 0.3 * t); }, flip),
  ])!;
  // mother of pearl (inside facing the commissure: faces turned the other way)
  const inner = loft(rings(0.002, 1, RINGS), (i, s, out) => place(i, s, innerH(s), out), (i, s, out) => {
    planar(o, spec, i, s, p);
    out.setHex(look.nacre).lerp(_d.setHex(look.blush), 0.5 * (1 - sm(s, 0.2, 0.8)) * (0.6 + 0.4 * valueNoise(p.x * 6, p.y * 6, 9)));
    if (look.rim) out.lerp(_d.setHex(look.rim), sm(s, 0.84, 0.92));
    // the muscle scar: a faint patch in the middle
    const scar = Math.hypot(p.x - (spec.oyster ? -0.04 : -0.18), p.y - (spec.oyster ? 0.5 : 0.25));
    out.multiplyScalar(1 - 0.1 * (1 - sm(scar, 0.05, 0.09)));
  }, !flip);
  // the mantle lobe: just inside the nacre, stopping short of the margin, then curling in toward the seam as a
  // fringed edge (scalloped into little tentacles on the oyster, papillae on the mussels)
  const EDGE = spec.oyster ? 0.86 : 0.9;
  const fringe = (i: number) => 0.5 + 0.5 * Math.cos((i / AROUND) * (spec.oyster ? 72 : 48) * TAU);
  const mantle = loft([...rings(0.05, EDGE, 16), EDGE + 0.012, EDGE + 0.02], (i, s, out) => {
    if (s <= EDGE) return place(i, s, innerH(s) - 0.004, out);
    // the edge curls in: from the lining down to just shy of the seam, scalloped
    const t = (s - EDGE) / 0.02;
    const h = MathUtils.lerp(innerH(EDGE) - 0.004, 0.006, t);
    return place(i, EDGE + 0.025 * t + 0.02 * t * fringe(i), h, out);
  }, (i, s, out) => {
    const t = sm(s, EDGE - 0.08, EDGE + 0.02);
    out.setHex(look.mantle).lerp(_d.setHex(look.fringe), t);
    out.lerp(_d.setHex(look.tip), sm(s, EDGE + 0.01, EDGE + 0.02) * fringe(i) * 0.8);
  }, !flip);
  return { outer, inner, mantle };
}

// ------------------------------------------------------------ the soft parts that stay between the valves
function softBody(spec: ShellSpec, look: ShellLook): BufferGeometry {
  // the body: a soft lens in the seam's plane, under the mantle, closing the view through the gape
  const [ua, ub] = spec.umbo;
  const parts: BufferGeometry[] = [];
  const cx = spec.oyster ? 0 : -0.06, cy = spec.oyster ? 0.45 : 0.22;
  const ra = spec.oyster ? 0.36 : 0.36, rb = spec.oyster ? 0.36 : 0.16;
  parts.push(blob([0, -cy, cx], [Math.min(spec.depth[0], spec.depth[1]) * (spec.oyster ? 0.4 : 0.8), rb, ra], (x, y, z, out) => {
    out.setHex(look.mantle).multiplyScalar(0.7 + 0.2 * (0.5 + 0.5 * y));
  }, [0, 0, 0], [20, 14]));
  void ua; void ub;
  if (!spec.oyster) {
    // the siphons at the back end, at the seam: a fringed inhalant one below, a smooth exhalant one above
    const back = spec.outline.reduce((m, q) => (q[0] < m[0] ? q : m));
    const at = (b: number): V3 => [0, -b, back[0] + 0.035];
    const ring = (c: V3, r: number, fringed: boolean) => {
      // a short soft tube pointing out the back, its lip rolled, dark inside
      parts.push(...tube([[c[0], c[1], c[2] + 0.04], [c[0], c[1], c[2] - 0.03]], r, r * 1.05, (x, y, z, out) => {
        out.setHex(look.mantle).lerp(_d.setHex(look.fringe), sm(-y, -0.2, 0.5) * 0.8);
      }, 10));
      parts.push(blob([c[0], c[1], c[2] - 0.031], [r * 0.82, r * 0.62, 0.006], (x, y, z, out) => out.setHex(0x1a120e), [0, 0, 0], [10, 6]));
      if (fringed) {
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * TAU;
          const p: V3 = [c[0] + Math.cos(a) * r * 0.95, c[1] + Math.sin(a) * r * 0.7, c[2] - 0.032];
          const q: V3 = [p[0] + Math.cos(a) * r * 0.45, p[1] + Math.sin(a) * r * 0.32, p[2] - 0.022];
          parts.push(...tube([p, q], r * 0.16, r * 0.07, (x, y, z, out) => out.setHex(look.fringe).lerp(_d.setHex(look.tip), y + 0.5), 5));
        }
      }
    };
    ring(at(back[1] + 0.07), 0.045, true);
    ring(at(back[1] - 0.06), 0.032, false);
  } else {
    // byssus: a tuft of fine golden threads from under the hinge's front ear down to the ground
    for (let k = 0; k < 9; k++) {
      const z0 = 0.26 + (k % 3) * 0.015, y0 = -0.08 - Math.floor(k / 3) * 0.012;
      const spread = (k - 4) * 0.025;
      parts.push(...tube([[-0.02, y0, z0], [-0.05 - 0.01 * (k % 2), y0 - 0.06, z0 + 0.05 + spread * 0.3], [-0.12, y0 - 0.1 + spread, z0 + 0.12 + spread]], 0.006, 0.004, (x, y, z, out) => out.setHex(0xa88a4a).lerp(_d.setHex(0x6a5028), y + 0.5), 4));
    }
  }
  const list = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "color") n.deleteAttribute(k);
    return n;
  });
  return mergeGeometries(list)!;
}

// ------------------------------------------------------------ pearls
const pearlGeos = new Map<PearlShape, BufferGeometry>();
/** a unit pearl (radius ~1) of a shape: round, a little out of round, an egg, a pear-shaped drop, a flat-backed button,
 *  a lumpy baroque or a long rice grain */
export function pearlGeometry(shape: PearlShape): BufferGeometry {
  let g = pearlGeos.get(shape);
  if (g) return g;
  g = new SphereGeometry(1, 32, 22);
  const pos = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    _v.fromBufferAttribute(pos, i);
    const { x, y, z } = _v;
    let k = 1, sx = 1, sy = 1, sz = 1;
    if (shape === "nearRound") { sx = 1.02; sy = 0.95; k = 1 + 0.02 * valueNoise(x * 2 + 3, y * 2, z * 2); }
    else if (shape === "oval") { sx = sy = 0.86; sz = 1.16; }
    else if (shape === "drop") { const t = (z + 1) / 2; sx = sy = 0.72 + 0.32 * Math.sin(Math.PI * Math.pow(t, 0.8)); sz = 1.2; }
    else if (shape === "button") { sy = y < 0 ? 0.45 : 0.8; sx = sz = 1.05; }
    else if (shape === "baroque") k = 0.82 + 0.36 * valueNoise(x * 1.6 + 5, y * 1.6, z * 1.6);
    else if (shape === "rice") { sx = sy = 0.58; sz = 1.35; k = 0.92 + 0.16 * valueNoise(x * 2, y * 2 + 1, z * 2); }
    pos.setXYZ(i, x * sx * k, y * sy * k, z * sz * k);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  pearlGeos.set(shape, g);
  return g;
}

/** a lustrous pearl material: pale body color, a soft rainbow sheen (thin-film iridescence) and a bright clear coat */
export function pearlMaterial(color: PearlColor) {
  const c = PEARL_COLORS[color];
  return new MeshPhysicalMaterial({
    color: c.hex, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06,
    iridescence: 0.85, iridescenceIOR: 1.55, iridescenceThicknessRange: [260, 620], sheen: 0.6, sheenColor: new Color(c.glow), sheenRoughness: 0.3,
  });
}

// ------------------------------------------------------------ the twinkle on a ready pearl
const GLINT_VERT = `varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const GLINT_FRAG = `varying vec2 vUv; uniform float uK; uniform vec3 uColor;
void main() {
  vec2 p = abs(vUv);
  // a four-pointed star with a soft round glow at its heart
  float star = max(0.0, 1.0 - (p.x * 7.0 + p.y)) + max(0.0, 1.0 - (p.y * 7.0 + p.x));
  float core = exp(-dot(vUv, vUv) * 18.0);
  float a = (star * 0.9 + core) * uK;
  gl_FragColor = vec4(uColor * a, a);
}`;

const GLINT_QUAD = new PlaneGeometry(1, 1);
// an empty box: the twinkle never counts toward the shell's size (thumbnails frame the model by its box)
GLINT_QUAD.boundingBox = new Box3();

// ------------------------------------------------------------ the mussel's foot
/** how far the foot reaches from its root inside the shell when fully out (model units, before the model's scale) */
const FOOT_LEN = 0.4;

interface Foot {
  geo: BufferGeometry;
  /** its root, inside the shell (in the model's frame: ground at y 0, front end to -X) */
  at: Vector3;
}

/**
 * A mussel's foot, in its own frame: from its root (the origin, deep in the shell) forward along -X and down into the
 * gravel. Thin from side to side and tall (a blade, like the real one), pale where it shows and blending into the body
 * color at the root. The model stretches it along X to push it out and draw it in.
 */
function footGeometry(spec: ShellSpec, look: ShellLook): Foot {
  // where it comes out: the front-most point of the seam that's just above the gravel (the front end is dug in)
  const m = new Group();
  posture(spec, m);
  let exit: Vector3 | null = null;
  const curve = new CatmullRomCurve3(spec.outline.map(([a, b]) => new Vector3(a, b, 0)), true, "centripetal");
  for (const q of curve.getSpacedPoints(160)) {
    const w = new Vector3(0, -q.y, q.x).applyMatrix4(m.matrix);
    if (w.y < 0.0 || w.y > 0.06) continue;
    if (!exit || w.x < exit.x) exit = w;
  }
  exit ??= new Vector3(-0.4, 0.02, 0);
  // the root: well back inside the shell from there (and a little up), so it never shows when drawn in
  const at = new Vector3(exit.x + 0.13, exit.y + 0.03, exit.z);
  const reach = FOOT_LEN - 0.13;
  const pale = new Color(look.mantle).lerp(new Color(0xf6dcc0), 0.55);
  const paint = (_x: number, y: number, _z: number, out: Color) => {
    // y runs -0.5 (root) .. 0.5 (tip)
    out.setHex(look.mantle).multiplyScalar(0.8).lerp(pale, sm(y, -0.35, 0.05));
    out.multiplyScalar(0.92 + 0.08 * Math.sin(y * 30));
  };
  const parts = tube([[0.04, 0, 0], [-0.13, 0, 0], [-0.13 - reach * 0.6, 0, 0], [-FOOT_LEN, 0, 0]], 0.05, 0.042, paint, 12);
  // close the root end too (buried in the shell, but never left open)
  parts.push(blob([0.04, 0, 0], [0.05, 0.05, 0.05], (x, y, z, out) => out.setHex(look.mantle).multiplyScalar(0.8), [0, 0, 0], [8, 6]));
  const list = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "color") n.deleteAttribute(k);
    return n;
  });
  const geo = mergeGeometries(list)!;
  // a hatchet-shaped blade: thin side to side (Z), deepest a little past the middle of what shows, its tip rounded off
  const pos = geo.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), u = MathUtils.clamp(-x / FOOT_LEN, 0, 1);
    const deep = 1 + 0.75 * Math.sin(Math.PI * Math.pow(u, 1.3)) - 0.1 * u;
    pos.setY(i, pos.getY(i) * deep);
    pos.setZ(i, pos.getZ(i) * 0.5);
  }
  // pointing ahead and a little down into the gravel
  geo.rotateZ(0.07);
  geo.computeVertexNormals();
  return { geo, at };
}

// ------------------------------------------------------------ assembly
interface Built {
  left: Valve;
  right: Valve;
  soft: BufferGeometry;
  foot: Foot | null;
}
const cache = new Map<string, Built>();

function built(species: SpeciesId, variant: string): { b: Built; spec: ShellSpec; look: ShellLook } {
  const spec = SPECS[species]!;
  const look = spec.looks[variant] ?? Object.values(spec.looks)[0];
  const key = species + ":" + variant;
  let b = cache.get(key);
  if (!b) {
    const o = sampleOutline(spec);
    b = { left: buildValve(spec, o, look, 1), right: buildValve(spec, o, look, -1), soft: softBody(spec, look), foot: spec.oyster ? null : footGeometry(spec, look) };
    cache.set(key, b);
  }
  return { b, spec, look };
}

/**
 * Where the valve frame sits in the model (+Z forward = the side the shell gapes toward, origin on the ground):
 * the oyster lies on its right valve with the hinge at the back; a mussel stands front end down in the gravel, its
 * back end raised and leaning back a little so the seam and siphons show from the front.
 */
function posture(spec: ShellSpec, out: Group) {
  if (spec.oyster) {
    // valve frame x (the left valve's bulge) up, b (down from the hinge) forward, a (front end) to -X
    out.matrix.makeBasis(new Vector3(0, 1, 0), new Vector3(0, 0, -1), new Vector3(-1, 0, 0));
    out.matrix.setPosition(0, spec.depth[1] + LIP * 0.5, -0.5);
  } else {
    // standing on its edge, the left valve toward +Z, the front end to -X; then tipped front end down into the gravel
    // and leaned back, and sunk a third of its height
    const m = new Matrix4().makeBasis(new Vector3(0, 0, 1), new Vector3(0, 1, 0), new Vector3(-1, 0, 0));
    const tip = new Matrix4().makeRotationZ(0.45);
    const lean = new Matrix4().makeRotationX(-0.32);
    out.matrix.copy(lean).multiply(tip).multiply(m);
    // a third of it under the gravel
    const ys = spec.outline.map(([a, b]) => _v.set(0, -b, a).applyMatrix4(out.matrix).y);
    const lo = Math.min(...ys), hi = Math.max(...ys);
    out.matrix.setPosition(0, -(lo + 0.33 * (hi - lo)), 0);
  }
  out.matrixAutoUpdate = false;
}

export interface BivalveModel extends FishModel {
  /** show the pearl growing in it (null: none), and whether it's ready (only a ready one shows in the gape) */
  setPearl(p: { c: PearlColor; sh: PearlShape; ready: boolean; size: number } | null): void;
  /** the harvest: the shell opens wide and the pearl rises out of it, then the shell settles */
  harvest(): void;
  /** world position of the pearl (for effects) */
  pearlWorld(out: Vector3): Vector3;
  /** how open the shell is right now, 0 shut .. 1 gaping */
  readonly openness: number;
  /** a mussel's foot: how far it's pushed out (0 drawn in .. 1 full reach) and how swollen its tip is (the anchor) */
  setFoot(ext: number, anchor: number): void;
  /** how far the foot reaches when fully out, in the model's units (0 for the oyster: it has no foot to walk on) */
  readonly footReach: number;
}

const MAX_GAPE = 0.16;

export function buildBivalve(species: SpeciesId, variant: string): BivalveModel {
  const def = SPECIES[species];
  const { b, spec } = built(species, variant);
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
  const nacre = new MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.22, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.15,
    iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [220, 700],
  });
  const soft = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 });
  const root = new Group();
  const body = new Group();
  root.add(body);
  const frame = new Group();
  posture(spec, frame);
  body.add(frame);
  const own = (m: Mesh) => ((m.userData.ownMaterial = true), m);
  // each valve swings about the hinge line (raised for the sail mussel: its parts hang from a pivot group there)
  const yH = -(spec.hinge ?? 0);
  const pivot = (...meshes: Mesh[]) => {
    const g = new Group();
    g.position.y = yH;
    for (const m of meshes) {
      m.position.y = -yH;
      g.add(m);
    }
    frame.add(g);
    return g;
  };
  const valve = (v: Valve) => pivot(new Mesh(v.outer, material), own(new Mesh(v.inner, nacre)), own(new Mesh(v.mantle, soft)));
  const L = valve(b.left), R = valve(b.right);
  const middle = pivot(own(new Mesh(b.soft, soft)));
  // the foot: in the body's frame, hidden until it's pushed out
  const foot = new Group();
  if (b.foot) {
    foot.position.copy(b.foot.at);
    foot.add(own(new Mesh(b.foot.geo, soft)));
    foot.visible = false;
    body.add(foot);
  }
  let footExt = 0, footWant = 0, footAnchor = 0;

  // the pearl, at the mantle edge in the gape
  // (in the middle group's frame: hanging from the hinge; on the oyster it rests on the lower lobe)
  const pearlHome = new Vector3(spec.oyster ? 0.01 : 0, -spec.pearlAt[1] - yH, spec.pearlAt[0]);
  let pearlMat: MeshPhysicalMaterial | null = null;
  const pearl = own(new Mesh(pearlGeometry("round"), soft));
  pearl.visible = false;
  middle.add(pearl);
  const glintMat = new ShaderMaterial({
    vertexShader: GLINT_VERT, fragmentShader: GLINT_FRAG, uniforms: { uK: { value: 0 }, uColor: { value: new Color(1, 0.97, 0.9) } },
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, // (drawn over the shell's lip: a cue to look)
  });
  const glint = own(new Mesh(GLINT_QUAD, glintMat));
  glint.renderOrder = 5;
  glint.visible = false;
  // face the camera wherever the shell is turned
  glint.onBeforeRender = (_r, _s, cam: Camera) => {
    (glint.parent as Object3D).getWorldQuaternion(_q).invert();
    glint.quaternion.copy(_q).multiply(cam.quaternion);
    glint.updateMatrix();
    glint.updateMatrixWorld(true);
  };
  middle.add(glint);

  const uniforms = idleUniforms();
  let open = 0.6, t = Math.random() * 10, breath = Math.random() * 6;
  let ready = false, size = 0.05, twinkle = 2 + Math.random() * 3, tw = 0;
  /** harvest: seconds since it began (-1 = none) */
  let pop = -1;
  const animate = (dt: number, _move: number, _swim: number, tuck = 0) => {
    t += dt;
    const sick = uniforms.uClamp.value;
    // open: slowly (a few seconds); shut: in a blink. A harvest holds it wide.
    const want = pop >= 0 ? 1.8 : (1 - tuck) * (1 - 0.6 * sick);
    open = MathUtils.damp(open, want, want < open ? 14 : 0.7, dt || 1);
    breath += dt * (1.3 + 0.6 * open);
    const g = MAX_GAPE * open * (1 + 0.06 * Math.sin(breath));
    if (spec.oyster) {
      // the lower (right) valve lies on the ground: only the upper one lifts
      L.rotation.z = g * 1.15;
      R.rotation.z = 0;
      middle.rotation.z = g * 0.45;
    } else {
      // a mussel parts only a little along its seam
      L.rotation.z = g * 0.55;
      R.rotation.z = -g * 0.55;
    }
    // siphons and mantle edge breathe in and out with the gape
    middle.scale.setScalar(0.94 + 0.06 * Math.min(1, open));
    if (b.foot) {
      // it can't be out further than the valves let it (snapping shut draws it in at once)
      footExt = Math.min(MathUtils.damp(footExt, footWant, 6, dt || 1), open * 1.6);
      foot.visible = footExt > 0.02;
      foot.scale.set(Math.max(0.02, footExt), 1 + 0.25 * footAnchor, 1 + 0.7 * footAnchor);
      // the tip feels about a little as it reaches
      foot.rotation.z = 0.06 * Math.sin(t * 0.9) * (1 - footAnchor);
    }
    // the pearl: tucked in the gape, only once it's ready
    if (pop >= 0) {
      pop += dt;
      const k = pop / 1.6;
      // it floats up out of the gape (straight up in the tank, whichever way the shell lies), then fades away
      root.updateMatrixWorld(true);
      middle.localToWorld(pearl.position.copy(pearlHome));
      root.getWorldScale(_v);
      pearl.position.y += 0.6 * _v.y * sm(k, 0.05, 0.8);
      middle.worldToLocal(pearl.position);
      // (drawn bigger as it comes up, so even a small mussel pearl shows)
      pearl.scale.setScalar(MathUtils.lerp(size, Math.max(size, 0.07) * 1.5, sm(k, 0.05, 0.5)) * (1 - sm(k, 0.82, 1)));
      pearl.visible = true;
      tw = 1 - sm(k, 0.2, 1);
      if (k >= 1) {
        pop = -1;
        pearl.visible = false;
      }
    } else {
      pearl.position.copy(pearlHome);
      pearl.scale.setScalar(size);
      pearl.visible = ready && open > 0.05;
      // now and then it catches the light
      if (ready && open > 0.4) {
        twinkle -= dt;
        if (twinkle <= 0) { twinkle = 1.6 + Math.random() * 2.4; tw = 1; }
      }
      tw = Math.max(0, tw - dt * 1.4);
    }
    glint.visible = tw > 0.01;
    glint.position.copy(pearl.position).add(_v.set(0.02, 0.03, 0.02));
    const k = Math.sin(Math.PI * Math.min(1, tw));
    glint.scale.setScalar((0.26 + size * 4) * (0.4 + 0.6 * k));
    glintMat.uniforms.uK.value = k;
  };

  const setPearl: BivalveModel["setPearl"] = (p) => {
    if (!p) { ready = false; pearl.visible = false; return; }
    ready = p.ready;
    size = p.size;
    pearl.geometry = pearlGeometry(p.sh);
    if (!pearlMat || pearlMat.userData.c !== p.c) {
      pearlMat?.dispose();
      pearlMat = pearlMaterial(p.c);
      pearlMat.userData.c = p.c;
      pearl.material = pearlMat;
    }
  };

  const s = def.size;
  root.scale.setScalar(s);
  const model: BivalveModel = {
    root, body, material, uniforms,
    length: 1 * s, total: 1 * s, noseZ: 0.5 * s, radius: 0.55 * s, up: 0.4 * s, down: 0,
    animate,
    setPearl,
    harvest: () => { pop = 0; tw = 1; },
    pearlWorld: (out) => pearl.getWorldPosition(out),
    get openness() { return open; },
    setFoot: (ext, anchor) => { footWant = MathUtils.clamp(ext, 0, 1); footAnchor = MathUtils.clamp(anchor, 0, 1); },
    footReach: b.foot ? FOOT_LEN : 0,
  };
  animate(0, 0, 0, 0);
  return model;
}

/** a dead shellfish's empty shell: both valves fallen open, lying nacre up (for the shells on the gravel) */
export function buildEmptyBivalve(species: SpeciesId, variant: string): BufferGeometry {
  const { b } = built(species, variant);
  const parts: BufferGeometry[] = [];
  const open = (v: Valve, a: number) => {
    const m = new Matrix4().makeRotationZ(a);
    for (const g of [v.outer, v.inner]) {
      const c = g.clone().applyMatrix4(m);
      c.deleteAttribute("normal");
      parts.push(c);
    }
  };
  open(b.left, -1.35);
  open(b.right, 1.35);
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
  g.computeVertexNormals();
  return g;
}
