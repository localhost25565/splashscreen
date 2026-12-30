// Bubble-tip Anemone (Entacmaea quadricolor): a short, stout column gripping the bottom, a flat disc with the mouth in the
// middle, and a dense crown of long, see-through amber tentacles. Each swells into a round bulb just below its end, with
// white dashes running over it, and a small nub on top with a magenta tip. The inner ones stand up and the outer ones
// arch over and turn up again, so the bulbs lie side by side in a dome. The water moves them (`flex`).
import type { BufferGeometry, Vector3 } from "three";
import { rng } from "#models/geo";
import { blend, clamp01, REEF, ReefMesher, smooth, TAU, v3 } from "./kit";

const COLUMN = 0x8a4a34;
const DISC = 0x7a5230;
const STALK = 0x7c4e26;
const BULB = 0xb08e56;
const NUB = 0xb98a58;
const TIP = 0xcf2f92;

export function anemone(): BufferGeometry {
  const m = new ReefMesher(), r = rng(77);
  // the column, flaring into the disc: one skin from the middle of the mouth, over the rim, down into the sand
  const side: [number, number][] = [[0, 0.165], [0.02, 0.17], [0.045, 0.19], [0.09, 0.185], [0.17, 0.185], [0.25, 0.195], [0.275, 0.18], [0.26, 0.15], [0.21, 0.1], [0.18, 0.05], [0.19, -0.02], [0.21, -0.065], [0, -0.07]];
  m.sheet(side.length - 1, 28, (i, a, p, o) => {
    const [R, y] = side[i], w = a * TAU, k = R * (1 + 0.04 * Math.sin(w * 3 + 1) + 0.025 * Math.sin(w * 8));
    p.set(Math.cos(w) * k, y, Math.sin(w) * k);
    if (i < 6) blend(0x4c2c22, DISC, i / 3, 1, o);
    else blend(DISC, COLUMN, (i - 5) / 3, 1, o);
    m.skin(REEF.FLESH);
  });
  const n = 86;
  for (let i = 0; i < n; i++) {
    const f = Math.sqrt((i + 0.7) / n), w = i * 2.39996 + (r() - 0.5) * 0.45; // golden angle: no rows or gaps
    const lean = f * f * 0.75 + f * 0.75 + (r() - 0.5) * 0.24, len = 0.36 + r() * 0.1, big = 0.045 + r() * 0.02, twist = (r() - 0.5) * 1.3;
    const root = 0.015 + f * 0.22, out = v3(Math.cos(w), 0, Math.sin(w)), across = v3(-Math.sin(w), 0, Math.cos(w));
    const nub = 0.008 + r() ** 2 * 0.03, half = (big * (1 + r() * 0.12)) / len, end = 0.0145 / len, mid = 1 - end - nub / len - half; // where along it the bulb sits, and half of its length
    const us = [0, mid * 0.45, mid - half * 1.45, mid - half * 0.93, mid - half * 0.68, mid - half * 0.32, mid + half * 0.08, mid + half * 0.48, mid + half * 0.8, mid + half * 1.02, 1 - end, 1 - end * 0.35, 1];
    const line: Vector3[] = us.map((u) => {
      // out and up, the end turning back up to the light
      const s = Math.sin(lean) * (u - 0.2 * u * u), c = Math.cos(lean) * u + 0.24 * f * u * u * u;
      return v3(0, 0.17, 0).addScaledVector(out, root + s * len).addScaledVector(across, twist * len * u * u * 0.4).add(v3(0, c * len, 0));
    });
    const rad = (u: number) => {
      const q = Math.max(0, 1 - ((u - mid) / half) ** 2), stalk = u < mid ? 0.0235 - 0.006 * u : 0.0148;
      return Math.max(stalk, Math.sqrt(q) * big) * (u > 0.9999 ? 0.02 : Math.sqrt(1 - clamp01((u - 1 + end) / end) ** 2));
    };
    m.round({
      line, us, sides: 12, rad, kind: REEF.TENTACLE, phase: i * 1.7,
      mark: (u) => smooth(mid - half * 1.15, mid - half * 0.5, u) * (1 - smooth(mid + half * 0.75, mid + half * 1.05, u)),
      flex: (u) => 0.045 * u * u,
      paint: (u, _a, o) => {
        if (u <= mid) blend(STALK, BULB, smooth(mid - half * 1.4, mid - half * 0.4, u), 0.55 + 0.45 * smooth(0, 0.55, u), o);
        else if (u < 1 - end * 0.9) blend(BULB, NUB, smooth(mid + half * 0.5, mid + half, u), 1, o);
        else blend(NUB, TIP, u > 1 - end * 0.2 ? 0.95 : u > 1 - end * 0.5 ? 0.55 : 0.12, 1, o);
      },
    });
  }
  return m.build();
}
