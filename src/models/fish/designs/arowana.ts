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
import type { BufferGeometry } from "three";
import { blob, tube } from "#models/critters/kit";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, sample, tmpColor } from "#models/fish/kit";

const sm = MathUtils.smoothstep;
const NOSE_UP = 0.03;
const tmpColor2 = new Color();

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

/** a part from the critter kit: unindexed and with only position / normal / color, so it merges with the fish */
function plain(g: BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "color") n.deleteAttribute(k);
  return n;
}

/** the body plan of each species: outline, scale rows and fins */
interface AroForm {
  profile: { len: number; t: number[]; h: number[]; w: number[]; y: number[] };
  /** scale rows up the flank, and scales along it */
  rows: number;
  along: number;
  /** dorsal and anal fins: where they start (body t, 1 = nose) and how far they stand out */
  dorsal: [number, number];
  anal: [number, number];
  /** tail: half height and the z of its rear edge */
  tail: [number, number];
  /** the small paired ventral (pelvic) fins: where along the belly they sit, ahead of the anal fin */
  ventral: number;
}
const SILVER_FORM: AroForm = {
  profile: {
    len: 1,
    t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
    h: [0.036, 0.068, 0.095, 0.108, 0.1, 0.075, 0.04],
    w: [0.016, 0.03, 0.048, 0.058, 0.054, 0.04, 0.016],
    // the belly sags a little and the head tips up, so the mouth faces the surface
    y: [0, -0.002, -0.006, -0.008, 0, 0.012, NOSE_UP],
  },
  rows: 7,
  along: 22,
  dorsal: [0.4, 1],
  // the anal fin starts about mid-body, a little ahead of the dorsal, and runs back to the tail
  anal: [0.52, 1],
  tail: [0.12, -0.72],
  ventral: 0.62,
};
const ASIAN_FORM: AroForm = {
  profile: {
    len: 1,
    // deeper through the middle and a thicker tail root that carries the big tail
    t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
    h: [0.052, 0.086, 0.122, 0.138, 0.126, 0.086, 0.044],
    w: [0.02, 0.034, 0.052, 0.062, 0.058, 0.042, 0.017],
    y: [0, -0.002, -0.006, -0.01, -0.002, 0.01, NOSE_UP * 0.8],
  },
  rows: 5,
  along: 15,
  dorsal: [0.34, 0.85],
  anal: [0.44, 0.85],
  tail: [0.17, -0.8],
  ventral: 0.55,
};

