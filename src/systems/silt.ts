// What moving things stir off the ground. It is thrown up in a burst that rolls over itself, slows at once as water holds it
// back, and sinks: the heavy part spreads low along the ground and settles, while a thin veil of the finest dust hangs in the
// water a good while longer. What comes up depends on what is stirred, as in a real tank: soil clouds the water dark and hangs
// there, aqua soil gives off a thinner dust, sand billows up and settles in a few seconds, gravel mostly drops straight back
// with a little silt, river pebbles barely give off a wisp and glass beads only hop.
import { Color, MathUtils, Vector3 } from "three";
import { keepInTank } from "#config";
import { Billows, eddy, type Puff } from "#scene/billow";
import type { SubstrateDef } from "#scene/look";
import { floorHeight } from "#scene/ground";

/** `haze`: the cloud (how thick, how wide, how long it takes to settle, how fast it sinks, how much of it is fine enough to
 *  hang on as a veil); `grain`: the bits thrown with it (how many a puff, how big, how fast they fall) */
interface Stir {
  haze?: { dense: number; size: number; life: number; sink: number; veil: number };
  grain?: { n: number; size: number; sink: number };
}
const SAND: Stir = { haze: { dense: 2.6, size: 1, life: 3.2, sink: 0.13, veil: 0.3 }, grain: { n: 4, size: 0.009, sink: 0.5 } };
const STIRS: Record<string, Stir> = {
  soil: { haze: { dense: 3.4, size: 1.15, life: 6, sink: 0.05, veil: 0.6 }, grain: { n: 1, size: 0.014, sink: 0.3 } },
  aqua: { haze: { dense: 1.8, size: 1, life: 4, sink: 0.08, veil: 0.4 }, grain: { n: 3, size: 0.022, sink: 0.8 } },
  gravel: { haze: { dense: 1, size: 0.8, life: 2.4, sink: 0.16, veil: 0.2 }, grain: { n: 4, size: 0.03, sink: 1.1 } },
  river: { haze: { dense: 0.8, size: 0.9, life: 2.6, sink: 0.1, veil: 0.2 } },
  neon: { grain: { n: 3, size: 0.045, sink: 1.4 } },
};

interface Mote extends Puff {
  vx: number; vy: number; vz: number;
  age: number; life: number;
  sink: number;
  /** its size and thickness as it left the ground */
  r0: number; thick: number;
  /** how much it still tumbles */
  stirred: number;
  spin: number;
  veil: boolean;
}

const _v = new Vector3(), _c = new Color();

export class SiltSystem {
  readonly max = 700;
  private readonly billows = new Billows(this.max);
  readonly mesh = this.billows.mesh;
  private readonly motes: Mote[] = [];
  private t = 0;

  get n() {
    return this.motes.length;
  }

  clear() {
    this.motes.length = 0;
    this.billows.show(0);
  }

