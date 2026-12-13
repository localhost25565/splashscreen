// Arowanas: long, flat-sided surface hunters with big mirror-like scales, a steep head with an upturned mouth (the
// lower jaw juts out ahead of the snout) and two chin barbels.
// - Silver arowana (Osteoglossum): slender and tapering, with very long dorsal and anal fins that run back into a
//   small tail, and many rows of smaller scales.
// - Black arowana (Osteoglossum ferreirai, the Rio Negro): the silver's body plan, but blue-gray with a dark back,
//   faint orange-rimmed scales and dark fins edged with yellow-orange.
// - Asian arowana (Scleropages; green, golden, super red): deeper, with five rows of huge colored-rimmed scales,
//   shorter fins set far back and a big rounded fan of a tail.
import { MathUtils } from "three";
import type { BufferGeometry, Color } from "three";
import { blob, tube } from "#models/critters/kit";
import type { FinShade, FishDesign, P2 } from "#models/fish/kit";
import { fin, place, sample, tmpColor } from "#models/fish/kit";

const sm = MathUtils.smoothstep;
const NOSE_UP = 0.03;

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
  /** a colored band along the edges of the dorsal, anal and tail fins */
  finEdge?: number;
}
const SILVER: AroLook = { id: "silver", body: 0xcbd5d8, sheen: 0xf4f8f8, back: 0x748a92, belly: 0xf0f4f3, rim: 0x8fa4aa, rimAmt: 0.3, fin0: 0xaebcbe, fin1: 0xe0e8e8, tail: 0xc9b0aa };
const BLACK: AroLook = { id: "black", body: 0x56646f, sheen: 0x93a3ad, back: 0x161d26, belly: 0xc9d0d0, rim: 0xd0905c, rimAmt: 0.5, fin0: 0x262a32, fin1: 0x3c424c, tail: 0x2c3038, finEdge: 0xe8a032 };
const ASIAN: Record<string, AroLook> = {
  green: { id: "green", body: 0xb6c7a8, sheen: 0xe6f0d0, back: 0x4f6a52, belly: 0xe4ecd8, rim: 0x5f8a4a, rimAmt: 0.55, fin0: 0x8aa488, fin1: 0xcfdcc4, tail: 0x9db08e },
  golden: { id: "golden", body: 0xd8bc6c, sheen: 0xfff0b4, back: 0x8f7230, belly: 0xf6e8b8, rim: 0xb88a22, rimAmt: 0.65, fin0: 0xd6b45e, fin1: 0xf2e2a8, tail: 0xd9a64a },
  red: { id: "red", body: 0xc9886a, sheen: 0xf4c8a8, back: 0x6a2418, belly: 0xefcdb8, rim: 0xc42a14, rimAmt: 0.85, fin0: 0xc43a24, fin1: 0xf08a6a, tail: 0xd0301c },
};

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
  anal: [0.64, 1],
  tail: [0.12, -0.72],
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
};

export function arowanaDesign(species: "arowana" | "asianArowana" | "blackArowana", variant?: string): FishDesign {
  const asian = species === "asianArowana";
  const L = asian ? ASIAN[variant ?? "green"] ?? ASIAN.green : species === "blackArowana" ? BLACK : SILVER;
  const F = asian ? ASIAN_FORM : SILVER_FORM;
  const PROFILE = F.profile;
  const CLEAR0 = L.fin0, CLEAR1 = L.fin1;
  // dark fins that brighten to a yellow-orange band along the edge (black arowana)
  const edge = L.finEdge;
  const edged: FinShade | undefined = edge === undefined ? undefined : Object.assign(
    (_y: number, _z: number, u: number, _a: number, o: Color) => { o.setHex(CLEAR0).lerp(tmpColor.setHex(CLEAR1), u).lerp(tmpColor.setHex(edge), sm(u, 0.72, 0.9)); },
    { rings: 8 },
  );
  return {
    id: species,
    key: `${species}-${L.id}`,
    shine: L.id === "silver" ? 0.8 : L.id === "black" ? 0.6 : 0.55,
    palette: { body: [L.body, L.sheen], fin: [CLEAR0, CLEAR1] },
    profile: PROFILE,
    bodyRes: [110, 20],
    eye: { r: 0.026, ring: 0xd9b45a },
    pectoral: { scale: 1.3, c0: CLEAR0, c1: CLEAR1 },
    // a stiff body: only the rear bends, the long anal fin does the rest of the work
    wave: { k: 2.6, front: 0.1, amp: 0.55, start: 0.5 },

    bodyColor({ t, vy, x }, o) {
      o.setHex(L.body);
      o.lerp(tmpColor.setHex(L.sheen), sm(1 - Math.abs(vy + 0.05), 0.1, 0.9) * 0.8);
      o.lerp(tmpColor.setHex(L.back), sm(vy, 0.45, 0.98) * 0.85);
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
      o.lerp(tmpColor.setHex(0xa8c4c8), 0.1 * (1 - Math.abs(vy)) * scales * (0.5 + 0.5 * Math.sin(t * 9 + x * 20)) * (L.id === "silver" ? 1 : 0.4));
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
      // small ventral pair
      const vr: P2 = [bot(0.55) + 0.02, z(0.55)];
      const ventral = place(fin(vr, [[bot(0.58) + 0.01, z(0.58)], [bot(0.54) - 0.06, z(0.5)], [bot(0.48) - 0.07, z(0.43)], [bot(0.46) + 0.01, z(0.47)]], CLEAR0, CLEAR1, 14), vr, 0.03);

      // the lower jaw juts ahead of the snout and tilts up; two barbels hang from its tip
      const nose = z(1);
      const jawY = sample(PROFILE.y, PROFILE.t, 1) - 0.034;
      const jaw = blob([0, jawY + 0.012, nose - 0.06], [0.034, 0.03, 0.12], (_x, y, _z, o) => o.setHex(L.body).lerp(tmpColor.setHex(L.belly), sm(-y, 0.0, 0.8) * 0.6), [-0.22, 0, 0], [16, 12]);
      const barbels = [1, -1].flatMap((s) => tube([[s * 0.01, jawY + 0.03, nose + 0.035], [s * 0.016, jawY + 0.02, nose + 0.07], [s * 0.022, jawY - 0.0, nose + 0.095]], 0.0055, 0.0016, 0xc4b8a0, 5));
      return [tailFin, dorsal, anal, ventral, plain(jaw), ...barbels.map(plain)];
    },
  };
}
