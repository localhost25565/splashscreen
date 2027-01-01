// The ant colony (config/ants.ts). The colony is a few numbers in the save (env.ant…); the ants drawn are only runtime.
// Their nest is in the soil against the front glass, as in an ant farm: a shaft with galleries and chambers, dug a bit
// more as the colony grows, the queen in the deepest chamber, the brood beside her, a harvester's seeds near the top.
// Workers carry the dug grains out, forage on the ground and bring food home. Like everything alive here they only
// change while their tank runs; trouble wears the colony's health down slowly, with warnings, before any ant dies.
// (Plain numbers in env: an older copy of the game keeps those, so it can't lose a bought colony.)
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type Camera, type Material } from "three";
import { TANK, bowlRadius, glassZ, keepInTank, tankAtLeast, tankWater } from "#config";
import { ANTS, ANT_FOUNDERS, ANT_IDS, ANT_SHARE_SIZE, antKind, type AntId } from "#config/ants";
import { ANT_GEO, BROOD_GEO, DROP_GEO, GRAIN_GEO, SEED_GEO } from "#models/ants";
import type { Prey } from "#entities/pets/world";
import type { GameState } from "#save";
import { NEST_MAX, broodMat, gardenMat, grainMat, harvesterMat, honeyMat, nestMat, nestUniforms, seedMat } from "#scene/antSkin";
import { bedMaterial, floorHeight, floorSlope, glassFloor, layerOrder, MATERIALS, strata } from "#scene/ground";
import type { ItemSystem } from "./items";
import type { FoodSystem } from "./particles";

export type AntTrouble = "salt" | "land" | "soil" | "crowded" | "dry" | "hungry" | null;
export const ANT_TROUBLE: Record<Exclude<AntTrouble, null>, { is: string; fix: string }> = {
  salt: { is: "can't live by salt water", fix: "Change the water until it's fresh." },
  land: { is: "have no dry ground for their nest", fix: "Lower the water, or heap the ground higher." },
  soil: { is: "have nowhere to dig", fix: "Lay 2 cm or more of soil or sand on dry ground at the front glass." },
  crowded: { is: "are under strain from their neighbors", fix: "Move the pets out, or rehome the colony." },
  dry: { is: "are drying out", fix: "Put the lid on, or add water and plants." },
  hungry: { is: "are starving", fix: "Feed them." },
};

type Env = Partial<Record<"antKind" | "antN" | "antFood" | "antHealth" | "antDug" | "antX" | "antSeed" | "antPile" | "antGone", number>>;
const KEYS = ["antKind", "antN", "antFood", "antHealth", "antDug", "antX", "antSeed", "antPile", "antGone"] as const;

/** the lowest a nest goes: the glass foot and the frame hide what is below */
const nestFloor = () => glassFloor() + 0.07;
/** (a framed glass box's bottom band comes up to here: scene/tankCase.ts) */
const TRIM_TOP = -0.03;
/** the least depth of soil or sand they can nest in: 1.8 cm */
const MIN_DEPTH = 0.18;

/** one passage of the nest: from node `a` to node `b`; along: how far from the nest's middle, down: 0 ground .. 1 the bottom */
interface Passage {
  a: number;
  b: number;
  r: number;
  chamber: boolean;
  /** how much was dug before it, and its own length */
  from: number;
  len: number;
}
interface Nest {
  nodes: { dx: number; f: number }[];
  ways: Passage[];
  total: number;
}

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** the nest this colony will dig, in the order it digs it */
function plan(seed: number, depth: number, reach: number): Nest {
  const rnd = random(seed), levels = Math.min(4, Math.max(2, Math.round(depth / 0.16)));
  const k = Math.min(1, Math.max(0.7, depth / (levels * 0.16)));
  const nodes = [{ dx: 0, f: -0.06 }], ways: Passage[] = [];
  let total = 0;
  const dig = (a: number, dx: number, f: number, r: number, chamber = false) => {
    const b = nodes.push({ dx: Math.min(reach, Math.max(-reach, dx)), f }) - 1;
    const len = Math.max(0.03, Math.hypot(nodes[b].dx - nodes[a].dx, (f - nodes[a].f) * depth));
    ways.push({ a, b, r, chamber, from: total, len });
    total += len;
    return b;
  };
  const room = (at: number, side: number) => {
    // (galleries run off at their own slopes, up or down, so no two rooms lie level)
    const f = nodes[at].f, door = dig(at, nodes[at].dx + side * (0.06 + rnd() * 0.2), Math.min(0.94, f + (rnd() - 0.4) * 0.16), 0.022 * k);
    dig(door, nodes[door].dx + side * (0.1 + rnd() * 0.2), Math.min(0.94, nodes[door].f + (rnd() - 0.5) * 0.06), (0.05 + rnd() * 0.016) * k, true);
  };
  const landings: number[] = [];
  let at = 0;
  for (let i = 1; i <= levels; i++) {
    const f = (i - 0.15 + rnd() * 0.2) / (levels + 0.25), mid = dig(at, nodes[at].dx + (rnd() - 0.5) * 0.24, (nodes[at].f + f) / 2, 0.022 * k);
    at = dig(mid, nodes[mid].dx + (rnd() - 0.5) * 0.24, f, 0.022 * k);
    landings.push(at);
    room(at, i % 2 ? 1 : -1);
  }
  landings.forEach((n, i) => room(n, i % 2 ? 1 : -1));
  return { nodes, ways: ways.slice(0, NEST_MAX), total };
}

