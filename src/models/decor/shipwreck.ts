// Shipwreck: a small wooden ship that has lain on the bottom for a long time: heeled over with her keel in the gravel, planks
// sprung and a side stove in so her ribs show, part of her decks left, the foremast gone, and on the leaning mainmast a yard with
// what is left of the sail. About 27 cm long. Every plank, rib and spar is a piece of its own.
import { type BufferGeometry, Color, Matrix4, Vector3 } from "three";
import { valueNoise } from "#models/critters/kit";
import { rng } from "#models/geo";
import { blend, clamp01, smooth, v3 } from "#models/reef/kit";
import { CRAFT, CraftMesher } from "./craft";
import { along, hullAt, hullOut, type Lines, sAt, slack } from "./hull";

const SHIP: Lines = { long: 2.36, half: 0.4, keel: 0, stern: 0.66, rail: (t) => 0.5 + 0.22 * smooth(0.36, 0.0, t) + 0.12 * smooth(0.6, 1, t) };
const STRAKES = 9;
const ROPE = 0x6f6248, SAIL = 0xb9ad8c, IRON = 0x2f2c28;

const _h = new Color();
/** `o`, tinted toward a color */
const tint = (o: Color, hex: number, k: number) => o.lerp(_h.setHex(hex), clamp01(k));

