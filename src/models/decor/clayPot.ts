// Clay Pot: a 9 cm terracotta flower pot lying on its side, half a centimeter of wall, with the thick collar round its mouth
// and the drain hole in its bottom: a hollow hideout small pets can swim into. One turned profile runs up the outside, over
// the lip and back down the inside, so the wall has thickness and the inside shows. Its wheel marks, lime and grain are drawn
// per pixel (scene/stoneSkin.ts).
import { type BufferGeometry, Color, Vector2, Vector3 } from "three";
import { valueNoise } from "#models/critters/kit";
import { blend, clamp01, smooth } from "#models/reef/kit";
import { POT_TILT } from "#scene/stoneSkin";
import { STONE, StoneMesher } from "./stone";

/** the profile: radius and height along the pot, from the drain hole out, up the outside, over the lip and down the inside */
const PROFILE: [number, number][] = [
  [0.06, 0.012], [0.14, 0.004], [0.25, 0], [0.279, 0.005], [0.29, 0.02], [0.312, 0.16], [0.337, 0.32], [0.36, 0.47], [0.378, 0.59], [0.381, 0.612],
  [0.392, 0.622], [0.424, 0.628], [0.437, 0.64], [0.442, 0.7], [0.45, 0.8], [0.454, 0.872], [0.448, 0.892], [0.43, 0.9], [0.41, 0.897], [0.398, 0.884],
  [0.39, 0.8], [0.376, 0.68], [0.352, 0.58], [0.322, 0.4], [0.29, 0.22], [0.266, 0.1], [0.248, 0.068], [0.21, 0.054], [0.12, 0.05], [0.062, 0.046], [0.056, 0.03], [0.06, 0.012],
];
/** where the inside starts */
const LIP = 17;
const SIDES = 64;

const CLAY = { dark: 0x8e4428, light: 0xc97a50, deep: 0x4d2213 };

export function clayPot(): BufferGeometry {
  const m = new StoneMesher(), p = new Vector3(), c = new Color(), line: { at: Vector2; k: number }[] = [];
  // a few more rings on the long walls, so the light runs smoothly along them
  PROFILE.forEach(([r, y], i) => {
    const q = PROFILE[i + 1];
    line.push({ at: new Vector2(r, y), k: i });
    if (q && Math.hypot(q[0] - r, q[1] - y) > 0.1) line.push({ at: new Vector2((r + q[0]) / 2, (y + q[1]) / 2), k: i + 0.5 });
  });
  const cs = Math.cos(POT_TILT), sn = Math.sin(POT_TILT);
  line.forEach(({ at, k }, i) => {
    const inside = clamp01((k - LIP) / 2);
    for (let j = 0; j < SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
      // (thrown by hand: not quite round, and a dent or two in the lip)
      const r = at.x * (1 + 0.012 * Math.sin(a * 2 + 1) + 0.006 * Math.sin(a * 3 + at.y * 4)), y = at.y + 0.012 * (valueNoise(x * 2 + 3, 1, z * 2 + 3, 5) - 0.5) * smooth(0.6, 0.9, at.y);
      // laid on its side: the mouth to the front (+z), resting on its collar and the edge of its foot
      const along = y - 0.45, up = z * r;
      p.set(x * r, up * cs + along * sn + 0.4, along * cs - up * sn);
      const low = smooth(0.35, 0.02, p.y);
      blend(CLAY.dark, CLAY.light, 0.35 + 0.5 * valueNoise(x * 1.6 + 2, at.y * 3, z * 1.6 + 2, 7) + 0.2 * z, 1 - 0.3 * low * (1 - inside), c);
      if (inside) c.lerp(_deep.setHex(CLAY.deep), inside * (0.35 + 0.6 * smooth(0.85, 0.15, at.y)));
      m.vert(p, c, STONE.CLAY, at.y, inside);
      if (i < line.length - 1) {
        const o = i * SIDES, n = (j + 1) % SIDES;
        m.tri(o + j, o + n, o + SIDES + j);
        m.tri(o + n, o + SIDES + n, o + SIDES + j);
      }
    }
  });
  return m.build();
}
const _deep = new Color();
