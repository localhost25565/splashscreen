// Places plants, decor and gear in the tank from saved state; provides obstacles & drag-to-move.
import { isAway } from "./gearAway";
import { Box3, BoxGeometry, type BufferAttribute, BufferGeometry, Camera, Color, Euler, Group, type Material, MathUtils, Mesh, MeshBasicMaterial, Object3D, type PerspectiveCamera, Plane, Quaternion, Raycaster, Vector2, Vector3 } from "three";
import { bowlRadius, bowlRim, catalogById, gearFits, keepInTank, randomInTank, TANK } from "#config";
import { decorGeometry, gearGeometry, plantGeometry } from "#models/items";
import { baskingLayout } from "#models/decor/baskingPlatform";
import { breederLayout } from "#models/decor/breederBox";
import type { BaskDeck, Obstacle } from "#entities/pets";
import type { Hold, PickSpot } from "#entities/pets/world";
import type { Grip } from "#models/grips";
import { caulerpaGrips } from "#models/plants/caulerpa";
import { raft } from "#models/plants/duckweed";
import { vallisneria } from "#models/plants/vallisneria";
import { staghornGrips } from "#models/reef/staghornCoral";
import { decorSkin, GEAR_SKIN, gearMat, glowMat, plantLook, plantSkin } from "#scene/materials";
import { canTrim, cuttingsFrom, isPlant, SNIP_LEAST, PLANT_CUT, PLANT_FULL, PLANT_YOUNG, troubleAt, wiltOf } from "./plants";
import { castShadows, floorHeight, lightBarLength } from "#scene/stage";
import { glassFloor } from "#scene/ground";
import { dropCopy, withoutBuried } from "./buried";
import { draped, dropDraped } from "./drape";
import { dropPressed, firmParts, nearGlass, pressed } from "./pressed";
import { LEAVES } from "#config/visibleLife";
import { type Bar, LeafBend, straighten } from "./leafBend";
import { surfaceWave } from "#scene/waterSurface";
import { light, lightFace } from "#models/gear/light";
import { bowlLamp, bowlLampFace } from "#models/gear/bowlLamp";
import { bubbler } from "#models/gear/bubbler";
import { waterPump } from "#models/gear/waterPump";
import { LIP, waterfallPipe, waterfallStones } from "#models/gear/waterfall";
import { fountain, HEAD } from "#models/gear/fountain";
import { mister, nozzles } from "#models/gear/mister";
import { BLOWS, fogger, MOUTH, REACH } from "#models/gear/fogger";
import { FlowSystem, type FlowSource } from "./flow";
import { MistSystem, type Nozzle } from "./mist";
import { deepSpot } from "#scene/water";
import { ato } from "#models/gear/ato";
import { chiller } from "#models/gear/chiller";
import { wayOut } from "#models/gear/cords";
import { feeder } from "#models/gear/feeder";
import { filter } from "#models/gear/filter";
import { heater } from "#models/gear/heater";
import type { Route } from "#models/gear/kit";
import { skimmer } from "#models/gear/skimmer";
import type { GameState, ItemSave } from "#save";
import type { HardPiece } from "./hardGround";
import { BENDABLE, bendParts, bendTips, bendToward, bendWood, tidyBend } from "#models/decor/bendWood";
import { HeightField } from "./heightField";
import { spotAt, spotsOn } from "./pickSpots";
import { Falling } from "./falling";
import { restAt, type Rest } from "./resting";
/** where what rides on the water sits at (x, z): on the surface, or on the ground where that is dry */
const waterTop = (x: number, z: number) => Math.max(TANK.level, floorHeight(x, z));

const geoCache = new Map<string, BufferGeometry>();
function geometryFor(id: string, shape = 0) {
  // the platform's height follows the tank, and Vallisneria grows no taller than the water is deep
  const room = id === "grass" ? Math.min(3.2, TANK.h - TANK.sand - 0.15) : 0; // (0.15: the gravel lies higher at the back)
  const key = id === "basking" ? `${id}@${TANK.h}:${TANK.w}` : room ? `${id}@${room.toFixed(2)}` : `${id}#${shape}`;
  let g = geoCache.get(key);
  if (!g) {
    const c = catalogById(id);
    g = room ? vallisneria(room) : c.kind === "plant" ? plantGeometry(id) : c.kind === "decor" ? decorGeometry(id, shape) : gearGeometry(id);
    g.computeBoundingSphere();
    geoCache.set(key, g);
  }
  return g;
}

/** what a seahorse can hold on to, worked out when the first one looks for it */
const GRIPS: Record<string, () => Grip[]> = { staghorn: staghornGrips, caulerpa: caulerpaGrips };
const gripCache = new Map<string, Grip[]>();
function gripsOf(id: string): Grip[] {
  let g = gripCache.get(id);
  if (!g) gripCache.set(id, (g = GRIPS[id]?.() ?? []));
  return g;
}

/** A mesh for a model of `GearMesher` (models/gear/kit.ts): its clear parts, if any, see-through and throwing no shadow. */
export function gearMesh(g: BufferGeometry) {
  if (!g.groups.length) return new Mesh<BufferGeometry, Material | Material[]>(g, gearMat);
  const m = new Mesh<BufferGeometry, Material | Material[]>(g, GEAR_SKIN);
  m.renderOrder = 1.7; // (after the pets in the water behind it, before the surface)
  m.onBeforeShadow = (_r, _o, _c, _s, geo, _m, group) => geo.setDrawRange(0, (group as unknown as { materialIndex?: number } | null)?.materialIndex ? 0 : Infinity);
  m.onAfterShadow = (_r, _o, _c, _s, geo) => geo.setDrawRange(0, Infinity);
  return m;
}
let slates: BufferGeometry | null = null;
/** the waterfall's stack of slate, under its pipe */
function spillway() {
  slates ??= waterfallStones();
  return new Mesh(slates, decorSkin(slates));
}
/** the room a piece of gear itself takes up, without the cord it trails out of the tank */
function bodyOf(g: BufferGeometry): Box3 {
  if (g.userData.body) return g.userData.body as Box3;
  g.computeBoundingBox();
  return g.boundingBox!;
}

/** Fresh mesh for a catalog item (used by the tank and by shop thumbnails). */
export function meshFor(id: string, shape = 0): Mesh<BufferGeometry, Material | Material[]> {
  const c = catalogById(id), g = geometryFor(id, shape);
  if (g.getAttribute("aGear")) {
    const m = gearMesh(g);
    if (id === "waterfall") m.add(spillway());
    return m;
  }
  return new Mesh(g, c.kind === "plant" ? plantSkin(g) : id === "glowrocks" ? glowMat : decorSkin(g));
}

export const GEAR_SPOTS: Record<string, Vector3> = {
  filter: new Vector3(), heater: new Vector3(), chiller: new Vector3(), bubbler: new Vector3(), light: new Vector3(), feeder: new Vector3(),
  skimmer: new Vector3(), ato: new Vector3(), pump: new Vector3(), waterfall: new Vector3(), fountain: new Vector3(),
  mister: new Vector3(), fogger: new Vector3(),
};
/** where each piece of gear sits by default, from the current tank size (again whenever the gear is rebuilt, as the
 *  size can change without a reload) */
function placeGearSpots() {
  if (TANK.round) {
    // the bowl: the filter hooks over the back of the rolled lip, the heater stands at the back left (the wall curves
    // out above it), the bubbler sits on the gravel left of the middle and the lamp stands on its board under the bowl
    const rim = bowlRim(), T = TANK.h + TANK.head;
    GEAR_SPOTS.filter.set(0.25, T - 0.1, -rim + 0.3);
    GEAR_SPOTS.heater.set(-0.75, TANK.sand + 0.05, -0.95);
    GEAR_SPOTS.chiller.set(0.75, TANK.sand + 0.05, -0.95);
    GEAR_SPOTS.bubbler.set(-0.45, 0, -0.1); // under the opening, so its air line rises straight out of it, beside the filter
    GEAR_SPOTS.pump.set(0.6, 0, -0.35);
    GEAR_SPOTS.waterfall.set(-0.55, 0, -0.6);
    GEAR_SPOTS.fountain.set(0.1, 0, 0.45);
    // both hang from a clip over the back lip, left of the filter
    GEAR_SPOTS.mister.set(-0.56, T - 0.09, 0);
    GEAR_SPOTS.fogger.set(-0.25, T - 0.09, 0);
    GEAR_SPOTS.light.set(0, 0, 0); // the desk lamp is built in the tank's own space (bowlLamp.ts)
    GEAR_SPOTS.feeder.set(-0.4, T + 0.1, -rim + 0.2);
    // (the skimmer and top-off need a 15 gal tank: never in the bowl, but keep their spots sane)
    GEAR_SPOTS.skimmer.set(-0.3, T - 0.1, -rim + 0.3);
    GEAR_SPOTS.ato.set(0.6, TANK.level, -rim + 0.1);
    return;
  }
  // the filter hooks over the rim (rim top = TANK.h + TANK.head + 0.35) and hangs down into the water
  GEAR_SPOTS.filter.set(TANK.w / 2 - 0.6, TANK.h + TANK.head + 0.2, -TANK.d / 2 + 0.3);
  GEAR_SPOTS.heater.set(-TANK.w / 2 + 0.35, TANK.sand + 0.05, -TANK.d / 2 + 0.3);
  GEAR_SPOTS.chiller.set(-TANK.w / 2 + 0.75, TANK.sand + 0.05, -TANK.d / 2 + 0.3);
  GEAR_SPOTS.bubbler.set(TANK.w / 2 - 1.6, 0, -TANK.d / 2 + 0.55);
  GEAR_SPOTS.pump.set(TANK.w / 2 - 0.75, 0, 0);
  GEAR_SPOTS.waterfall.set(-TANK.w * 0.27, 0, -TANK.d / 2 + 0.65);
  GEAR_SPOTS.fountain.set(TANK.w * 0.12, 0, 0.2);
  // the mister's tube runs along the back glass just under the rim; the fogger's spout comes down it (see spoutY)
  GEAR_SPOTS.mister.set(-TANK.w * 0.06, TANK.h + 0.24, -TANK.d / 2 + 0.16);
  GEAR_SPOTS.fogger.set(-TANK.w * 0.36, TANK.h + 0.24, -TANK.d / 2 + 0.29); // (its hose clears the mister's tube)
  // hangs in the air gap above the water, clear of the surface and under the lid
  GEAR_SPOTS.light.set(0, TANK.h + 0.66, 0);
  GEAR_SPOTS.feeder.set(-TANK.w / 2 + 1.1, TANK.h + TANK.head + 0.3, -TANK.d / 2 + 0.45); // sits on the rim
  // salt water: the skimmer hooks over the back rim like the filter, the top-off sensor clips on at the water line
  GEAR_SPOTS.skimmer.set(TANK.w / 2 - 2.35, TANK.h + TANK.head + 0.2, -TANK.d / 2 + 0.28);
  GEAR_SPOTS.ato.set(-TANK.w / 2 + 2.0, TANK.level, -TANK.d / 2 + 0.02);
}
placeGearSpots();
/** how many nozzles the mister has, and how far apart: one every 25 cm or so on a bigger tank */
const misterSize = (): [number, number] => (TANK.round ? [1, 0] : TANK.w > 12 ? [3, 2.6] : [2, TANK.w > 7.5 ? 2 : 1.6]);

/** gear the Decorate tool can drag: `free` moves over the gravel, otherwise it slides left/right along the back */
const MOVABLE_GEAR: Record<string, { free: boolean; /** it can also be turned, like a decoration */ turns?: boolean }> = {
  filter: { free: false },
  heater: { free: false },
  chiller: { free: false },
  bubbler: { free: true },
  pump: { free: true },
  waterfall: { free: true, turns: true }, // (until it is turned, it aims itself downhill)
  fountain: { free: true },
  mister: { free: false },
  fogger: { free: false },
  feeder: { free: false }, // slides along the rim
  skimmer: { free: false },
  ato: { free: false },
};

/** gear that is carried without its hose and cord: they are run again where it is put down */
const BARE_GEAR: Record<string, () => BufferGeometry> = { pump: () => waterPump(undefined, true) };

