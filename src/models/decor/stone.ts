// Builds the lifelike stones: river pebbles worn round, stone cut from a formula (carve() in models/reef/kit.ts) and turned
// clay, each vertex saying what it is made of (`aStone`, drawn per pixel by scene/stoneSkin.ts).
import { BufferGeometry, Color, Euler, Float32BufferAttribute, IcosahedronGeometry, Quaternion, Vector3 } from "three";
import { valueNoise } from "#models/critters/kit";
import { rng } from "#models/geo";
import { ball, blend, clamp01, smooth, type Solid } from "#models/reef/kit";
import { PEBBLE, STONE } from "#scene/stoneSkin";
import { weld } from "./kit";

export { PEBBLE, STONE };

const _c = new Color(), _p = new Vector3(), _q = new Quaternion();

export class StoneMesher {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly skin: number[] = [];
  private readonly idx: number[] = [];

  get vertCount() {
    return this.pos.length / 3;
  }
  /** one vertex; returns its number */
  vert(p: Vector3, c: Color, kind: number, x = 0, y = 0, z = 0) {
    this.pos.push(p.x, p.y, p.z);
    this.col.push(c.r, c.g, c.b);
    this.skin.push(x, y, z, kind);
    return this.vertCount - 1;
  }
  tri(a: number, b: number, c: number) {
    this.idx.push(a, b, c);
  }

  /** a carved solid, painted by `paint`; `own` moves the veins of a crag */
  solid(s: Solid, kind: number, paint: (p: Vector3, n: Vector3, open: number, out: Color) => void, own = 0) {
    const base = this.vertCount;
    s.at.forEach((p, i) => {
      paint(p, s.out[i], s.open[i], _c);
      this.vert(p, _c, kind, s.open[i], own);
    });
    for (let i = 0; i < s.tris.length; i += 3) this.tri(base + s.tris[i], base + s.tris[i + 1], base + s.tris[i + 2]);
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.col, 3));
    g.setAttribute("aStone", new Float32BufferAttribute(this.skin, 4));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

/** a pebble of a pile: where its middle is, half its length, height and width, how it lies (turns about x, y, z) */
export interface PebbleSpec {
  at: [number, number, number];
  half: [number, number, number];
  turn: [number, number, number];
}

/** the pebble's own shape: an egg worn flat on a few sides. `out` = the point on its skin in the direction `d` */
function worn(seed: number, o: PebbleSpec) {
  const r = rng(seed * 97 + 5), flats = Array.from({ length: 5 }, () => ({ n: new Vector3(r() - 0.5, (r() - 0.5) * 0.9, r() - 0.5).normalize(), at: 0.72 + r() * 0.2 }));
  return (d: Vector3, out: Vector3) => {
    // (between a ball and a brick: river stones keep a hint of the block they came from)
    const k = (Math.abs(d.x) ** 2.35 + Math.abs(d.y) ** 2.35 + Math.abs(d.z) ** 2.35) ** (-1 / 2.35);
    out.copy(d).multiplyScalar(k * (0.9 + 0.2 * valueNoise(d.x * 1.3 + 4, d.y * 1.3, d.z * 1.3, seed) + 0.05 * (valueNoise(d.x * 3.4, d.y * 3.4, d.z * 3.4, seed + 9) - 0.5)));
    for (const f of flats) {
      const over = out.dot(f.n) - f.at;
      if (over > 0) out.addScaledVector(f.n, -over * 0.6 * smooth(0, 0.12, over));
    }
    return out.set(out.x * o.half[0], out.y * o.half[1], out.z * o.half[2]);
  };
}

export interface PebblePaint {
  kind: number;
  dark: number;
  light: number;
  look?: number;
}

/** A pile of pebbles. Where two stones touch, and down at the bed, they shade each other; `shade` says how much. */
export function pebbles(pile: PebbleSpec[], paint: PebblePaint[], shade = 1): BufferGeometry {
  const m = new StoneMesher(), n = new Vector3(), d = new Vector3();
  const turns = pile.map((o) => new Quaternion().setFromEuler(new Euler(...o.turn)));
  /** how far a point is from stone j */
  const from = (j: number, p: Vector3) => {
    const o = pile[j];
    _p.copy(p).sub(d.set(...o.at)).applyQuaternion(_q.copy(turns[j]).invert());
    return ball(_p.x, _p.y, _p.z, 0, 0, 0, ...o.half);
  };
  const at = new Vector3(), probe = new Vector3();
  pile.forEach((o, i) => {
    const big = Math.max(...o.half), shape = worn(i + 3, o), look = paint[i];
    const g = weld(new IcosahedronGeometry(1, big > 0.3 ? 11 : big > 0.2 ? 8 : big > 0.13 ? 6 : 5)), v = g.getAttribute("position"), base = m.vertCount;
    const r = rng(i * 31 + 7), band = new Vector3(r() - 0.5, 0.3 + r() * 0.7, r() - 0.5).normalize(), own = r();
    for (let k = 0; k < v.count; k++) {
      shape(n.fromBufferAttribute(v, k).normalize(), at);
      const x = at.dot(band);
      at.applyQuaternion(turns[i]);
      n.copy(at).normalize();
      at.x += o.at[0];
      at.y += o.at[1];
      at.z += o.at[2];
      let open = 1;
      for (const step of [0.05, 0.14]) {
        probe.copy(at).addScaledVector(n, step);
        let near = probe.y - 0.05; // (the bed)
        for (let j = 0; j < pile.length; j++) if (j !== i) near = Math.min(near, from(j, probe));
        open -= 0.34 * (1 - clamp01(near / step));
      }
      blend(look.dark, look.light, 0.5 + 0.5 * n.y, 1 - (1 - open) * shade, _c);
      m.vert(at, _c, look.kind, x, own, look.look ?? 0);
    }
    const ix = g.index!;
    for (let k = 0; k < ix.count; k += 3) m.tri(base + ix.getX(k), base + ix.getX(k + 1), base + ix.getX(k + 2));
    g.dispose();
  });
  return m.build();
}
