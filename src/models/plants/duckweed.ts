// Duckweed (Lemna minor): a drifting raft of plants that are a single tiny leaf each, 3 to 5 mm long, in twos to fours
// where young ones still hang on to their mother, with a single hair-thin root under a leaf. Origin = the water line.
//
// A raft grows and is eaten one little group at a time: the groups are stored from the middle outward, and `raft(size)`
// draws only as many as a raft of that size has, so every leaf keeps its real size.
import { Box3, BufferGeometry, Color, Sphere, Vector3 } from "three";
import { rng } from "#models/geo";
import { blend, LeafMesher, TAU, v3 } from "./blade";

/** a raft of size 1, half its length and depth */
const RX = 0.63, RZ = 0.52;
/** the biggest a raft gets (see ItemSystem.growFloaters) */
const MOST = 1.6;
/** groups in a raft of size 1 */
const GROUPS = 360;

let whole: { geo: BufferGeometry; ends: number[]; at: number[] } | null = null;

/** the biggest raft, with how many indices belong to the groups up to each one and how far out each is */
function build() {
  const r = rng(77), m = new LeafMesher(), c = new Color(), p = v3(0, 0, 0), ends: number[] = [], at: number[] = [];
  m.sway = () => 99; // it rides the waves as a whole
  /** one leaf: a small, slightly domed oval, pale where it joins its mother */
  const leaf = (x: number, y: number, z: number, head: number, len: number, tone: number, tilt: number) => {
    const edge = 10, cs = Math.cos(head), sn = Math.sin(head), wide = len * (0.39 + 0.05 * tone);
    const put = (a: number, b: number, up: number) => p.set(x + a * cs - b * sn, y + up + tilt * b, z + a * sn + b * cs);
    const top = m.vert(put(len * 0.5, 0, len * 0.1), blend(0x5f9e2c, 0x9fce48, tone, 1, c)), rim: number[] = [];
    for (let i = 0; i < edge; i++) {
      const a = (i / edge) * TAU, along = 0.5 - 0.5 * Math.cos(a);
      put(along * len, Math.sin(a) * wide * (0.88 + 0.16 * along), 0);
      rim.push(m.vert(p, blend(0xa9cb52, tone > 0.5 ? 0x7dbb3a : 0x55952a, Math.min(1, along * 2.4), 0.9 + 0.12 * Math.sin(a), c)));
    }
    for (let i = 0; i < edge; i++) m.tri(top, rim[(i + 1) % edge], rim[i]);
    // its root, straight down (many are too short to see)
    if (r() < 0.4) return;
    const deep = 0.05 + r() * r() * 0.17, rx = x + cs * len * 0.4, rz = z + sn * len * 0.4, bx = (r() - 0.5) * 0.05, bz = (r() - 0.5) * 0.05, w = 0.0016;
    const a = m.vert(p.set(rx - w * sn, y, rz + w * cs), blend(0x9db27a, 0, 0, 1, c)), b = m.vert(p.set(rx + w * sn, y, rz - w * cs), c);
    const d = m.vert(p.set(rx + bx * 0.4 - w * sn, y - deep * 0.55, rz + bz * 0.4 + w * cs), c), e = m.vert(p.set(rx + bx * 0.4 + w * sn, y - deep * 0.55, rz + bz * 0.4 - w * cs), c), f = m.vert(p.set(rx + bx, y - deep, rz + bz), c);
    m.tri(a, b, d);
    m.tri(b, e, d);
    m.tri(d, e, f);
  };
  const N = Math.ceil(GROUPS * MOST * MOST);
  for (let i = 0; i < N; i++) {
    const far = Math.sqrt((i + 0.5) / GROUPS), a = i * 2.39996 + (r() - 0.5) * 0.12;
    const edge = 1 + 0.1 * Math.sin(a * 2 + 0.4) + 0.07 * Math.sin(a * 5), d = far * edge;
    const x = Math.cos(a) * RX * d + (r() - 0.5) * 0.034, z = Math.sin(a) * RZ * d + (r() - 0.5) * 0.034;
    // a few gaps of open water between the drifts
    if (Math.sin(x * 9 + 1.3) * Math.sin(z * 10.5 + 0.5) + 0.35 * Math.sin(x * 21 + z * 17) > 1.02) continue;
    const head = r() * TAU, y = 0.012 + r() * 0.007, len = 0.043 + r() * 0.014, tone = r();
    leaf(x, y, z, head, len, tone, (r() - 0.5) * 0.14);
    // its young grow out of the pockets on both sides of its foot
    const kids = r() < 0.15 ? 0 : r() < 0.3 ? 1 : r() < 0.75 ? 2 : 3;
    for (let k = 0; k < kids; k++) leaf(x, y - 0.002 - 0.0015 * k, z, head + [2.05, -2.05, Math.PI][k] + (r() - 0.5) * 0.4, len * (0.62 + r() * 0.38), Math.min(1, tone + 0.25), (r() - 0.5) * 0.14);
    ends.push(m.triangles * 3);
    at.push(far);
  }
  return { geo: m.build(), ends, at };
}

const views = new Map<number, BufferGeometry>();

/** A raft of `size` (1 = usual, up to 1.6). All sizes share one set of leaves on the graphics card. */
export function raft(size: number): BufferGeometry {
  const step = Math.round(Math.min(MOST, Math.max(0.05, size)) * 100);
  let g = views.get(step);
  if (g) return g;
  whole ??= build();
  const k = step / 100, n = whole.at.findIndex((d) => d > k), all = whole.geo;
  g = new BufferGeometry();
  for (const name in all.attributes) g.setAttribute(name, all.attributes[name]);
  g.setIndex(all.index);
  g.setDrawRange(0, whole.ends[n < 0 ? whole.ends.length - 1 : Math.max(0, n - 1)]);
  const x = RX * k * 1.12 + 0.04, z = RZ * k * 1.12 + 0.04;
  g.boundingBox = new Box3(new Vector3(-x, -0.28, -z), new Vector3(x, 0.03, z));
  g.boundingSphere = new Sphere(new Vector3(0, -0.1, 0), Math.hypot(Math.max(x, z), 0.2));
  views.set(step, g);
  return g;
}

export const duckweed = () => raft(1);
