// The Sponge, the Vacuum and the Scissors of the Tools menu, in the tank: they follow the finger (or mouse). The sponge lies against the
// glass under the pointer, or reaches in to the algae there; the vacuum stands on the ground under it and its hose goes
// straight up out of the open top and fades away above it; the scissors open at a plant and close where you let go. What they take away is worked out on screen (ui/tankInput.ts), as with the brush before them. The
// models are models/gear/handTools.ts; the net is systems/net.ts.
import { BufferAttribute, BufferGeometry, Camera, CatmullRomCurve3, Color, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedMesh, MathUtils, Matrix4, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera, Quaternion, Raycaster, Vector2, Vector3 } from "three";
import { TANK, bowlRadius, bowlRim, keepInTank } from "#config";
import { BITE, knuckle, pole, scissorHalf, spongePad, vacuumTube } from "#models/gear/handTools";
import { GEAR_SKIN, gearMat } from "#scene/materials";
import { crossbars } from "#scene/tankCase";
import type { Tank } from "#game/tank";
import type { ItemSave } from "#save";
import { Clippings } from "./clippings";
import { canTrim } from "./plants";

export type HandTool = "sponge" | "vac" | "cut";

const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
/** points along the hose, and round it */
const LONG = 44, ROUND = 10;
/** how far over the rim the hose goes, and the length at its end over which it fades away */
const HOSE_UP = 3.4, HOSE_FADE = 2;
/** the hose keeps this clear of the middle of the light bar, and of a crossbar of the frame */
const BAR_CLEAR = 0.44, CROSS_CLEAR = 0.3;
const BITS = 36;
/** seconds a bit of dirt takes up the tube and along the hose, out of the tank */
const RIDE = 1.5;
/** how long the sponge stays with algae away from the near glass once that is gone, in seconds */
const LINGER = 0.6;
/** how far each half of the scissors turns when they are wide open (radians), and how far they stand open with nothing to cut */
const OPEN = 0.15, AJAR = 0.3;
/** the scissors look for the plant under the pointer this often (s), and take at most this long to get to where they cut */
const LOOK_EVERY = 0.06, REACH = 0.35;
/** how long they stay shut after a cut (s) */
const SHUT = 0.16;

const _m = new Matrix4(), _q = new Quaternion(), _v = new Vector3(), _w = new Vector3(), _n = new Vector3(), _s = new Vector3();

/** the hose's skin: laid out again as it moves */
class Hose {
  readonly mesh: Mesh;
  readonly curve = new CatmullRomCurve3([], false, "centripetal");
  private readonly geo = new BufferGeometry();
  private end = 0;
  private readonly pos = new BufferAttribute(new Float32Array((LONG + 1) * ROUND * 3), 3).setUsage(DynamicDrawUsage);
  /** white, fading to nothing at the top end */
  private readonly col = new BufferAttribute(new Float32Array((LONG + 1) * ROUND * 4).fill(1), 4).setUsage(DynamicDrawUsage);
  private readonly nor = new BufferAttribute(new Float32Array((LONG + 1) * ROUND * 3), 3).setUsage(DynamicDrawUsage);

  constructor(private readonly r: number) {
    const idx: number[] = [];
    for (let i = 0; i < LONG; i++) for (let j = 0; j < ROUND; j++) {
      const a = i * ROUND + j, b = i * ROUND + ((j + 1) % ROUND);
      idx.push(a, b, a + ROUND, b, b + ROUND, a + ROUND);
    }
    this.geo.setAttribute("position", this.pos).setAttribute("normal", this.nor).setAttribute("color", this.col).setIndex(idx);
    this.mesh = new Mesh(this.geo, new MeshStandardMaterial({ color: 0x9dbdb8, roughness: 0.25, transparent: true, opacity: 0.38, depthWrite: false, vertexColors: true }));
    this.mesh.frustumCulled = false;
  }

  /** how much of it shows at height y */
  shows(y: number) {
    return MathUtils.clamp((this.end - y) / HOSE_FADE, 0, 1);
  }

