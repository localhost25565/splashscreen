// Nardoa sea star (Nardoa novaecaledoniae), lifelike, after photos: a small disc and five long, round, nearly even arms
// with blunt tips, the skin as rough as sand and closely set with low, rounded knobs of all sizes, the biggest on the disc
// and along the tops of the arms, smaller down the sides; the tips are smooth and a warmer color. Underneath, a groove
// runs down each arm with two rows of tube feet, which it walks on. The "variable" one is its cousin N. variolata.
//   Length 1 = arm tip to arm tip; origin on the ground under the middle, one arm nearly ahead (+Z).
import { BufferAttribute, BufferGeometry, Color, MathUtils, Vector3 } from "three";
import { blob, hash3, lerpColor, limb, type V3 } from "./kit";
import type { CritterParts } from "./index";
import { loft, through } from "./loft";
import { CHITIN, FLESH, GRIT, fuse, made } from "./skin";

const { lerp, smoothstep } = MathUtils;

/** ground: the skin between the knobs, under: the underside, feet: its tube feet */
const LOOKS: Record<string, { ground: number; knob: number; pale: number; tip: number; under: number; feet: number }> = {
  rust: { ground: 0x6e2e16, knob: 0xc8763a, pale: 0xe8b878, tip: 0xe0603c, under: 0xc89468, feet: 0xf0d8a8 },
  variable: { ground: 0x9a7470, knob: 0x6a1e16, pale: 0x8e3424, tip: 0xe08468, under: 0xc09484, feet: 0xecd0b0 },
};

/** the first arm's angle: not quite straight ahead */
export const TURN = 0.2;
export const ARMS = 5;

/** a sea star's parts bend a little at the arms (joint kind 16); `step`: a tube foot's beat (0 = not a foot) */
export function supple(parts: BufferGeometry[], step = 0): BufferGeometry[] {
  for (const g of parts) {
    const n = g.getAttribute("position").count, a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([0, 0, step, 16], i * 4);
    g.setAttribute("aJ", new BufferAttribute(a, 4));
  }
  return parts;
}

/** two rows of tube feet down an arm that points ahead: soft stalks from the groove to the ground, a little sucker on each */
export function tubeFeet(from: number, to: number, count: number, roof: number, color: number, tip: number, sway = (_z: number) => 0): BufferGeometry[] {
  const feet: BufferGeometry[] = [];
  for (let i = 0; i < count; i++) for (const s of [1, -1]) {
    const u = (i + (s > 0 ? 0.25 : 0)) / count, z = lerp(from, to, u), k = 1 - 0.45 * u, x = sway(z) + s * 0.0075 * k, out = s * (0.004 + 0.006 * hash3(i, s, 3)), on = (hash3(i, s, 9) - 0.5) * 0.012;
    feet.push(...supple(made([limb([x, roof, z], [x + out, 0.004, z + on], 0.0032 * k, 0.0026 * k, color, 6), blob([x + out, 0.0026, z + on], [0.0045 * k, 0.0026, 0.0045 * k], tip, [0, 0, 0], [7, 5])], FLESH), 0.5 + ((i * 1.9 + s * 1.3 + 6) % 6)));
  }
  return feet;
}

/** the mouth in the middle underneath: a dark star with five pairs of pale jaws */
export function mouth(y: number, r: number, jaw: number): BufferGeometry[] {
  const parts = [blob([0, y + 0.004, 0], [r, 0.006, r], 0x1c0a08, [0, 0, 0], [16, 6])];
  for (let k = 0; k < ARMS; k++) {
    const a = TURN + ((k + 0.5) / ARMS) * Math.PI * 2;
    parts.push(blob([Math.sin(a) * r, y, Math.cos(a) * r], [r * 0.32, 0.005, r * 0.55], jaw, [0, a, 0], [9, 6]));
  }
  return supple(made(parts, CHITIN));
}

/** out along the arm: how far from the middle, how high, half its width and half its height */
const OUT = [0, 0.1, 0.22, 0.34, 0.468], HIGH = [0.052, 0.052, 0.049, 0.045, 0.044], WIDE = [0.074, 0.07, 0.062, 0.053, 0.036], TALL = [0.05, 0.051, 0.047, 0.041, 0.031];

