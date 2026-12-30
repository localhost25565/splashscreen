// Vivaria's logo, the Glass V: a faceted glass terrarium whose front edges draw a V, with a plant growing in it, water on one
// side and earth on the other. Worked out from a few points, no image: the loading screen (ui/veil.ts) shows it as SVG and
// scripts/icon.ts fills the same shapes pixel by pixel for the app icons and the favicon.
// It must work in one flat color first (every part has a real gap round it); color only fills what is there.
type P = [number, number];
/** closed outlines filled with one color; an outline inside another is a hole (even-odd) */
export interface Layer { fill: string; rings: P[][] }

export const LOGO = { night: "#0e1819", cream: "#f2ede1", honey: "#db9942" };
const GLASS = "#1a3335", LEAF = "#7d9a4e", FERN = "#35503a", WATER = "#3b7f82", SURFACE = "#8cc7bf", EARTH = "#7a5230", TURF = "#4e6133";

/** the mark is drawn on a 512 grid and fills this box of it; its middle is (256, 256) */
export const MARK = { x: 82, y: 50, w: 348, h: 412 };

/**
 * The same mark at three weights: the smaller it is shown, the fewer and heavier its parts.
 * full: from 48 pixels up · small: 24 to 47 · tiny: under 24, only the V with one leaf (the favicon).
 */
export type Weight = "full" | "small" | "tiny";
export const weightFor = (px: number): Weight => (px >= 48 ? "full" : px >= 24 ? "small" : "tiny");
interface Spec {
  frame: number;
  /** the V's arm: wide at the top, narrower at the foot so the point doesn't clog; `outer` = share lying outside the glass's edge */
  top: number; foot: number; outer: number;
  /** clear space round the leaves, and the corners' radius outside and in the openings */
  gap: number; round: number; hole: number;
  /** middle leaf: base y, tip y, half width */
  mid: [number, number, number];
  /** side leaves: the same, then how far across the space beside the middle leaf they lie */
  side?: [number, number, number, number];
}
const SPEC: Record<Weight, Spec> = {
  full: { frame: 12, top: 46, foot: 36, outer: 0.3, gap: 13, round: 9, hole: 3, mid: [392, 98, 29], side: [340, 168, 25, 0.42] },
  small: { frame: 18, top: 56, foot: 45, outer: 0.26, gap: 16, round: 11, hole: 3, mid: [376, 106, 29], side: [318, 172, 25, 0.44] },
  tiny: { frame: 25, top: 62, foot: 54, outer: 0, gap: 22, round: 24, hole: 2, mid: [352, 112, 39] },
};
/** the glass's corners: top, right shoulder, right hip, foot, left hip, left shoulder */
const T: P = [256, 50], R1: P = [430, 156], R2: P = [416, 342], B: P = [256, 462], L2: P = [96, 342], L1: P = [82, 156];
/** how high the water and the earth stand */
const FILL = 262;

// ---- small geometry
type Line = [P, P];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);
const flip = ([x, y]: P): P => [512 - x, y];
/** the line moved `d` to its right-hand side */
const shift = ([a, b]: Line, d: number): Line => {
  const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y), dx = (-y / l) * d, dy = (x / l) * d;
  return [[a[0] + dx, a[1] + dy], [b[0] + dx, b[1] + dy]];
};
const cross = ([a, b]: Line, [c, d]: Line): P => {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
  const k = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / (rx * sy - ry * sx);
  return [a[0] + rx * k, a[1] + ry * k];
};
/** the smaller of the two, without a corner where they swap */
const softMin = (a: number, b: number) => (a <= 0 || b <= 0 ? 0 : (a ** -3.2 + b ** -3.2) ** (-1 / 3.2));
/** the shape with its corners rounded off */
const soft = (p: P[], r: number) => p.flatMap((q, i) => {
  const to = (o: P): P => { const l = Math.hypot(o[0] - q[0], o[1] - q[1]), k = Math.min(r, l / 2.2) / l; return [lerp(q[0], o[0], k), lerp(q[1], o[1], k)]; };
  const a = to(p[(i + p.length - 1) % p.length]), b = to(p[(i + 1) % p.length]);
  return steps(6).map((t): P => [0, 1].map((n) => lerp(lerp(a[n], q[n], t), lerp(q[n], b[n], t), t)) as P);
});
/** every edge moved out by `d` (the points go round clockwise) */
const grow = (p: P[], d: number) => p.map((q, i) => cross(shift([p[(i + p.length - 1) % p.length], q], -d), shift([q, p[(i + 1) % p.length]], -d)));
/** a little smaller, so a fill never shows past the line drawn over its edge */
const inset = (p: P[], k = 0.975) => p.map(([x, y]): P => [256 + (x - 256) * k, 262 + (y - 262) * k]);
/** the part of a shape below y = `top` and above y = `bottom` */
const between = (p: P[], top: number, bottom = 999) => [[top, 1], [bottom, -1]].reduce((s, [y, dir]) => s.flatMap((q, i) => {
  const o = s[(i + s.length - 1) % s.length], inn = (q[1] - y) * dir >= 0, was = (o[1] - y) * dir >= 0;
  const edge: P[] = inn !== was ? [[lerp(o[0], q[0], (y - o[1]) / (q[1] - o[1])), y]] : [];
  return inn ? [...edge, q] : edge;
}), p);
/** how wide a leaf is `t` of the way to its tip, widest a share `peak` along (0..1) */
const leafWidth = (t: number, peak: number) => Math.sin(Math.PI * t ** (Math.log(0.5) / Math.log(peak))) ** 0.86;
/** a line with a width that changes along it */
const ribbon = (line: P[], half: (t: number) => number) => {
  const l: P[] = [], r: P[] = [], n = line.length - 1;
  line.forEach(([x, y], i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = half(i / n) / d;
    l.push([x + (b[1] - a[1]) * h, y - (b[0] - a[0]) * h]);
    r.unshift([x - (b[1] - a[1]) * h, y + (b[0] - a[0]) * h]);
  });
  return [...l, ...r];
};

