// Instanced, allocation-free particle pools: food (flakes, pellets and baby brine shrimp) and bubbles.
import { BufferGeometry, Color, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type Material } from "three";
import { TANK, keepInTank, type FoodType } from "#config";
import { FOOD } from "#models/food";
import { SHARED } from "#models/particles";
import { brineMat, flakeMat, pelletMat } from "#scene/crumbSkin";
import type { SubstrateDef } from "#scene/look";
import { glassFloor } from "#scene/ground";
import { floorHeight, floorSlope } from "#scene/stage";

const _m = new Matrix4();
const _q = new Quaternion();
const _e = new Euler();
const _s = new Vector3();
const _p = new Vector3();
const _c = new Color();
const _c2 = new Color();
const _q2 = new Quaternion();
const _n = new Vector3();
const _up = new Vector3(0, 1, 0);

// ---------------------------------------------------------------- food
interface FoodPool {
  mesh: InstancedMesh;
  max: number;
  n: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  vx: Float32Array;
  vz: Float32Array;
  age: Float32Array;
  float: Float32Array; // seconds left floating on the surface
  /** the piece's own number (0..6): its shape, size, shade and the way it turns */
  spin: Float32Array;
  settled: Uint8Array;
  /** per piece, for the shader: its own number 0..1, and how far gone it is (0 fresh .. 1 rotten) */
  bit: InstancedBufferAttribute;
  look: FoodLook;
}
interface FoodLook {
  /** world size of the model's 1 */
  scale: number;
  /** the colors it comes in: each piece is one of them, a shade lighter or darker */
  colors: number[];
  /** seconds on the gravel until it rots */
  rot: number;
  /** how high its middle lies above the gravel once it has landed */
  lies: number;
}

function foodPool(geo: BufferGeometry, mat: Material, max: number, look: FoodLook): FoodPool {
  const mesh = new InstancedMesh(geo.clone(), mat, max); // (its own copy of the shape: aBit belongs to this pool)
  const bit = new InstancedBufferAttribute(new Float32Array(max * 2), 2);
  bit.setUsage(DynamicDrawUsage);
  mesh.geometry.setAttribute("aBit", bit);
  mesh.setColorAt(0, _c.setHex(look.colors[0])); // allocate the per-piece color buffer
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  return {
    mesh, max, n: 0, bit, look,
    x: new Float32Array(max), y: new Float32Array(max), z: new Float32Array(max),
    vx: new Float32Array(max), vz: new Float32Array(max),
    age: new Float32Array(max), float: new Float32Array(max), spin: new Float32Array(max),
    settled: new Uint8Array(max),
  };
}

/** pieces in one pinch */
const PIECES: Record<FoodType, number> = { flake: 4, pellet: 1, brine: 10 };

export class FoodSystem {
  /** flakes 6 to 15 mm across, in the colors of a tropical mix: krill, fish meal, spirulina, egg yolk */
  readonly flakes = foodPool(FOOD.flake, flakeMat, 90, { scale: 0.05, colors: [0xa85c3e, 0xb98048, 0x8f4a34, 0xbd9a58, 0x74803f, 0x7f5a3e], rot: 30, lies: 0.005 });
  /** pellets 5 to 8 mm long */
  readonly pellets = foodPool(FOOD.pellet, pelletMat, 40, { scale: 0.03, colors: [0x85583c, 0x744732, 0x8f6644], rot: 30, lies: 0.022 });
  /** baby brine shrimp: a pinch is a little cloud of them, rowing about as they drift down slowly */
  readonly brine = foodPool(FOOD.brine, brineMat, 120, { scale: 0.055, colors: [0xdc8a58, 0xe69c6c], rot: 12, lies: 0.008 });
  readonly group = new Group();
  /** called when food rots on the floor -> becomes waste */
  onRot: (x: number, z: number) => void = () => {};

  constructor() {
    this.pellets.mesh.castShadow = true;
    this.group.add(this.flakes.mesh, this.pellets.mesh, this.brine.mesh);
  }