/** an ant in the nest (a passage and how far along it) or out on the ground */
interface Ant {
  major: boolean;
  out: boolean;
  way: number;
  t: number;
  dir: number;
  /** how far to one side of the passage, -1..1 */
  off: number;
  wait: number;
  x: number;
  z: number;
  head: number;
  tx: number;
  tz: number;
  /** what it carries: nothing, food, a grain */
  carry: 0 | 1 | 2;
  home: boolean;
  stride: number;
  amp: number;
  size: number;
  pos: Vector3;
}

/** workers that always keep out of a frog's sight, so it never hunts a colony out */
const HIDDEN = ANT_FOUNDERS + 2;
/** what one worker fills a frog up by (a springtail, a third as long: 1.8) */
const BITE = 4;

const MAX = { worker: 150, major: 30, queen: 1, brood: 48, seed: 140, drop: 24, grain: 110 };
const UP = new Vector3(0, 1, 0);
const _m = new Matrix4(), _q = new Quaternion(), _tilt = new Quaternion(), _s = new Vector3(), _p = new Vector3(), _n = new Vector3();
const _x = new Vector3(), _y = new Vector3(), _z = new Vector3();
const between = (a: number, b: number) => a + Math.random() * (b - a);

function instances(geo: BufferGeometry, mat: Material, max: number, gait = false) {
  const g = gait ? geo : geo.clone();
  const m = new InstancedMesh(g, mat, max);
  m.count = 0;
  m.frustumCulled = false;
  m.receiveShadow = true;
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  if (gait) g.setAttribute("aGait", new InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(DynamicDrawUsage));
  return m;
}

export class AntSystem {
  readonly group = new Group();
  private readonly meshes: Record<AntId, { worker: InstancedMesh; major: InstancedMesh | null; queen: InstancedMesh }>;
  private readonly brood = instances(BROOD_GEO, broodMat, MAX.brood);
  private readonly seeds = instances(SEED_GEO, seedMat, MAX.seed);
  private readonly drops = instances(DROP_GEO, honeyMat, MAX.drop);
  private readonly grains = instances(GRAIN_GEO, grainMat, MAX.grain);
  private readonly sheet: Mesh;
  private readonly ants: Ant[] = [];
  private nest: Nest | null = null;
  private nestKey = "";
  /** the depth the nest was planned to, and where it stands */
  private depth = 0;
  private x0 = 0;
  private refit = 0;
  private clock = 0;
  private readonly warned = new Set<string>();
  private readonly queenAt = new Vector3();
  private shown: AntId | null = null;

