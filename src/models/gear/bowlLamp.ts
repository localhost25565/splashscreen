// The Bowl's Tank Light (the box tanks use the LED bar, light.ts): a desk lamp on a bamboo board the bowl sits on. A thin
// black pole stands at the back of the board, centered, and a gooseneck of wound steel bends from it to a round LED head hanging over
// the opening, with nine lenses underneath. It stays put (a bowl has no Lv 2 Position). Origin = the bowl's tank origin (x/z center, the gravel floor at y = 0).
//   Lv 1 plain head · Lv 2 an RGB rainbow ring round the head's side · Lv 3 ring plus a little day/night sensor dome
import { type BufferGeometry, Color, Matrix4, SphereGeometry, Vector3 } from "three";
import { TANK } from "#config";
import { merge, paint } from "#models/geo";
import { BLACK, CHARCOAL, GEAR, GearMesher, STEEL, TAU, curve, v3 } from "./kit";
import { RAINBOW } from "./light";

/** the ground the board lies on (the bowl's glass foot sinks a little way into the board) */
const BASE = -0.375;
/** the board: half its width and depth, how far back its middle is (to leave the pole room behind the glass), its thickness */
const HALF_W = 1.8, HALF_D = 2, BOARD_Z = -0.2, THICK = 0.12;
/** where the pole stands: the middle of the board's back edge, clear of the glass */
const POLE_Z = -1.95;
/** the head: its radius and height */
const HEAD_R = 0.7, HEAD_H = 0.16;
/** the nine lenses, as parts of the head's radius (x, z), laid out like the real lamp's */
const LEDS = [[-0.3, -0.55], [0.3, -0.55], [0, -0.27], [-0.64, 0.02], [-0.22, 0.1], [0.22, 0.1], [0.64, 0.02], [-0.3, 0.55], [0.3, 0.55]];
const LED_SPREAD = 0.94;

/** the underside of the head: a little over the rim */
export const bowlLampY = () => TANK.h + TANK.head + 0.5;

const _c = new Color();
const rainbow = (k: number, o: Color) => {
  const f = (k - Math.floor(k)) * RAINBOW.length, i = Math.floor(f);
  o.setHex(RAINBOW[i % RAINBOW.length]).lerp(_c.setHex(RAINBOW[(i + 1) % RAINBOW.length]), f - i);
};

