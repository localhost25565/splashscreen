// Fish model registry + assembly. Each species' look lives in its own file:
//   designs/  one LifeDesign (anatomy.ts) per species: a lifelike fish at its real size. (A FishDesign, kit.ts, is the
//             earlier kind of model, which went by `size`; no fish uses one anymore)
//   rigs/     hand-built models with their own animation (dwarfFrog, axolotl, muskTurtle, seahorse, flounder)
// This file turns a design into one merged, swimming mesh.
import { Box3, BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, Group, MathUtils, type Material, Mesh, MeshStandardMaterial, Object3D, type SkinnedMesh, TorusGeometry, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BASE_FISH_SCALE, SPECIES, adultLength, normalizeVariant, sizeFromSeed, type SpeciesId } from "#config";
import { padBounds, paint } from "#models/geo";
import { bettaDesign } from "./designs/betta";
import { fancyGoldfish } from "./designs/fancyGoldfish";
import { alignDiagonals, bodyGeometry, eye, fin, pectoral, sample, type FinKit, type FinShade, type FishDesign, type P2 } from "./kit";
import { buildCritter } from "#models/critters";
import { guppyDesign } from "./designs/guppy";
import { silverDollar } from "./designs/silverDollar";
import { angelDesign } from "./designs/angelfish";
import { arowanaDesign } from "./designs/arowana";
import { piranha } from "./designs/piranha";
import { balaShark } from "./designs/balaShark";
import { flowerhornDesign } from "./designs/flowerhorn";
import { buildDwarfFrog } from "./rigs/dwarfFrog";
import { buildDartFrog, type FrogPose } from "./rigs/dartFrog";
import { buildAxolotl } from "./rigs/axolotl";
import { buildMuskTurtle } from "./rigs/muskTurtle";
import { buildSeahorse } from "./rigs/seahorse";
import { buildFlounder } from "./rigs/flounder";
import { kuhliLoach } from "./designs/kuhliLoach";
import { neonTetra } from "./designs/neonTetra";
import { buildLife, type LifeDesign } from "./anatomy";
import { lifeMaterial } from "./lifeMaterial";
import { tigerBarb } from "./designs/tigerBarb";
import { glowTetraDesign } from "./designs/glowTetra";
import { clownDesign } from "./designs/clownfish";
import { royalGramma } from "./designs/royalGramma";
import { damselfish } from "./designs/damselfish";
import { blenny } from "./designs/blenny";
import { blueTang } from "./designs/blueTang";
import { butterflyfish } from "./designs/butterflyfish";
import { porcupinePuffer } from "./designs/porcupinePuffer";
import { lionfish } from "./designs/lionfish";
import { cleanerWrasse } from "./designs/cleanerWrasse";
import { yellowTang } from "./designs/yellowTang";
import { moorishIdol } from "./designs/moorishIdol";
import { japaneseAngel } from "./designs/japaneseAngel";
import { mandarinDesign } from "./designs/mandarin";
import { swimMaterial, type FishUniforms } from "./swimMaterial";

export type { FishUniforms } from "./swimMaterial";
export type { FishDesign } from "./kit";

export const FISH_DESIGNS: Partial<Record<SpeciesId, FishDesign>> = {
};

/** the lifelike fish (anatomy.ts), at their real size */
export const LIFE_DESIGNS: Partial<Record<SpeciesId, (variant?: string, seed?: number) => LifeDesign>> = {
  tetra: () => neonTetra,
  angel: angelDesign,
  betta: bettaDesign,
  guppy: guppyDesign,
  goldfish: () => fancyGoldfish,
  piranha: () => piranha,
  flowerhorn: flowerhornDesign,
  arowana: (v, seed) => arowanaDesign("arowana", v, seed),
  asianArowana: (v, seed) => arowanaDesign("asianArowana", v, seed),
  blackArowana: (v, seed) => arowanaDesign("blackArowana", v, seed),
  glow: glowTetraDesign,
  barb: () => tigerBarb,
  kuhli: () => kuhliLoach,
  silver: () => silverDollar,
  bala: () => balaShark,
  clown: clownDesign,
  damsel: () => damselfish,
  gramma: () => royalGramma,
  blenny: () => blenny,
  wrasse: () => cleanerWrasse,
  mandarin: (_v, seed) => mandarinDesign(seed),
  yellowTang: () => yellowTang,
  tang: () => blueTang,
  butterfly: () => butterflyfish,
  idol: () => moorishIdol,
  japaneseAngel: () => japaneseAngel,
  puffer: () => porcupinePuffer,
  lionfish: () => lionfish,
};

