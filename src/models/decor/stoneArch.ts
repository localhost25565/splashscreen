// Stone Arch: a natural arch of layered sandstone, 21 cm wide, with a gate tall enough for fish to swim through. The beds of
// sand it was laid down in run across it, the soft ones worn back into grooves (their colors and grain are drawn per pixel:
// scene/stoneSkin.ts). Two broad feet stand in the gravel.
import type { BufferGeometry } from "three";
import { valueNoise } from "#models/critters/kit";
import { ball, blend, carve, cut, join, smooth, v3 } from "#models/reef/kit";
import { STONE, StoneMesher } from "./stone";

const SHADE = 0x7a634c;
const SUN = 0xc6aa86;

/** how far a point is from a block with rounded edges (close enough to carve with) */
function block(x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) {
  const a = Math.abs(x - cx) / rx, b = Math.abs(y - cy) / ry, c = Math.abs(z - cz) / rz, k = (a ** 5 + b ** 5 + c ** 5) ** 0.2;
  const e = k < 1e-6 ? 1 : (a ** 5 / rx + b ** 5 / ry + c ** 5 / rz) / k ** 5; // (which side it is nearest to)
  return (k - 1) / e;
}

export function stoneArch(): BufferGeometry {
  const whole = (x: number, y: number, z: number) => {
    const s = (valueNoise(1.7, y * 2.3, 0.4, 12) - 0.5) * 0.2, t = (valueNoise(5.7, y * 2.1, 3.4, 13) - 0.5) * 0.2; // (neither leg stands quite straight)
    let d = block(x + s, y, z - t, -0.76, 0.5, 0.0, 0.21, 0.7, 0.24); // the left leg, slender
    d = join(d, block(x + t, y, z + s, 0.74, 0.5, 0.0, 0.26, 0.72, 0.29), 0.05); // the right one, stout
    d = join(d, block(x, y - x * 0.05, z - s * 0.5, 0.0, 1.04, 0, 0.94, 0.15, 0.23), 0.16); // the slab across them
    d = join(d, block(x, y, z + 0.02, 0.34, 1.19, 0, 0.4, 0.09, 0.18), 0.09); // what is left of the next bed up
    d = join(d, ball(x, y, z, -0.78, 0.0, 0.04, 0.29, 0.2, 0.33), 0.08); // the feet, banked up with fallen sand
    d = join(d, ball(x, y, z, 0.77, 0.02, 0.02, 0.31, 0.22, 0.37), 0.08);
    d = cut(d, ball(x, y, z, 0.0, 0.25, 0, 0.53, 0.68, 0.9), 0.04); // the gate
    return Math.max(d, -0.09 - y);
  };
  const rough = (x: number, y: number, z: number) => {
    const d = whole(x, y, z);
    if (Math.abs(d) > 0.2) return d;
    // beds: hard ones stand out as ledges, soft ones are worn back, with a gap here and there between two of them
    const yy = y + x * 0.06 + (valueNoise(x * 2.1, y * 1.5, z * 2.1, 3) - 0.5) * 0.1;
    const bed = smooth(0.35, 0.65, valueNoise(yy * 8, 1.3, 2.7, 5)) - 0.5, thin = valueNoise(yy * 19, 4.3, 1.7, 6) - 0.5;
    const gap = smooth(0.16, 0.0, Math.abs(((yy * 5.3 + 50) % 1) - 0.5)) * smooth(0.4, 0.65, valueNoise(x * 3, yy * 6, z * 3, 14));
    const lump = valueNoise(x * 3.6, y * 3.6, z * 3.6, 8) - 0.5, chip = Math.max(0, valueNoise(x * 6.5, y * 5, z * 6.5, 10) - 0.6);
    return Math.max(d - bed * 0.075 - thin * 0.05 - lump * 0.1 + gap * 0.06 + chip * 0.24, -0.09 - y);
  };
  const m = new StoneMesher();
  m.solid(carve(rough, whole, v3(-1.2, -0.14, -0.55), v3(1.2, 1.5, 0.55), 0.034), STONE.SAND, (p, n, open, o) =>
    blend(SHADE, SUN, 0.5 + n.y * 0.4 + (open - 0.6) * 0.3, 0.72 + 0.45 * valueNoise(p.x * 2.6, p.y * 2.6, p.z * 2.6, 4), o));
  return m.build();
}