/** a tap turns an item in 45° steps: 8 directions, north to north-east and so on all the way round */
const ROT_STEPS = 8;
const ROT_STEP = (Math.PI * 2) / ROT_STEPS;

/** never drawn, only hit by the Decorate tool's ray */
const GRAB_MAT = new MeshBasicMaterial({ visible: false });

/** how far a piece can be tipped or leaned over (radians), and the step a tap takes */
export const MAX_TILT = Math.PI / 4;
export const TILT_STEP = Math.PI / 12;
export const SINK_STEP = 0.1;
/** how deep a piece can be pushed into the ground */
export const maxSink = (id: string) => Math.min(1.2, (catalogById(id).height ?? 1) * 0.8);

/** something the Decorate tool is dragging: a placed item, or a piece of gear (its saved spot) */
interface DragTarget {
  x: number;
  z: number;
  up?: boolean;
}

/** where a placed piece stands and how it is turned, tipped and sunk */
export type Pose = Pick<ItemSave, "x" | "z" | "rot" | "tx" | "tz" | "sink" | "lie" | "bend">;

const _up = new Vector3(0, 1, 0);
const _n = new Vector3();
const _spot = new Vector3();
const _tilt = new Quaternion();
const _box = new Box3();
const _cut = new Vector3();
const _beside = new Vector2();
/** the Scissors: a plant lower than this is cut all the way back, wherever it is cut */
const LOW_PLANT = 0.45;
/** how far beside a leaf still counts as on it (a share of half the picture's height), and which ways to look */
const NEAR = 0.03, BESIDE = [[1, 0], [-1, 0], [0, -1], [0, 1]];

/** the Basking Platform hangs on the left (-1) or right (+1) end glass; this is where its origin sits */
const GLASS_X = (side: number) => side * (TANK.w / 2 - 0.05);

/**
 * The bowl: move a piece (its center at x, z) in from the curved glass, so its footprint (`reach` from the center)
 * stays inside the glass from its foot (y0) to its top (y1), where the bowl is narrowest. `alongX` keeps z and only
 * slides x (gear hung on the back glass or rim).
 */
function fitInBowl(p: { x: number; z: number }, reach: number, y0: number, y1: number, alongX = false) {
  const r = Math.max(0.05, Math.min(bowlRadius(y0), bowlRadius(y1)) - reach);
  if (alongX) {
    const half = Math.sqrt(Math.max(0, r * r - p.z * p.z));
    p.x = MathUtils.clamp(p.x, -half, half);
    return;
  }
  const d = Math.hypot(p.x, p.z);
  if (d > r) {
    p.x *= r / d;
    p.z *= r / d;
  }
}
const glassSide = (x: number) => (x >= 0 ? 1 : -1);
/** reef pieces that are alive all over, so no hair algae grows on them */
const SOFT_REEF = new Set(["anemone", "mushroom", "staghorn"]);
/** what tips over the ground it is put on (systems/resting.ts): stones, wood and ornaments, but nothing alive */
const canLie = (id: string) => {
  const c = catalogById(id);
  return c.kind === "decor" && !c.floating && !c.reef && !c.soft && !hangsOnGlass(id);
};
/** pieces that hang on an end glass at the water line: the basking platform and the breeder box */
export const hangsOnGlass = (id: string) => id === "basking" || id === "breeder";
/** the bowl: the air stone stays under the opening, so its straight air line rises out of it without touching the glass */
function bubblerInBowl(p: { x: number; z: number }) {
  // the line runs 0.18 right of and 0.2 behind the stone's middle
  const lx = p.x + 0.18, lz = p.z - 0.2, r = bowlRim() - 0.12, d = Math.hypot(lx, lz);
  if (d > r) {
    p.x = (lx * r) / d - 0.18;
    p.z = (lz * r) / d + 0.2;
  }
}

export class ItemSystem {
  readonly group = new Group();
  readonly obstacles: Obstacle[] = [];
  /** runs whenever items were placed, moved, turned or taken out */
  onLayout: (() => void) | null = null;
  private meshes = new Map<number, Mesh>();
  private gearMeshes = new Map<string, Mesh>();
  private readonly flow = new FlowSystem();
  /** pieces that are carried, or on their way down (only what you see) */
  readonly falling = new Falling();
  /** a piece that was put down touches the ground */
  onLand: ((at: Vector3, id: string) => void) | null = null;
  /** the plants' leaves, as they bend aside (only what you see) */
  readonly leaves = new LeafBend();
  private readonly mist = new MistSystem();
  private ray = new Raycaster();
  /** the live rocks' top surfaces, worked out when a pet first wants to sit on one */
  private tops = new WeakMap<BufferGeometry, HeightField>();
  /** the tops of the stones and wood other things rest on, in the tank's space, as they last stood */
  private supports = new WeakMap<Mesh, { key: string; field: HeightField; top: number }>();

  constructor(private s: GameState) {
    this.falling.onRest = (m) => this.bury(m);
    this.falling.onLand = (m) => {
      const it = this.s.items.find((i) => i.uid === m.userData.uid);
      if (it) this.onLand?.(m.position, it.id);
    };
    this.group.add(this.flow.mesh, this.mist.spray, this.mist.fog);
    this.mist.remake = () => this.placeMist();
    this.rebuild();
  }

  /**
   * Take a gear mesh out of the scene and free what was made for it: its model (each gear mesh builds its own, some to
   * this tank's size), its grab box, and the light's glowing pad.
   */
  private dropGear(m: Mesh) {
    m.removeFromParent();
    m.geometry.dispose();
    for (const ch of m.children) {
      const c = ch as Mesh;
      if (c.material === GRAB_MAT) c.geometry.dispose();
      else if (c.userData.own) {
        c.geometry.dispose();
        (c.material as MeshBasicMaterial).dispose();
      }
    }
  }

  rebuild() {
    this.falling.landAll();
    for (const m of this.meshes.values()) {
      this.undrape(m);
      this.unbend(m);
      m.removeFromParent();
    }
    for (const m of this.gearMeshes.values()) this.dropGear(m);
    this.meshes.clear();
    this.gearMeshes.clear();
    for (const it of this.s.items) this.addMesh(it);
    this.rebuildGear();
    this.refreshObstacles();
  }

  /** where an item's mesh origin sits: on the gravel, or at the water line for floating plants */
  private baseY(it: ItemSave) {
    if (catalogById(it.id).floating || hangsOnGlass(it.id)) return waterTop(it.x, it.z);
    return this.standY(it) + (it.up ? 0.22 : 0);
  }

  /** where a piece's foot is: on the ground, or on the stones and wood placed before it, pushed in by its sink */
  private standY(it: ItemSave) {
    const ground = floorHeight(it.x, it.z) - 0.05;
    return ground + this.stackLift(it, ground) - (it.sink ?? 0);
  }

  /**
   * How far `it` is held up off the ground by the stones and wood under its middle. Only pieces earlier in the list hold
   * it, so what was moved last lies on top and nothing has to be saved for it.
   */
  private stackLift(it: ItemSave, ground: number) {
    const r = (catalogById(it.id).radius ?? 0.4) * 0.35;
    let top = ground;
    for (const o of this.s.items) {
      if (o === it) break;
      if (!catalogById(o.id).hard) continue;
      const reach = (catalogById(o.id).radius ?? 0.5) * 1.5 + r;
      if ((o.x - it.x) ** 2 + (o.z - it.z) ** 2 > reach * reach) continue;
      const m = this.meshes.get(o.uid);
      if (!m) continue;
      const s = this.supportOf(m);
      for (let k = 0; k < 7; k++) {
        const a = (k * Math.PI) / 3, d = k < 6 ? r : 0;
        top = Math.max(top, s.field.at(it.x + Math.sin(a) * d, it.z + Math.cos(a) * d, ground));
      }
    }
    // (a little overlap settles it in; a stone barely showing above the gravel lifts nothing)
    return top > ground + 0.15 ? top - ground - 0.07 : 0;
  }

  /** the top of a placed mesh in the tank's space */
  private supportOf(m: Mesh) {
    m.updateMatrix();
    const whole = this.whole(m), key = whole.id + ":" + m.matrix.elements.map((v) => v.toFixed(3)).join();
    let s = this.supports.get(m);
    if (!s || s.key !== key) {
      const g = whole.clone().applyMatrix4(m.matrix);
      g.computeBoundingBox();
      this.supports.set(m, (s = { key, field: new HeightField(g), top: g.boundingBox!.max.y }));
      g.dispose();
    }
    return s;
  }

  /** what stands where changed */
  onStanding: () => void = () => {};
  /** where a piece breaks the surface of the water; null when none does */
  throughWater(): ((x: number, z: number) => boolean) | null {
    const at: HeightField[] = [];
    for (const it of this.s.items) {
      if (catalogById(it.id).kind !== "decor" || hangsOnGlass(it.id)) continue;
      const m = this.meshes.get(it.uid);
      if (!m) continue;
      const s = this.supportOf(m);
      if (s.top > TANK.level) at.push(s.field);
    }
    return at.length ? (x, z) => at.some((f) => f.at(x, z, -10) > TANK.level) : null;
  }

  /** how high the stones, wood and ornaments stand, as they are now: they hold back the ground behind them (-Infinity: none there) */
  props(): (x: number, z: number) => number {
    const at: HeightField[] = [];
    for (const it of this.s.items) {
      const m = this.meshes.get(it.uid);
      if (m && !it.up && catalogById(it.id).kind === "decor" && !hangsOnGlass(it.id)) at.push(this.supportOf(m).field);
    }
    return (x, z) => at.reduce((y, f) => Math.max(y, f.at(x, z, -Infinity)), -Infinity);
  }

  /** turn a mesh as its item is saved: turned, tipped and leaned (and laid over when dug up) */
  private pose(it: ItemSave, m: Mesh) {
    m.rotation.set(it.tx ?? 0, it.rot, (it.tz ?? 0) + (it.up ? 1.35 : 0), "YXZ");
  }
  /** how it is turned when nothing under it tips it */
  private straight(it: ItemSave) {
    return new Quaternion().setFromEuler(new Euler(it.tx ?? 0, it.rot, (it.tz ?? 0) + (it.up ? 1.35 : 0), "YXZ"));
  }
  /** stand a mesh where and as its item is: turned, and tipped onto what is under it if it lies there */
  private stand(it: ItemSave, m: Mesh) {
    this.pose(it, m);
    const r = this.restOf(it, m);
    if (r) m.quaternion.premultiply(r.tip);
    m.position.set(it.x, r ? r.y - (it.sink ?? 0) : this.baseY(it), it.z);
  }

  private rests = new WeakMap<Mesh, { key: string; rest: Rest }>();
  /** how a piece that lies comes to rest, or null for one that stands upright. Worked out again when what is under it changed */
  private restOf(it: ItemSave, m: Mesh): Rest | null {
    if (!it.lie || !canLie(it.id)) return null;
    const c = catalogById(it.id), g = this.whole(m), r = (c.radius ?? 0.4) * 1.3, under: HeightField[] = [];
    let key = [g.id, it.x, it.z, it.rot, it.tx ?? 0, it.tz ?? 0].join();
    for (let i = -4; i <= 4; i++) for (let k = -4; k <= 4; k++) key += "," + Math.round(floorHeight(it.x + (i / 4) * r, it.z + (k / 4) * r) * 500);
    for (const o of this.s.items) {
      if (o === it) break;
      const b = catalogById(o.id), reach = (b.radius ?? 0.5) * 1.5 + r;
      if (!b.hard || (o.x - it.x) ** 2 + (o.z - it.z) ** 2 > reach * reach) continue;
      const s = this.meshes.get(o.uid), held = s && this.supportOf(s);
      if (!held) continue;
      under.push(held.field);
      key += "/" + held.key;
    }
    const had = this.rests.get(m);
    if (had?.key === key) return had.rest;
    const stones = (x: number, z: number) => under.reduce((y, f) => Math.max(y, f.at(x, z, -10)), -10);
    // (a hide only tips a little, so its door stays on the ground)
    const rest = restAt(g, this.straight(it), it.x, it.z, floorHeight, stones, !!c.hollow);
    this.rests.set(m, { key, rest });
    return rest;
  }