/** species with a hand-built rig instead of a design (own parts and animation; see dwarfFrog.ts) */
const CUSTOM_MODELS: Partial<Record<SpeciesId, (seed?: number, variant?: string) => FishModel>> = {
  dwarf: buildDwarfFrog,
  dartFrog: buildDartFrog,
  axolotl: buildAxolotl,
  musk: buildMuskTurtle,
  seahorse: buildSeahorse,
  flounder: buildFlounder,
};

/** a pet's own number for what is drawn differently on each (0 .. 97) */
export const ownNumber = (seed = 0) => (Math.abs(seed) * 7.31 + 3.7) % 97;

export interface FishModel {
  root: Group;
  /** the merged mesh (rolled when sick); a group of parts for shrimp & snails */
  body: Object3D;
  material: MeshStandardMaterial;
  uniforms: FishUniforms;
  /** body length (nose to tail base), world units */
  length: number;
  /** overall length including the tail fin, world units */
  total: number;
  /** nose distance in front of the origin (world units) */
  noseZ: number;
  /** horizontal reach from the origin in any yaw (world units) */
  radius: number;
  /** fin reach above / below the origin (world units) */
  up: number;
  down: number;
  /** half its width across the body: how far its flank is from its middle (world units; unknown for some rigs) */
  girth?: number;
  /** what its picture is framed on (ui/thumbs.ts), in the model's own units: the middle of it and half as much as shows. `flat`: a star, whose back is tipped toward you */
  frame?: { y: number; z: number; r: number; flat?: boolean };
  /** how high its mouth is, from its middle (world units) */
  mouthY?: number;
  /** how far a streamer trails behind the tail tip (world units); `radius` leaves it out, since it is only a thread */
  trail?: number;
  /** a rigid shell: only a tap right on it counts (touch.ts) */
  solid?: boolean;
  /** a dart frog: how it is to be posed (rigs/dartFrog.ts), read by `animate` */
  frog?: FrogPose;
  /** shrimp & snails: legs, feelers and head (dt, how busy walking 0..1, how much swimming 0..1) */
  /** `tuck` 0..1: a snail withdrawing into its shell */
  animate?: (dt: number, move: number, swim: number, tuck?: number) => void;
}

interface Built {
  geo: BufferGeometry;
  len: number;
  z0: number;
  z1: number;
  nose: number;
  box: Box3;
  /** has see-through parts (clear fin band) */
  seeThrough: boolean;
  /** see FishModel, for a length of 1 */
  girth: number;
  mouthY?: number;
  trail?: number;
  /** how many live models use this geometry (one-of-a-kind looks are freed at 0) */
  refs: number;
}
const geoCache = new Map<string, Built>();
/** models from CUSTOM_MODELS: nothing in them is shared, so releaseFish frees every part */
const ownsParts = new WeakSet<FishModel>();

