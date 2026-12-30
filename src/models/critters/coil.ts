// Coiled snail shells, lifelike: a tube that grows as it winds round an axis, as a real shell does, each whorl the same
// share smaller than the next one out and lapping over it, so the seams between them come by themselves. The opening has
// a lip with some thickness and a smooth inside, closed further in by the snail's door (operculum) or a dark hollow.
// Every point knows how many whorls back from the lip it is and where on the whorl it sits (aSkin), and skin.ts paints
// growth lines, bands and spots from that, per pixel.
import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Matrix4, Vector3 } from "three";
import { valueNoise } from "./kit";
import { SPIRE } from "./skin";

export interface Coil {
  /** whorls from the lip to the tip, and how many times bigger each is than the one before */
  turns: number;
  grows: number;
  /** the middle of the opening: how far out from the axis, and how far below the tip */
  out: number;
  drop: number;
  /** half the opening's width (away from the axis) and half its height (along the axis) */
  a: number;
  b: number;
  /** +1: winds to the right, as nearly all snails do; -1: to the left (bladder snails) */
  dir: 1 | -1;
  /** squarer shoulder above 0; how much the base draws in toward a point */
  shoulder?: number;
  base?: number;
  /** raised ribs across the whorl: how many in a turn, and how high (a share of the whorl) */
  ribs?: [number, number];
  /** the lip widens a little like a horn */
  flare?: number;
  /** how far the oldest whorls are worn down: from this many whorls back */
  worn?: number;
  /** points round the whorl, rings in the last turn and in the smallest ones */
  round: number;
  rings: [number, number];
  /** its ground color, `k` whorls back and `v` across the whorl (0 at the seam above .. 1 at the base) */
  paint: (k: number, v: number, o: Color) => void;
  /** the inside by the lip, and the door (or the dark) further in */
  inside: number;
  door: number;
}

const { smoothstep, lerp } = MathUtils;
/** how thick the lip is, as a share of the opening */
const THICK = 0.05;
const _i = new Color();

/**
 * The shell in its own frame, 1 long (or 1 across, for a flat coil): the axis is +z, its tip the end; the opening's middle
 * lies toward +x. `lip` is where that middle ends up.
 */