  private addMesh(it: ItemSave) {
    if (hangsOnGlass(it.id)) { const side = glassSide(it.x); it.x = GLASS_X(side); it.rot = side > 0 ? Math.PI : 0; } // hangs on an end glass, facing in
    const m = meshFor(it.id, it.uid % 3);
    m.userData.uid = it.uid;
    m.userData.id = it.id;
    this.shape(it, m);
    this.stand(it, m);
    m.userData.floating = !!catalogById(it.id).floating || hangsOnGlass(it.id); // these ride at the water line
    m.userData.glass = hangsOnGlass(it.id); // hangs on an end glass: it only slides along it
    this.poseUproot(it, m);
    this.applySize(it, m);
    if (!hangsOnGlass(it.id)) this.keepInside(it, m); // a save from a tank of another shape (the sizes changed) may sit past the glass
    castShadows(m);
    this.group.add(m);
    this.meshes.set(it.uid, m);
    this.clothe(it);
  }

  /** the glow-in-the-dark decor, for the night glow drawn above the night tint (see fishGlow.ts) */
  glowers(out: { body: Object3D; pos: Vector3; radius: number; soft?: number }[]) {
    for (const it of this.s.items) {
      if (it.id !== "glowrocks") continue;
      const m = this.meshes.get(it.uid);
      if (m) out.push({ body: m, pos: m.position, radius: (catalogById(it.id).radius ?? 0.5) * 0.9, soft: 0.25 });
    }
  }

  /** lay an uprooted plant over and lift it off the gravel; an upright one stands normally */
  private poseUproot(it: ItemSave, m: Mesh) {
    this.stand(it, m);
  }

  /** the nearest standing plant within r of p */
  private plantNear(p: Vector3, r: number): ItemSave | null {
    let best: ItemSave | null = null, bd = r * r;
    for (const it of this.s.items) {
      if (it.up || it.dead || catalogById(it.id).kind !== "plant" || catalogById(it.id).floating) continue;
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    return best;
  }

  /** A fish digs up the nearest standing plant within r of p. */
  uprootNear(p: Vector3, r: number): ItemSave | null {
    const best = this.plantNear(p, r);
    if (!best) return null;
    best.up = true;
    this.poseUproot(best, this.meshes.get(best.uid)!);
    return best;
  }

  /** a fish bites into the leaves of the nearest standing plant within r of p: only what you see of it changes */
  chewNear(p: Vector3, r: number) {
    const it = this.plantNear(p, r);
    if (!it) return;
    it.chewed = +Math.min(1, (it.chewed ?? 0) + LEAVES.bite).toFixed(4);
    this.dress(it);
  }

  replant(it: ItemSave) {
    it.up = false;
    this.poseUproot(it, this.meshes.get(it.uid)!);
  }

  /** an item's model with nothing cut off it */
  private whole(m: Mesh): BufferGeometry {
    return (m.userData.buried as { whole: BufferGeometry } | undefined)?.whole ?? (m.userData.bent as { base: BufferGeometry } | undefined)?.base ?? m.geometry;
  }
  private unbury(m: Mesh) {
    straighten(m);
    const b = m.userData.buried as { whole: BufferGeometry; copy: BufferGeometry | null } | undefined;
    if (!b) return;
    m.geometry = b.whole;
    if (b.copy) dropCopy(b.copy);
    delete m.userData.buried;
  }
  /** how a mesh stands and the ground round it: what decides which of it is buried, and the highest that ground comes */
  private bedRound(m: Mesh, flat = false) {
    m.updateMatrix();
    const g = flat ? this.flat(m) : this.whole(m), top = { key: "", y: -Infinity };
    if (!g.boundingBox) g.computeBoundingBox();
    const b = _box.copy(g.boundingBox!).applyMatrix4(m.matrix), N = Math.min(12, 2 + Math.ceil(Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 0.25));
    top.key = m.matrix.elements.map((v) => Math.round(v * 200)).join();
    for (let i = 0; i <= N; i++) for (let k = 0; k <= N; k++) {
      const y = floorHeight(MathUtils.lerp(b.min.x, b.max.x, i / N), MathUtils.lerp(b.min.z, b.max.z, k / N));
      top.y = Math.max(top.y, y);
      top.key += "," + Math.round(y * 100);
    }
    return top;
  }
  /** a plant's parts stand on the ground under each of them (drape.ts), unless it is on stones or dug up, and its leaves bend
   *  along the glass where they reach it (pressed.ts) */
  private drape(m: Mesh) {
    const it = this.s.items.find((i) => i.uid === m.userData.uid);
    if (!it || catalogById(it.id).kind !== "plant" || m.userData.floating) return;
    const rooted = !it.up && Math.abs(m.position.y - (floorHeight(it.x, it.z) - 0.05 - (it.sink ?? 0))) < 1e-4;
    const had = m.userData.draped as { key: string } | undefined, grown = this.flat(m);
    m.updateMatrix();
    if (!grown.boundingBox) grown.computeBoundingBox();
    const close = nearGlass(_box.copy(grown.boundingBox!).applyMatrix4(m.matrix));
    const key = (rooted ? this.bedRound(m, true).key : "") + (close ? `|${m.matrix.elements.map((v) => Math.round(v * 200)).join()},${Math.round(TANK.level * 50)}` : "");
    if ((had?.key ?? "") === key) return;
    this.undrape(m);
    if (!key) return;
    const flat = m.geometry, copy = rooted ? draped(flat, m.matrix, floorHeight, (catalogById(it.id).radius ?? 0.4) * 1.1 * m.scale.x) : null;
    const press = close ? pressed(copy ?? flat, m.matrix) : null;
    m.userData.draped = { key, flat, copy, press };
    m.geometry = press ?? copy ?? flat;
  }
  private undrape(m: Mesh) {
    this.unbury(m);
    const d = m.userData.draped as { flat: BufferGeometry; copy: BufferGeometry | null; press: BufferGeometry | null } | undefined;
    if (!d) return;
    m.geometry = d.flat;
    if (d.press) dropPressed(d.press);
    if (d.copy) dropDraped(d.copy);
    delete m.userData.draped;
  }
  /** a plant's model as it grows on level ground */
  private flat(m: Mesh): BufferGeometry {
    return (m.userData.draped as { flat: BufferGeometry } | undefined)?.flat ?? this.whole(m);
  }
  /** leave out what an item has under the ground, where it can't be seen (buried.ts) */
  private bury(m: Mesh) {
    if (m.userData.floating || m.userData.glass) return;
    this.drape(m);
    if (this.falling.has(m)) return this.unbury(m); // (whole until it lies in the ground)
    const { key, y } = this.bedRound(m), had = m.userData.buried as { key: string } | undefined;
    if (had?.key === key) return;
    this.unbury(m); // (this also straightens its leaves: they are bent again before the next picture)
    const whole = m.geometry, copy = whole.groups.length ? null : withoutBuried(whole, m.matrix, floorHeight, y + 0.05, glassFloor() + 0.004);
    m.userData.buried = { key, whole, copy };
    if (copy) m.geometry = copy;
  }

  /** leaves give way to what moves among them: `bars` (systems/leafBend.ts), at most `most` leaves at once */
  bendLeaves(dt: number, time: number, bars: readonly Bar[], most: number) {
    if (!most) {
      if (this.leaves.most) this.leaves.clear();
      this.leaves.most = 0;
      return;
    }
    this.leaves.most = most;
    const plants: { mesh: Mesh; whole: BufferGeometry; uid: number }[] = [];
    for (const it of this.s.items) {
      const mesh = this.meshes.get(it.uid);
      if (mesh && catalogById(it.id).kind === "plant") plants.push({ mesh, whole: this.whole(mesh), uid: it.uid });
    }
    this.leaves.update(dt, time, plants, bars);
  }

  /** the ground is being reshaped: keep what stands on it on it (rebuildGear and refreshObstacles once it is done) */
  settle() {
    for (const it of this.s.items) { // (in order: what holds a piece up is settled before it)
      const m = this.meshes.get(it.uid);
      if (m && it.lie) this.stand(it, m);
      else if (m) m.position.y = this.baseY(it);
      this.clothe(it);
      if (m) this.drape(m);
      // (it stands whole while the ground moves; refreshObstacles buries it again)
      if (m?.userData.buried && m.userData.buried.key !== this.bedRound(m).key) this.unbury(m);
    }
    this.placeFlow();
  }

  /** where a piece of gear that stands in the tank has its foot: the spillway and the fountain can go up on stones too */
  private footY(key: string, x: number, z: number) {
    return (key === "waterfall" || key === "fountain" ? this.surfaceAt(x, z) : floorHeight(x, z)) - 0.04;
  }

  /** stand the pump's gear on what is under it, aim the spillway (downhill, unless the player turned it) and work out where the water runs */
  private placeFlow() {
    for (const [key, m] of this.gearMeshes) if (key === "bubbler" || key === "pump" || key === "waterfall" || key === "fountain") m.position.y = this.footY(key, m.position.x, m.position.z);
    const ground = (x: number, z: number) => this.surfaceAt(x, z), sources: FlowSource[] = [];
    for (const kind of ["waterfall", "fountain"] as const) {
      const m = this.gearMeshes.get(kind);
      // (no water from what is being carried: it starts again where it is put down)
      if (!m || (this.dragging?.gear?.carried && this.dragging.gear.key === kind)) continue;
      const { x, z } = m.position;
      // the way that drops away most, leaning to the front and the middle
      let best = Infinity, dir = { x: 0, z: 1 };
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
        const p = keepInTank({ x: x + dx * 0.8, z: z + dz * 0.8 }, TANK.sand, 0.1);
        const score = Math.hypot(p.x - x, p.z - z) < 0.5 ? Infinity : ground(p.x, p.z) - 0.25 * dz + (0.05 * dx * x) / TANK.w; // (and toward the front, where it is seen)
        if (score < best) (best = score), (dir = { x: dx, z: dz });
      }
      const at = new Vector3(x, m.position.y + HEAD + 0.04, z);
      if (kind === "waterfall") {
        const turned = this.s.gearPos?.[kind]?.rot;
        if (turned !== undefined) dir = { x: Math.sin(turned), z: Math.cos(turned) };
        m.rotation.y = Math.atan2(dir.x, dir.z);
        at.set(x + dir.x * LIP.z, m.position.y + LIP.y, z + dir.z * LIP.z);
      }
      sources.push({ kind, at, dir });
    }
    this.flow.build(sources, ground);
    this.placeMist();
  }

  /** how high the fogger's ring sits on the back glass: its spout a little above the ground, or the water, in front of it */
  private spoutY(x: number) {
    let low = TANK.level;
    for (const z of [0.15, 0.45, 0.8]) low = Math.max(low, this.surfaceAt(x, -TANK.d / 2 + z));
    return Math.min(TANK.h + 0.27, low + REACH + 0.45);
  }

  /** where the mister sprays from and the fogger's fog comes out */
  private placeMist() {
    const spray = this.gearMeshes.get("mister"), fog = this.gearMeshes.get("fogger"), out: Nozzle[] = [];
    if (spray) for (const n of nozzles(...misterSize())) out.push({ at: n.at.add(spray.position), dir: TANK.round ? n.dir.set(-spray.position.x * 0.4, -0.85, 0.45).normalize() : n.dir });
    if (fog && !TANK.round) fog.position.y = this.spoutY(fog.position.x);
    if (!spray && !fog) return;
    this.mist.build(out, fog ? { at: MOUTH.clone().add(fog.position), dir: BLOWS } : null, (x, z) => this.surfaceAt(x, z));
  }

  /** the mister's spray and the fogger's fog; `ring`: a droplet landed on the water */
  updateMist(dt: number, misting: boolean, fogging: boolean, ring: (x: number, z: number) => void) {
    this.mist.update(dt, misting, fogging, ring);
  }

