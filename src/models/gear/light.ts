// Tank light: a slim LED bar in the air gap above the water: a brushed aluminum housing with cooling fins along its top, black
// end caps, and rows of LEDs behind a clear cover underneath. Bent steel legs at both ends stand on the tank's rim, so it holds
// itself up with the lid on or off. Origin = top center of the bar. Built to the length of the tank it stands on (5.6 is the shop
// picture's). The Bowl gets a desk lamp instead (bowlLamp.ts).
//   Lv 1 cool-white LEDs · Lv 2 RGB LEDs · Lv 3 RGB plus a little day/night sensor dome
import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from "three";
import { BLACK, CHARCOAL, GEAR, GearMesher, STEEL, TAU, v3 } from "./kit";

export const RAINBOW = [0xff4a4a, 0xffa030, 0xfff06a, 0x58e070, 0x4de3d0, 0x5a98ff, 0xb870ff];
/** the lit strip is this much shorter than the housing */
export const LIGHT_STRIP_INSET = 0.3;
/** the housing: its height and depth (it hangs from y = 0 down) */
const HOUSE_H = 0.13, HOUSE_D = 0.46, FIN = 0.035;
/** the LED board's face: how low it is, and its depth */
const FACE_Y = -HOUSE_H - 0.012, FACE_D = 0.32;
/** the rim's top, from the bar's (stage.ts hangs the light 0.66 over the water; the rim is 0.798 over it) */
const RIM = 0.138;

/** a frame whose up runs along the bar */
const alongX = (x: number, y: number, z: number) => new Matrix4().makeRotationZ(-Math.PI / 2).setPosition(x, y, z);

export function light(tier = 1, len = 5.6): BufferGeometry {
  const m = new GearMesher(), h = HOUSE_H - FIN, y = -FIN - h / 2;
  // ---- the housing (its brushing runs along it) and its fins
  m.moved(alongX(-len / 2 + 0.05, y, 0), () => m.metal(0.15).box(v3(0, 0, 0), h, len - 0.1, HOUSE_D, 0x8d969b, { corner: 0.03, ease: 0.004 }));
  for (let i = 0; i < 9; i++) {
    const z = (i / 8 - 0.5) * (HOUSE_D - 0.1);
    m.metal(0.1).beam([v3(-len / 2 + 0.05, -FIN / 2 - 0.004, z), v3(len / 2 - 0.05, -FIN / 2 - 0.004, z)], 0.014, FIN + 0.008, v3(0, 1, 0), 0x7d868b, 0.25);
  }
  for (const s of [-1, 1]) {
    m.moved(alongX(s * (len / 2 - 0.035) - 0.035, y + 0.004, 0), () => m.plastic(0.4).box(v3(0, 0, 0), h + 0.034, 0.07, HOUSE_D + 0.02, BLACK, { corner: 0.04, ease: 0.014 }));
    for (const z of [-0.13, 0.13]) m.metal(0.7).stud(v3(s * len * 0.5, y, z), v3(s, 0, 0), 0.014, STEEL, 10);
  }

  // ---- underneath: a black bezel round the board, the LEDs on it, a clear cover
  const strip = len - LIGHT_STRIP_INSET;
  for (const s of [-1, 1]) {
    m.plastic(0.3).beam([v3(-strip / 2 - 0.05, FACE_Y + 0.004, s * (FACE_D / 2 + 0.028)), v3(strip / 2 + 0.05, FACE_Y + 0.004, s * (FACE_D / 2 + 0.028))], 0.05, 0.034, v3(0, 1, 0), BLACK, 0.3);
    m.beam([v3(s * (strip / 2 + 0.03), FACE_Y + 0.004, -FACE_D / 2 - 0.05), v3(s * (strip / 2 + 0.03), FACE_Y + 0.004, FACE_D / 2 + 0.05)], 0.05, 0.034, v3(0, 1, 0), BLACK, 0.3);
  }
  // (in the tank the board and its LEDs are lightFace, which takes the light's color; these show in the shop's picture)
  leds(strip, (x, z, i) => {
    const hex = tier < 2 ? 0xf2fbff : RAINBOW[i % RAINBOW.length];
    m.of(GEAR.GLOW, 1).lathe(v3(x, FACE_Y + 0.004, z), v3(0, -1, 0), [[0, 0], [0.03, 0], [0.022, 0.004], [0, 0.005]], 8, hex, 0.001);
  });
  // a line of color along the front of the RGB ones
  if (tier >= 2) m.of(GEAR.GLOW, 0.75).beam(Array.from({ length: 43 }, (_, i) => v3((i / 42 - 0.5) * strip, y, HOUSE_D / 2 + 0.002)), 0.022, 0.008, v3(0, 0, 1), (u, _v, _p, o) => {
    const k = u * (RAINBOW.length - 1), i = Math.min(RAINBOW.length - 2, Math.floor(k));
    o.setHex(RAINBOW[i]).lerp(_c.setHex(RAINBOW[i + 1]), k - i);
  });
  if (tier >= 3) {
    const x = Math.min(1.5, len / 2 - 0.9);
    m.plastic(0.4).lathe(v3(x, y, HOUSE_D / 2 - 0.004), v3(0, 0, 1), [[0, 0], [0.056, 0], [0.056, 0.02], [0.044, 0.026], [0, 0.026]], 24, BLACK, 0.006);
    m.plastic(1).ball(v3(x, y, HOUSE_D / 2 + 0.016), v3(0.04, 0.04, 0.03), 18, 12, 0x24506a);
  }

  // ---- the legs: two flat steel straps at each end, up and out over the rim, joined by a rubber foot that sits on it
  for (const s of [-1, 1]) {
    for (const z of [-0.14, 0.14]) {
      const at = (x: number, yy: number) => v3(s * (len / 2 + x), yy, z);
      m.metal(0.35).beam([at(-0.3, 0.008), at(0.0, 0.008), at(0.05, 0.014), at(0.09, 0.04), at(0.11, 0.08), at(0.13, 0.12), at(0.17, RIM + 0.008), at(0.22, RIM + 0.012), at(0.46, RIM + 0.012)], 0.05, 0.016, (u) => (u > 0.45 && u < 0.72 ? v3(-s * 0.85, 0.5, 0) : v3(0, 1, 0)), STEEL, 0.3);
      m.metal(0.7).stud(at(-0.24, 0.016), v3(0, 1, 0), 0.02, STEEL, 12);
    }
    m.rubber().box(v3(s * (len / 2 + 0.35), RIM - 0.075, 0), 0.09, 0.08, 0.36, CHARCOAL, { ease: 0.012 });
  }
  return m.build();
}
const _c = new Color();

