// Pineapple House: a hut for small fish made of a whole pineapple: a ripe barrel of a fruit, its eyes set where two sets of
// spirals cross, a tuft of stiff channeled leaves on top, a hollow inside, an arched doorway and round windows framed in
// navy-painted iron with steel studs, and a blue stove pipe. The rind is drawn per pixel (scene/craftSkin.ts).
import { type BufferGeometry, Vector3 } from "three";
import { valueNoise } from "#models/critters/kit";
import { blend, carve, clamp01, join, smooth, TAU, v3 } from "#models/reef/kit";
import { EYES } from "#scene/craftSkin";
import { CRAFT, CraftMesher, type Paint } from "./craft";

/** how wide the fruit is at each height */
const PROFILE: [number, number][] = [[-0.07, 0.4], [0, 0.44], [0.15, 0.495], [0.35, 0.53], [0.6, 0.542], [0.85, 0.518], [1.05, 0.462], [1.2, 0.378], [1.3, 0.27], [1.36, 0.14], [1.38, 0.05]];
function wide(y: number) {
  const n = PROFILE.length;
  let i = 1;
  while (i < n - 1 && y > PROFILE[i][0]) i++;
  const [y0, a] = PROFILE[i - 1], [y1, b] = PROFILE[i], p = PROFILE[Math.max(0, i - 2)], q = PROFILE[Math.min(n - 1, i + 1)];
  // (a smooth curve through the points)
  const t = clamp01((y - y0) / (y1 - y0)), ma = ((b - p[1]) / (y1 - p[0])) * (y1 - y0), mb = ((q[1] - a) / (q[0] - y0)) * (y1 - y0);
  return a * (1 + 2 * t) * (1 - t) ** 2 + ma * t * (1 - t) ** 2 + b * t * t * (3 - 2 * t) + mb * t * t * (t - 1);
}
const slope = (y: number) => (wide(y + 0.02) - wide(y - 0.02)) / 0.04;
const WALL = 0.05;

/** how far an eye of the rind stands out: a boss with a groove round it (the same eyes the skin draws) */
function boss(x: number, y: number, z: number) {
  const turn = Math.atan2(z, x) / TAU;
  const a = turn * EYES.LEFT + y * EYES.RISE_L, b = -turn * EYES.RIGHT + y * EYES.RISE_R, e = a - Math.floor(a) - 0.5, f = b - Math.floor(b) - 0.5;
  const d = (Math.abs(e) ** 5 + Math.abs(f) ** 5) ** 0.2;
  return 0.019 * (1 - smooth(0.25, 0.5, d)) - 0.007 + 0.012 * smooth(0.25, 0, Math.abs(e - f)) * smooth(-0.5, 0.15, e + f) * smooth(0.45, 0.2, e + f);
}

const DOOR_W = 0.2, DOOR_H = 0.36; // half its width, and where its arch starts
const FRONT = Math.PI / 2; // +z faces the player
const HOLE = 0.1;
/** where the round windows are: how far round it (from +x toward +z), how high */
const WINDOWS: [number, number][] = [[FRONT, 0.93], [FRONT + 1.35, 0.46], [FRONT - 1.35, 0.46], [FRONT + 2.6, 0.9], [FRONT - 2.4, 0.55]];
const outward = (a: number, y: number) => v3(Math.cos(a), -slope(y), Math.sin(a)).normalize();
const onSkin = (a: number, y: number, lift = 0) => v3(Math.cos(a) * wide(y), y, Math.sin(a) * wide(y)).addScaledVector(outward(a, y), lift);
const PANES = WINDOWS.map(([a, y]) => ({ at: onSkin(a, y), out: outward(a, y) }));

