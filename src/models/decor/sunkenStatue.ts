// Sunken Statue: a great stone head in the manner of the towers of Angkor, laid in courses of sandstone: eyes lowered, a broad
// nose, a wide mouth with the start of a smile, long ears and a crown of lotus petals. Rain-streaked, chipped, spotted with
// lichen and mossy from the foot up (its skin is drawn per pixel: scene/craftSkin.ts).
import type { BufferGeometry } from "three";
import { valueNoise } from "#models/critters/kit";
import { ball, blend, carve, clamp01, cut, join, smooth, v3 } from "#models/reef/kit";
import { CRAFT, CraftMesher } from "./craft";

/** how far a point is from a round stroke between two points */
function stroke(x: number, y: number, z: number, a: number[], b: number[], r: number) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const t = clamp01(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - r;
}
/** a bent stroke through several points */
const strokes = (x: number, y: number, z: number, line: number[][], r: number) => {
  let d = 9;
  for (let i = 1; i < line.length; i++) d = Math.min(d, stroke(x, y, z, line[i - 1], line[i], r));
  return d;
};
/** a block with rounded edges */
const block = (x: number, y: number, z: number, hx: number, hy: number, hz: number, r: number) => {
  const a = Math.abs(x) - hx + r, b = Math.abs(y) - hy + r, c = Math.abs(z) - hz + r;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r;
};

/** the head without its wear (x is always to the right of the nose: both halves are the same) */
function whole(x0: number, y: number, z: number) {
  const x = Math.abs(x0);
  if (Math.hypot(x, (y - 0.7) * 0.5, z) > 0.75) return Math.hypot(x, (y - 0.7) * 0.5, z) - 0.6;
  let k = ball(x, y, z, 0, 0.72, -0.01, 0.325, 0.4, 0.315);
  k = join(k, ball(x, y, z, 0, 0.45, 0.06, 0.25, 0.2, 0.225), 0.12);
  k = join(k, ball(x, y, z, 0, 0.33, 0.215, 0.1, 0.06, 0.06), 0.07); // chin
  k = join(k, ball(x, y, z, 0.165, 0.555, 0.19, 0.1, 0.1, 0.09), 0.09); // cheeks
  k = join(k, Math.max(Math.hypot(x, z + 0.03) - 0.215, y - 0.45), 0.06); // neck
  k = join(k, strokes(x, y, z, [[0.02, 0.785, 0.31], [0.13, 0.822, 0.283], [0.25, 0.785, 0.19]], 0.03), 0.03); // brows
  k = cut(k, ball(x, y, z, 0.128, 0.73, 0.335, 0.094, 0.052, 0.075), 0.025);
  k = join(k, ball(x, y, z, 0.126, 0.718, 0.25, 0.078, 0.044, 0.062), 0.01); // lowered lids
  k = cut(k, strokes(x, y, z, [[0.05, 0.708, 0.305], [0.125, 0.688, 0.303], [0.205, 0.711, 0.26]], 0.012), 0.008);
  k = join(k, ball(x, y, z, 0, 0.69, 0.285, 0.045, 0.11, 0.06), 0.02); // nose
  k = join(k, stroke(x, y, z, [0, 0.79, 0.3], [0, 0.64, 0.36], 0.036), 0.04);
  k = join(k, ball(x, y, z, 0, 0.615, 0.352, 0.052, 0.042, 0.05), 0.03);
  k = join(k, ball(x, y, z, 0.053, 0.608, 0.324, 0.036, 0.034, 0.05), 0.04);
  k = join(k, strokes(x, y, z, [[0, 0.506, 0.334], [0.07, 0.512, 0.316], [0.155, 0.514, 0.248]], 0.03), 0.012); // lips
  k = join(k, strokes(x, y, z, [[0, 0.442, 0.328], [0.07, 0.449, 0.308], [0.13, 0.474, 0.258]], 0.033), 0.014);
  k = cut(k, strokes(x, y, z, [[0, 0.474, 0.372], [0.075, 0.48, 0.352], [0.175, 0.505, 0.262], [0.205, 0.528, 0.225]], 0.015), 0.01);
  // long ears with heavy lobes
  k = join(k, ball(x, y, z, 0.325, 0.68, -0.03, 0.036, 0.13, 0.085), 0.02);
  k = join(k, ball(x, y, z, 0.312, 0.475, -0.015, 0.036, 0.12, 0.045), 0.03);
  k = cut(k, ball(x, y, z, 0.365, 0.68, -0.005, 0.028, 0.085, 0.045), 0.02);
  // the diadem: a band, a row of beads, then petals standing round the crown in two tiers and a bud on top
  const w = Math.atan2(x0, z + 0.01), rr = Math.hypot(x, z + 0.01);
  k = join(k, Math.max(Math.abs(y - 0.905 + 0.02 * Math.cos(w)) - 0.035, rr - 0.318) , 0.015);
  const bead = 0.21 * (Math.abs(((w * 12) / Math.PI + 200.5) % 1 - 0.5)) * 0.42;
  k = join(k, Math.hypot(bead, y - 0.958 + 0.02 * Math.cos(w), rr - 0.292) - 0.022, 0.008);
  const petals = (n: number, y0: number, y1: number, r0: number, r1: number, turn: number) => {
    const f = Math.abs((((w * n) / (Math.PI * 2) + turn + 200) % 1) - 0.5) * 2, t = clamp01((y - y0) / (y1 - y0));
    const wide = Math.sqrt(Math.max(0, 1 - t ** 2.4)), tip = f - wide * 0.94;
    const shell = rr - (r0 + (r1 - r0) * t * t) + 0.03 * f * f;
    return Math.max(shell, tip * 0.09, y - y1, y0 - 0.03 - y, -shell - 0.09);
  };
  k = join(k, ball(x, y, z, 0, 1.0, -0.01, 0.262, 0.2, 0.255), 0.02);
  k = join(k, petals(12, 0.97, 1.13, 0.288, 0.262, 0), 0.006);
  k = join(k, ball(x, y, z, 0, 1.17, -0.01, 0.19, 0.16, 0.186), 0.02);
  k = join(k, petals(10, 1.13, 1.27, 0.212, 0.186, 0.5), 0.006);
  k = join(k, ball(x, y, z, 0, 1.31, -0.01, 0.115, 0.13, 0.112), 0.02);
  k = join(k, petals(8, 1.27, 1.39, 0.132, 0.098, 0), 0.006);
  k = join(k, ball(x, y, z, 0, 1.43, -0.01, 0.052, 0.075, 0.052), 0.02);
  // two steps of the wall it stood on
  k = Math.min(k, block(x, y - 0.06, z + 0.01, 0.4, 0.13, 0.315, 0.03));
  return Math.min(k, block(x, y - 0.215, z + 0.015, 0.32, 0.055, 0.27, 0.025));
}

