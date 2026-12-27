// The shapes algae is drawn with: a patch of film for the glass, and a tuft of hair algae. What they look like up close is worked
// out per pixel in scene/algaeSkin.ts.
import { BufferAttribute, BufferGeometry, PlaneGeometry, Vector3 } from "three";
import { rng } from "./geo";

/** a patch of film: a flat square, a third wider than the film on it, cut fine enough to follow the bowl's curve */
export const FILM = new PlaneGeometry(2.7, 2.7, 6, 6).deleteAttribute("normal");

/**
 * A tuft of hair algae about 1 tall, growing along +y from y = 0: fine threads, most of them long and wavy, over a short
 * felt that spreads round its foot. Each thread is a ribbon that the shader turns to the camera and thins to a point:
 *   aAlong  the thread's direction there (xyz)
 *   aHair   which side of the ribbon (-1, 1), how far along the thread (0 root .. 1 tip), the thread's own number, its width
 */
function tuft(seed: number, long: number, felt: number): BufferGeometry {
  const r = rng(seed), pos: number[] = [], along: number[] = [], hair: number[] = [], idx: number[] = [];
  const p = new Vector3(), q = new Vector3(), d = new Vector3();
  // the long threads hang together in locks, each lock flowing its own way
  const locks = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2 + r(), flow: r() * Math.PI * 2, bend: 0.25 + r() * 0.5, tall: 0.6 + r() * 0.5, ph: r() * 6.28, turns: 2.4 + r() * 2 }));
  for (let i = 0; i < long + felt; i++) {
    const short = i >= long, segs = short ? 2 : 6, own = r();
    const l = locks[i % locks.length], a = short ? r() * Math.PI * 2 : l.a + (r() - 0.5) * 0.9;
    const out = Math.sqrt(r()) * (short ? 0.19 : 0.15), len = short ? 0.12 + r() * 0.14 : l.tall * (0.45 + 0.55 * r());
    // it leans out from the middle, then flows over with its lock, waving a little
    const lean = short ? 0.6 + r() * 0.5 : 0.12 + r() * 0.28, stray = (r() - 0.5) * 0.5, bend = short ? 0 : l.bend * (0.7 + 0.6 * r()), wave = short ? 0 : 0.03 + 0.035 * r();
    const fx = Math.cos(l.flow + stray), fz = Math.sin(l.flow + stray);
    const at = (u: number, o: Vector3) => {
      const s = u * len, over = bend * s * u, w = (Math.sin(u * l.turns + l.ph) - Math.sin(l.ph)) * 0.09 * len + Math.sin(u * 5.5 + own * 6.28) * wave * u;
      return o.set(
        Math.cos(a) * (out + s * lean) + fx * over - fz * w,
        // (what it grows on curves away under it)
        -0.03 - out * out + s * (1 - 0.3 * lean) - over * u * 0.5,
        Math.sin(a) * (out + s * lean) + fz * over + fx * w,
      );
    };
    const base = pos.length / 3;
    for (let k = 0; k <= segs; k++) {
      const u = k / segs;
      at(u, p);
      d.subVectors(at(Math.min(1, u + 0.08), q), k ? at(u - 0.08, new Vector3()) : p).normalize();
      for (const side of [-1, 1]) {
        pos.push(p.x, p.y, p.z);
        along.push(d.x, d.y, d.z);
        hair.push(side, u, own, (short ? 0.0055 : 0.005) + r() * 0.002);
      }
      if (k) {
        const v = base + k * 2;
        idx.push(v - 2, v - 1, v, v - 1, v + 1, v);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("aAlong", new BufferAttribute(new Float32Array(along), 3));
  g.setAttribute("aHair", new BufferAttribute(new Float32Array(hair), 4));
  g.setIndex(idx);
  return g;
}

export const HAIR = tuft(17, 88, 36);