/** the fruit as one solid, before it is hollowed */
const fruit = (x: number, y: number, z: number) => {
  const r = Math.hypot(x, z), yy = Math.min(1.38, Math.max(-0.07, y));
  return Math.max((r - wide(yy)) / Math.hypot(1, slope(yy)), y - 1.38, -0.07 - y);
};
function hut(x: number, y: number, z: number) {
  const f = fruit(x, y, z);
  if (f > 0.2) return f;
  let k = f - boss(x, y, z) * smooth(-0.05, 0.1, y) * smooth(1.36, 1.2, y);
  k = Math.max(k, -join(f + WALL + 0.012, 9, 0.01)); // the room
  if (z > 0) k = Math.max(k, -(y < DOOR_H ? Math.abs(x) - DOOR_W : Math.hypot(x, y - DOOR_H) - DOOR_W));
  for (const w of PANES) {
    const dx = x - w.at.x, dy = y - w.at.y, dz = z - w.at.z, t = dx * w.out.x + dy * w.out.y + dz * w.out.z;
    if (Math.abs(t) < 0.2) k = Math.max(k, HOLE - Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - t * t)));
  }
  return k;
}

const NAVY = 0x1c2c5e, STEEL = 0xb9bec4, PIPE = 0x27509c;

export function pineappleHouse(): BufferGeometry {
  const m = new CraftMesher();
  const s = carve(hut, fruit, v3(-0.62, -0.12, -0.62), v3(0.62, 1.44, 0.62), 0.033);
  m.solid(s, CRAFT.RIND, (p, _n, _open, o) => blend(0x8a3a16, 0xc9742c, 0.3 + p.y * 0.45, 1, o), (p) => [fruit(p.x, p.y, p.z) > -WALL * 0.62 ? 1 : 0, 0, 0]);

  // ---- frames: painted iron, let into the rind, a ring of studs on each
  const paint: Paint = (_u, _v, p, o) => blend(NAVY, 0x2f4486, 0.3 + 0.6 * valueNoise(p.x * 9, p.y * 9, p.z * 9, 3), 1, o);
  const front = (x: number, y: number, lift: number) => v3(x, y, Math.sqrt(Math.max(0, wide(y) ** 2 - x * x)) + lift);
  const arch: Vector3[] = [];
  for (let i = 0; i <= 5; i++) arch.push(front(-DOOR_W, -0.04 + ((DOOR_H + 0.04) * i) / 5, -0.004));
  for (let i = 1; i < 18; i++) arch.push(front(-Math.cos((i / 18) * Math.PI) * DOOR_W, DOOR_H + Math.sin((i / 18) * Math.PI) * DOOR_W, -0.004));
  for (let i = 5; i >= 0; i--) arch.push(front(DOOR_W, -0.04 + ((DOOR_H + 0.04) * i) / 5, -0.004));
  m.of(CRAFT.IRON, -0.13, 0.2).beam(arch, 0.062, 0.1, (u) => {
    const p = arch[Math.round(u * (arch.length - 1))];
    return v3(p.x, 0, p.z).normalize();
  }, paint, 0.35);
  for (let i = 0; i < arch.length; i++) if (i < 6 || i > arch.length - 7 ? i % 2 : i % 3 === 2) {
    const p = arch[i], n = v3(p.x, 0, p.z).normalize();
    if (p.y > 0.06) m.stud(p.clone().addScaledVector(n, 0.049), n, 0.0125, STEEL, 9);
  }
  for (const w of PANES) {
    const side = new Vector3().crossVectors(v3(0, 1, 0), w.out).normalize(), up = new Vector3().crossVectors(w.out, side), ring = (a: number, r: number, lift: number) =>
      w.at.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).addScaledVector(w.out, lift);
    m.of(CRAFT.IRON, -0.13, w.at.x + 0.4).beam(Array.from({ length: 29 }, (_, i) => ring((i / 28) * TAU, HOLE + 0.008, 0)), 0.05, 0.085, () => w.out, paint, 0.35);
    for (let i = 0; i < 8; i++) m.stud(ring((i / 8) * TAU + 0.39, HOLE + 0.008, 0.042), w.out, 0.0105, STEEL, 9);
  }

  // ---- a stove pipe through the wall, with an elbow and two collars
  const a = 0.35, y = 1.0, root = onSkin(a, y, -0.05), out = v3(Math.cos(a), 0, Math.sin(a)), bend = root.clone().addScaledVector(out, 0.16);
  const pipe = [root, root.clone().addScaledVector(out, 0.1)];
  for (let i = 1; i <= 7; i++) pipe.push(bend.clone().addScaledVector(out, 0.06 * Math.sin((i / 7) * (Math.PI / 2)) - 0.05).add(v3(0, 0.06 * (1 - Math.cos((i / 7) * (Math.PI / 2))), 0)));
  const top = pipe[pipe.length - 1].clone().add(v3(0, 0.17, 0));
  pipe.push(top);
  const blue: Paint = (_u, _v, p, o) => blend(0x1d3c78, PIPE, 0.4 + (p.y - y) * 2, 1, o);
  m.of(CRAFT.IRON, -0.12, 0.75).tube(pipe, 0.043, 14, blue);
  m.turned(top.clone().add(v3(0, -0.035, 0)), v3(0, 1, 0), [[0, 0.043], [0.002, 0.056], [0.05, 0.056], [0.054, 0.05]], 16, blue);
  m.turned(top.clone().add(v3(0, 0.0195, 0)), v3(0, 1, 0), [[0, 0.036], [0.0008, 0.036]], 14, 0x0a0e18);
  m.turned(onSkin(a, y, 0.012), out, [[-0.03, 0.062], [0.012, 0.062], [0.018, 0.054], [0.03, 0.05]], 16, blue);

  // ---- the crown: stiff leaves in a spiral, the young ones upright, the old ones bent out and dry at the tip
  const N = 52;
  for (let i = 0; i < N; i++) {
    const age = i / (N - 1), turn = i * 2.39996, own = valueNoise(i * 3.7, 1.3, 2.1, 5), long = 0.2 + 0.36 * Math.sin(Math.min(1, age * 1.5 + 0.28) * 1.5) * (0.86 + 0.28 * own) - 0.17 * smooth(0.72, 1, age);
    const lean = 0.06 + 1.12 * age ** 1.15 + 0.16 * (own - 0.5), curl = 0.25 + 0.95 * age, broad = 0.034 + 0.022 * smooth(0, 0.5, age);
    const r0 = 0.02 + 0.13 * age, y0 = 1.375 - 0.075 * age * age, ROWS = 7, path: [number, number, number][] = [[r0, y0, lean]];
    for (let k = 1; k <= ROWS; k++) {
      const [r, h, e] = path[k - 1];
      path.push([r + (Math.sin(e) * long) / ROWS, h + (Math.cos(e) * long) / ROWS, lean + curl * (k / ROWS) ** 1.6]);
    }
    const sn = Math.sin(turn), cs = Math.cos(turn), twist = (own - 0.5) * 0.5;
    m.of(CRAFT.LEAF, 0, own).sheet({
      rows: ROWS, cols: 4, thick: (u) => 0.012 * (1 - 0.8 * u) + 0.002,
      at: (u, v, o) => {
        const [r, h, e] = path[Math.round(u * ROWS)], q = 2 * v - 1, half = broad * (1 - u ** 1.7) ** 0.8 * (0.9 + 0.35 * smooth(0, 0.25, u)) + 0.0012, dish = 0.4 * half * q * q;
        const across = q * half, lift = dish + across * twist * u;
        // (dished: its edges stand up toward the stem's side)
        const rr = r - Math.cos(e) * lift, yy = h + Math.sin(e) * lift;
        return o.set(cs * rr - sn * across, yy, sn * rr + cs * across);
      },
      skin: (u, v) => [u, 2 * v - 1],
      paint: (u, _v, _p, o) => blend(0x2b4a22, 0x6f8f4a, 0.25 + 0.55 * (1 - age) * u + 0.2 * own, 1, o),
      back: (u, _v, _p, o) => blend(0x2f4a2c, 0x7d9368, 0.3 + 0.4 * u, 0.9, o),
    });
  }
  return m.build();
}