/** Build (once, cached) the merged geometry for a species design. */
function buildGeometry(d: FishDesign): Built {
  const key = d.key ?? d.id;
  const hit = geoCache.get(key);
  if (hit) return hit;
  const p = d.profile;
  const half = p.len / 2;
  const parts: BufferGeometry[] = [];

  // ---------- body ----------
  const bodyColorAt = (x: number, y: number, z: number, o: Color) => {
    const t = MathUtils.clamp((z + half) / p.len, 0, 1);
    const hh = sample(p.h, p.t, t) || 0.05;
    const yc = p.y ? sample(p.y, p.t, t) : 0;
    d.bodyColor({ t, vy: MathUtils.clamp((y - yc) / hh, -1, 1), x, y, z }, o);
  };
  const [rings, radial, even] = d.bodyRes ?? [22, 16];
  const bodyGeo = bodyGeometry(p, rings, radial, even);
  {
    // color the welded loft, then (if the species reshapes it) move its vertices: colors come from the unsculpted
    // shape and the reshaped parts (a jutting jaw) stay one seamless surface with the body
    const pos = bodyGeo.getAttribute("position") as BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const v = new Vector3(), c = new Color();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      bodyColorAt(v.x, v.y, v.z, c);
      col.set([c.r, c.g, c.b], i * 3);
      if (!d.sculpt) continue;
      const t = MathUtils.clamp((v.z + half) / p.len, 0, 1);
      const cap = t > 0.5 ? Math.min(1, Math.sqrt(Math.max(0, 1 - t) / 0.03)) : 1;
      const hh = sample(p.h, p.t, t) * cap;
      const yc = p.y ? sample(p.y, p.t, t) : 0;
      d.sculpt(v, t, hh > 1e-4 ? MathUtils.clamp((v.y - yc) / hh, -1, 1) : 0);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    bodyGeo.setAttribute("color", new BufferAttribute(col, 3));
    // split each quad along its painted edge, so bands and marks don't saw-tooth
    alignDiagonals(bodyGeo);
    bodyGeo.computeVertexNormals();
    parts.push(bodyGeo.toNonIndexed());
  }

  // ---------- eyes ----------
  const er = d.eye.r;
  const et = d.eye.t ?? 0.85;
  const ez = -half + et * p.len;
  const ew = sample(p.w, p.t, et);
  const ey = sample(p.h, p.t, et) * (d.eye.y ?? 0.28) + (p.y ? sample(p.y, p.t, et) : 0);
  parts.push(...eye(ew * 0.8, ey, ez, er, d.eye.color), ...eye(-ew * 0.8, ey, ez, er, d.eye.color));
  if (d.eye.ring !== undefined) {
    const ring = paint(new TorusGeometry(er * 1.02, er * 0.22, 8, 16), (_x, _y, _z, o) => o.setHex(d.eye.ring!), true);
    ring.rotateY(Math.PI / 2);
    const r2 = ring.clone();
    ring.translate(ew * 0.86, ey, ez);
    r2.translate(-ew * 0.86, ey, ez);
    parts.push(ring, r2);
  }

  // ---------- species fins ----------
  const yAt = (t: number) => (p.y ? sample(p.y, p.t, t) : 0);
  const tz = -half + 0.07; // tail root, safely inside the peduncle
  let tailEnd = -half;
  const kit: FinKit = {
    palette: d.palette,
    top: (t) => sample(p.h, p.t, t) + yAt(t),
    bot: (t) => -sample(p.h, p.t, t) + yAt(t),
    z: (t) => -half + t * p.len,
    tz,
    tail(outline: P2[], c0 = d.palette.fin[0], c1 = d.palette.fin[1], shade?: FinShade, segs = 56) {
      for (const q of outline) tailEnd = Math.min(tailEnd, q[1]);
      return fin([0, tz], outline, c0, c1, segs, 0.85, shade);
    },
    DX: 0.004,
  };
  parts.push(...d.fins(kit));

  // ---------- pectoral fins: rooted inside the body, angled out & back ----------
  const pecParts: BufferGeometry[] = [];
  const pt = d.pectoral.t ?? 0.68;
  const low = d.pectoral.low ?? 0.4;
  // the root sits inside the body: the lower down the flank, the narrower the body there (an ellipse)
  const px = sample(p.w, p.t, pt) * 0.55 * Math.sqrt((1 - low * low) / 0.84);
  const py = kit.bot(pt) * low + yAt(pt) * (1 - low);
  for (const side of [1, -1]) {
    const g = pectoral(d.pectoral.scale, d.pectoral.c0 ?? d.palette.fin[0], d.pectoral.c1 ?? d.palette.fin[1], d.pectoral.shade);
    g.rotateX(d.pectoral.tilt ?? 0.35);
    g.rotateY(side * 0.6);
    g.translate(side * px, py, kit.z(pt));
    const a = g.getAttribute("aPec") as BufferAttribute;
    for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * side);
    pecParts.push(g);
  }

  // everything except pectorals gets aPec = 0, then merge into one geometry
  for (const g of parts) {
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "color" && k !== "aAlpha" && k !== "aMem" && k !== "aGill") g.deleteAttribute(k);
    g.setAttribute("aPec", new BufferAttribute(new Float32Array(g.getAttribute("position").count), 1));
  }
  for (const g of [...parts, ...pecParts]) {
    if (!g.getAttribute("aMem")) g.setAttribute("aMem", new BufferAttribute(new Float32Array(g.getAttribute("position").count), 1));
  }
  // aAlpha: per-vertex opacity (clear Butterfly fin edges); everything else is opaque
  for (const g of [...parts, ...pecParts]) {
    if (!g.getAttribute("aAlpha")) g.setAttribute("aAlpha", new BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(1), 1));
  }
  // aGill: offset of the erected gill covers (zero everywhere else)
  for (const g of [...parts, ...pecParts]) {
    if (!g.getAttribute("aGill")) g.setAttribute("aGill", new BufferAttribute(new Float32Array(g.getAttribute("position").count * 3), 3));
  }
  // aFin: how far a vertex sticks out past the body outline (0 on the body → 1 at long fin tips).
  // The shader lets fin tissue trail and ripple behind the body for a soft, flowing look.
  for (const g of [...parts, ...pecParts]) {
    const pos = g.getAttribute("position");
    const fa = new Float32Array(pos.count);
    // aFold: the same overhang above / below the body only, signed, so the shader can clamp or flare the fins
    const fold = new Float32Array(pos.count);
    const mem = g.getAttribute("aMem");
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const t = MathUtils.clamp((z + half) / p.len, 0, 1);
      const dy = Math.max(0, Math.abs(y - yAt(t)) - sample(p.h, p.t, t));
      const dx = Math.max(0, Math.abs(x) - sample(p.w, p.t, t));
      const dz = Math.max(0, -half - z);
      fa[i] = MathUtils.clamp(Math.hypot(dx, dy, dz) / (p.len * 0.55), 0, 1);
      if (mem.getX(i) > 0.5) fold[i] = Math.sign(y - yAt(t)) * dy;
    }
    g.setAttribute("aFin", new BufferAttribute(fa, 1));
    g.setAttribute("aFold", new BufferAttribute(fold, 1));
  }
  const geo = mergeGeometries([...parts, ...pecParts], false)!;
  // center the model on its full length (nose → tail fin tip) so it turns around its middle
  geo.computeBoundingBox();
  const dz = -(geo.boundingBox!.max.z + geo.boundingBox!.min.z) / 2;
  geo.translate(0, 0, dz);
  geo.computeBoundingBox();
  // the swim wave, turns and fin flares move vertices beyond the rest shape: room for them, so fish can be culled
  padBounds(geo, 1.75);
  const alpha = geo.getAttribute("aAlpha");
  // fin rims fade with a dither inside the opaque pass, so no fish needs sorting
  const seeThrough = alpha.count > 0;
  const built = { refs: 0, seeThrough, geo, len: half - tailEnd, z0: half * (d.wave?.start ?? 0.35) + dz, z1: tailEnd + dz, nose: half + dz, box: geo.boundingBox!.clone(), girth: Math.max(...p.w) };
  geoCache.set(key, built);
  return built;
}