  /** true while the pump is running water: it is switched on, stands in the pool and has something to feed */
  updateFlow(dt: number, splash: (x: number, z: number) => void) {
    const p = this.gearMeshes.get("pump")?.position;
    const fed = this.gearMeshes.has("waterfall") || this.gearMeshes.has("fountain");
    const running = !!p && fed && this.s.env.pumpOn !== false && TANK.level - p.y > 0.1;
    this.flow.update(dt, running, splash);
    return running;
  }

  rebuildGear() {
    placeGearSpots();
    for (const m of this.gearMeshes.values()) this.dropGear(m);
    this.gearMeshes.clear();
    const has = (g: string) => this.s.gear.includes(g) && gearFits(g) && !isAway(this.s.env, g); // gear too big for this tank stays packed away
    const lightId = has("light3") ? "light3" : has("light2") ? "light2" : has("light") ? "light" : null;
    this.lightFace = null;
    const filterId = has("filter3") ? "filter3" : has("filter2") ? "filter2" : has("filter1") ? "filter1" : null;
    // (`make` builds the model, with a cord that runs out of the tank from where it stands)
    const add = (key: string, spot: Vector3, make: (way: Route | undefined, at: Vector3) => BufferGeometry) => {
      const m = gearMesh(make(undefined, spot));
      m.position.copy(spot);
      const moved = this.s.gearPos?.[key];
      // (the heater and chiller stand on the bed, at the back)
      if (key === "heater" || key === "chiller") m.position.y = floorHeight(spot.x, spot.z) + 0.05;
      if (moved && MOVABLE_GEAR[key]) {
        m.position.x = moved.x;
        if (MOVABLE_GEAR[key].free) m.position.z = moved.z;
        // (a pump saved hard against the back, its hose through the backdrop, comes forward)
        if (key === "pump" && !TANK.round) m.position.z = Math.max(m.position.z, -TANK.d / 2 - bodyOf(m.geometry).min.z + 0.04);
        if (key === "bubbler" && TANK.round) bubblerInBowl(m.position);
        else if (TANK.round && MOVABLE_GEAR[key].free) fitInBowl(m.position, 0.5, TANK.sand, TANK.sand + 0.7);
        else if (TANK.round) {
          // a spot saved in a box tank (the Tiny Tank before it became the Bowl): slid in along the back of the bowl
          const b = bodyOf(m.geometry);
          const reach = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 0.8 + 0.04;
          fitInBowl(m.position, reach, Math.max(floorHeight(m.position.x, m.position.z), m.position.y + b.min.y), Math.min(TANK.h + TANK.head, m.position.y + b.max.y), true);
        }
      }
      if (key === "mister" || key === "fogger") this.hangUp(key, m.position);
      if (key === "waterfall") m.add(spillway());
      m.userData.gear = key;
      if (key !== "light") {
        m.geometry.dispose();
        m.geometry = make(wayOut(m.position), m.position);
      }
      if (MOVABLE_GEAR[key]) {
        // a wider invisible grab area, so thin parts (the bubbler's airline) are easy to pick up
        const bb = bodyOf(m.geometry), size = bb.getSize(new Vector3()), mid = bb.getCenter(new Vector3());
        const grab = new Mesh(new BoxGeometry(Math.max(size.x, 0.45), size.y, Math.max(size.z, 0.45)), GRAB_MAT);
        grab.position.copy(mid);
        m.add(grab);
      }
      castShadows(m);
      this.group.add(m);
      this.gearMeshes.set(key, m);
    };
    if (filterId) add("filter", GEAR_SPOTS.filter, (way) => filter(filterId === "filter3" ? 3 : filterId === "filter2" ? 2 : 1, way));
    if (lightId) {
      const tier = lightId === "light3" ? 3 : lightId === "light2" ? 2 : 1;
      // the bowl has a desk lamp of its own; a tank has a bar built to span it, whatever its length
      const len = lightBarLength();
      add("light", GEAR_SPOTS.light, () => (TANK.round ? bowlLamp(tier) : light(tier, len)));
      // a glowing face just under the light that takes its color (see lightFace, bowlLampFace)
      const face = new Mesh(TANK.round ? bowlLampFace() : lightFace(len), new MeshBasicMaterial({ color: 0x2a3840, fog: false, vertexColors: true }));
      face.userData.own = true;
      this.gearMeshes.get("light")!.add(face);
      this.lightFace = face;
    }
    if (has("heater")) add("heater", GEAR_SPOTS.heater, (way) => heater(way, TANK.round));
    if (has("chiller")) add("chiller", GEAR_SPOTS.chiller, chiller);
    if (has("feeder")) add("feeder", GEAR_SPOTS.feeder, () => feeder(has("feeder3") ? 3 : has("feeder2") ? 2 : 1));
    if (has("skimmer")) add("skimmer", GEAR_SPOTS.skimmer, skimmer);
    if (has("ato")) add("ato", GEAR_SPOTS.ato, ato);
    if (has("mister")) add("mister", GEAR_SPOTS.mister, (way) => mister(...misterSize(), TANK.round, way));
    // (its ribbed hose runs up to just under the rim, a real one's length at most)
    if (has("fogger")) add("fogger", GEAR_SPOTS.fogger, (way, at) => fogger(TANK.round ? 0.06 : Math.min(1.1, Math.max(0.06, TANK.h + TANK.head - 0.25 - at.y)), TANK.round, way));
    if (has("bubbler")) {
      const spot = GEAR_SPOTS.bubbler.clone();
      if (TANK.round) bubblerInBowl(spot);
      spot.y = floorHeight(spot.x, spot.z) - 0.04;
      // its air line rises to just over the water, then goes out over the rim
      add("bubbler", spot, (way, at) => bubbler(Math.max(0.05, TANK.level + (TANK.round ? 0.25 : 0.12) - at.y), way));
    }
    if (has("pump")) {
      const spot = GEAR_SPOTS.pump.clone();
      // (on a new one: in the pool, wherever that is, if the usual corner is dry land)
      if (TANK.level - floorHeight(spot.x, spot.z) < 0.4) spot.set(deepSpot().x, 0, deepSpot().z);
      spot.y = floorHeight(spot.x, spot.z) - 0.04;
      add("pump", spot, (way) => waterPump(way));
    }
    for (const key of ["waterfall", "fountain"] as const) {
      if (!has(key)) continue;
      const spot = GEAR_SPOTS[key].clone();
      spot.y = floorHeight(spot.x, spot.z) - 0.04;
      add(key, spot, key === "waterfall" ? waterfallPipe : fountain);
    }
    this.placeFlow();
  }

  /** the mister and the fogger hang at the back: against the round lip of the Bowl, or down the glass to where the fog comes out */
  private hangUp(key: string, p: Vector3) {
    if (TANK.round) {
      const rim = bowlRim(), most = rim * 0.66;
      p.x = MathUtils.clamp(p.x, -most, most);
      p.z = -Math.sqrt(rim * rim - p.x * p.x) + (key === "fogger" ? 0.23 : 0.17);
    } else if (key === "fogger") p.y = this.spoutY(p.x);
  }

  /** the rounded tops crawling pets can walk up onto (see surfaceAt) */
  private surface: { x: number; z: number; r: number; h: number; base: number; rock?: boolean; hard?: boolean }[] = [];
  /** the real tops of the stones and wood, for land pets to climb */
  private climb: HeightField[] = [];
  private shared = { at: -1e9, land: 0, water: 0 };

  /** the ground (and, for what hangs on the glass, the surface) each placed item takes up: the scenery stays clear of it */
  footprints(): { x: number; z: number; r: number; h: number; hangs?: boolean }[] {
    const out: { x: number; z: number; r: number; h: number; hangs?: boolean }[] = [];
    for (const it of this.s.items) {
      const c = catalogById(it.id);
      if (c.floating) continue;
      if (hangsOnGlass(it.id)) {
        // the platform and the box reach out from the glass, and the platform's ramp runs down into the water
        for (const d of [0.4, 1.1, 1.8]) out.push({ x: it.x - glassSide(it.x) * d, z: it.z, r: 0.7, h: it.id === "basking" ? TANK.h * 0.7 : 1.4, hangs: true });
        continue;
      }
      const h = c.height ?? 1, cs = Math.cos(it.rot), sn = Math.sin(it.rot);
      out.push({ x: it.x, z: it.z, r: c.radius ?? 0.4, h });
      for (const p of c.parts ?? []) out.push({ x: it.x + p.x * cs + p.z * sn, z: it.z - p.x * sn + p.z * cs, r: p.r, h: p.h });
      // the way in and out of a hide stays open
      if (c.hollow) out.push({ x: it.x + Math.sin(c.hollow.door + it.rot) * 0.7, z: it.z + Math.cos(c.hollow.door + it.rot) * 0.7, r: 0.4, h: c.hollow.h });
    }
    for (const key of ["bubbler", "pump", "waterfall", "fountain"]) {
      const b = this.gearMeshes.get(key);
      if (b) out.push({ x: b.position.x, z: b.position.z, r: key === "waterfall" ? 0.5 : 0.3, h: key === "bubbler" ? TANK.level : 0.8 });
    }
    return out;
  }

  refreshObstacles() {
    this.onStanding();
    for (const m of this.meshes.values()) this.bury(m);
    this.obstacles.length = 0;
    this.surface.length = 0;
    for (const it of this.s.items) {
      const c = catalogById(it.id);
      const parts = hangsOnGlass(it.id) ? [] : it.bend && c.parts ? bendParts(geometryFor(it.id, it.uid % 3), it.bend, c.parts) : c.parts ?? (c.kind === "decor" ? [{ x: 0, z: 0, r: c.radius ?? 0.4, h: c.height ?? 1 }] : []); // fish swim through grass & ferns
      if (!parts.length || (it.up && c.kind === "plant")) continue;
      const cs = Math.cos(it.rot), sn = Math.sin(it.rot);
      const mesh = this.meshes.get(it.uid), foot = mesh?.position.y ?? floorHeight(it.x, it.z) - 0.05, tip = mesh && this.restOf(it, mesh)?.tip;
      let hide: Obstacle | undefined;
      parts.forEach((pt, i) => {
        // turn each part with the item (same convention as mesh.rotation.y)
        let x = it.x + pt.x * cs + pt.z * sn, z = it.z - pt.x * sn + pt.z * cs, base = foot;
        if (tip) {
          // (and tipped with it: one end goes up, the other down)
          _n.set(x - it.x, 0, z - it.z).applyQuaternion(tip);
          x = it.x + _n.x;
          z = it.z + _n.z;
          base = foot + _n.y;
        }
        if (pt.walk) this.surface.push({ x, z, r: pt.r, h: pt.h, base, rock: it.id === "liverock", hard: c.hard });
        if (c.soft) return;
        const o: Obstacle = { x, z, r: pt.r, h: pt.h, base: base + 0.05, walk: pt.walk, uid: it.uid };
        if (it.id === "liverock") o.rock = true;
        if (c.hard) o.hard = true;
        const hw = c.hollow;
        if (hw && i === 0 && !it.up) {
          const dlx = Math.sin(hw.door), dlz = Math.cos(hw.door);
          o.hollow = {
            x: it.x + hw.cx * cs + hw.cz * sn,
            z: it.z - hw.cx * sn + hw.cz * cs,
            r: hw.r,
            h: hw.h,
            dx: dlx * cs + dlz * sn,
            dz: -dlx * sn + dlz * cs,
            w: hw.doorW,
            dh: hw.doorH,
          };
          hide = o;
        } else if (hide) o.over = hide;
        this.obstacles.push(o);
      });
    }
    const fall = this.gearMeshes.get("waterfall");
    if (fall) this.obstacles.push({ x: fall.position.x, z: fall.position.z, r: 0.4, h: 0.7, base: fall.position.y + 0.05 });
    this.climb.length = 0;
    for (const it of this.s.items) {
      const m = catalogById(it.id).hard && !it.up ? this.meshes.get(it.uid) : undefined;
      if (m) this.climb.push(this.supportOf(m).field);
    }
    this.shared.at = -1e9;
    this.placeFlow();
    this.onLayout?.();
  }