/** the frame (with the V in it) and the leaves, each leaf with its midrib cut out */
function shapes(w: Weight) {
  const s = SPEC[w], tiny = w === "tiny";
  // the V's left arm: a band down the edge from the left shoulder to the foot
  const at = (top: number, foot: number): Line => [shift([L1, B], top)[0], shift([L1, B], foot)[1]];
  const outer = at(s.top * s.outer, s.foot * s.outer), inner = at(-s.top * (1 - s.outer), -s.foot * (1 - s.outer));
  const roof = shift([L1, T], s.frame), wall = shift([L2, L1], s.frame), floor = shift([B, L2], s.frame), middle: Line = [[256, 0], [256, 512]];
  const l = cross(roof, inner);
  const center: P[] = [cross(roof, middle), flip(l), cross(inner, middle), l];
  const facet: P[] = [cross(wall, outer), cross(floor, outer), cross(wall, floor)];
  // tiny: the lower openings would be under a pixel wide, so they go, and the V stands alone under its roof
  const body: P[] = tiny ? [T, R1, B, L1] : [T, R1, R2, B, L2, L1];
  const frame = [soft(body, s.round), ...(tiny ? [center] : [center, facet, facet.map(flip)]).map((h) => soft(h, s.hole))];

  const vx = (y: number) => lerp(inner[0][0], inner[1][0], (y - inner[0][1]) / (inner[1][1] - inner[0][1])) + s.gap * 1.14;
  const [base, tip, wide] = s.mid;
  const half = (y: number) => { const t = (base - y) / (base - tip); return t <= 0 || t >= 1 ? 0 : softMin(leafWidth(t, 0.54) * wide, 256 - vx(y)); };
  const ribHalf = (most: number) => (t: number) => (w === "full" ? 0.7 + most * Math.sin(Math.PI * t ** 0.7) ** 0.8 : 0);
  const ys = steps(56).map((t) => lerp(base, tip, t));
  const leaves: P[][] = [[...ys.map((y): P => [256 - half(y), y]), ...ys.reverse().map((y): P => [256 + half(y), y])]];
  if (w === "full") leaves.push(ribbon(steps(20).map((t): P => [256, lerp(base, tip, lerp(0.2, 0.86, t))]), ribHalf(3.2)));
  if (s.side) {
    // each lies along the space between the V and the middle leaf, and is never wider than that space
    const [from, to, most, across] = s.side, a: P[] = [], b: P[] = [], mid: P[] = [];
    for (const t of steps(48)) {
      const y = lerp(from, to, t), x0 = vx(y), x1 = 256 - half(y) - s.gap, x = lerp(x0, x1, across) - 8 * t * t;
      const h = softMin(most * leafWidth(t, 0.54), Math.min(x - x0, x1 - x));
      a.push([x - h, y]); b.unshift([x + h, y]); mid.push([x, y]);
    }
    const side = [[...a, ...b]];
    if (w === "full") side.push(ribbon(mid.slice(16, 42), ribHalf(2.7)));
    leaves.push(...side, ...side.map((r) => r.map(flip)));
  }
  return { frame, leaves, body };
}

/** one of the fern fronds behind the leaves: a stalk and nine pairs of leaflets */
function fern(): P[][] {
  const stalk = steps(24).map((t): P => [lerp(lerp(238, 178, t), lerp(178, 150, t), t), lerp(lerp(380, 275, t), lerp(275, 150, t), t)]);
  const out = [ribbon(stalk, (t) => lerp(3.6, 1.6, t))];
  for (const k of steps(8)) {
    const t = lerp(0.3, 0.97, k), i = Math.min(23, Math.floor(t * 24)), p = stalk[i], q = stalk[i + 1], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const u: P = [(q[0] - p[0]) / d, (q[1] - p[1]) / d], long = 38 * Math.sin(Math.PI * lerp(0.3, 0.93, k)) ** 0.8;
    // (each leaflet points half forward, half out)
    for (const s of [-1, 1]) out.push(ribbon(steps(12).map((e): P => [p[0] + (u[0] * 0.5 - u[1] * s) * long * e, p[1] + (u[1] * 0.5 + u[0] * s) * long * e]), (e) => long * 0.19 * leafWidth(e, 0.42)));
  }
  return out;
}