  lay(pts: Vector3[]) {
    this.curve.points = pts;
    this.end = pts[pts.length - 1].y;
    const up = new Vector3(1, 0, 0), t = new Vector3(), b = new Vector3();
    for (let i = 0; i <= LONG; i++) {
      this.curve.getPoint(i / LONG, _v);
      this.curve.getPoint(Math.min(1, i / LONG + 0.004), t).sub(this.curve.getPoint(Math.max(0, i / LONG - 0.004), b)).normalize();
      up.addScaledVector(t, -up.dot(t)).normalize(); // (carried along, so it never twists)
      b.crossVectors(t, up);
      const shows = this.shows(_v.y);
      for (let j = 0; j < ROUND; j++) {
        const a = (j / ROUND) * Math.PI * 2;
        _n.copy(up).multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
        this.col.setW(i * ROUND + j, shows);
        this.nor.setXYZ(i * ROUND + j, _n.x, _n.y, _n.z);
        this.pos.setXYZ(i * ROUND + j, _v.x + _n.x * this.r, _v.y + _n.y * this.r, _v.z + _n.z * this.r);
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = this.col.needsUpdate = true;
  }

  dispose() {
    this.geo.dispose();
    (this.mesh.material as MeshStandardMaterial).dispose();
  }
}

export class HandTools {
  private tool: HandTool | null = null;
  /** the one on screen: it stays a moment after it is put away, on its way out */
  private shown: HandTool | null = null;
  private builtFor = "";
  private readonly root = new Group();
  private pad!: Mesh;
  private rod!: Mesh;
  private tube!: Mesh;
  private hose!: Hose;
  /** the two halves of the scissors, turning on their screw, and what they are held by */
  private readonly shears = new Group();
  private halves: Mesh[] = [];
  /** the plant the scissors are at, or on their way to cut */
  private plant: ItemSave | null = null;
  private look = 0;
  private cutting: { it: ItemSave | null; at: Vector3; t: number } | null = null;
  private shut = 0;
  private open = AJAR;
  /** how far away from the camera they work, where there is no plant under the pointer: as far as the last one */
  private readonly depth = new Vector3();
  /** the scissors closed at `at`, on this plant (null: on nothing) */
  onSnip: (it: ItemSave | null, at: Vector3) => void = () => {};
  /** pieces of leaf that were cut off */
  readonly clippings = new Clippings();
  /** the sponge's width, the tube's radius and length, for this tank */
  private wide = 1;
  private r = 0.2;
  private len = 2;
  private aim: Vector2 | null = null;
  /** algae under the pointer that is not on the near glass, and how long it still counts */
  private readonly spot = new Vector3();
  private spotT = 0;
  private pressed = false;
  private press = 0;
  private readonly pos = new Vector3();
  private readonly target = new Vector3();
  /** the way the sponge faces */
  private readonly face = new Vector3(0, 0, 1);
  private readonly turn = new Quaternion();
  private readonly dir = new Vector3(0, 1, 0);
  private readonly top = new Vector3();
  /** where the hose goes out through the top: x and z (as y). `side`: in front of the light bar (1) or behind it (-1) */
  private readonly way = new Vector2();
  private side = 1;
  private readonly ray = new Raycaster();
  private readonly bits: InstancedMesh;
  private readonly bit = Array.from({ length: BITS }, () => ({ t: 2, k: 0, from: new Vector3(), off: Math.random() * 6 }));

  /** what it puts in the scene */
  readonly parts: readonly Object3D[];

  constructor(private readonly tank: Tank) {
    this.bits = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshStandardMaterial({ roughness: 0.95 }), BITS);
    const c = new Color();
    for (let i = 0; i < BITS; i++) this.bits.setColorAt(i, c.setHex(0x4a3a22).lerp(_c.setHex(0x7a6238), Math.random()));
    this.bits.frustumCulled = this.bits.visible = this.root.visible = false;
    this.parts = [this.root, this.bits, this.clippings.mesh];
  }

  /** where it pushes the plants aside: from .. to, and how thick it is (false: no tool in the tank) */
  reach(from: Vector3, to: Vector3): number | false {
    if (!this.root.visible || this.shown === "cut") return false; // (the leaves stand still for the scissors)
    const sponge = this.shown === "sponge", at = sponge ? this.pad : this.tube;
    from.copy(at.position);
    to.copy(sponge ? from : this.top);
    return sponge ? this.wide * 0.45 : this.r;
  }

  /** a tool is in the tank, or still on its way out */
  get showing() {
    return this.root.visible;
  }

  /** pick a tool up, or put it away (null): it lifts out */
  use(tool: HandTool | null) {
    if (tool === this.tool) return;
    this.tool = tool;
    this.aim = null;
    this.pressed = false;
    this.spotT = 0;
    this.plant = this.cutting = null;
    this.shut = 0;
    if (!tool) return;
    this.depth.set(0, 0, 0);
    this.build();
    if (!this.root.visible || this.shown !== tool) this.pos.set(0, TANK.h + TANK.head + 0.8, this.frontZ() - (tool === "sponge" ? 0.1 : 0.45));
    if (tool === "vac") this.wayOut(1);
    if (tool === "cut") this.dir.copy(Y);
    this.shown = tool;
    this.root.visible = true;
    this.pad.visible = this.rod.visible = tool === "sponge";
    this.tube.visible = this.hose.mesh.visible = tool === "vac";
    this.shears.visible = tool === "cut";
  }

  /** the scene was rebuilt (another tank or size): drop everything at once */
  reset() {
    this.tool = this.shown = null;
    this.plant = this.cutting = null;
    this.clippings.clear();
    this.root.visible = this.bits.visible = false;
    for (const b of this.bit) b.t = 2;
  }

  /** follow the pointer at (x, y), in screen coordinates from -1 to 1; `algae`: where the algae under it is, if any */
  pointTo(ndc: Vector2, algae: Vector3 | null) {
    (this.aim ??= new Vector2()).copy(ndc);
    if (!algae) return;
    this.spot.copy(algae);
    this.spotT = LINGER;
  }

  /** the tool is pressed down (scrubbing, or sucking) or let go */
  hold(on: boolean) {
    this.pressed = on;
  }

  /** the scissors close at the pointer: they first get to what is there, then cut it (`onSnip`) */
  snip(ndc: Vector2) {
    if (this.tool !== "cut") return;
    if (this.cutting) this.close(); // (the cut before this one is still on its way)
    (this.aim ??= new Vector2()).copy(ndc);
    this.look = -1;
    this.cutting = { it: null, at: new Vector3(), t: REACH };
  }
  private close() {
    const { it, at } = this.cutting!;
    this.cutting = null;
    this.shut = SHUT;
    this.look = 0;
    this.onSnip(it, at);
  }

  /** a piece of dirt of size k at (x, y, z) goes up the tube */
  suck(x: number, y: number, z: number, k: number) {
    if (this.shown !== "vac") return;
    for (let n = 0; n < 3; n++) {
      const b = this.bit.find((o) => o.t >= 1);
      if (!b) return;
      b.t = -n * 0.05;
      b.k = MathUtils.clamp(0.022 + 0.02 * k, 0.02, 0.05) * (1 - n * 0.2);
      b.from.set(x + (Math.random() - 0.5) * 0.08, y, z + (Math.random() - 0.5) * 0.08);
    }
  }

  private frontZ() {
    return TANK.round ? bowlRim() - 0.25 : TANK.d / 2 - 0.15;
  }

  private build() {
    const key = `${TANK.w}/${TANK.h}`;
    if (key === this.builtFor) return;
    if (this.builtFor) {
      for (const m of [this.pad, this.rod, this.tube, ...this.halves]) m.geometry.dispose();
      this.hose.dispose();
      this.shears.clear();
      this.root.clear();
    }
    this.builtFor = key;
    // (small ones for the bowl, whose opening is narrow)
    this.wide = TANK.round ? 0.62 : 0.85;
    this.r = TANK.round ? 0.17 : 0.23;
    this.len = Math.min(2.5, TANK.h * 0.6);
    this.pad = new Mesh(spongePad(this.wide), gearMat);
    this.rod = new Mesh(pole(TANK.h + 1.7), gearMat);
    this.tube = new Mesh(vacuumTube(this.r, this.len), GEAR_SKIN);
    this.hose = new Hose(this.r * 0.42);
    // (the clear parts go in before the water's surface)
    this.tube.renderOrder = this.hose.mesh.renderOrder = 1;
    this.halves = [1, -1].map((s) => new Mesh(scissorHalf(s as 1 | -1), gearMat));
    this.shears.add(...this.halves);
    for (const m of [this.pad, this.rod, ...this.halves]) m.castShadow = m.receiveShadow = true;
    this.tube.frustumCulled = this.rod.frustumCulled = false;
    this.root.add(this.pad, this.rod, this.tube, this.hose.mesh, this.shears);
  }

  /** where the pointer's ray meets the glass (`far`: on its way out again), and the way that glass faces (outward). True when
   *  it came in through the side, false from above or when it misses the tank (then the nearest place on the near glass) */
  private onGlass(far: boolean, at: Vector3, out: Vector3): boolean {
    const { origin: o, direction: d } = this.ray.ray, top = TANK.h + TANK.head;
    if (TANK.round) {
      let first = -1, last = -1;
      for (let t = 0; t < 40; t += 0.05) {
        const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
        if (y < 0 || y > top || Math.hypot(x, z) > bowlRadius(y)) {
          if (first >= 0) break;
          continue;
        }
        if (first < 0) first = t;
        last = t;
      }
      const hit = first >= 0, t = hit ? (far ? last : first) : Math.max(0, _v.set(0, TANK.cy, 0).sub(o).dot(d));
      at.copy(d).multiplyScalar(t).add(o);
      out.set(at.x, 0, at.z).normalize();
      return hit && at.y < top - 0.08;
    }
    const half = [TANK.w / 2, top / 2, TANK.d / 2], mid = [0, top / 2, 0], O = [o.x, o.y, o.z], D = [d.x, d.y, d.z];
    let near = -Infinity, exit = Infinity, nearAxis = 2, exitAxis = 2;
    for (let i = 0; i < 3; i++) {
      const k = Math.abs(D[i]) < 1e-6 ? 1e-6 : D[i], a = (mid[i] - half[i] - O[i]) / k, b = (mid[i] + half[i] - O[i]) / k;
      if (Math.min(a, b) > near) (near = Math.min(a, b)), (nearAxis = i);
      if (Math.max(a, b) < exit) (exit = Math.max(a, b)), (exitAxis = i);
    }
    const hit = near < exit && exit > 0;
    if (hit) {
      const axis = far ? exitAxis : nearAxis;
      at.copy(d).multiplyScalar(far ? exit : near).add(o);
      if (axis === 1) out.set(d.x, 0, d.z).normalize();
      else out.set(axis === 0 ? Math.sign(at.x) : 0, 0, axis === 2 ? Math.sign(at.z) : 0);
      return axis !== 1;
    }
    // beside the tank: along the pane that faces the camera most
    const axis = Math.abs(d.x) > Math.abs(d.z) ? 0 : 2, side = -Math.sign(D[axis]) || 1, t = (side * half[axis] - O[axis]) / (Math.abs(D[axis]) < 1e-6 ? 1e-6 : D[axis]);
    at.copy(d).multiplyScalar(t).add(o);
    out.set(axis === 0 ? side : 0, 0, axis === 2 ? side : 0);
    return false;
  }

  /** the ground (or the top of a stone) under the pointer; past it all, the far glass */
  private onGround(at: Vector3) {
    this.onGlass(false, at, _n);
    this.onGlass(true, _w, _n);
    const n = 60, from = _s.copy(at);
    for (let i = 0; i <= n; i++) {
      at.lerpVectors(from, _w, i / n);
      if (at.y <= this.ground(at.x, at.z)) return;
    }
  }
  private ground(x: number, z: number) {
    return this.tank.items.surfaceAt(x, z);
  }

  private aimSponge(camera: Camera, dt: number) {
    const { target } = this, h = this.wide * 0.62;
    this.ray.setFromCamera(this.aim ?? _mid, camera);
    this.spotT -= dt;
    const side = this.onGlass(false, target, _n);
    // looking in from above, it works on the glass across from you
    if (!side && this.ray.ray.direction.y < -0.35) this.onGlass(true, target, _n);
    if (this.spotT > 0 && this.spot.distanceTo(target) > 0.6) {
      // algae on the back glass, or on a stone: it reaches in, facing away from you
      target.copy(this.spot);
      _n.copy(this.ray.ray.direction).setY(0).normalize();
    }
    if (!this.aim) target.set(0, TANK.h * 0.6, this.frontZ()), _n.copy(Z);
    target.addScaledVector(_n, -0.05);
    const low = this.ground(MathUtils.clamp(target.x, -TANK.w / 2, TANK.w / 2), target.z);
    target.y = MathUtils.clamp(target.y, Math.min(low + h * 0.55, TANK.h), TANK.h + TANK.head * 0.5);
    if (TANK.round) {
      // (a flat sponge on round glass touches at its ends; one that faces along the glass needs half its width)
      const flush = Math.abs(target.x * _n.x + target.z * _n.z) / Math.max(1e-6, Math.hypot(target.x, target.z));
      keepInTank(target, target.y, 0.09 + this.wide * MathUtils.lerp(0.52, 0.09, flush));
    } else {
      const x = Math.abs(_n.x) > 0.7 ? 0.05 : this.wide * 0.53, z = Math.abs(_n.z) > 0.7 ? 0.05 : this.wide * 0.53;
      target.x = MathUtils.clamp(target.x, -TANK.w / 2 + x, TANK.w / 2 - x);
      target.z = MathUtils.clamp(target.z, -TANK.d / 2 + z, TANK.d / 2 - z);
    }
    this.face.lerp(_n, Math.min(1, dt * 10)).normalize();
  }

  private aimVacuum(camera: Camera) {
    const { target, r } = this;
    if (!this.aim) target.set(0, TANK.h * 0.45, TANK.d * 0.15);
    else {
      this.ray.setFromCamera(this.aim, camera);
      this.onGround(target);
    }
    keepInTank(target, MathUtils.clamp(target.y, 0.2, TANK.h), r + 0.12);
    const floor = this.ground(target.x, target.z);
    target.y = MathUtils.clamp(target.y, floor, TANK.h * 0.6) + 0.09;
  }

  /** to the plant under the pointer, right where it is pointed at; over anything else, as deep in the tank as the last one */
  private aimScissors(dt: number, camera: PerspectiveCamera) {
    const { target, cutting } = this;
    if (!this.aim) return void target.set(0, TANK.h * 0.75, TANK.d * 0.15);
    this.look -= dt;
    if (this.look <= 0) {
      const now = this.look < 0 && !!cutting && !cutting.it && cutting.t === REACH;
      this.look = LOOK_EVERY;
      if (!cutting || now) {
        const p = this.tank.items.pickPlant(this.aim, camera);
        this.plant = p?.it ?? null;
        if (p) this.depth.copy(p.point);
        this.ray.setFromCamera(this.aim, camera);
        const { origin: o, direction: d } = this.ray.ray;
        if (p) target.copy(p.point);
        else {
          _n.copy(d).setY(0);
          // (looking straight down there is no such wall: along the ground then)
          if (_n.length() < 0.5) target.copy(d).multiplyScalar((TANK.sand + 0.5 - o.y) / d.y).add(o);
          else target.copy(d).multiplyScalar(_v.copy(this.depth).sub(o).dot(_n) / d.dot(_n)).add(o);
          keepInTank(target, MathUtils.clamp(target.y, 0.2, TANK.h + TANK.head), 0.15);
          target.y = Math.max(target.y, this.ground(target.x, target.z) + 0.12);
        }
        if (cutting) {
          cutting.it = this.plant;
          cutting.at.copy(target);
        }
      }
    }
    if (cutting) target.copy(cutting.at);
  }

  private poseScissors(dt: number, camera: Camera) {
    const { pos, dir, cutting, shears } = this;
    if (cutting) {
      cutting.t -= dt;
      if (cutting.t <= 0 || (cutting.t < REACH - 0.05 && pos.distanceTo(cutting.at) < 0.08)) this.close();
    }
    this.shut -= dt;
    const open = this.shut > 0 ? 0 : this.pressed || cutting || (this.plant && canTrim(this.plant)) ? 1 : AJAR;
    this.open += (open - this.open) * Math.min(1, dt * (open ? 11 : 45));
    this.halves[0].rotation.z = -OPEN * this.open;
    this.halves[1].rotation.z = OPEN * this.open;
    // held from above, the finger rings side by side as you see them, and turned a little so the curve of the blades shows
    this.leanOut(pos, _w);
    dir.lerp(_w, Math.min(1, dt * 9)).normalize();
    _n.subVectors(camera.position, pos).setY(0);
    if (_n.lengthSq() < 0.01) _n.copy(Z);
    _n.normalize().applyAxisAngle(Y, 0.5);
    _n.addScaledVector(dir, -_n.dot(dir)).normalize();
    _s.crossVectors(dir, _n);
    shears.quaternion.setFromRotationMatrix(_m.makeBasis(_s, dir, _n));
    shears.position.copy(pos).sub(_v.copy(BITE).applyQuaternion(shears.quaternion));
  }

  update(dt: number, time: number, camera: Camera) {
    this.moveBits(dt);
    this.clippings.update(dt, time);
    if (!this.root.visible || dt <= 0) return;
    const { pos, target } = this, out = !this.tool, gone = TANK.h + TANK.head + 0.7;
    if (out) {
      target.copy(pos).y = gone + 1;
      // (clear of the light bar on its way up)
      const bar = TANK.round ? null : this.tank.items.lightBarZ();
      if (bar !== null && Math.abs(target.z - bar) < 0.6) target.z = bar + (bar < TANK.d / 2 - 0.9 ? 0.6 : -0.6);
    } else if (this.shown === "sponge") this.aimSponge(camera, dt);
    else if (this.shown === "cut") this.aimScissors(dt, camera as PerspectiveCamera);
    else this.aimVacuum(camera);
    pos.lerp(target, 1 - Math.exp(-dt * (out ? 4 : 14)));
    if (out && pos.y > gone) {
      this.root.visible = false;
      this.shown = null;
      return;
    }
    this.press += ((this.pressed ? 1 : 0) - this.press) * Math.min(1, dt * 14);
    if (this.shown === "sponge") this.poseSponge(time);
    else if (this.shown === "cut") this.poseScissors(dt, camera);
    else this.poseVacuum(dt, time);
  }

  private poseSponge(time: number) {
    const { pad, rod, pos, face, press, dir } = this;
    pad.position.copy(pos);
    // rubbing in small circles, squeezed against the glass
    _w.crossVectors(Y, face).normalize();
    pad.position.addScaledVector(_w, Math.sin(time * 17) * 0.035 * press);
    pad.position.y += Math.cos(time * 17) * 0.03 * press;
    pad.quaternion.copy(this.turn.setFromUnitVectors(Z, face));
    if (face.z < -0.999) pad.quaternion.setFromAxisAngle(Y, Math.PI);
    pad.scale.set(1 + 0.02 * press, 1 + 0.02 * press, 1 - 0.2 * press);
    // the pole leans out through the open top, past the light bar
    const root = rod.position.copy(pad.position).addScaledVector(face, -knuckle(this.wide) * pad.scale.z);
    rod.quaternion.setFromUnitVectors(Y, this.leanOut(root, dir));
  }

  /** the way a handle leans from `root`, out through the open top past the light bar */
  private leanOut(root: Vector3, dir: Vector3) {
    const top = TANK.h + TANK.head, up = Math.max(0.6, top - root.y);
    if (TANK.round) dir.set(MathUtils.clamp(root.x * 0.5, -0.4, 0.4) - root.x, Math.max(0.6, up + 0.1), bowlRim() - 0.35 - root.z);
    else {
      const bar = this.tank.items.lightBarZ() ?? 0, edge = TANK.d / 2 - 0.3;
      const z = root.z > bar - 0.3 ? Math.min(edge, Math.max(bar + 0.36, root.z)) : Math.max(-edge, Math.min(bar - 0.36, root.z));
      dir.set(-Math.sign(root.x) * Math.min(0.14 * up, Math.abs(root.x) * 0.3), up, z - root.z);
    }
    return dir.normalize();
  }

  /** lead the hose out of the top where nothing is in its way: past the light bar, between the frame's crossbars, in from
   *  the rim and what hangs on it. `k`: how much of the way there it goes now (1: at once) */
  private wayOut(k: number) {
    const { pos } = this, r = this.r * 0.42;
    if (TANK.round) return void this.way.lerp(_out.set(MathUtils.clamp(pos.x * 0.3, -0.25, 0.25), bowlRim() - 0.13 - r), k);
    const bar = this.tank.items.lightBarZ(), front = TANK.d / 2 - 0.34 - r, back = -TANK.d / 2 + 0.95;
    let z = MathUtils.clamp(pos.z, back, front);
    if (bar !== null) {
      const fits = (s: number) => (s > 0 ? bar + BAR_CLEAR <= front : bar - BAR_CLEAR >= back);
      if (k === 1 || (pos.z - bar) * this.side < -0.3) this.side = pos.z < bar ? -1 : 1;
      if (!fits(this.side) && fits(-this.side)) this.side *= -1;
      z = this.side > 0 ? Math.max(z, bar + BAR_CLEAR) : Math.min(z, bar - BAR_CLEAR);
    }
    const end = TANK.w / 2 - 0.4 - r;
    let x = MathUtils.clamp(pos.x * 0.85, -end, end);
    for (const at of crossbars()) if (Math.abs(x - at) < CROSS_CLEAR) x = at + (this.way.x < at ? -1 : 1) * CROSS_CLEAR;
    this.way.lerp(_out.set(x, z), k);
  }

  private poseVacuum(dt: number, time: number) {
    const { tube, pos, press, dir, top, len } = this;
    this.wayOut(1 - Math.exp(-dt * 7));
    // pushed into the gravel and lifted, over and over, as you would
    tube.position.copy(pos);
    tube.position.y -= press * (0.1 + 0.035 * Math.sin(time * 9));
    _w.set(-pos.x * 0.12, len, TANK.round ? -pos.z * 0.45 : (this.way.y - pos.z) * 0.35);
    if (TANK.round) _w.x = -pos.x * 0.45;
    dir.lerp(_w.normalize(), Math.min(1, dt * 8)).normalize();
    tube.quaternion.setFromUnitVectors(Y, dir);
    top.copy(dir).multiplyScalar(len).add(tube.position);
    // the hose: up out of the tube, out through the open top and on up, out of the picture, as if you held it from above
    const rim = TANK.h + TANK.head, up = Math.max(rim, top.y + 0.35), x = top.x, { way } = this;
    const path = [top.clone().addScaledVector(dir, -0.16), top.clone().addScaledVector(dir, 0.12)];
    if (TANK.round) {
      // (through the front of the opening, then round the front of the lamp that hangs over it)
      path.push(new Vector3(way.x, up - 0.05, way.y), new Vector3(way.x, up + 0.4, way.y + 0.42), new Vector3(way.x, up + 1, way.y + 0.55));
    } else path.push(new Vector3(MathUtils.lerp(way.x, x, 0.1), up - 0.1, way.y), new Vector3(way.x, up + 0.45, way.y), new Vector3(way.x, up + 1.1, way.y));
    path.push(new Vector3(way.x, up + HOSE_UP, path[path.length - 1].z + 0.1));
    this.hose.lay(path);
  }

  /** dirt on its way up the tube and along the hose */
  private moveBits(dt: number) {
    let any = false;
    const { bits, tube, dir, len } = this;
    this.bit.forEach((b, i) => {
      if (b.t < 1) b.t += dt / RIDE;
      let k = 0;
      if (b.t >= 0 && b.t < 1 && this.shown === "vac") {
        any = true;
        k = b.k;
        if (b.t < 0.12) _v.lerpVectors(b.from, tube.position, b.t / 0.12);
        else if (b.t < 0.5) {
          const u = (b.t - 0.12) / 0.38, wide = this.r * 0.55 * (1 - u * u * 0.8);
          _v.copy(dir).multiplyScalar(u * len).add(tube.position);
          _v.x += Math.cos(b.off + u * 9) * wide;
          _v.z += Math.sin(b.off + u * 9) * wide;
        } else {
          this.hose.curve.getPoint(Math.min(1, (b.t - 0.5) / 0.5), _v);
          k *= this.hose.shows(_v.y);
        }
      }
      bits.setMatrixAt(i, _m.compose(_v, _q.setFromAxisAngle(Y, b.off + b.t * 12), _s.set(k, k * 0.8, k * 1.5)));
    });
    bits.visible = any;
    bits.instanceMatrix.needsUpdate = true;
  }
}
const _c = new Color(), _mid = new Vector2(), _out = new Vector2();
