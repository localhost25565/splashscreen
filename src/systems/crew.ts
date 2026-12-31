// The cleanup crew (config/crew.ts): springtails and isopods living on the land, and the dead leaves lying there. A
// colony is a number in the save (env.crew); the animals drawn are only runtime, scattered again when a tank is loaded.
// They walk about, gather at droppings, rotted food, dead leaves and dead plants and eat them away, and breed while
// their land stays damp. Like everything alive here they only change while their tank runs.
import { DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, type Camera, type Material } from "three";
import { TANK, catalogById, keepInTank, tankWater } from "#config";
import { ECO } from "#config/ecosystem";
import { CREW, CREW_IDS, ISOPODS, LITTER_MAX, MIXING, type CrewId } from "#config/crew";
import { CREW_GEO, LEAF_GEO } from "#models/crew";
import type { GameState } from "#save";
import { CREW_MAT, leafMat } from "#scene/crewSkin";
import { floorHeight, floorSlope } from "#scene/stage";
import type { CleaningSystem } from "./cleaning";
import type { ItemSystem } from "./items";
import type { Prey } from "#entities/pets/world";

/** something to eat, on dry ground */
interface Spot {
  x: number;
  z: number;
  eat(amount: number): string | void;
}
interface Bug {
  pos: Vector3;
  head: number;
  tx: number;
  tz: number;
  wait: number;
  amp: number;
  stride: number;
  size: number;
  /** 0, or how far through a hop it is */
  hop: number;
}

/** why a colony is dying, or null while it can live here */
export type CrewTrouble = "land" | "salt" | "dry" | null;
export const CREW_TROUBLE: Record<Exclude<CrewTrouble, null>, { is: string; fix: string }> = {
  land: { is: "have no dry land", fix: "Raise the ground, or lower the water." },
  salt: { is: "can't live by salt water", fix: "Change the water until it's fresh." },
  dry: { is: "are drying out", fix: "Put the lid on, or add water and plants." },
};

const PACE: Record<"springtail" | "plump" | "isopod", { speed: number; rest: [number, number]; roam: number }> = {
  springtail: { speed: 0.03, rest: [0.3, 3], roam: 0.35 },
  plump: { speed: 0.014, rest: [1, 6], roam: 0.25 },
  isopod: { speed: 0.13, rest: [1, 7], roam: 1.2 },
};

const paceOf = (id: CrewId) => PACE[CREW[id].plump ? "plump" : CREW[id].group];
/** a value for each kind of crew */
const each = <T>(make: (id: CrewId) => T) => Object.fromEntries(CREW_IDS.map((id) => [id, make(id)])) as Record<CrewId, T>;

const _m = new Matrix4(), _q = new Quaternion(), _tilt = new Quaternion(), _s = new Vector3(), _n = new Vector3(), _p = new Vector3();
const UP = new Vector3(0, 1, 0);
/** what one springtail fills a frog up by */
const BITE = 1.8;
/** springtails that are always out of a frog's sight, down in the soil */
const HIDDEN = 5;
const between = (a: number, b: number) => a + Math.random() * (b - a);

function instances(geo: BufferGeometry, mat: Material, max: number) {
  const m = new InstancedMesh(geo, mat, max);
  m.count = 0;
  m.frustumCulled = false;
  m.receiveShadow = true;
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  return m;
}

export class CrewSystem {
  readonly group = new Group();
  private readonly meshes: Record<CrewId, InstancedMesh>;
  private readonly gait = {} as Record<CrewId, InstancedBufferAttribute>;
  private readonly leaves = instances(LEAF_GEO, leafMat, LITTER_MAX);
  private readonly bugs = each<Bug[]>(() => []);
  private spots: Spot[] = [];
  private readonly warned = new Set<string>();
  private clock = 0;
  private mixClock = 0;

