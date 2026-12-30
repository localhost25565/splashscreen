// Pirate Ship: a wooden ship model, painted and a little chipped: a planked hull with a teal band and white upper works, gun
// ports, turned rails, a stern gallery with a lantern, a carved sheep's head with ridged horns for a figurehead, a pale green
// mainsail with a skull and crossbones, a red-and-yellow striped lateen sail behind it, crow's nests, black flags, shrouds with
// ratlines and an anchor at the bow. About 23 cm long and 21 cm high.
import { type BufferGeometry, Color, Matrix4, Vector3 } from "three";
import { valueNoise } from "#models/critters/kit";
import { ball, blend, carve, cut, join, smooth, TAU, v3 } from "#models/reef/kit";
import { CRAFT, CraftMesher } from "./craft";
import { along, hullAt, hullOut, type Lines, sAt, slack } from "./hull";

const SHIP: Lines = { long: 1.86, half: 0.33, keel: 0, stern: 0.7, rail: (t) => 0.47 + 0.25 * smooth(0.36, 0.22, t) + 0.05 * smooth(0.25, 0, t) + 0.13 * smooth(0.55, 1, t) };
const WHITE = 0xe9e3d3, TEAL = 0x3f8c93, TAR = 0x55351f, DECK = 0xa57b4c, SPAR = 0x8b6238, GILT = 0xb98a35, BLACK = 0x17151a, IRON = 0x26262a, ROPE = 0x8d7a56, LINE = 0x2e261c;
const UP = v3(0, 1, 0), _h = new Color();
const MAIN = 0.12, MIZZEN = -0.53; // where the masts stand