  get count() {
    return this.flakes.n + this.pellets.n + this.brine.n;
  }

  /** empty the tank of food (switching tanks) */
  clear() {
    for (const p of [this.flakes, this.pellets, this.brine]) {
      p.n = 0;
      p.mesh.count = 0;
    }
  }

  /** how many more whole pinches of this food the water has room for (pieces past the pool's size would be lost, so
   *  a pinch that doesn't fit is neither dropped nor taken from the stock) */
  room(type: FoodType) {
    const pool = this.pool(type);
    return Math.floor((pool.max - pool.n) / PIECES[type]);
  }

  private pool(type: FoodType) {
    return type === "flake" ? this.flakes : type === "pellet" ? this.pellets : this.brine;
  }

  /** `aimed`: the player picked the spot, so the pinch keeps close to it */
  drop(type: FoodType, x: number, z: number, aimed = false) {
    const pool = this.pool(type);
    const pieces = PIECES[type];
    const spread = (type === "brine" ? 0.9 : 0.5) * (aimed ? 0.35 : 1);
    for (let k = 0; k < pieces && pool.n < pool.max; k++) {
      const i = pool.n++;
      const at = keepInTank({ x: x + (Math.random() - 0.5) * spread, z: z + (Math.random() - 0.5) * (spread + 0.1) }, TANK.level, 0.2);
      pool.x[i] = at.x;
      pool.z[i] = at.z;
      pool.y[i] = TANK.level + 0.02 - (type === "brine" ? Math.random() * 0.25 : 0);
      pool.vx[i] = (Math.random() - 0.5) * 0.15;
      pool.vz[i] = (Math.random() - 0.5) * 0.15;
      pool.age[i] = 0;
      pool.float[i] = type === "flake" ? 1.5 + Math.random() * 2.5 : 0;
      pool.spin[i] = Math.random() * 6;
      pool.settled[i] = 0;
    }
  }

  /** the ground changed shape: food lying on it moves with it */
  settle() {
    for (const pool of [this.flakes, this.pellets, this.brine]) for (let i = 0; i < pool.n; i++) if (pool.settled[i]) pool.y[i] = floorHeight(pool.x[i], pool.z[i]) + 0.03;
  }

  /** every piece of food, flattened 7 numbers each: type (0 flake, 1 pellet, 2 brine), x, y, z, settled, age, float time left */
  toSave(): number[] {
    const out: number[] = [];
    [this.flakes, this.pellets, this.brine].forEach((pool, type) => {
      for (let i = 0; i < pool.n; i++) {
        out.push(type, +pool.x[i].toFixed(2), +pool.y[i].toFixed(2), +pool.z[i].toFixed(2), pool.settled[i], +pool.age[i].toFixed(1), +pool.float[i].toFixed(1));
      }
    });
    return out;
  }

  /** put saved food back. `away` seconds passed while the game was closed: by then it has all sunk, and may have rotted */
  load(data: number[], away = 0) {
    for (let k = 0; k + 6 < data.length; k += 7) {
      const pool = data[k] === 1 ? this.pellets : data[k] === 2 ? this.brine : this.flakes;
      if (pool.n >= pool.max) continue;
      const i = pool.n++;
      // a saved game can hold anything: keep every piece inside the water
      const at = keepInTank({ x: data[k + 1], z: data[k + 3] }, Math.min(TANK.level, data[k + 2]), 0.2);
      pool.x[i] = at.x;
      pool.z[i] = at.z;
      pool.vx[i] = pool.vz[i] = 0;
      pool.spin[i] = Math.random() * 6;
      const settled = data[k + 4] === 1 || away > 0;
      pool.settled[i] = settled ? 1 : 0;
      pool.y[i] = settled ? floorHeight(pool.x[i], pool.z[i]) + 0.03 : MathUtils.clamp(data[k + 2], 0, Math.max(TANK.level, floorHeight(pool.x[i], pool.z[i])) + 0.04);
      // food that had to sink while you were away starts rotting from when it landed (about now - away)
      pool.age[i] = data[k + 4] === 1 ? data[k + 5] + away : away;
      pool.float[i] = settled ? 0 : data[k + 6];
    }
  }

