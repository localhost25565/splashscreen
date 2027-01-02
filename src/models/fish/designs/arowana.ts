// Arowanas: long, flat-sided surface hunters with big mirror-like scales, a steep head with an upturned mouth (the
// lower jaw juts out ahead of the snout) and two chin barbels.
// - Silver arowana (Osteoglossum): slender and tapering, with very long dorsal and anal fins that run back into a
//   small tail, and many rows of smaller scales. Metallic silver with a darker olive-gray back and a pale belly; gray
//   fins warming to red-orange at the rear. Under the light the scales and the long fins shimmer pink, green and pale
//   blue. Looks: Silver, the cream Albino (pink eyes), the leucistic Snow White (dark eyes) and the bright Platinum.
// - Black arowana (Osteoglossum ferreirai, the Rio Negro): the silver's body plan, but deep charcoal all over, darker
//   fins and a more even color, with metallic highlights on the scales. Looks: Dark Charcoal (silver highlights), Blue
//   and Purple Iridescent, and the lighter Silver-Grey. How dark each fish is varies a little from fish to fish.
// - Asian arowana (Scleropages): deeper, with five rows of huge colored-rimmed scales, shorter fins set far back and a
//   big rounded fan of a tail. Looks: Green (greenish silver, dark-rimmed scales), Red Tail Golden (gold below the top
//   rows, red-orange fins and tail), Highback Golden (gold up to the top row, dark along the ridge and lower rows),
//   Crossback Golden (gold right over the back) and Super Red (deep red scales, fins, tail and gill covers).
import { Color, MathUtils } from "three";
import type { EdgePoint, FinPaint, LifeDesign } from "#models/fish/anatomy";

const sm = MathUtils.smoothstep;
const tmpColor = new Color(), tmpColor2 = new Color();