/** a carved sheep's head, facing +x, its throat at the origin */
function sheep(m: CraftMesher) {
  const face = (x: number, y: number, z0: number) => {
    const z = Math.abs(z0);
    let k = ball(x, y, z, 0.02, 0.17, 0, 0.125, 0.115, 0.098); // the skull
    k = join(k, ball(x, y, z, 0.125, 0.125, 0, 0.1, 0.07, 0.062), 0.05); // the long nose
    k = join(k, ball(x, y, z, 0.195, 0.1, 0, 0.045, 0.05, 0.05), 0.03);
    k = join(k, ball(x, y, z, 0.1, 0.075, 0, 0.09, 0.034, 0.042), 0.02); // the jaw
    k = join(k, ball(x, y, z, 0.075, 0.2, 0.066, 0.04, 0.02, 0.026), 0.02); // brows
    k = cut(k, ball(x, y, z, 0.226, 0.118, 0.022, 0.018, 0.0085, 0.009), 0.006); // nostrils
    k = cut(k, Math.max(Math.abs(y - 0.082 - 0.25 * Math.max(0, 0.15 - x)) - 0.0045, 0.085 - x), 0.008); // the mouth
    // neck and chest, swelling back into the stem
    k = join(k, ball(x, y, z, -0.055, 0.06, 0, 0.1, 0.15, 0.088), 0.05);
    k = join(k, ball(x, y, z, -0.12, -0.07, 0, 0.11, 0.13, 0.08), 0.05);
    return k;
  };
  // tight curls of wool on the poll, the neck and the chest
  const curls = (x: number, y: number, z: number) => {
    const wool = Math.max(smooth(0.065, 0.0, x) * smooth(0.0, 0.05, Math.abs(z) + smooth(0.02, -0.03, x)), smooth(0.195, 0.235, y) * smooth(0.1, 0.05, x));
    if (wool <= 0) return 0;
    const u = Math.atan2(y - 0.05, x + 0.06) * 0.13, v = z, h = 0.05, row = Math.floor(u / h), a = u / h - row - 0.5, c = v / h + 0.5 * (row & 1), b = c - Math.floor(c) - 0.5, d = Math.hypot(a, b);
    return wool * 0.017 * Math.sqrt(Math.max(0, 1 - d * d * 3));
  };
  const s = carve((x, y, z) => { const k = face(x, y, z); return Math.abs(k) > 0.06 ? k : k - curls(x, y, z); }, face, v3(-0.28, -0.24, -0.15), v3(0.28, 0.33, 0.15), 0.0118);
  m.solid(s, CRAFT.PAINT, (p, _n, open, o) => {
    blend(0xb9ac93, WHITE, 0.3 + open, 1, o);
    o.lerp(_h.setHex(0xc58f86), 0.5 * smooth(0.19, 0.225, p.x)); // a rosy nose
  }, (p) => [p.x, p.y + 0.3, -1]);
  for (const side of [1, -1]) {
    const eye = v3(0.082, 0.172, side * 0.078);
    m.of(CRAFT.GEM, 0, 0.1).ball(eye, v3(0.021, 0.024, 0.016), 14, 10, 0x0a0808);
    // ears, held out and a little down in front of the horns: leaf-shaped, cupped, pink inside
    m.of(CRAFT.PAINT, -1, 0.7).sheet({ rows: 12, cols: 8, thick: (u, v) => 0.012 * (1 - 0.6 * (2 * v - 1) ** 2) * (1 - 0.5 * u), paint: side > 0 ? WHITE : 0xdcaea3, back: side > 0 ? 0xdcaea3 : WHITE, skin: (u, v) => [u * 0.1, v * 0.05],
      at: (u, v, o) => {
        const q = 2 * v - 1, half = 0.031 * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * u)) ** 0.8;
        o.set(0.048 - 0.02 * u + 0.016 * (1 - q * q) * -1 + 0.012, 0.142 - 0.035 * u - 0.05 * u * u + q * half, side * (0.07 + 0.13 * u));
      } });
    // the horns: a full turn and a half, tapering, ridged across
    const N = 78, coil = (u: number) => {
      const a = 1.9 + u * 7.6, q = 0.082 * (1 - 0.62 * u);
      return v3(-0.052 + Math.cos(a) * q, 0.18 + Math.sin(a) * q, side * (0.085 + 0.012 * Math.sin(u * 3) + 0.075 * u));
    };
    m.of(CRAFT.WOOD, 0, 0.4).tube(Array.from({ length: N + 1 }, (_, i) => coil(i / N)), (u) => (0.037 * (1 - u) ** 0.8 + 0.006) * (1 + 0.075 * Math.sin(u * 100)), 11, (u, _v, _p, o) => blend(0x6b4a2c, 0xb99a6c, 0.2 + 0.7 * u, 0.82 + 0.18 * Math.sin(u * 100), o));
  }
}