  /** ants carry off a piece lying on dry ground within r of (x, z) */
  takeDry(x: number, z: number, r: number): boolean {
    for (const pool of [this.flakes, this.pellets])
      for (let i = 0; i < pool.n; i++) {
        if (!pool.settled[i] || pool.y[i] < TANK.level + 0.01 || (pool.x[i] - x) ** 2 + (pool.z[i] - z) ** 2 > r * r) continue;
        this.remove(pool, i);
        return true;
      }
    return false;
  }

  private remove(pool: FoodPool, i: number) {
    const j = --pool.n;
    if (i !== j) {
      pool.x[i] = pool.x[j]; pool.y[i] = pool.y[j]; pool.z[i] = pool.z[j];
      pool.vx[i] = pool.vx[j]; pool.vz[i] = pool.vz[j];
      pool.age[i] = pool.age[j]; pool.float[i] = pool.float[j];
      pool.spin[i] = pool.spin[j]; pool.settled[i] = pool.settled[j];
    }
  }

  update(dt: number, t: number) {
    this.step(this.flakes, dt, t, 0.16, true);
    this.step(this.pellets, dt, t, 0.55, false);
    // brine shrimp swim weakly: they sink slowly and wander, and die and foul the water soon after they settle
    this.step(this.brine, dt, t, 0.07, true);
  }

  private step(pool: FoodPool, dt: number, t: number, sink: number, flutter: boolean) {
    const { scale, colors, rot, lies } = pool.look;
    for (let i = pool.n - 1; i >= 0; i--) {
      pool.age[i] += dt;
      if (pool.settled[i]) {
        if (pool.age[i] > rot) {
          this.onRot(pool.x[i], pool.z[i]);
          this.remove(pool, i);
        }
        continue;
      }
      if (pool.float[i] > 0) {
        pool.float[i] -= dt;
        pool.y[i] = Math.max(floorHeight(pool.x[i], pool.z[i]) + 0.03, TANK.level + Math.sin(t * 2 + i) * 0.02);
        pool.x[i] += pool.vx[i] * dt;
        pool.z[i] += pool.vz[i] * dt;
      } else {
        pool.y[i] -= sink * dt;
        if (flutter) {
          pool.x[i] += Math.sin(t * 2.3 + i * 1.7) * 0.15 * dt;
          pool.z[i] += Math.cos(t * 1.9 + i) * 0.1 * dt;
        }
        const fy = floorHeight(pool.x[i], pool.z[i]) + 0.03;
        if (pool.y[i] <= fy) {
          pool.y[i] = fy;
          pool.settled[i] = 1;
          pool.age[i] = 0;
        }
      }
    }
    for (let i = 0; i < pool.n; i++) {
      const own = pool.spin[i], down = pool.settled[i], afloat = pool.float[i] > 0;
      // how much it still tumbles: hardly at all afloat, less and less once it has landed
      const loose = down ? Math.max(0, 1 - pool.age[i] * 2.5) : afloat ? 0.12 : 1;
      // every piece is a little different: its own size and shade, picked from its random number
      const r1 = (own * 7.13) % 1, r2 = (own * 13.37) % 1, r3 = (own * 29.71) % 1;
      if (flutter) {
        // it slips from side to side like a falling leaf, turning slowly
        _e.set(Math.sin(t * 1.9 + own * 5) * 0.75 * loose, own * 9 + Math.sin(t * 0.6 + own) * 0.7 * loose, Math.cos(t * 1.5 + own * 3) * 0.6 * loose);
        _s.setScalar(scale * (0.6 + 0.9 * r1));
      } else {
        // it rolls over as it drops, and comes to rest on its side or its end
        _e.set((r3 > 0.3 ? Math.PI / 2 : 0) + Math.sin(t * 1.1 + own * 4) * 1.4 * loose, own * 9, Math.sin(t * 0.9 + own * 2) * 1.2 * loose);
        _s.setScalar(scale * (0.8 + 0.45 * r1));
      }
      _q.setFromEuler(_e);
      if (down) _q.premultiply(_q2.setFromUnitVectors(_up, floorSlope(pool.x[i], pool.z[i], _n)));
      // (it is kept a little off the gravel, for the pets to reach: drawn, it lies on it)
      _p.set(pool.x[i], down ? pool.y[i] - 0.03 + lies : pool.y[i], pool.z[i]);
      pool.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
      _c.setHex(colors[Math.floor(r3 * colors.length)]);
      _c.offsetHSL((r2 - 0.5) * 0.02, 0, (r2 - 0.5) * 0.1);
      pool.mesh.setColorAt(i, _c);
      pool.bit.setXY(i, own / 6, down ? Math.max(0.02, Math.min(1, pool.age[i] / rot)) : 0);
    }
    pool.bit.needsUpdate = true;
    if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true;
    pool.mesh.count = pool.n;
    pool.mesh.instanceMatrix.needsUpdate = true;
  }

