// Bubble-tip Anemone (Entacmaea quadricolor): a short column gripping the rock (mostly hidden), a flat oral disc with
// the mouth in the middle, and a dense crown of long tentacles that each swell into a bulb just below the tip. The
// bulb is ringed in white and the tip is pink: the "rose" form. Inner tentacles stand up, outer ones lean out and droop
// at the ends, like a real one open in good light.
import type { BufferGeometry } from "three";
import { Color, MathUtils } from "three";
import { blob, combine, type V3 } from "#models/critters/kit";
import { rng } from "#models/geo";
import { sweep } from "./kit";

const COLUMN = 0xa8705c;
const DISC = 0x8a5e4c;
const TENT = 0x9aa06a; // olive-tan tentacle
const ROSE = 0xf06a90;
const RING = 0xfbeee6;
const _c = new Color();
const sm = MathUtils.smoothstep;

export function anemone(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const r = rng(77);
  // the column: a short, slightly flared foot, sunk into the sand
  parts.push(blob([0, 0.06, 0], [0.17, 0.11, 0.17], (_x, y, _z, o) => o.setHex(COLUMN).lerp(_c.setHex(DISC), MathUtils.clamp(y * 0.5 + 0.5, 0, 1) * 0.6), [0, 0, 0], [12, 7]));
  // the oral disc, with a darker mouth in the middle
  parts.push(blob([0, 0.15, 0], [0.22, 0.045, 0.22], (x, _y, z, o) => o.setHex(DISC).lerp(_c.setHex(0x4e3028), 1 - sm(Math.hypot(x, z), 0.05, 0.3)), [0, 0, 0], [14, 6]));
  const n = 44;
  for (let i = 0; i < n; i++) {
    const out = Math.sqrt((i + 0.5) / n); // 0 middle .. 1 rim (spread evenly over the disc)
    const a = i * 2.39996 + r() * 0.2; // golden angle: no rows or gaps
    const root = 0.03 + out * 0.17;
    const lean = 0.15 + out * 1.0 + r() * 0.15;
    const len = 0.3 + r() * 0.1 - out * 0.04;
    const ca = Math.cos(a), sa = Math.sin(a);
    const at = (d: number, h: number): V3 => [ca * (root + d), 0.15 + h, sa * (root + d)];
    // out and up, the end drooping a little on the outer ones
    const p1 = at(Math.sin(lean) * len * 0.45, Math.cos(lean) * len * 0.5);
    const p2 = at(Math.sin(lean) * len * 0.85, Math.cos(lean) * len * 0.8 - out * 0.03);
    const p3 = at(Math.sin(lean) * len * 1.05 + out * 0.03, Math.cos(lean) * len * 0.85 - out * 0.08);
    // the bulb sits at u ~0.82: the stalk thickens into it, then narrows to the pink tip
    const rad = (u: number) => 0.016 + 0.018 * Math.exp(-(((u - 0.82) / 0.08) ** 2)) - 0.004 * u;
    parts.push(sweep([at(0, -0.04), p1, p2, p3], rad, (u, _a, o) => {
      o.setHex(TENT);
      o.lerp(_c.setHex(RING), sm(u, 0.74, 0.82) * 0.9);
      o.lerp(_c.setHex(ROSE), sm(u, 0.86, 0.95));
    }, 6, 12, 0.08));
  }
  return combine(parts);
}