  /** the top of a live rock's model at (x, z), or `under` where it isn't */
  private rockTop(it: ItemSave, x: number, z: number, under: number): number {
    const m = this.meshes.get(it.uid);
    if (!m) return under;
    if (it.lie || it.tx || it.tz) return this.supportOf(m).field.at(x, z, under);
    const dx = x - m.position.x, dz = z - m.position.z;
    if (dx * dx + dz * dz > 2.25) return under;
    const g = this.whole(m);
    let f = this.tops.get(g);
    if (!f) this.tops.set(g, (f = new HeightField(g)));
    const cs = Math.cos(m.rotation.y), sn = Math.sin(m.rotation.y);
    return m.position.y + f.at(dx * cs - dz * sn, dx * sn + dz * cs, under - m.position.y);
  }

  /** A fairly level spot on top of the nearest live rock, picked at random; writes it to `out`. */
  perch(p: Vector3, out: Vector3): boolean {
    if (!this.nearestReef(p, _spot, "rock")) return false;
    const r = catalogById("liverock").radius ?? 0.7, zc = _spot.z - r;
    for (let i = 0; i < 24; i++) {
      const x = _spot.x + (Math.random() - 0.5) * 2.2 * r, z = zc + (Math.random() - 0.5) * 1.6 * r, y = this.surfaceAt(x, z, true);
      if (y < floorHeight(x, z) + 0.15) continue;
      const e = 0.12, sx = this.surfaceAt(x + e, z, true) - this.surfaceAt(x - e, z, true), sz = this.surfaceAt(x, z + e, true) - this.surfaceAt(x, z - e, true);
      if (Math.hypot(sx, sz) > e * (i < 16 ? 0.6 : 1.1)) continue; // (a steeper one only when there is nothing better)
      out.set(x, y, z);
      return true;
    }
    return false;
  }

