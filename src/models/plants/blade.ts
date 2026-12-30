// Builds the lifelike plants: leaves bent along any line, with their own outline, folds and colors, on top of the stems and
// roots the scenery's Mesher makes. Every vertex also says where on its leaf it is (`aVein`), so the shader can draw the
// veins per pixel (scene/leafVeins.ts).
import { Color, Float32BufferAttribute, Vector3 } from "three";
import { Mesher } from "#models/scape/mesher";
import { VEIN } from "#scene/leafVeins";

export { VEIN };
export const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const TAU = Math.PI * 2;
/** the gravel's surface in a plant's own space: items stand this far down in it */
export const GROUND = 0.05;

export interface Blade {
  /** its midrib, from the foot to the tip */
  line: Vector3[];
  /** how far along it each of those points is, 0..1 (default: evenly spaced) */
  us?: number[];
  /** which way its right-hand edge points at the foot (seen from above, looking toward the tip) */
  side: Vector3;
  /** half its width along it */
  half: (u: number) => number;
  /** columns on each side of the midrib (0: a flat strip with only its two edges) */
  cols: number;
  /** how far the blade stands up out of the flat (k: -1 and 1 the edges, 0 the midrib; w: half the width there) */
  lift?: (u: number, k: number, w: number) => number;
  /** how far it reaches back past its own row: a rounded or heart-shaped foot */
  back?: (u: number, k: number, w: number) => number;
  /** how far it is turned about its own midrib, radians */
  turn?: (u: number) => number;
  kind: number;
  paint: (u: number, k: number, out: Color) => void;
}

const _t = new Vector3(), _s = new Vector3(), _q = new Vector3(), _f = new Vector3(), _p = new Vector3(), _c = new Color();

export class LeafMesher extends Mesher {
  private readonly veins: number[] = [];
  private readonly here = [0, 0, 0, 0];

  override vert(p: Vector3, c: Color) {
    this.veins.push(...this.here);
    return super.vert(p, c);
  }

  /** the skin of the stems and roots made after this: VEIN.PLAIN or VEIN.WAX */
  skin(kind: number) {
    this.here[3] = kind;
  }

  /** where the next vertices are on their surface (VEIN.MAT) */
  spot(x: number, z: number) {
    this.here[0] = x;
    this.here[1] = z;
  }

  blade(b: Blade) {
    const n = b.line.length, ks = b.cols ? Array.from({ length: b.cols * 2 + 1 }, (_, j) => j / b.cols - 1) : [-1, 1], cols = ks.length, side = b.side.clone(), kept = this.here[3];
    let along = 0, base = -1;
    for (let i = 0; i < n; i++) {
      const u = b.us ? b.us[i] : i / (n - 1), at = b.line[i];
      if (i) along += at.distanceTo(b.line[i - 1]);
      _t.subVectors(b.line[Math.min(n - 1, i + 1)], b.line[Math.max(0, i - 1)]).normalize();
      side.addScaledVector(_t, -side.dot(_t)).normalize(); // carried along, so the blade never twists by itself
      const turn = b.turn?.(u) ?? 0;
      _q.crossVectors(_t, side);
      _s.copy(side).multiplyScalar(Math.cos(turn)).addScaledVector(_q, Math.sin(turn));
      _f.crossVectors(_s, _t); // out of its upper face
      const w = Math.max(6e-4, b.half(u)); // (a tip of no width at all has no normal, and would draw black)
      for (const k of ks) {
        const back = b.back?.(u, k, w) ?? 0;
        _p.copy(at).addScaledVector(_s, k * w).addScaledVector(_f, b.lift?.(u, k, w) ?? 0).addScaledVector(_t, -back);
        b.paint(u, k, _c);
        this.here[0] = along - back;
        this.here[1] = k;
        this.here[2] = w;
        this.here[3] = b.kind;
        const q = this.vert(_p, _c);
        if (base < 0) base = q;
      }
      if (i < n - 1) {
        for (let j = 0; j + 1 < cols; j++) {
          const a = base + i * cols + j;
          this.tri(a, a + 1, a + cols);
          this.tri(a + 1, a + cols + 1, a + cols);
        }
      }
    }
    this.here[0] = this.here[1] = this.here[2] = 0;
    this.here[3] = kept;
  }

  override build() {
    const g = super.build();
    g.setAttribute("aVein", new Float32BufferAttribute(this.veins, 4));
    return g;
  }
}

/**
 * A line that grows from `from` along `dir`, `len` long: at every step `steer` may turn the way it is heading (du: how
 * much of its length the step covers; p: where it has got to). `us` are the points wanted along it, 0..1.
 */
export function grow(from: Vector3, dir: Vector3, len: number, us: number[], steer: (u: number, du: number, d: Vector3, p: Vector3) => void): Vector3[] {
  const d = dir.clone().normalize(), p = from.clone(), out = [p.clone()];
  for (let i = 1; i < us.length; i++) {
    const steps = 3, du = (us[i] - us[i - 1]) / steps;
    for (let k = 0; k < steps; k++) {
      steer(us[i - 1] + du * (k + 0.5), du, d, p);
      d.normalize();
      p.addScaledVector(d, du * len);
    }
    out.push(p.clone());
  }
  return out;
}

/** n + 1 points from 0 to 1, evenly spaced, with `extra` ones where the outline turns quickly */
export function rows(n: number, ...extra: number[]): number[] {
  const all = [...Array.from({ length: n + 1 }, (_, i) => i / n), ...extra].sort((a, b) => a - b);
  return all.filter((u, i) => !i || u - all[i - 1] > 1e-4);
}

/** the way that points right of `dir`, level: the right-hand edge of a leaf that heads that way */
export function rightOf(dir: Vector3): Vector3 {
  const s = v3(-dir.z, 0, dir.x);
  return s.lengthSq() < 1e-6 ? v3(0, 0, 1) : s.normalize();
}

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const _a = new Color(), _b = new Color();
/** `out` = a blend of two colors, made lighter or darker by `k` */
export const blend = (a: number, b: number, t: number, k: number, out: Color) => out.copy(_a.setHex(a)).lerp(_b.setHex(b), Math.min(1, Math.max(0, t))).multiplyScalar(k);