interface AroLook {
  id: string;
  body: number;
  sheen: number;
  back: number;
  belly: number;
  /** scale edges: the color each scale is rimmed with, and how strongly */
  rim: number;
  rimAmt: number;
  fin0: number;
  fin1: number;
  tail: number;
  /** how far down the flank the darker back reaches (ring position 0..1 above the midline; default 0.45) */
  backTop?: number;
  /** golden Asian arowanas: how high the gold scales reach (ring position, 1 = over the back); above it they stay dark */
  reach?: number;
  /** how much the lowest scale rows keep a darker color (Highback Golden), 0..1 */
  lowDark?: number;
  /** gill covers painted in this color (Super Red) */
  gill?: number;
  /** a soft red-orange wash over the rear of the long fins and the tail */
  finWarm?: number;
  /** a sheen over the scales and long fins, 0..1, drifting through three colors (default pink, green and pale blue) */
  iri?: number;
  iriCols?: [number, number, number];
  /** how the sheen sits: over the whole flank as well as the scale rims (default 0.3), and on the fins (default 0.42) */
  iriFlank?: number;
  iriFin?: number;
  /** mirror-like shimmer under the Tank Light (FishDesign.shine) */
  shine: number;
  /** eye color (default black) and the ring around it */
  eye?: number;
  ring?: number;
}
// the silver arowana's looks: wild-type Silver, and three pale lines from the fish farms
const SILVER: Record<string, AroLook> = {
  silver: { id: "silver", body: 0xc4ced0, sheen: 0xf4f8f8, back: 0x56604a, backTop: 0.1, belly: 0xf2f4f0, rim: 0x8c9a9c, rimAmt: 0.3, fin0: 0x939c9e, fin1: 0xd8dfdf, tail: 0xb49c94, finWarm: 0xc8704a, iri: 0.8, shine: 0.8 },
  // no melanin at all: cream and ivory, with pink-red eyes and a faint blush where blood shows through the fins
  albino: { id: "albino", body: 0xf3e4c8, sheen: 0xfff8ea, back: 0xe2d2b4, belly: 0xfcf7ec, rim: 0xd6c2a0, rimAmt: 0.3, fin0: 0xeadbc4, fin1: 0xfaf2e6, tail: 0xf0cdbe, finWarm: 0xeca898, iri: 0.45, shine: 0.6, eye: 0xc8323e, ring: 0xf2b4ae },
  // leucistic: nearly all the pigment gone from the skin, but the eyes stay dark
  snow: { id: "snow", body: 0xedf0f1, sheen: 0xffffff, back: 0xd6dbde, belly: 0xfbfcfc, rim: 0xc6ced2, rimAmt: 0.22, fin0: 0xe2e6e8, fin1: 0xf8fafa, tail: 0xeae0de, iri: 0.4, shine: 0.55 },
  // bright metallic white, each scale a mirror: the strongest shimmer of any pet
  platinum: { id: "platinum", body: 0xe0e8eb, sheen: 0xffffff, back: 0xaebcc4, belly: 0xf6f9fa, rim: 0xa8b8c0, rimAmt: 0.38, fin0: 0xd0d8dc, fin1: 0xf4f8fa, tail: 0xe0d6d6, iri: 1, shine: 1 },
};
// the black arowana's looks: charcoal with an even color from back to belly, dark fins, and scales that catch the light
const BLACK: Record<string, AroLook> = {
  // deep gray to nearly black, with silvery highlights
  charcoal: { id: "charcoal", body: 0x2c3138, sheen: 0x464e58, back: 0x12151a, belly: 0x3e454d, rim: 0x8e98a2, rimAmt: 0.45, fin0: 0x16191e, fin1: 0x262a31, tail: 0x1c1f25, iri: 0.45, iriCols: [0x9aa4ae, 0x7e8c9a, 0xb4bcc4], iriFlank: 0.05, iriFin: 0.12, shine: 0.6 },
  blue: { id: "blue", body: 0x2b3038, sheen: 0x404a58, back: 0x11151b, belly: 0x3c434c, rim: 0x4a86c8, rimAmt: 0.45, fin0: 0x151a21, fin1: 0x232b36, tail: 0x1a2028, iri: 0.6, iriCols: [0x3c7cd0, 0x5ea6e4, 0x2e5cb0], iriFlank: 0.05, iriFin: 0.12, shine: 0.7 },
  purple: { id: "purple", body: 0x2e2e36, sheen: 0x46445a, back: 0x131218, belly: 0x403f4a, rim: 0x8660bc, rimAmt: 0.45, fin0: 0x18161e, fin1: 0x2a2633, tail: 0x1e1b25, iri: 0.6, iriCols: [0x7c50c4, 0xa274dc, 0x5c40a4], iriFlank: 0.05, iriFin: 0.12, shine: 0.7 },
  // a lighter, more metallic gray
  silverGrey: { id: "silverGrey", body: 0x646e77, sheen: 0x9aa4ac, back: 0x30373f, belly: 0x848d95, rim: 0xb4bec6, rimAmt: 0.45, fin0: 0x2c3138, fin1: 0x444b54, tail: 0x353b43, iri: 0.5, iriCols: [0xc0c8ce, 0xa2b6c8, 0xc6bed0], iriFlank: 0.05, iriFin: 0.12, shine: 0.75 },
};
/** the black arowana's color varies from fish to fish: its body colors scaled a little darker or lighter */
function intensity(L: AroLook, seed: number): [AroLook, number] {
  const step = Math.floor((((seed * 2654435761) >>> 0) / 2 ** 32) * 5); // 0..4, so fish share a few models
  const k = 0.82 + step * 0.09;
  const sc = (h: number) => tmpColor.setHex(h).multiplyScalar(k).getHex();
  return [{ ...L, body: sc(L.body), sheen: sc(L.sheen), back: sc(L.back), belly: sc(L.belly), fin0: sc(L.fin0), fin1: sc(L.fin1), tail: sc(L.tail) }, step];
}
// the Asian arowana's looks, from the commonest to the rarest. Ids from before Highback and RTG are kept: "golden" is
// the Crossback.
const ASIAN: Record<string, AroLook> = {
  // greenish silver, the scales rimmed in dark olive: the plainest of them
  green: { id: "green", body: 0xb4c2a8, sheen: 0xdfe8d2, back: 0x44583e, belly: 0xe2e8d6, rim: 0x3e5236, rimAmt: 0.75, fin0: 0x7c8e74, fin1: 0xbccab2, tail: 0x8a9c7e, shine: 0.5 },
  // Red Tail Golden: gold on the lower and middle rows, the top rows and back dark; red-orange fins and tail
  rtg: { id: "rtg", body: 0xe0bc58, sheen: 0xfff0b4, back: 0x45452f, backTop: 0.45, belly: 0xf6e6b4, rim: 0xd49a1c, rimAmt: 0.6, fin0: 0xa84a28, fin1: 0xe0905a, tail: 0xc04420, reach: 0.42, shine: 0.6 },
  // Highback Golden: gold up to the top row of scales, but the ridge of the back and the lowest rows stay darker
  highback: { id: "highback", body: 0xe2be56, sheen: 0xfff0b0, back: 0x3e3f2c, backTop: 0.64, belly: 0xf2e2b0, rim: 0xd69c18, rimAmt: 0.65, fin0: 0xb89a52, fin1: 0xe6d29a, tail: 0xc8a454, reach: 0.7, lowDark: 0.5, shine: 0.6 },
  // Crossback Golden: bright metallic gold on every row, right across the back
  golden: { id: "golden", body: 0xdcb64c, sheen: 0xffeca4, back: 0xc49430, backTop: 0.55, belly: 0xf6e4a8, rim: 0xc88c14, rimAmt: 0.75, fin0: 0xd6b25a, fin1: 0xf2e0a4, tail: 0xd8a446, shine: 0.65 },
  // Super Red: deep red scales, with red fins, tail and gill covers
  red: { id: "red", body: 0xb4523a, sheen: 0xe89a7c, back: 0x501a12, belly: 0xe2b49e, rim: 0xb41a0e, rimAmt: 1, fin0: 0xb42c1a, fin1: 0xe8664a, tail: 0xc4261a, gill: 0xc42a1a, shine: 0.6 },
};