  /** nearest food to p (any type). Returns true and writes position. */
  nearest(p: Vector3, out: Vector3, maxDist = 99, settledOnly = false, diet?: FoodType, young = false): boolean {
    let best = maxDist * maxDist;
    let found = false;
    for (const pool of this.pools(diet, young)) {
      for (let i = 0; i < pool.n; i++) {
        if (settledOnly && !pool.settled[i]) continue;
        const dx = pool.x[i] - p.x, dy = pool.y[i] - p.y, dz = pool.z[i] - p.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < best) {
          best = d2;
          out.set(pool.x[i], pool.y[i], pool.z[i]);
          found = true;
        }
      }
    }
    return found;
  }

  /** Try to eat any food within r of p. Returns the type eaten or null. */
  eatAt(p: Vector3, r: number, reachDown = 0, diet?: FoodType, young = false): FoodType | null {
    const r2 = r * r;
    for (const [pool, type] of [[this.pellets, "pellet"], [this.flakes, "flake"], [this.brine, "brine"]] as const) {
      // only the young go for baby brine shrimp (whatever they eat when grown); a picky eater sticks to its food
      if (type === "brine" ? !young : diet && diet !== type) continue;
      for (let i = 0; i < pool.n; i++) {
        let dy = pool.y[i] - p.y;
        // food on the sand: a fish hovering just above can dip down and pick it up
        if (pool.settled[i] && dy < 0) dy = Math.min(0, dy + reachDown);
        const dx = pool.x[i] - p.x, dz = pool.z[i] - p.z;
        if (dx * dx + dy * dy + dz * dz < r2) {
          this.remove(pool, i);
          return type;
        }
      }
    }
    return null;
  }

  /** the pools a pet looks for food in: its diet, and baby brine shrimp first if it's young */
  private pools(diet: FoodType | undefined, young: boolean): FoodPool[] {
    const own = diet === "pellet" ? [this.pellets] : diet === "flake" ? [this.flakes] : [this.flakes, this.pellets];
    return young ? [this.brine, ...own] : own;
  }

  /** count of food lying on the floor (dirties the water); a few brine shrimp count as one piece */
  settledCount() {
    let n = 0;
    for (const pool of [this.flakes, this.pellets]) for (let i = 0; i < pool.n; i++) n += pool.settled[i];
    let b = 0;
    for (let i = 0; i < this.brine.n; i++) b += this.brine.settled[i];
    return n + Math.floor(b / 3);
  }
}

// ---------------------------------------------------------------- bubbles
// Air in water, at its real size (1 unit = 10 cm: an air stone's bubbles are 1-3 mm across). Under 1 mm a bubble is a
// bead that rises straight and slowly; bigger ones are flattened, rock and zigzag as they shoot up at 20-30 cm a second.
// At the top most burst at once, and some of the bigger ones sit as a dome for a moment first.