/** the same, worn: rounded by rain, a corner of the plinth and the back of the crown fallen off */
function worn(x: number, y: number, z: number) {
  let k = whole(x, y, z);
  if (k > 0.2 || k < -0.2) return k;
  const n = valueNoise(x * 9, y * 9, z * 9, 3) - 0.5, bite = Math.max(0, valueNoise(x * 6.5 + 4, y * 6.5, z * 6.5, 8) - 0.68);
  const face = smooth(0.1, 0.25, z) * smooth(0.36, 0.45, y) * smooth(0.9, 0.82, y); // (the face has kept its shape)
  k += (n * 0.02 + bite * 0.28) * (1 - 0.85 * face) + 0.002;
  k = cut(k, ball(x, y, z, -0.42, 0.22, 0.33, 0.15, 0.13, 0.14) + n * 0.05, 0.015);
  k = cut(k, ball(x, y, z, 0.2, 1.22, -0.2, 0.17, 0.16, 0.16) + n * 0.06, 0.015);
  return Math.max(k, -0.06 - y);
}

export function sunkenStatue(): BufferGeometry {
  const m = new CraftMesher();
  const s = carve(worn, whole, v3(-0.46, -0.1, -0.4), v3(0.46, 1.54, 0.46), 0.0205);
  // moss climbs from the foot, and lies on whatever faces up
  const moss = (p: { x: number; y: number; z: number }, up: number) =>
    clamp01(smooth(0.42, 0.02, p.y) * 0.75 + smooth(0.45, 0.95, up) * (0.42 + 0.25 * smooth(0.5, 1.2, p.y)) - 0.3 * smooth(0.2, 0.3, p.z) * smooth(0.35, 0.5, p.y));
  m.solid(s, CRAFT.STONE, (p, n, open, o) => blend(0x57503f, 0xaca089, 0.4 + 0.25 * n.y + 0.3 * open + (valueNoise(p.x * 3, p.y * 3, p.z * 3, 4) - 0.5) * 0.5, 1, o),
    (p, n, open) => [open, 0, moss(p, n.y)]);
  return m.build();
}
