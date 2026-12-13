// Mushroom Coral (Discosoma): a clump of soft, velvety discs on short stalks, each a shallow cup with a bumpy face,
// fine radial streaks and a slightly darker, frilled rim. Blue-purple with green speckles, a common aquarium form.
import type { BufferGeometry } from "three";
import { BufferAttribute, Color, MathUtils, SphereGeometry } from "three";
import { blob, combine, hash3, limb } from "#models/critters/kit";
import { lerpHex } from "#models/geo";

const FACE = 0x4c5ad0;
const RIM = 0x2c2a8a;
const CENTER = 0x8a6ae0;
const SPECK = 0x6fe0a0;
const STALK = 0x7a6aa8;
const _c = new Color();

/** one disc: a flattened sphere pressed into a shallow cup, colored from the middle out */
function disc(r: number, seed: number) {
  const g = new SphereGeometry(1, 40, 12);
  const p = g.getAttribute("position") as BufferAttribute;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = Math.hypot(x, z); // 0 middle .. 1 rim
    const a = Math.atan2(z, x);
    // a cup: the middle dips, the rim curls up a little and is frilled
    const frill = 1 + Math.sin(a * 9 + seed) * 0.05;
    const yy = y * 0.12 - (1 - d * d) * 0.12 + d * d * 0.05;
    p.setXYZ(i, x * r * frill, yy * r, z * r * frill);
    lerpHex(CENTER, FACE, MathUtils.smoothstep(d, 0, 0.35), _c);
    _c.lerp(_c.clone().setHex(RIM), MathUtils.smoothstep(d, 0.75, 1));
    // radial streaks, and green speckles on the face
    _c.multiplyScalar(0.92 + 0.08 * Math.sin(a * 26 + seed));
    if (y > 0 && d > 0.2 && d < 0.85 && hash3(Math.floor(x * 14 + seed), Math.floor(z * 14), seed) > 0.86) _c.lerp(new Color(SPECK), 0.6);
    if (y < 0) _c.multiplyScalar(0.7); // the underside is in shade
    col.set([_c.r, _c.g, _c.b], i * 3);
  }
  g.setAttribute("color", new BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  return g;
}

export function mushroomCoral(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  // a cluster of five on a shared base, tilted toward the light
  const spots: [number, number, number, number, number][] = [
    [0, 0, 0.2, 0.24, 0], [0.24, 0.12, 0.14, 0.18, 0.4], [-0.22, 0.1, 0.12, 0.16, -0.5], [0.08, -0.22, 0.13, 0.17, 0.2], [-0.12, -0.18, 0.08, 0.12, -0.3],
  ];
  // the low hump of rock they grow on (the stalks' roots sink into it), crusted purple
  parts.push(blob([0, 0.02, 0], [0.36, 0.08, 0.32], (x, y, z, o) => o.setHex(0x8a7a8e).lerp(_c.setHex(0x6a4a8a), hash3(Math.floor(x * 6), Math.floor(y * 6), Math.floor(z * 6)) * 0.5), [0, 0, 0], [12, 6]));
  spots.forEach(([x, z, h, r, tilt], k) => {
    parts.push(limb([x, 0.0, z], [x, h, z], 0.05, 0.045, STALK, 6));
    const d = disc(r, k * 3.1);
    d.rotateZ(tilt * 0.4);
    d.rotateX(tilt * 0.3);
    d.translate(x, h + 0.01, z);
    parts.push(d);
  });
  return combine(parts);
}