export function coil(c: Coil): { geo: BufferGeometry; lip: Vector3 } {
  const { turns, grows, out, drop, a, b, dir, shoulder = 0, base = 0, ribs, flare = 0, worn = 99 } = c;
  // points round the whorl, crowded on the outside, which shows: from the seam above, over the side, to the base and back
  const angles: number[] = [], outer = Math.round(c.round * 0.76), inner = c.round - outer;
  for (let i = 0; i < outer; i++) angles.push(lerp(1.9, -1.9, i / outer));
  for (let i = 0; i < inner; i++) angles.push(lerp(-1.9, 1.9 - Math.PI * 2, i / inner));
  // rings: up the inside to the lip, round its edge, then along the outside to the tip
  // (the last inside ring is there twice: once as the inside, once as the start of the lip)
  const rows: [number, number, boolean?][] = [0.3, 0.2, 0.12, 0.06, 0.02, 0.004].map((k) => [k, 1, true]);
  rows.push([0.004, 1], [0, 0.55]);
  let k = 0;
  while (k < turns) {
    rows.push([k, 0]);
    k += 1 / lerp(c.rings[0], c.rings[1], smoothstep(k, 0.8, Math.min(turns, 4.5)));
  }
  rows.push([turns, 0]);
  const pos: number[] = [], col: number[] = [], skin: number[] = [], idx: number[] = [], o = new Color(), deep = new Color(c.door);
  const point = (k: number, phi: number, within: number) => {
    const s = Math.pow(grows, -k), up = Math.sin(phi), side = Math.cos(phi);
    let w = a * (1 - THICK * 2.2 * within), h = b * (1 - THICK * 1.6 * within);
    if (flare) {
      const f = 1 + flare * Math.exp(-k / 0.035);
      w *= f;
      h *= f;
    }
    // a fuller shoulder just under the seam, and a base that narrows
    let x = side * w, y = up * h;
    if (up > 0 && side > 0) {
      const f = 1 + shoulder * 0.42 * Math.pow(Math.sin(phi * 2), 2);
      x *= f;
      y *= f;
    }
    if (up < 0) x *= 1 - base * up * up;
    let r = out + x, z = -drop + y;
    if (ribs && within === 0) {
      const live = smoothstep(k, 0.12, 0.5) * (1 - smoothstep(-up, 0.1, 0.85));
      const f = 1 + ribs[1] * live * (Math.pow(0.5 + 0.5 * Math.cos(k * ribs[0] * Math.PI * 2 + up * 0.5), 1.6) - 0.4);
      r = out + x * f;
    }
    r = Math.max(r, 0.002);
    // no two whorls grow quite alike
    const u = 1 + (within ? 0 : 0.012 * (valueNoise(k * 7, up * 1.5, side, 4) - 0.5));
    return [r * s * u, z * s] as const;
  };
  rows.forEach(([k, within, inside], row) => {
    const th = dir * k * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th), last = row === rows.length - 1;
    for (const phi of angles) {
      const [r, z] = point(k, phi, within);
      pos.push(last ? 0 : r * cs, last ? 0 : r * sn, last ? -drop * Math.pow(grows, -k) * 0.6 : z);
      // 0 at the seam above, 1 at the base; back again round the hidden side
      const f = phi < -Math.PI ? phi + Math.PI * 2 : phi, v = f >= -Math.PI / 2 && f <= Math.PI / 2 ? 0.5 - f / Math.PI : f > 0 ? (f - Math.PI / 2) / Math.PI : 1 - (-f - Math.PI / 2) / Math.PI;
      if (inside) {
        o.setHex(c.inside).lerp(deep, smoothstep(k, 0.03, 0.24) * 0.85);
        skin.push(k, v, 0, 0);
      } else {
        c.paint(k, v, o);
        if (within) o.lerp(_i.setHex(c.inside), within);
        skin.push(k, v, smoothstep(k, worn, worn + 1.6), SPIRE);
      }
      col.push(o.r, o.g, o.b);
    }
  });
  const n = angles.length;
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) {
    const p = r * n + i, q = r * n + ((i + 1) % n);
    if (dir > 0) idx.push(p, q, p + n, q, q + n, p + n);
    else idx.push(p, p + n, q, q, p + n, q + n);
  }
  // the door, just inside the lip
  const seal = pos.length / 3, dk = 0.1, ds = Math.pow(grows, -dk), dt = dir * dk * Math.PI * 2, DR = 7;
  for (let j = 0; j <= DR; j++) for (let i = 0; i < n; i++) {
    const t = j / DR, [r, z] = point(dk, angles[i], 1), cr = out * ds, cz = -drop * ds;
    const rr = lerp(cr, r, t);
    pos.push(rr * Math.cos(dt), rr * Math.sin(dt), lerp(cz, z, t));
    // horn laid down ring by ring round a point off its middle
    o.setHex(c.door).multiplyScalar(0.72 + 0.3 * t + 0.16 * Math.sin(t * 34));
    col.push(o.r, o.g, o.b);
    skin.push(0, 0, 0, 0);
  }
  for (let j = 0; j < DR; j++) for (let i = 0; i < n; i++) {
    const p = seal + j * n + i, q = seal + j * n + ((i + 1) % n);
    if (dir > 0) idx.push(p, q, p + n, q, q + n, p + n);
    else idx.push(p, p + n, q, q, p + n, q + n);
  }
  // make it 1 long, or 1 across if it is flat
  const box = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) {
    box[(i % 3) * 2] = Math.min(box[(i % 3) * 2], pos[i]);
    box[(i % 3) * 2 + 1] = Math.max(box[(i % 3) * 2 + 1], pos[i]);
  }
  const size = 1 / Math.max(box[1] - box[0], box[3] - box[2], box[5] - box[4]);
  for (let i = 0; i < pos.length; i++) pos[i] *= size;
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new Float32BufferAttribute(col, 3));
  geo.setAttribute("aSkin", new Float32BufferAttribute(skin, 4));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return { geo, lip: new Vector3(out * size, 0, -drop * size) };
}
/**
 * Turns a coil the way its snail carries it: `tip` the way the spire points, `open` the way the opening faces (and the
 * shell grows). A shell that winds to the right carries its spire on the snail's right, which is -X here.
 */
export function carry(dir: 1 | -1, tip: Vector3, open: Vector3): Matrix4 {
  const w = tip.clone().normalize(), g = open.clone().addScaledVector(w, -open.dot(w)).normalize();
  const u = new Vector3().crossVectors(w, g).multiplyScalar(dir), v = g.multiplyScalar(-dir);
  return new Matrix4().makeBasis(u, v, w);
}
