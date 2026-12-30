// Castle: a cast-stone aquarium ornament, weathered and a little mossy. A keep with battlements and an arched wooden door
// stands on an outcrop between a tall round tower with a slate spire and a shorter one open to the sky, with a slim stair
// turret behind. About 17 cm tall, like the ones sold for tanks.
import { BufferAttribute, type BufferGeometry, Color, IcosahedronGeometry } from "three";
import { valueNoise } from "#models/critters/kit";
import { lerpHex, merge } from "#models/geo";
import { boulder, type StoneLook } from "#models/scape/hardscape";
import { weld } from "./kit";
import { Masonry, boxOutline, roundOutline } from "./masonry";

const STONES = [0x9a907a, 0x877f6d, 0xa89c82, 0x77736a, 0x8f8268, 0xb0a48c];
const SLATES = [0x4a5a72, 0x3f4d62, 0x5a6a80, 0x48546a, 0x58606c];
const OUTCROP: StoneLook = { dark: 0x3a372f, mid: 0x7a7362, light: 0xb0a68e, moss: 0.75 };

/** a cushion of moss in a corner of the stonework */
function cushion(x: number, y: number, z: number, r: number, seed: number): BufferGeometry {
  const g = weld(new IcosahedronGeometry(r, 3)), p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const k = 0.72 + 0.56 * valueNoise(p.getX(i) / r * 2.6, p.getY(i) / r * 2.6, p.getZ(i) / r * 2.6, seed);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.5, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  const c = new Color(), a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    lerpHex(0x1a3012, 0x56702a, p.getY(i) / r * 0.9 + 0.3 + 0.5 * (valueNoise(p.getX(i) * 90, p.getY(i) * 90, p.getZ(i) * 90, seed) - 0.5), c);
    a.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new BufferAttribute(a, 3));
  return g.translate(x, y, z);
}

export function castle(): BufferGeometry {
  const m = new Masonry(17, STONES, 0x37322a);
  // the keep, its door reached by three worn steps
  const keep = boxOutline(0.05, -0.05, 0.3, 0.2);
  m.wall(keep, { y0: 0.16, y1: 0.86, course: 0.072, stone: 0.12, lean: (y) => 0.02 * Math.max(0, 1 - (y - 0.16) / 0.2), openings: [
    { s: 0, y: 0.2, w: 0.085, h: 0.15, frame: 0.036, planks: 5 },
    { s: -0.14, y: 0.6, w: 0.024, h: 0.075, frame: 0.02 }, { s: 0, y: 0.6, w: 0.024, h: 0.075, frame: 0.02 }, { s: 0.14, y: 0.6, w: 0.024, h: 0.075, frame: 0.02 },
  ] });
  m.wall(boxOutline(0.05, -0.05, 0.312, 0.212), { y0: 0.5, y1: 0.532, course: 0.032, stone: 0.17, depth: 0.012 });
  m.battlements(keep, 0.855, 0.03, 22, [0.105, 0.05]);
  // the tall tower, corbelled out under its spire
  const tall = roundOutline(-0.38, 0.03, 0.175);
  m.wall(tall, { y0: 0.12, y1: 1.12, course: 0.07, stone: 0.105, lean: (y) => 0.028 * Math.max(0, 1 - (y - 0.12) / 0.25) + 0.026 * Math.max(0, Math.min(1, (y - 0.98) / 0.07)), openings: [
    { s: 0.02, y: 0.44, w: 0.024, h: 0.085, frame: 0.02 }, { s: 0.02, y: 0.82, w: 0.026, h: 0.08, frame: 0.021 }, { s: -0.3, y: 0.64, w: 0.022, h: 0.07, frame: 0.019 }, { s: 0.28, y: 0.95, w: 0.022, h: 0.065, frame: 0.018 },
  ] });
  m.spire(-0.38, 0.03, 1.115, 1.6, 0.245, SLATES);
  // the shorter tower, open on top
  const low = roundOutline(0.47, 0.04, 0.15);
  m.wall(low, { y0: 0.1, y1: 0.78, course: 0.07, stone: 0.1, lean: (y) => 0.026 * Math.max(0, 1 - (y - 0.1) / 0.22) + 0.024 * Math.max(0, Math.min(1, (y - 0.68) / 0.06)), openings: [
    { s: 0, y: 0.42, w: 0.024, h: 0.08, frame: 0.02 }, { s: 0.24, y: 0.3, w: 0.021, h: 0.07, frame: 0.018 },
  ] });
  m.battlements(low, 0.775, 0.03, 14, [0.1, 0.045]);
  // the stair turret, rising behind the keep
  const stair = roundOutline(0.2, -0.16, 0.1);
  m.wall(stair, { y0: 0.7, y1: 1.12, course: 0.06, stone: 0.085, depth: 0.011, lean: (y) => 0.018 * Math.max(0, Math.min(1, (y - 1.04) / 0.05)), openings: [{ s: 0, y: 0.95, w: 0.02, h: 0.06, frame: 0.016 }] });
  m.spire(0.2, -0.16, 1.115, 1.42, 0.15, SLATES);
  [[0.16, 0.2, 0.27], [0.11, 0.24, 0.35], [0.06, 0.29, 0.43]].forEach(([y, w, z], i) => m.chunk([0.05 + i * 0.012, y, z - 0.03], [w, 0.075, 0.13], i * 0.05));

  const rock = boulder(23, OUTCROP, 8).scale(1.4, 0.4, 0.94).translate(0.03, -0.05, 0.02);
  const spur = boulder(29, OUTCROP, 6).scale(0.44, 0.36, 0.4).translate(-0.46, -0.05, 0.2), spur2 = boulder(31, OUTCROP, 6).scale(0.4, 0.28, 0.38).translate(0.54, -0.05, 0.22);
  return merge([
    m.build(), rock, spur, spur2,
    cushion(-0.2, 0.2, 0.17, 0.062, 3), cushion(-0.15, 0.185, 0.215, 0.042, 5), cushion(0.31, 0.19, 0.17, 0.055, 7), cushion(0.6, 0.15, 0.18, 0.05, 9), cushion(-0.56, 0.19, 0.12, 0.05, 11), cushion(0.02, 0.92, -0.02, 0.04, 13),
  ]);
}