export function bowlLamp(tier = 1): BufferGeometry {
  const m = new GearMesher(), Y = v3(0, 1, 0), y = bowlLampY(), top = BASE + THICK, pole = v3(0, 0, POLE_Z);
  // ---- the board, its strips running left to right, on four rubber feet
  m.moved(new Matrix4().makeRotationY(Math.PI / 2).setPosition(0, BASE, BOARD_Z), () => bamboo(m));

  // ---- the pole: a weighted foot, the stiff rod, the sleeve where the gooseneck starts
  const joint = y - 0.75;
  m.plastic(0.25).lathe(pole, Y, [[0, top - 0.02], [0.17, top - 0.02], [0.17, top + 0.03], [0.1, top + 0.055], [0.075, top + 0.2], [0.04, top + 0.23], [0.04, joint - 0.12], [0, joint - 0.12]], 28, BLACK, 0.012);
  m.lathe(pole, Y, [[0, joint - 0.14], [0.062, joint - 0.14], [0.066, joint + 0.1], [0.052, joint + 0.13], [0, joint + 0.13]], 24, CHARCOAL, 0.012);
  const end = v3(0, y + HEAD_H / 2, -(HEAD_R - 0.06)), bend = curve([v3(0, joint + 0.05, POLE_Z), v3(0, joint + 0.35, POLE_Z), v3(0, end.y - 0.12, POLE_Z + 0.09), v3(0, end.y + 0.02, POLE_Z + 0.36), v3(0, end.y + 0.02, POLE_Z + 0.8), end], 150);
  m.metal(0.25).tube(bend, (u) => 0.043 + 0.007 * Math.cos(u * 150 * Math.PI), 12, 0x4a5054);
  m.plastic(0.3).lathe(end.clone().add(v3(0, 0, -0.1)), v3(0, 0, 1), [[0, 0], [0.06, 0], [0.07, 0.05], [0.07, 0.12], [0, 0.12]], 20, BLACK);
  // a touch switch on the foot, and the cord off the back of the board
  m.of(GEAR.GLOW, 0.7).lathe(v3(0, top + 0.115, POLE_Z + 0.085), v3(0, 0.12, 1), [[0, 0], [0.017, 0], [0.015, 0.008], [0, 0.01]], 14, 0x9fd8ff, 0.002);

  // ---- the head: spun aluminum, black, with cooling ribs round the hollow in its top
  m.moved(new Matrix4().makeTranslation(0, y, 0), () => {
    const O = v3(0, 0, 0);
    m.plastic(0.32).lathe(O, Y, [[0, 0.012], [HEAD_R - 0.07, 0.012], [HEAD_R - 0.06, 0], [HEAD_R - 0.012, 0], [HEAD_R, 0.02], [HEAD_R, HEAD_H - 0.035], [HEAD_R - 0.03, HEAD_H], [0.36, HEAD_H], [0.34, HEAD_H - 0.06], [0, HEAD_H - 0.06]], 64, BLACK, 0.014);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      m.plastic(0.25).beam([v3(Math.sin(a) * 0.1, HEAD_H - 0.035, Math.cos(a) * 0.1), v3(Math.sin(a) * 0.35, HEAD_H - 0.035, Math.cos(a) * 0.35)], 0.016, 0.055, Y, CHARCOAL, 0.3);
    }
    m.plastic(0.3).lathe(O, Y, [[0, HEAD_H - 0.07], [0.11, HEAD_H - 0.07], [0.11, HEAD_H - 0.01], [0, HEAD_H - 0.006]], 28, BLACK);
    // the bright plate underneath, a polished cup round each lens
    m.metal(0.5).lathe(O, v3(0, -1, 0), [[0, -0.012], [HEAD_R - 0.075, -0.012]].reverse() as [number, number][], 56, 0xb4bcc0);
    m.lathe(O, v3(0, -1, 0), [[HEAD_R - 0.072, -0.02], [HEAD_R - 0.075, -0.008], [0, -0.008]], 56, 0xb4bcc0, 0.002);
    for (const [x, z] of LEDS) m.metal(0.9).lathe(v3(x * HEAD_R * LED_SPREAD, 0.01, z * HEAD_R * LED_SPREAD), v3(0, -1, 0), [[0.108, 0], [0.108, 0.02], [0.098, 0.026], [0.084, 0.012]], 28, 0xd3d9db, 0.004);
    if (tier >= 2) m.of(GEAR.GLOW, 0.8).tube(Array.from({ length: 97 }, (_, i) => v3(Math.cos((i / 96) * TAU) * (HEAD_R - 0.004), HEAD_H * 0.48, Math.sin((i / 96) * TAU) * (HEAD_R - 0.004))), 0.017, 8, (u, _v, _p, o) => rainbow(u, o));
    if (tier >= 3) {
      m.plastic(0.4).lathe(v3(0, HEAD_H - 0.01, HEAD_R - 0.17), Y, [[0, 0], [0.085, 0], [0.085, 0.02], [0.07, 0.028], [0, 0.028]], 26, BLACK, 0.006);
      m.plastic(1).ball(v3(0, HEAD_H + 0.012, HEAD_R - 0.17), v3(0.062, 0.05, 0.062), 20, 14, 0x24506a);
    }
  });
  for (const x of [-0.11, 0.11]) m.metal(0.7).stud(v3(x, top + 0.034, POLE_Z + 0.07), Y, 0.018, STEEL, 12);
  // (the cord comes last: over the board's back edge and in under it)
  const edge = BOARD_Z - HALF_D;
  m.lead(v3(0, top + 0.06, POLE_Z - 0.1), () => [v3(0, top + 0.06, POLE_Z - 0.1), v3(0.04, top + 0.03, edge - 0.02), v3(0.05, BASE + 0.05, edge - 0.05), v3(0.05, BASE - 0.026, edge + 0.04), v3(0.05, BASE - 0.026, edge + 0.3)], 0.026, BLACK);
  return m.build();
}

/** the bamboo board, its grain along z (turned to run left to right) */
function bamboo(m: GearMesher) {
  // (a box's skin runs up it: the board's needs its own, from where each spot is)
  const w = HALF_D * 2, d = HALF_W * 2, mark = m.mark();
  m.of(GEAR.BAMBOO).box(v3(0, 0, 0), w, THICK, d, 0xc79a62, { corner: 0.2, ease: 0.03 });
  m.reskin(mark, (p) => [p.z, p.x + p.y]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.rubber().lathe(v3(x * (w / 2 - 0.25), -0.022, z * (d / 2 - 0.25)), v3(0, 1, 0), [[0, 0], [0.09, 0], [0.1, 0.03], [0, 0.03]], 18, BLACK);
}

/** the nine lenses (items.ts tints them with the light's color), a hair under the reflector plate */
export function bowlLampFace(): BufferGeometry {
  const y = bowlLampY();
  return merge(
    LEDS.map(([x, z]) =>
      paint(new SphereGeometry(0.084, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), (px, _y, pz, o) => o.setScalar(1 - 0.45 * new Vector3(px, 0, pz).length() / 0.084), true)
        .scale(1, 0.45, 1)
        .translate(x * HEAD_R * LED_SPREAD, y - 0.001, z * HEAD_R * LED_SPREAD),
    ),
  );
}
