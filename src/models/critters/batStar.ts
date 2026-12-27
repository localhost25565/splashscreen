// Patiria pectinifera, the Japanese blue bat star, lifelike, after photos: a flat, webbed star, its five broad three-cornered
// arms joined by thin skin with a curved edge, the back tiled with rows of tiny lapping plates. Deep blue with crisp
// orange-red blotches that crowd the middle and run out along the arms; gray-green with duller ones; or orange all over,
// darker along the ridges. A comb of fine spines edges it, a small pale sieve plate sits off the middle, and underneath
// it is orange, with a groove of tube feet down each arm. The plates and blotches are drawn per pixel (PLATES in skin.ts).
//   Length 1 = arm tip to arm tip; origin on the ground under the middle, one arm nearly ahead (+Z).
import { BufferAttribute, BufferGeometry, Color, MathUtils, Vector3 } from "three";
import { blob, hash3, lerpColor } from "./kit";
import type { CritterParts } from "./index";
import { bristles, type Bristle } from "./loft";
import { ARMS, TURN, mouth, supple, tubeFeet } from "./seaStar";
import { GRIT, PLATES, fuse, made } from "./skin";

const { lerp, smoothstep } = MathUtils;

/** back: between the arms, ridge: down their middles, patch: the blotches, and how far they spread (0.5 = about half) */
const LOOKS: Record<string, { back: number; ridge: number; patch: number; spread: number; under: number; edge: number; feet: number }> = {
  blue: { back: 0x213260, ridge: 0x18264e, patch: 0xbc4420, spread: 0.425, under: 0xd88a48, edge: 0x6a7498, feet: 0xf0d8ac },
  slate: { back: 0x6c7c70, ridge: 0x54645c, patch: 0xa4502e, spread: 0.39, under: 0xd29a62, edge: 0x93a090, feet: 0xf0dcb4 },
  orange: { back: 0xd87430, ridge: 0xc4541a, patch: 0x963612, spread: 0.41, under: 0xe49a54, edge: 0xeca868, feet: 0xf4dcb0 },
};

const TIP = 0.5, NOTCH = 0.298, HALF = Math.PI / ARMS;
/** how far out the edge is, `a` off the arm's middle line: nearly straight sides, the tips and the webs between rounded */
function edge(a: number) {
  const k = Math.abs(MathUtils.euclideanModulo(a + HALF, 2 * HALF) - HALF) / HALF, t = (k - ((0.62 + 0.28 * k) * Math.sin(2 * Math.PI * k)) / (2 * Math.PI)) * HALF;
  return (TIP * NOTCH * Math.sin(HALF)) / (NOTCH * Math.sin(HALF - t) + TIP * Math.sin(t));
}
const RIM = Array.from({ length: 200 }, (_, i) => { const a = (i / 200) * Math.PI * 2, r = edge(a); return [Math.sin(a) * r, Math.cos(a) * r]; });
/** how far in from the edge a point is */
const inside = (x: number, z: number) => RIM.reduce((d, [rx, rz]) => Math.min(d, (rx - x) ** 2 + (rz - z) ** 2), 9) ** 0.5;
const swell = (x: number, z: number) => 0.1 * (1 - Math.exp(-((inside(x, z) / 0.13) ** 1.35)));
const MID = 0.012; // (the height of its very edge)
function top(x: number, z: number, s: number) {
  const near = 1 - Math.min(1, inside(x, z) / 0.022), roll = s > 0.999 ? 0 : 0.013 * Math.sqrt(1 - near * near), e = 0.022;
  return MID + roll + (s > 0.999 ? 0 : 0.2 * (swell(x, z) + swell(x + e, z) + swell(x - e, z) + swell(x, z + e) + swell(x, z - e)) * smoothstep(1 - near, 0, 0.8));
}
function bottom(x: number, z: number, s: number) {
  const near = 1 - Math.min(1, inside(x, z) / 0.014), r = Math.hypot(x, z);
  return MID - (s > 0.999 ? 0 : 0.007 * Math.sqrt(1 - near * near)) + 0.016 * Math.exp(-((x / 0.0135) ** 2)) * smoothstep(r, 0.02, 0.05) * (1 - smoothstep(r, 0.4, 0.47));
}