/** how fast a bubble of radius r ends up rising (units/s) */
function riseSpeed(r: number) {
  const mm = r * 200; // across
  return mm < 2 ? 2.8 * Math.pow(mm / 2, 1.35) : Math.max(2.3, 2.8 - (mm - 2) * 0.25);
}

export class BubbleSystem {
  readonly max = 700;
  readonly mesh: InstancedMesh;
  n = 0;
  /** a bubble just reached the surface at (x, z) with radius r */
  onSurface: (x: number, z: number, r: number) => void = () => {};
  private x = new Float32Array(this.max);
  private y = new Float32Array(this.max);
  private z = new Float32Array(this.max);
  private vy = new Float32Array(this.max);
  private r = new Float32Array(this.max);
  private ph = new Float32Array(this.max);
  private vmax = new Float32Array(this.max); // terminal rise speed: bigger bubbles rise faster
  private dx = new Float32Array(this.max); // the slow spread of a rising column
  private dz = new Float32Array(this.max);
  private rest = new Float32Array(this.max); // seconds it will sit on the surface (negative: it is sitting there now)

  constructor() {
    // Seen from in the water, the outer part of a bubble is a perfect mirror (total internal reflection, past 3/4 of
    // the way out): bright where it mirrors the light above, dim where it mirrors the bed, with a thin dark edge. The
    // middle is clear.
    const mat = new MeshStandardMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        {
          vec3 bn = normalize(vNormal);
          vec3 bv = normalize(vViewPosition);
          float ndv = abs(dot(bn, bv));
          float out_ = sqrt(max(0.0, 1.0 - ndv * ndv)); // 0 in the middle, 1 at the edge
          float mirror = smoothstep(0.62, 0.78, out_);
          float edge = smoothstep(0.93, 1.0, out_);
          vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          float sky = smoothstep(-0.7, 0.6, dot(reflect(-bv, bn), up));
          vec3 silver = mix(vec3(0.34, 0.42, 0.42), vec3(0.94, 0.98, 1.0), sky);
          float glint = pow(max(dot(bn, normalize(vec3(-0.35, 0.75, 0.55))), 0.0), 60.0);
          vec3 col = mix(vec3(0.75, 0.86, 0.88), silver, mirror) * (1.0 - 0.6 * edge) + glint;
          gl_FragColor = vec4(col, clamp(0.06 + mirror * 0.82 + glint, 0.0, 0.95));
        }`,
      );
    };
    this.mesh = new InstancedMesh(SHARED.bubble, mat, this.max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  }

  clear() {
    this.n = 0;
    this.mesh.count = 0;
  }

  /** `size`: its radius in units, give or take; `speed`: how much of its rising speed it starts with */
  emit(x: number, y: number, z: number, size = 0.012, spread = 0.05, speed = 1) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.x[i] = x + (Math.random() - 0.5) * spread;
    this.y[i] = y + Math.random() * 0.05; // (so a stream doesn't leave in rows)
    this.z[i] = z + (Math.random() - 0.5) * spread;
    this.r[i] = size * (0.6 + Math.random() * 0.8);
    this.vmax[i] = riseSpeed(this.r[i]);
    this.vy[i] = this.vmax[i] * 0.4 * Math.min(1, speed);
    this.ph[i] = Math.random() * 6.28;
    this.dx[i] = (Math.random() - 0.5) * 0.14;
    this.dz[i] = (Math.random() - 0.5) * 0.14;
    this.rest[i] = this.r[i] > 0.01 && Math.random() < 0.3 ? 0.1 + Math.random() * 0.9 : 0;
  }

  private drop(i: number) {
    const j = --this.n;
    for (const a of [this.x, this.y, this.z, this.vy, this.r, this.ph, this.vmax, this.dx, this.dz, this.rest]) a[i] = a[j];
  }

  update(dt: number, t: number) {
    for (let i = this.n - 1; i >= 0; i--) {
      if (this.rest[i] < 0) {
        // sitting on the surface until it bursts
        this.y[i] = TANK.level;
        if ((this.rest[i] += dt) >= 0) this.drop(i);
        continue;
      }
      this.y[i] += this.vy[i] * dt;
      // it is up to speed almost at once: water gives way fast to something so light
      this.vy[i] += (this.vmax[i] - this.vy[i]) * Math.min(1, dt * 12);
      // past 1.5 mm across the path zigzags, several times a second
      const weave = this.r[i] > 0.0075 ? 0.35 : 0.03, a = t * 34 + this.ph[i];
      this.x[i] += (Math.sin(a) * weave + this.dx[i]) * dt;
      this.z[i] += (Math.cos(a * 0.93) * weave * 0.6 + this.dz[i]) * dt;
      if (this.y[i] > TANK.level) {
        this.onSurface(this.x[i], this.z[i], this.r[i]);
        if (this.rest[i] > 0) {
          this.rest[i] = -this.rest[i];
          this.y[i] = TANK.level;
        } else this.drop(i);
      }
    }
    for (let i = 0; i < this.n; i++) {
      const r = this.r[i], mm = r * 200, sitting = this.rest[i] < 0;
      // a sphere when tiny, then more and more flattened, rocking as it goes (a dome when it sits on the surface)
      let flat = MathUtils.clamp(1 - (mm - 1) * 0.13, 0.6, 1);
      if (mm > 2 && !sitting) flat *= 1 + Math.sin(t * 41 + this.ph[i]) * 0.09;
      const wide = r / Math.cbrt(flat);
      _p.set(this.x[i], this.y[i], this.z[i]);
      if (sitting) _s.set(r * 1.25, r * 0.7, r * 1.25);
      else _s.set(wide, wide * flat, wide);
      _q.identity();
      // its flat side faces the way it is going
      if (!sitting && flat < 0.95) {
        const a = t * 34 + this.ph[i];
        _q.setFromUnitVectors(_up, _n.set(Math.sin(a) * 0.35, this.vy[i] || 1, Math.cos(a * 0.93) * 0.2).normalize());
      }
      this.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- silt (sand & debris kicked up by moving things)
// What comes up depends on what is stirred, as in a real tank: soil clouds the water dark and hangs there, aqua soil gives off
// a thinner dust, sand puffs up
// and settles in a second or two, gravel mostly drops straight back with a little silt, river pebbles barely give off a
// wisp and glass beads only hop.

/** `haze`: the cloud (how thick, how wide, how long it hangs, how fast it sinks); `grain`: the bits thrown with it
 *  (how many a puff, how big, how fast they fall) */
interface Stir {
  haze?: { alpha: number; size: number; life: number; sink: number };
  grain?: { n: number; size: number; sink: number };
}
const SAND: Stir = { haze: { alpha: 0.95, size: 1.3, life: 1.6, sink: 0.11 }, grain: { n: 3, size: 0.012, sink: 0.45 } };
const STIRS: Record<string, Stir> = {
  soil: { haze: { alpha: 1, size: 1.7, life: 3, sink: 0.03 }, grain: { n: 1, size: 0.016, sink: 0.3 } },
  aqua: { haze: { alpha: 0.7, size: 1.3, life: 2, sink: 0.07 }, grain: { n: 3, size: 0.026, sink: 0.8 } },
  gravel: { haze: { alpha: 0.5, size: 1, life: 1.1, sink: 0.18 }, grain: { n: 4, size: 0.032, sink: 1.1 } },
  river: { haze: { alpha: 0.4, size: 1.2, life: 1.5, sink: 0.09 } },
  neon: { grain: { n: 3, size: 0.045, sink: 1.4 } },
};

export class SiltSystem {
  readonly max = 900;
  readonly mesh: InstancedMesh;
  n = 0;
  private x = new Float32Array(this.max);
  private y = new Float32Array(this.max);
  private z = new Float32Array(this.max);
  private vx = new Float32Array(this.max);
  private vy = new Float32Array(this.max);
  private vz = new Float32Array(this.max);
  private r = new Float32Array(this.max);
  private age = new Float32Array(this.max);
  private life = new Float32Array(this.max);
  private sink = new Float32Array(this.max);
  private thick = new Float32Array(this.max);
  private alpha = new Float32Array(this.max);
  private grain = new Float32Array(this.max); // 1: a bit of the stuff itself, 0: a puff of cloud
  private color = new Float32Array(this.max * 3);
  private alphaAttr = new InstancedBufferAttribute(this.alpha, 1);
  private grainAttr = new InstancedBufferAttribute(this.grain, 1);
  private colorAttr = new InstancedBufferAttribute(this.color, 3);
  // camera-facing: a puff falls off softly to nothing (so it reads as a cloud, not a bubble), a grain has an edge.
  // A puff is wider than its distance to the glass, so each pixel is also held inside the tank: the box, or the bowl's ball
  private mat = new ShaderMaterial({
    uniforms: {
      uMin: { value: new Vector3() },
      uMax: { value: new Vector3() },
      uBall: { value: new Vector3() }, // 1 for a bowl, its middle's height, its radius
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float aAlpha;
      attribute float aGrain;
      attribute vec3 aColor;
      varying vec2 vUv;
      varying float vA;
      varying float vG;
      varying vec3 vC;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vA = aAlpha;
        vG = aGrain;
        vC = aColor;
        // turned to the camera in the world, so each pixel knows where in the tank it is
        vec2 at = position.xy * length(instanceMatrix[0].xyz);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vWorld = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + right * at.x + up * at.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uMin;
      uniform vec3 uMax;
      uniform vec3 uBall;
      varying vec2 vUv;
      varying float vA;
      varying float vG;
      varying vec3 vC;
      varying vec3 vWorld;
      void main() {
        // how far in from the glass (below 0: outside the tank)
        vec3 room = min(vWorld - uMin, uMax - vWorld);
        float inside = min(room.y, uBall.x > 0.5 ? uBall.z - distance(vWorld, vec3(0.0, uBall.y, 0.0)) : min(room.x, room.z));
        if (inside <= 0.0) discard;
        float d = length(vUv - 0.5) * 2.0;
        float soft = 1.0 - smoothstep(0.0, 1.0, d);
        float a = mix(soft * soft, 1.0 - smoothstep(0.75, 1.0, d), vG);
        gl_FragColor = vec4(vC, a * vA * smoothstep(0.0, mix(0.12, 0.01, vG), inside));
      }`,
  });

  constructor() {
    this.mesh = new InstancedMesh(new PlaneGeometry(1, 1), this.mat, this.max);
    for (const [name, a] of [["aAlpha", this.alphaAttr], ["aGrain", this.grainAttr], ["aColor", this.colorAttr]] as const) {
      this.mesh.geometry.setAttribute(name, a);
      a.setUsage(DynamicDrawUsage);
    }
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  }

  clear() {
    this.n = 0;
    this.mesh.count = 0;
  }

  /** what was stirred at (x, y, z). `spread` = footprint radius to puff out of, `power` scales the outward/upward kick
   *  (bigger things throw more); `of`: the soil or substrate there, which decides what comes up */
  emit(x: number, y: number, z: number, count: number, size: number, spread: number, power: number, of: SubstrateDef) {
    const stir = STIRS[of.id] ?? SAND;
    const tones = [of.a, of.b, ...(of.speck ?? [])];
    const one = (grain: boolean, r: number, life: number, sink: number, thick: number, tone: number) => {
      if (this.n >= this.max) return;
      const i = this.n++;
      const a = Math.random() * Math.PI * 2, sp = (0.1 + Math.random() * 0.25) * power;
      this.x[i] = x + (Math.random() - 0.5) * 2 * spread;
      this.y[i] = y + 0.05 + Math.random() * (grain ? 0.04 : 0.2 * power);
      this.z[i] = z + (Math.random() - 0.5) * 2 * spread * 0.6;
      this.vx[i] = Math.cos(a) * sp;
      this.vz[i] = Math.sin(a) * sp * 0.6;
      this.vy[i] = grain ? (0.25 + Math.random() * 0.45) * power : (0.1 + Math.random() * 0.25) * power;
      this.r[i] = r;
      this.age[i] = 0;
      this.life[i] = life;
      this.sink[i] = sink;
      this.thick[i] = thick;
      this.grain[i] = grain ? 1 : 0;
      _c.setHex(tone);
      if (!grain) _c.lerp(_c2.setHex(0xffffff), 0.1);
      this.color.set([_c.r, _c.g, _c.b], i * 3);
    };
    for (let k = 0; k < count; k++) {
      const h = stir.haze, g = stir.grain;
      if (h) for (let j = 0; j < 2; j++) one(false, size * h.size * (0.6 + Math.random() * 0.9), (1.4 + Math.random() * 0.9) * h.life, h.sink, h.alpha, of.a);
      if (g) for (let j = 0; j < g.n; j++) one(true, g.size * (0.6 + Math.random() * 0.8), 0.9 + Math.random() * 0.8, g.sink, 1, tones[Math.floor(Math.random() * tones.length)]);
    }
  }

  private drop(i: number) {
    const j = --this.n;
    for (const a of [this.x, this.y, this.z, this.vx, this.vy, this.vz, this.r, this.age, this.life, this.sink, this.thick, this.grain]) a[i] = a[j];
    this.color.copyWithin(i * 3, j * 3, j * 3 + 3);
  }

  update(dt: number) {
    const u = this.mat.uniforms;
    u.uMin.value.set(-TANK.w / 2, glassFloor(), -TANK.d / 2);
    u.uMax.value.set(TANK.w / 2, TANK.h + TANK.head, TANK.d / 2);
    u.uBall.value.set(TANK.round ? 1 : 0, TANK.cy, TANK.R);
    const drag = Math.max(0, 1 - dt * 2.2);
    for (let i = this.n - 1; i >= 0; i--) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) {
        this.drop(i);
        continue;
      }
      this.vx[i] *= drag;
      this.vz[i] *= drag;
      // thrown up a touch, then sinking: a grain soon falls, a cloud drifts down
      this.vy[i] += (-this.sink[i] - this.vy[i]) * Math.min(1, dt * (this.grain[i] ? 4 : 1.8));
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.z[i] += this.vz[i] * dt;
      // the glass stops it (stirred up beside it, or drifting into it)
      _p.set(this.x[i], this.y[i], this.z[i]);
      keepInTank(_p, _p.y, this.grain[i] ? this.r[i] + 0.02 : Math.min(0.2, this.r[i]));
      this.x[i] = _p.x;
      this.z[i] = _p.z;
      const floor = floorHeight(this.x[i], this.z[i]);
      if (this.y[i] < floor) {
        this.y[i] = floor;
        if (this.grain[i]) this.vx[i] = this.vz[i] = 0;
      }
    }
    for (let i = 0; i < this.n; i++) {
      const u = this.age[i] / this.life[i], g = this.grain[i];
      _p.set(this.x[i], this.y[i], this.z[i]);
      // a puff grows into a cloud, then thins away; a grain keeps its size and is gone once it has settled
      _s.setScalar(this.r[i] * 2 * (g ? 1 : 0.7 + u * 1.1));
      _q.identity();
      this.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
      this.alpha[i] = g ? Math.min(1, (1 - u) * 3) : this.thick[i] * Math.min(1, u * 10) * Math.pow(1 - u, 1.2);
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.alphaAttr.needsUpdate = this.grainAttr.needsUpdate = this.colorAttr.needsUpdate = true;
  }
}

export { _c };
