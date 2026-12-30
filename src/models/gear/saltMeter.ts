// Salinity meters, for the shop pictures (they're hand-held, not kept in the tank):
//  - Hydrometer: a swing-arm meter, a slim clear acrylic box with a scale card behind the arm, filled to its line
//  - Refractometer: a hand-held metal tube with a rubber grip and eyepiece, and a clear flap over its blue prism
import type { BufferGeometry } from "three";
import { ACRYLIC, BLACK, CHARCOAL, GEAR, GearMesher, PRINT, STEEL, TAU, v3 } from "./kit";

export function hydrometer(): BufferGeometry {
  const m = new GearMesher(), F = v3(0, 0, 1), W = 1.0, H = 1.12, D = 0.2;
  m.plastic(0.3).box(v3(0, -H / 2, -D / 2 - 0.02), W, H, 0.03, 0x2b5f88, { corner: 0.05, ease: 0.008 });
  m.card(v3(0.02, -0.02, -D / 2 + 0.012), v3(0.88, 0, 0), v3(0, 0.96, 0), PRINT.HYDROMETER);
  // the water in it, up to the line
  m.clear(0.2).box(v3(0, -H / 2 + 0.05, -0.02), W - 0.07, H * 0.8, D - 0.07, 0x7fb9cc, { corner: 0.03, ease: 0.01 });
  // the arm: it floats higher the saltier the water is
  const P = v3(-0.314, -0.02, 0), up = 0.3 * 0.62, tip = P.clone().add(v3(Math.cos(up) * 0.6, Math.sin(up) * 0.62, 0));
  const back = P.clone().add(v3(-0.1, -0.02, 0));
  m.plastic(0.6).beam([back, P, P.clone().lerp(tip, 0.7), tip], (u) => 0.075 - 0.06 * u, 0.03, F, 0xe8e6dd, 0.25);
  m.plastic(0.5).beam([P.clone().lerp(tip, 0.72), tip.clone().addScaledVector(F, 0.001)], (u) => 0.026 - 0.016 * u, 0.034, F, 0xc2331f, 0.25);
  m.metal(0.7).lathe(v3(P.x, P.y, -0.06), F, [[0, 0], [0.028, 0], [0.028, 0.13], [0, 0.135]], 16, STEEL, 0.005);
  // the clear box round it, open at the spout
  m.clear(0.06, 0.45);
  const wall = (x: number, y: number, w: number, h: number) => m.box(v3(x, y, 0), w, h, D, ACRYLIC, { corner: 0.008, ease: 0.006 });
  m.box(v3(0, -H / 2, D / 2), W, H, 0.022, ACRYLIC, { corner: 0.01, ease: 0.006 });
  m.clear(0.24);
  wall(-W / 2 + 0.014, -H / 2, 0.028, H);
  wall(W / 2 - 0.014, -H / 2, 0.028, H);
  wall(0, -H / 2, W, 0.028);
  wall(-0.12, H / 2 - 0.028, W - 0.26, 0.028);
  m.plastic(0.4).box(v3(0, -H / 2 - 0.05, 0), W * 0.7, 0.055, D + 0.1, 0x2b5f88, { corner: 0.05, ease: 0.014 });
  return m.build();
}

export function refractometer(): BufferGeometry {
  const m = new GearMesher(), X = v3(1, 0, 0), RUBBER = 0x24292c;
  // ---- eyepiece, focus ring, the ribbed grip, the metal barrel
  m.rubber().lathe(v3(-0.92, 0, 0), X, [[0.09, 0.05], [0.13, 0], [0.165, 0.015], [0.17, 0.05], [0.15, 0.16], [0.135, 0.22], [0, 0.22]], 36, BLACK, 0.01);
  m.plastic(1).lathe(v3(-0.92, 0, 0), X, [[0, 0.03], [0.095, 0.035], [0.1, 0.05]].reverse() as [number, number][], 30, 0x14202c);
  m.metal(0.4).lathe(v3(-0.71, 0, 0), X, [[0, 0], [0.142, 0], [0.142, 0.09], [0, 0.09]], 36, 0xb9bfc2, 0.008);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU, y = Math.sin(a) * 0.143, z = Math.cos(a) * 0.143;
    m.metal(0.4).beam([v3(-0.7, y, z), v3(-0.63, y, z)], 0.012, 0.012, v3(0, y, z).normalize(), 0xa9b0b4, 0.35);
  }
  m.rubber().lathe(v3(-0.62, 0, 0), X, [[0, 0], [0.13, 0], ...Array.from({ length: 14 }, (_, i): [number, number][] => [[0.142, 0.03 + i * 0.05], [0.142, 0.055 + i * 0.05], [0.13, 0.06 + i * 0.05], [0.13, 0.078 + i * 0.05]]).flat(), [0.13, 0.75], [0, 0.75]], 36, RUBBER, 0.004);
  m.metal(0.35).lathe(v3(0.12, 0, 0), X, [[0, 0], [0.122, 0], [0.122, 0.14], [0.15, 0.17], [0.15, 0.24], [0, 0.24]], 36, 0xb9bfc2, 0.01);
  m.metal(0.7).stud(v3(0.3, 0.148, 0), v3(0, 1, 0), 0.026, STEEL, 14); // the calibration screw
  // ---- the head: cut flat on top, with the prism set in it
  m.metal(0.3).box(v3(0.6, -0.14, 0), 0.54, 0.19, 0.26, 0xb9bfc2, { corner: 0.05, ease: 0.03 });
  m.plastic(0.3).box(v3(0.6, 0.044, 0), 0.44, 0.014, 0.2, CHARCOAL, { ease: 0.004, corner: 0.02 });
  m.plastic(1).box(v3(0.6, 0.052, 0), 0.38, 0.014, 0.15, 0x15507e, { ease: 0.004, corner: 0.015 });
  // ---- the daylight flap, propped a little open on its pin
  m.metal(0.5).lathe(v3(0.36, 0.085, -0.12), v3(0, 0, 1), [[0, 0], [0.02, 0], [0.02, 0.24], [0, 0.24]], 14, STEEL, 0.004);
  m.metal(0.35).box(v3(0.36, 0.03, 0), 0.05, 0.06, 0.16, 0xb9bfc2, { ease: 0.01 });
  m.clear(0.3, 0.6).board(v3(0.35, 0.098, 0.115), v3(0.52, 0.17, 0), v3(0, 0, -0.23), 0.026, 0, GEAR.CLEAR, 0x9cc8e4);
  return m.build();
}
