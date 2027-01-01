// An octopus' ink. It leaves the siphon as a dense, slimy jet: the first of it balls up into a knot that rolls over itself like
// a smoke ring, the rest is drawn out into a thread between the knot and the fleeing animal. The slime holds it together for a
// second or two; then the water pulls it into curling streaks, which fray into a thin brown haze that is slow to go.
import { Color, MathUtils, Vector3 } from "three";
import { Billows, eddy, type Puff } from "#scene/billow";

/** how long it takes to leave the siphon, and how long the last haze of it can be seen */
const SQUIRT = 0.45, LAST = 14;
const MAX = 130, RATE = 84, LOBES = 4;

interface Drop extends Puff {
  vx: number; vy: number; vz: number;
  age: number; life: number; r0: number; thick: number; spin: number;
  /** how well the slime holds it together */
  slime: number;
}

const _v = new Vector3(), _a = new Vector3(), _b = new Vector3();
/** fresh ink is all but black, and brown where light gets through it */
const FRESH = new Color(0x0b0705), THIN = new Color(0x4a3527);

export class Ink {
  private readonly billows = new Billows(MAX);
  readonly mesh = this.billows.mesh;
  private readonly drops: Drop[] = [];
  private t = 0;
  /** how much of the squirt is out, 0 .. 1 (1: none coming) */
  private out = 1;
  /** how the knot's lobes are turned round the jet */
  private roll = 0;
  private readonly away = new Vector3(0, 0, 1);
  private readonly was = new Vector3();

  constructor() {
    this.mesh.visible = false;
  }

  /** squirt from `at`, in the direction `away` (the animal goes the other way); `update` lets it out over the next moments */
  squirt(at: Vector3, away: Vector3) {
    this.out = 0;
    this.roll = Math.random() * 6.28;
    this.was.copy(at);
    if (away.lengthSq() > 1e-6) this.away.copy(away).normalize();
  }

  /** `at`: where the siphon is now; `size`: the animal's whole length */
  update(dt: number, at: Vector3, size: number) {
    if (this.out >= 1 && !this.drops.length) return;
    this.t += dt;
    if (this.out < 1) {
      const from = this.out, to = Math.min(1, from + dt / SQUIRT);
      for (let k = Math.ceil(from * RATE); k < to * RATE; k++) this.let(k / RATE, _a.lerpVectors(this.was, at, (k / RATE - from) / (to - from)), size);
      this.out = to;
      this.was.copy(at);
    }
    const slow = Math.exp(-2.8 * dt), list = this.drops;
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i];
      if ((d.age += dt) >= d.life) {
        list.splice(i, 1);
        continue;
      }
      const u = d.age / d.life;
      // the slime gives way, and the water takes it
      const loose = MathUtils.smoothstep(d.age, 0.3, 2.5 + 2 * d.slime);
      const pull = 0.01 + 0.12 * loose * (1 - u) * (1 - 0.4 * d.slime);
      eddy(d.x, d.y, d.z, this.t * 0.6, _v).multiplyScalar(pull);
      _v.addScaledVector(eddy(d.x * 2.6, d.y * 2.6, d.z * 2.6, this.t * 0.8 + 9, _a), pull * 1.1);
      d.vx *= slow;
      d.vy *= slow;
      d.vz *= slow;
      d.x += (d.vx + _v.x) * dt;
      d.y += (d.vy + _v.y + 0.006) * dt;
      d.z += (d.vz + _v.z) * dt;
      const grown = 1 + 0.7 * (1 - Math.exp(-4 * d.age)) + loose * 1.5 + 1.6 * u;
      d.r = d.r0 * grown;
      d.turn += d.spin * dt * (0.1 + Math.exp(-d.age));
      d.curl = loose * 0.8 + 0.2 * u;
      d.frayed = 0.35 * loose + 0.3 * u;
      d.dense = (d.thick * Math.min(1, d.age * 14) * (1 - u) ** 1.4) / (1 + (grown - 1) * 0.9);
      d.color.copy(FRESH).lerp(THIN, 0.85 * loose * (0.4 + 0.6 * u));
    }
    for (let i = 0; i < list.length; i++) this.billows.set(i, list[i]);
    this.billows.show(list.length);
    this.mesh.visible = list.length > 0;
  }

  /** what leaves the siphon when `k` (0 .. 1) of the squirt is out */
  private let(k: number, at: Vector3, size: number) {
    if (this.drops.length >= MAX) this.drops.shift();
    const rnd = MathUtils.randFloat, knot = k < 0.5, { away } = this;
    // the knot is a few lobes, each rolling off its own way
    _b.set(-away.z, 0, away.x);
    if (_b.lengthSq() < 1e-4) _b.set(1, 0, 0);
    const lobe = Math.floor(Math.random() * LOBES);
    _b.normalize().applyAxisAngle(away, this.roll + (lobe / LOBES) * Math.PI * 2 + rnd(-0.35, 0.35));
    const ring = (knot ? rnd(0.5, 1) : rnd(0, 0.15)) * size * 0.06, part = knot ? size * (0.16 + 0.11 * lobe) * rnd(0.5, 1.15) : 0;
    const push = size * (knot ? 0.55 + 0.17 * ((lobe * 3) % LOBES) + rnd(-0.05, 0.05) : 0.9 * (1 - k));
    this.drops.push({
      x: at.x + _b.x * ring, y: at.y + _b.y * ring, z: at.z + _b.z * ring,
      vx: away.x * push + _b.x * part, vy: away.y * push + _b.y * part, vz: away.z * push + _b.z * part,
      age: 0, life: LAST * rnd(0.55, 1) * (knot ? 1 : 0.8), r: 0, r0: size * (knot ? rnd(0.035, 0.085) : 0.05 * (1.4 - k)), thick: knot ? rnd(1.5, 3.4) : 2.6,
      dense: 0, frayed: 0, turn: rnd(0, 6.28), spin: rnd(-1.6, 1.6), curl: 0, seed: Math.random(), slime: rnd(0, 1), kind: "ink", ground: -100, color: FRESH.clone(),
    });
  }

  dispose() {
    this.billows.dispose();
  }
}
