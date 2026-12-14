// The Bowl's Tank Light (the box tanks use the LED bar, light.ts): a desk lamp on a bamboo board the bowl sits on. A thin
// black pole stands at the back of the board, centered, and a gooseneck bends from it to a round LED head hanging over
// the opening, with nine lenses underneath. It stays put (a bowl has no Lv 2 Position). Origin = the bowl's tank origin (x/z center, the gravel floor at y = 0).
//   Lv 1 plain head · Lv 2 an RGB rainbow ring round the head's side · Lv 3 ring plus a little day/night sensor dome
import { BufferGeometry, CircleGeometry, CubicBezierCurve3, CylinderGeometry, Float32BufferAttribute, LatheGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { TANK } from "#config";
import { lerpHex, merge, paint } from "#models/geo";

const RAINBOW = [0xff5a5a, 0xffb347, 0xfff06a, 0x6fe07a, 0x4de3d0, 0x6aa8ff, 0xc07bff];

/** the stand's top the board lies on (the bowl's glass foot sinks a little way into the board) */
const BASE = -0.375;
/** the board: half its width and depth, how far back its middle is (to leave the pole room behind the glass), its
 *  thickness, corner radius and edge rounding */
const HALF_W = 1.8, HALF_D = 2, BOARD_Z = -0.2, THICK = 0.12, CORNER = 0.22, BEVEL = 0.035;
/** where the pole stands: the middle of the board's back edge, clear of the glass */
const POLE_Z = -1.95;
/** the head: its radius and height */
const HEAD_R = 0.7, HEAD_H = 0.16;
/** the nine lenses, as parts of the head's radius (x, z), laid out like the real lamp's */
const LEDS = [[-0.3, -0.55], [0.3, -0.55], [0, -0.27], [-0.64, 0.02], [-0.22, 0.1], [0.22, 0.1], [0.64, 0.02], [-0.3, 0.55], [0.3, 0.55]];
const LED_SPREAD = 0.94;

/** the underside of the head: a little over the rim */
export const bowlLampY = () => TANK.h + TANK.head + 0.5;

/** points round a rounded rectangle of half width `a`, half depth `b` and corner radius `c` */
function outline(a: number, b: number, c: number) {
  const pts: number[][] = [], ARC = 8, EDGE = 28;
  for (let k = 0; k < 4; k++) {
    const a0 = (k * Math.PI) / 2, a1 = a0 + Math.PI / 2;
    const cx = (k === 0 || k === 3 ? 1 : -1) * (a - c), cz = (k < 2 ? 1 : -1) * (b - c);
    for (let i = 0; i <= ARC; i++) {
      const t = a0 + ((a1 - a0) * i) / ARC;
      pts.push([cx + c * Math.cos(t), cz + c * Math.sin(t)]);
    }
    // the straight side on to the next corner
    const nx = (k === 3 || k === 2 ? 1 : -1) * (a - c), nz = (k === 0 || k === 3 ? 1 : -1) * (b - c);
    const sx = cx + c * Math.cos(a1), sz = cz + c * Math.sin(a1);
    const ex = nx + c * Math.cos(a1), ez = nz + c * Math.sin(a1);
    for (let i = 1; i < EDGE; i++) pts.push([sx + ((ex - sx) * i) / EDGE, sz + ((ez - sz) * i) / EDGE]);
  }
  return pts;
}

/** the bamboo board: rings from the middle of the top out over the rounded edge and back under, so the grain can be painted */
function board() {
  const rings: { inset: number; scale: number; y: number }[] = [];
  const K = 36, E = 4;
  for (let k = 0; k <= K; k++) rings.push({ inset: BEVEL, scale: k / K, y: THICK });
  for (let i = 1; i <= E; i++) {
    const t = ((i / E) * Math.PI) / 2;
    rings.push({ inset: BEVEL * (1 - Math.sin(t)), scale: 1, y: THICK - BEVEL * (1 - Math.cos(t)) });
  }
  for (let i = E; i >= 0; i--) {
    const t = ((i / E) * Math.PI) / 2;
    rings.push({ inset: BEVEL * (1 - Math.sin(t)), scale: 1, y: BEVEL * (1 - Math.cos(t)) });
  }
  rings.push({ inset: BEVEL, scale: 0, y: 0 });
  const pos: number[] = [], idx: number[] = [];
  let n = 0;
  for (const r of rings) {
    const pts = outline(HALF_W - r.inset, HALF_D - r.inset, CORNER - r.inset);
    n = pts.length;
    for (const [x, z] of pts) pos.push(x * r.scale, r.y, z * r.scale);
  }
  for (let s = 0; s + 1 < rings.length; s++) {
    for (let i = 0; i < n; i++) {
      const a = s * n + i, b = s * n + ((i + 1) % n), c = a + n, e = b + n;
      idx.push(a, b, c, b, e, c);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // pale bamboo, its grain running left to right
  return paint(g, (x, y, z, o) => {
    const grain = 0.5 + 0.3 * Math.sin(z * 8 + 1.4 * Math.sin(x * 1.1 + z * 2)) + 0.2 * Math.sin(z * 13 + x * 0.7);
    lerpHex(0xcf9d5f, 0xecca94, grain, o);
    if (y < THICK - 0.001) o.multiplyScalar(0.88);
  }, true).translate(0, BASE, BOARD_Z);
}

const black = (lo: number, hi: number, y0: number, h: number) => (_x: number, y: number, _z: number, o: Parameters<typeof lerpHex>[3]) => lerpHex(lo, hi, (y - y0) / h, o);

/** the pole, its gooseneck and the head over the middle of the bowl */
export function bowlLamp(tier = 1): BufferGeometry {
  const y = bowlLampY(), top = BASE + THICK;
  const joint = y - 0.75; // where the stiff pole ends and the gooseneck starts
  // the neck runs into the back edge of the head
  const end = new Vector3(0, y + HEAD_H / 2, -(HEAD_R - 0.1));
  const start = new Vector3(0, joint, POLE_Z);
  const bend = new CubicBezierCurve3(start, new Vector3(0, end.y + 0.12, POLE_Z), new Vector3(0, end.y, POLE_Z).lerp(end, 0.4), end);
  const rod = (r0: number, r1: number, h: number, cy: number) =>
    paint(new CylinderGeometry(r1, r0, h, 16), black(0x1b1e23, 0x2c3138, -h / 2, h), true).translate(0, cy, POLE_Z);
  const parts: BufferGeometry[] = [
    board(),
    // the socket it screws into, the pole, and the sleeve where the gooseneck starts
    rod(0.11, 0.09, 0.3, top + 0.14),
    rod(0.075, 0.075, 0.05, top + 0.31),
    rod(0.04, 0.04, joint - top - 0.2, (joint + top + 0.2) / 2),
    rod(0.065, 0.065, 0.24, joint),
    paint(new TubeGeometry(bend, 32, 0.05, 12), (_x, _y, _z, o) => o.setHex(0x23272d), true),
    // the power cord: out of the socket, along the board and off the back of the stand
    paint(
      new TubeGeometry(new CubicBezierCurve3(new Vector3(0, top + 0.07, POLE_Z), new Vector3(0.6, top, -1.95), new Vector3(0.4, BASE, -2.6), new Vector3(1, BASE + 0.03, -2.72)), 32, 0.028, 8),
      (_x, _y, _z, o) => o.setHex(0x1b1e23),
      true,
    ),
    paint(new CylinderGeometry(0.028, 0.028, 0.9, 8), (_x, _y, _z, o) => o.setHex(0x1b1e23), true).translate(1, BASE - 0.42, -2.73),
  ];
  // the head: a flat round housing with rounded edges and a shallow dish in the top
  const profile = [[0, 0], [HEAD_R - 0.05, 0], [HEAD_R - 0.015, 0.012], [HEAD_R, 0.045], [HEAD_R, HEAD_H - 0.045], [HEAD_R - 0.015, HEAD_H - 0.012], [HEAD_R - 0.05, HEAD_H], [0.36, HEAD_H], [0.3, HEAD_H - 0.045], [0, HEAD_H - 0.045]].map(([r, h]) => new Vector2(r, h));
  const head: BufferGeometry[] = [
    paint(new LatheGeometry(profile, 56), (_x, h, _z, o) => lerpHex(0x181b20, 0x333941, h / HEAD_H, o), true),
    // the pale reflector plate underneath, and a clear collar round each lens
    paint(new CircleGeometry(HEAD_R - 0.09, 48).rotateX(Math.PI / 2), (_x, _y, _z, o) => o.setHex(0xaab5bd)).translate(0, -0.004, 0),
    ...LEDS.map(([x, z]) =>
      paint(new TorusGeometry(0.098, 0.018, 8, 24).rotateX(Math.PI / 2), (_x, _y, _z, o) => o.setHex(0xe4edf2), true).translate(x * HEAD_R * LED_SPREAD, -0.012, z * HEAD_R * LED_SPREAD),
    ),
  ];
  // Lv 2: a smooth rainbow ring round the side
  if (tier >= 2) {
    head.push(
      paint(new TorusGeometry(HEAD_R, 0.022, 8, 112).rotateX(Math.PI / 2), (x, _y, z, o) => {
        const k = ((Math.atan2(z, x) / (Math.PI * 2) + 1) % 1) * RAINBOW.length;
        const i = Math.floor(k) % RAINBOW.length;
        lerpHex(RAINBOW[i], RAINBOW[(i + 1) % RAINBOW.length], k - Math.floor(k), o);
      }, true).translate(0, HEAD_H / 2, 0),
    );
  }
  // Lv 3: a little sensor dome on top, at the front, that "sees" day and night
  if (tier >= 3) head.push(paint(new SphereGeometry(0.09, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), (_x, _y, _z, o) => o.setHex(0x9fd8ff), true).translate(0, HEAD_H - 0.008, HEAD_R - 0.17));
  for (const g of head) parts.push(g.translate(0, y, 0));
  return merge(parts);
}

/** the nine lenses (items.ts tints them with the light's color), a hair under the reflector plate */
export function bowlLampFace(): BufferGeometry {
  const y = bowlLampY();
  return merge(
    LEDS.map(([x, z]) =>
      paint(new SphereGeometry(0.082, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), (_x, _y, _z, o) => o.setHex(0xffffff), true)
        .scale(1, 0.45, 1)
        .translate(x * HEAD_R * LED_SPREAD, y - 0.008, z * HEAD_R * LED_SPREAD),
    ),
  );
}
