// Algae spots + fish waste on the gravel. Both are scrubbable from the 2D view.
// Three kinds of algae: green glass algae (too much light; anywhere on the glass; fish and snails graze it), brown
// diatoms (overfeeding; a dusty film low on the glass that spreads fast; only snails and shrimp eat it), and tufts of hair
// algae on wood and stone (part of the green growth, where there is something for it to hold on to; fish nibble at it, and shrimp pull it up).
import { Camera, Color, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { TANK, bowlRadius } from "#config";
import { FILM, HAIR } from "#models/algae";
import { DROPPINGS, MULM } from "#models/waste";
import { filmBowl, filmMat, hairMat } from "#scene/algaeSkin";
import { wasteMat } from "#scene/crumbSkin";
import { floorHeight, floorSlope } from "#scene/stage";
import { findHold, holdAt, holdBent, holdOut, toAngles, type HardPiece, type Hold } from "./hardGround";

const _m = new Matrix4();
const _q = new Quaternion();
const _s = new Vector3();
const _p = new Vector3();
const _v = new Vector3();
const _c = new Color();
const _c2 = new Color();
const _r = new Quaternion();
const _z = new Vector3(0, 0, 1);
const _n = new Vector3();
const _up = new Vector3(0, 1, 0);
/** a number in 0..1 that belongs to a spot (it stays the same as others come and go, and after a reload) */
const own = (x: number, y: number, z: number) => {
  const h = Math.sin(Math.round(x * 100) * 12.9898 + Math.round(y * 100) * 78.233 + Math.round(z * 100) * 37.719) * 43758.5453;
  return h - Math.floor(h);
};
/** the kinds of algae (`at`) */
const GREEN = 0, BROWN = 1, HAIRY = 2;
/** how much of the green growth is hair algae, when there is wood or stone in the tank */
const HAIR_SHARE = 0.4;
/** what a pinch of rotted food fouls the water by (it leaves a little heap of mulm, not a dropping: see addWaste) */
export const ROT = 0.6;
/** the bowl: the middle of each quarter of its glass, as an angle round from the front (front, back, left, right) */
const BOWL_QUARTER = [0, Math.PI, -Math.PI / 2, Math.PI / 2];

const WALL_Q = [
  new Quaternion(), // front (faces +z/-z, circle is in XY plane)
  new Quaternion(),
  new Quaternion().setFromEuler(new Euler(0, Math.PI / 2, 0)), // left
  new Quaternion().setFromEuler(new Euler(0, Math.PI / 2, 0)), // right
];

const ALGAE_COLORS = [0x4c7a2c, 0x5f8a35, 0x3f6e30, 0x6e9240, 0x527a34];
const DIATOM_COLORS = [0x6f5a36, 0x624d2f, 0x79643d, 0x59462c, 0x75603a];
const HAIR_COLORS = [0x4a6b38, 0x3d5d32, 0x5a7741, 0x365230, 0x52693d];
/** how much taller than its size (`as`) a tuft stands: 1 to 4 cm */
const TUFT = 1.7;
/** droppings: world size of the model's 1, for a 7 cm fish's */
const POOP = 0.052;

/** the first n of a mesh's copies are in use */
function show(m: InstancedMesh, n: number) {
  m.count = n;
  m.visible = n > 0;
  if (!n) return;
  m.instanceMatrix.needsUpdate = true;
  m.instanceColor!.needsUpdate = true;
}

export class CleaningSystem {
  readonly maxAlgae = 110;
  /** everything drawn: the film, the hair algae and the waste */
  readonly group = new Group();
  private readonly filmMesh = new InstancedMesh(FILM, filmMat, this.maxAlgae);
  private readonly film = new InstancedBufferAttribute(new Float32Array(this.maxAlgae * 4), 4);
  private readonly hairMesh = new InstancedMesh(HAIR, hairMat, this.maxAlgae);
  algae = 0;
  private ax = new Float32Array(this.maxAlgae);
  private ay = new Float32Array(this.maxAlgae);
  private az = new Float32Array(this.maxAlgae);
  private aw = new Uint8Array(this.maxAlgae);
  private as = new Float32Array(this.maxAlgae); // target size
  private ag = new Float32Array(this.maxAlgae); // growth 0..1
  private ar = new Float32Array(this.maxAlgae); // patch rotation on the glass
  private aa = new Float32Array(this.maxAlgae); // patch stretch (width / height)
  private at = new Uint8Array(this.maxAlgae); // GREEN glass algae, BROWN diatoms or HAIRY tufts
  /** a tuft's hold on the wood or stone it grows on (null for film, and for a tuft that has yet to find one) */
  private hold: (Hold | null)[] = new Array(this.maxAlgae).fill(null);
  /** the wood and stone in the tank now (null until the tank has been furnished) */
  private ground: HardPiece[] | null = null;

  readonly maxWaste = 70;
  /** one mesh per shape: the droppings, then the heaps of rotted food */
  private readonly wasteMeshes: InstancedMesh[];
  waste = 0;
  private wx = new Float32Array(this.maxWaste);
  private wy = new Float32Array(this.maxWaste);
  private wz = new Float32Array(this.maxWaste);
  private wvy = new Float32Array(this.maxWaste);
  private wset = new Uint8Array(this.maxWaste);
  private wk = new Float32Array(this.maxWaste); // how much it fouls the water: big fish leave big poop (1 = average)
  private ws = new Float32Array(this.maxWaste); // how big it is drawn (1 = a 7 cm fish's)
  private dirty = true;
  private spawnCooldown = 0;

  constructor() {
    this.film.setUsage(DynamicDrawUsage);
    this.filmMesh.geometry.setAttribute("aFilm", this.film);
    this.filmMesh.renderOrder = 4;
    this.wasteMeshes = [...DROPPINGS, ...MULM].map((geo) => {
      const m = new InstancedMesh(geo, wasteMat, this.maxWaste);
      geo.setAttribute("aBit", new InstancedBufferAttribute(new Float32Array(this.maxWaste * 2), 2));
      m.castShadow = true;
      return m;
    });
    for (const m of [this.filmMesh, this.hairMesh, ...this.wasteMeshes]) {
      m.count = 0;
      m.visible = false;
      m.frustumCulled = false;
      m.receiveShadow = m !== this.filmMesh;
      m.setColorAt(0, _c.setHex(0xffffff)); // allocate the per-piece color buffer
      this.group.add(m);
    }
  }

  /**
   * The wood and stone in the tank, whenever things were placed, moved or taken out. Tufts keep
   * their hold on what is still there; those on a piece the player took out went with it, others find a new place.
   */
  setGround(pieces: HardPiece[]) {
    const now = new Map(pieces.map((p) => [p.key, p]));
    this.ground = pieces;
    for (let i = this.algae - 1; i >= 0; i--) {
      if (this.at[i] !== HAIRY) continue;
      const h = this.hold[i], same = h && now.get(h.piece.key);
      let bent: Hold | null = null;
      if (h && same && same.geo === h.piece.geo) h.piece = same;
      else if (h && same && (bent = holdBent(h, same))) this.hold[i] = bent;
      else if (h?.piece.key.startsWith("item")) this.removeAlgae(i);
      else {
        this.hold[i] = holdAt(pieces, _p.set(this.ax[i], this.ay[i], this.az[i])) ?? findHold(pieces);
        if (!this.hold[i]) this.toGlass(i); // (nothing hard left in the tank)
      }
    }
    this.dirty = true;
    this.draw();
  }

  /** a tuft follows what it grows on; true when that has moved */
  private follow(i: number): boolean {
    const h = this.hold[i];
    if (!h) return false;
    _p.copy(h.at).applyMatrix4(h.piece.matrix);
    if (Math.abs(_p.x - this.ax[i]) + Math.abs(_p.y - this.ay[i]) + Math.abs(_p.z - this.az[i]) < 1e-5) return false;
    this.ax[i] = _p.x;
    this.ay[i] = _p.y;
    this.az[i] = _p.z;
    return true;
  }

  /** cleanliness above this shows no algae at all */
  readonly algaeStart = 90;
  /** cleanliness one algae spot stands for (scrubbing it gives this back) */
  get cleanPerAlgae() {
    return this.algaeStart / (this.maxAlgae * 0.9);
  }
  /** Algae spots the current cleanliness implies (≥90 → none, 0 → 90% of the pool). */
  targetAlgae(cleanliness: number) {
    return Math.round((Math.max(0, this.algaeStart - cleanliness) / this.algaeStart) * this.maxAlgae * 0.9);
  }

  private spawnAlgae(grown = false, brownShare = 0) {
    if (this.algae >= this.maxAlgae) return;
    const i = this.algae++;
    const brown = Math.random() < brownShare;
    this.at[i] = brown ? BROWN : GREEN;
    this.hold[i] = null;
    this.ag[i] = grown ? 1 : 0;
    this.dirty = true;
    if (!brown && Math.random() < HAIR_SHARE && (!this.ground || this.ground.length)) {
      // hair algae, on wood or stone (before the tank is furnished it waits for setGround to give it a place)
      const h = this.ground && findHold(this.ground);
      if (h || !this.ground) {
        this.at[i] = HAIRY;
        this.hold[i] = h;
        this.ax[i] = this.ay[i] = this.az[i] = 0;
        this.aw[i] = 0;
        this.as[i] = 0.07 + Math.random() * 0.15;
        this.ar[i] = this.aa[i] = 0;
        this.follow(i);
        return;
      }
    }
    this.toGlass(i);
  }

  /** give spot i a random place on the glass */
  private toGlass(i: number) {
    if (this.at[i] === HAIRY) this.at[i] = GREEN;
    this.hold[i] = null;
    const brown = this.at[i] === BROWN;
    // walls: 0 front, 1 back, 2 left, 3 right. Front is weighted (most visible).
    const r = Math.random();
    const w = r < 0.5 ? 0 : r < 0.75 ? 1 : r < 0.875 ? 2 : 3;
    // diatoms film the lower glass (where the food settles); green algae spreads anywhere the light reaches
    const y = TANK.sand + 0.25 + (brown ? Math.pow(Math.random(), 1.6) * 0.5 : Math.pow(Math.random(), 0.7)) * Math.max(0, TANK.level - TANK.sand - 0.4);
    const hw = TANK.w / 2, hd = TANK.d / 2;
    const e = 0.02;
    if (TANK.round) {
      // the bowl: somewhere on that quarter of the curved glass
      const a = BOWL_QUARTER[w] + (Math.random() - 0.5) * (Math.PI / 2), r = bowlRadius(TANK.level - y + TANK.sand) - e;
      this.ax[i] = Math.sin(a) * r;
      this.az[i] = Math.cos(a) * r;
    } else if (w < 2) {
      this.ax[i] = (Math.random() - 0.5) * (TANK.w - 0.4);
      this.az[i] = w === 0 ? hd - e : -hd + e;
    } else {
      this.ax[i] = w === 2 ? -hw + e : hw - e;
      this.az[i] = (Math.random() - 0.5) * (TANK.d - 0.4);
    }
    this.ay[i] = TANK.level - y + TANK.sand; // more algae near the bottom & sides
    this.aw[i] = w;
    this.as[i] = brown ? 0.09 + Math.random() * 0.14 : 0.07 + Math.random() * 0.16;
    this.ar[i] = Math.random() * Math.PI * 2;
    this.aa[i] = brown ? 0.9 + Math.random() * 0.9 : 0.55 + Math.random() * 0.9; // diatoms smear out wide
    this.dirty = true;
  }

  private removeAlgae(i: number) {
    const j = --this.algae;
    this.ax[i] = this.ax[j]; this.ay[i] = this.ay[j]; this.az[i] = this.az[j];
    this.aw[i] = this.aw[j]; this.as[i] = this.as[j]; this.ag[i] = this.ag[j];
    this.ar[i] = this.ar[j]; this.aa[i] = this.aa[j]; this.at[i] = this.at[j];
    this.hold[i] = this.hold[j];
    this.hold[j] = null;
    this.dirty = true;
  }

  /** Nearest grown algae spot within `range` of p; writes its position to `out`. */
  nearestAlgae(p: Vector3, out: Vector3, range: number): boolean {
    let best = -1, bd = range * range;
    for (let i = 0; i < this.algae; i++) {
      if (this.ag[i] < 0.5 || this.at[i] === BROWN || this.dry(i)) continue; // fish leave the brown film to snails and shrimp
      const d2 = (this.ax[i] - p.x) ** 2 + (this.ay[i] - p.y) ** 2 + (this.az[i] - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = i; }
    }
    if (best < 0) return false;
    out.set(this.ax[best], this.ay[best], this.az[best]);
    return true;
  }

  /** A fish nibbles the closest algae spot within `r` of p. Returns where it was, or false. */
  nibbleAlgae(p: Vector3, r: number, out: Vector3): boolean {
    let best = -1, bd = r * r;
    for (let i = 0; i < this.algae; i++) {
      if (this.at[i] === BROWN || this.dry(i)) continue;
      const d2 = (this.ax[i] - p.x) ** 2 + (this.ay[i] - p.y) ** 2 + (this.az[i] - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = i; }
    }
    if (best < 0) return false;
    out.set(this.ax[best], this.ay[best], this.az[best]);
    this.removeAlgae(best);
    return true;
  }

  /**
   * Flattened algae for the save file: x, y, z, wall (+4 for diatoms, 8 for hair algae), size, growth, rotation, stretch per
   * spot. A tuft of hair algae is found again by its place, so it needs no more than that (its last two are the way it faces).
   */
  toSave(): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.algae; i++) {
      const h = this.hold[i];
      if (h) [this.ar[i], this.aa[i]] = toAngles(holdOut(h, _n));
      out.push(+this.ax[i].toFixed(2), +this.ay[i].toFixed(2), +this.az[i].toFixed(2), this.aw[i] + this.at[i] * 4, +this.as[i].toFixed(3), +this.ag[i].toFixed(2), +this.ar[i].toFixed(2), +this.aa[i].toFixed(2));
    }
    return out;
  }

  /** empty the tank of algae and waste (switching tanks; the new tank's are loaded after) */
  clear() {
    this.algae = 0;
    this.waste = 0;
    this.hold.fill(null);
    this.ground = null;
    this.dirty = true;
    this.draw();
  }

  /** take all the algae and waste out (the debug panel); the wood and stone stay known, so tufts can grow again */
  wipe() {
    const ground = this.ground;
    this.clear();
    this.ground = ground;
  }
  /** `n` more grown spots at once, whatever the water is like (the debug panel) */
  growAlgae(n: number, brownShare = 0) {
    while (n-- > 0 && this.algae < this.maxAlgae) this.spawnAlgae(true, brownShare);
  }

  /** the lowest the middle of film i can sit with the whole patch clear of the ground */
  private lowest(i: number) {
    const x = this.ax[i], z = this.az[i], reach = this.as[i] * Math.max(this.aa[i], 1 / this.aa[i]);
    // (the way the pane runs here: along the bowl's curve, or a tank's wall)
    const d = Math.hypot(x, z) || 1;
    const dx = TANK.round ? -z / d : this.aw[i] < 2 ? 1 : 0, dz = TANK.round ? x / d : this.aw[i] < 2 ? 0 : 1;
    return reach + Math.max(floorHeight(x, z), floorHeight(x + dx * reach, z + dz * reach), floorHeight(x - dx * reach, z - dz * reach));
  }

  /** film where there is no water for it (the tank drained, or the ground heaped that high): out of sight until there is */
  private dry(i: number) {
    return this.at[i] !== HAIRY && this.lowest(i) > TANK.level - 0.05;
  }

  /**
   * Keep spot i on its own pane of the tank as it is now: saved spots come back at the positions they had, which were
   * on the glass of whatever size the tank was then. After an upgrade (or from an older save) they would hang in the
   * water, so each one is pressed back onto its pane and kept inside it, under the water line and clear of the ground.
   */
  private onGlass(i: number) {
    const hw = TANK.w / 2, hd = TANK.d / 2, e = 0.02, w = this.aw[i];
    const clamp = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v));
    // (with no water for it, it keeps its height until there is)
    const height = () => {
      const low = this.lowest(i);
      if (low <= TANK.level - 0.05) this.ay[i] = Math.max(low, Math.min(TANK.level - 0.2, this.ay[i]));
    };
    if (TANK.round) {
      // the bowl: pressed back onto the curve at its height (it keeps its angle round the bowl)
      // (twice: moving out along the curve changes what ground is under it)
      for (let k = 0; k < 2; k++) {
        height();
        const r = bowlRadius(this.ay[i]) - e, d = Math.hypot(this.ax[i], this.az[i]) || 1;
        this.ax[i] *= r / d;
        this.az[i] *= r / d;
      }
      return;
    }
    if (w < 2) {
      this.ax[i] = clamp(this.ax[i], hw - 0.2);
      this.az[i] = w === 0 ? hd - e : -hd + e;
    } else {
      this.ax[i] = w === 2 ? -hw + e : hw - e;
      this.az[i] = clamp(this.az[i], hd - 0.2);
    }
    height();
  }

  /** Put saved algae back exactly as it was (same spots, sizes and growth). */
  load(a: number[]) {
    for (let k = 0; k + 7 < a.length && this.algae < this.maxAlgae; k += 8) {
      const i = this.algae++;
      this.ax[i] = a[k]; this.ay[i] = a[k + 1]; this.az[i] = a[k + 2];
      const w = Math.max(0, Math.min(8, a[k + 3] | 0));
      this.aw[i] = w & 3;
      this.at[i] = w >> 2;
      this.hold[i] = null; // (setGround puts a tuft back on what it grew on)
      this.as[i] = a[k + 4]; this.ag[i] = a[k + 5]; this.ar[i] = a[k + 6]; this.aa[i] = a[k + 7];
      if (this.at[i] !== HAIRY) this.onGlass(i);
    }
    this.dirty = true;
  }

  /** Instantly set algae to match cleanliness (on load). */
  syncAlgae(cleanliness: number, brownShare = 0) {
    const t = this.targetAlgae(cleanliness);
    while (this.algae < t) this.spawnAlgae(true, brownShare);
  }

  /** `k`: how much it fouls the water (1 = average; exactly ROT = food that rotted), `look`: how big it is drawn */
  addWaste(x: number, y: number, z: number, k = 1, look = k * 0.7) {
    if (this.waste >= this.maxWaste) return;
    const i = this.waste++;
    this.wx[i] = x; this.wy[i] = y; this.wz[i] = z;
    this.wvy[i] = 0;
    this.wset[i] = 0;
    this.wk[i] = k;
    this.ws[i] = look;
    this.dirty = true;
  }

  /** where settled waste lies on dry ground, for the cleanup crew (indices hold until a piece is removed) */
  landWaste(): { i: number; x: number; z: number }[] {
    const out: { i: number; x: number; z: number }[] = [];
    for (let i = 0; i < this.waste; i++) if (this.wset[i] && floorHeight(this.wx[i], this.wz[i]) > TANK.level - 0.02) out.push({ i, x: this.wx[i], z: this.wz[i] });
    return out;
  }

  /** the cleanup crew ate some of piece `i`: it shrinks, and at last is gone */
  nibble(i: number, amount: number) {
    const was = this.wk[i], left = was - amount;
    if (left < 0.15) return this.removeWaste(i);
    this.wk[i] = left;
    this.ws[i] *= Math.sqrt(left / was);
    this.dirty = true;
  }

  /** droppings lying under water rot away by `amount` in all, the oldest first; returns how much did */
  rot(amount: number) {
    for (let i = 0; amount > 0 && i < this.waste; i++) {
      if (!this.wset[i] || this.wy[i] > TANK.level) continue;
      this.nibble(i, amount);
      return amount;
    }
    return 0;
  }

  private removeWaste(i: number) {
    const j = --this.waste;
    this.wx[i] = this.wx[j]; this.wy[i] = this.wy[j]; this.wz[i] = this.wz[j];
    this.wvy[i] = this.wvy[j]; this.wset[i] = this.wset[j]; this.wk[i] = this.wk[j]; this.ws[i] = this.ws[j];
    this.dirty = true;
  }

  wastePositions(): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.waste; i++) out.push(+this.wx[i].toFixed(2), +this.wz[i].toFixed(2));
    return out;
  }

  wasteSizes(): number[] {
    return Array.from(this.wk.subarray(0, this.waste), (k) => +k.toFixed(2));
  }

  /** how big an algae spot is, 0.5 (tiny) .. 1.5 (large): bigger spots pay and clean more */
  private algaeK(i: number) {
    return this.as[i] / 0.15;
  }

  /** `brownShare` (0..1): how much of the new growth is diatoms rather than green algae (overfed vs over-lit). `starved`
   *  (0..1): how far plants leave the algae nothing to live on, so spots the clean water no longer explains die back */
  update(dt: number, cleanliness: number, brownShare = 0, starved = 0) {
    // grow toward the algae count implied by cleanliness
    this.spawnCooldown -= dt;
    const target = this.targetAlgae(cleanliness);
    if (this.algae < target && this.spawnCooldown <= 0) {
      this.spawnAlgae(false, brownShare);
      this.spawnCooldown = 2;
    }
    for (let i = 0; i < this.algae; i++) {
      if (this.ag[i] < 1) {
        this.ag[i] = Math.min(1, this.ag[i] + dt * (this.at[i] === BROWN ? 0.07 : this.at[i] === HAIRY ? 0.025 : 0.04));
        this.dirty = true;
      }
      if (this.follow(i)) this.dirty = true; // (what it grows on is being moved)
    }
    if (starved > 0 && this.algae > target) {
      // the oldest spot shrinks away (growing back a little if it is spared)
      this.ag[0] -= dt * (0.08 + 0.05 * starved);
      this.dirty = true;
      if (this.ag[0] < 0.1) this.removeAlgae(0);
    }
    // sinking waste
    for (let i = 0; i < this.waste; i++) {
      if (this.wset[i]) continue;
      this.wvy[i] = Math.min(this.wvy[i] + dt * 0.5, 0.35);
      this.wy[i] -= this.wvy[i] * dt;
      const fy = floorHeight(this.wx[i], this.wz[i]) + 0.025;
      if (this.wy[i] <= fy) {
        this.wy[i] = fy;
        this.wset[i] = 1;
      }
      this.dirty = true;
    }
    this.draw();
  }

  /** the ground or the water level changed: waste lying on the ground moves with it, and glass film stays clear of it */
  settle() {
    for (let i = 0; i < this.waste; i++) if (this.wset[i]) this.wy[i] = floorHeight(this.wx[i], this.wz[i]) + 0.025;
    this.dirty = true;
    this.draw(); // (which keeps the film on the glass: onGlass)
  }

  /** put everything that changed on screen */
  private draw() {
    if (!this.dirty) return;
    this.dirty = false;
    filmBowl.value = TANK.round ? [TANK.cy, TANK.R] : [0, 0];
    let film = 0, hair = 0;
    for (let i = 0; i < this.algae; i++) {
      const g = this.ag[i], h = this.hold[i], me = own(this.as[i] * 7, this.as[i] * 31, this.at[i]);
      if (this.at[i] === HAIRY) {
        if (!h) continue; // (no place yet)
        _p.copy(h.at).applyMatrix4(h.piece.matrix);
        _q.setFromUnitVectors(_up, holdOut(h, _n)).multiply(_r.setFromAxisAngle(_up, me * 40));
        const tall = this.as[i] * TUFT * (0.22 + 0.78 * g), wide = tall * (0.85 + 0.5 * ((me * 17) % 1));
        this.hairMesh.setMatrixAt(hair, _m.compose(_p, _q, _s.set(wide, tall, wide)));
        this.hairMesh.setColorAt(hair, _c.setHex(HAIR_COLORS[Math.floor(me * HAIR_COLORS.length)]));
        hair++;
        continue;
      }
      this.onGlass(i);
      if (this.dry(i)) continue;
      const k = this.as[i] * (0.4 + 0.6 * g), brown = this.at[i] === BROWN;
      _s.set(k * this.aa[i], k / this.aa[i], 1);
      _p.set(this.ax[i], this.ay[i], this.az[i]);
      // flat against the glass: a tank's pane, or the bowl's curve where the spot is
      if (TANK.round) _q.setFromUnitVectors(_z, _n.set(this.ax[i], this.ay[i] - TANK.cy, this.az[i]).normalize());
      else _q.copy(WALL_Q[this.aw[i]]);
      this.filmMesh.setMatrixAt(film, _m.compose(_p, _q.multiply(_r.setFromAxisAngle(_z, this.ar[i])), _s));
      // real films are rarely pure: a green patch has some brown in it and the other way round (a fixed mix per spot)
      const ci = Math.floor(me * ALGAE_COLORS.length), mix = ((me * 23) % 1) * 0.4;
      _c.setHex((brown ? DIATOM_COLORS : ALGAE_COLORS)[ci]).lerp(_c2.setHex((brown ? ALGAE_COLORS : DIATOM_COLORS)[ci]), mix);
      this.filmMesh.setColorAt(film, _c);
      this.film.setXYZW(film, me, g, brown ? -_s.y : _s.y, _s.x);
      film++;
    }
    this.film.needsUpdate = true;
    show(this.filmMesh, film);
    show(this.hairMesh, hair);
    // the waste: each piece one of the shapes, turned its own way
    const n = this.wasteMeshes.map(() => 0);
    for (let i = 0; i < this.waste; i++) {
      const x = this.wx[i], z = this.wz[i], me = own(x, 0, z), rotted = Math.abs(this.wk[i] - ROT) < 0.004;
      const shape = rotted ? DROPPINGS.length + (me < 0.5 ? 0 : 1) : Math.floor(me * DROPPINGS.length), k = n[shape]++, mesh = this.wasteMeshes[shape];
      // it tumbles as it sinks, and settles flat on the slope it lands on
      const fall = MathUtils.clamp((this.wy[i] - floorHeight(x, z) - 0.025) / 0.2, 0, 1);
      _q.setFromUnitVectors(_up, floorSlope(x, z, _n)).multiply(_r.setFromAxisAngle(_up, me * 77));
      _q.multiply(_r.setFromAxisAngle(_n.set(Math.cos(me * 50), 0, Math.sin(me * 50)), fall * (0.5 + 0.35 * Math.sin(this.wy[i] * 6 + me * 20))));
      const size = (rotted ? 0.036 + 0.016 * ((me * 31) % 1) : POOP * this.ws[i] * (0.85 + 0.3 * ((me * 13) % 1)));
      mesh.setMatrixAt(k, _m.compose(_p.set(x, this.wy[i] - 0.025 * (1 - fall), z), _q, _s.setScalar(size)));
      mesh.setColorAt(k, _c.setScalar(0.8 + 0.4 * ((me * 7) % 1)));
      (mesh.geometry.getAttribute("aBit") as InstancedBufferAttribute).setXY(k, me, 0);
    }
    this.wasteMeshes.forEach((m, s) => {
      show(m, n[s]);
      m.geometry.getAttribute("aBit").needsUpdate = true;
    });
  }

  /** nearest grown algae spot on the front (+1) or back (-1) glass; writes its position */
  nearestAlgaeOn(p: Vector3, out: Vector3, wall: 1 | -1, maxDist = 4): boolean {
    const w = wall > 0 ? 0 : 1;
    let best = maxDist * maxDist, found = -1;
    for (let i = 0; i < this.algae; i++) {
      if (this.aw[i] !== w || this.ag[i] < 0.3 || this.at[i] === HAIRY || this.dry(i)) continue;
      const d2 = (this.ax[i] - p.x) ** 2 + (this.ay[i] - p.y) ** 2;
      if (d2 < best) {
        best = d2;
        found = i;
      }
    }
    if (found < 0) return false;
    out.set(this.ax[found], this.ay[found], this.az[found]);
    return true;
  }

  /** nearest grown tuft of hair algae in the water: writes where it is, and gives the uid of the item it grows on (0: none) */
  hairNear(p: Vector3, out: Vector3, range: number): number {
    let bd = range * range, uid = 0;
    for (let i = 0; i < this.algae; i++) {
      const key = this.at[i] === HAIRY && this.ag[i] >= 0.3 && this.ay[i] < TANK.level && this.hold[i]?.piece.key;
      if (!key || !key.startsWith("item")) continue;
      const d2 = (this.ax[i] - p.x) ** 2 + (this.ay[i] - p.y) ** 2 + (this.az[i] - p.z) ** 2;
      if (d2 >= bd) continue;
      bd = d2;
      uid = +key.slice(4);
      out.set(this.ax[i], this.ay[i], this.az[i]);
    }
    return uid;
  }
  /** a shrimp pulls up a tuft of hair algae within r of p */
  eatHair(p: Vector3, r: number): boolean {
    for (let i = this.algae - 1; i >= 0; i--) {
      if (this.at[i] !== HAIRY || this.ag[i] < 0.15 || (this.ax[i] - p.x) ** 2 + (this.ay[i] - p.y) ** 2 + (this.az[i] - p.z) ** 2 > r * r) continue;
      this.removeAlgae(i);
      return true;
    }
    return false;
  }
  /** nearest waste lying on the bottom under water */
  scrapsNear(p: Vector3, out: Vector3, range: number): boolean {
    let bd = range * range, found = -1;
    for (let i = 0; i < this.waste; i++) {
      if (!this.wset[i] || this.wy[i] > TANK.level - 0.1) continue;
      const d2 = (this.wx[i] - p.x) ** 2 + (this.wz[i] - p.z) ** 2;
      if (d2 < bd) (bd = d2), (found = i);
    }
    if (found < 0) return false;
    out.set(this.wx[found], this.wy[found], this.wz[found]);
    return true;
  }

  /** a snail or shrimp scrapes algae off the glass: removes one spot within r (in the glass plane) */
  eatAlgae(p: Vector3, r: number): boolean {
    for (let i = this.algae - 1; i >= 0; i--) {
      if (this.aw[i] > 1 || this.ag[i] < 0.15 || this.at[i] === HAIRY || this.dry(i)) continue;
      if ((this.ax[i] - p.x) ** 2 + (this.ay[i] - p.y) ** 2 < r * r && Math.abs(this.az[i] - p.z) < 0.3) {
        this.removeAlgae(i);
        return true;
      }
    }
    return false;
  }

  /**
   * Scrub at a screen point. Removes algae & settled waste whose projections fall
   * inside the brush. Returns counts removed.
   */
  /** the algae nearest to screen point (px, py), within `radius` pixels (and a bit for its size): where it is */
  under(px: number, py: number, radius: number, camera: Camera, w: number, h: number, out: Vector3): Vector3 | null {
    let best = 1, found = false;
    for (let i = 0; i < this.algae; i++) {
      if (this.ag[i] < 0.15 || this.dry(i)) continue;
      _v.set(this.ax[i], this.ay[i], this.az[i]).project(camera);
      const d = Math.hypot((_v.x * 0.5 + 0.5) * w - px, (-_v.y * 0.5 + 0.5) * h - py) / (radius + this.as[i] * 40);
      if (d >= best) continue;
      best = d;
      found = true;
      out.set(this.ax[i], this.ay[i], this.az[i]);
    }
    return found ? out : null;
  }

  /** `what`: which of the two it takes (the sponge only algae, the vacuum only waste); `took` hears of each piece of waste */
  scrub(px: number, py: number, radius: number, camera: Camera, w: number, h: number, what: "all" | "algae" | "waste" = "all", took?: (x: number, y: number, z: number, k: number) => void) {
    let algae = 0, waste = 0, algaeK = 0, wasteK = 0;
    const r2 = radius * radius;
    for (let i = what === "waste" ? -1 : this.algae - 1; i >= 0; i--) {
      if (this.ag[i] < 0.15 || this.dry(i)) continue;
      _v.set(this.ax[i], this.ay[i], this.az[i]).project(camera);
      const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h;
      const rr = radius + this.as[i] * 40;
      if ((sx - px) ** 2 + (sy - py) ** 2 < rr * rr) {
        algaeK += this.algaeK(i);
        this.removeAlgae(i);
        algae++;
      }
    }
    for (let i = what === "algae" ? -1 : this.waste - 1; i >= 0; i--) {
      if (!this.wset[i]) continue; // only settled waste can be scrubbed up
      _v.set(this.wx[i], this.wy[i], this.wz[i]).project(camera);
      const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h;
      if ((sx - px) ** 2 + (sy - py) ** 2 < r2 * 1.5) {
        wasteK += this.wk[i];
        took?.(this.wx[i], this.wy[i], this.wz[i], this.wk[i]);
        this.removeWaste(i);
        waste++;
      }
    }
    return { algae, waste, algaeK, wasteK };
  }
}
