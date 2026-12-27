// The saltwater scenery's growth: sea fans, plate corals, tube sponges, mats of button polyps and soft finger corals.
// (Branching staghorn and mushroom corals are the item models, reused.)
import { Color, Vector3, type BufferGeometry } from "three";
import { valueNoise } from "#models/critters/kit";
import { rng } from "#models/geo";
import { Mesher, path } from "./mesher";

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const TAU = Math.PI * 2;
const _c = new Color();

/** a sea fan: one flat net of branches, forking and joining, that waves as a whole */
export function seaFan(seed: number, lo: number, hi: number): BufferGeometry {
  const r = rng(seed), m = new Mesher();
  const grow = (from: Vector3, a: number, len: number, rad: number, depth: number) => {
    const bend = (r() - 0.5) * 0.35, end = v(from.x + Math.sin(a + bend) * len, from.y + Math.cos(a + bend) * len, from.z + (r() - 0.5) * 0.05);
    const pts = path([from, from.clone().lerp(end, 0.5).add(v(Math.cos(a) * bend * len * 0.3, 0, 0)), end], 5);
    m.tube(pts, 5, (u) => rad * (1 - 0.35 * u), (_u, _a, _n, p, o) => o.setHex(lo).lerp(_c.setHex(hi), Math.min(1, p.y / 1.3)));
    if (depth <= 0) return;
    const kids = depth > 3 ? 3 : 2;
    for (let i = 0; i < kids; i++) {
      const t = (i + 0.5) / kids - 0.5;
      grow(end.clone().lerp(from, 0.05 + 0.25 * r()), a + t * 1.15 + (r() - 0.5) * 0.25, len * (0.72 + r() * 0.16), rad * 0.68, depth - 1);
    }
  };
  grow(v(0, -0.08, 0), 0, 0.4, 0.035, 5);
  return m.build();
}

/** plate coral: thin wavy shelves in tiers, paler along the growing rim */
export function plates(seed: number, lo: number, rim: number): BufferGeometry {
  const r = rng(seed), m = new Mesher();
  m.sway = (y) => y;
  const c = new Color();
  for (let t = 0; t < 4; t++) {
    const y = 0.08 + t * 0.17, R = 0.52 - t * 0.09, cx = (r() - 0.5) * 0.2, cz = (r() - 0.5) * 0.16, ph = r() * 6;
    // top and underside, meeting at the rim, so the shelf is a closed shape
    const rings = 6, seg = 34, start: number[] = [];
    for (const side of [1, -1]) {
      start.push(-1);
      for (let i = 0; i <= rings; i++) {
        const u = i / rings;
        for (let j = 0; j < seg; j++) {
          const a = (j / seg) * TAU, wob = 1 + 0.16 * Math.sin(a * 3 + ph) + 0.08 * Math.sin(a * 7 + ph * 2);
          const thick = 0.035 * (1 - u * u);
          const p = v(cx + Math.cos(a) * R * u * wob, y + 0.16 * u * u + 0.03 * Math.sin(a * 5 + ph) * u + thick * side - (side < 0 ? 0.12 * (1 - u) : 0), cz + Math.sin(a) * R * u * wob);
          c.setHex(lo).lerp(_c.setHex(rim), Math.pow(u, 5)).multiplyScalar((0.75 + 0.5 * valueNoise(p.x * 9, 3, p.z * 9, seed)) * (side > 0 ? 1 : 0.55));
          const k = m.vert(p, c);
          if (start[start.length - 1] < 0) start[start.length - 1] = k;
        }
      }
      const s = start[start.length - 1];
      for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
        const a = s + i * seg + j, b = s + i * seg + ((j + 1) % seg);
        if (side > 0) m.tri(a, b, a + seg), m.tri(b, b + seg, a + seg);
        else m.tri(a, a + seg, b), m.tri(b, a + seg, b + seg);
      }
    }
  }
  return m.build();
}