export function buildSeaStar(variant: string): CritterParts {
  const L = LOOKS[variant] ?? LOOKS.rust, parts: BufferGeometry[] = [], _c = new Color(), _d = new Color();
  const placed: { x: number; y: number; z: number; r: number }[] = [];
  const v = new Vector3(), n = new Vector3(), e1 = new Vector3(), e2 = new Vector3();
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  /** a low dome of a knob at v, facing n, sunk a little into the skin */
  const knob = (r: number, color: Color) => {
    const base = pos.length / 3, SEG = r > 0.011 ? 10 : 7, ROWS = 3;
    e1.crossVectors(n, Math.abs(n.y) > 0.8 ? e2.set(1, 0, 0) : e2.set(0, 1, 0)).normalize();
    e2.crossVectors(n, e1);
    for (let i = 0; i <= ROWS; i++) {
      const t = (i / ROWS) * 1.75, s = Math.sin(t) * r, h = Math.cos(t) * r * 0.62 - r * 0.02;
      for (let j = 0; j < (i ? SEG : 1); j++) {
        const g = (j / SEG) * Math.PI * 2, a = Math.cos(g), b = Math.sin(g);
        pos.push(v.x + (e1.x * a + e2.x * b) * s + n.x * h, v.y + (e1.y * a + e2.y * b) * s + n.y * h, v.z + (e1.z * a + e2.z * b) * s + n.z * h);
        const q = Math.sin(t) * 0.75, w = Math.max(0.05, Math.cos(t)), l = Math.hypot(q, w);
        nor.push(((e1.x * a + e2.x * b) * q + n.x * w) / l, ((e1.y * a + e2.y * b) * q + n.y * w) / l, ((e1.z * a + e2.z * b) * q + n.z * w) / l);
        const k = 1.06 - 0.36 * smoothstep(t, 0.7, 1.7);
        col.push(color.r * k, color.g * k, color.b * k);
      }
    }
    for (let j = 0; j < SEG; j++) {
      idx.push(base, base + 1 + j, base + 1 + ((j + 1) % SEG));
      for (let i = 0; i + 1 < ROWS; i++) {
        const a = base + 1 + i * SEG + j, b = base + 1 + i * SEG + ((j + 1) % SEG);
        idx.push(a, a + SEG, b, b, a + SEG, b + SEG);
      }
    }
  };
  const under = [blob([0, 0.047, 0], [0.09, 0.043, 0.09], L.under, [0, 0, 0], [24, 12])];
  for (let k = 0; k < ARMS; k++) {
    // each arm swings a little its own way
    const turn = TURN + (k / ARMS) * Math.PI * 2, bend = (hash3(k, 2, 5) - 0.5) * 0.09, side = (z: number) => bend * (z / 0.5) ** 2 * (1.6 - z / 0.5), arm: BufferGeometry[] = [];
    arm.push(loft({
      pts: OUT.map((z, i): V3 => [side(z), HIGH[i], z]), r: WIDE.map((w, i): [number, number] => [w, TALL[i]]), radial: 30, rings: 9, ends: [0.3, 1], kind: GRIT,
      bump: (_u, x, y) => (y < 0 ? Math.min(1, 0.8 / Math.max(0.01, -y)) * (1 - 0.42 * Math.exp(-((x / 0.2) ** 2)) * smoothstep(-y, 0.5, 0.9)) : 1),
      paint: (u, x, y, o) => {
        lerpColor(L.ground, L.tip, smoothstep(u, 0.86, 0.99) * 0.9, o);
        o.lerp(_c.setHex(L.under), smoothstep(-y, 0.25, 0.75));
        o.lerp(_c.setHex(L.feet), 0.5 * smoothstep(-y, 0.6, 0.9) * Math.exp(-((x / 0.3) ** 2)));
      },
    }));
    arm.push(...tubeFeet(0.055, 0.45, 17, 0.02, L.feet, L.feet, side));
    // the knobs, the biggest first and ever smaller ones into the gaps
    for (const [r0, tries] of [[0.0165, 90], [0.0125, 320], [0.0092, 700], [0.0066, 900]] as const) {
      for (let i = 0; i < tries; i++) {
        const h = (q: number) => hash3(i + k * 1000, Math.round(r0 * 1e4), q), u = h(1) ** 0.85 * 0.985, g = (h(2) * 2 - 1) * (r0 > 0.012 ? 1.0 : 1.85);
        const w = through(WIDE, u), t = through(TALL, u), z = through(OUT, u), x = Math.sin(g), y = Math.cos(g), r = r0 * (0.85 + 0.3 * h(3)) * (1 - 0.42 * smoothstep(u, 0.55, 0.95));
        if (Math.abs(x * w) > Math.max(0, z) * 0.7265 + 0.004) continue; // (the next arm's side of the disc)
        n.set(x / w, y / t, 0).normalize();
        v.set(side(z) + x * w, through(HIGH, u) + y * t, z);
        const c = Math.cos(turn), s = Math.sin(turn);
        v.set(v.x * c + v.z * s, v.y, v.z * c - v.x * s);
        n.set(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
        if (placed.some((p) => Math.abs(p.x - v.x) < 0.034 && Math.hypot(p.x - v.x, p.y - v.y, p.z - v.z) < (p.r + r) * 0.93)) continue;
        placed.push({ x: v.x, y: v.y, z: v.z, r });
        lerpColor(L.knob, L.pale, h(5) * 0.75 + 0.25 * (r0 > 0.012 ? 1 : 0), _d).lerp(_c.setHex(L.tip), smoothstep(u, 0.82, 0.97) * 0.85).lerp(_c.setHex(L.under), smoothstep(Math.abs(g), 1.3, 1.85) * 0.5);
        knob(r, _d);
      }
    }
    for (const g of arm) g.rotateY(turn);
    parts.push(...arm.slice(1), ...supple([arm[0]]));
  }
  const knobs = new BufferGeometry();
  knobs.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  knobs.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
  knobs.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  knobs.setIndex(idx);
  // the sieve plate it draws water in through, off the middle
  under.push(blob([Math.sin(TURN + 0.63) * 0.052, 0.102, Math.cos(TURN + 0.63) * 0.052], [0.009, 0.005, 0.009], L.pale, [0, 0, 0], [10, 6]));
  parts.push(...supple(made([knobs, ...under], GRIT)), ...mouth(0.007, 0.024, L.under));
  const body = fuse(parts);
  return { body, hip: [0, 0.05, 0], span: 1 };
}