  constructor(private readonly s: GameState, private readonly items: ItemSystem, private readonly cleaning: CleaningSystem) {
    this.meshes = each((id) => instances(CREW_GEO[id], CREW_MAT[id], CREW[id].max));
    for (const id of CREW_IDS) {
      const a = new InstancedBufferAttribute(new Float32Array(CREW[id].max * 2), 2);
      a.setUsage(DynamicDrawUsage);
      this.meshes[id].geometry.setAttribute("aGait", a);
      this.gait[id] = a;
      this.meshes[id].castShadow = CREW[id].group === "isopod";
      this.group.add(this.meshes[id]);
    }
    this.leaves.castShadow = true;
    this.group.add(this.leaves);
  }

  // ------------------------------------------------------------ the colonies

  count(id: CrewId) {
    return Math.ceil(this.s.env.crew?.[CREW_IDS.indexOf(id)] ?? 0);
  }

  /** what the whole crew can eat a second */
  appetite() {
    return CREW_IDS.reduce((sum, id) => sum + this.count(id) * CREW[id].eats, 0);
  }

  private set(id: CrewId, n: number) {
    const all = (this.s.env.crew ??= []);
    while (all.length < CREW_IDS.length) all.push(0); // (a save from before there were this many kinds)
    all[CREW_IDS.indexOf(id)] = +Math.min(CREW[id].max, Math.max(0, n)).toFixed(3);
  }

  /** how much of its tank's room a kind leaves the others of its group: 0 none of it is taken .. 1 full */
  private taken(id: CrewId) {
    return CREW_IDS.reduce((sum, o) => (CREW[o].group === CREW[id].group ? sum + this.count(o) / CREW[o].max : sum), 0);
  }
  /** its group has filled the tank */
  full(id: CrewId) {
    return this.taken(id) >= 0.999;
  }

  /** a bought culture goes in (as many as there is room for) */
  add(id: CrewId) {
    this.set(id, this.count(id) + Math.min(CREW[id].culture, Math.ceil((1 - this.taken(id)) * CREW[id].max)));
  }

  trouble(id: CrewId, humidity: number): CrewTrouble {
    if (tankWater() === "salt") return "salt";
    if (this.items.shares().land < 0.02) return "land";
    return humidity < CREW[id].humidity ? "dry" : null;
  }

  /** dry ground (or the top of a stone or wood) at (x, z), else null */
  private dry(x: number, z: number): number | null {
    const y = this.items.landAt(x, z);
    return y > TANK.level - 0.02 ? y : null;
  }

  private somewhere(): Vector3 | null {
    for (let k = 0; k < 40; k++) {
      const at = keepInTank({ x: (Math.random() - 0.5) * TANK.w, z: (Math.random() - 0.5) * TANK.d }, TANK.level, 0.15);
      const y = this.dry(at.x, at.z);
      if (y !== null) return new Vector3(at.x, y, at.z);
    }
    return null;
  }

  /** what there is to eat on the land now */
  private food(): Spot[] {
    const out: Spot[] = [];
    // (the last piece first: taking one away moves only those after it)
    for (const w of this.cleaning.landWaste().reverse()) out.push({ x: w.x, z: w.z, eat: (a) => this.cleaning.nibble(w.i, a) });
    const litter = this.s.env.litter ?? [];
    for (let i = litter.length - 4; i >= 0; i -= 4) {
      if (this.dry(litter[i], litter[i + 1]) === null) continue;
      out.push({
        x: litter[i], z: litter[i + 1],
        eat: (a) => {
          if ((litter[i + 2] -= a * 0.6) <= 0.05) litter.splice(i, 4);
        },
      });
    }
    for (const it of this.s.items) {
      const c = catalogById(it.id);
      if (c.kind !== "plant" || !it.dead || it.up || c.floating || this.items.plantFoot(it) <= TANK.level - 0.02) continue;
      out.push({
        x: it.x, z: it.z,
        eat: (a) => {
          it.size = +((it.size ?? 1) - a * 0.12).toFixed(4);
          if (it.size > 0.35) return void this.items.dress(it);
          this.items.remove(it.uid);
          return `The cleanup crew finished off your dead ${c.name}.`;
        },
      });
    }
    return out;
  }

