// The sponge and the gravel vacuum you steer with the Tools menu (systems/handTools.ts moves them; the net is net.ts).
import { type BufferGeometry, Color, Vector3 } from "three";
import { CHARCOAL, GEAR, GearMesher, STEEL, TAU, v3 } from "./kit";

const Y = v3(0, 1, 0);

/** The sponge, its scouring face at z = 0 and looking along +z: a soft yellow block with a green scouring sheet, clipped
 *  into a plastic holder whose knuckle takes the pole. `w`: its width */
export function spongePad(w: number): BufferGeometry {
  const m = new GearMesher(), h = w * 0.62, deep = w * 0.3, green = w * 0.055;
  // (built standing up, then laid on its back: up is out toward the glass)
  const block = (from: number, to: number, k: number, corner: number, ease: number, color: number) => {
    const cols = 32, rows = 7, p = new Vector3(), hue = new Color(color);
    m.of(GEAR.SPONGE);
    const ring = (i: number) => {
      const t = i / rows, z = from + (to - from) * t, e = Math.min(z - from, to - z), inset = e < ease ? ease - Math.sqrt(Math.max(0, ease * ease - (ease - e) ** 2)) : 0;
      return Array.from({ length: cols }, (_, j) => {
        const a = (j / cols) * TAU, c = Math.cos(a), s = Math.sin(a), q = 1 / Math.pow(Math.abs(c) ** corner + Math.abs(s) ** corner, 1 / corner);
        // (a block pinched a little at its waist, as a holder's clips squeeze it)
        const squeeze = 1 - 0.035 * Math.sin(Math.PI * t);
        p.set(c * q * ((w * k) / 2 - inset) * squeeze, s * q * ((h * k) / 2 - inset) * squeeze, z);
        return m.vert(p, hue, p.x, p.y);
      });
    };
    const all = Array.from({ length: rows + 1 }, (_, i) => ring(i));
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const n = (j + 1) % cols;
      m.tri(all[i][j], all[i][n], all[i + 1][j]);
      m.tri(all[i][n], all[i + 1][n], all[i + 1][j]);
    }
    for (const [row, z, flip] of [[all[0], from, true], [all[rows], to, false]] as const) {
      p.set(0, 0, z);
      const mid = m.vert(p, hue, 0, 0);
      for (let j = 0; j < cols; j++) {
        const n = (j + 1) % cols;
        if (flip) m.tri(mid, row[n], row[j]);
        else m.tri(mid, row[j], row[n]);
      }
    }
  };
  block(-green, 0, 1.01, 7, green * 0.45, 0x4f8f4a);
  block(-deep, -green * 0.9, 1, 6, w * 0.035, 0xe2b83c);
  // the holder: a plate on the back, a lip along its top and bottom, and the knuckle
  m.plastic(0.45).lathe(v3(0, 0, -deep + 0.004), v3(0, 0, -1), [[0, 0], [h * 0.4, 0], [h * 0.4, w * 0.035], [h * 0.2, w * 0.06], [0, w * 0.06]], 36, CHARCOAL, 0.012);
  for (const s of [-1, 1]) {
    m.box(v3(0, s * h * 0.29 - w * 0.03, -deep - w * 0.035), w * 0.86, w * 0.06, w * 0.05, CHARCOAL, { ease: 0.008 });
    m.box(v3(0, s * (h * 0.5 + w * 0.012) - w * 0.014, -deep + w * 0.055), w * 0.5, w * 0.028, w * 0.24, CHARCOAL, { ease: 0.006 });
    m.box(v3(0, s > 0 ? h * 0.29 : -h * 0.5 - w * 0.02, -deep - w * 0.035), w * 0.22, h * 0.21 + w * 0.035, w * 0.04, CHARCOAL, { ease: 0.006 });
  }
  m.lathe(v3(-w * 0.08, 0, -deep - w * 0.11), v3(1, 0, 0), [[0, 0], [w * 0.075, 0], [w * 0.075, w * 0.16], [0, w * 0.16]], 24, 0x22282b, 0.01);
  return m.build();
}
/** how far behind the scouring face the pole's knuckle is, for a sponge `w` wide */
export const knuckle = (w: number) => w * 0.41;

/** the sponge's pole: aluminum, up along y from its knuckle, a ribbed grip at the end */
export function pole(len: number): BufferGeometry {
  const m = new GearMesher(), grip = Math.min(1.2, len * 0.3);
  m.metal(0.35).lathe(v3(0, -0.02, 0), Y, [[0, 0], [0.034, 0], [0.034, len - grip + 0.1], [0, len - grip + 0.1]], 20, STEEL, 0.008);
  m.plastic(0.4).lathe(v3(0, len * 0.42, 0), Y, [[0.034, 0], [0.05, 0.015], [0.05, 0.2], [0.034, 0.215]], 24, CHARCOAL, 0.01); // (the twist lock)
  const ridges: [number, number][] = [[0.034, 0], [0.056, 0.02]];
  for (let i = 0; i < 12; i++) {
    const y = 0.08 + (i * (grip - 0.18)) / 12, h = (grip - 0.18) / 12;
    ridges.push([0.056, y], [0.056, y + h * 0.6], [0.05, y + h * 0.7], [0.05, y + h * 0.92]);
  }
  ridges.push([0.056, grip - 0.06], [0.04, grip], [0, grip]);
  m.rubber().lathe(v3(0, len - grip, 0), Y, ridges, 24, 0x23282b, 0.006);
  return m.build();
}

/** The gravel vacuum's clear tube, its mouth at the origin and up along y: a wide rigid cylinder with a thick rim, a cone at
 *  the top and a barbed collar the hose pushes onto. Two materials (GEAR_SKIN) */
export function vacuumTube(r: number, len: number): BufferGeometry {
  const m = new GearMesher(), cone = r * 1.5, body = len - cone - 0.2, wall = r * 0.07;
  // (the outside alone: its inside would mirror the lights again, and the tube would look fluted)
  m.clear(0.13).lathe(v3(0, 0, 0), Y, [
    [r - wall * 1.6, 0], [r + wall, 0], [r + wall, 0.05], [r, 0.075], [r, body], [r * 0.42, body + cone], [r * 0.42, len - 0.06],
  ], 40, 0xcfe6e6, 0.012);
  m.plastic(0.5).lathe(v3(0, len - 0.2, 0), Y, [[r * 0.43, 0], [r * 0.56, 0.012], [r * 0.56, 0.075], [r * 0.47, 0.09], [r * 0.5, 0.13], [r * 0.45, 0.2], [r * 0.3, 0.2]], 28, 0x2a7d86, 0.008);
  // a grate in the neck keeps fish and gravel out of the hose
  for (let i = -2; i <= 2; i++) {
    const x = (i / 3) * r * 0.5, half = Math.sqrt(Math.max(0, (r * 0.52) ** 2 - x * x));
    m.plastic(0.5).tube([v3(x, body + cone * 0.82, -half), v3(x, body + cone * 0.82, half)], 0.011, 6, 0x2a7d86);
  }
  return m.build();
}