  constructor(private readonly s: GameState, private readonly items: ItemSystem, private readonly food: FoodSystem) {
    const set = (id: AntId, mat: Material) => {
      const g = ANT_GEO[id];
      return { worker: instances(g.worker, mat, MAX.worker, true), major: g.major && instances(g.major, mat, MAX.major, true), queen: instances(g.queen, mat, MAX.queen, true) };
    };
    this.meshes = { harvester: set("harvester", harvesterMat), garden: set("garden", gardenMat) };
    const geo = new BufferGeometry();
    const COLS = 48, ROWS = 8, idx: number[] = [];
    geo.setAttribute("position", new BufferAttribute(new Float32Array((COLS + 1) * (ROWS + 1) * 3), 3).setUsage(DynamicDrawUsage));
    geo.setAttribute("normal", new BufferAttribute(new Float32Array((COLS + 1) * (ROWS + 1) * 3), 3).setUsage(DynamicDrawUsage));
    for (let i = 0; i < COLS; i++)
      for (let j = 0; j < ROWS; j++) {
        const a = i * (ROWS + 1) + j, b = a + ROWS + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    geo.setIndex(idx);
    this.sheet = new Mesh(geo, nestMat);
    this.sheet.frustumCulled = false;
    this.sheet.receiveShadow = true;
    this.sheet.visible = false;
    this.group.add(this.sheet, this.brood, this.seeds, this.drops, this.grains);
    for (const m of Object.values(this.meshes)) this.group.add(m.worker, m.queen, ...(m.major ? [m.major] : []));
  }

  // ------------------------------------------------------------ the colony

  private get floor() {
    return !TANK.round && this.s.look.frame !== "glass" ? TRIM_TOP : nestFloor();
  }
  private get env() {
    return this.s.env as unknown as Env;
  }
  get kind() {
    return antKind(this.env);
  }
  get workers() {
    return this.kind ? Math.floor(Math.max(0, this.env.antN ?? 0)) : 0;
  }
  get larder() {
    return Math.max(0, Math.min(100, this.env.antFood ?? 0));
  }
  get health() {
    return Math.max(0, Math.min(100, this.env.antHealth ?? 100));
  }

  /** a bought queen and her first workers move in */
  found(id: AntId) {
    this.clear();
    Object.assign(this.env, { antKind: ANT_IDS.indexOf(id) + 1, antN: ANT_FOUNDERS, antFood: 60, antHealth: 100, antDug: 0.4, antSeed: 1 + Math.floor(Math.random() * 1e9), antPile: 0, antGone: 0 });
    const site = this.bestSite();
    if (site) this.env.antX = +(site.x / TANK.w).toFixed(3);
  }

  /** the colony is given away: the nest goes with it */
  rehome() {
    for (const k of KEYS) delete this.env[k];
    this.clear();
  }

  /** where the ground meets the front glass, at x along it */
  private frontZ(x: number) {
    if (!TANK.round) return TANK.d / 2;
    const r = bowlRadius(TANK.sand) - 0.02;
    return Math.sqrt(Math.max(0, r * r - x * x));
  }

  /** how much soil or sand there is to dig at x along the front glass, from the ground down (0: under water, or none) */
  private site(x: number) {
    const z = this.frontZ(x), top = floorHeight(x, z);
    const water = TANK.level > 0.02 ? TANK.level : -9;
    if (top <= water + 0.02) return { depth: 0, top, wet: true };
    const base = bedMaterial(this.s.look.substrate), layers: [number, number][] = [];
    strata(x, z, layerOrder(x, z), layers);
    const low = Math.max(this.floor, water);
    let y = top;
    // (down from the top, as far as the layers are ones they can dig)
    for (let i = layers.length - 1; i >= 0; i--) {
      const [m] = layers[i], under = i ? layers[i - 1][1] : low;
      if (y - Math.max(low, under) < 0.002) continue;
      const mat = m < 0 ? base : MATERIALS[m];
      if (mat !== "soil" && mat !== "sand") break;
      y = Math.max(low, under);
      if (y <= low) break;
    }
    return { depth: top - y, top, wet: false };
  }

  private bestSite() {
    const half = TANK.round ? 0.55 : TANK.w / 2 - 0.45;
    let best: { x: number; depth: number } | null = null, score = 0;
    for (let i = 0; i <= 20; i++) {
      const x = (i / 10 - 1) * half, depth = this.site(x).depth;
      if (depth < MIN_DEPTH) continue;
      // (room to either side counts too, and they keep toward the left of the middle, clear of the food)
      const around = Math.min(this.site(x - 0.3).depth, this.site(x + 0.3).depth), s = depth + around - Math.abs(x + half * 0.2) * 0.05;
      if (s > score) {
        score = s;
        best = { x, depth };
      }
    }
    return best;
  }

  /** is there anywhere at all dry along the front glass */
  private anyDry() {
    const half = TANK.round ? 0.55 : TANK.w / 2 - 0.45;
    for (let i = 0; i <= 12; i++) if (!this.site((i / 6 - 1) * half).wet) return true;
    return false;
  }

  /** what is wrong for a colony of `id` in this tank, or null (also asked before buying one) */
  trouble(id: AntId, humidity: number, pets: number): AntTrouble {
    if (tankWater() === "salt") return "salt";
    const mine = this.kind === id ? this.env.antX : undefined;
    if ((mine === undefined || this.site(mine * TANK.w).depth < MIN_DEPTH) && !this.bestSite()) return this.anyDry() ? "soil" : "land";
    if (pets > 0 && (!ANTS[id].peaceful || !tankAtLeast(ANT_SHARE_SIZE))) return "crowded";
    if (humidity < ANTS[id].humidity) return "dry";
    return this.kind === id && this.larder <= 0 ? "hungry" : null;
  }

  /** put food down for them; returns why not, or null */
  feed(): string | null {
    if (!this.kind) return "No Ants Here";
    const e = this.env, pile = e.antPile ?? 0;
    if (this.larder + pile > 85) return "They Have Plenty";
    e.antPile = Math.min(60, pile + 40);
    return null;
  }

  /** the colony's life, about once a second. Returns news to tell */
  live(dt: number, humidity: number, pets: number): string[] {
    if ((this.clock += dt) < 1) return [];
    const step = this.clock;
    this.clock = 0;
    const id = this.kind;
    if (!id) return [];
    const def = ANTS[id], e = this.env, news: string[] = [], name = `Your ${def.name.toLowerCase()}`;
    let n = Math.max(0, e.antN ?? 0), food = this.larder, health = this.health;

    // the nest: kept where it is while it can be, else begun again
    if (e.antX === undefined || this.site(e.antX * TANK.w).depth < MIN_DEPTH) {
      const to = this.bestSite();
      if (to) {
        if (e.antX !== undefined && (e.antDug ?? 0) > 0.4) news.push(`${name} lost their nest and started a new one.`);
        e.antX = +(to.x / TANK.w).toFixed(3);
        e.antDug = 0.4;
      }
    }

    // carrying food home: what was put down, and flakes and pellets lying near on dry ground
    if ((e.antPile ?? 0) > 0) {
      const took = Math.min(e.antPile!, (0.5 + n * 0.02) * step, 100 - food);
      food += took;
      e.antPile = +(e.antPile! - took).toFixed(2);
      if (took <= 0) e.antPile = 0;
    }
    if (food < 95 && n >= 1 && e.antX !== undefined) {
      const x = e.antX * TANK.w;
      if (this.food.takeDry(x, this.frontZ(x), 2)) food = Math.min(100, food + 3);
    }
    food = Math.max(0, food - (0.025 + n * 0.0011) * step);
    e.antFood = +food.toFixed(3);

    const trouble = this.trouble(id, humidity, pets);
    if (trouble) {
      health = Math.max(0, health - (100 / 600) * step);
      if (!this.warned.has(trouble)) {
        this.warned.add(trouble);
        news.push(`${name} ${ANT_TROUBLE[trouble].is}. ${ANT_TROUBLE[trouble].fix}`);
      }
      if (health < 40 && !this.warned.has("weak")) {
        this.warned.add("weak");
        news.push(`${name} are getting weak and will soon die. ${ANT_TROUBLE[trouble].fix}`);
      }
      if (health <= 0) {
        if (n > 0) {
          if (!this.warned.has("dying")) {
            this.warned.add("dying");
            news.push(`${name} are dying. ${ANT_TROUBLE[trouble].fix}`);
          }
          n = Math.max(0, n - step / 12);
        } else if ((e.antGone = (e.antGone ?? 0) + step) > 180) {
          this.rehome();
          return [...news, `Your ant colony has died.`];
        }
      }
    } else {
      // (the warning of an empty larder coming stands until it has been filled again)
      const low = this.warned.has("low") && food < 40;
      this.warned.clear();
      if (low) this.warned.add("low");
      health = Math.min(100, health + (100 / 240) * step);
      e.antGone = 0;
      // the queen lays, and a well fed colony grows
      if (health > 80 && food > 10 && n < def.max) n = Math.min(def.max, n + ((n * (1 - n / def.max)) / def.breeds + 0.004) * step);
      if (food < 25) {
        if (!this.warned.has("low")) this.warned.add("low"), news.push(`${name} are running low on food. Feed them.`);
      }
    }
    e.antN = +n.toFixed(3);
    e.antHealth = +health.toFixed(2);
    if (this.nest && health > 50 && n >= 1) e.antDug = +Math.max(e.antDug ?? 0.4, Math.min(this.nest.total, 0.4 + n * 0.06, (e.antDug ?? 0.4) + (0.002 + n * 0.0002) * step)).toFixed(3);
    return news;
  }

  // ------------------------------------------------------------ the nest

  /** dug how far along a passage, 0..1 */
  private dug(w: Passage) {
    return Math.min(1, Math.max(0, ((this.env.antDug ?? 0) - w.from) / w.len));
  }

  /** a node of the nest in the tank: along the front glass, down from the ground there */
  private nodeAt(i: number, out: Vector3) {
    const node = this.nest!.nodes[i], x = this.x0 + node.dx, top = floorHeight(x, this.frontZ(x));
    const low = Math.max(this.floor + 0.03, TANK.level > 0.02 ? TANK.level + 0.02 : -9);
    const y = node.f <= 0 ? top + 0.02 : Math.max(Math.min(low, top - 0.04), top - node.f * this.depth);
    return out.set(x, y, glassZ(1, x, y, TANK.round ? 0.006 : -0.014));
  }

  /** the passages and the sheet they're drawn on, fitted to the ground and the water as they are now */
  private fit() {
    const e = this.env, id = this.kind;
    this.x0 = (e.antX ?? 0) * TANK.w;
    const here = id && e.antX !== undefined ? this.site(this.x0) : null;
    if (!here || here.depth < MIN_DEPTH) {
      this.nest = null;
      this.nestKey = "";
      this.sheet.visible = false;
      return;
    }
    // (planned once for a depth; small changes to the ground only move it)
    const reach = TANK.round ? 0.5 : Math.min(1.1, TANK.w * 0.22), deep = Math.min(0.75, Math.round(here.depth * 12) / 12);
    const key = `${e.antSeed}:${deep}:${reach}`;
    if (key !== this.nestKey) {
      this.nestKey = key;
      this.nest = plan(e.antSeed ?? 1, deep, reach);
      for (const a of this.ants) a.way = 0, a.t = 0, a.out = false;
    }
    this.depth = here.depth * 0.92;
    let count = 0;
    const a = new Vector3(), b = new Vector3();
    for (const w of this.nest!.ways) {
      const k = this.dug(w);
      if (k <= 0) break;
      this.nodeAt(w.a, a);
      this.nodeAt(w.b, b).lerpVectors(a, b, k);
      nestUniforms.uSeg.value[count].set(a.x, a.y, b.x, b.y);
      nestUniforms.uRad.value[count] = w.r;
      count++;
    }
    nestUniforms.uCount.value = count;
    nestUniforms.uSoil.value.set(bedMaterial(this.s.look.substrate) === "sand" && !this.soilAt(this.x0) ? 0xb08f62 : 0x5a3d27);
    grainMat.color.copy(nestUniforms.uSoil.value).multiplyScalar(1.25);
    const pos = this.sheet.geometry.getAttribute("position") as BufferAttribute, nor = this.sheet.geometry.getAttribute("normal") as BufferAttribute;
    const COLS = 48, ROWS = 8, left = this.x0 - reach - 0.12, right = this.x0 + reach + 0.12;
    const edge = TANK.round ? bowlRadius(0) - 0.05 : TANK.w / 2 - 0.02;
    let v = 0;
    for (let i = 0; i <= COLS; i++) {
      const x = Math.min(edge, Math.max(-edge, left + ((right - left) * i) / COLS)), top = floorHeight(x, this.frontZ(x));
      const bottom = Math.min(top, Math.max(this.floor, TANK.level > 0.02 ? TANK.level : -9));
      for (let j = 0; j <= ROWS; j++) {
        const y = bottom + ((top - bottom) * j) / ROWS, z = glassZ(1, x, y, TANK.round ? 0.004 : -0.012);
        pos.setXYZ(v, x, y, z);
        const len = TANK.round ? Math.hypot(x, z) || 1 : 1;
        nor.setXYZ(v++, TANK.round ? x / len : 0, 0, TANK.round ? z / len : 1);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
    this.sheet.visible = true;
  }

  private soilAt(x: number) {
    const layers: [number, number][] = [];
    strata(x, this.frontZ(x), layerOrder(x, this.frontZ(x)), layers);
    let top = layers.length - 1;
    while (top > 0 && layers[top][1] - layers[top - 1][1] < 0.02) top--;
    return MATERIALS[layers[top][0]] === "soil";
  }

  // ------------------------------------------------------------ the ants

  /** the hole in the ground */
  private get entrance() {
    const x = this.x0 + (this.nest?.nodes[0].dx ?? 0);
    return { x, z: this.frontZ(x) - 0.07 };
  }
  /** the hole in the ground, if they have a nest: others keep off it */
  get door() {
    return this.nest ? this.entrance : null;
  }
  /** where their food is put down */
  private get larderSpot() {
    const e = this.entrance, side = e.x > 0 ? -1 : 1;
    return keepInTank({ x: e.x + side * 0.45, z: e.z - 0.2 }, TANK.level, 0.25);
  }

  private dry(x: number, z: number): number | null {
    const y = this.items.landAt(x, z);
    return y > TANK.level - 0.02 ? y : null;
  }

  private spawn(i: number): Ant {
    const out = !this.nest || i % 4 === 0, at = this.entrance;
    const ways = this.nest ? this.nest.ways.filter((w) => this.dug(w) > 0).length : 0;
    return {
      // about one in ten of a harvester colony grows up a big-headed major
      major: !!this.shown && !!this.meshes[this.shown].major && this.ants.filter((a) => a.major).length < Math.floor((i + 7) / 10), out, way: Math.floor(Math.random() * Math.max(1, ways)), t: Math.random(), dir: Math.random() < 0.5 ? 1 : -1, off: between(-1, 1), wait: Math.random(),
      x: at.x + between(-0.3, 0.3), z: at.z + between(-0.25, 0.03), head: Math.random() * 6.28, tx: at.x, tz: at.z, carry: 0, home: false,
      stride: Math.random() * 6, amp: 0, size: between(0.85, 1.12), pos: new Vector3(),
    };
  }

  /** out on the ground: to the food and back, a look around, a grain to the rim of the hole */
  private forage(a: Ant, speed: number, dt: number) {
    const door = this.nest ? this.entrance : null;
    const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
    let walking = 0;
    if (a.wait > 0) a.wait -= dt;
    else if (d < 0.04) {
      if (door && a.home) {
        a.out = false;
        a.way = 0;
        a.t = 0;
        a.dir = 1;
        a.carry = 0;
        a.home = false;
        return 0;
      }
      a.wait = between(0.1, 0.8);
      const pile = this.env.antPile ?? 0, spot = this.larderSpot;
      if (pile > 0 && Math.hypot(a.x - spot.x, a.z - spot.z) < 0.15 && door) {
        a.carry = 1;
        a.home = true;
        a.tx = door.x;
        a.tz = door.z;
      } else if (a.carry === 2) {
        a.carry = 0;
        a.home = true;
        a.tx = door!.x;
        a.tz = door!.z;
      } else if (pile > 0 && Math.random() < 0.85) {
        a.tx = spot.x + between(-0.08, 0.08);
        a.tz = spot.z + between(-0.08, 0.08);
      } else if (door && Math.random() < 0.3) {
        a.home = true;
        a.tx = door.x;
        a.tz = door.z;
      } else {
        const from = door ?? { x: a.x, z: a.z }, to = keepInTank({ x: from.x + between(-0.9, 0.9), z: from.z + between(-0.9, 0.15) }, TANK.level, 0.1);
        a.tx = to.x;
        a.tz = to.z;
      }
    } else {
      const turn = Math.atan2(-dz, dx) - a.head;
      a.head += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9) + (Math.random() - 0.5) * dt * 5; // (ants never walk quite straight)
      const go = Math.min(d, speed * dt), x = a.x + Math.cos(a.head) * go, z = a.z - Math.sin(a.head) * go;
      if (this.dry(x, z) === null) {
        a.head += Math.PI * between(0.6, 1.4);
        a.tx = door?.x ?? a.x;
        a.tz = door?.z ?? a.z;
      } else {
        a.x = x;
        a.z = z;
        walking = 1;
      }
    }
    return walking;
  }

  /** through the passages, turning off at the forks */
  private burrow(a: Ant, speed: number, dt: number) {
    const nest = this.nest!;
    let w = nest.ways[a.way], k = w ? this.dug(w) : 0;
    if (k <= 0) {
      a.way = 0;
      a.t = 0;
      a.dir = 1;
      w = nest.ways[0];
      k = this.dug(w) || 1;
    }
    if (a.wait > 0) {
      a.wait -= dt;
      return 0;
    }
    if (Math.random() < dt * (w.chamber ? 0.7 : 0.08)) a.wait = between(0.3, w.chamber ? 3 : 1);
    a.t += (a.dir * speed * 0.6 * dt) / w.len;
    if (a.t > 0 && a.t < k) return 1;
    a.t = Math.min(k, Math.max(0, a.t));
    const node = a.dir > 0 && k >= 1 ? w.b : a.dir < 0 ? w.a : -1;
    if (node === 0) {
      a.out = true;
      a.home = false;
      const at = this.entrance;
      a.x = a.tx = at.x;
      a.z = a.tz = at.z;
      // (some bring up a grain they have dug)
      a.carry = (this.env.antDug ?? 0) < Math.min(nest.total, 0.4 + this.workers * 0.06) && Math.random() < 0.7 ? 2 : 0;
      if (a.carry) a.tx = at.x + between(-0.14, 0.14), a.tz = at.z - between(0.05, 0.12);
      return 1;
    }
    // (at a dead end, or the face being dug, it turns back)
    const on = node < 0 ? [] : nest.ways.map((x, i) => ({ x, i })).filter(({ x, i }) => i !== a.way && this.dug(x) > 0 && (x.a === node || x.b === node));
    if (!on.length) {
      a.dir = -a.dir;
      return 1;
    }
    const to = on[Math.floor(Math.random() * on.length)];
    a.way = to.i;
    a.dir = to.x.a === node ? 1 : -1;
    a.t = to.x.a === node ? 0 : this.dug(to.x);
    return 1;
  }

  /** an ant in the tank: `up` is out of the ground, or out of the glass toward the viewer */
  private pose(mesh: InstancedMesh, n: number, at: Vector3, fwd: Vector3, up: Vector3, size: number, a: Ant | null) {
    _y.copy(up).normalize();
    _x.copy(fwd).addScaledVector(_y, -fwd.dot(_y)).normalize();
    _z.crossVectors(_x, _y);
    _m.makeBasis(_x, _y, _z).scale(_s.setScalar(size)).setPosition(at);
    mesh.setMatrixAt(n, _m);
    (mesh.geometry.getAttribute("aGait") as InstancedBufferAttribute | undefined)?.setXY(n, a ? a.stride % (Math.PI * 2) : 0, a ? a.amp : 0);
  }

  private item(mesh: InstancedMesh, n: number, x: number, y: number, z: number, size: number, turn: number) {
    _q.setFromAxisAngle(UP, turn);
    if (Math.abs(y - floorHeight(x, z)) < 0.02) _q.premultiply(_tilt.setFromUnitVectors(UP, floorSlope(x, z, _n)));
    mesh.setMatrixAt(n, _m.compose(_p.set(x, y, z), _q, _s.setScalar(size)));
  }

  update(dt: number) {
    const id = this.kind;
    if (!id) {
      if (this.shown) this.clear();
      return;
    }
    const def = ANTS[id];
    if (this.shown !== id) {
      this.clear();
      this.shown = id;
      broodMat.color.set(id === "harvester" ? 0xeee6cf : 0xd2ae7a);
      seedMat.color.set(0xbf9450);
      honeyMat.color.set(0xe29a18);
    }
    if ((this.refit -= dt) <= 0) {
      this.refit = 0.4;
      this.fit();
    }
    const dryLand = this.items.shares().land > 0.02;
    const want = dryLand ? Math.min(MAX.worker, this.workers) : 0;
    if (this.ants.length > want) this.ants.length = want;
    while (this.ants.length < want) this.ants.push(this.spawn(this.ants.length));
    // cold ants are slow
    const speed = def.speed * Math.min(1.3, Math.max(0.2, (this.s.env.temp - 8) / 16)) * (0.4 + 0.6 * (this.health / 100));
    const m = this.meshes[id];
    let workers = 0, majors = 0, grains = 0, seeds = 0, drops = 0;
    const up = new Vector3(), fwd = new Vector3(), a0 = new Vector3(), b0 = new Vector3();
    for (let i = 0; i < this.ants.length; i++) {
      const a = this.ants[i];
      const size = ((a.major ? def.major : def.worker) / 10) * a.size;
      if (!this.nest) a.out = true;
      const walking = a.out ? this.forage(a, speed, dt) : this.burrow(a, speed, dt);
      a.amp += (walking - a.amp) * Math.min(1, dt * 12);
      a.stride += (walking * speed * dt * 11) / size;
      if (a.out) {
        let y = this.dry(a.x, a.z);
        if (y === null) {
          const at = this.entrance;
          a.x = a.tx = at.x;
          a.z = a.tz = at.z;
          y = this.items.landAt(a.x, a.z);
        }
        if (y - floorHeight(a.x, a.z) < 0.02) floorSlope(a.x, a.z, up);
        else up.copy(UP);
        a.pos.set(a.x, y, a.z);
        fwd.set(Math.cos(a.head), 0, -Math.sin(a.head));
      } else {
        const w = this.nest!.ways[a.way];
        this.nodeAt(w.a, a0);
        this.nodeAt(w.b, b0);
        fwd.subVectors(b0, a0).setZ(0).normalize();
        const room = Math.max(0, w.r - size * 0.25);
        a.pos.lerpVectors(a0, b0, a.t);
        a.pos.x += -fwd.y * a.off * room;
        a.pos.y += fwd.x * a.off * room;
        a.pos.z = glassZ(1, a.pos.x, a.pos.y, TANK.round ? 0.002 : -0.02);
        if (a.dir < 0) fwd.negate();
        if (TANK.round) up.set(a.pos.x, 0, a.pos.z).normalize();
        else up.set(0, 0, 1);
      }
      const mesh = a.major ? m.major! : m.worker;
      this.pose(mesh, a.major ? majors++ : workers++, a.pos, fwd, up, size, a);
      if (a.carry) {
        _p.copy(a.pos).addScaledVector(fwd, size * 0.55).addScaledVector(up, size * 0.14);
        const load = size * (a.carry === 2 ? 0.28 : 0.42), to = a.carry === 2 ? this.grains : id === "harvester" ? this.seeds : this.drops;
        const at = a.carry === 2 ? grains : id === "harvester" ? seeds : drops;
        if (at < to.instanceMatrix.count) {
          to.setMatrixAt(at, _m.compose(_p, _q.setFromUnitVectors(UP, up), _s.setScalar(load)));
          if (a.carry === 2) grains++;
          else if (id === "harvester") seeds++;
          else drops++;
        }
      }
    }
    for (const [mesh, n] of [[m.worker, workers], [m.major, majors]] as const) if (mesh) this.show(mesh, n);
    this.drawHome(id, dryLand, grains, seeds, drops);
  }

  private show(mesh: InstancedMesh, n: number) {
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    const g = mesh.geometry.getAttribute("aGait");
    if (g) g.needsUpdate = true;
  }

  /** the queen, the brood, the stores, the crater round the hole and the food put down */
  private drawHome(id: AntId, dryLand: boolean, grains: number, seeds: number, drops: number) {
    const def = ANTS[id], queen = this.meshes[id].queen, size = def.queen / 10;
    let brood = 0;
    const up = new Vector3(0, 0, 1), fwd = new Vector3(1, 0, 0), a = new Vector3(), b = new Vector3();
    const rooms = this.nest ? this.nest.ways.filter((w) => w.chamber && this.dug(w) > 0.5) : [];
    // deepest first: the queen's, then the brood's; the topmost holds the seeds
    const deep = [...rooms].sort((x, y) => this.nest!.nodes[y.a].f - this.nest!.nodes[x.a].f);
    const home = deep[0] ?? (this.nest ? this.nest.ways.filter((w) => this.dug(w) > 0).at(-1) : undefined);
    const floorOf = (w: Passage, t: number, lift: number, out: Vector3) => {
      this.nodeAt(w.a, a);
      this.nodeAt(w.b, b);
      b.lerpVectors(a, b, this.dug(w));
      out.lerpVectors(a, b, t);
      out.y += lift - w.r * 0.45;
      out.z = glassZ(1, out.x, out.y, TANK.round ? 0.002 : -0.02);
      return out;
    };
    let queens = 0;
    if (home) {
      floorOf(home, 0.6, size * 0.12, this.queenAt);
      fwd.set(this.nest!.nodes[home.b].dx < this.nest!.nodes[home.a].dx ? -1 : 1, 0, 0);
      if (TANK.round) up.set(this.queenAt.x, 0, this.queenAt.z).normalize();
      this.pose(queen, queens++, this.queenAt, fwd, up, size, null);
      // eggs, grubs and pupae, more of them when well fed
      const nursery = deep[1] ?? home, many = Math.min(MAX.brood, Math.round((3 + this.workers * 0.35) * Math.min(1, this.larder / 40)));
      for (let i = 0; i < many; i++) {
        const r = random(i * 977 + 5), s = 0.018 + r() * 0.024;
        const p = floorOf(nursery, 0.1 + r() * (nursery === home ? 0.3 : 0.8), r() * 0.022, _p);
        _q.setFromAxisAngle(up, (r() - 0.5) * 1.6);
        this.brood.setMatrixAt(brood++, _m.compose(p, _q, _s.setScalar(s)));
      }
      if (id === "harvester") {
        const barn = deep.at(-1) ?? home, many = Math.round(this.larder * 0.6);
        for (let i = 0; i < many && seeds < MAX.seed; i++) {
          const r = random(i * 613 + 9), p = floorOf(barn, 0.05 + r() * 0.9, r() * r() * 0.035, _p);
          _q.setFromAxisAngle(up, r() * 6.28);
          this.seeds.setMatrixAt(seeds++, _m.compose(p, _q, _s.setScalar(0.022 + r() * 0.01)));
        }
      }
    } else if (dryLand) {
      // no nest to go to: the queen waits out on the ground
      const at = this.bestDry();
      if (at) {
        this.queenAt.copy(at);
        this.pose(queen, queens++, this.queenAt, fwd.set(1, 0, 0), up.set(0, 1, 0), size, null);
      }
    }
    if (this.nest) {
      // the crater of dug grains round the hole
      const at = this.entrance, many = Math.min(70, Math.round((this.env.antDug ?? 0) * 18));
      for (let i = 0; i < many && grains < MAX.grain; i++) {
        const r = random(i * 331 + 1), ang = r() * 6.28, far = 0.04 + r() * r() * 0.09;
        const x = at.x + Math.cos(ang) * far, z = Math.min(this.frontZ(x) - 0.008, at.z + Math.sin(ang) * far);
        this.item(this.grains, grains++, x, floorHeight(x, z), z, 0.014 + r() * 0.016, r() * 6.28);
      }
    }
    const pile = this.env.antPile ?? 0;
    if (pile > 0 && dryLand) {
      const spot = this.larderSpot;
      if (id === "harvester")
        for (let i = 0; i < pile * 1.5 && seeds < MAX.seed; i++) {
          const r = random(i * 131 + 3), ang = r() * 6.28, far = r() * 0.13, x = spot.x + Math.cos(ang) * far, z = spot.z + Math.sin(ang) * far;
          this.item(this.seeds, seeds++, x, this.items.landAt(x, z) + r() * r() * 0.02, z, 0.03 + r() * 0.015, r() * 6.28);
        }
      else
        for (let i = 0; i < Math.ceil(pile / 10) && drops < MAX.drop; i++) {
          const r = random(i * 71 + 2), x = spot.x + (r() - 0.5) * 0.16, z = spot.z + (r() - 0.5) * 0.12;
          this.item(this.drops, drops++, x, this.items.landAt(x, z) - 0.004, z, 0.035 + Math.min(1, pile / 40) * 0.035 * r() + 0.02, 0);
        }
    }
    this.show(queen, queens);
    this.show(this.brood, brood);
    this.show(this.seeds, seeds);
    this.show(this.drops, drops);
    this.show(this.grains, grains);
  }

  private bestDry(): Vector3 | null {
    for (let i = 0; i < 40; i++) {
      const x = ((i % 8) / 8 - 0.45) * TANK.w * 0.8, z = this.frontZ(x) - 0.1 - Math.floor(i / 8) * 0.25, y = this.dry(x, z);
      if (y !== null) return new Vector3(x, y, z);
    }
    return null;
  }

  /** empty the tank of ants (switching tanks; the colony stays in the save) */
  clear() {
    this.ants.length = 0;
    this.nest = null;
    this.nestKey = "";
    this.refit = 0;
    this.shown = null;
    this.sheet.visible = false;
    for (const c of this.group.children) if (c instanceof InstancedMesh) c.count = 0;
    this.warned.clear();
    this.clock = 0;
  }

  // ------------------------------------------------------------ the frog

  /** A worker out on the ground that a frog can see within `maxD` of p: one of the few nearest (not the big majors, too
   *  much of a mouthful). None when only a handful are left. */
  prey(p: Vector3, maxD: number): Prey | null {
    if (this.workers <= HIDDEN) return null;
    const far = (a: Ant) => (a.x - p.x) ** 2 + (a.z - p.z) ** 2;
    const near = this.ants.filter((a) => a.out && !a.major && far(a) < maxD * maxD).sort((a, b) => far(a) - far(b));
    const a = near[Math.floor(Math.random() * Math.min(3, near.length))];
    return a ? { pos: a.pos, food: BITE, alive: () => a.out && this.ants.includes(a) } : null;
  }

  /** eaten: one worker fewer. False if it is gone, or safe in the nest */
  eaten(prey: Prey): boolean {
    const i = this.ants.findIndex((a) => a.out && a.pos === prey.pos);
    if (i < 0) return false;
    this.ants.splice(i, 1);
    this.env.antN = +Math.max(0, (this.env.antN ?? 0) - 1).toFixed(3);
    return true;
  }

  // ------------------------------------------------------------ for the player

  /** the nest's middle and its size, for a close look from the side (null: no nest dug) */
  nestView(): { at: Vector3; wide: number; tall: number } | null {
    if (!this.nest) this.fit();
    if (!this.nest) return null;
    let x0 = 1e3, x1 = -1e3, y0 = 1e3, y1 = -1e3;
    const p = new Vector3();
    for (const w of this.nest.ways) {
      if (this.dug(w) <= 0) break;
      for (const n of [w.a, w.b]) {
        this.nodeAt(n, p);
        x0 = Math.min(x0, p.x - w.r);
        x1 = Math.max(x1, p.x + w.r);
        y0 = Math.min(y0, p.y - w.r);
        y1 = Math.max(y1, p.y + w.r);
      }
    }
    const at = new Vector3((x0 + x1) / 2, (y0 + y1) / 2, 0);
    at.z = glassZ(1, at.x, at.y, 0);
    return { at, wide: x1 - x0, tall: y1 - y0 };
  }

  /** what is under screen point (px, py): an ant out on the ground, or the nest */
  pick(px: number, py: number, radius: number, camera: Camera, w: number, h: number): { ant: Vector3 } | "nest" | null {
    const near = (v: Vector3) => {
      _p.copy(v).project(camera);
      return Math.hypot((_p.x * 0.5 + 0.5) * w - px, (-_p.y * 0.5 + 0.5) * h - py);
    };
    if (!this.kind) return null;
    if (this.nest) {
      const a = new Vector3(), b = new Vector3(), at = new Vector3();
      for (const way of this.nest.ways) {
        const k = this.dug(way);
        if (k <= 0) break;
        this.nodeAt(way.a, a);
        this.nodeAt(way.b, b);
        for (let i = 0; i <= 4; i++) if (near(at.lerpVectors(a, b, (i / 4) * k)) < radius) return "nest";
      }
    }
    let best = radius, found: Vector3 | null = null;
    for (const a of this.ants) {
      const d = near(a.pos);
      if (d < best) best = d, found = a.pos;
    }
    return found && { ant: found };
  }
}