  /** living plants with their leaves out of the water drop an old one now and then */
  private shed(dt: number) {
    const litter = (this.s.env.litter ??= []);
    for (const it of this.s.items) {
      const c = catalogById(it.id);
      if (c.kind !== "plant" || it.dead || it.up || c.floating || (c.habitat ?? "water") === "water" || Math.random() > dt / 420) continue;
      if (litter.length >= LITTER_MAX * 4) return;
      const a = Math.random() * Math.PI * 2, r = (c.radius ?? 0.4) * between(0.4, 1.1);
      const at = keepInTank({ x: it.x + Math.cos(a) * r, z: it.z + Math.sin(a) * r }, TANK.level, 0.2);
      if (this.dry(at.x, at.z) !== null) litter.push(+at.x.toFixed(2), +at.z.toFixed(2), 1, +(Math.random() * 6.28).toFixed(2));
    }
  }

  /** isopods of different colors breed with each other: as the old ones die, more and more of the young are the wild color */
  private mix(dt: number): string | null {
    const all = ISOPODS.map(([id]) => ({ id, n: this.s.env.crew?.[CREW_IDS.indexOf(id)] ?? 0 })), total = all.reduce((sum, c) => sum + c.n, 0);
    let young = 0;
    for (const { id, n } of all) {
      if (id === MIXING.wild || n <= MIXING.keep) continue;
      // (the more of the others there are, the likelier its mate is one of them)
      const left = Math.max(MIXING.keep, n - n * (1 - n / total) * (1 - Math.exp(-dt / MIXING.seconds)));
      young += n - left;
      this.set(id, left);
    }
    if (!young) return null;
    this.set(MIXING.wild, all.find((c) => c.id === MIXING.wild)!.n + young);
    if (this.s.env.mixed) return null;
    this.s.env.mixed = true;
    return "Your isopods of different colors are breeding together. Over time, more and more of the young come out powder blue.";
  }

  /** the tank's life, about once a second: leaves fall, the crew eats and breeds, or dies slowly. Returns news to tell */
  live(dt: number, humidity: number): string[] {
    if ((this.clock += dt) < 1) return [];
    const step = this.clock;
    this.clock = 0;
    const news: string[] = [];
    this.shed(step);
    this.spots = this.food();
    const room = Math.min(1, Math.max(0.15, this.items.shares().land / 0.4));
    let appetite = 0;
    for (const id of CREW_IDS) {
      const c = CREW[id];
      let n = this.s.env.crew?.[CREW_IDS.indexOf(id)] ?? 0;
      if (n <= 0) continue;
      const trouble = this.trouble(id, humidity), key = `${id}:${trouble}`;
      if (trouble) {
        n -= (n / 500 + 0.008) * step;
        if (n <= 0) news.push(`Your ${c.plural.toLowerCase()} have died.`);
        else if (!this.warned.has(key)) {
          this.warned.add(key);
          news.push(`Your ${c.plural.toLowerCase()} ${CREW_TROUBLE[trouble].is}. ${CREW_TROUBLE[trouble].fix}`);
        }
      } else {
        for (const k of this.warned) if (k.startsWith(`${id}:`)) this.warned.delete(k);
        appetite += n * c.eats;
        // more to eat, more of them; a bit of mold and old matter in the soil keeps a small colony going
        // (kinds that live alike share the room there is)
        const share = Math.min(1, (0.3 + this.spots.length * 0.155) * room), others = this.taken(id) - this.count(id) / c.max;
        const most = c.max * Math.max(0, share - others);
        if (n >= 2 && n < most) n += ((n * (1 - n / most)) / c.breeds) * step;
      }
      this.set(id, n);
    }
    // (in bigger steps: what changes in a second is lost in the rounding)
    if ((this.mixClock += step) >= 30) {
      const said = this.trouble(MIXING.wild, humidity) ? null : this.mix(this.mixClock);
      this.mixClock = 0;
      if (said) news.push(said);
    }
    // they crowd a few things at a time
    const at = this.spots.slice(0, 3);
    for (const spot of at) {
      const said = spot.eat((appetite * step) / at.length);
      if (said) news.push(said);
      // what they have chewed up feeds the plants
      const e = this.s.env;
      e.nutrients = Math.min(100, (e.nutrients ?? ECO.nutrients) + (appetite * step) / at.length);
    }
    return news;
  }

  // ------------------------------------------------------------ the animals

