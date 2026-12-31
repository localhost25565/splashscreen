// Sword Plant (Echinodorus bleheri): a rosette of long, stalked blades with a pale midrib and side veins running from end
// to end; young ones upright and bright in the middle, old ones arching outward, darker and browning at the tip. About
// 19 cm tall: a plant a few months old, before it outgrows the tank.
import { Vector3, type BufferGeometry, Color } from "three";
import { rng } from "#models/geo";
import { type LeafSpec, Mesher, path } from "#models/scape/mesher";

export function swordPlant(): BufferGeometry {
  const r = rng(207), m = new Mesher(), c = new Color(), rib = new Color(0xa6cf72);
  const N = 21, tint = (hex: number, k: number, warm: number) => c.setHex(hex).multiply(new Color(1 + warm * 0.25, 1, 1 - warm * 0.2)).multiplyScalar(k).getHex();
  for (let i = 0; i < N; i++) {
    const age = i / (N - 1), a = i * 2.39996 + (r() - 0.5) * 0.35;
    const len = (0.8 + 1.12 * Math.sin(Math.PI * (0.16 + age * 0.62))) * (0.9 + r() * 0.2), stalk = len * (0.3 + 0.12 * age);
    const rise = 1.46 - age * 0.55 + (r() - 0.5) * 0.12; // the angle it leaves the crown at
    const out = new Vector3(Math.cos(a), 0, Math.sin(a)), dir = out.clone().multiplyScalar(Math.cos(rise)).setY(Math.sin(rise));
    const foot = out.clone().multiplyScalar(0.02 + 0.045 * age).setY(-0.04);
    // the stalk leaves nearly upright and leans over as it lengthens
    const line = path([foot, foot.clone().addScaledVector(dir, stalk * 0.45).add(new Vector3(0, stalk * 0.08, 0)), foot.clone().addScaledVector(dir, stalk)], 6);
    const shade = 0.8 + r() * 0.32, warm = (1 - age) * 0.5 + r() * 0.2;
    const start = m.count;
    m.tube(line, 6, (u) => 0.0155 - 0.005 * u, (u, _a, n, _p, o) => o.setHex(tint(0x3f7a30, shade, 0.2)).lerp(rib, 0.25 + 0.3 * u).multiplyScalar(0.85 + 0.2 * n.y));
    const end = line[6], way = end.clone().sub(line[5]).normalize();
    const blade: LeafSpec = {
      at: end.clone().addScaledVector(way, -0.02), dir: way, len: len - stalk, width: (0.2 + 0.09 * Math.sin(Math.PI * Math.min(1, age * 1.4 + 0.1))) * (0.9 + r() * 0.2),
      droop: 0.06 + age * 0.4 + r() * 0.06, wave: 0.05 + r() * 0.09, segs: 18, across: 4, fold: 0.34 - 0.12 * age, belly: 0.42, tip: 0.85, twist: (r() - 0.5) * 0.7,
      lo: tint(0x245a20, shade, 0), hi: tint(0x5f9a34, shade * (1.12 - 0.22 * age), warm), rib: rib.getHex(), old: age > 0.72 ? (age - 0.6) * (0.8 + r()) : 0,
    };
    m.leaf(blade);
    // (its middle, as leaf() lays it)
    const mid = Array.from({ length: 6 }, (_, k) => blade.at.clone().addScaledVector(way, (blade.len * (k + 1)) / 6).add(new Vector3(0, -blade.droop! * blade.len * ((k + 1) / 6) ** 2, 0)));
    m.strand(start, [...line, ...mid], 2.5);
  }
  // the crown they grow from, and a few pale roots running into the gravel
  m.tube(path([new Vector3(0, -0.09, 0), new Vector3(0, 0, 0), new Vector3(0.01, 0.05, 0)], 4), 10, (u) => 0.065 * (1 - 0.5 * u), (_u, _a, _n, _p, o) => o.setHex(0x8a8a56));
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + r() * 0.5, d = 0.13 + r() * 0.08;
    m.tube(path([new Vector3(Math.cos(a) * 0.04, -0.01, Math.sin(a) * 0.04), new Vector3(Math.cos(a) * d * 0.6, 0.035, Math.sin(a) * d * 0.6), new Vector3(Math.cos(a) * d, -0.06, Math.sin(a) * d)], 6), 5, () => 0.007, (_u, _a, _n, _p, o) => o.setHex(0xc2b48c));
  }
  return m.build();
}
