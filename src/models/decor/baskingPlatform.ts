// Basking Platform: a turtle ramp that hangs on the left or right end glass from suction cups, like the ones sold for
// pet turtles. A long flat turf deck juts out from the glass just under the water line (a turtle on it is about half
// out of the water) and a shorter turf ramp slopes gently down from its far end into the water. The turf is real tufts of
// plastic grass on a dark mat, on a clear acrylic plate held up by two clear gussets.
// The model's origin is on the glass at the water line: +x runs out into the tank, z along the glass. The right-hand
// glass turns it half a turn. Its height follows the tank only through the ramp's depth.
import { type BufferGeometry, Color, Matrix4, Vector3 } from "three";
import { rng } from "#models/geo";
import { ACRYLIC, BLACK, GEAR, GearMesher, STEEL, TAU, v3 } from "#models/gear/kit";

/** how far the deck's top sits under the water line (a turtle's shell is ~0.33 tall: most of it stays out) */
export const DECK_DROP = 0.05;
const DECK_L = 1.8; // how far the deck juts out from the glass
const DECK_W = 1.0; // along the glass
const RAMP_RUN = 1.0; // how far the ramp reaches out past the deck's end (always shorter than the deck)
const RAMP_DROP = 0.4; // how far its foot is below the deck's top
const SLOPE = Math.atan2(RAMP_DROP, RAMP_RUN); // a gentle ~22 degrees
/** the end glass, from the origin (items.ts hangs it a little in from the tank's inside) */
const GLASS = -0.062;
/** the mat lies this far under the deck's top: a pet's feet press the grass down to there */
const PILE = 0.03;

/** the layout for the current tank (model coordinates: x out from the glass, y up from the water line, z along the glass) */
export function baskingLayout() {
  return { deckTop: -DECK_DROP, deckL: DECK_L, deckW: DECK_W, rampDrop: RAMP_DROP, rampRun: RAMP_RUN, footX: DECK_L + RAMP_RUN + 0.15, footY: -DECK_DROP - RAMP_DROP };
}

const GREENS = [0x3f8a2c, 0x4f9c33, 0x36752a, 0x6aa63c, 0x8a9a48];

/** one slab of turf running along +x from 0: grass, its mat, and the acrylic plate under it. Pets stand at y = 0, centered on z = 0 */
function slab(m: GearMesher, len: number, r: () => number) {
  const mat = m.mark();
  m.of(GEAR.TURF, 0, 0.6).box(v3(len / 2, -PILE - 0.03, 0), len, 0.03, DECK_W, 0x2c5a26, { corner: 0.05, ease: 0.008 });
  m.reskin(mat, () => [0, 0]);
  m.rubber().box(v3(len / 2, -PILE - 0.055, 0), len - 0.004, 0.028, DECK_W - 0.004, 0x1b211c, { corner: 0.05, ease: 0.006 });
  m.clear(0.16).box(v3(len / 2, -PILE - 0.095, 0), len + 0.03, 0.04, DECK_W + 0.05, ACRYLIC, { corner: 0.06, ease: 0.008 });
  // the grass: tufts in rows, each a few blades that lean their own way
  const step = 0.042, nx = Math.floor((len - 0.03) / step), nz = Math.floor((DECK_W - 0.03) / step), c = new Color(), up = new Vector3(), a = new Vector3(), b = new Vector3(), t = new Vector3();
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const x = 0.015 + (i / nx) * (len - 0.03) + (r() - 0.5) * 0.02, z = (j / nz - 0.5) * (DECK_W - 0.04) + (r() - 0.5) * 0.02;
    const turn = r() * TAU;
    for (let k = 0; k < 4; k++) {
      const w = turn + (k / 4) * TAU + r(), lean = 0.018 + 0.026 * r(), h = PILE + 0.004 + 0.024 * r(), half = 0.0055;
      const cx = Math.cos(w), cz = Math.sin(w), bx = x + cx * 0.006, bz = z + cz * 0.006;
      a.set(bx - cz * half, -PILE - 0.002, bz + cx * half);
      b.set(bx + cz * half, -PILE - 0.002, bz - cx * half);
      t.set(bx + cx * lean, h - PILE, bz + cz * lean);
      up.set(cx * 0.35, 1, cz * 0.35).normalize();
      c.setHex(GREENS[Math.floor(r() ** 1.5 * 5)]);
      m.of(GEAR.TURF, 0, r());
      const i0 = m.vert(a, c, 0.1, 0, up), i1 = m.vert(b, c, 0.1, 0, up), i2 = m.vert(t, c, 1, 0, up);
      m.tri(i0, i1, i2); // (seen from both sides)
      m.tri(i0, i2, i1);
    }
  }
}

export function baskingPlatform(): BufferGeometry {
  const L = baskingLayout(), m = new GearMesher(), r = rng(61), top = L.deckTop, X = v3(1, 0, 0);
  m.moved(new Matrix4().makeTranslation(-0.02, top, 0), () => slab(m, L.deckL + 0.02, r));
  const len = Math.hypot(L.rampRun, L.rampDrop) + 0.03;
  m.moved(new Matrix4().makeRotationZ(-SLOPE).setPosition(L.deckL + 0.012, top - 0.003, 0), () => slab(m, len, r));

  // ---- the hinge between them: a steel pin through black knuckles
  const hx = L.deckL + 0.006, hy = top - PILE - 0.115;
  m.metal(0.6).lathe(v3(hx, hy, -DECK_W / 2 + 0.03), v3(0, 0, 1), [[0, 0], [0.012, 0], [0.012, DECK_W - 0.06], [0, DECK_W - 0.06]], 10, STEEL, 0.003);
  for (let i = 0; i < 6; i++) m.plastic(0.35).lathe(v3(hx, hy, (i / 5 - 0.5) * (DECK_W - 0.24) - 0.055), v3(0, 0, 1), [[0, 0], [0.028, 0], [0.028, 0.11], [0, 0.11]], 14, BLACK, 0.005);

  // ---- the plate against the glass, the gussets that carry the deck, and the cups
  const under = top - PILE - 0.095;
  m.clear(0.16).box(v3(-0.005, under - 0.56, 0), 0.034, 0.58, 0.92, ACRYLIC, { corner: 0.008, ease: 0.006 });
  for (const z of [-0.38, 0.38]) {
    // a triangle of clear sheet, its long edge bright
    m.clear(0.1, 0.42).sheet({ rows: 10, cols: 1, thick: 0.034, paint: ACRYLIC, at: (u, v, o) => {
      const x = 0.012 + 0.95 * u, low = 0.5 * (1 - u) ** 1.25 + 0.035;
      return o.set(x, under + 0.004 - low * v, z);
    } });
    for (const x of [0.2, 0.72]) m.metal(0.7).stud(v3(x, under + 0.002, z + 0.05), v3(0, -1, 0), 0.02, STEEL, 12);
  }
  for (const z of [-0.27, 0.27]) for (const y of [under - 0.14, under - 0.43]) {
    m.cup(v3(GLASS, y, z), X, 0.115, 0.05);
    m.plastic(0.4).lathe(v3(0.008, y, z), X, [[0, 0], [0.045, 0], [0.04, 0.03], [0, 0.034]], 8, BLACK, 0.008); // the nut that holds it
  }
  return m.build();
}