/** The same for a lifelike fish. */
function lifeGeometry(d: LifeDesign): Built {
  const key = d.key ?? d.id;
  const hit = geoCache.get(key);
  if (hit) return hit;
  const { geo, tailEnd, trail, top, bot } = buildLife(d);
  // centered on its full length, nose to tail tip, so it turns around its middle
  const dz = -(0.5 + tailEnd) / 2;
  geo.translate(0, 0, dz);
  geo.computeBoundingBox();
  const box = geo.boundingBox!.clone();
  if (trail) {
    // its size is that of the fish itself, without the thread that trails behind it
    const pos = geo.getAttribute("position"), v = new Vector3();
    box.makeEmpty();
    for (let i = 0; i < pos.count; i++) if (i < trail.from || i >= trail.to) box.expandByPoint(v.fromBufferAttribute(pos, i));
  }
  padBounds(geo, 1.75);
  const built: Built = { refs: 0, seeThrough: true, geo, len: 0.5 - tailEnd, z0: 0.5 * (d.wave?.start ?? 0.35) + dz, z1: tailEnd + dz, nose: 0.5 + dz, box, girth: Math.max(...d.shape.w), mouthY: (top(1) + bot(1)) / 2, trail: trail && tailEnd - trail.end };
  geoCache.set(key, built);
  return built;
}