/** the LEDs: pairs down the board, `strip` long */
function leds(strip: number, put: (x: number, z: number, i: number) => void) {
  const n = Math.max(6, Math.round(strip / 0.21));
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) put(((i + 0.5) / n - 0.5) * (strip - 0.06) + s * 0.03, s * FACE_D * 0.24, i);
}

/** the board under a bar `len` long, with its LEDs (items.ts tints it with the light's color): bright LEDs on a paler board */
export function lightFace(len: number): BufferGeometry {
  const strip = len - LIGHT_STRIP_INSET, pos: number[] = [], col: number[] = [], idx: number[] = [], w = strip / 2 + 0.01, d = FACE_D / 2 + 0.006;
  const vert = (x: number, y: number, z: number, k: number) => {
    pos.push(x, y, z);
    col.push(k, k, k);
    return pos.length / 3 - 1;
  };
  const b = [vert(-w, FACE_Y, -d, 0.42), vert(w, FACE_Y, -d, 0.42), vert(w, FACE_Y, d, 0.42), vert(-w, FACE_Y, d, 0.42)];
  idx.push(b[0], b[1], b[2], b[0], b[2], b[3]);
  const p = new Vector3();
  leds(strip, (x, z) => {
    // a soft halo round each bright middle; it stands a hair lower, so no faces share a plane
    const mid = vert(x, FACE_Y - 0.0065, z, 1), ring: number[] = [];
    for (const [r, y, k] of [[0.032, 0.006, 1], [0.062, 0.0045, 0.42]] as const) for (let j = 0; j < 10; j++) {
      p.set(x + Math.cos((j / 10) * TAU) * r, FACE_Y - y, z + Math.sin((j / 10) * TAU) * r);
      ring.push(vert(p.x, p.y, p.z, k));
    }
    for (let j = 0; j < 10; j++) {
      const e = (j + 1) % 10;
      idx.push(mid, ring[j], ring[e], ring[j], ring[10 + j], ring[e], ring[e], ring[10 + j], ring[10 + e]);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
