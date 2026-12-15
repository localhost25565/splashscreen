// Patiria pectinifera, the Japanese blue bat star, after photos: a flat, webbed pentagon (five short, broad arms joined by
// skin, the notches between them shallow and rounded), blue-gray above and mottled with orange-red that is thickest on
// the middle, the underside pale orange, a fine grain over the back, a row of small pale knobs down each arm and a
// pale madreporite off-center. Like the other sea stars it glides on its tube feet, so only the whole star moves.
import { BufferAttribute, BufferGeometry, Color, MathUtils } from "three";
import { blob, combine, lerpColor, valueNoise } from "./kit";
import type { CritterParts } from "./index";

const sm = MathUtils.smoothstep;
const _c = new Color();
const _t = new Color(); // scratch for blending (never the color being painted)

/**
 * back: the blue-gray ground · patch: the orange-red mottling · grain: the fine dark grain · knob: the pale knobs ·
 * under: the underside · cover: how far the orange spreads over the back (0..1)
 */
const LOOKS: Record<string, { back: number; patch: number; grain: number; knob: number; under: number; cover: number }> = {
  blue: { back: 0x6d86a8, patch: 0xd8632c, grain: 0x4a5f82, knob: 0xf2d6a8, under: 0xeaa65a, cover: 0.42 },
  orange: { back: 0x8a8fa6, patch: 0xdb6a2c, grain: 0x7a4a3a, knob: 0xf6dcae, under: 0xefb064, cover: 0.82 },
  slate: { back: 0x56688a, patch: 0xc4502c, grain: 0x3a4868, knob: 0xe8d2aa, under: 0xe4a05c, cover: 0.2 },
};

const ARMS = 5;
const TURN = 0.2; // the first arm's angle (as the Nardoa's)
const N = 100; // steps around
const M = 15; // rings out from the center
const TIP = 0.5; // arm length from the center (length 1 = tip to tip)
const NOTCH = 0.31; // how far out the web between two arms reaches

/** the outline: distance from the center to the edge at angle `a` (tips rounded, the webbed notches shallow) */
function outline(a: number) {
  const c = (1 + Math.cos((a - TURN) * ARMS)) / 2;
  return NOTCH + (TIP - NOTCH) * Math.pow(c, 1.15);
}
/** how thick the star is at distance `r` out, at angle `a`: a raised middle, the arms flattening toward their tips */
function thick(r: number, a: number) {
  const c = (1 + Math.cos((a - TURN) * ARMS)) / 2;
  return 0.04 + 0.06 * Math.exp(-Math.pow(r / 0.17, 2)) + 0.012 * c * (1 - r / TIP);
}
/** the height of the back at (r, a), where s = r / outline: a flat-topped dome that rolls over into the rim */
function topY(r: number, a: number) {
  const s = Math.min(1, r / outline(a));
  return thick(r, a) * Math.sqrt(1 - Math.pow(s, 3.2));
}

/** Length 1 = arm tip to arm tip across; origin on the ground at the middle. */
export function buildBatStar(variant: string): CritterParts {
  const L = LOOKS[variant] ?? LOOKS.blue;
  const parts: BufferGeometry[] = [];

  // the body: one closed shape, a domed back (center, then rings out to the rim) and a flat belly fanned under it
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const push = (x: number, y: number, z: number, c: Color) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); };
  const back = (x: number, y: number, z: number, r: number, a: number, s: number, o: Color) => {
    // blotches of orange, thickest on the middle; a fine grain of darker blue over it all
    const blot = valueNoise(x * 15, z * 15, 1.3, 3) * 0.65 + valueNoise(x * 34, z * 34, 4.1, 9) * 0.35;
    const mid = Math.exp(-Math.pow(r / 0.24, 2));
    const orange = sm(blot + mid * 0.35 + L.cover * 0.5 - 0.5, 0.42, 0.62);
    lerpColor(L.back, L.patch, orange, o);
    const grain = sm(valueNoise(x * 95, z * 95, 7.7, 5), 0.55, 0.85) * 0.5;
    o.lerp(_t.setHex(L.grain), grain * (1 - orange * 0.6));
    o.lerp(_t.setHex(L.under), sm(s, 0.82, 1) * 0.85); // the rim fades into the pale underside
    o.multiplyScalar(0.93 + 0.14 * valueNoise(x * 60, z * 60, 2.2, 1));
  };
  // the very middle
  back(0, topY(0, 0), 0, 0, 0, 0, _c);
  push(0, topY(0, 0), 0, _c);
  for (let m = 1; m <= M; m++) {
    const u = m / M;
    const s = 1 - Math.pow(1 - u, 1.8); // rings crowd toward the rim, where the height drops fast
    for (let n = 0; n < N; n++) {
      const a = (n / N) * Math.PI * 2;
      const r = outline(a) * s;
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      // a fine grain on the back (it is rough, not glassy)
      const bump = 0.0035 * (valueNoise(x * 60, z * 60, 0.5, 2) - 0.5) * (1 - s * s);
      back(x, 0, z, r, a, s, _c);
      push(x, topY(r, a) + bump, z, _c);
    }
  }
  const ring = (m: number, n: number) => 1 + (m - 1) * N + (n % N);
  for (let n = 0; n < N; n++) idx.push(0, ring(1, n), ring(1, n + 1));
  for (let m = 1; m < M; m++) {
    for (let n = 0; n < N; n++) {
      idx.push(ring(m, n), ring(m + 1, n), ring(m, n + 1));
      idx.push(ring(m, n + 1), ring(m + 1, n), ring(m + 1, n + 1));
    }
  }
  // the belly: a fan from the middle to a copy of the rim, facing down
  const belly = pos.length / 3;
  for (let b = 0; b < 2; b++) {
    if (b === 0) { _t.setHex(L.under); push(0, 0.002, 0, _t); continue; }
    for (let n = 0; n < N; n++) {
      const a = (n / N) * Math.PI * 2, r = outline(a);
      lerpColor(L.under, L.back, 0.12 * valueNoise(Math.sin(a) * r * 20, Math.cos(a) * r * 20, 3, 4), _c);
      push(Math.sin(a) * r, 0.002, Math.cos(a) * r, _c);
    }
  }
  for (let n = 0; n < N; n++) idx.push(belly, belly + 1 + ((n + 1) % N), belly + 1 + n);

  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  parts.push(g);

  // small pale knobs down the middle of each arm, shrinking toward the tip, each sunk into the back
  for (let k = 0; k < ARMS; k++) {
    const a = TURN + (k / ARMS) * Math.PI * 2;
    for (let i = 0; i < 5; i++) {
      const r = 0.09 + i * 0.075;
      const rad = 0.0125 - i * 0.0013;
      const y = topY(r, a);
      parts.push(blob([Math.sin(a) * r, y - rad * 0.2, Math.cos(a) * r], [rad, rad * 0.75, rad], lerpColor(L.knob, L.patch, 0.18 * i, _c).getHex(), [0, 0, 0], [6, 5]));
    }
  }
  // the madreporite: a small pale, round plate between two arms, off the middle
  const ma = TURN + Math.PI / ARMS;
  parts.push(blob([Math.sin(ma) * 0.075, topY(0.075, ma) - 0.002, Math.cos(ma) * 0.075], [0.016, 0.006, 0.016], 0xf4ead0, [0, 0, 0], [8, 5]));

  return { body: combine(parts), hip: [0, 0.05, 0] };
}
