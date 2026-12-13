// Auto Top-Off: the float sensor that clips to the back glass at the water line, with the thin feed line from its
// fresh-water reservoir. When the level drops the float falls and the pump tops it off. Built at the water line
// (origin = the line itself, on the glass), so it sits right however tall the tank is.
import { BufferGeometry, CylinderGeometry } from "three";
import { blob, combine, limb } from "#models/critters/kit";
import { lerpHex, paint, roundBar } from "#models/geo";

export function ato(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  // the magnet clip on the glass
  parts.push(paint(roundBar(0.26, 0.34, 0.08, 0.035), (_x, y, _z, o) => lerpHex(0x2a3440, 0x52606e, y + 0.5, o), true).translate(0, 0, 0.04));
  // the float in its cage, half under water
  parts.push(paint(new CylinderGeometry(0.06, 0.06, 0.16, 14), (_x, y, _z, o) => lerpHex(0xe8eef2, 0xffffff, y + 0.5, o), true).translate(0, -0.06, 0.15));
  parts.push(limb([0, 0.08, 0.15], [0, -0.16, 0.15], 0.012, 0.012, 0x2a3440, 4));
  // the feed line: up over the rim and away to the reservoir
  parts.push(...[limb([0.1, 0.1, 0.06], [0.1, 0.62, 0.0], 0.018, 0.018, 0x9fd0e0, 6), limb([0.1, 0.62, 0.0], [0.1, 0.68, -0.25], 0.018, 0.018, 0x9fd0e0, 6)]);
  parts.push(blob([0.1, 0.62, 0.0], [0.02, 0.02, 0.02], 0x9fd0e0, [0, 0, 0], [6, 5]));
  return combine(parts);
}
