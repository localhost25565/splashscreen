// Protein Skimmer: a slim reef skimmer that hangs inside the back of the tank. A pump at its foot whips air into the water;
// the bubbles climb the clear reaction tube, get stiffer in the neck, and push brown skimmate (the foamed-out waste) over
// into the cup above the water line. Origin = 15 mm under the hook that sits on the rim, like the filter; the water line is 0.65 below it.
import type { BufferGeometry } from "three";
import { smooth } from "#models/reef/kit";
import { BLACK, CHARCOAL, GEAR, GearMesher, type Route, v3 } from "./kit";

export function skimmer(route?: Route): BufferGeometry {
  const m = new GearMesher(), O = v3(0, 0, 0), Y = v3(0, 1, 0), F = v3(0, 0, 1);
  const FOOT = -2.3, TUBE0 = -1.86, TUBE1 = -0.98, NECK = -0.66, CUP = -0.46, LID = -0.04;

  // ---- the hanger, and the ring it holds the tube by
  m.plastic(0.3).box(v3(0, -1.2, -0.262), 0.2, 1.36, 0.04, BLACK, { ease: 0.012 });
  m.box(v3(0, 0.15, -0.41), 0.2, 0.04, 0.34, BLACK, { ease: 0.012 });
  m.box(v3(0, -0.02, -0.565), 0.2, 0.2, 0.04, BLACK, { ease: 0.012 });
  m.rubber().box(v3(0, 0.07, -0.36), 0.18, 0.09, 0.06, 0x3a4145, { ease: 0.012 });
  for (const y of [-1.72, -1.1]) m.plastic(0.3).lathe(O, Y, [[0.2, y], [0.232, y], [0.232, y + 0.07], [0.2, y + 0.07]], 36, BLACK, 0.008);
  for (const y of [-1.7, -1.08]) m.box(v3(0, y, -0.24), 0.12, 0.05, 0.05, BLACK, { ease: 0.01 });

  // ---- the pump: a block with a slotted intake, and its round motor behind the front plate
  m.plastic(0.32).box(v3(0, FOOT, 0), 0.46, 0.4, 0.42, CHARCOAL, { corner: 0.07, ease: 0.03 });
  for (let i = 0; i < 6; i++) m.plastic(0).box(v3(-0.09, FOOT + 0.07 + i * 0.045, 0.206), 0.2, 0.018, 0.012, 0x07090a, { ease: 0.004, corner: 0.005 });
  m.plastic(0.4).lathe(v3(0.12, FOOT + 0.2, 0.2), F, [[0, 0], [0.078, 0], [0.078, 0.02], [0.05, 0.034], [0, 0.034]], 26, BLACK, 0.006);
  m.plastic(0.5).lathe(v3(0.12, FOOT + 0.2, 0.226), F, [[0, 0], [0.03, 0], [0.028, 0.02], [0, 0.022]], 18, 0xa83226, 0.005);
  m.plastic(0.35).lathe(O, Y, [[0, FOOT + 0.39], [0.225, FOOT + 0.39], [0.228, TUBE0 + 0.02], [0.2, TUBE0 + 0.05], [0, TUBE0 + 0.05]], 36, BLACK, 0.012);

  // ---- the water in the tube, whiter and stiffer with foam the higher it gets
  const foam = (_u: number, _v: number, p: { y: number }, o: { setHex(h: number): { lerp(c: unknown, k: number): unknown } }) => void o.setHex(p.y > -0.8 ? 0xb3ab90 : 0x9dbcc3);
  const froth: [number, number, number][] = [[TUBE0 + 0.03, TUBE0 + 0.42, 0.3], [TUBE0 + 0.42, TUBE1, 0.62]];
  froth.forEach(([a, b, k], i) => m.of(GEAR.FROTH, k).lathe(O, Y, [...(i ? [] : [[0, a] as [number, number]]), [0.183, a], [0.183, b]], 32, foam as never));
  const cone = (y: number) => 0.183 - 0.103 * smooth(TUBE1, NECK, y);
  m.of(GEAR.FROTH, 0.92).lathe(O, Y, [...Array.from({ length: 9 }, (_, i): [number, number] => [cone(TUBE1 + ((NECK - TUBE1) * i) / 8), TUBE1 + ((NECK - TUBE1) * i) / 8]), [0.08, CUP + 0.17], ...Array.from({ length: 7 }, (_, i): [number, number] => [0.08 * Math.cos((i * Math.PI) / 12), CUP + 0.19 + 0.06 * Math.sin((i * Math.PI) / 12)])], 32, foam as never);
  // ---- the clear wall round it
  m.clear(0.07).lathe(O, Y, [[0.2, TUBE0], [0.2, TUBE1], ...Array.from({ length: 8 }, (_, i): [number, number] => [cone(TUBE1 + ((NECK - TUBE1) * (i + 1)) / 8) + 0.017, TUBE1 + ((NECK - TUBE1) * (i + 1)) / 8]), [0.097, CUP + 0.19]], 36, 0xd6eeee);

  // ---- the cup: skimmate in the bottom, a smoky clear wall, a lid with a knob
  m.plastic(0.35).lathe(O, Y, [[0.097, CUP - 0.05], [0.13, CUP - 0.05], [0.15, CUP - 0.02], [0.226, CUP - 0.012], [0.226, CUP + 0.02], [0.097, CUP + 0.02]], 36, BLACK, 0.008);
  m.plastic(0.9).lathe(O, Y, [[0.099, CUP + 0.015], [0.206, CUP + 0.015], [0.207, CUP + 0.11], [0.202, CUP + 0.116], [0.099, CUP + 0.112]], 36, 0x3f2a12, 0.004);
  m.of(GEAR.FROTH, 1).lathe(O, Y, [[0.206, CUP + 0.105], [0.196, CUP + 0.14], [0.15, CUP + 0.148], [0.1, CUP + 0.13]], 32, 0x9a7f52);
  m.clear(0.13).lathe(O, Y, [[0.219, CUP + 0.01], [0.223, LID + 0.01]], 36, 0xbcc9c4);
  m.plastic(0.4).lathe(O, Y, [[0, LID], [0.236, LID], [0.236, LID + 0.045], [0.2, LID + 0.062], [0, LID + 0.066]], 36, BLACK, 0.012);
  m.plastic(0.4).lathe(O, Y, [[0, LID + 0.06], [0.05, LID + 0.06], [0.055, LID + 0.095], [0.04, LID + 0.11], [0, LID + 0.112]], 20, CHARCOAL);
  // the drain at the bottom of the cup, with its red tap
  m.plastic(0.4).lathe(v3(0.2, CUP + 0.045, 0.06), v3(1, 0, 0.3), [[0, 0], [0.026, 0], [0.026, 0.07], [0.018, 0.075], [0.018, 0.11], [0, 0.11]], 14, 0xa83226, 0.004);

  // ---- the air line up the side to its valve, and the outlet elbow low on the other
  m.plastic(0.4).lathe(v3(-0.19, FOOT + 0.36, 0.09), Y, [[0, 0], [0.03, 0], [0.024, 0.08], [0, 0.08]], 12, BLACK);
  m.clear(0.42).tube([v3(-0.19, FOOT + 0.42, 0.09), v3(-0.212, TUBE0 + 0.1, 0.12), v3(-0.225, -1.3, 0.13), v3(-0.24, -0.8, 0.12), v3(-0.262, -0.5, 0.08), v3(-0.268, -0.2, 0.05)], 0.02, 10, 0xcfe6e4);
  m.plastic(0.45).lathe(v3(-0.268, -0.21, 0.05), Y, [[0, 0], [0.026, 0], [0.03, 0.06], [0.03, 0.12], [0, 0.125]], 14, 0xa83226, 0.006);
  m.plastic(0.4).tube([v3(0.17, TUBE0 + 0.14, 0.05), v3(0.24, TUBE0 + 0.14, 0.07), v3(0.285, TUBE0 + 0.16, 0.085), v3(0.3, TUBE0 + 0.21, 0.09), v3(0.3, TUBE0 + 0.4, 0.09)], 0.048, 16, BLACK);
  m.plastic(0).lathe(v3(0.3, TUBE0 + 0.392, 0.09), Y, [[0, 0], [0.036, 0], [0.036, 0.011], [0, 0.011]], 16, 0x050607, 0.002);
  m.cup(v3(0, FOOT + 0.2, -0.294), F, 0.1, 0.1);

  // its cord comes out of the pump's side and runs up beside the tube, clear of the cup
  const plug = v3(0.225, FOOT + 0.2, -0.1), beside = v3(0.3, FOOT + 0.62, -0.13);
  m.lead(plug, route && ((from, r) => [from, v3(0.29, FOOT + 0.27, -0.12), ...route(beside, r)]), 0.022, BLACK);
  return m.build();
}
