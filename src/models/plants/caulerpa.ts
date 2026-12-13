// Caulerpa (Caulerpa prolifera): a saltwater macroalga. Pale green runners creep over the sand, and from them rise
// flat, bright green blades on short stalks: long ovals with a softly rippled edge and a faint midrib.
import { BufferGeometry, Float32BufferAttribute } from "three";
import { lerpHex, merge, paint, rng } from "#models/geo";
import type { V3 } from "#models/critters/kit";
import { sweep } from "#models/reef/kit";

/** one upright blade: a lens-shaped strip of `h` height, gently curving forward, with a wavy edge */
function blade(h: number, w: number, lean: number, seed: number) {
  const segs = 10, across = 4;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    // a short stalk, then an oblong blade: it widens fast, keeps its width and rounds off at the top
    const b = Math.max(0, (u - 0.18) / 0.82);
    const width = u < 0.18 ? w * 0.14 : w * Math.sqrt(Math.max(0, Math.sin(Math.min(1, b * 2.2) * Math.PI / 2) * Math.sqrt(Math.max(0, 1 - Math.max(0, (b - 0.7) / 0.3) ** 2)))) + w * 0.08;
    const y = u * h;
    const z = lean * u * u;
    for (let j = 0; j <= across; j++) {
      const v = j / across - 0.5;
      const ripple = Math.sin(u * 14 + seed) * 0.015 * Math.abs(v) * 2;
      pos.push(v * width, y, z + ripple - Math.abs(v) * width * 0.25); // a shallow trough down the middle
    }
    if (i < segs) for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j, b = a + across + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return paint(g, (x, y, _z, o) => {
    lerpHex(0x2f8a3a, 0x8ae05a, y / h, o);
    if (Math.abs(x) < 0.008) o.multiplyScalar(0.85); // the midrib
  }, true);
}

export function caulerpa(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const r = rng(19);
  // the runner: a pale creeping stolon along the sand that the blades grow from
  // the runner: a pale creeping stolon along the sand, one smooth tube; the blades rise from points along it
  const path: V3[] = [];
  for (let i = 0; i <= 6; i++) path.push([-0.45 + i * 0.15, 0.02, Math.sin(i * 1.1) * 0.16]);
  const runner = sweep(path, () => 0.022, (_u, _a, o) => o.setHex(0x9ac87a), 6, 24, 0.04);
  parts.push(paint(runner.toNonIndexed(), (_x, _y, _z, o) => o.setHex(0x9ac87a), true));
  for (let i = 0; i < 11; i++) {
    const f = (i + 0.5) / 11 * 6;
    const k = Math.floor(f), t = f - k;
    const a = path[k], b = path[Math.min(6, k + 1)];
    const x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t;
    const h = 0.4 + r() * 0.45;
    const bl = blade(h, 0.14 + r() * 0.05, (r() - 0.3) * 0.2, i * 1.7);
    bl.rotateY((r() - 0.5) * 1.8);
    bl.translate(x, 0.01, z);
    parts.push(bl);
  }
  return merge(parts);
}
