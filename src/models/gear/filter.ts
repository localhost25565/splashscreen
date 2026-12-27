// Filter: a power filter that hangs inside the back of the tank from the rim. Water is drawn in through the slots low down,
// goes up through a cartridge of sponge and out of the spout in the motor head, just under the surface. The sponge and the flow knob show its level
// (1 = gray, 2 = blue, 3 = green), and each level is bigger; Lv 3 blows through a spray bar.
// Origin = 15 mm under the hook that sits on the rim.
import { type BufferGeometry, Matrix4, Vector3 } from "three";
import { BLACK, CHARCOAL, GEAR, GearMesher, PRINT, type Route, STEEL, v3 } from "./kit";

const SIZE = { 1: [0.74, 1.3], 2: [0.88, 1.48], 3: [1.02, 1.62] } as const;
const MEDIA = { 1: 0x6d7478, 2: 0x2f7fc0, 3: 0x3f9a58 } as const;
/** its top, and where its spout is, down from the rim */
const TOP = -0.33, SPOUT = -0.82;

/** where the water comes out (from the model's origin) */
export const filterOutflow = (out = new Vector3()) => out.set(-0.12, SPOUT, 0.36);

export function filter(level: 1 | 2 | 3, route?: Route): BufferGeometry {
  const m = new GearMesher(), [W, H] = SIZE[level], D = 0.42, low = TOP - H, F = v3(0, 0, 1), tone = MEDIA[level];
  const headH = 0.62, seam = TOP - headH;

  // ---- the hanger: a bent strap over the rim, with a pad that takes up the slack behind the glass
  m.plastic(0.3).box(v3(0, TOP - 0.3, -D / 2 - 0.03), 0.3, 0.78, 0.045, BLACK, { ease: 0.012 });
  m.box(v3(0, 0.15, -0.385), 0.3, 0.04, 0.41, BLACK, { ease: 0.012 });
  m.box(v3(0, -0.02, -0.565), 0.3, 0.2, 0.04, BLACK, { ease: 0.012 });
  m.rubber().box(v3(0, 0.07, -0.36), 0.26, 0.09, 0.06, 0x3a4145, { ease: 0.012 });

  // ---- the cartridge: sponge behind upright bars, between two solid ends
  const bot = low + 0.1, cage = seam - 0.05 - bot;
  m.of(GEAR.SPONGE, 0, 0.3).box(v3(0, bot - 0.02, 0), W - 0.075, cage + 0.05, D - 0.06, tone, { corner: 0.07, ease: 0.02 });
  m.plastic(0.3).box(v3(0, low, 0), W, 0.12, D, BLACK, { corner: 0.09, ease: 0.03 });
  m.box(v3(0, seam - 0.07, 0), W, 0.09, D, BLACK, { corner: 0.09, ease: 0.012 });
  m.box(v3(0, bot - 0.02, -D / 2 + 0.06), W, cage + 0.06, 0.12, BLACK, { corner: 0.05, ease: 0.01 });
  const bars = Math.round(W / 0.066);
  for (let i = 0; i <= bars; i++) {
    const x = (i / bars - 0.5) * (W - 0.17);
    m.box(v3(x, bot - 0.01, D / 2 - 0.022), 0.026, cage + 0.04, 0.036, CHARCOAL, { ease: 0.006, corner: 0.008 });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) m.box(v3(s * (W / 2 - 0.022), bot - 0.01, 0.1 - i * 0.075), 0.036, cage + 0.04, 0.026, CHARCOAL, { ease: 0.006, corner: 0.008 });
  for (const s of [-1, 1]) m.box(v3(s * (W / 2 - 0.06), bot - 0.01, D / 2 - 0.06), 0.05, cage + 0.04, 0.05, CHARCOAL, { ease: 0.01, corner: 0.02 });
  for (const k of level > 1 ? [0.33, 0.67] : [0.5]) m.box(v3(0, bot + cage * k - 0.02, 0), W - 0.012, 0.04, D - 0.012, CHARCOAL, { corner: 0.085, ease: 0.01 });

  // ---- the motor head, its seam, release catches and flow knob
  m.plastic(0.42).box(v3(0, seam + 0.012, 0), W * 0.985, headH - 0.012, D * 0.98, CHARCOAL, { corner: 0.1, ease: 0.055, top: [0.93, 0.9] });
  for (const s of [-1, 1]) m.plastic(0.3).box(v3(s * (W / 2 - 0.012), seam - 0.04, 0), 0.03, 0.2, 0.13, BLACK, { ease: 0.01 });
  const kx = W / 2 - 0.19, front = D * 0.49;
  m.plastic(0.4).lathe(v3(kx, seam + 0.38, front - 0.03), F, [[0, 0], [0.09, 0], [0.09, 0.028], [0, 0.028]], 28, BLACK, 0.006);
  m.plastic(0.5).lathe(v3(kx, seam + 0.38, front - 0.01), F, [[0, 0], [0.066, 0], [0.06, 0.05], [0, 0.052]], 28, tone, 0.01);
  m.plastic(0.5).beam([v3(kx - 0.036, seam + 0.416, front + 0.043), v3(kx + 0.036, seam + 0.344, front + 0.043)], 0.022, 0.03, F, tone, 0.3);
  m.card(v3(-W / 2 + 0.24, seam + 0.4, front - 0.009), v3(0.24, 0, 0), v3(0, 0.12, -0.005), PRINT.PLATE, 0x15181b, level / 4);

  // ---- the spout: a flat duck's bill, or a spray bar right across
  if (level < 3) {
    const wide = level === 1 ? 0.2 : 0.28;
    m.plastic(0.4).box(v3(-0.12, SPOUT - 0.07, front - 0.03), wide, 0.14, 0.09, BLACK, { ease: 0.02 });
    m.moved(facingFront(-0.12, SPOUT, front + 0.03), () => {
      m.box(v3(0, 0, 0), wide * 0.86, 0.13, 0.1, BLACK, { corner: 0.03, ease: 0.008, top: [1.12, 0.55] });
      m.plastic(0).box(v3(0, 0.124, 0), wide * 0.82, 0.008, 0.036, 0x050607, { corner: 0.012, ease: 0.003 });
    });
  } else {
    const y = SPOUT, z = front + 0.055, half = W / 2 - 0.02;
    m.plastic(0.4).lathe(v3(-0.12, y, front - 0.04), F, [[0, 0], [0.075, 0], [0.07, 0.07], [0, 0.07]], 20, BLACK);
    m.lathe(v3(-half, y, z), v3(1, 0, 0), [[0, 0], [0.046, 0], [0.046, 0.05], [0.036, 0.055], [0.036, half * 2 - 0.055], [0.046, half * 2 - 0.05], [0.046, half * 2], [0, half * 2]], 18, BLACK, 0.006);
    for (let i = 0; i < 11; i++) m.plastic(0).lathe(v3((i / 10 - 0.5) * (half * 2 - 0.2), y - 0.004, z + 0.0345), F, [[0, 0], [0.013, 0], [0.013, 0.003], [0, 0.003]], 10, 0x050607, 0.001);
    m.of(GEAR.GLOW, 1).lathe(v3(kx - 0.15, seam + 0.38, front - 0.004), F, [[0, 0], [0.013, 0], [0.012, 0.008], [0, 0.01]], 12, 0x54e08a, 0.002);
  }
  // two cups on the back glass, low down
  for (const s of [-1, 1]) {
    m.plastic(0.3).box(v3(s * W * 0.32, low + 0.25, -D / 2 - 0.005), 0.1, 0.1, 0.05, BLACK, { ease: 0.012 });
    m.cup(v3(s * W * 0.32, low + 0.3, -0.306), F, 0.1, 0.09);
  }
  for (const s of [-1, 1]) m.metal(0.5).stud(v3(s * 0.1, TOP - 0.2, -D / 2 - 0.052), v3(0, 0, -1), 0.018, STEEL, 10);

  // the cord, out of the top at the back
  const cx = W * 0.27;
  m.rubber().lathe(v3(cx, TOP - 0.03, -0.09), v3(0, 1, 0), [[0, 0], [0.05, 0], [0.045, 0.05], [0.03, 0.11], [0, 0.11]], 14, BLACK);
  m.lead(v3(cx, TOP + 0.06, -0.09), route, 0.024, BLACK);
  return m.build();
}

/** a frame at (x, y, z) whose up points out of the filter's front */
const facingFront = (x: number, y: number, z: number) => new Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z);