/** tube sponges: a cluster of hollow chimneys with dark mouths */
export function sponges(seed: number, lo: number, hi: number): BufferGeometry {
  const r = rng(seed), m = new Mesher();
  m.sway = (y) => y;
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, d = 0.05 + 0.055 * i, h = (0.85 - 0.1 * i) * (0.8 + r() * 0.4), rad = 0.075 + r() * 0.035;
    const foot = v(Math.cos(a) * d, -0.05, Math.sin(a) * d), top = v(Math.cos(a) * d * 1.9, h, Math.sin(a) * d * 1.9);
    // up the outside, over the lip and back down the inside
    const up = path([foot, foot.clone().lerp(top, 0.5).add(v((r() - 0.5) * 0.06, 0, 0)), top], 9);
    const inside = up.slice(5).reverse().slice(1);
    const line = [...up, ...inside], turn = up.length - 1;
    m.tube(line, 12, (u, ang) => {
      const k = u * (line.length - 1);
      return k <= turn ? rad * (0.75 + 0.4 * (k / turn)) * (1 + 0.07 * Math.sin(ang * 6)) : rad * 0.8;
    }, (u, _a, _n, _p, o) => {
      const k = u * (line.length - 1);
      if (k > turn) o.setHex(lo).multiplyScalar(0.25);
      else o.setHex(lo).lerp(_c.setHex(hi), k / turn);
    });
  }
  return m.build();
}

/** a mat of button polyps: little stalked discs with a bright mouth and a fringe of tentacles */
export function polyps(seed: number, disc: number, fringe: number): BufferGeometry {
  const r = rng(seed), m = new Mesher();
  m.sway = (y) => y * 0.4;
  const c = new Color();
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, d = Math.sqrt((i + 0.5) / 26) * 0.34, at = v(Math.cos(a) * d, 0, Math.sin(a) * d);
    const h = 0.07 + (1 - d * 2) * 0.07 + r() * 0.04, R = 0.05 + r() * 0.018, shade = 0.75 + r() * 0.5;
    m.tube([at.clone().setY(-0.05), at.clone().setY(h * 0.5), at.clone().setY(h)], 7, (u) => 0.02 + 0.012 * u, (_u, _a, _n, _p, o) => o.setHex(disc).multiplyScalar(0.45));
    const mid = m.vert(at.clone().setY(h + 0.005), c.setHex(0xfff2b0));
    const ring: number[] = [];
    for (let j = 0; j < 14; j++) {
      const b = (j / 14) * TAU;
      ring.push(m.vert(v(at.x + Math.cos(b) * R, h + 0.018, at.z + Math.sin(b) * R), c.setHex(disc).multiplyScalar(shade)));
    }
    for (let j = 0; j < 14; j++) m.tri(mid, ring[(j + 1) % 14], ring[j]);
    for (let j = 0; j < 14; j++) {
      const b = (j / 14) * TAU;
      m.leaf({ at: v(at.x + Math.cos(b) * R * 0.95, h + 0.016, at.z + Math.sin(b) * R * 0.95), dir: v(Math.cos(b), 0.5, Math.sin(b)), len: 0.04, width: 0.013, droop: 0.2, segs: 2, lo: disc, hi: fringe });
    }
  }
  return m.build();
}

/** a soft finger coral: plump lobes, furry with polyps, that sway */
export function fingers(seed: number, lo: number, hi: number): BufferGeometry {
  const r = rng(seed), m = new Mesher();
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, d = 0.035 * i ** 0.7, h = (0.75 - 0.028 * i) * (0.75 + r() * 0.45), lean = 0.12 + d * 0.8;
    m.tube(path([v(Math.cos(a) * d * 0.6, -0.06, Math.sin(a) * d * 0.6), v(Math.cos(a) * (d + lean * 0.35), h * 0.55, Math.sin(a) * (d + lean * 0.35)), v(Math.cos(a) * (d + lean), h, Math.sin(a) * (d + lean))], 11), 9,
      (u, b) => (0.055 + 0.012 * Math.sin(u * 9 + b * 2)) * (1 - 0.35 * u * u) * (1 + 0.12 * Math.sin(b * 7 + u * 40)),
      (u, b, _n, _p, o) => o.setHex(lo).lerp(_c.setHex(hi), u).multiplyScalar(0.86 + 0.2 * Math.sin(b * 7 + u * 40)));
  }
  return m.build();
}