  /** what was stirred at (x, y, z). `spread` = footprint radius to puff out of, `power` scales the outward/upward kick
   *  (bigger things throw more); `of`: the soil or substrate there, which decides what comes up */
  emit(x: number, y: number, z: number, count: number, size: number, spread: number, power: number, of: SubstrateDef) {
    const stir = STIRS[of.id] ?? SAND, tones = [of.a, of.a, of.b, of.b, ...(of.speck ?? []).slice(0, 1)], h = stir.haze, g = stir.grain;
    const rnd = MathUtils.randFloat;
    const one = (m: Partial<Mote> & Pick<Mote, "r0" | "life" | "sink" | "thick" | "kind" | "color">, kick: number, lift: number) => {
      if (this.motes.length >= this.max) return;
      // out from under the thing that moved, all round
      const a = rnd(0, Math.PI * 2), d = Math.sqrt(Math.random()) * spread, sp = kick * power;
      const at = keepInTank({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d }, y, 0.05);
      this.motes.push({
        x: at.x, y: y + (m.kind === "grain" ? 0.02 : m.r0 * 0.3), z: at.z, vx: Math.cos(a) * sp, vy: lift * power, vz: Math.sin(a) * sp, age: 0,
        r: m.r0, dense: 0, frayed: 0, turn: rnd(0, 6.28), curl: 0, seed: Math.random(), ground: -100, stirred: power, spin: rnd(-0.5, 0.5), veil: false, ...m,
      });
    };
    for (let k = 0; k < count; k++) {
      if (h) {
        // (clay and sand are never one color: each billow a shade of its own)
        const tone = () => new Color(of.a).lerp(_c.setHex(of.b), rnd(0, 0.5)).multiplyScalar(rnd(0.85, 1.08));
        one({ r0: size * h.size * rnd(0.28, 0.62), life: h.life * rnd(0.7, 1.3), sink: h.sink * rnd(0.7, 1.3), thick: h.dense * rnd(0.7, 1.2), kind: "dust", color: tone() }, rnd(0.15, 0.6), rnd(0.15, 0.55));
        if (Math.random() < h.veil) one({ r0: size * h.size * rnd(0.6, 0.9), life: h.life * rnd(2, 3), sink: h.sink * 0.12, thick: h.dense * 0.16, kind: "dust", color: tone(), veil: true }, rnd(0.1, 0.35), rnd(0.2, 0.5));
      }
      if (g) for (let j = 0; j < g.n; j++) one({ r0: g.size * rnd(0.6, 1.4), life: rnd(1.2, 2.4), sink: g.sink, thick: 1, kind: "grain", color: new Color(tones[Math.floor(Math.random() * tones.length)]) }, rnd(0.1, 0.5), rnd(0.3, 0.95));
    }
  }

  update(dt: number) {
    this.t += dt;
    const list = this.motes, drag = Math.exp(-2.6 * dt), calm = Math.exp(-0.9 * dt);
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      if ((m.age += dt) >= m.life) {
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }
      const u = m.age / m.life;
      m.vx *= drag;
      m.vz *= drag;
      m.vy += (-m.sink - m.vy) * Math.min(1, dt * (m.kind === "grain" ? 4 : 2.4));
      m.stirred *= calm;
      // the water it was thrown into goes on turning, and carries it round
      if (m.kind === "grain") _v.set(0, 0, 0);
      else eddy(m.x, m.y, m.z, this.t, _v).multiplyScalar(0.03 + 0.16 * m.stirred);
      m.x += (m.vx + _v.x) * dt;
      m.y += (m.vy + _v.y) * dt;
      m.z += (m.vz + _v.z) * dt;
      // the glass stops it (stirred up beside it, or drifting into it)
      _v.set(m.x, m.y, m.z);
      keepInTank(_v, m.y, m.kind === "grain" ? m.r + 0.02 : Math.min(0.15, m.r * 0.5));
      m.x = _v.x;
      m.z = _v.z;
      m.ground = floorHeight(m.x, m.z);
      const low = m.ground + (m.kind === "grain" ? m.r : m.r * 0.25);
      if (m.y < low) {
        m.y = low;
        if (m.kind === "grain") m.vx = m.vz = 0;
        else if (m.vy < 0) {
          // come down, it has nowhere to go but along the ground
          const s = Math.hypot(m.vx, m.vz) || 1, push = -m.vy * 1.1 * dt;
          m.vx += (m.vx / s) * push;
          m.vz += (m.vz / s) * push;
          m.vy = 0;
        }
      }
      if (m.kind === "grain") {
        m.r = m.r0;
        m.dense = Math.min(1, (1 - u) * 4);
        continue;
      }
      // it swells fast while it tumbles, then slowly; the same dust in more water is thinner
      const grown = 1 + 1.1 * (1 - Math.exp(-2.4 * m.age)) + 0.35 * u;
      m.r = m.r0 * grown;
      m.turn += m.spin * (0.15 + m.stirred) * dt;
      m.curl = 1 - Math.exp(-0.5 * m.age);
      m.frayed = (m.veil ? 0.25 : 0.05) + 0.6 * u;
      m.dense = (m.thick * 2.6 * Math.min(1, m.age * 9) * (1 - u) ** 1.2) / grown ** 1.3;
    }
    for (let i = 0; i < list.length; i++) this.billows.set(i, list[i]);
    this.billows.show(list.length);
  }
}