export function shipwreck(): BufferGeometry {
  const m = new CraftMesher(), r = rng(77);
  /** old wood: gray where it is worn, near black inside, green where weed has got hold */
  const timber = (pale: number) => (_u: number, _v: number, p: Vector3, o: Color) => {
    const weed = smooth(0.52, 0.8, valueNoise(p.x * 3.1, p.y * 4.3, p.z * 3.1, 6) + 0.25 * smooth(0.25, 0, p.y));
    blend(0x4a3828, 0xa89272, pale + 0.5 * (valueNoise(p.x * 5, p.y * 5, p.z * 5, 2) - 0.5), 1, o);
    tint(o, 0x4a5a28, weed * 0.42);
  };
  const old = timber(0.55), dark = timber(0.34);
  const lay = new Matrix4().makeTranslation(-0.02, -0.045, 0).multiply(new Matrix4().makeRotationY(-0.3)).multiply(new Matrix4().makeRotationZ(0.045)).multiply(new Matrix4().makeRotationX(0.17));
  m.moved(lay, () => {
    // ---- the planking: strakes from keel to rail, each in as many lengths as are left of it
    const plank = (side: number, j: number, t0: number, t1: number, torn0: boolean, torn1: boolean) => {
      const own = r(), rows = Math.max(2, Math.round((t1 - t0) * 20)), lift = (r() - 0.3) * 0.007, spring = torn0 || torn1 ? 0.02 + 0.05 * r() * r() : 0, w = 0.075;
      const at = (u: number, v: number, o: Vector3) => {
        // (a torn end is splintered: each fiber of the plank ends where it likes)
        const jag = (e: number) => 0.045 * (valueNoise(v * 5.3, own * 40, e, 4) - 0.3);
        const a = t0 + (torn0 ? jag(1) : 0), b = t1 - (torn1 ? jag(2) : 0), k = side > 0 ? u : 1 - u, t = Math.min(1, Math.max(0, a + (b - a) * k));
        const s = (j + 0.03 + 0.94 * v) / STRAKES, bent = spring * (torn0 ? (1 - k) ** 3 : 0) + spring * (torn1 ? k ** 3 : 0);
        hullAt(SHIP, side, t, s, o);
        o.addScaledVector(hullOut(SHIP, side, Math.min(0.985, t), Math.max(0.03, s)), lift + bent);
      };
      m.of(CRAFT.HULL, w, own).sheet({ rows, cols: torn0 || torn1 ? 4 : 1, thick: 0.022, paint: old, back: dark, at, skin: (u, v) => [(t0 + (t1 - t0) * u) * SHIP.long, v * w * 0.9999] });
    };
    for (const side of [1, -1]) for (let j = 0; j < STRAKES; j++) {
      const wave = r(), far = side < 0;
      // the hole: low amidships it is narrow, at the rail it takes in a third of the side
      const open = far ? (j > 6 ? 0.07 + 0.1 * (j - 6) : 0) : j > 2 ? 0.05 + 0.033 * (j - 2) + 0.03 * wave : 0, mid = far ? 0.44 : 0.57 + 0.03 * (wave - 0.5);
      const end = j > 6 && !far ? 0.93 - 0.06 * wave : 1, start = j === STRAKES - 1 && far ? 0.12 : 0;
      if (open) {
        plank(side, j, start, mid - open, start > 0, true);
        plank(side, j, mid + open, end, true, end < 1);
      } else plank(side, j, start, end, false, end < 1);
    }

    // ---- the ribs behind them, their heads broken off at every height, and the backbone they stand on
    for (let i = 0; i < 15; i++) for (const side of [1, -1]) {
      const t = 0.05 + i * 0.0645, amid = Math.abs(t - 0.57) < 0.2, top = side > 0 && amid ? 0.72 + 0.34 * r() : 0.93 + 0.12 * r(), n = 9;
      const line = Array.from({ length: n + 1 }, (_, k) => hullAt(SHIP, side, t, 0.03 + (top - 0.03) * (k / n), new Vector3(), 0.034));
      m.of(CRAFT.WOOD, 0, r()).beam(line, 0.036, (u) => 0.046 - 0.014 * u, (u) => {
        const o = hullOut(SHIP, side, Math.min(0.97, t), Math.min(0.96, 0.05 + top * u * 0.94));
        return o.setX(0).normalize();
      }, (u, v, p, o) => (u > 0.75 ? old : dark)(u, v, p, o));
    }
    m.of(CRAFT.WOOD, 0, 0.3).beam([v3(-1.12, -0.03, 0), v3(0, -0.032, 0), v3(0.8, -0.03, 0)], 0.055, 0.085, v3(0, 1, 0), dark);
    m.of(CRAFT.WOOD, 0, 0.5).beam(Array.from({ length: 9 }, (_, i) => hullAt(SHIP, 1, 1, (i / 8) * 1.16).add(v3(0.012, 0, 0))), 0.05, 0.075, v3(1, 0.4, 0), old);
    m.of(CRAFT.WOOD, 0, 0.7).beam([hullAt(SHIP, 1, 0, 0).setZ(0), hullAt(SHIP, 1, 0, 0.75).setZ(0)].map((p) => p.add(v3(-0.03, 0, 0))), 0.05, 0.06, v3(1, 0, 0), dark);

    // ---- the stern: a flat wall of planks with three windows gone, under a carved rail
    const high = 0.99, base = sAt(SHIP, 0, 0.24), half = (v: number) => hullAt(SHIP, 1, 0, base + (high - base) * v);
    m.of(CRAFT.WOOD, 0.07, 0.4).sheet({
      rows: 24, cols: 14, thick: 0.024, paint: old, back: dark,
      at: (u, v, o) => {
        const p = half(v);
        o.set(p.x - 0.004, p.y, p.z * (2 * u - 1));
      },
      skin: (u, v) => [u * 0.55, v * 0.4899],
      keep: (u, v) => !(v > 0.5 && v < 0.8 && [0.2, 0.5, 0.8].some((c) => Math.abs(u - c) < 0.085)),
    });
    for (const side of [1, -1]) {
      m.of(CRAFT.WOOD, 0, 0.2 + side * 0.1).beam(along(SHIP, side, 1, 0, side > 0 ? 0.3 : 0.22, 8, 0.004), 0.045, 0.032, v3(0, 1, 0), old);
      m.of(CRAFT.WOOD, 0, 0.6 + side * 0.1).beam(along(SHIP, side, 1, side > 0 ? 0.84 : 0.62, 0.99, 8, 0.004), 0.04, 0.03, v3(0, 1, 0), old);
      // the wale: a heavier strake that took the knocks
      m.of(CRAFT.WOOD, 0, 0.8 + side * 0.1).beam(along(SHIP, side, 0.62, 0.0, side > 0 ? 0.4 : 0.97, 12, 0.014), 0.034, 0.04, (u) => hullOut(SHIP, side, u * 0.4, 0.62).cross(v3(1, 0, 0)).normalize(), dark);
      if (side > 0) m.beam(along(SHIP, side, 0.62, 0.76, 0.97, 6, 0.014), 0.034, 0.04, v3(0, 1, 0.3), dark);
    }
    m.of(CRAFT.WOOD, 0, 0.15).beam([half(1).multiply(v3(1, 1, -1)), half(1)].map((p) => p.add(v3(-0.01, 0.012, 0))), 0.05, 0.036, v3(0, 1, 0), old);

    // ---- what is left of the decks: beams from side to side, and boards that end in splinters
    const deck = (y: number, t0: number, t1: number, n: number, tornAt: number) => {
      const steps = Math.round((t1 - t0) / 0.06);
      for (let i = 0; i <= steps; i++) {
        const t = t0 + ((t1 - t0) * i) / steps, p = hullAt(SHIP, 1, t, sAt(SHIP, t, y), new Vector3(), 0.03);
        m.of(CRAFT.WOOD, 0, r()).beam([v3(p.x, y - 0.03, -p.z), v3(p.x, y - 0.03, p.z)], 0.03, 0.035, v3(0, 1, 0), dark);
      }
      for (let k = 0; k < n; k++) {
        const own = r(), v = (2 * (k + 0.5)) / n - 1, tear = 0.02 + 0.09 * own;
        if (own > 0.9) continue;
        const a = tornAt < 0 ? t0 + tear : t0, b = tornAt > 0 ? t1 - tear : t1;
        m.of(CRAFT.WOOD, 0.06, own).sheet({
          rows: 5, cols: 2, thick: 0.016, paint: old, back: dark,
          at: (u, w, o) => {
            const t = a + (b - a) * (1 - u) + 0.03 * (valueNoise(w * 4, own * 30, u, 3) - 0.5) * (tornAt < 0 ? u : 1 - u), z = hullAt(SHIP, 1, t, sAt(SHIP, t, y), new Vector3(), 0.028).z;
            o.set(hullAt(SHIP, 1, t, 0.9).x, y - 0.03 * own * (tornAt < 0 ? u ** 2 : (1 - u) ** 2), z * (v + ((w - 0.5) * 1.94) / n));
          },
          skin: (u, w) => [u * (b - a) * SHIP.long, w * 0.0599],
        });
      }
    };
    deck(0.52, 0.03, 0.31, 9, 1);
    deck(0.36, 0.3, 0.5, 9, 1);
    deck(0.42, 0.72, 0.93, 9, -1);

    // ---- the mainmast, her yard hanging askew, and the sail in rags
    const foot = v3(-0.17, 0.02, 0), head = v3(-0.37, 1.53, -0.02);
    m.of(CRAFT.WOOD, 0, 0.42).rod(foot, head, (u) => 0.043 - 0.017 * u, 11, old, 8);
    m.of(CRAFT.IRON, 0, 0.3);
    for (const u of [0.3, 0.62, 0.9]) m.turned(foot.clone().lerp(head, u), head.clone().sub(foot).normalize(), [[0, 0.03], [0.001, 0.045 - 0.017 * u], [0.024, 0.045 - 0.017 * u], [0.025, 0.03]], 11, IRON);
    const hang = foot.clone().lerp(head, 0.86).add(v3(0.035, 0, 0.02)), brace = 0.95, arm = v3(Math.sin(brace), -0.13, -Math.cos(brace)).multiplyScalar(-1);
    const ya = hang.clone().addScaledVector(arm, -0.47), yb = hang.clone().addScaledVector(arm, 0.43);
    m.of(CRAFT.WOOD, 0, 0.9).rod(ya, yb, (u) => 0.012 + 0.012 * Math.sin(Math.PI * u), 8, old, 8);
    const across = yb.clone().sub(ya), belly = v3(across.z, 0, -across.x).normalize().multiplyScalar(-1);
    if (belly.z < 0) belly.negate();
    // six cloths sewn side by side: the seams have opened from the foot up, and each has rotted off at its own height
    const long = 0.7, CLOTHS = 6, cloth = (_u: number, _v: number, p: Vector3, o: Color) => {
      blend(0x7c7252, SAIL, 0.3 + 1.1 * (valueNoise(p.x * 4, p.y * 4, p.z * 4, 5) - 0.1), 1, o);
      tint(o, 0x4c5630, 0.6 * smooth(0.5, 0.8, valueNoise(p.x * 6, p.y * 3, p.z * 6, 8) + 0.2 * smooth(0.8, 0.5, p.y)));
    };
    const LEFT = [0.97, 0.62, 0.86, 0.4, 0.74, 1], open = (k: number, u: number) =>
      // how far the seam before cloth k gapes: a split that widens downward, or a hole part of the way down
      k === 0 || k === CLOTHS ? 0.012 * Math.sin(u * 13 + k) * u : 0.03 * smooth([0, 0.5, 0.35, 0.2, 0.62, 0.3][k], 1, u) + (k === 2 || k === 4 ? 0.028 * Math.max(0, 1 - ((u - 0.36 - 0.04 * k) / 0.1) ** 2) : 0);
    for (let k = 0; k < CLOTHS; k++) {
      const end = (v: number) => LEFT[k] + 0.16 * (valueNoise(v * 5.7, k * 3.1, 1.7, 4) - 0.6) + 0.1 * (valueNoise(v * 14, k * 5.3, 2.9, 7) - 0.5);
      m.of(CRAFT.CLOTH, 0, 0.13 * k).sheet({
        rows: 14, cols: 9, thick: 0.007, paint: cloth,
        at: (u0, v0, o) => {
          const u = u0 * end(v0), a = k / CLOTHS + open(k, u), c = (k + 1) / CLOTHS - open(k + 1, u) * (k + 1 === CLOTHS ? -1 : 1), v = a + (c - a) * v0;
          const down = u * long * (1 - 0.1 * Math.sin(v * 9)), full = Math.sin(Math.PI * Math.min(1, u * 0.9)) * Math.sin(Math.PI * (0.1 + 0.8 * v));
          o.copy(ya).addScaledVector(across, 0.06 + 0.88 * v + 0.05 * (0.5 - v) * u).addScaledVector(belly, 0.13 * full + 0.02 * Math.sin(v * 23) * u + 0.012 + (k % 2 ? 0.03 : -0.01) * smooth(0.4, 1, u));
          o.y -= down + 0.02;
        },
        skin: (u0, v0) => [u0 * end(v0) * long, ((k + v0) / CLOTHS) * across.length()],
      });
    }
    m.of(CRAFT.ROPE, 0, 0.2);
    for (let i = 0; i < 9; i++) {
      // the lashings that hold it to the yard
      const c = ya.clone().addScaledVector(across, 0.08 + 0.105 * i);
      m.tube(Array.from({ length: 8 }, (_, k) => c.clone().add(v3(0, Math.sin((k / 7) * 6.283) * 0.027 - 0.004, 0)).addScaledVector(belly, Math.cos((k / 7) * 6.283) * 0.027)), 0.004, 4, ROPE);
    }
    // ---- a snapped foremast, a bowsprit without its end, and a few lines still fast
    const snapped = (a: Vector3, c: Vector3, r0: number, r1: number, own: number) => {
      const way = c.clone().sub(a).normalize(), side = new Vector3().crossVectors(way, v3(0, 0, 1)).normalize(), other = new Vector3().crossVectors(way, side);
      m.of(CRAFT.WOOD, 0, own).rod(a, c, (u) => r0 + (r1 - r0) * u, 10, old, 5);
      // long splinters stand up where it parted
      for (let i = 0; i < 9; i++) {
        const g = i * 2.4, q = r1 * (0.25 + 0.6 * ((i * 0.37) % 1)), p = c.clone().addScaledVector(side, Math.cos(g) * q).addScaledVector(other, Math.sin(g) * q), tall = 0.03 + 0.1 * valueNoise(i * 3.3, own * 9, 1, 3) * (Math.cos(g) > -0.3 ? 1 : 0.35);
        m.tube([p.clone().addScaledVector(way, -0.03), p.clone().addScaledVector(way, tall * 0.5), p.clone().addScaledVector(way, tall).addScaledVector(side, 0.006)], (u) => 0.0125 * (1 - u * 0.92), 5, old);
      }
    };
    snapped(v3(0.55, 0.05, 0), v3(0.565, 0.74, 0), 0.039, 0.034, 0.12);
    snapped(v3(0.86, 0.56, 0), v3(1.27, 0.765, 0), 0.036, 0.027, 0.62);
    m.of(CRAFT.ROPE, 0, 0.6);
    const top = foot.clone().lerp(head, 0.93);
    for (const [side, t, sag] of [[1, 0.27, 0.02], [1, 0.33, 0.05], [-1, 0.3, 0.02], [-1, 0.36, 0.03], [-1, 0.42, 0.02]] as const) m.tube(slack(hullAt(SHIP, side, t, 1), top, sag, 8), 0.0065, 5, ROPE);
    m.tube(slack(top, v3(1.24, 0.755, 0), 0.2, 14), 0.0065, 5, ROPE);
    // the rudder, off its upper pin
    m.of(CRAFT.WOOD, 0.05, 0.85).sheet({ rows: 1, cols: 1, thick: 0.03, paint: dark, at: (u, v, o) => o.set(-1.15 - 0.13 * u, -0.02 + 0.44 * v, 0.02 + 0.07 * v * u), skin: (u, v) => [v * 0.44, u * 0.13] });
  });

  // ---- strewn about her: a gun, a few planks, a cask
  const gun = v3(0.36, 0.075, 0.56), aim = v3(0.93, 0.1, 0.35).normalize();
  m.of(CRAFT.IRON, -0.04, 0.5).turned(gun, aim, [[-0.028, 0.004], [-0.024, 0.014], [-0.008, 0.014], [0, 0.03], [0.004, 0.043], [0.02, 0.043], [0.024, 0.038], [0.12, 0.035], [0.124, 0.039], [0.138, 0.039], [0.142, 0.033], [0.27, 0.026], [0.276, 0.033], [0.296, 0.033], [0.3, 0.026], [0.3005, 0.015], [0.26, 0.014]], 13, IRON);
  for (const [x, z, a, tip, len] of [[-0.1, 0.52, 0.5, 0.03, 0.36], [0.78, 0.5, -0.4, 0.1, 0.3], [-0.62, 0.62, 0.15, -0.02, 0.28]] as const) {
    const d = v3(Math.cos(a) * len, tip, Math.sin(a) * len);
    m.of(CRAFT.HULL, 0.07, a + 0.5).sheet({ rows: 4, cols: 3, thick: 0.02, paint: old, at: (u, v, o) => o.set(x, 0.055, z).addScaledVector(d, u + (u > 0.9 ? 0.14 * (valueNoise(v * 5, a, 1, 2) - 0.5) : 0)).add(v3(Math.sin(a) * 0.07 * (v - 0.5), 0, -Math.cos(a) * 0.07 * (v - 0.5))), skin: (u, v) => [u * len, v * 0.0699] });
  }
  return m.build();
}