export function arowanaDesign(species: "arowana" | "asianArowana" | "blackArowana", variant?: string, seed = 0): FishDesign {
  const asian = species === "asianArowana";
  let L = asian ? ASIAN[variant ?? "green"] ?? ASIAN.green : species === "blackArowana" ? BLACK[variant ?? "charcoal"] ?? BLACK.charcoal : SILVER[variant ?? "silver"] ?? SILVER.silver;
  let tone = "";
  if (species === "blackArowana") {
    const [l, step] = intensity(L, seed);
    L = l;
    tone = "~" + step;
  }
  const cols = L.iriCols ?? IRI;
  const F = asian ? ASIAN_FORM : SILVER_FORM;
  const PROFILE = F.profile;
  const CLEAR0 = L.fin0, CLEAR1 = L.fin1;
  // a red-orange wash toward the back of the silver's fins, and a sheen that drifts along the long dorsal and anal
  // fins (strongest out toward their edges): pink, green and pale blue on the silver; silver, blue or violet on the black
  const warm = L.finWarm, iri = L.iri ?? 0;
  const edged: FinShade | undefined = warm === undefined && !iri ? undefined : Object.assign(
    (_y: number, z: number, u: number, _a: number, o: Color) => {
      o.setHex(CLEAR0).lerp(tmpColor.setHex(CLEAR1), u);
      if (warm !== undefined) o.lerp(tmpColor.setHex(warm), sm(-z, 0.05, 0.55) * (0.2 + 0.25 * u));
      if (iri) shimmer(o, z * 9 + u * 1.5, iri * (L.iriFin ?? 0.42) * sm(u, 0.15, 0.7), cols);
    },
    { rings: 8 },
  );
  return {
    id: species,
    key: `${species}-${L.id}${tone}`,
    shine: L.shine,
    palette: { body: [L.body, L.sheen], fin: [CLEAR0, CLEAR1] },
    profile: PROFILE,
    bodyRes: [110, 20],
    eye: { r: 0.026, ring: L.ring ?? 0xd9b45a, color: L.eye },
    // long pectorals set low behind the gill covers, near the throat, sweeping back and down along the belly
    pectoral: { scale: 1.3, c0: CLEAR0, c1: CLEAR1, t: 0.78, low: 0.72, tilt: -0.3 },
    // a stiff body: only the rear bends, the long anal fin does the rest of the work
    wave: { k: 2.6, front: 0.1, amp: 0.55, start: 0.5 },

    bodyColor({ t, vy, x }, o) {
      o.setHex(L.body);
      o.lerp(tmpColor.setHex(L.sheen), sm(1 - Math.abs(vy + 0.05), 0.1, 0.9) * 0.8);
      o.lerp(tmpColor.setHex(L.back), sm(vy, L.backTop ?? 0.45, 0.98) * 0.85);
      o.lerp(tmpColor.setHex(L.belly), sm(-vy, 0.45, 0.95) * 0.9);
      // big scales in staggered rows, each rimmed (colored rims on the red, golden and green: kept soft so it never aliases)
      const rows = F.rows;
      const row = (vy * 0.5 + 0.5) * rows;
      const r = Math.floor(row);
      const u = t * F.along + (r % 2) * 0.5;
      const cx = 0.5 - 0.5 * Math.cos((u - Math.floor(u)) * Math.PI * 2);
      const cy = 0.5 - 0.5 * Math.cos((row - r) * Math.PI * 2);
      const rim = 1 - Math.min(cx, cy) ** 0.5;
      const scales = sm(t, 0.02, 0.15) * (1 - sm(t, 0.82, 0.92)); // none on the head
      o.lerp(tmpColor.setHex(L.rim), rim * scales * L.rimAmt * 0.55);
      // the golden Asian arowanas: above the gold's reach the scales stay dark, and on the Highback the lowest rows too
      if (L.reach !== undefined) o.lerp(tmpColor.setHex(L.back), sm(vy, L.reach, L.reach + 0.22) * 0.8 * scales);
      if (L.lowDark) o.lerp(tmpColor.setHex(L.back), sm(-vy, 0.5, 0.78) * L.lowDark * scales);
      // gill covers: a plate behind the eye, its rear edge curving down the side of the head
      if (L.gill !== undefined) o.lerp(tmpColor.setHex(L.gill), sm(t, 0.79, 0.83) * (1 - sm(t, 0.9, 0.95)) * (1 - sm(vy, 0.15, 0.45)) * 0.75);
      // the scales catch the light (pink, green and pale blue on the silver; silver, blue or violet on the black), most
      // along the flank toward the long fins and on the rims of the scales
      if (iri) shimmer(o, t * 7 + vy * 1.2 + x * 6, iri * ((L.iriFlank ?? 0.3) + 0.25 * rim) * (0.4 + 0.6 * sm(Math.abs(vy), 0.2, 0.75)) * scales, cols);
      // the head is smoother and a little darker on top
      o.lerp(tmpColor.setHex(L.back), sm(t, 0.9, 0.98) * sm(vy, -0.1, 0.8) * 0.3);
    },

    fins({ top, bot, z, tz, tail, DX }) {
      // the tail: a small rounded paddle on the silver, a big rounded fan on the Asian arowana
      const [th, tl] = F.tail;
      const tailFin = tail(
        [[0.03, tz - 0.01], [th * 0.67, -0.54], [th, -0.62], [th * 0.75, tl + 0.03], [0.0, tl], [-th * 0.75, tl + 0.03], [-th, -0.62], [-th * 0.67, -0.54], [-0.03, tz - 0.01]],
        L.tail, CLEAR1, edged,
      );
      // dorsal, far back, rising to a rounded lobe near the tail (long on the silver, shorter on the Asian)
      const [d0, dk] = F.dorsal;
      const dt = (u: number) => 0.08 + (u - 0.08) * (d0 - 0.08) / 0.32; // the silver's fin stations, squeezed back to start at d0
      const dr: P2 = [top(dt(0.3)) - 0.03, z(dt(0.3))];
      const dorsal = place(
        fin(dr, [[top(d0) - 0.01, z(d0)], [top(dt(0.36)) + 0.04 * dk, z(dt(0.37))], [top(dt(0.28)) + 0.08 * dk, z(dt(0.28))], [top(dt(0.18)) + 0.09 * dk, z(dt(0.18))], [top(0.1) + 0.04 * dk, z(0.1)], [top(0.08) - 0.01, z(0.12)]], CLEAR0, CLEAR1, 28, 0.85, edged),
        dr,
        DX,
      );
      // anal fin: on the silver from just behind the belly nearly to the tail; on the Asian, a shorter, deeper fin far back
      const [a0, ak] = F.anal;
      const at = (u: number) => 0.1 + (u - 0.1) * (a0 - 0.1) / 0.54;
      const ar: P2 = [bot(at(0.36)) + 0.03, z(at(0.36))];
      const anal = place(
        fin(ar, [[bot(a0) + 0.01, z(a0)], [bot(at(0.58)) - 0.05 * ak, z(at(0.56))], [bot(at(0.44)) - 0.08 * ak, z(at(0.42))], [bot(at(0.28)) - 0.09 * ak, z(at(0.26))], [bot(0.14) - 0.05 * ak, z(0.13)], [bot(0.1) + 0.01, z(0.14)]], CLEAR0, CLEAR1, 40, 0.85, edged),
        ar,
        -DX,
      );
      // small ventral pair under the belly, ahead of the anal fin, each splayed a little out to its side
      const v = F.ventral;
      const vr: P2 = [bot(v) + 0.02, z(v)];
      const ventrals = [1, -1].map((s) => place(fin(vr, [[bot(v + 0.02) + 0.01, z(v + 0.02)], [bot(v - 0.01) - 0.045, z(v - 0.04)], [bot(v - 0.05) - 0.05, z(v - 0.09)], [bot(v - 0.06) + 0.01, z(v - 0.06)]], CLEAR0, CLEAR1, 14), vr, s * 0.008, 0, s * 0.45));

      // the lower jaw juts ahead of the snout and tilts up; two barbels hang from its tip
      const nose = z(1);
      const jawY = sample(PROFILE.y, PROFILE.t, 1) - 0.034;
      const jaw = blob([0, jawY + 0.012, nose - 0.06], [0.034, 0.03, 0.12], (_x, y, _z, o) => o.setHex(L.body).lerp(tmpColor.setHex(L.belly), sm(-y, 0.0, 0.8) * 0.6), [-0.22, 0, 0], [16, 12]);
      const barbels = [1, -1].flatMap((s) => tube([[s * 0.01, jawY + 0.03, nose + 0.035], [s * 0.016, jawY + 0.02, nose + 0.07], [s * 0.022, jawY - 0.0, nose + 0.095]], 0.0055, 0.0016, 0xc4b8a0, 5));
      return [tailFin, dorsal, anal, ...ventrals, plain(jaw), ...barbels.map(plain)];
    },
  };
}
