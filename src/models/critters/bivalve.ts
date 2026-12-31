// Pearl shellfish: the Akoya pearl oyster (Pinctada fucata), lifelike, after photos, and the way in to the two freshwater
// mussels (mussel.ts). The pearl itself, in all three, is in pearl.ts.
//
// The oyster is a rounded square about as long as it is high, hinged along a straight line with a little ear at each end.
// Like any shell each valve grew line by line from its beak (Valves in mussel.ts), but in leaves: every so often it began a
// new one under the last, whose edge stands off a little and runs out into rows of flat scales; round the newest edge they
// stick out like a fringe. Outside it is brown or green, rayed, worn and overgrown (LEAVES in skin.ts); inside it is mother
// of pearl with a broad dark border. A lobe of mantle lines each valve, its dark edge set with pale feelers.
//
// It lies on its right (flatter) valve, held to the ground by a tuft of byssus threads, its hinge at the back; the upper valve
// lifts to gape toward the front. It never moves: it gapes a little to filter the water, the mantle edge breathing in and
// out; a knock or a shadow and it snaps shut in a blink, opening again only slowly. A ready pearl sits in the gape at the
// mantle's edge.
import { type BufferGeometry, Color, Float32BufferAttribute, Group, MathUtils, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { adultLength, sizeFromSeed, type SpeciesId } from "#config";
import type { FishModel } from "#models/fish";
import { idleUniforms } from "#models/fish/rigs/kit";
import { blob, limb, valueNoise, type V3 } from "./kit";
import { loft } from "./loft";
import { LIP, Valves, buildMussel, emptyMussel, isMussel, mirrored, sheet, steps, type Form } from "./mussel";
import { shellPearl, type PearlLook } from "./pearl";
import { FLESH, LEAVES, NACRE, critterSkin, fuse, illOf, made } from "./skin";

const { lerp, smoothstep } = MathUtils;
const _c = new Color();

// ------------------------------------------------------------ its shape and colors
/** the edge of a valve from the back end of the hinge round to its front end: [along the hinge (+ = front), out from it] */
const EDGE: [number, number][] = [
  [-0.46, 0], [-0.5, 0.022], [-0.482, 0.09], [-0.468, 0.2], [-0.486, 0.36], [-0.482, 0.54], [-0.436, 0.72], [-0.335, 0.872], [-0.18, 0.966], [0, 0.99], [0.17, 0.966],
  [0.322, 0.88], [0.424, 0.745], [0.466, 0.57], [0.458, 0.4], [0.404, 0.25], [0.35, 0.16], [0.338, 0.112], [0.372, 0.07], [0.404, 0.026], [0.38, 0],
];
/** the left (upper) valve is the deeper one */
const FORM: Form = { edge: EDGE, umbo: [0.12, 0.012], roll: 0.56, thick: 0.013, winters: [], ragged: 0, lips: [0, 0], out: [0, 0, 0], in: [0, 0, 0], pearl: [0.02, 0.885], tip: 0, lean: 0, sunk: 0 };
const FLAT = 0.4;
/** where each leaf ends, from the beak (0) to the edge (1), and how many rows of scales run across them */
const LEAF = [0.24, 0.33, 0.42, 0.5, 0.58, 0.65, 0.72, 0.78, 0.84, 0.895, 0.95, 1];
const ROWS = 31;

interface Look {
  /** the shell from the beak to the edge, and its rays */
  skin: [number, number, number];
  ray: number;
  /** mother of pearl, its blush, the border round it and the pale rays across that */
  nacre: number;
  blush: number;
  rim: number;
  pale: number;
  /** the mantle, the pigment along its edge, and its feelers' tips */
  mantle: number;
  pigment: number;
  feeler: number;
}
const LOOKS: Record<string, Look> = {
  brown: { skin: [0x9c8a6c, 0x785a40, 0x5c3e2c], ray: 0x34180f, nacre: 0xe8e8ea, blush: 0xecd4da, rim: 0x54281a, pale: 0xcfa670, mantle: 0xc09a7c, pigment: 0x2c1a14, feeler: 0xe8cfa8 },
  green: { skin: [0x98927a, 0x6a6a4c, 0x4c5038], ray: 0x23281a, nacre: 0xe6ecea, blush: 0xd6e4da, rim: 0x3a3822, pale: 0xb8aa7c, mantle: 0xb4a684, pigment: 0x22241a, feeler: 0xdcd8ac },
};
const lookOf = (variant: string) => LOOKS[variant] ?? LOOKS.brown;

export const isBivalveModel = (species: SpeciesId) => species === "akoya" || isMussel(species);

// ------------------------------------------------------------ the shell
/** how far a row of scales sticks out at u on leaf k (0..1): flat tongues, no two alike, none by the hinge */
function scale(u: number, k: number) {
  const x = u * ROWS + 0.3 * valueNoise(k * 3.7, 2, 4), row = Math.round(x), d = Math.abs(x - row) * 2;
  return Math.pow(Math.max(0, 1 - d * d * 1.25), 0.7) * (0.25 + 0.95 * valueNoise(row * 1.9, k * 2.3, 8)) * smoothstep(Math.min(u, 1 - u), 0.03, 0.1);
}

/** one valve (as the left one): its leaves, its edge and the mother of pearl inside */
function valve(roll: number, L: Look, fine = 1): BufferGeometry[] {
  const v = new Valves({ ...FORM, roll }), us = steps(0, 1, Math.round(ROWS * 7 * fine)), tint = new Color(), q = new Vector3(), n = new Vector3();
  // rows across the shell: how far out (s), which leaf, how far across it, and how high it stands off
  const rows: { s: number; k: number; lap: number; up: number }[] = [0.002, 0.02, 0.05, 0.09, 0.13, 0.17].map((s) => ({ s, k: 0, lap: 0.5, up: 0 }));
  LEAF.forEach((end, k) => {
    const from = k ? LEAF[k - 1] : 0.2, high = 0.0035 + 0.0085 * end;
    if (k) rows.push({ s: from - 0.012, k, lap: 0, up: 0 });
    for (const t of fine < 1 ? [0.5, 0.86] : [0.3, 0.6, 0.86]) rows.push({ s: lerp(from, end, t), k, lap: t, up: high * t * t });
    // (its edge twice over, so it stays sharp)
    for (let i = k < LEAF.length - 1 ? 2 : 1; i; i--) rows.push({ s: end, k, lap: 1, up: high });
  });
  const reach = (u: number, r: (typeof rows)[number]) => r.lap ** 3 * (0.012 + 0.032 * r.s) * scale(u, r.k) + 0.006 * r.lap * (valueNoise(u * 17, r.k * 1.7, 3) - 0.5);
  const out = (u: number, j: number) => {
    const r = rows[j], s = r.s, far = reach(u, r) * smoothstep(s, 0.2, 0.5);
    // past the edge a scale runs straight on
    v.point(u, Math.min(1, s + far), q, false);
    const over = Math.max(0, s + far - 1);
    if (over) { v.at(u, n); q.y -= (n.y - v.umbo[1]) * over; q.z += (n.x - v.umbo[0]) * over; }
    q.x += r.up * (1 - 0.5 * scale(u, r.k) * r.lap) * smoothstep(Math.min(u, 1 - u), 0, 0.05) + 0.006 * (valueNoise(u * 7, s * 6, 2, 5) - 0.5) * smoothstep(s, 0.15, 0.5) * (1 - smoothstep(s, 0.9, 1));
    q.x = Math.max(q.x, LIP * 0.6);
    return q.clone();
  };
  const paint = (u: number, s: number, o: Color) => {
    const [a, b, c] = L.skin, k = s + 0.1 * (valueNoise(u * 5, s * 4, 1, 3) - 0.5);
    o.setHex(a).lerp(tint.setHex(b), smoothstep(k, 0.12, 0.45)).lerp(tint.setHex(c), smoothstep(k, 0.5, 1));
  };
  const last = rows.length - 1, js = rows.map((_, j) => j);
  const parts = [sheet(us, js, (u, _s, _i, j) => out(u, j), (u, _s, o, j) => paint(u, rows[j].s, o), (u, _s, j) => [rows[j].s, u, rows[j].lap, LEAVES])];
  // its edge, down to the inside, and the straight sides along the hinge
  const within = (u: number, s: number) => v.inside(u, s, new Vector3());
  parts.push(sheet(us, [0, 1, 2], (u, _s, _i, j) => (j === 0 ? out(u, last) : j === 1 ? out(u, last).lerp(within(u, 1), 0.35).setX(LIP * 0.5) : within(u, 1)), (u, _s, o, j) => { paint(u, 1, o); o.multiplyScalar(0.85 - 0.1 * j); }, (u) => [1, u, 0.7, LEAVES]));
  const inner = [0.17, 0.22, 0.28, 0.34, 0.4, 0.47, 0.54, 0.61, 0.68, 0.74, 0.79, 0.83, 0.86, 0.9, 0.95, 1];
  for (const u of [0, 1]) parts.push(sheet([0, 1], inner, (_u, s, i) => (i ? within(u, s) : v.point(u, s, new Vector3(), false)), (_i, s, o) => paint(u, s, o), (_i, s) => [s, u, 0.6, LEAVES], u === 0));
  // mother of pearl, the scar of the one big muscle that shuts it, and the horny border
  parts.push(sheet(us, inner, within, (u, s, o) => {
    const p = within(u, s), k = valueNoise(p.z * 6, p.y * 6, 9), ray = valueNoise(u * 88, 1, 5) * 0.75 + valueNoise(u * 40, s * 2, 5) * 0.25;
    o.setHex(L.nacre).lerp(tint.setHex(L.blush), 0.8 * smoothstep(k, 0.35, 0.75));
    o.multiplyScalar(1 - 0.16 * (1 - smoothstep(Math.hypot((p.z + 0.07) / 0.1, (-p.y - 0.5) / 0.125), 0.8, 1.05)));
    o.lerp(tint.setHex(L.rim).lerp(_c.setHex(L.pale), smoothstep(ray, 0.5, 0.68) * 0.7), smoothstep(s + 0.02 * valueNoise(u * 24, 1, 2), 0.82, 0.86));
  }, (u, s) => [s, u, 1 - smoothstep(s, 0.81, 0.86), NACRE], true));
  return parts;
}

// ------------------------------------------------------------ the soft parts
/** how far a lobe of the mantle reaches into the gape when the shell is open */
const VEIL = 0.064;

/** the lobe that lines the left valve: along the gape its dark edge hangs in, set with feelers. `open` 0..1 */
function mantle(roll: number, L: Look, open: number): BufferGeometry[] {
  const v = new Valves({ ...FORM, roll }), us = steps(0.05, 0.95, 150), tint = new Color(), beak = new Vector3(0, -v.umbo[1], v.umbo[0]), away = new Vector3();
  /** it hangs furthest at the front, opposite the hinge, in soft folds */
  const hang = (u: number) => open * VEIL * smoothstep(Math.sin(Math.PI * u), 0.25, 0.95) * (0.82 + 0.3 * valueNoise(u * 19, 3, 6) + 0.1 * Math.sin(u * 150));
  // from the wall of the shell out to its edge and back in: [how far out from the beak, how far down toward the other lobe]
  const rows: [number, number][] = [[0.5, 0], [0.62, 0], [0.74, 0], [0.82, 0.03], [0.87, 0.14], [0.905, 0.36], [0.925, 0.64], [0.932, 0.86], [0.926, 1], [0.908, 1.03], [0.885, 0.98], [0.84, 0.84], [0.74, 0.6], [0.6, 0.34], [0.5, 0.1]];
  const at = (u: number, j: number) => {
    const [s, k] = rows[j], p = v.inside(u, s, new Vector3()), wall = Math.max(0.0012, p.x - 0.004);
    p.x = lerp(wall, 0.0006 - hang(u), k > 0.99 ? 1 : k);
    if (j > 9) p.x = Math.min(p.x + 0.002, wall - 0.001);
    return p;
  };
  const parts = [sheet(us, rows.map((_, j) => j), (u, _s, _i, j) => at(u, j), (u, _s, o, j) => {
    const [, k] = rows[j], blot = valueNoise(u * 60, j * 0.7, 4);
    o.setHex(L.mantle).multiplyScalar(0.8 + 0.3 * valueNoise(u * 26, j * 0.4, 7));
    o.lerp(tint.setHex(L.pigment), smoothstep(k, 0.1, 0.5) * (0.62 + 0.5 * blot) * (j > 10 ? 0.6 : 1));
    o.lerp(tint.setHex(L.feeler), 0.45 * smoothstep(k, 0.93, 1) * smoothstep(valueNoise(u * 90, 2, 2), 0.4, 0.7));
    if (j > 10) o.multiplyScalar(0.6);
  }, () => [0, 0, 0.1, FLESH], true)];
  // two rows of feelers, long and short by turns
  for (let i = 0; i < 74; i++) for (const row of [0, 1]) {
    const u = lerp(0.12, 0.88, (i + 0.5 * row + 0.5 * valueNoise(i * 2.1, row, 3)) / 74.5), a = at(u, row ? 5 : 8), h = valueNoise(i * 3.1, row * 5, 2);
    away.copy(a).sub(beak).setX(0).normalize();
    const len = (row ? 0.02 : 0.026) * (0.4 + 0.9 * h) * lerp(0.3, 1, open), root: V3 = [a.x + 0.001, a.y - away.y * 0.004, a.z - away.z * 0.004];
    parts.push(...made([limb(root, [a.x + (row ? 0.004 : -0.35 * len * open), a.y + away.y * len, a.z + away.z * len + len * 0.5 * (h - 0.5)], 0.0034, 0.0014, (_x, y, _z, o) => { o.setHex(L.pigment).lerp(tint.setHex(L.feeler), smoothstep(y, -0.45, 0.25)); }, 5)], FLESH));
  }
  return parts;
}

/** the body between the lobes, with its gills, and the byssus: a tuft of tough threads from under the front ear to the ground */
function softBody(L: Look, ground: number): BufferGeometry {
  const parts = made([blob([0, -0.46, 0], [0.03, 0.27, 0.3], (_x, y, z, o) => {
    o.setHex(L.mantle).multiplyScalar(0.42 + 0.1 * Math.sin(Math.atan2(z, 0.3 - y) * 60));
  }, [0, 0, 0], [60, 26])], FLESH, 0.1);
  for (let k = 0; k < 14; k++) {
    const h = valueNoise(k * 2.7, 1, 3), far = 0.05 + 0.1 * h, turn = 0.35 + (k / 13 - 0.5) * 2;
    parts.push(loft({
      pts: [[0, -0.13, 0.3], [-0.004, -0.135 + 0.01 * Math.sin(k), 0.345], [ground * 0.55, -0.13 - far * 0.4 * Math.sin(turn - 0.6), 0.36 + far * 0.55], [ground + 0.003, -0.12 - far * Math.sin(turn - 0.6), 0.37 + far]],
      r: [0.0032, 0.003, 0.0026, 0.0045], radial: 6, rings: 5, kind: FLESH, paint: (u, _x, _y, o) => { o.setHex(0x6a5a2c).lerp(_c.setHex(0x3a2c14), u); },
    }));
  }
  return fuse(parts);
}

// ------------------------------------------------------------ assembly
interface Built {
  upper: BufferGeometry;
  lower: BufferGeometry;
  /** the two lobes (each bends open: a morph target) */
  lobes: [BufferGeometry, BufferGeometry];
  soft: BufferGeometry;
  /** how far the lower (settled a little into the sand) and the upper valve bulge */
  under: number;
  over: number;
}
const cache = new Map<string, Built>();

function built(variant: string): Built {
  const key = LOOKS[variant] ? variant : "brown", hit = cache.get(key);
  if (hit) return hit;
  const L = LOOKS[key], upper = fuse(valve(FORM.roll, L)), lower = fuse(valve(FLAT, L).map(mirrored));
  const lobe = (roll: number, flip: boolean) => {
    const [shut, open] = [0, 1].map((k) => { const g = fuse(mantle(roll, L, k)); return flip ? mirrored(g) : g; });
    const from = shut.getAttribute("position"), to = open.getAttribute("position"), move = new Float32Array(from.count * 3);
    for (let i = 0; i < move.length; i++) move[i] = to.array[i] - from.array[i];
    shut.morphAttributes.position = [new Float32BufferAttribute(move, 3)];
    shut.morphTargetsRelative = true;
    shut.setAttribute("normal", open.getAttribute("normal")); // (lit as it is when open)
    return shut;
  };
  for (const g of [upper, lower]) g.computeBoundingBox();
  const under = -lower.boundingBox!.min.x - 0.035, b: Built = { upper, lower, lobes: [lobe(FORM.roll, false), lobe(FLAT, true)], soft: softBody(L, -under), under, over: upper.boundingBox!.max.x };
  cache.set(key, b);
  return b;
}

/** Where the valves' frame sits in the model (+Z forward = the side the shell gapes toward, origin on the ground): it lies on its
 *  right valve with the hinge at the back. */
function posture(out: Group, under: number) {
  // valve frame x (the left valve's bulge) up, -y (out from the hinge) forward, z (its front end) to -X
  out.matrix.makeBasis(new Vector3(0, 1, 0), new Vector3(0, 0, -1), new Vector3(-1, 0, 0));
  out.matrix.setPosition(0, under, -0.5);
  out.matrixAutoUpdate = false;
}

/** its skin; `seed` moves the rays and the overgrown patches about, so no two are alike */
function skinOf(variant: string, seed: number) {
  const m = new MeshStandardMaterial({ vertexColors: true }), at = new Vector3((seed * 0.37) % 7, (seed * 0.61) % 5, (seed * 0.23) % 3);
  m.onBeforeCompile = (shader) => critterSkin(shader, [FLESH, NACRE, LEAVES], new Color(lookOf(variant).ray), [0, 1], at, undefined, illOf(m));
  m.customProgramCacheKey = () => "oysterSkin";
  return m;
}

export interface BivalveModel extends FishModel {
  /** show the pearl growing in it (null: none), and whether it's ready (only a ready one shows in the gape) */
  setPearl(p: PearlLook | null): void;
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

export function buildBivalve(species: SpeciesId, variant: string, seed = 0): BivalveModel {
  if (isMussel(species)) return buildMussel(species, variant, seed);
  const b = built(variant), material = skinOf(variant, seed), root = new Group(), body = new Group(), frame = new Group();
  root.add(body);
  posture(frame, b.under);
  body.add(frame);
  // each valve swings about the hinge line, its lobe of mantle with it
  const pivot = (...parts: BufferGeometry[]) => {
    const g = new Group();
    for (const p of parts) g.add(new Mesh(p, material));
    frame.add(g);
    return g;
  };
  const upper = pivot(b.upper, b.lobes[0]), lower = pivot(b.lower, b.lobes[1]), middle = pivot(b.soft), lobes = [upper, lower].map((g) => g.children[1] as Mesh);
  for (const m of lobes) m.morphTargetInfluences = [0.6];
  // the pearl rests on the edge of the lower lobe, in the gape (shut in, it lies further back)
  const [pa, pb] = FORM.pearl, shown = new Vector3(0.03, -pb, pa), hidden = new Vector3(0, -0.6, pa), home = shown.clone();
  const pearl = shellPearl(root, middle, home, material);

  const uniforms = idleUniforms();
  let open = 0.6, breath = Math.random() * 6;
  const animate = (dt: number, _move: number, _swim: number, tuck = 0) => {
    const sick = uniforms.uClamp.value;
    // open: slowly (a few seconds); shut: in a blink. A harvest holds it wide.
    const want = pearl.rising ? 1.8 : (1 - tuck) * (1 - 0.6 * sick);
    open = MathUtils.damp(open, want, want < open ? 14 : 0.7, dt || 1);
    breath += dt * (1.3 + 0.6 * open);
    const g = MAX_GAPE * open * (1 + 0.06 * Math.sin(breath));
    // the lower (right) valve lies on the ground: only the upper one lifts
    upper.rotation.z = g * 1.15;
    middle.rotation.z = g * 0.45;
    // the mantle's edge breathes in and out with the gape
    lobes.forEach((m, i) => { m.morphTargetInfluences![0] = Math.min(1.1, open) * (1 + 0.09 * Math.sin(breath * 0.8 + i * 1.3)); });
    home.lerpVectors(hidden, shown, smoothstep(open, 0.1, 0.8));
    pearl.update(dt, open);
  };

  const s = adultLength(species) * sizeFromSeed(seed);
  root.scale.setScalar(s);
  const model: BivalveModel = {
    root, body, material, uniforms,
    length: 1 * s, total: 1 * s, noseZ: 0.5 * s, radius: 0.55 * s, up: (b.under + b.over + 0.08) * s, down: 0, frame: { y: (b.under + b.over) / 2, z: 0, r: 0.62 },
    animate,
    setPearl: pearl.set,
    harvest: pearl.harvest,
    pearlWorld: pearl.world,
    get openness() { return open; },
    setFoot: () => {},
    footReach: 0,
  };
  animate(0, 0, 0, 0);
  for (const part of middle.children) if (!part.visible) part.scale.setScalar(0.05); // (its panel picture is framed by all its parts, unseen ones too)
  return model;
}

/** a dead shellfish's empty shell: both valves fallen open, lying nacre up (for the shells on the gravel) */
export function buildEmptyBivalve(species: SpeciesId, variant: string): BufferGeometry {
  if (isMussel(species)) return emptyMussel(species, variant);
  const L = lookOf(variant), left = valve(FORM.roll, L, 0.7), right = valve(FLAT, L, 0.7).map(mirrored), m = new Matrix4();
  for (const g of left) g.applyMatrix4(m.makeRotationZ(-1.35));
  for (const g of right) g.applyMatrix4(m.makeRotationZ(1.35));
  // the horny ligament that still holds them together
  const band = made([limb([0, -0.004, -0.45], [0, -0.004, 0.37], 0.009, 0.006, (_x, _y, z, o) => { o.setHex(0x2a1810).multiplyScalar(0.8 + 0.4 * valueNoise(z * 60, 2, 3)); }, 7)], FLESH);
  return fuse([...left, ...right, ...band]);
}
/** what an empty shell is drawn with */
export const emptyOysterMaterial = (variant: string) => skinOf(variant, 3);