/** one arm's share of the star, a fifth of the pie (+Z out along it), from above or below */
function wedge(under: boolean): { pos: Float32Array; nor: Float32Array; x: Float32Array; idx: number[] } {
  const ROWS = 26, COLS = 24, n = (ROWS + 1) * (COLS + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), x = new Float32Array(n * 2), idx: number[] = [];
  const at = (u: number, a: number, o: Vector3) => {
    const s = 1 - Math.pow(1 - u, 1.7), r = Math.max(1e-4, edge(a) * s), px = Math.sin(a) * r, pz = Math.cos(a) * r;
    return o.set(px, (under ? bottom : top)(px, pz, s), pz);
  };
  const p = new Vector3(), a0 = new Vector3(), a1 = new Vector3(), b0 = new Vector3(), b1 = new Vector3();
  for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= COLS; j++) {
    // (more columns down the middle, where the groove is)
    const q = (j / COLS) * 2 - 1, u = i / ROWS, a = HALF * (under ? 0.35 * q + 0.65 * q ** 3 : q), v = i * (COLS + 1) + j;
    at(u, a, p).toArray(pos, v * 3);
    x.set([p.z, p.x], v * 2);
    at(Math.min(1, u + 0.015), a, a1).sub(at(Math.max(0, u - 0.015), a, a0));
    at(Math.max(u, 0.02), a + 0.02, b1).sub(at(Math.max(u, 0.02), a - 0.02, b0));
    a1.cross(b1).normalize();
    if (i === 0) a1.set(0, 1, 0);
    if (a1.y < 0 !== under) a1.negate();
    a1.toArray(nor, v * 3);
    if (i < ROWS && j < COLS) {
      const c = v + COLS + 1;
      idx.push(...(under ? [v, v + 1, c, v + 1, c + 1, c] : [v, c, v + 1, v + 1, c, c + 1]));
    }
  }
  return { pos, nor, x, idx };
}
let wedges: ReturnType<typeof wedge>[] | null = null;

export function buildBatStar(variant: string): CritterParts {
  const L = LOOKS[variant] ?? LOOKS.blue, parts: BufferGeometry[] = [], comb: Bristle[] = [], _c = new Color(), _d = new Color();
  wedges ??= [wedge(false), wedge(true)];
  for (let k = 0; k < ARMS; k++) {
    const turn = TURN + k * 2 * HALF;
    wedges.forEach((w, under) => {
      const n = w.pos.length / 3, col = new Float32Array(n * 3), skin = new Float32Array(n * 4), g = new BufferGeometry();
      for (let i = 0; i < n; i++) {
        const z = w.x[i * 2], x = w.x[i * 2 + 1], d = 1 - Math.hypot(x, z) / edge(Math.atan2(x, z));
        if (under) lerpColor(L.under, L.feet, 0.55 * Math.exp(-((x / 0.03) ** 2)) * smoothstep(z, 0, 0.05), _c).multiplyScalar(0.94 + 0.06 * smoothstep(d, 0, 0.2));
        else lerpColor(L.back, L.ridge, Math.exp(-((x / 0.05) ** 2)), _c).lerp(_d.setHex(L.edge), 0.7 * (1 - smoothstep(d, 0, 0.1)));
        col.set([_c.r, _c.g, _c.b], i * 3);
        skin.set([z, x, k * 2 + under, PLATES], i * 4);
      }
      g.setAttribute("position", new BufferAttribute(w.pos.slice(), 3));
      g.setAttribute("normal", new BufferAttribute(w.nor.slice(), 3));
      g.setAttribute("color", new BufferAttribute(col, 3));
      g.setAttribute("aSkin", new BufferAttribute(skin, 4));
      g.setIndex([...w.idx]);
      parts.push(...supple([g.rotateY(turn)]));
    });
    const feet = tubeFeet(0.05, 0.44, 19, 0.022, L.feet, L.feet);
    for (const g of feet) g.rotateY(turn);
    parts.push(...feet);
    // the comb of fine spines along the edge
    for (let j = 0; j < 46; j++) {
      const a = lerp(-HALF, HALF, (j + 0.5) / 46), r = edge(a), e = 0.01, x = Math.sin(a) * r, z = Math.cos(a) * r;
      const tx = Math.sin(a + e) * edge(a + e) - Math.sin(a - e) * edge(a - e), tz = Math.cos(a + e) * edge(a + e) - Math.cos(a - e) * edge(a - e), c = Math.cos(turn), s = Math.sin(turn);
      const out = [-tz, tx].map((q) => q / Math.hypot(tx, tz)), o = out[0] * x + out[1] * z < 0 ? -1 : 1, dx = out[0] * o, dz = out[1] * o, y = MID + (hash3(j, k, 1) - 0.5) * 0.006;
      comb.push({ at: [x * c + z * s - (dx * c + dz * s) * 0.003, y, z * c - x * s - (dz * c - dx * s) * 0.003], dir: [dx * c + dz * s, 0.15, dz * c - dx * s], len: 0.0085 + 0.003 * hash3(j, k, 2) });
    }
  }
  const a = TURN + HALF * 0.9, sx = Math.sin(a) * 0.066, sz = Math.cos(a) * 0.066;
  parts.push(
    ...supple([bristles(comb, 0.0032, L.edge, L.feet, 0)]),
    ...supple(made([blob([sx, top(sx, sz, 0.3) + 0.0005, sz], [0.0115, 0.0045, 0.0115], 0xe8d4b4, [0, 0, 0], [14, 7])], GRIT)),
    ...mouth(0.007, 0.024, L.feet),
  );
  return { body: fuse(parts), hip: [0, 0.05, 0], span: 1, mark: L.patch, pattern: [0, L.spread], varied: true };
}