/** the shimmer colors of an arowana's scales: pink, green and pale blue, drifting into one another along the fish */
const IRI = [0xf2bcd4, 0xbfe8cc, 0xbcd8f2];
/** blend `o` toward the shimmer color at phase `ph` (any number: it wraps), by `amt` */
function shimmer(o: Color, ph: number, amt: number, cols: readonly number[] = IRI) {
  const k = ((ph % 3) + 3) % 3;
  const i = Math.floor(k);
  tmpColor.setHex(cols[i]).lerp(tmpColor2.setHex(cols[(i + 1) % 3]), sm(k - i, 0.2, 0.8));
  o.lerp(tmpColor, amt);
}

/** the body plan of each species */
interface AroForm {
  shape: LifeDesign["shape"];
  /** scale rows from back to belly, and scales along the flank */
  rows: number;
  cols: number;
  tail: EdgePoint[];
  dorsal: { from: number; rays: number; edge: EdgePoint[] };
  anal: { from: number; rays: number; edge: EdgePoint[] };
  pelvic: number;
  tailRays: number;
}
/** long and tapering like a blade: a flat back, a belly line that rises to a tiny tail, and fins running all the way to it */
const SILVER_FORM: AroForm = {
  shape: {
    t: [0, 0.05, 0.13, 0.27, 0.42, 0.57, 0.7, 0.81, 0.89, 0.945, 0.98, 1],
    top: [0.026, 0.03, 0.044, 0.064, 0.076, 0.081, 0.081, 0.077, 0.069, 0.058, 0.048, 0.036],
    bot: [-0.022, -0.026, -0.045, -0.079, -0.102, -0.112, -0.112, -0.104, -0.085, -0.052, -0.012, 0.018],
    w: [0.007, 0.013, 0.02, 0.029, 0.037, 0.042, 0.044, 0.042, 0.037, 0.028, 0.019, 0.009],
    ridge: 0.15,
  },
  rows: 9.5,
  cols: 35,
  tail: [[0, 0.055, -0.555], [0.2, 0.062, -0.6], [0.5, 0, -0.635], [0.8, -0.062, -0.6], [1, -0.055, -0.555]],
  tailRays: 13,
  dorsal: { from: 0.46, rays: 42, edge: [[0, 0.108, -0.09], [0.1, 0.13, -0.15], [0.35, 0.146, -0.28], [0.65, 0.14, -0.42], [0.86, 0.112, -0.535], [1, 0.062, -0.56]] },
  anal: { from: 0.545, rays: 50, edge: [[0, -0.145, -0.01], [0.1, -0.172, -0.07], [0.35, -0.186, -0.22], [0.65, -0.164, -0.38], [0.86, -0.122, -0.515], [1, -0.07, -0.54]] },
  pelvic: 0.6,
};
/** deeper and stockier, with fewer, bigger scales, short fins set far back and a big rounded tail */
const ASIAN_FORM: AroForm = {
  shape: {
    t: [0, 0.05, 0.13, 0.27, 0.42, 0.57, 0.7, 0.81, 0.89, 0.945, 0.98, 1],
    top: [0.05, 0.053, 0.068, 0.092, 0.106, 0.111, 0.108, 0.1, 0.086, 0.069, 0.054, 0.036],
    bot: [-0.044, -0.048, -0.074, -0.118, -0.142, -0.15, -0.146, -0.13, -0.102, -0.062, -0.018, 0.014],
    w: [0.01, 0.019, 0.03, 0.044, 0.053, 0.058, 0.059, 0.056, 0.048, 0.036, 0.024, 0.011],
    ridge: 0.2,
  },
  rows: 6.5,
  cols: 22,
  tail: [[0, 0.13, -0.625], [0.14, 0.158, -0.7], [0.32, 0.105, -0.765], [0.5, 0, -0.79], [0.68, -0.105, -0.765], [0.86, -0.158, -0.7], [1, -0.13, -0.625]],
  tailRays: 18,
  dorsal: { from: 0.3, rays: 20, edge: [[0, 0.18, -0.27], [0.16, 0.215, -0.33], [0.45, 0.22, -0.43], [0.75, 0.185, -0.53], [1, 0.1, -0.545]] },
  anal: { from: 0.4, rays: 26, edge: [[0, -0.225, -0.17], [0.14, -0.262, -0.24], [0.42, -0.26, -0.38], [0.74, -0.2, -0.52], [1, -0.095, -0.545]] },
  pelvic: 0.52,
};