  private spawn(id: CrewId, near: Bug | undefined): Bug | null {
    let pos: Vector3 | null = null;
    // (they keep together)
    if (near) {
      const x = near.pos.x + between(-0.15, 0.15), z = near.pos.z + between(-0.15, 0.15), y = this.dry(x, z);
      if (y !== null) pos = new Vector3(x, y, z);
    }
    pos ??= this.somewhere();
    return pos && { pos, head: Math.random() * 6.28, tx: pos.x, tz: pos.z, wait: Math.random() * paceOf(id).rest[1], amp: 0, stride: Math.random() * 6, size: between(0.75, 1.15), hop: 0 };
  }

  private retarget(id: CrewId, b: Bug) {
    const spot = this.spots.length && Math.random() < 0.65 ? this.spots[Math.floor(Math.random() * Math.min(3, this.spots.length))] : null;
    const reach = spot ? (CREW[id].group === "isopod" ? 0.16 : 0.09) : paceOf(id).roam;
    const at = keepInTank({ x: (spot?.x ?? b.pos.x) + between(-reach, reach), z: (spot?.z ?? b.pos.z) + between(-reach, reach) }, TANK.level, 0.1);
    b.tx = at.x;
    b.tz = at.z;
  }

  private walk(id: CrewId, b: Bug, dt: number) {
    const pace = paceOf(id);
    let walking = 0;
    if (b.hop > 0) {
      // a springtail flicks its tail and is flung a few body lengths
      b.hop += dt / 0.22;
      const x = b.pos.x + Math.cos(b.head) * dt * 0.7, z = b.pos.z - Math.sin(b.head) * dt * 0.7;
      if (this.dry(x, z) !== null) b.pos.set(x, b.pos.y, z);
      if (b.hop >= 1) b.hop = 0;
    } else if (id === "springtail" && Math.random() < dt * 0.02) b.hop = 0.001;
    else if (b.wait > 0) b.wait -= dt;
    else {
      const dx = b.tx - b.pos.x, dz = b.tz - b.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.03) {
        b.wait = between(...pace.rest);
        this.retarget(id, b);
      } else {
        const turn = Math.atan2(-dz, dx) - b.head;
        b.head += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 6);
        const go = Math.min(d, pace.speed * dt);
        const x = b.pos.x + Math.cos(b.head) * go, z = b.pos.z - Math.sin(b.head) * go;
        if (this.dry(x, z) === null) {
          b.head += Math.PI * between(0.6, 1.4); // the water's edge
          this.retarget(id, b);
        } else {
          b.pos.set(x, b.pos.y, z);
          walking = 1;
          b.stride += (go / (CREW[id].cm / 10)) * 14;
        }
      }
    }
    b.amp += (walking - b.amp) * Math.min(1, dt * 10);
  }

  update(dt: number) {
    for (const id of CREW_IDS) {
      const list = this.bugs[id], mesh = this.meshes[id], gait = this.gait[id], want = this.count(id);
      if (list.length > want) list.length = want;
      while (list.length < want) {
        const b = this.spawn(id, list.length % 6 ? list[list.length - 1] : undefined);
        if (!b) break;
        list.push(b);
      }
      let n = 0;
      for (const b of list) {
        this.walk(id, b, dt);
        let y = this.dry(b.pos.x, b.pos.z);
        if (y === null) {
          // the water rose over it, or the ground was reshaped: it has made its way somewhere dry
          const to = this.somewhere();
          if (!to) continue;
          b.pos.copy(to);
          b.tx = to.x;
          b.tz = to.z;
          y = to.y;
        }
        // (up and down the sides of stones and wood over a moment, not at once)
        b.pos.y += (y - b.pos.y) * Math.min(1, dt * 8);
        const size = (CREW[id].cm / 10) * b.size;
        _q.setFromAxisAngle(UP, b.head);
        if (y - floorHeight(b.pos.x, b.pos.z) < 0.02) _q.premultiply(_tilt.setFromUnitVectors(UP, floorSlope(b.pos.x, b.pos.z, _n)));
        _p.copy(b.pos);
        if (b.hop > 0) _p.y += Math.sin(b.hop * Math.PI) * 0.09;
        mesh.setMatrixAt(n, _m.compose(_p, _q, _s.setScalar(size)));
        gait.setXY(n, b.stride % (Math.PI * 2), b.amp);
        n++;
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      gait.needsUpdate = true;
    }
    this.drawLeaves();
  }

  private drawLeaves() {
    const litter = this.s.env.litter ?? [];
    let n = 0;
    for (let i = 0; i + 3 < litter.length && n < LITTER_MAX; i += 4) {
      const x = litter[i], z = litter[i + 1], left = Math.min(1, Math.max(0, litter[i + 2])), turn = litter[i + 3];
      _q.setFromAxisAngle(UP, turn);
      const y = this.items.landAt(x, z);
      if (y - floorHeight(x, z) < 0.02) _q.premultiply(_tilt.setFromUnitVectors(UP, floorSlope(x, z, _n)));
      // 2 to 3 cm long, eaten smaller and thinner
      this.leaves.setMatrixAt(n++, _m.compose(_p.set(x, y, z), _q, _s.setScalar((0.2 + 0.02 * ((turn * 7) % 5)) * (0.35 + 0.65 * left))));
    }
    this.leaves.count = n;
    this.leaves.instanceMatrix.needsUpdate = true;
  }

  /** empty the tank of animals (switching tanks; the colonies and leaves stay in the save) */
  clear() {
    for (const id of CREW_IDS) {
      this.bugs[id].length = 0;
      this.meshes[id].count = 0;
    }
    this.leaves.count = 0;
    this.spots = [];
    this.warned.clear();
    this.clock = 0;
  }

  // ------------------------------------------------------------ for the player

  /** sweep dead leaves up with the brush; returns how many */
  scrub(px: number, py: number, radius: number, camera: Camera, w: number, h: number) {
    const litter = this.s.env.litter ?? [];
    let n = 0;
    for (let i = litter.length - 4; i >= 0; i -= 4) {
      _p.set(litter[i], this.items.landAt(litter[i], litter[i + 1]), litter[i + 1]).project(camera);
      if (Math.hypot((_p.x * 0.5 + 0.5) * w - px, (-_p.y * 0.5 + 0.5) * h - py) < radius * 1.3) {
        litter.splice(i, 4);
        n++;
      }
    }
    return n;
  }

  /** A white springtail (the plump ones are not hunted) a frog can see within `maxD` of p: one of the few nearest, and none when only a handful are left (they
   *  keep down in the soil, so a colony is never hunted out). */
  prey(p: Vector3, maxD: number): Prey | null {
    const list = this.bugs.springtail;
    if (this.count("springtail") <= HIDDEN) return null;
    const near = list.filter((b) => b.pos.distanceToSquared(p) < maxD * maxD).sort((a, b) => a.pos.distanceToSquared(p) - b.pos.distanceToSquared(p));
    const b = near[Math.floor(Math.random() * Math.min(3, near.length))];
    return b ? { pos: b.pos, food: BITE, alive: () => list.includes(b) } : null;
  }

  /** eaten: one fewer in the colony. False if it is already gone */
  eaten(prey: Prey): boolean {
    const list = this.bugs.springtail, i = list.findIndex((b) => b.pos === prey.pos);
    if (i < 0) return false;
    list.splice(i, 1);
    this.set("springtail", this.count("springtail") - 1);
    return true;
  }

  /** where one of a colony is (it moves as the animal does), for a close look */
  find(id: CrewId): Vector3 | null {
    return this.bugs[id][0]?.pos ?? null;
  }

  /** the animal under screen point (px, py), within `radius` pixels */
  pick(px: number, py: number, radius: number, camera: Camera, w: number, h: number): { id: CrewId; pos: Vector3 } | null {
    let best = radius, found: { id: CrewId; pos: Vector3 } | null = null;
    for (const id of CREW_IDS)
      for (const b of this.bugs[id]) {
        _p.copy(b.pos).project(camera);
        const d = Math.hypot((_p.x * 0.5 + 0.5) * w - px, (-_p.y * 0.5 + 0.5) * h - py);
        if (d < best) {
          best = d;
          found = { id, pos: b.pos };
        }
      }
    return found;
  }
}
