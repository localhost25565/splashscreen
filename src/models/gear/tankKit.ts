// Shop pictures for the tank upgrades: a framed glass tank with water over a bed of sand, sized by the upgrade. It has the
// real tank's molded trim (scene/tankCase.ts); the glass and water are drawn solid, as the pictures are opaque.
import { BoxGeometry, BufferGeometry, Color, PlaneGeometry } from "three";
import { lerpHex, merge, paint } from "#models/geo";
import { trim } from "#scene/tankCase";

const _glint = new Color(0xe6fbff), _edge = new Color(0x9fdccb), _seam = new Color(0x1b2226);
const step = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function tankKit(w: number, h: number, d: number): BufferGeometry {
  const t = 0.07, hw = w / 2, hd = d / 2, line = h * 0.86; // the water line
  /** what you see through a pane: sand, water, the bright line of its surface, air above it; dark seams down the sides */
  const pane = (half: number, shade: number) => (x: number, y: number, _z: number, o: Color) => {
    const sand = 0.3 + 0.05 * Math.sin(x * 1.7);
    if (y < sand) lerpHex(0xb8935a, 0xe2cb95, y / sand, o);
    else if (y < line) lerpHex(0x2f87a6, 0x84cfe2, (y - sand) / (line - sand), o);
    else lerpHex(0xb4d8e0, 0x9cc4ce, (y - line) / (h - line), o);
    if (Math.abs(y - line) < 0.025) o.set(0xe4f8fb);
    // a slanting reflection across the upper left
    const s = x / half + (y / h) * 0.5;
    o.lerp(_glint, 0.42 * step(s, -0.45, -0.38) * (1 - step(s, -0.12, -0.05)) * step(y, sand, h * 0.6));
    o.multiplyScalar(shade);
    const e = half - Math.abs(x);
    if (e < 0.03) o.copy(_edge);
    else if (e < 0.075) o.copy(_seam);
  };
  const face = (wide: number, shade: number) => {
    // columns close together at the ends, where the thin seams are
    const g = new PlaneGeometry(wide, h, 96, 72).translate(0, h / 2, 0), pos = g.getAttribute("position"), half = wide / 2, ends = [half, half - 0.029, half - 0.031, half - 0.074, half - 0.076];
    for (let i = 0; i < pos.count; i++) {
      const c = i % 97, k = Math.min(c, 96 - c), side = c < 48 ? -1 : 1;
      pos.setX(i, k < 5 ? side * ends[k] : (c - 48) * ((half - 0.09) / 43));
    }
    return paint(g, pane(half, shade));
  };
  return merge([
    face(w, 1).translate(0, 0, hd),
    face(w, 0.8).rotateY(Math.PI).translate(0, 0, -hd),
    face(d, 0.8).rotateY(Math.PI / 2).translate(hw, 0, 0),
    face(d, 0.8).rotateY(-Math.PI / 2).translate(-hw, 0, 0),
    // the water's top, seen through the open rim
    paint(new BoxGeometry(w - 0.02, 0.02, d - 0.02), (_x, _y, z, o) => lerpHex(0xb9ecf4, 0x86cddf, z / d + 0.5, o)).translate(0, line, 0),
    trim(hw, hd, t, -0.16, h + 0.06, w > 5 ? 2 : w > 3.5 ? 1 : 0, 0.24),
  ]);
}