export function arowanaDesign(species: "arowana" | "asianArowana" | "blackArowana", variant?: string, seed = 0): LifeDesign {
  const asian = species === "asianArowana";
  let L = asian ? ASIAN[variant ?? "green"] ?? ASIAN.green : species === "blackArowana" ? BLACK[variant ?? "charcoal"] ?? BLACK.charcoal : SILVER[variant ?? "silver"] ?? SILVER.silver;
  let tone = "";
  if (species === "blackArowana") {
    const [l, step] = intensity(L, seed);
    L = l;
    tone = "~" + step;
  }
  const cols = L.iriCols ?? IRI, F = asian ? ASIAN_FORM : SILVER_FORM;
  // a red-orange wash toward the back of the silver's fins, and a sheen that drifts along the long dorsal and anal
  // fins (strongest out toward their edges): pink, green and pale blue on the silver; silver, blue or violet on the black
  const warm = L.finWarm, iri = L.iri ?? 0;
  const fin = (root: number): FinPaint => (_s, u, _y, z, o) => {
    o.setHex(root).lerp(tmpColor.setHex(L.fin1), u * 0.75);
    if (warm !== undefined) o.lerp(tmpColor.setHex(warm), sm(-z, 0.05, 0.55) * (0.2 + 0.25 * u));
    if (iri) shimmer(o, z * 9 + u * 1.5, iri * (L.iriFin ?? 0.42) * 0.8 * sm(u, 0.15, 0.7), cols);
    return 1.2;
  };
  const eye = asian ? 0.026 : 0.0235, chin = F.shape.bot[11];
  return {
    id: species,
    key: `${species}-${L.id}${tone}`,
    shape: F.shape,
    res: [120, 40, 0.6],
    scales: { rows: F.rows, cols: F.cols, edge: 0.3, to: 0.84, rim: L.rim, rimAmt: L.rimAmt * (species === "blackArowana" ? 0.45 : 0.75) },
    gleam: L.sheen,
    gill: { t: 0.868, y: -0.012, back: 0.075, up: asian ? 0.092 : 0.074 },
    // the mouth opens upward: its line climbs from below the eye to the tip of the snout, the lower jaw outside the upper
    mouth: { t: 0.928, y: asian ? -0.018 : -0.012, lip: F.shape.top[11] - 0.004 },
    jaw: { out: 0.012, wide: 0.003 },
    nostril: { t: 0.988, y: F.shape.top[10] - 0.008 },
    eye: { t: 0.94, y: asian ? 0.03 : 0.028, r: eye, iris: L.ring ?? 0xc8a850, rim: 0x1e1c18, pupil: 0.5, out: 0.32, dark: L.eye },
    // a stiff body: only the rear bends, the long fins do the rest of the work
    wave: { k: 2.6, front: 0.1, amp: 0.55, start: 0.5 },
    shine: L.shine,
    sheen: 0.08 + 0.22 * iri,
    web: asian || species === "blackArowana" ? 0.93 : 0.78,

    skin(at, o) {
      const { t, v, x } = at;
      o.setHex(L.body).lerp(tmpColor.setHex(L.sheen), sm(1 - Math.abs(v + 0.05), 0.1, 0.9) * 0.55);
      const back = sm(v, L.backTop ?? 0.45, 0.98);
      o.lerp(tmpColor.setHex(L.back), back * 0.85);
      o.lerp(tmpColor.setHex(L.belly), sm(-v, 0.45, 0.95) * 0.9);
      const scales = 1 - sm(t, 0.8, 0.88);
      // the golden Asian arowanas: above the gold's reach the scales stay dark, and on the Highback the lowest rows too
      let dull = back * 0.5;
      if (L.reach !== undefined) {
        const top = sm(v, L.reach, L.reach + 0.22) * scales;
        o.lerp(tmpColor.setHex(L.back), top * 0.8);
        dull = Math.max(dull, top * 0.7);
      }
      if (L.lowDark) o.lerp(tmpColor.setHex(L.back), sm(-v, 0.5, 0.78) * L.lowDark * scales);
      if (L.gill !== undefined) o.lerp(tmpColor.setHex(L.gill), sm(t, 0.79, 0.83) * (1 - sm(t, 0.92, 0.97)) * (1 - sm(v, 0.15, 0.5)) * 0.8);
      // the scales catch the light: pink, green and pale blue on the silver; silver, blue or violet on the black
      if (iri) shimmer(o, t * 7 + v * 1.2 + x * 6, iri * ((L.iriFlank ?? 0.3) + 0.1) * (0.4 + 0.6 * sm(Math.abs(v), 0.2, 0.75)) * scales, cols);
      // the head is bare, hard skin, a little darker on top
      o.lerp(tmpColor.setHex(L.back), sm(t, 0.88, 0.97) * sm(v, -0.1, 0.8) * 0.4);
      at.gleam = scales * (1 - dull) * sm(v, -0.9, -0.3) * 0.35;
      return MathUtils.clamp(0.55 + 0.45 * L.shine, 0, 1) * (1 - dull * 0.8) * (0.7 + 0.3 * scales);
    },

    fins: [
      { on: "tail", from: 1, to: -1, rays: F.tailRays, bow: 0.02, edge: F.tail, paint: fin(L.tail) },
      { on: "top", from: F.dorsal.from, to: 0.06, rays: F.dorsal.rays, bow: 0.1, sunk: 0.012, edge: F.dorsal.edge, paint: fin(asian ? L.tail : L.fin0) },
      { on: "bottom", from: F.anal.from, to: 0.05, rays: F.anal.rays, bow: 0.1, sunk: 0.012, edge: F.anal.edge, paint: fin(asian ? L.tail : L.fin0) },
    ],
    // long pectorals set low behind the gill covers, sweeping back along the belly
    pectoral: { t: 0.79, y: asian ? -0.098 : -0.08, len: asian ? 0.2 : 0.19, width: 0.075, paint: fin(L.fin0), off: 0.35, drop: 0.12 },
    pelvic: { t: F.pelvic, len: 0.075, width: 0.03, paint: fin(L.fin0), back: 0.45, splay: 0.4 },
    // two stiff feelers standing forward from the tip of the chin
    threads: [{ path: [[0.004, chin + 0.004, 0.504], [0.008, chin + 0.001, 0.524], [0.013, chin + 0.003, 0.544], [0.017, chin + 0.012, 0.56]], r: 0.0046, color: L.body, tip: L.belly }],
  };
}
