// Tank lid: a molded black hood. A skirt sits on the tank's rim; its low back ledge has room for the filter, the cords and the
// feeder; the raised front holds the light and opens on a hinge, by a finger tab at the front. Built to the tank it covers
// (scene/stage.ts); the shop's picture is a small one. Origin = the middle of its underside.
import { type BufferGeometry, Matrix4, Vector3 } from "three";
import { BLACK, CHARCOAL, GearMesher, v3 } from "./kit";

const SKIRT = 0.15, LEDGE = 0.13, HIGH = 0.5;

/** `w` and `d`: its full size */
export function lid(w = 5.6, d = 2.4): BufferGeometry {
  const m = new GearMesher(), back = Math.min(1.05, d * 0.3), z0 = -d / 2 + back, deep = d / 2 - z0;
  m.plastic(0.3).box(v3(0, 0, 0), w, SKIRT, d, BLACK, { corner: 0.12, ease: 0.025 });
  // ---- the raised front, its sides drawn in toward the top
  m.plastic(0.35).box(v3(0, LEDGE, (z0 + d / 2) / 2 - 0.02), w - 0.1, HIGH - LEDGE, deep - 0.08, CHARCOAL, { corner: 0.14, ease: 0.06, top: [(w - 0.34) / (w - 0.1), 0.9] });
  // the flap in its top: hinge knuckles along the back of it, the gap round it, a tab to lift it by
  const fw = w - 0.8, fz = (z0 + d / 2) / 2 - 0.02, fd = deep * 0.66;
  m.plastic(0).box(v3(0, HIGH - 0.02, fz), fw + 0.03, 0.022, fd + 0.03, 0x07090a, { corner: 0.05, ease: 0.004 });
  m.plastic(0.35).box(v3(0, HIGH - 0.01, fz), fw, 0.032, fd, CHARCOAL, { corner: 0.045, ease: 0.012 });
  const n = Math.max(2, Math.round(fw / 2.4));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * (fw - 0.3);
    m.plastic(0.4).lathe(v3(x - 0.18, HIGH + 0.012, fz - fd / 2), v3(1, 0, 0), [[0, 0], [0.032, 0], [0.032, 0.36], [0, 0.36]], 14, BLACK, 0.008);
  }
  m.plastic(0.4).box(v3(0, HIGH + 0.012, fz + fd / 2 - 0.07), 0.5, 0.035, 0.09, BLACK, { corner: 0.04, ease: 0.014 });
  // raised ribs that stiffen it
  const ribs = Math.max(3, Math.round(fw / 1.1));
  for (let i = 1; i < ribs; i++) m.plastic(0.3).box(v3((i / ribs - 0.5) * fw, HIGH + 0.012, fz - 0.04), 0.03, 0.018, fd - 0.32, CHARCOAL, { ease: 0.008, corner: 0.012 });
  // ---- vents along the back ledge
  const slots = Math.round((w - 0.8) / 0.12);
  for (let i = 0; i < slots; i++) {
    const x = ((i + 0.5) / slots - 0.5) * (w - 0.8);
    m.plastic(0).box(v3(x, SKIRT - 0.006, z0 - 0.2), 0.045, 0.009, 0.2, 0x050607, { ease: 0.003, corner: 0.02 });
  }
  // a seam where the back ledge comes off in one piece
  m.plastic(0).beam([v3(-w / 2 + 0.15, SKIRT, z0 - 0.42), v3(w / 2 - 0.15, SKIRT, z0 - 0.42)], 0.012, 0.006, new Vector3(0, 1, 0), 0x050607);
  return m.build();
}
/** the tank's own, where it sits */
export const lidOn = (w: number, d: number, y: number) => lid(w, d).applyMatrix4(new Matrix4().makeTranslation(0, y, 0));
