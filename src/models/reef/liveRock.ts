// Live Rock: a porous stack of reef rock, pale limestone crusted with pink and purple coralline algae and dotted with
// dark pores. Three rounded stones lean together into a ledge with a cave under it, the way reef keepers build it.
import { BufferAttribute, BufferGeometry, Color, IcosahedronGeometry, MathUtils } from "three";
import { hash3 } from "#models/critters/kit";
import { lerpHex, merge, paint, rng } from "#models/geo";
import { weld } from "#models/decor/kit";

const STONE = 0xcbbd9c;
const SHADE = 0x8f8068;
const CORALLINE = 0xc76aa6;
const PURPLE = 0x7d4f9a;
const PORE = 0x4e4436;
const sm = MathUtils.smoothstep;
const _c = new Color();
const _p = new Color();

/** smooth value noise in 0..1 */
function noise(x: number, y: number, z: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (a: number, b: number, c: number) => hash3(ix + a, iy + b, iz + c);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w);
}

/** one lumpy stone: a ball pushed in and out by noise, so it reads as porous reef rock and not a pebble */
function stone(seed: number, r: number, sx: number, sy: number, sz: number) {
  const g = weld(new IcosahedronGeometry(r, 4));
  const p = g.getAttribute("position") as BufferAttribute;
  const rand = rng(seed);
  const ox = rand() * 50, oz = rand() * 50;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // big lumps, then smaller knobs, then shallow pits
    // craggy: big lumps, sharper knobs, and pits punched into the surface
    const k = 1 + (noise(x * 2.6 + ox, y * 2.6, z * 2.6 + oz) - 0.5) * 0.7 + (noise(x * 8 + oz, y * 8, z * 8 + ox) - 0.5) * 0.3 - sm(noise(x * 13 + ox, y * 13 + 3, z * 13), 0.62, 0.85) * 0.14;
    p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz);
  }
  g.computeVertexNormals();
  return paint(g, (x, y, z, o) => {
    const up = MathUtils.clamp(y / (r * sy) * 0.5 + 0.5, 0, 1);
    lerpHex(SHADE, STONE, up, o);
    // coralline crust: pink patches on the lit tops, purple lower down
    const c = noise(x * 4 + ox, y * 4, z * 4 + oz);
    if (c > 0.45) o.lerp(lerpHex(PURPLE, CORALLINE, up, _c), sm(c, 0.45, 0.58) * 0.9);
    // dark pores, where the pits are
    o.lerp(_p.setHex(PORE), sm(noise(x * 13 + ox, y * 13 + 3, z * 13), 0.66, 0.86) * 0.8);
  }, true);
}

export function liveRock(): BufferGeometry {
  return merge([
    // a tall stone at the back left and a low one at the right, a small one in front, and a flat slab resting across
    // the tops of the first two: a ledge that shy fish shelter under
    stone(11, 0.45, 1.0, 1.0, 0.95).translate(-0.3, 0.38, 0),
    stone(23, 0.36, 1.25, 0.9, 1).translate(0.4, 0.28, 0.05),
    stone(37, 0.22, 1.1, 0.8, 1).translate(-0.62, 0.12, 0.28),
    stone(41, 0.27, 1.6, 0.5, 0.95).translate(0.12, 0.66, -0.04),
  ]);
}