  /**
   * Height of the ground at (x, z): the gravel, or the top of a rock, log, chest... a snail can climb onto. `exact`:
   * live rock by its real shape instead of the rough domes the crawlers climb.
   */
  surfaceAt(x: number, z: number, exact = false): number {
    let y = floorHeight(x, z);
    if (exact) for (const it of this.s.items) if (it.id === "liverock" && !it.up) y = Math.max(y, this.rockTop(it, x, z, y));
    for (const s of this.surface) {
      if (exact && s.rock) continue;
      const dx = x - s.x, dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 >= s.r * s.r) continue;
      const k = Math.min(1, (1 - Math.sqrt(d2) / s.r) / 0.5); // a rounded shoulder over the outer half of the radius
      y = Math.max(y, s.base + s.h * k * k * (3 - 2 * k));
    }
    return y;
  }

  /** what a land pet walks on: the ground, moss and low plants, and the real tops of the stones and wood */
  landAt(x: number, z: number): number {
    const floor = floorHeight(x, z);
    let y = floor;
    for (const s of this.surface) {
      if (s.hard) continue;
      const d2 = (x - s.x) ** 2 + (z - s.z) ** 2;
      if (d2 >= s.r * s.r) continue;
      const k = Math.min(1, (1 - Math.sqrt(d2) / s.r) / 0.5);
      y = Math.max(y, s.base + s.h * k * k * (3 - 2 * k));
    }
    for (const f of this.climb) y = Math.max(y, f.at(x, z, floor));
    return y;
  }

  /** how much of the floor is dry land (ground, stone or wood above the water, or a Basking Platform) and how much is
   *  under water, 0..1 each; worked out again at most once a second */
  shares(): { land: number; water: number } {
    const now = performance.now(), c = this.shared;
    if (now - c.at < 1000) return c;
    let land = 0, water = 0, n = 0;
    for (let i = 0; i < 24; i++)
      for (let k = 0; k < 12; k++) {
        const x = ((i + 0.5) / 24 - 0.5) * TANK.w, z = ((k + 0.5) / 12 - 0.5) * TANK.d;
        if (TANK.round && Math.hypot(x, z) > bowlRadius(TANK.sand) - 0.05) continue;
        n++;
        if (this.landAt(x, z) > TANK.level - 0.02) land++;
        else if (TANK.level - floorHeight(x, z) > 0.1) water++;
      }
    c.at = now;
    c.land = land / n;
    c.water = water / n;
    if (this.s.items.some((it) => it.id === "basking")) c.land = Math.max(c.land, 0.15);
    return c;
  }

  /** Nearest plant to p (a resting spot among its leaves); writes it to `out`. */
  nearestPlant(p: Vector3, out: Vector3): boolean {
    let best: ItemSave | null = null, bd = 1e9;
    for (const it of this.s.items) {
      if (it.up || catalogById(it.id).kind !== "plant" || catalogById(it.id).floating) continue;
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    if (!best) return false;
    out.set(best.x, (this.meshes.get(best.uid)?.position.y ?? floorHeight(best.x, best.z)) + 0.65, best.z);
    return true;
  }

  /**
   * The nearest reef piece of a kind (an anemone for a clownfish, a coral for a seahorse to hitch to, live rock to
   * shelter under): writes a spot at its top (anemone, coral) or tucked under its ledge (rock), or false when there is none.
   */
  nearestReef(p: Vector3, out: Vector3, what: "anemone" | "coral" | "rock"): boolean {
    let best: ItemSave | null = null, bd = 1e9;
    for (const it of this.s.items) {
      const c = catalogById(it.id);
      const ok = what === "rock" ? it.id === "liverock" : what === "anemone" ? !!c.reef?.anemone : !!c.reef && !c.reef.anemone;
      if (!ok || it.up) continue;
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    if (!best) return false;
    const c = catalogById(best.id);
    const h = c.height ?? 0.6;
    out.set(best.x, (this.meshes.get(best.uid)?.position.y ?? floorHeight(best.x, best.z)) + (what === "rock" ? 0.3 : h * 0.85 + 0.05), best.z);
    if (what === "rock") out.z += c.radius ?? 0.5; // in front of the ledge, low down
    return true;
  }

  /** A stem for a seahorse's tail (see PetWorld.holdOn): writes where it is in the tank to `out`. */
  holdOn(p: Vector3, out: Hold, how: "any" | "near" | "again"): boolean {
    let it: ItemSave | undefined;
    if (how === "again") it = this.s.items.find((o) => o.uid === out.uid);
    else {
      const all = this.s.items.filter((o) => !o.up && gripsOf(o.id).length);
      if (how === "any") it = all[Math.floor(Math.random() * all.length)];
      else for (const o of all) if (!it || (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < (it.x - p.x) ** 2 + (it.z - p.z) ** 2) it = o;
    }
    const m = it && this.meshes.get(it.uid);
    if (!it || !m || it.up) return false;
    const grips = gripsOf(it.id);
    if (how !== "again") {
      out.uid = it.uid;
      out.n = Math.floor(Math.random() * grips.length);
    }
    const g = grips[out.n];
    if (!g) return false;
    out.at.copy(g.at);
    const d = m.userData.draped as { copy: BufferGeometry | null; press: BufferGeometry | null } | undefined;
    (d?.press ?? d?.copy)?.userData.rise(out.at);
    out.at.multiply(m.scale).applyQuaternion(m.quaternion).add(m.position);
    out.up.copy(g.up).applyQuaternion(m.quaternion);
    out.out.copy(g.out).applyQuaternion(m.quaternion);
    out.r = g.r * m.scale.x;
    return true;
  }

  // ---- where shrimp pick at plants, wood and stone (pickSpots.ts)
  /** a placed item's model if a shrimp can sit on it: a rooted plant, or hard decor (nothing that stings or hangs on the glass) */
  private pickable(it: ItemSave): Mesh | null {
    const c = catalogById(it.id), m = this.meshes.get(it.uid);
    if (!m || it.up || this.falling.has(m) || (c.kind !== "plant" && c.kind !== "decor") || c.floating || hangsOnGlass(it.id) || SOFT_REEF.has(it.id)) return null;
    return m;
  }
  /** fill in where point `s.n` of `m` is now; true if a shrimp can be there: in the water, clear of the ground and the glass */
  private readSpot(m: Mesh, s: PickSpot, time: number): boolean {
    const spots = spotsOn(this.whole(m));
    if (s.n >= spots.n) return false;
    m.updateMatrix();
    spotAt(spots, s.n, m.matrix, time, s.at, s.out);
    const { x, y, z } = s.at;
    if ((!s.plant && s.out.y < 0.15) || y > TANK.level - 0.25 || y < floorHeight(x, z) + 0.04) return false;
    return TANK.round ? Math.hypot(x, z) < bowlRadius(y) - 0.15 : Math.abs(x) < TANK.w / 2 - 0.15 && Math.abs(z) < TANK.d / 2 - 0.15;
  }
  private takeSpot(it: ItemSave, n: number, out: PickSpot) {
    out.uid = it.uid;
    out.n = n;
    out.plant = catalogById(it.id).kind === "plant";
  }
  pickSpot(out: PickSpot, on: "plants" | "hard" | "any", time: number): boolean {
    const all = this.s.items.filter((it) => (on === "any" || (on === "plants") === (catalogById(it.id).kind === "plant")) && this.pickable(it));
    for (let i = 0; i < 12 && all.length; i++) {
      const it = all[Math.floor(Math.random() * all.length)], m = this.pickable(it)!;
      this.takeSpot(it, Math.floor(Math.random() * spotsOn(this.whole(m)).n), out);
      if (this.readSpot(m, out, time)) return true;
    }
    return false;
  }
  pickSpotBy(uid: number, p: Vector3, out: PickSpot, time: number): boolean {
    const it = this.s.items.find((o) => o.uid === uid), m = it && this.pickable(it);
    if (!it || !m) return false;
    let best = -1, bd = 0.3 ** 2;
    for (let n = spotsOn(this.whole(m)).n - 1; n >= 0; n--) {
      this.takeSpot(it, n, out);
      if (!this.readSpot(m, out, time)) continue;
      const d2 = out.at.distanceToSquared(p);
      if (d2 < bd) (bd = d2), (best = n);
    }
    if (best < 0) return false;
    this.takeSpot(it, best, out);
    return this.readSpot(m, out, time);
  }
  pickStep(s: PickSpot, facing: Vector3, reach: number, out: PickSpot, time: number): boolean {
    const it = this.s.items.find((o) => o.uid === s.uid), m = it && this.pickable(it);
    if (!it || !m) return false;
    let best = -1, top = -Infinity;
    for (let n = spotsOn(this.whole(m)).n - 1; n >= 0; n--) {
      if (n === s.n) continue;
      this.takeSpot(it, n, out);
      if (!this.readSpot(m, out, time)) continue;
      const d = out.at.distanceTo(s.at);
      if (d < reach * 0.25 || d > reach || out.out.dot(s.out) < 0.3) continue;
      const ahead = _n.subVectors(out.at, s.at).dot(facing) / d, score = ahead + Math.random() * 1.6;
      if (score > top) (top = score), (best = n);
    }
    if (best < 0) return false;
    this.takeSpot(it, best, out);
    return this.readSpot(m, out, time);
  }
  pickAgain(s: PickSpot, time: number): boolean {
    const it = this.s.items.find((o) => o.uid === s.uid), m = it && this.pickable(it);
    return !!m && this.readSpot(m, s, time);
  }

  /**
   * The nearest Basking Platform: writes the middle of its deck to `out` and, if asked, the way up for a walker
   * (world positions: the foot of the ramp underwater, points up the ramp, then the deck's edge).
   */
  baskingSpot(p: Vector3, out: Vector3, path?: Vector3[]): boolean {
    let best: ItemSave | null = null, bd = 1e9;
    for (const it of this.s.items) {
      if (it.id !== "basking") continue;
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    if (!best) return false;
    const L = baskingLayout();
    const cs = Math.cos(best.rot), sn = Math.sin(best.rot); // out from the glass: +x on the left glass, -x on the right
    const at = (v: Vector3, lx: number, y: number) => v.set(best!.x + lx * cs, waterTop(best!.x, best!.z) + y, best!.z - lx * sn);
    at(out, L.deckL * 0.55, L.deckTop);
    if (path) {
      const pts: [number, number][] = [[L.footX, L.footY]];
      for (let k = 1; k <= 3; k++) pts.push([L.deckL + L.rampRun * (1 - k / 4), L.deckTop - L.rampDrop * (1 - k / 4)]); // up the ramp
      pts.push([L.deckL - 0.3, L.deckTop]);
      pts.forEach(([lx, y], i) => at((path[i] ??= new Vector3()), lx, y));
      path.length = pts.length;
    }
    return true;
  }

  /** The inside of the tank's Breeder Box in world space (the first one, if there are several); false when there is none. */
  breederBox(out: Box3): boolean {
    const it = this.s.items.find((o) => o.id === "breeder");
    if (!it) return false;
    const B = breederLayout();
    const dir = Math.cos(it.rot) >= 0 ? 1 : -1; // out from the glass: +x on the left glass, -x on the right
    const xa = it.x + B.x0 * dir, xb = it.x + B.x1 * dir;
    out.min.set(Math.min(xa, xb), waterTop(it.x, it.z) + B.y0, it.z - B.halfW);
    out.max.set(Math.max(xa, xb), waterTop(it.x, it.z) + B.y1, it.z + B.halfW);
    return true;
  }

  /** The nearest Basking Platform's deck as pets see it (see BaskDeck); false when there is none. */
  baskingDeck(p: Vector3, out: BaskDeck): boolean {
    let best: ItemSave | null = null, bd = 1e9;
    for (const it of this.s.items) {
      if (it.id !== "basking") continue;
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    if (!best) return false;
    const L = baskingLayout();
    out.x0 = best.x;
    out.z0 = best.z;
    out.dir = Math.cos(best.rot) >= 0 ? 1 : -1; // +1 on the left glass (out is +x), -1 on the right
    out.y = waterTop(best.x, best.z) + L.deckTop;
    out.len = L.deckL;
    out.hw = L.deckW / 2;
    return true;
  }

  private applySize(it: ItemSave, m: Mesh) {
    const c = catalogById(it.id);
    if (c.kind !== "plant") return;
    if (c.floating) {
      m.geometry = raft(it.size ?? 1); // more or fewer leaves, each still its real size
      return;
    }
    const s = it.size ?? 1, g = this.flat(m);
    if (!g.boundingBox) g.computeBoundingBox();
    // a big one spreads out, but stays under the rim (Vallisneria's leaves already fill the water: they get no taller)
    const room = TANK.h + TANK.head - floorHeight(it.x, it.z);
    const tall = it.id === "grass" ? Math.min(1, s) : Math.min(s, Math.max(0.5, room / g.boundingBox!.max.y));
    m.scale.set(s, tall * (it.dead ? 0.6 : 1), s); // (a dead one slumps)
  }

  /** where a plant's foot is */
  plantFoot(it: ItemSave) {
    return catalogById(it.id).floating ? floorHeight(it.x, it.z) : this.standY(it) + 0.05;
  }

  /** show a plant as it now stands: its size, how it is faring, and whether it is out of the water */
  dress(it: ItemSave) {
    this.clothe(it);
    const m = this.meshes.get(it.uid);
    if (m && isPlant(it)) this.bury(m);
  }
  private clothe(it: ItemSave) {
    const m = this.meshes.get(it.uid);
    if (!m || !isPlant(it)) return;
    this.applySize(it, m);
    const c = catalogById(it.id);
    // (in steps; one bite already shows)
    const chewed = c.floating || it.dead ? 0 : Math.ceil((it.chewed ?? 0) * LEAVES.steps) / LEAVES.steps;
    if (chewed) for (const g of [this.whole(m), (m.userData.bent as { base: BufferGeometry } | undefined)?.base ?? m.geometry, m.geometry])
      // (where each leaf grew: a copy whose leaves are bent aside takes it over from its model)
      if (!g.getAttribute("aRest") && g !== (m.userData.bent as { geo: BufferGeometry } | undefined)?.geo) g.setAttribute("aRest", g.getAttribute("position"));
    m.material = plantLook(m.geometry, wiltOf(it), !c.floating && TANK.level - this.plantFoot(it) < 0.1, chewed);
  }

  /** cut a grown plant back (to size `to`): returns how many cuttings came off it (they go into the storage), or null if it
   *  is too small */
  trim(it: ItemSave, to = PLANT_CUT): number | null {
    const from = it.size ?? 1;
    if (!canTrim(it) || to >= from) return null;
    const n = cuttingsFrom(from, to);
    it.size = to;
    delete it.chewed; // (the bitten leaves are the ones cut off)
    this.dress(it);
    this.settle();
    return n;
  }

  /** the size a plant is left at when it is cut off at `at`. Low ones (a moss mat) are always cut all the way back */
  cutSize(it: ItemSave, at: Vector3): number {
    const m = this.meshes.get(it.uid), size = it.size ?? 1;
    if (!m) return PLANT_CUT;
    const g = this.flat(m);
    if (!g.boundingBox) g.computeBoundingBox();
    const top = g.boundingBox!.max.y, tall = m.scale.y;
    if (top * tall < LOW_PLANT) return PLANT_CUT;
    m.updateWorldMatrix(true, false);
    const share = m.worldToLocal(_cut.copy(at)).y / top;
    // (Vallisneria's leaves stop growing taller before it is full grown: what counts is how tall it stands)
    return MathUtils.clamp(+Math.min(share * tall, tall - SNIP_LEAST, size - SNIP_LEAST).toFixed(3), PLANT_CUT, size);
  }

  /** `n` spots on the leaves that a cut back to size `to` takes off, and their colors there */
  cutOff(it: ItemSave, to: number, n: number): { at: Vector3; color: Color }[] {
    const m = this.meshes.get(it.uid), out: { at: Vector3; color: Color }[] = [];
    if (!m) return out;
    const p = m.geometry.getAttribute("position"), c = m.geometry.getAttribute("color"), g = this.flat(m);
    if (!g.boundingBox) g.computeBoundingBox();
    const from = Math.min((to / m.scale.y) * 0.95, 0.9) * g.boundingBox!.max.y;
    m.updateWorldMatrix(true, false);
    for (let k = 0; k < n * 25 && out.length < n; k++) {
      const i = Math.floor(Math.random() * p.count);
      if (p.getY(i) < from) continue;
      const color = new Color(0x6f9a3c);
      if (c) color.fromBufferAttribute(c as BufferAttribute, i);
      out.push({ at: new Vector3().fromBufferAttribute(p as BufferAttribute, i).applyMatrix4(m.matrixWorld), color });
    }
    return out;
  }

  /** a full-grown plant puts a young one out beside it, where it can live; null when there is nowhere */
  spread(it: ItemSave): ItemSave | null {
    const c = catalogById(it.id), r = c.radius ?? 0.4;
    for (let k = 0; k < 16; k++) {
      const a = Math.random() * Math.PI * 2, d = r * (1.2 + Math.random());
      const at = keepInTank({ x: it.x + Math.cos(a) * d, z: it.z + Math.sin(a) * d }, TANK.sand, r + 0.05);
      if (Math.hypot(at.x - it.x, at.z - it.z) < r * 0.8) continue; // (the glass pushed it back onto its parent)
      if (troubleAt(c, floorHeight(at.x, at.z))) continue;
      if (this.s.items.some((o) => o !== it && Math.hypot(o.x - at.x, o.z - at.z) < (catalogById(o.id).radius ?? 0.4) * 0.6)) continue;
      const born: ItemSave = { uid: this.s.nextId++, id: it.id, x: +at.x.toFixed(2), z: +at.z.toFixed(2), rot: +(Math.random() * 6.28).toFixed(2), size: 0.45 };
      this.s.items.push(born);
      this.addMesh(born);
      it.size = PLANT_FULL - 0.35;
      this.dress(it);
      this.refreshObstacles();
      return born;
    }
    return null;
  }

  floaters() {
    return this.s.items.filter((it) => catalogById(it.id).floating);
  }

  /** Floating plants ride the water: they bob with the rippling surface, tilt along the wave and drift a little with it. */
  updateFloaters(t: number, lift: (x: number, z: number) => number) {
    for (const it of this.floaters()) {
      const m = this.meshes.get(it.uid);
      if (!m || this.dragging?.mesh === m) continue;
      const k = it.size ?? 1;
      const x = it.x + Math.sin(t * 0.6 + it.uid) * 0.05 * k, z = it.z + Math.cos(t * 0.5 + it.uid * 1.7) * 0.04 * k;
      const w = surfaceWave(x, z, t);
      m.position.set(x - w.dx * 0.8, Math.max(floorHeight(x, z) + 0.02, TANK.level + w.h + lift(x, z)), z - w.dz * 0.8); // slides down each swell
      _tilt.setFromUnitVectors(_up, _n.set(-w.dx, 1, -w.dz).normalize());
      m.quaternion.setFromAxisAngle(_up, it.rot).premultiply(_tilt);
    }
  }

  /** how much of the surface floating plants cover (sum of raft sizes) */
  surfaceCover() {
    let c = 0;
    for (const it of this.floaters()) c += it.size ?? 1;
    return c;
  }

  /**
   * Duckweed grows: `rate` (0..1+) scales how fast. A raft that reaches full size buds a small new one nearby (while
   * there is room), and keeps swelling up to 1.6 when there isn't. Returns a new raft when one buds.
   */
  growFloaters(dt: number, rate: number, maxRafts: number, maxItems: number): ItemSave | null {
    let born: ItemSave | null = null;
    for (const it of this.floaters()) {
      const m = this.meshes.get(it.uid);
      if (!m) continue;
      const size = it.size ?? 1;
      const next = Math.min(1.6, size + (dt / 360) * rate);
      if (next >= 1 && size < 1 && !born && this.floaters().length < maxRafts && this.s.items.filter((i) => !catalogById(i.id).hard).length < maxItems) {
        // bud: parent shrinks back a bit, a small new raft appears beside it
        const a = Math.random() * Math.PI * 2;
        const bud = keepInTank({ x: it.x + Math.cos(a) * 0.9, z: it.z + Math.sin(a) * 0.7 }, TANK.level, 0.55);
        const nx = bud.x, nz = bud.z;
        born = { uid: this.s.nextId++, id: it.id, x: +nx.toFixed(2), z: +nz.toFixed(2), rot: +(Math.random() * 6.28).toFixed(2), size: 0.35 };
        this.s.items.push(born);
        this.addMesh(born);
        it.size = 0.7;
      } else {
        it.size = next;
      }
      this.applySize(it, m);
    }
    return born;
  }

  /** a fish takes a bite out of the nearest raft within r of p; a raft that is eaten up disappears (returns true then) */
  nibbleFloater(p: Vector3, r: number): boolean {
    let best: ItemSave | null = null, bd = r * r;
    for (const it of this.floaters()) {
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    if (!best) return false;
    return this.shrinkRaft(best, 0.07);
  }

  private tmpV = new Vector3();

  /** take `by` off a raft; one that gets too small is removed (returns true then) */
  shrinkRaft(it: ItemSave, by: number): boolean {
    const next = (it.size ?? 1) - by;
    if (next < 0.2) {
      this.remove(it.uid);
      return true;
    }
    it.size = next;
    const m = this.meshes.get(it.uid);
    if (m) this.applySize(it, m);
    return false;
  }

  private lightFace: Mesh | null = null;
  private _lc = new Color();

  /** where the light bar hangs, front to back; null without one (the bowl's lamp is not a bar) */
  lightBarZ(): number | null {
    return TANK.round ? null : (this.gearMeshes.get("light")?.position.z ?? null);
  }

  /** slide the light bar front/back so it hangs over the lamp's vertex (Lv 2 Position; the bowl's lamp stays put) */
  setLightBarZ(z: number) {
    const m = this.gearMeshes.get("light");
    if (m) m.position.z = GEAR_SPOTS.light.z + z;
  }

  /** the light bar's face: dark when off, glowing in the light's color when on (brighter on High) */
  setLightGlow(color: number, k: number, power: number) {
    const f = this.lightFace;
    if (!f) return;
    const mat = f.material as MeshBasicMaterial;
    mat.color.setHex(0x2a3840).lerp(this._lc.setHex(color), k).multiplyScalar(0.65 + 0.35 * Math.min(1.4, power) * (k > 0 ? 1 : 0));
  }

  /** Nearest floating plant (duckweed); writes a spot just under it to `out`. */
  nearestFloater(p: Vector3, out: Vector3): boolean {
    let best: ItemSave | null = null, bd = 1e9;
    for (const it of this.s.items) {
      if (!catalogById(it.id).floating) continue;
      const d2 = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = it; }
    }
    if (!best) return false;
    out.set(best.x, TANK.level - 0.35, best.z);
    return true;
  }

  /** Find a free floor spot for a new item. */
  freeSpot(radius: number, suits?: (x: number, z: number) => boolean): { x: number; z: number } {
    let best = { x: 0, z: 0 }, bestScore = -Infinity;
    for (let k = 0; k < (suits ? 120 : 40); k++) {
      let x = (Math.random() - 0.5) * (TANK.w - 1.2);
      let z = -TANK.d / 2 + 0.6 + Math.random() * (suits && k >= 40 ? TANK.d - 1.2 : TANK.d * 0.6); // (land may only be at the front)
      if (TANK.round) ({ x, z } = randomInTank({ x, z }, TANK.sand, radius + 0.15)); // anywhere on the bowl's round bed
      let minD = 99;
      for (const it of this.s.items) minD = Math.min(minD, Math.hypot(it.x - x, it.z - z) - (catalogById(it.id).radius ?? 0.4));
      const score = minD - radius + (suits?.(x, z) ? 1000 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = { x, z };
      }
    }
    return best;
  }

  /** put a new one in; `size`: how big a plant out of the storage had grown (else it starts young) */
  add(id: string, size?: number) {
    const c = catalogById(id);
    // (on the stones already there, if it must; a plant where it can live, if there is such a place)
    const spot = this.freeSpot(c.radius ?? 0.4, c.kind === "plant" && !c.floating ? (x, z) => !troubleAt(c, floorHeight(x, z)) : undefined);
    const it: ItemSave = { uid: this.s.nextId++, id, x: +spot.x.toFixed(2), z: +spot.z.toFixed(2), rot: +(Math.random() * 6.28).toFixed(2) };
    if (c.kind === "plant" && !c.floating) it.size = size ?? PLANT_YOUNG;
    else if (size !== undefined) it.size = size;
    if (hangsOnGlass(id)) { const side = Math.random() < 0.5 ? -1 : 1; it.x = GLASS_X(side); it.rot = side > 0 ? Math.PI : 0; it.z = +((Math.random() - 0.5) * (TANK.d - 1.8)).toFixed(2); }
    this.s.items.push(it);
    if (canLie(id)) it.lie = true;
    this.addMesh(it);
    const m = this.meshes.get(it.uid)!;
    if (!m.userData.floating && !m.userData.glass) this.falling.drop(m, this.straight(it), 0.5);
    this.refreshObstacles();
    return it;
  }

  // ---- drag to move (2D "Decorate" tool) ----
  private hit = new Vector3();
  dragging: {
    it: DragTarget;
    mesh: Mesh;
    /** it lay on what was under it */
    lay: boolean;
    startX: number;
  startAcross: number;
    startZ: number;
    startY: number;
    ext: { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number };
    /** gear: its key, and whether it may leave the back glass */
    gear?: { key: string; free: boolean; /** it has been moved: it is being carried */ carried?: boolean; /** its saved spot before (none: it stood where it comes), and where it stood */ was?: { x: number; z: number }; x: number; z: number };
  } | null = null;

  pick(ndc: Vector2, camera: Camera) {
    this.ray.setFromCamera(ndc, camera);
    const hits = this.ray.intersectObjects([...this.meshes.values()], false);
    if (!hits.length) return null;
    const uid = hits[0].object.userData.uid as number;
    const it = this.s.items.find((i) => i.uid === uid);
    if (!it) return null;
    return { it, mesh: this.meshes.get(uid)!, point: hits[0].point };
  }

  /** the plant under the pointer, or right beside it (its leaves are thin); null when something else is in front */
  pickPlant(ndc: Vector2, camera: PerspectiveCamera) {
    const first = this.pick(ndc, camera);
    if (first) return isPlant(first.it) ? first : null;
    for (const [x, y] of BESIDE) {
      const p = this.pick(_beside.set(ndc.x + (x * NEAR) / camera.aspect, ndc.y + y * NEAR), camera);
      if (p && isPlant(p.it)) return p;
    }
    return null;
  }

  /** movable gear under the pointer (the light stays on the lid) */
  pickGear(ndc: Vector2, camera: Camera) {
    this.ray.setFromCamera(ndc, camera);
    const movable = [...this.gearMeshes.entries()].filter(([k]) => MOVABLE_GEAR[k]).map(([, m]) => m);
    const hits = this.ray.intersectObjects(movable, true);
    if (!hits.length) return null;
    const o = hits[0].object;
    const mesh = (o.userData.gear ? o : o.parent) as Mesh;
    return { key: mesh.userData.gear as string, mesh, point: hits[0].point, dist: hits[0].distance };
  }

  beginDrag(ndc: Vector2, camera: Camera, screenY: number) {
    const p = this.pick(ndc, camera);
    const g = this.pickGear(ndc, camera);
    // the nearer of a placed item and a piece of gear
    const useGear = g && (!p || g.dist < p.point.distanceTo(this.ray.ray.origin));
    if (!p && !useGear) return false;
    const mesh = useGear ? g.mesh : p!.mesh;
    let it: DragTarget;
    const spot = useGear ? this.s.gearPos?.[g.key] : undefined, was = spot && { ...spot };
    if (useGear) {
      this.s.gearPos ??= {};
      it = this.s.gearPos[g.key] ??= { x: mesh.position.x, z: mesh.position.z };
      it.x = mesh.position.x;
      it.z = mesh.position.z;
    } else it = p!.it;
    this.falling.land(mesh);
    this.dragging = { it, mesh, lay: !useGear && !!p!.it.lie, startX: it.x, startZ: it.z, startAcross: ndc.x, startY: screenY, ext: this.extents(mesh), gear: useGear ? { key: g.key, free: MOVABLE_GEAR[g.key].free, was, x: it.x, z: it.z } : undefined };
    return true;
  }

  /**
   * The room a placed piece needs inside the glass: its true outline as it stands. Of a plant only the stems, roots and feet
   * count, as its leaves bend along the glass (pressed.ts).
   */
  private roomOf(m: Mesh): Box3 {
    const box = new Box3(), plant = !m.userData.floating && catalogById(m.userData.id as string).kind === "plant";
    if (plant) {
      m.updateMatrixWorld(true);
      for (const p of firmParts(this.flat(m))) box.expandByPoint(_spot.copy(p).applyMatrix4(m.matrixWorld));
      return box;
    }
    // (in the bowl the looser box: its corners stand in for the curve of the glass)
    return box.setFromObject(m, !TANK.round || !!this.s.items.find((i) => i.uid === m.userData.uid)?.lie);
  }

  /** real model extents relative to its origin, so wide decor never pokes through the glass */
  private extents(mesh: Mesh) {
    // (gear: without its cord)
    const box = mesh.userData.gear ? bodyOf(mesh.geometry).clone().translate(mesh.position) : this.roomOf(mesh);
    return { x0: box.min.x - mesh.position.x, x1: box.max.x - mesh.position.x, z0: box.min.z - mesh.position.z, z1: box.max.z - mesh.position.z, y0: box.min.y, y1: box.max.y };
  }

  drag(ndc: Vector2, camera: Camera, screenY: number) {
    const d = this.dragging;
    if (!d) return;
    if (d.gear && !d.gear.carried) {
      d.gear.carried = true; // (endDrag builds the gear again, with its cord and its water)
      const bare = BARE_GEAR[d.gear.key];
      if (bare) {
        d.mesh.geometry.dispose();
        d.mesh.geometry = bare();
      }
      this.placeFlow();
    }
    // across the screen goes the way the view's right points, and down it comes toward the viewer (2 mm a pixel or so)
    camera.getWorldDirection(_n);
    const far = _spot.copy(d.mesh.position).sub(camera.position).dot(_n);
    const across = ((ndc.x - d.startAcross) * far) / camera.projectionMatrix.elements[0], toward = (screenY - d.startY) * 0.012;
    const flat = Math.hypot(_n.x, _n.z) || 1, fx = _n.x / flat, fz = _n.z / flat;
    const toX = d.startX - fz * across - fx * toward, toZ = d.startZ + fx * across - fz * toward;
    const e = d.ext;
    const pad = 0.04;
    if (d.mesh.userData.glass) {
      // the platform stays on an end glass: dragging to the other half of the tank moves it over to the other glass
      const side = glassSide(toX);
      d.it.x = GLASS_X(side);
      const rot = side > 0 ? Math.PI : 0;
      (d.it as ItemSave).rot = rot;
      d.mesh.rotation.y = rot;
      d.it.z = MathUtils.clamp(toZ, -TANK.d / 2 + 0.6, TANK.d / 2 - 0.6);
      d.mesh.position.set(d.it.x, waterTop(d.it.x, d.it.z), d.it.z);
      return;
    }
    d.it.x = MathUtils.clamp(toX, -TANK.w / 2 - e.x0 + pad, TANK.w / 2 - e.x1 - pad);
    // the bowl: the footprint stays inside the curved glass, all the way up the piece (a quarter in, for a rounded shape)
    const reach = Math.max(-e.x0, e.x1, -e.z0, e.z1) * 0.8 + pad;
    if (d.gear && !d.gear.free) {
      // filter, heater, chiller and feeder stay on the back glass / rim: they only slide sideways
      if (TANK.round) fitInBowl(d.it, reach, Math.max(TANK.sand, e.y0), Math.min(TANK.h + TANK.head, e.y1), true); // (no higher than the rim it hangs on)
      d.mesh.position.x = d.it.x;
      const key = d.mesh.userData.gear as string;
      if (key === "mister" || key === "fogger") {
        this.hangUp(key, d.mesh.position);
        d.it.x = d.mesh.position.x;
        this.placeMist();
      }
      return;
    }
    // dragging up pushes the item away, down brings it nearer
    d.it.z = MathUtils.clamp(toZ, -TANK.d / 2 - e.z0 + pad, TANK.d / 2 - e.z1 - pad);
    if (TANK.round) fitInBowl(d.it, reach, d.mesh.userData.floating ? TANK.level : TANK.sand, d.mesh.userData.floating ? TANK.level : TANK.sand + (e.y1 - e.y0));
    if (d.gear && d.mesh.userData.gear === "bubbler" && TANK.round) bubblerInBowl(d.it);
    if (!d.gear && !d.mesh.userData.floating) {
      // (it already stands where it would rest: it is only drawn hanging straight over it)
      if (canLie((d.it as ItemSave).id)) (d.it as ItemSave).lie = true;
      this.raise(d.it as ItemSave);
    }
    if (d.gear) d.mesh.position.set(d.it.x, this.footY(d.mesh.userData.gear as string, d.it.x, d.it.z), d.it.z); // the bubbler stone, the pump and what it feeds
    else {
      this.stand(d.it as ItemSave, d.mesh);
      if (!d.mesh.userData.floating) this.falling.carry(d.mesh, this.straight(d.it as ItemSave));
      this.settle();
      this.bury(d.mesh);
    }
  }

  /** the piece being moved goes to the top of the pile: it rests on whatever it is dragged over */
  private raise(it: ItemSave) {
    const i = this.s.items.indexOf(it);
    if (i < 0 || i === this.s.items.length - 1) return;
    this.s.items.splice(i, 1);
    this.s.items.push(it);
    this.settle(); // (what rested on it comes down)
  }

  /** tip, lean or sink a placed piece by one step: a tilt goes round to the other side past its limit */
  adjust(it: ItemSave, what: "tx" | "tz" | "sink", steps: number) {
    const m = this.meshes.get(it.uid);
    if (!m || hangsOnGlass(it.id) || catalogById(it.id).floating) return false;
    if (what === "sink") {
      const v = MathUtils.clamp((it.sink ?? 0) + steps * SINK_STEP, 0, maxSink(it.id));
      if (Math.abs(v - (it.sink ?? 0)) < 1e-6) return false;
      it.sink = +v.toFixed(2) || undefined;
    } else {
      const n = Math.round(MAX_TILT / TILT_STEP), span = 2 * n + 1;
      const k = MathUtils.euclideanModulo(Math.round((it[what] ?? 0) / TILT_STEP) + steps + n, span) - n;
      it[what] = +(k * TILT_STEP).toFixed(4) || undefined;
    }
    this.stand(it, m);
    this.keepInside(it, m);
    this.settle();
    this.refreshObstacles();
    return true;
  }

  // ---- bending driftwood ----
  /** give a mesh its item's own shape (does nothing for what is as it was bought) */
  private shape(it: ItemSave, m: Mesh) {
    const had = m.userData.bend as string | undefined, want = it.bend?.join();
    if (had === want) return;
    this.unbury(m);
    this.unbend(m);
    if (!it.bend || !BENDABLE.has(it.id)) return;
    m.geometry = m.userData.shaped = bendWood(geometryFor(it.id, it.uid % 3), it.bend);
    m.userData.bend = want;
  }
  private unbend(m: Mesh) {
    const g = m.userData.shaped as BufferGeometry | undefined;
    if (!g) return;
    const uid = m.userData.uid as number;
    m.geometry = geometryFor(m.userData.id as string, uid % 3);
    g.dispose();
    delete m.userData.shaped;
    delete m.userData.bend;
  }

  /** where the tips of a piece's branches are, in the tank's space; none for what can't be bent */
  bendTips(it: ItemSave): Vector3[] {
    const m = this.meshes.get(it.uid);
    if (!m || !BENDABLE.has(it.id)) return [];
    return bendTips(geometryFor(it.id, it.uid % 3), it.bend ?? []).map((p) => p.multiply(m.scale).applyQuaternion(m.quaternion).add(m.position));
  }
  /** pull the tip of branch `k` toward `to` (in the tank's space); endBend() once it is let go */
  bendTo(it: ItemSave, k: number, to: Vector3) {
    const m = this.meshes.get(it.uid);
    if (!m || !BENDABLE.has(it.id)) return;
    this.falling.land(m);
    const local = to.clone().sub(m.position).applyQuaternion(_tilt.copy(m.quaternion).invert()).divide(m.scale);
    const bend = tidyBend(bendToward(geometryFor(it.id, it.uid % 3), it.bend ?? [], k, local));
    if (bend) it.bend = bend;
    else delete it.bend;
    this.shape(it, m);
    this.onLayout?.(); // (hair algae goes with the branch)
  }
  /** the branch is let go: the piece comes to rest in its new shape */
  endBend(it: ItemSave) {
    const m = this.meshes.get(it.uid);
    if (!m) return;
    const was = m.quaternion.clone();
    this.stand(it, m);
    for (let k = 0; k < 2; k++) this.keepInside(it, m);
    this.falling.drop(m, was, 0);
    this.settle();
    this.refreshObstacles();
  }

  endDrag() {
    if (!this.dragging) return;
    const { it, gear, mesh, lay, startX, startZ } = this.dragging;
    it.x = +it.x.toFixed(2);
    it.z = +it.z.toFixed(2);
    this.dragging = null;
    if (gear) this.rebuildGear(); // its cord finds a new way out
    else if (this.meshes.get((it as ItemSave).uid) === mesh) {
      // let go: it comes to rest on what is under it (one that was only picked up stands as it stood)
      const piece = it as ItemSave;
      if (!lay && Math.hypot(it.x - startX, it.z - startZ) <= 0.006) delete piece.lie;
      this.stand(piece, mesh);
      if (piece.lie) for (let k = 0; k < 2; k++) this.keepInside(piece, mesh); // (nudged in, it may tip a little differently)
      this.falling.drop(mesh, this.straight(piece));
    }
    this.settle();
    this.refreshObstacles();
  }

  /** this piece of gear is in the tank and can be turned */
  turns(key: string) {
    return !!MOVABLE_GEAR[key]?.turns && this.gearMeshes.has(key);
  }

  /** turn a piece of gear smoothly by `angle` (as turn() does an item); its saved spot keeps the heading */
  turnGear(key: string, angle: number) {
    if (!this.turns(key)) return false;
    const m = this.gearMeshes.get(key)!;
    const spot = ((this.s.gearPos ??= {})[key] ??= { x: m.position.x, z: m.position.z });
    spot.rot = +MathUtils.euclideanModulo((spot.rot ?? m.rotation.y) + angle, Math.PI * 2).toFixed(4);
    this.placeFlow();
    return true;
  }

  /** Turn a piece of gear by whole 45\u00b0 steps, as rotate() does an item. */
  rotateGear(key: string, steps: number) {
    if (!this.turns(key)) return false;
    const now = this.gearMeshes.get(key)!.rotation.y;
    return this.turnGear(key, (Math.round(now / ROT_STEP) - steps) * ROT_STEP - now);
  }

  /** Turn a placed item by whole 45° steps (+1 = clockwise seen from above), snapping to the 8 compass directions. */
  rotate(it: ItemSave, steps: number) {
    const m = this.meshes.get(it.uid);
    if (!m || hangsOnGlass(it.id)) return; // it can't turn: it hangs on an end glass
    const n = ((Math.round(it.rot / ROT_STEP) - steps) % ROT_STEPS + ROT_STEPS) % ROT_STEPS;
    it.rot = +(n * ROT_STEP).toFixed(4);
    this.stand(it, m);
    this.keepInside(it, m); // a wide piece turned side-on must not poke through the glass
    this.settle();
    this.refreshObstacles();
  }

  /**
   * Turn a placed item smoothly by `angle` (radians, + = counterclockwise seen from above). `home` is where it stood when
   * the turn began: the glass may push a wide piece in on the way round, and it goes back as soon as it fits again.
   * Call turned() once the turn is over. Returns false for what can't turn.
   */
  turn(it: ItemSave, angle: number, home: { x: number; z: number }) {
    const m = this.meshes.get(it.uid);
    if (!m || hangsOnGlass(it.id)) return false;
    it.rot += angle;
    it.x = home.x;
    it.z = home.z;
    this.stand(it, m);
    this.keepInside(it, m);
    this.drape(m);
    return true;
  }

  /** a smooth turn is over: tidy the angle for the save, and let the pets swim round the piece as it stands now */
  turned(it: ItemSave) {
    it.rot = +MathUtils.euclideanModulo(it.rot, Math.PI * 2).toFixed(4);
    const m = this.meshes.get(it.uid);
    if (m) this.stand(it, m);
    this.settle();
    this.refreshObstacles();
  }

  /** move a placed item in from the glass so none of it pokes through (it stays centered if it is wider than the tank) */
  private keepInside(it: ItemSave, m: Mesh) {
    const falls = !m.matrixWorldAutoUpdate;
    m.matrixWorldAutoUpdate = true; // (where it stands, not where it is on its way down)
    m.updateMatrixWorld(true);
    const box = this.roomOf(m);
    m.matrixWorldAutoUpdate = !falls;
    const pad = 0.04;
    const x0 = box.min.x - m.position.x, x1 = box.max.x - m.position.x;
    const z0 = box.min.z - m.position.z, z1 = box.max.z - m.position.z;
    const fit = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : MathUtils.clamp(v, lo, hi));
    it.x = +fit(it.x, -TANK.w / 2 - x0 + pad, TANK.w / 2 - x1 - pad).toFixed(2);
    it.z = +fit(it.z, -TANK.d / 2 - z0 + pad, TANK.d / 2 - z1 - pad).toFixed(2);
    if (TANK.round) {
      const floating = !!m.userData.floating, y0 = floating ? TANK.level : TANK.sand;
      fitInBowl(it, Math.max(-x0, x1, -z0, z1) * 0.8 + pad, y0, floating ? TANK.level : y0 + (box.max.y - box.min.y));
      it.x = +it.x.toFixed(2);
      it.z = +it.z.toFixed(2);
    }
    this.stand(it, m);
  }

  /** the placed things hair algae grows on: wood, stone, ornaments and live rock (living corals keep it off themselves) */
  hardPieces(): HardPiece[] {
    const out: HardPiece[] = [];
    for (const it of this.s.items) {
      const m = this.meshes.get(it.uid);
      if (!m || catalogById(it.id).kind !== "decor" || hangsOnGlass(it.id) || SOFT_REEF.has(it.id)) continue;
      m.updateMatrixWorld();
      out.push({ key: `item${it.uid}`, geo: this.whole(m), matrix: this.falling.has(m) ? m.matrix.clone() : m.matrixWorld });
    }
    return out;
  }

  /** where a placed item stands (its mesh position), or null */
  posOf(it: ItemSave) {
    return this.meshes.get(it.uid)?.position ?? null;
  }

  /** how a piece stands, for putting it back that way (game/layout.ts) */
  static poseOf(it: ItemSave): Pose {
    return { x: it.x, z: it.z, rot: it.rot, tx: it.tx, tz: it.tz, sink: it.sink, lie: it.lie, bend: it.bend };
  }
  /** the pile's order: what lies later rests on what is before it */
  order() {
    return this.s.items.map((i) => i.uid);
  }

  /** stand a placed piece as it stood before, at its old place in the pile */
  repose(it: ItemSave, pose: Pose, order: readonly number[]) {
    const m = this.meshes.get(it.uid);
    if (!m) return;
    Object.assign(it, pose);
    for (const k of ["tx", "tz", "sink", "lie", "bend"] as const) if (it[k] === undefined) delete it[k];
    this.slot(it, order);
    this.falling.land(m);
    this.shape(it, m);
    this.stand(it, m);
    this.settle();
    this.refreshObstacles();
  }

  /** put back a piece that was taken out, exactly as it was */
  putBack(it: ItemSave, order: readonly number[]) {
    const { x, z, rot } = it;
    this.s.items.push(it);
    this.slot(it, order);
    this.addMesh(it);
    // (the glass is no reason to nudge it: it stood here)
    Object.assign(it, { x, z, rot });
    const m = this.meshes.get(it.uid)!;
    this.stand(it, m);
    this.settle();
    this.refreshObstacles();
  }

  /** move an item to its place in `order`, a list of uids: right after the nearest one before it that is still here */
  private slot(it: ItemSave, order: readonly number[]) {
    const list = this.s.items, at = order.indexOf(it.uid);
    if (at < 0) return;
    list.splice(list.indexOf(it), 1);
    const here = (uid: number) => list.findIndex((o) => o.uid === uid);
    for (let k = at - 1; k >= 0; k--) {
      const i = here(order[k]);
      if (i >= 0) return void list.splice(i + 1, 0, it);
    }
    for (let k = at + 1; k < order.length; k++) {
      const i = here(order[k]);
      if (i >= 0) return void list.splice(i, 0, it);
    }
    list.push(it);
  }

  /** give a cut plant its leaves back (or cut it again) */
  resize(it: ItemSave, size: number | undefined) {
    if (size === undefined) delete it.size;
    else it.size = size;
    this.dress(it);
    this.settle();
  }

  /** Remove a placed item (returns it) */
  remove(uid: number) {
    const i = this.s.items.findIndex((x) => x.uid === uid);
    if (i < 0) return;
    this.s.items.splice(i, 1);
    const m = this.meshes.get(uid);
    if (m) {
      this.falling.forget(m);
      this.undrape(m);
      this.unbend(m);
    }
    m?.removeFromParent();
    this.meshes.delete(uid);
    this.settle(); // (what rested on it comes down)
    this.refreshObstacles();
  }

  /** world position of the auto feeder (or null) */
  feederPos() {
    return this.gearMeshes.get("feeder")?.position ?? null;
  }

  /** world position of the bubbler stone (or null) */
  bubblerPos() {
    return this.gearMeshes.get("bubbler")?.position ?? null;
  }
  /** world position of the filter, or null before one is bought */
  filterPos() {
    return this.gearMeshes.get("filter")?.position ?? null;
  }
  gearMesh(id: string) {
    return this.gearMeshes.get(id);
  }
}
