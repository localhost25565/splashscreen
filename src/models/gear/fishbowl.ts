// A round fishbowl, for pictures (the Extra Tank in the shop, and the Bowl in My Aquariums and on friends' lists): a glass
// ball cut flat at the foot and open at the top, filled with water over a sand bed, on a heavy glass foot with a rolled
// lip, like the real bowl (scene/tankCase.ts). Opaque like the other tank pictures (tankKit): the water is drawn as the ball's color, with a window
// reflection curving across the front glass. Origin = the middle of the foot's underside.
import { BufferGeometry, CircleGeometry, Color, LatheGeometry, TorusGeometry, Vector2 } from "three";
import { lerpHex, merge, paint } from "#models/geo";

const _white = new Color(0xffffff), _foot = new Color(0xb4e2d6);
// Most of the ball shows, so its outline reads round in a small picture: the foot is about half the bowl's width and the
// opening well under half (cut any higher or wider and it reads as a jar or a barrel)
const R = 1.1, CY = 1.2; // the ball the glass is part of: radius and the height of its middle
const FOOT = 0.16, WATER = 2.06, RIM = 2.22, SAND = 0.5;
/** the glass's radius at height y */
const radius = (y: number) => Math.sqrt(Math.max(0.0025, R * R - (y - CY) * (y - CY)));
const sstep = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** a lathe following the glass from y0 to y1, `off` out from it */
function wall(y0: number, y1: number, rows: number, off = 0) {
  const pts: Vector2[] = [];
  for (let i = 0; i <= rows; i++) {
    const y = y0 + ((y1 - y0) * i) / rows;
    pts.push(new Vector2(radius(y) + off, y));
  }
  return new LatheGeometry(pts, 56);
}

export function fishbowl(): BufferGeometry {
  const rimR = radius(RIM), footR = radius(FOOT);
  return merge([
    // the water (and the sand bed seen through the glass low down), with the window's reflection on the front glass
    paint(wall(FOOT, WATER, 28), (x, y, z, o) => {
      if (y < SAND) lerpHex(0xc9a96c, 0xdcc28c, (y - FOOT) / (SAND - FOOT), o);
      else lerpHex(0x3e93ad, 0x8ad0e4, (y - SAND) / (WATER - SAND), o);
      // shade it like a ball: darker toward the sides and the underside, where the glass turns away (a flat color
      // reads as a can, not a bowl)
      const side = Math.abs(x) / Math.max(0.05, radius(y));
      const under = Math.max(0, (CY - y) / R);
      o.multiplyScalar(1 - 0.38 * side ** 3 - 0.22 * under ** 2);
      // a tall curved streak of reflected window light, front left
      const a = Math.atan2(x, z);
      const k = sstep(a, -1.25, -0.95) * (1 - sstep(a, -0.7, -0.45)) * sstep(y, 0.55, 0.8) * (1 - sstep(y, 1.3, 1.5));
      o.lerp(_white, k * 0.6);
    }, true),
    // the water's surface, seen through the opening
    paint(new CircleGeometry(radius(WATER) - 0.01, 48).rotateX(-Math.PI / 2), (x, _y, z, o) => lerpHex(0xa6e6f2, 0x7cc8de, Math.hypot(x, z) / radius(WATER), o)).translate(0, WATER, 0),
    // the glass neck above the water, and its rolled lip
    // (close to the water's color: a pale band here reads as a lid and squares the ball off)
    paint(wall(WATER, RIM, 4, 0.01), (_x, y, _z, o) => lerpHex(0x9fdcea, 0xc8eef2, (y - WATER) / (RIM - WATER), o), true),
    paint(new TorusGeometry(rimR + 0.02, 0.045, 14, 56).rotateX(Math.PI / 2), (x, y, z, o) => {
      // dark and bright lines running round it, as in any solid rod of glass
      const a = Math.atan2(y, Math.hypot(x, z) - rimR - 0.02);
      lerpHex(0x6fb0a8, 0xecfffb, (0.5 + 0.5 * Math.sin(a * 3 + 0.6)) ** 1.5, o);
    }, true).translate(0, RIM, 0),
    // the solid foot, spreading a little to a rounded heel, showing the sand squeezed into its middle
    paint(new LatheGeometry([[0, 0.02], [footR - 0.02, 0], [footR + 0.055, 0.012], [footR + 0.085, 0.045], [footR + 0.075, 0.11], [radius(0.22) + 0.012, 0.22]].flatMap(([r, y], i, all) => {
      const next = all[i + 1];
      return next ? [0, 0.34, 0.67].map((k) => new Vector2(r + (next[0] - r) * k, y + (next[1] - y) * k)) : [new Vector2(r, y)];
    }), 56), (_x, y, _z, o) => {
      const h = y / 0.22;
      lerpHex(0x3f5c50, 0x9a8f66, sstep(h, 0.2, 0.75), o);
      o.lerp(_foot, 0.75 * Math.exp(-(((h - 0.42) / 0.1) ** 2)) + 0.85 * sstep(h, 0.86, 1) + 0.6 * (1 - sstep(h, 0, 0.12)));
    }, true),
  ]);
}