/** Create a swimming fish model for a species look. */
export function buildFish(species: SpeciesId, variant?: string, seed?: number): FishModel {
  // whatever the caller has (a saved or imported value included) becomes a look the models know
  variant = normalizeVariant(species, variant);
  const custom = CUSTOM_MODELS[species];
  if (!custom && SPECIES[species].kind !== "fish") return buildCritter(species, variant, seed);
  if (custom) {
    const m = custom(seed, variant);
    ownsParts.add(m);
    return m;
  }
  const life = LIFE_DESIGNS[species]?.(variant, seed);
  const d = life ? null : FISH_DESIGNS[species]!;
  const b = life ? lifeGeometry(life) : buildGeometry(d!);
  const wave = (life ?? d!).wave, bodyLen = life ? 1 : d!.profile.len;
  const uniforms: FishUniforms = {
    uPhase: { value: 0 },
    uAmp: { value: 0.06 },
    uPec: { value: 1 },
    uZ0: { value: b.z0 },
    uZ1: { value: b.z1 },
    uK: { value: wave?.k ?? 3.6 },
    uEA: { value: wave?.front ?? 0.2 },
    uWave: { value: wave?.amp ?? 1 },
    uBend: { value: 0 },
    uHead: { value: 0 },
    uClamp: { value: 0 },
    uFlare: { value: 0 },
    uGill: { value: 0 },
    // the belly sits a little behind the middle (t 0.42 of the way from tail to nose)
    uGravid: { value: 0 },
    uBellyZ: { value: b.nose - 0.58 * bodyLen },
    uBellyL: { value: bodyLen },
    uFry: { value: 0 },
    ...(life ? { uGape: { value: 0 }, uBreath: { value: 0 }, uGaze: { value: new Vector2() }, uTorn: { value: 0 }, uRegrown: { value: 0 }, uIll: { value: 0 }, uOwn: { value: ownNumber(seed) } } : {}),
  };
  const material = life ? lifeMaterial(uniforms, life, b.nose - 0.5, adultLength(species)) : swimMaterial(uniforms, b.seeThrough, d!.glow ?? 0, d!.shine ?? 0);
  b.refs++;
  const root = new Group();
  // frustum-culled like everything else: its bounds were grown to cover the swim wave (buildGeometry)
  const body = new Mesh(b.geo, material);
  if (life) body.renderOrder = 1.5; // clear fins need the water behind them drawn first (its haze and the bowl's tint; the surface comes after)
  root.add(body);
  // a lifelike fish is as long as the real one, nose to tail tip; a FishDesign goes by its `size`
  const s = (life ? (adultLength(species) * (life.long ?? 1)) / b.len : SPECIES[species].size * BASE_FISH_SCALE) * sizeFromSeed(seed ?? 0);
  root.scale.setScalar(s);
  const bx = b.box;
  return {
    root,
    body,
    material,
    uniforms,
    length: bodyLen * s,
    total: b.len * s,
    noseZ: b.nose * s,
    radius: Math.max(bx.max.z, -bx.min.z, bx.max.x, -bx.min.x) * s,
    up: bx.max.y * s,
    down: -bx.min.y * s,
    girth: b.girth * s,
    mouthY: b.mouthY === undefined ? undefined : b.mouthY * s,
    trail: b.trail === undefined ? undefined : b.trail * s,
  };
}

/**
 * Release a model made by buildFish. Shared looks stay cached; one-of-a-kind looks
 * (seeded Koi / Marble, e.g. store fish nobody bought) free their geometry when unused.
 */
export function releaseFish(m: FishModel) {
  m.material.dispose();
  // parts with a material of their own on a shared model (a berried shrimp's eggs)
  m.root.traverse((o) => {
    if (o.userData.ownMaterial) ((o as Mesh).material as Material).dispose();
  });
  if (ownsParts.delete(m)) {
    // hand-built rigs make fresh materials (and most of them fresh geometry) for every model: free them all
    m.root.traverse((o) => {
      const mesh = o as SkinnedMesh;
      if (!mesh.isMesh) return;
      mesh.skeleton?.dispose();
      if (!mesh.geometry.userData.shared) mesh.geometry.dispose();
      for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mat.dispose();
    });
    return;
  }
  for (const [key, b] of geoCache) {
    if (b.geo !== (m.body as Mesh).geometry) continue;
    b.refs = Math.max(0, b.refs - 1);
    if (b.refs === 0 && key.includes("#")) {
      b.geo.dispose();
      geoCache.delete(key);
    }
    break;
  }
}
