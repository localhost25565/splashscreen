// Staghorn Coral (Acropora cervicornis): round, antler-like branches as thick as a finger that leave each other at wide
// angles and curve up to the light. Golden brown, and studded all over with little cups (corallites) that stick out and
// lean toward the tip; each branch ends in one big white cup, where it grows. Every branch is one smooth tube whose root
// sinks deep into the one it grows from.
import { type BufferGeometry, Color, Vector3 } from "three";
import type { V3 } from "#models/critters/kit";
import { rng } from "#models/geo";
import { type Grip, gripsOn, type Stem } from "#models/grips";
import { blend, REEF, ReefMesher, smooth, TAU, v3 } from "./kit";

const BASE = 0x6e4a2c;
const GOLD = 0xab7d48;
const CUP = 0xd9b684;
const TIP = 0xf6efe6;
const _w = new Color();

/** where a seahorse's tail goes round its branches */
export function staghornGrips(): Grip[] {
  const stems: Stem[] = [];
  colony(false, stems);
  return gripsOn(stems);
}

export const staghornCoral = (): BufferGeometry => colony(true)!;
/** a light one for the scenery's reef, which draws many: no cups */
export const staghornFar = (): BufferGeometry => colony(false)!;

/** `cups`: with its corallites; `stems`: writes down its branches there */
function colony(cups: boolean, stems?: Stem[]): BufferGeometry | null {
  const m = new ReefMesher(), r = rng(31), r2 = rng(8);
  const up = v3(0, 1, 0);
  const grow = (from: Vector3, dir: Vector3, len: number, rad: number, depth: number) => {
    // it leaves its parent straight and then bends up
    const n = Math.max(5, Math.round(len / 0.06)), line: Vector3[] = [], d = dir.clone().normalize(), p = from.clone(), bend = 0.35 + r() * 0.5, sway = v3((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5);
    for (let i = 0; i <= n; i++) {
      line.push(p.clone());
      d.addScaledVector(up, (bend * len) / n).addScaledVector(sway, len / n).normalize();
      p.addScaledVector(d, len / n);
    }
    const cap = Math.min(0.3, (rad * 0.9) / len), width = (u: number) => rad * (1 - 0.42 * u) * (1 + 0.22 * smooth(0, 0.6 * rad / len, u) * (1 - smooth(1.2 * rad / len, 3.4 * rad / len, u))) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 1 + cap) / cap) ** 2));
    const us = line.map((_, i) => i / n);
    // two more rings to round the tip off
    for (const u of [1 - cap * 0.45, 1 - cap * 0.12]) {
      let i = us.findIndex((q) => q >= u);
      if (i < 1 || us[i] - u < 1e-3) continue;
      line.splice(i, 0, line[i - 1].clone().lerp(line[i], (u - us[i - 1]) / (us[i] - us[i - 1])));
      us.splice(i, 0, u);
    }
    const color = (y: number, u: number, o: Color) => blend(BASE, GOLD, smooth(0, 0.55, y), 1, o).lerp(_w.setHex(TIP), smooth(1 - Math.min(0.4, 0.085 / len), 1 - Math.min(0.2, 0.02 / len), u));
    const at = (u: number) => {
      const i = Math.min(us.length - 2, us.findIndex((q, k) => k > 0 && q >= u) - 1);
      return line[i].clone().lerp(line[i + 1], (u - us[i]) / (us[i + 1] - us[i]));
    };
    m.round({ line, us, sides: cups ? 11 : 7, rad: width, paint: (u, _a, o) => color(line[us.indexOf(u)].y, u, o), kind: REEF.STONY });
    if (stems) {
      // (as straight pieces, so a tail finds the bent branch where it is)
      const a = at(0.12), b = at(0.55), c = at(0.95), free = rad < 0.055 && len > 0.24;
      stems.push({ from: a.toArray() as V3, to: b.toArray() as V3, r: rad * 0.9, hold: free && b.clone().sub(a).normalize().y > 0.55 });
      stems.push({ from: b.toArray() as V3, to: c.toArray() as V3, r: rad * 0.75, hold: false });
    }
    if (cups) {
      // the cups, spread evenly round and along it (golden angle), leaning toward the tip
      const step = 0.0022 / (rad * 0.79 * TAU), count = Math.floor((len - 0.035) / step);
      const c = new Color(), rim = new Color(), t = new Vector3(), out = new Vector3(), side = new Vector3(), q = new Vector3();
      for (let k = Math.round(((from.y > 0.06 ? rad * 1.25 : 0.02)) / step); k < count; k++) {
        const u = (k * step + (r2() - 0.5) * 0.012) / len, w = k * 2.39996 + (r2() - 0.5) * 0.35, i = Math.min(us.length - 2, Math.max(0, us.findIndex((x) => x >= u) - 1)), o = at(u), R = width(u);
        t.subVectors(line[i + 1], line[i]).normalize();
        side.crossVectors(t, Math.abs(t.y) > 0.9 ? v3(1, 0, 0) : up).normalize();
        out.copy(side).multiplyScalar(Math.cos(w)).addScaledVector(q.crossVectors(t, side), Math.sin(w));
        const s = 0.0135 + r2() * 0.004, h = 0.01 + r2() * 0.009, foot = o.addScaledVector(out, R * 0.94);
        if (foot.y < 0.03) continue;
        color(foot.y, u, c);
        rim.copy(c).lerp(_w.setHex(CUP), 0.5);
        side.crossVectors(out, t);
        m.skin(REEF.STONY, 0, 0, 1); // (z 1: a cup, x how far up it: its mouth is drawn per pixel)
        const ring: number[] = [];
        for (let j = 0; j < 5; j++) {
          const g = (j / 5) * TAU;
          ring.push(m.vert(q.copy(foot).addScaledVector(t, Math.cos(g) * s * 1.25).addScaledVector(side, Math.sin(g) * s), c));
          m.face(ring[j], q.copy(out).addScaledVector(t, Math.cos(g) * 0.45).addScaledVector(side, Math.sin(g) * 0.45)); // (no hard edge at its foot)
        }
        m.skin(REEF.STONY, 1, 0, 1);
        // (a blunt top: three corners are enough at this size)
        const top = [0, 1, 2].map((j) => {
          const g = ((j + 0.5) / 3) * TAU, i = m.vert(q.copy(foot).addScaledVector(out, h + R * 0.06 - Math.cos(g) * s * 0.25).addScaledVector(t, h * 0.9 + Math.cos(g) * s * 0.62).addScaledVector(side, Math.sin(g) * s * 0.62), rim);
          m.face(i, q.copy(out).multiplyScalar(0.5).addScaledVector(t, 0.3 + Math.cos(g) * 0.8).addScaledVector(side, Math.sin(g) * 0.8));
          return i;
        });
        for (let j = 0; j < 5; j++) m.tri(ring[j], ring[(j + 1) % 5], top[Math.floor(((j + 0.5) / 5) * 3)]);
        m.tri(top[0], ring[2], top[1]);
        m.tri(top[1], ring[3], top[2]);
        m.tri(top[2], ring[0], top[0]);
        m.tri(top[0], top[1], top[2]);
      }
    }
    if (depth <= 0) return;
    const kids = depth === 2 ? 4 : 2, turn = r() * TAU;
    for (let k = 0; k < kids; k++) {
      const u = 0.24 + (0.62 * (k + 0.2 + r() * 0.5)) / kids, w = turn + k * 2.4 + (r() - 0.5) * 0.5, o = at(u), t = at(u + 0.05).sub(o).normalize();
      const side = new Vector3().crossVectors(t, Math.abs(t.y) > 0.9 ? v3(1, 0, 0) : up).normalize(), out = side.clone().multiplyScalar(Math.cos(w)).addScaledVector(new Vector3().crossVectors(t, side), Math.sin(w));
      const lean = 0.8 + r() * 0.4, dirK = t.multiplyScalar(Math.cos(lean)).addScaledVector(out, Math.sin(lean));
      if (dirK.y < 0.12) dirK.y = 0.12; // none down into the sand
      grow(o, dirK, Math.max(0.2, len * (0.5 + r() * 0.22) * (1.2 - 0.6 * u)), rad * 0.88, depth - 1);
    }
  };
  // a few main branches out of one crusted foot
  const mains: [number, number, number, number, number][] = [[0.02, 0, 0.35, 0.12, 1.26], [0.05, 0.02, 1.35, 0.6, 0.74], [-0.05, 0, 4.4, 0.52, 0.82], [0, 0.04, 6.1, 0.8, 0.52], [-0.02, -0.03, 3.1, 0.75, 0.54]];
  mains.forEach(([x, z, w, lean, len], i) => grow(v3(x, 0.05, z), v3(Math.sin(w) * Math.sin(lean), Math.cos(lean), Math.cos(w) * Math.sin(lean)), len, i ? 0.057 : 0.062, i < 3 ? 2 : 1));
  if (stems) return null;
  // the foot it has spread over the rock and sand
  m.sheet(8, cups ? 26 : 12, (i, a, p, o) => {
    const f = i > 7 ? 0 : i / 7, // (the last row closes it underneath)
      w = a * TAU, R = 0.24 * (1 + 0.16 * Math.sin(w * 3 + 1) + 0.09 * Math.sin(w * 7));
    p.set(Math.cos(w) * R * f, i > 7 ? -0.075 : 0.13 * (1 - f * f) - 0.07 * f, Math.sin(w) * R * f);
    blend(BASE, GOLD, 0.25 * (1 - f), 0.95, o);
    m.skin(REEF.STONY);
  });
  return m.build();
}