/**
 * The mark in full color, for a dark background, back to front.
 * `edge`: a dark line that wide round the outside. With it the mark stands on any background at all, white included, and on a
 * dark one it can't be seen: for an icon whose background isn't ours to pick (iOS, see scripts/icon.ts).
 */
export function mark(w: Weight, edge = 0): Layer[] {
  const s = shapes(w), out: Layer[] = [], add = (fill: string, ...rings: P[][]) => out.push({ fill, rings });
  if (edge) add(LOGO.night, soft(grow(s.body, edge), SPEC[w].round + edge));
  add(GLASS, inset(s.body));
  if (w !== "tiny") {
    const left = inset([L1, L2, B]), right = left.map(flip), full = w === "full";
    add(WATER, between(left, FILL));
    if (full) add(SURFACE, between(left, FILL, FILL + 11));
    add(EARTH, between(right, FILL));
    if (full) {
      add(TURF, between(right, FILL - 6, FILL + 20));
      for (const leaflet of fern()) add(FERN, leaflet), add(FERN, leaflet.map(flip));
    }
  }
  add(LOGO.cream, ...s.frame);
  add(LEAF, ...s.leaves);
  return out;
}

// ---- the name: seven letters cut like metal, each A the V turned over
const CAP = 200, V_W = 176;
/** where each letter starts: set so the clear space between any two looks the same */
const LETTERS: ["V" | "I" | "A" | "R", number][] = [["V", 0], ["I", 207.5], ["V", 276], ["A", 450], ["R", 654.5], ["I", 846.5], ["A", 918]];
export const NAME = { w: 918 + V_W, h: CAP };
/** a stroke with a waist: half widths at the head, the middle and the foot. (All strokes run clockwise, or overlaps would cancel out.) */
function stroke(x0: number, x1: number, head: number, waist: number, foot: number, inner = head): P[] {
  const l: P[] = [], r: P[] = [];
  for (const t of steps(24)) {
    const k = Math.abs(t * 2 - 1) ** 3.2, x = lerp(x0, x1, t);
    r.push([x + lerp(waist, t < 0.5 ? inner : foot, k), t * CAP]);
    l.unshift([x - lerp(waist, t < 0.5 ? head : foot, k), t * CAP]);
  }
  return [...r, ...l];
}
/** the name as SVG path data; its strokes overlap where they join */
export function namePath() {
  const letter = { V: [stroke(22, V_W * 0.52, 21, 15.5, 15), stroke(V_W - 13, V_W * 0.52 + 7.5, 12.5, 7.5, 7.5)], I: [stroke(20, 20, 20, 14.5, 20)], R: [stroke(20, 20, 20, 14.5, 20, 14.5)] };
  return LETTERS.map(([c, x]) => {
    const rings = c === "A" ? letter.V.map((r) => r.map(([a, b]): P => [V_W - a, CAP - b])) : letter[c];
    const d = rings.map((r) => path(r.map(([a, b]): P => [a + x, b]))).join("");
    // the R's bowl and leg
    return c === "R" ? `${d}M${x + 20} 0h50c44 0 68 21 68 55c0 34-25 56-68 56h-50v-13h43c27 0 41-15 41-43c0-27-14-42-41-42h-43zM${x + 56} 104c10-1 22-1 32 2c16 31 38 65 70 94h-42c-21-24-41-59-60-96z` : d;
  }).join("");
}

// ---- as SVG
const n1 = (n: number) => String(Math.round(n * 10) / 10);
const path = (r: P[]) => "M" + r.map(([x, y]) => `${n1(x)} ${n1(y)}`).join("L") + "Z";
export const layersSvg = (layers: Layer[]) => layers.map((l) => `<path fill="${l.fill}" fill-rule="evenodd" d="${l.rings.map(path).join("")}"/>`).join("");

/** the whole logo, the mark above the name: what the loading screen shows */
export function stackedLogo() {
  const k = 1.24, gap = 104, h = MARK.h * k + gap + CAP;
  return `<svg viewBox="0 0 ${NAME.w} ${n1(h)}" aria-hidden="true"><g transform="translate(${n1((NAME.w - MARK.w * k) / 2)} 0) scale(${k}) translate(${-MARK.x} ${-MARK.y})">${layersSvg(mark("full"))}</g><path fill="${LOGO.cream}" transform="translate(0 ${n1(MARK.h * k + gap)})" d="${namePath()}"/></svg>`;
}
