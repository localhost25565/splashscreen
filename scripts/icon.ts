// Procedural app icon and favicon: fills the logo's shapes (src/ui/logo.ts) pixel by pixel and encodes them as PNG. No image
// files live in the repo; icons are generated at build time.
import { deflateSync } from "node:zlib";
import { LOGO, MARK, mark, weightFor, type Layer, type Weight } from "#ui/logo";

/**
 * app: the night-green square for Android and desktop, which cut it to their own shape: the mark stays inside the circle
 *   every shape keeps (a "maskable" icon).
 * ios: the mark on nothing at all. A web app has only one icon on iOS and can't give it a light and a dark version, but iOS
 *   puts a background of its own behind the clear part of an icon. Which one (white, black, dark gray, a tint) differs by version
 *   and by the Home Screen's look, so the mark has to stand on any of them: a dark edge holds it on white, and its cream
 *   frame on black.
 * tab: a small rounded square for the browser's tab, light or dark. Always the simplest drawing: a sharp screen gives it more
 *   pixels, not more room.
 */
export type IconKind = "app" | "ios" | "tab";
interface Look {
  /** the mark's height, as a share of the icon's */
  tall: number;
  /** the background, and its corners' radius as a share of the icon */
  ground?: string; round?: number;
  /** the dark line round the mark (see mark()) */
  edge?: number;
  weight?: Weight;
}
const LOOKS: Record<IconKind, Look> = {
  app: { tall: 0.72, ground: LOGO.night },
  ios: { tall: 0.76, edge: 11 },
  tab: { tall: 0.86, ground: LOGO.night, round: 0.195, weight: "tiny" },
};

/** each pixel is worked out from this many rows, each with exact edges across */
const ROWS = 8;

/** paint one shape over the picture (red, green, blue, opacity, each 0..1, colors already multiplied by the opacity) */
function fill(px: Float32Array, size: number, { fill, rings }: Layer) {
  const rgb = [1, 3, 5].map((i) => parseInt(fill.slice(i, i + 2), 16) / 255);
  const row = new Float32Array(size), cuts: number[] = [];
  for (let y = 0; y < size; y++) {
    row.fill(0);
    for (let k = 0; k < ROWS; k++) {
      // where the shape's outline crosses this row: inside between the 1st and 2nd crossing, the 3rd and 4th…
      const at = y + (k + 0.5) / ROWS;
      cuts.length = 0;
      for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [x0, y0] = r[j], [x1, y1] = r[i];
        if (y0 <= at !== y1 <= at) cuts.push(x0 + ((at - y0) / (y1 - y0)) * (x1 - x0));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        const a = Math.max(0, cuts[i]), b = Math.min(size, cuts[i + 1]);
        for (let x = Math.floor(a); x < b; x++) row[x] += (Math.min(b, x + 1) - Math.max(a, x)) / ROWS;
      }
    }
    for (let x = 0; x < size; x++) {
      const a = Math.min(1, row[x]);
      if (a <= 0) continue;
      const o = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) px[o + c] = rgb[c] * a + px[o + c] * (1 - a);
      px[o + 3] = a + px[o + 3] * (1 - a);
    }
  }
}

/** a square with round corners */
function square(size: number, r: number): [number, number][] {
  const out: [number, number][] = [];
  for (let q = 0; q < 4; q++) for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (1 + q / 2 + i / 24);
    out.push([(q === 1 || q === 2 ? size - r : r) + Math.cos(a) * r, (q >= 2 ? size - r : r) + Math.sin(a) * r]);
  }
  return out;
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Uint8Array) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array) {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** Render a size×size PNG. Only a kind with no background, or with round corners, gets an opacity channel. */
export function iconPng(size: number, kind: IconKind = "app"): Uint8Array {
  const look = LOOKS[kind], px = new Float32Array(size * size * 4);
  if (look.ground) fill(px, size, { fill: look.ground, rings: [square(size, size * (look.round ?? 0))] });
  const tall = size * look.tall, k = tall / MARK.h, weight = look.weight ?? weightFor(tall);
  // the tiny drawing is a triangle on its point: centered by its box it would look too high
  const drop = weight === "tiny" ? 13 : 0;
  for (const l of mark(weight, look.edge)) {
    fill(px, size, { fill: l.fill, rings: l.rings.map((r) => r.map(([x, y]) => [size / 2 + (x - 256) * k, size / 2 + (y - 256 + drop) * k])) });
  }

  const clear = !look.ground || !!look.round, ch = clear ? 4 : 3;
  const raw = new Uint8Array(size * (size * ch + 1));
  for (let y = 0, o = 0, i = 0; y < size; y++) {
    raw[o++] = 0; // filter: none
    for (let x = 0; x < size; x++, i += 4) {
      const a = px[i + 3];
      for (let c = 0; c < 3; c++) raw[o++] = a ? Math.round((px[i + c] / a) * 255) : 0;
      if (clear) raw[o++] = Math.round(a * 255);
    }
  }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, size);
  dv.setUint32(4, size);
  ihdr.set([8, clear ? 6 : 2, 0, 0, 0], 8); // 8-bit RGB, with opacity or without
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}