export function pirateShip(): BufferGeometry {
  const m = new CraftMesher();
  m.moved(new Matrix4().makeRotationY(-0.4).multiply(new Matrix4().makeTranslation(-0.06, -0.045, 0)), () => {
    // ---- the hull: tarred below, a teal band, white above, a molding along each join
    const bands: [number, number, number, number, number][] = [[0, 0.63, CRAFT.HULL, TAR, 10], [0.63, 0.76, CRAFT.PAINT, TEAL, 2], [0.76, 1, CRAFT.PAINT, WHITE, 4]];
    for (const side of [1, -1]) {
      for (const [s0, s1, kind, hex, boards] of bands) {
        const w = 0.046;
        m.of(kind, w, 0.2 + side * 0.1 + s0).sheet({
          rows: 44, cols: Math.max(2, Math.round((s1 - s0) * 16)), thick: 0.024, paint: hex, back: 0x5e4227,
          at: (u, v, o) => hullAt(SHIP, side, side > 0 ? u : 1 - u, s0 + (s1 - s0) * v, o),
          skin: (u, v) => [u * SHIP.long, v * boards * w * 0.9999],
        });
      }
      for (const [s, hex, r] of [[0.63, GILT, 0.011], [0.76, GILT, 0.011], [0.89, SPAR, 0.008]] as const) m.of(CRAFT.WOOD, 0, s).tube(along(SHIP, side, s, 0, 0.995, 34, 0.014), r, 6, hex);
      m.of(CRAFT.WOOD, 0, 0.3).beam(along(SHIP, side, 1, 0, 0.995, 34, 0), 0.048, 0.02, UP, SPAR);

      // ---- the open rail: turned posts and a cap
      const rail = along(SHIP, side, 1, 0.03, 0.93, 30, 0).map((p) => p.add(v3(0, 0.082, 0)));
      m.of(CRAFT.PAINT, 0, 0.6).beam(rail, 0.03, 0.017, UP, WHITE);
      for (let i = 0; i <= 30; i += 1) {
        const p = hullAt(SHIP, side, 0.03 + 0.03 * i, 1);
        m.of(CRAFT.PAINT, 0, i * 0.13).turned(p, UP, [[0.004, 0.006], [0.02, 0.0075], [0.036, 0.0115], [0.055, 0.006], [0.078, 0.0075]], 6, WHITE);
      }

      // ---- four gun ports a side: a red lid propped up on its hinge, a muzzle looking out
      for (let i = 0; i < 4; i++) {
        const t = 0.36 + 0.105 * i, s = 0.825, p = hullAt(SHIP, side, t, s), out = hullOut(SHIP, side, t, s), x = v3(1, 0, 0).addScaledVector(out, -out.x).normalize(), y = new Vector3().crossVectors(out, x).normalize();
        if (y.y < 0) y.negate();
        const at = (a: number, b: number, c: number) => p.clone().addScaledVector(x, a).addScaledVector(y, b).addScaledVector(out, c + 0.012);
        m.of(CRAFT.WOOD, 0, 0.5).beam([at(-0.036, 0, 0.0025), at(0.036, 0, 0.0025)], 0.066, 0.006, out, 0x0d0a09);
        for (const e of [-1, 1]) {
          m.of(CRAFT.WOOD, 0, 0.2).beam([at(-0.043, e * 0.036, 0.004), at(0.043, e * 0.036, 0.004)], 0.011, 0.012, out, GILT);
          m.beam([at(e * 0.04, -0.036, 0.004), at(e * 0.04, 0.036, 0.004)], 0.011, 0.012, out, GILT);
        }
        m.of(CRAFT.PAINT, 0, 0.1 * i).beam([at(-0.036, 0.062, 0.034), at(0.036, 0.062, 0.034)], 0.068, 0.009, y.clone().multiplyScalar(0.75).addScaledVector(out, -0.6).normalize(), 0x9c2a22);
        m.of(CRAFT.IRON, -0.2, 0.3).turned(at(0, -0.006, -0.02), out, [[0, 0.016], [0.066, 0.0145], [0.07, 0.019], [0.082, 0.019], [0.084, 0.012], [0.07, 0.0105]], 10, IRON);
      }
      // ---- carved scrolls at the bow and the quarter
      for (const [t, s, r, turn] of [[0.885, 0.87, 0.042, 1], [0.13, 0.9, 0.05, -1]] as const) {
        const p = hullAt(SHIP, side, t, s), out = hullOut(SHIP, side, t, s), x = v3(1, 0, 0).addScaledVector(out, -out.x).normalize();
        m.of(CRAFT.GOLD, 0, 0.4).tube(Array.from({ length: 40 }, (_, i) => {
          const u = i / 39, a = turn * (0.4 + u * 9.5), q = r * (1 - 0.86 * u);
          return p.clone().addScaledVector(x, Math.cos(a) * q).add(v3(0, Math.sin(a) * q, 0)).addScaledVector(out, 0.017 + 0.006 * u);
        }), (u) => 0.0095 * (1 - 0.55 * u), 7, 0xc79a3e);
      }
    }
    // the backbone: keel, stem and sternpost
    m.of(CRAFT.WOOD, 0, 0.3).beam([v3(-0.86, -0.02, 0), v3(0, -0.024, 0), v3(0.6, -0.02, 0)], 0.045, 0.06, UP, 0x452b19);
    m.of(CRAFT.WOOD, 0, 0.5).beam(Array.from({ length: 11 }, (_, i) => hullAt(SHIP, 1, 1, (i / 10) * 0.98).setZ(0).add(v3(0.012, 0, 0))), 0.042, 0.06, v3(1, 0.3, 0), 0x5d3c22);

    // ---- the stern: a gallery of five lights over a planked transom, gilt frames, a lantern above
    const low = 0.5, half = (v: number, o = new Vector3()) => hullAt(SHIP, 1, 0, low + (1 - low) * v, o);
    m.of(CRAFT.PAINT, 0.05, 0.4).sheet({ rows: 8, cols: 14, thick: 0.024, paint: (_u, v, _p, o) => o.setHex(v > 0.5 ? WHITE : TAR), back: 0x5e4227, at: (u, v, o) => { half(v, o); o.z *= 2 * u - 1; o.x -= 0.004; }, skin: (u, v) => [u * 0.46, v * 0.4] });
    const wall = (z: number, v: number, lift: number) => { const p = half(v); return v3(p.x - 0.016 - lift, p.y, z * p.z); };
    for (let i = 0; i < 5; i++) {
      const z = -0.68 + 0.34 * i, lean = wall(0, 0.85, 0).sub(wall(0, 0.65, 0)).normalize(), back = v3(-lean.y, lean.x, 0);
      m.of(CRAFT.GEM, 0, 0.2 * i).beam([wall(z, 0.655, 0.002), wall(z, 0.845, 0.002)], 0.056, 0.006, back, 0x17323a);
      m.of(CRAFT.GOLD, 0, 0.3);
      for (const e of [-1, 1]) m.beam([wall(z, 0.64, 0.004), wall(z, 0.86, 0.004)].map((p) => p.add(v3(0, 0, e * 0.031))), 0.009, 0.012, back, 0xb58b3c);
      for (const v of [0.645, 0.75, 0.855]) m.beam([wall(z, v, 0.005).add(v3(0, 0, -0.032)), wall(z, v, 0.005).add(v3(0, 0, 0.032))], v === 0.75 ? 0.005 : 0.01, 0.012, back, 0xb58b3c);
      m.beam([wall(z, 0.655, 0.004), wall(z, 0.845, 0.004)], 0.004, 0.009, back, 0xb58b3c);
    }
    for (const e of [-1, 1]) m.of(CRAFT.WOOD, 0, 0.5 + e * 0.2).beam(Array.from({ length: 7 }, (_, i) => half(i / 6).multiply(v3(1, 1, e)).add(v3(-0.008, 0, 0))), 0.034, 0.03, v3(-1, 0, 0), SPAR);
    for (const v of [0.5, 0.94]) m.of(CRAFT.WOOD, 0, v).beam([wall(-1.04, v, 0.004), wall(1.04, v, 0.004)], 0.022, 0.026, v3(-1, 0, 0), GILT);
    m.of(CRAFT.WOOD, 0, 0.9).beam([hullAt(SHIP, 1, 0, 1), hullAt(SHIP, -1, 0, 1)], 0.05, 0.022, UP, SPAR);
    const aft = hullAt(SHIP, 1, 0.03, 1).add(v3(0, 0.082, 0));
    m.of(CRAFT.PAINT, 0, 0.1).beam([aft.clone(), aft.clone().multiply(v3(1, 1, -1))], 0.03, 0.017, UP, WHITE);
    for (let i = 1; i < 8; i++) m.turned(aft.clone().multiply(v3(1, 1, 1 - i / 4)).add(v3(0, -0.082, 0)), UP, [[0.004, 0.006], [0.02, 0.0075], [0.036, 0.0115], [0.055, 0.006], [0.078, 0.0075]], 6, WHITE);
    const lamp = v3(-0.99, 0.83, 0);
    m.of(CRAFT.IRON, -0.2, 0.2).tube([v3(-0.9, 0.79, 0), v3(-0.95, 0.785, 0), lamp.clone()], 0.0065, 6, IRON);
    m.of(CRAFT.GEM, 0, 0.6).turned(lamp, UP, [[0.012, 0.018], [0.05, 0.026], [0.056, 0.024]], 8, 0xd8a03a);
    m.of(CRAFT.GOLD, 0, 0.7).turned(lamp, UP, [[-0.004, 0.008], [0.004, 0.02], [0.012, 0.021], [0.013, 0.014]], 8, 0xb58b3c);
    m.turned(lamp, UP, [[0.054, 0.022], [0.056, 0.031], [0.074, 0.016], [0.082, 0.006], [0.094, 0.0075], [0.1, 0.002]], 8, 0xb58b3c);
    // the rudder
    m.of(CRAFT.WOOD, 0.05, 0.85).sheet({ rows: 4, cols: 1, thick: 0.024, paint: 0x4a2f1c, at: (u, v, o) => o.set(-0.885 - 0.045 * v - 0.05 * (1 - u) * v - 0.035 * u, -0.03 + 0.42 * u, 0), skin: (u, v) => [u * 0.42, v * 0.1] });

    // ---- the decks, with a bulkhead, a door and steps between them
    const deck = (y: number, t0: number, t1: number, n: number, own: number) => m.of(CRAFT.HULL, 0.032, own).sheet({
      rows: 16, cols: 8, thick: 0.014, paint: DECK, back: 0x5e4227,
      at: (u, v, o) => { const t = t0 + (t1 - t0) * (1 - u), s = sAt(SHIP, t, y); hullAt(SHIP, 1, t, s, o); o.z *= (2 * v - 1) * 0.985; },
      skin: (u, v) => [u * (t1 - t0) * SHIP.long, v * n * 0.032 * 0.9999],
    });
    deck(0.41, 0.2, 0.985, 18, 0.3);
    deck(0.655, 0.0, 0.3, 14, 0.7);
    const front = hullAt(SHIP, 1, 0.3, 0.8).x, w = hullAt(SHIP, 1, 0.3, sAt(SHIP, 0.3, 0.55)).z;
    m.board(v3(front, 0.4, w), v3(0, 0, -2 * w), v3(0, 0.255, 0), 0.02, 5, CRAFT.PAINT, WHITE, 0.4);
    m.of(CRAFT.WOOD, 0, 0.5).beam([v3(front + 0.012, 0.655, -w * 0.99), v3(front + 0.012, 0.655, w * 0.99)], 0.05, 0.02, UP, SPAR);
    m.board(v3(front + 0.013, 0.415, 0.04), v3(0, 0.17, 0), v3(0, 0, -0.08), 0.01, 4, CRAFT.WOOD, 0x6e4526, 0.3);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) m.of(CRAFT.WOOD, 0, i * 0.2).beam([v3(front + 0.125 - 0.02 * i, 0.44 + 0.036 * i, s * 0.1), v3(front + 0.125 - 0.02 * i, 0.44 + 0.036 * i, s * 0.18)], 0.03, 0.012, UP, DECK);
    // a hatch with its grating, and two casks lashed by the mast
    m.of(CRAFT.WOOD, 0, 0.2);
    for (let i = 0; i < 6; i++) {
      m.beam([v3(0.32 + 0.034 * i, 0.43, -0.09), v3(0.32 + 0.034 * i, 0.43, 0.09)], 0.012, 0.02, UP, 0x6e4a2a);
      m.beam([v3(0.31, 0.433, -0.085 + 0.034 * i), v3(0.5, 0.433, -0.085 + 0.034 * i)], 0.012, 0.018, UP, 0x7c5531);
    }
    for (const [x, z] of [[-0.08, 0.12], [-0.12, -0.13], [0.02, -0.14]] as const) {
      const p = v3(x, 0.416, z);
      m.of(CRAFT.WOOD, (0.045 * TAU) / 13, x + 0.5).turned(p, UP, [[0, 0.036], [0.025, 0.043], [0.05, 0.045], [0.075, 0.043], [0.1, 0.036]], 14, 0x7d5230);
      for (const h of [0.018, 0.075]) m.of(CRAFT.IRON, 0, 0.3).turned(p, UP, [[h, 0.04], [h + 0.001, 0.0445], [h + 0.011, 0.0452], [h + 0.012, 0.04]], 14, IRON);
    }

    // ---- masts, crow's nests and flags
    const mast = (x: number, top: number, r: number, nest: number, own: number) => {
      m.of(CRAFT.WOOD, 0, own).rod(v3(x, 0.38, 0), v3(x, top, 0), (u) => r * (1 - 0.5 * u), 12, SPAR, 8);
      m.of(CRAFT.IRON, 0, own);
      for (const h of [0.62, 0.85, nest - 0.05]) m.turned(v3(x, h, 0), UP, [[0, r * 0.8], [0.001, r * 1.02], [0.018, r * 1.02], [0.019, r * 0.8]], 12, IRON);
      // the nest: a tub of staves on a ring of knees, hooped in iron
      m.of(CRAFT.WOOD, (0.092 * TAU) / 20, own + 0.2).tube([[0, 0.02], [0.001, 0.07], [0.085, 0.092], [0.086, 0.083], [0.012, 0.062], [0.011, 0.02]].map(([h]) => v3(x, nest + h, 0)), (u) => [0.02, 0.07, 0.092, 0.083, 0.062, 0.02][Math.round(u * 5)], 22, 0x8f6538);
      for (const [h, q] of [[0.014, 0.0745], [0.066, 0.0885]] as const) m.of(CRAFT.IRON, 0, 0.1).turned(v3(x, nest + h, 0), UP, [[0, q - 0.006], [0.0005, q], [0.012, q + 0.0025], [0.0125, q - 0.004]], 22, IRON);
      m.of(CRAFT.WOOD, 0, own + 0.4).tube(Array.from({ length: 25 }, (_, i) => v3(x + Math.cos((i / 24) * TAU) * 0.0885, nest + 0.088, Math.sin((i / 24) * TAU) * 0.0885)), 0.0085, 7, 0xa37a48);
      m.of(CRAFT.GOLD, 0, 0.4).ball(v3(x, top + 0.008, 0), 0.016, 10, 8, 0xc79a3e);
      const long = 0.24, high = 0.125;
      m.of(CRAFT.SKULL, 0.052, own).sheet({
        rows: 14, cols: 6, thick: 0.006, paint: BLACK,
        // (streaming aft and toward the viewer, in two slow waves)
        at: (u, v, o) => o.set(x + 0.008 - u * long * 0.9, top - 0.012 - high * (1 - v) * (1 - 0.12 * u) - 0.035 * u * u, 0.03 * Math.sin(u * 7) * u ** 0.6 + 0.09 * u),
        skin: (u, v) => [((v - 0.5) * high) / 0.052, ((0.42 - u) * long) / 0.052],
      });
    };
    mast(MAIN, 2.06, 0.034, 1.72, 0.2);
    mast(MIZZEN, 1.66, 0.027, 1.36, 0.6);

    // ---- the mainsail, braced round so that it draws (and shows its skull)
    const brace = 0.72, yard = v3(Math.sin(brace), 0, -Math.cos(brace)), way = v3(Math.cos(brace), 0, Math.sin(brace)), hold = v3(MAIN, 0, 0).addScaledVector(way, 0.05);
    const at = (a: number, y: number, f: number) => hold.clone().addScaledVector(yard, a).addScaledVector(way, f).setY(y);
    const TOP = 1.6, FOOT = 0.79, WIDE = 0.5, unit = 0.285;
    m.of(CRAFT.WOOD, 0, 0.35).rod(at(-WIDE - 0.07, TOP + 0.02, 0), at(WIDE + 0.07, TOP + 0.02, 0), (u) => 0.011 + 0.01 * Math.sin(Math.PI * u), 9, SPAR, 10);
    m.rod(at(-WIDE - 0.05, FOOT - 0.02, 0), at(WIDE + 0.05, FOOT - 0.02, 0), (u) => 0.009 + 0.007 * Math.sin(Math.PI * u), 9, SPAR, 10);
    for (const e of [-1, 1]) m.of(CRAFT.GOLD, 0, 0.2).ball(at(e * (WIDE + 0.075), TOP + 0.02, 0), 0.0155, 9, 7, 0xc79a3e);
    m.of(CRAFT.SKULL, unit, 0.3).sheet({
      rows: 20, cols: 22, thick: 0.007,
      paint: (_u, _v, p, o) => blend(0x9fb06a, 0xc9d59a, 0.2 + 0.9 * valueNoise(p.x * 3, p.y * 3, p.z * 3, 5), 1, o),
      at: (u, v, o) => {
        const q = 2 * v - 1, h = 1 - u, full = Math.sin(Math.PI * Math.min(1, 0.06 + h * 0.9)) ** 0.8 * (1 - 0.75 * q * q);
        o.copy(at(q * WIDE * (0.96 + 0.05 * u - 0.045 * Math.sin(Math.PI * h)), FOOT + (TOP - FOOT) * h + 0.05 * (1 - q * q) * u, 0.155 * full + 0.012));
      },
      skin: (u, v) => [((1 - u - 0.47) * (TOP - FOOT)) / unit, ((2 * v - 1) * WIDE) / unit],
    });
    m.of(CRAFT.ROPE, 0, 0.4);
    for (let i = 0; i < 13; i++) {
      const c = at((-1 + (i / 12) * 2) * WIDE * 0.94, TOP + 0.017, 0);
      m.tube(Array.from({ length: 8 }, (_, k) => c.clone().add(v3(0, Math.cos((k / 7) * TAU) * 0.024, 0)).addScaledVector(way, Math.sin((k / 7) * TAU) * 0.024)), 0.0035, 4, ROPE);
    }

    // ---- the lateen sail on the mizzen, in red and yellow stripes
    const low_ = v3(MIZZEN + 0.3, 0.82, 0.06), peak = v3(MIZZEN - 0.36, 1.52, 0.2), clew = v3(MIZZEN - 0.44, 0.86, 0.22), n = 9;
    m.of(CRAFT.WOOD, 0, 0.75).rod(low_.clone().lerp(peak, -0.06), low_.clone().lerp(peak, 1.05), (u) => 0.009 + 0.008 * Math.sin(Math.PI * u), 8, SPAR, 10);
    for (let i = 0; i < n; i++) m.of(CRAFT.CLOTH, 0, i * 0.11).sheet({
      rows: 12, cols: 2, thick: 0.007, paint: i % 2 ? 0xd9a437 : 0xa32a22,
      at: (u, v, o) => {
        const a = (i + v) / n, h = low_.clone().lerp(peak, a), f = low_.clone().lerp(clew, a);
        o.copy(h).lerp(f, u).add(v3(0, -0.012, 0.075 * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, a * 0.95 + 0.03))));
      },
      skin: (u, v) => [u * 0.6, ((i + v) * 0.6) / n],
    });

    // ---- standing rigging: shrouds with ratlines from the rail to the nests, stays fore and aft
    for (const [x, nest, spread, count] of [[MAIN, 1.72, 0.105, 5], [MIZZEN, 1.36, 0.075, 4]] as const) for (const side of [1, -1]) {
      const foot = (i: number) => { const t = (x - 0.06 + (i - (count - 1) / 2) * spread * 0.62) / SHIP.long + 0.5; return hullAt(SHIP, side, t, 1).add(v3(0, 0.012, side * 0.02)); };
      const head = (i: number) => v3(x + (i - (count - 1) / 2) * 0.012, nest - 0.012, side * 0.03);
      m.of(CRAFT.ROPE, 0, 0.5);
      for (let i = 0; i < count; i++) m.rod(foot(i), head(i), 0.0052, 5, LINE);
      for (let k = 1; k < 13; k++) {
        const f = k / 14;
        m.rod(foot(0).lerp(head(0), f), foot(count - 1).lerp(head(count - 1), f), 0.0032, 4, LINE);
      }
    }
    const stem = v3(0.86, 0.66, 0);
    m.of(CRAFT.ROPE, 0, 0.2);
    m.tube(slack(v3(MAIN, 1.68, 0), stem, 0.012, 8), 0.0052, 5, LINE);
    m.tube(slack(v3(MIZZEN, 1.34, 0), v3(MAIN, 0.72, 0), 0.01, 6), 0.0045, 5, LINE);
    m.tube(slack(v3(MAIN, 1.7, 0), v3(MIZZEN, 1.36, 0), 0.02, 6), 0.0045, 5, LINE);
    for (const e of [-1, 1]) {
      m.rod(at(e * WIDE, TOP + 0.03, 0), v3(MAIN, 1.7, 0), 0.0045, 5, LINE);
      m.tube(slack(at(e * WIDE, FOOT - 0.02, 0), hullAt(SHIP, e > 0 ? -1 : 1, e > 0 ? 0.72 : 0.42, 1).add(v3(0, 0.08, 0)), 0.015, 5), 0.0042, 5, LINE);
    }

    // ---- the figurehead, carved in one with the top of the stem
    m.moved(new Matrix4().makeTranslation(1.02, 0.575, 0).multiply(new Matrix4().makeScale(1.18, 1.18, 1.18)), () => sheep(m));

    // ---- an anchor hung at each bow, its cable up through the hawse hole
    for (const side of [1, -1]) {
      const top = hullAt(SHIP, side, 0.8, 0.94).addScaledVector(hullOut(SHIP, side, 0.8, 0.94), 0.045), g = (a: number, y: number, f = 0) => v3(top.x + a, top.y + y, top.z + side * (0.02 + f));
      m.of(CRAFT.IRON, -0.05, 0.4).tube([g(0, 0), g(0, -0.24)], (u) => 0.0115 + 0.004 * u, 8, IRON);
      m.tube(Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (1.12 + 0.76 * (i / 14)); return g(Math.cos(a) * 0.112, -0.135 + Math.sin(a) * 0.112); }), (u) => 0.013 - 0.006 * Math.abs(2 * u - 1), 8, IRON);
      for (const e of [-1, 1]) m.sheet({ rows: 4, cols: 2, thick: 0.009, paint: IRON, at: (u, v, o) => o.copy(g(e * (0.084 + 0.024 * u), -0.2 + 0.062 * u, (v - 0.5) * 0.058 * (1 - u) + 0)) });
      m.tube(Array.from({ length: 13 }, (_, i) => g(Math.cos((i / 12) * TAU) * 0.021, 0.024 + Math.sin((i / 12) * TAU) * 0.021)), 0.0055, 6, IRON);
      m.of(CRAFT.WOOD, 0, 0.7).beam([g(0, -0.022, -0.075), g(0, -0.022, 0), g(0, -0.022, 0.075)], 0.02, (u) => 0.013 + 0.012 * Math.sin(Math.PI * u), UP, 0x5b3b22);
      m.of(CRAFT.ROPE, 0, 0.8).tube([g(0, 0.044), g(0.01, 0.075, -0.012), hullAt(SHIP, side, 0.83, 0.96)], 0.0085, 6, ROPE);
    }
  });
  return m.build();
}
