// Betta tail types: Halfmoon, Crowntail, Plakat, Veiltail and Delta. Each gives the tail, dorsal and anal fins for the
// shared betta body, and how long the ventral fins are. Edges are the points the tips of the rays pass through
// (anatomy.ts): the tail's rays fan out from the tail root, the dorsal's from a short base set far back, and the anal
// fin runs along most of the belly.
import type { BettaTail } from "#config";
import type { EdgePoint, FinPaint, RayFin } from "#models/fish/anatomy";

export interface BettaFins {
  fins: RayFin[];
  ventral: number;
}
type FinSet = (paint: FinPaint, fine: boolean) => BettaFins;

/** ray tips on a fan round the tail root: `spread` radians wide, `r` long in the middle, `rim` at the outermost rays */
function fan(spread: number, r: number, rim: number, n = 13): EdgePoint[] {
  return Array.from({ length: n }, (_, i): EdgePoint => {
    const s = i / (n - 1), a = (0.5 - s) * spread, k = Math.abs(s - 0.5) * 2, len = r + (rim - r) * k * k;
    return [s, Math.sin(a) * len, -0.47 - Math.cos(a) * len];
  });
}
/** tail, dorsal and anal fins with these edges */
function set(paint: FinPaint, fine: boolean, ventral: number, tail: EdgePoint[], dorsal: EdgePoint[], anal: EdgePoint[], o: { rays?: number; fringe?: number; ripple?: number; from?: number } = {}): BettaFins {
  const rows = fine ? 34 : 13, dense = (n: number) => (fine ? n : undefined), ripple = o.ripple ?? 0.03, fringe = o.fringe;
  return {
    ventral,
    fins: [
      { on: "tail", from: 1, to: -1, rays: o.rays ?? 30, rows, cols: dense(96), bow: 0.02, ripple, fringe, edge: tail, paint },
      { on: "top", from: o.from ?? 0.43, to: 0.2, rays: Math.round((o.rays ?? 30) * 0.45), spines: 0.06, rows, cols: dense(48), bow: 0.16, ripple: 0.03, lean: 0.12, fringe, edge: dorsal, paint },
      { on: "bottom", from: 0.69, to: 0.07, rays: Math.round((o.rays ?? 30) * 0.95), spines: 0.06, rows, cols: dense(80), bow: 0.12, ripple: 0.03, lean: -0.12, fringe, edge: anal, paint },
    ],
  };
}

export const BETTA_FINS: Record<BettaTail, FinSet> = {
  // spread to very nearly 180 degrees: the dorsal and anal fins fill the rest of the circle, up to the tail's leading
  // edges but never over them (tests/fins.test.ts)
  halfmoon: (p, f) => set(p, f, 0.42, fan(3.0, 0.7, 0.68),
    [[0, 0.41, -0.13], [0.2, 0.54, -0.19], [0.45, 0.62, -0.28], [0.7, 0.645, -0.375], [0.9, 0.6, -0.435], [1, 0.49, -0.45]],
    [[0, -0.27, 0.13], [0.1, -0.37, 0.08], [0.3, -0.5, -0.04], [0.55, -0.61, -0.2], [0.78, -0.66, -0.34], [0.92, -0.6, -0.43], [1, -0.43, -0.46]]),
  // rays that run on far past the skin between them, like the points of a crown
  crowntail: (p, f) => set(p, f, 0.46, fan(2.9, 0.78, 0.74),
    [[0, 0.42, -0.12], [0.2, 0.57, -0.19], [0.45, 0.68, -0.29], [0.7, 0.72, -0.39], [0.9, 0.66, -0.455], [1, 0.53, -0.465]],
    [[0, -0.28, 0.14], [0.1, -0.4, 0.08], [0.3, -0.55, -0.05], [0.55, -0.68, -0.22], [0.78, -0.73, -0.37], [0.92, -0.66, -0.45], [1, -0.46, -0.47]], { rays: 19, fringe: 0.42 }),
  // short and rounded: the wild shape, and the fighter's
  plakat: (p, f) => set(p, f, 0.27, fan(2.3, 0.37, 0.33),
    [[0, 0.25, -0.12], [0.25, 0.305, -0.2], [0.55, 0.3, -0.33], [0.85, 0.22, -0.42], [1, 0.16, -0.42]],
    [[0, -0.205, 0.15], [0.12, -0.245, 0.09], [0.4, -0.3, -0.1], [0.7, -0.35, -0.32], [0.88, -0.365, -0.5], [1, -0.23, -0.5]]),
  // a long tail that droops from its own weight
  veiltail: (p, f) => set(p, f, 0.46, [[0, 0.24, -0.72], [0.1, 0.25, -0.9], [0.25, 0.15, -1.13], [0.42, -0.07, -1.33], [0.6, -0.36, -1.42], [0.78, -0.6, -1.34], [0.92, -0.62, -1.1], [1, -0.46, -0.86]],
    [[0, 0.41, -0.15], [0.2, 0.49, -0.29], [0.45, 0.5, -0.5], [0.7, 0.44, -0.68], [0.9, 0.35, -0.74], [1, 0.27, -0.64]],
    [[0, -0.27, 0.12], [0.1, -0.37, 0.03], [0.3, -0.52, -0.16], [0.55, -0.66, -0.42], [0.78, -0.7, -0.68], [0.92, -0.58, -0.82], [1, -0.4, -0.8]], { ripple: 0.05 }),
  // a broad triangle, short of the half moon
  delta: (p, f) => set(p, f, 0.36, fan(2.05, 0.6, 0.62),
    [[0, 0.36, -0.13], [0.2, 0.45, -0.24], [0.5, 0.47, -0.43], [0.8, 0.37, -0.59], [1, 0.23, -0.58]],
    [[0, -0.25, 0.13], [0.1, -0.32, 0.06], [0.35, -0.43, -0.12], [0.62, -0.5, -0.36], [0.84, -0.49, -0.56], [1, -0.3, -0.6]]),
};

/** a female of any line: a short rounded tail, a small dorsal and a modest anal fin */
export const femaleBettaFins: FinSet = (p, f) => set(p, f, 0.19, fan(2.2, 0.31, 0.27),
  [[0, 0.215, -0.13], [0.3, 0.25, -0.21], [0.65, 0.23, -0.33], [1, 0.14, -0.38]],
  [[0, -0.21, 0.13], [0.15, -0.235, 0.06], [0.5, -0.25, -0.16], [0.82, -0.255, -0.38], [1, -0.17, -0.42]]);
