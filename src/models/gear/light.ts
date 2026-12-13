// Tank light: a slim LED bar hanging in the air gap above the water, a rounded aluminum housing on top and a soft
// glowing diffuser underneath. Origin = top center of the bar. Built to the length of the tank it hangs over (5.6 is
// the shop picture's), on round hanger posts near each end and more along a long bar. Over the Bowl (no lid to hang
// from) it has no posts: it lies across the bowl's lip.
//   Lv 1 plain cool-white diffuser · Lv 2 an RGB rainbow strip · Lv 3 RGB strip plus a little day/night sensor dome
import { BufferGeometry, CylinderGeometry, SphereGeometry } from "three";
import { lerpHex, merge, paint, roundBar } from "#models/geo";

const RAINBOW = [0xff5a5a, 0xffb347, 0xfff06a, 0x6fe07a, 0x4de3d0, 0x6aa8ff, 0xc07bff];
/** the glowing strip is this much shorter than the housing */
export const LIGHT_STRIP_INSET = 0.3;
/** the housing: its height and depth (it hangs from y = 0 down) */
const HOUSE_H = 0.15, HOUSE_D = 0.42;
/** the diffuser strip under it: its middle, height and depth */
const STRIP_Y = -0.16, STRIP_H = 0.05, STRIP_D = 0.3;

export function light(tier = 1, len = 5.6, posts = true): BufferGeometry {
  const strip = len - LIGHT_STRIP_INSET;
  const parts: BufferGeometry[] = [
    // the housing: dark aluminum, a touch lighter along the rounded top
    paint(roundBar(len, HOUSE_H, HOUSE_D, 0.06), (_x, y, _z, o) => lerpHex(0x26323a, 0x5a6b77, y / HOUSE_H + 0.5, o)).translate(0, -HOUSE_H / 2, 0),
    // the diffuser, tucked a little way up into the housing
    paint(roundBar(strip, STRIP_H, STRIP_D, 0.022, 0.3), (x, _y, _z, o) => {
      if (tier < 2) return lerpHex(0xf4fbff, 0xcfeaff, Math.abs(x) / (strip / 2), o);
      // RGB: a smooth rainbow along the strip
      const k = (x / strip + 0.5) * (RAINBOW.length - 1);
      const i = Math.min(RAINBOW.length - 2, Math.max(0, Math.floor(k)));
      lerpHex(RAINBOW[i], RAINBOW[i + 1], k - i, o);
    }).translate(0, STRIP_Y, 0),
  ];
  // round hanger posts up to the lid: one 0.6 in from each end, and more between them on a long bar (about every 4.4),
  // each rooted in the housing's top
  const end = len / 2 - 0.6;
  const gaps = Math.max(1, Math.round((2 * end) / 4.4));
  for (let i = 0; posts && i <= gaps; i++) {
    const x = -end + (2 * end * i) / gaps;
    parts.push(paint(new CylinderGeometry(0.045, 0.06, 0.22, 16), (_x, y, _z, o) => lerpHex(0x2a353f, 0x46555f, y / 0.22 + 0.5, o), true).translate(x, 0.07, 0));
  }
  // Lv 3: a small sensor dome on the front of the housing that "sees" day and night
  if (tier >= 3) parts.push(paint(new SphereGeometry(0.1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), (_x, _y, _z, o) => o.setHex(0x9fd8ff), true).rotateX(Math.PI / 2).translate(Math.min(1.5, len / 2 - 0.9), -HOUSE_H / 2, HOUSE_D / 2 - 0.02));
  return merge(parts);
}

/** the glowing underside of a bar `len` long (items.ts tints it with the light's color): a thin pad set into the
 *  diffuser's flat bottom, inside its rounded edges, bulging a hair below it so no faces share a plane (they flickered
 *  against each other when the view moved) */
export function lightFace(len: number): BufferGeometry {
  return roundBar(len - LIGHT_STRIP_INSET - 0.08, 0.02, STRIP_D - 0.08, 0.01, 0.6).translate(0, STRIP_Y - STRIP_H / 2 + 0.006, 0);
}
