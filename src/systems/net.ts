// The Net tool: a 3D aquarium net that follows the finger (or mouse), scoops duckweed off the surface into its bag, and
// is emptied by lifting it out of the water. The model is models/gear/net.ts.
import { Camera, CircleGeometry, Color, DoubleSide, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Plane, Quaternion, Raycaster, Scene, SphereGeometry, Vector2, Vector3 } from "three";
import { TANK, bowlRadius, bowlRim, keepInTank } from "#config";
import { NetModel, RIM_RATIO, bagLine, bagWidth, rimPoint } from "#models/gear/net";
import { floorHeight, surfaceWave } from "#scene/stage";
import type { Tank } from "#game/tank";

/** full rafts' worth of duckweed the bag holds before it has to be emptied */
const CAPACITY = 1.5;
/** how much of a raft comes off per unit the net is swept through it */
const SCOOP = 0.45;
/** how far in front of the middle the net clears the light bar */
const LAMP_CLEAR = 0.62;
const LEAVES = 130, DROPS = 18;

export interface NetEvents {
  /** the net was lifted out and emptied: how many full rafts' worth it held */
  emptied(amount: number, at: Vector3): void;
  /** a raft was scooped up completely */
  cleared(): void;
  /** the bag just became full */
  full(): void;
  scooping(): void;
  /** the rim went into the water */
  dipped(): void;
}

const _m = new Matrix4(), _q = new Quaternion(), _q2 = new Quaternion(), _s = new Vector3(), _v = new Vector3(), _w = new Vector3();
const Y = new Vector3(0, 1, 0);

export class NetSystem {
  private model: NetModel | null = null;
  private builtFor = "";
  private out = false;
  /** where the pointer is (screen, -1..1); null until it first moves */
  private aim: Vector2 | null = null;
  private readonly pos = new Vector3();
  private readonly vel = new Vector3();
  private readonly target = new Vector3();
  /** the bag's tip in the world, and how fast it swings */
  private readonly tip = new Vector3();
  private readonly tipVel = new Vector3();
  private readonly localTip = new Vector3();
  private readonly dir = new Vector3(0, 1, 0);
  private yaw = 0;
  /** duckweed in the bag (full rafts' worth), and what the leaves show (eases to it) */
  private load = 0;
  private shown = 0;
  private wasFull = false;
  private wet = false;
  private dripT = 0;
  private ringT = 0;
  private spookT = 0;
  private scoopT = 0;
  private readonly ray = new Raycaster();
  private readonly plane = new Plane(new Vector3(0, 0, 1), 0);
  private readonly leaves: InstancedMesh;
  private readonly seeds: { t: number; a: number; r: number; s: number; q: Quaternion }[] = [];
  private readonly drops: InstancedMesh;
  private readonly drop = Array.from({ length: DROPS }, () => ({ p: new Vector3(), v: 0, on: false }));

  constructor(private readonly tank: Tank, private readonly scene: Scene, private readonly on: NetEvents) {
    this.leaves = new InstancedMesh(new CircleGeometry(1, 7), new MeshStandardMaterial({ side: DoubleSide, roughness: 0.8 }), LEAVES);
    const c = new Color();
    for (let i = 0; i < LEAVES; i++) {
      // the first ones in lie at the tip; the pile grows toward the rim
      const q = new Quaternion().setFromAxisAngle(_v.randomDirection(), Math.random() * Math.PI * 2);
      this.seeds.push({ t: 0.96 - 0.5 * (i / LEAVES) * (0.7 + Math.random() * 0.3), a: Math.random() * Math.PI * 2, r: 0.93 * Math.sqrt(Math.random()), s: 0.038 + Math.random() * 0.03, q });
      this.leaves.setColorAt(i, c.setHex(0x4aa832).lerp(_c.setHex(0x9be04a), Math.random()));
    }
    this.drops = new InstancedMesh(new SphereGeometry(0.028, 8, 6), new MeshBasicMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.8 }), DROPS);
    for (const m of [this.leaves, this.drops] as Mesh[]) {
      m.frustumCulled = false;
      m.visible = false;
      scene.add(m);
    }
  }

  /** the net is in the player's hand, or still on its way out of the tank */
  get showing() {
    return this.out || !!this.model?.root.visible;
  }

  /** take the net out, or put it away (it lifts out of the tank, which empties it) */
  use(on: boolean) {
    if (on === this.out) return;
    this.out = on;
    this.aim = null;
    if (!on) return;
    this.build();
    if (!this.model!.root.visible) {
      this.pos.set(0, TANK.h + TANK.head + 2.6, TANK.round ? 2.8 : 0.7); // in from the front, clear of the lamp
      this.vel.set(0, 0, 0);
      this.tip.copy(this.pos).y -= this.model!.r * 1.5;
      this.tipVel.set(0, 0, 0);
      this.wet = false;
      this.dripT = 0;
    }
    this.model!.root.visible = true;
  }

  /** the scene was rebuilt (another tank or size): drop everything at once */
  reset() {
    this.out = false;
    this.load = this.shown = 0;
    this.wasFull = this.wet = false;
    if (this.model) this.model.root.visible = false;
    this.leaves.visible = this.drops.visible = false;
    for (const d of this.drop) d.on = false;
  }

  /** follow the pointer at (x, y), in screen coordinates from -1 to 1 */
  pointTo(ndc: Vector2) {
    (this.aim ??= new Vector2()).copy(ndc);
  }

  private build() {
    const key = `${TANK.w}/${TANK.h}`;
    if (key === this.builtFor) return;
    this.model?.dispose();
    // the bowl's opening is narrow: a smaller net
    this.model = new NetModel(TANK.round ? 0.38 : 0.52, TANK.h + 2.2);
    this.model.root.visible = false;
    this.scene.add(this.model.root);
    this.builtFor = key;
  }

  private aimTarget(camera: Camera) {
    const { target, pos } = this;
    const r = this.model!.r, rh = r * RIM_RATIO;
    if (!this.out) {
      target.set(pos.x * 0.9, TANK.h + TANK.head + 3.4, TANK.round ? 3.6 : LAMP_CLEAR);
      return this.clearLamp();
    }
    target.set(0, TANK.h, 0.2);
    if (this.aim) {
      this.ray.setFromCamera(this.aim, camera);
      this.plane.constant = -pos.z;
      if (this.ray.ray.intersectPlane(this.plane, _v)) target.set(_v.x, _v.y, 0.2);
    }
    // near the surface it drifts to the depth of the raft it is over, so there is no aiming front to back
    if (Math.abs(target.y - TANK.h) < 0.8) {
      let bd = 1.5;
      for (const it of this.tank.items.floaters()) {
        const d = Math.abs(it.x - target.x);
        if (d < bd) { bd = d; target.z = it.z; }
      }
    } else if (this.aim) target.z = MathUtils.lerp(pos.z, 0.2, 0.3);
    // (the bowl's lamp hangs over its opening: lifted just far enough to empty it)
    target.y = Math.min(target.y, TANK.h + (TANK.round ? 0.55 : TANK.head + 1));
    // inside the glass (above the bowl's rim, over its opening)
    if (TANK.round) {
      const y = Math.min(target.y, TANK.h + TANK.head);
      keepInTank(target, y, r + 0.14);
    } else {
      target.x = MathUtils.clamp(target.x, -TANK.w / 2 + r + 0.1, TANK.w / 2 - r - 0.1);
      target.z = MathUtils.clamp(target.z, -TANK.d / 2 + r + 0.35, TANK.d / 2 - r - 0.15);
    }
    // and clear of the gravel and the decor on it
    let floor = floorHeight(target.x, target.z);
    const ground = floor;
    for (const o of this.tank.items.obstacles) {
      if (o.h < TANK.h - 0.8 && Math.hypot(o.x - target.x, o.z - target.z) < o.r + r) floor = Math.max(floor, ground + o.h);
    }
    target.y = Math.max(target.y, floor + rh + 0.45);
    this.clearLamp();
  }

  /** the light bar hangs over the middle of a box tank: the net goes up and down in front of it, never through it */
  private clearLamp() {
    if (TANK.round) return;
    const { target, pos } = this, low = TANK.h + 0.2;
    if (target.y > low) {
      target.z = LAMP_CLEAR;
      if (pos.y <= low + 0.05 && pos.z < LAMP_CLEAR - 0.12) target.y = low;
    } else if (pos.y > low + 0.1) target.z = LAMP_CLEAR;
  }

  update(dt: number, time: number, camera: Camera) {
    this.updateDrops(dt);
    const model = this.model;
    if (!model?.root.visible || dt <= 0) return;
    const { pos, vel, tip, tipVel, dir } = this;
    const r = model.r, rh = r * RIM_RATIO;
    this.aimTarget(camera);

    // the hand: quick but soft
    _v.copy(pos);
    pos.lerp(this.target, 1 - Math.exp(-dt * (this.out ? 9 : 3.2)));
    if (this.out && TANK.round) keepInTank(pos, Math.min(Math.max(pos.y, 0.3), TANK.h + TANK.head), r + 0.1);
    _w.copy(pos).sub(_v);
    const moved = _w.length();
    vel.lerp(_w.divideScalar(dt), Math.min(1, dt * 12));
    if (!this.out && pos.y > TANK.h + TANK.head + 2.9) {
      this.empty();
      model.root.visible = this.leaves.visible = false;
      this.shown = 0;
      return;
    }

    // the handle leans out of the tank: past the front (or back) of the lamp, or through the bowl's opening
    if (TANK.round) {
      // through the front of the opening, so it also passes in front of the lamp over it
      _w.set(MathUtils.clamp(pos.x * 0.5 + 0.1, -0.4, 0.4), TANK.h + TANK.head + 0.1, bowlRim() - 0.35).sub(pos);
      _w.y = Math.max(0.9, _w.y);
    } else {
      const up = Math.max(0.5, TANK.h + 0.66 - pos.y);
      const past = pos.z > -0.3 ? Math.max(0.36, pos.z + 0.12 * up) : Math.min(-0.36, pos.z);
      _w.set(0.3 * up * (pos.x > TANK.w / 2 - 1.4 ? -1 : 1), up, past - pos.z);
    }
    dir.lerp(_w.normalize(), Math.min(1, dt * 7)).normalize();
    // sweeping sideways turns the opening into the movement
    this.yaw += (MathUtils.clamp(vel.x * 0.4, -1.15, 1.15) + 0.3 * Math.exp(-Math.abs(vel.x)) - this.yaw) * Math.min(1, dt * 6);
    model.root.position.copy(pos);
    model.root.position.y += Math.sin(time * 1.7) * 0.02;
    model.root.quaternion.setFromUnitVectors(Y, dir).multiply(_q.setFromAxisAngle(Y, this.yaw));

    // the bag: its tip hangs back and down from the rim, and swings after it through the water
    const inWater = pos.y < TANK.h;
    const len = r * 1.75;
    _w.set(0, 0, -1).applyQuaternion(model.root.quaternion).multiplyScalar(inWater ? 0.8 : 0.35);
    _w.y -= (inWater ? 0.5 : 1) + this.load * 0.25;
    _w.addScaledVector(vel, inWater ? -0.35 : -0.12).normalize().multiplyScalar(len).add(pos);
    // (small steps: a slow frame must not make the spring overshoot)
    const steps = Math.ceil(dt / 0.012), h = dt / steps, stiff = inWater ? 60 : 110, damp = inWater ? 11 : 9;
    for (let i = 0; i < steps; i++) {
      tipVel.addScaledVector(_v.copy(_w).sub(tip).multiplyScalar(stiff).addScaledVector(tipVel, -damp), h);
      tip.addScaledVector(tipVel, h);
    }
    const lt = this.localTip.copy(tip).sub(pos).applyQuaternion(_q.copy(model.root.quaternion).invert());
    lt.z = Math.min(lt.z, -0.3 * len); // it never turns inside out through the rim
    lt.clampLength(0.6 * len, 1.12 * len);
    // the cloth stays in the bowl's glass
    if (TANK.round) {
      _v.copy(lt).applyQuaternion(model.root.quaternion).add(pos);
      if (_v.y < TANK.h) {
        const room = bowlRadius(Math.max(0.3, _v.y)) - r * 0.45, d = Math.hypot(_v.x, _v.z);
        if (d > room) {
          _v.x *= room / d;
          _v.z *= room / d;
          lt.copy(_v).sub(pos).applyQuaternion(_q);
        }
      }
    }
    model.shapeBag(lt);

    this.surface(dt, moved, rh);
    if (inWater) this.scoop(dt, moved, r, rh);
    this.placeLeaves(dt);

    // fish keep clear of a net on the move
    this.spookT -= dt;
    if (inWater && this.spookT <= 0 && vel.length() > 1.2) {
      this.spookT = 0.5;
      for (const f of this.tank.fish) f.tapGlass(pos, 1.3);
      this.tank.bubbles.emit(pos.x, pos.y, pos.z, 0.025, 0.3, 0.5);
    }
  }

  /** going in and out of the water: rings, drips, and emptying the bag once the whole rim is clear */
  private surface(dt: number, moved: number, rh: number) {
    const { pos, tank } = this;
    const over = pos.y - TANK.h;
    if (!this.wet && over < rh * 0.6) {
      this.wet = true;
      tank.ripples.emit(pos.x, pos.z, 0.8, 0.8);
      this.on.dipped();
    } else if (this.wet && over > rh + 0.12) {
      this.wet = false;
      this.dripT = 1.6;
      tank.ripples.emit(pos.x, pos.z, 0.7, 0.6);
      this.empty();
    }
    this.ringT -= dt;
    if (Math.abs(over) < rh && moved > 0.4 * dt && this.ringT <= 0) {
      this.ringT = 0.16;
      tank.ripples.emit(pos.x, pos.z, 0.45, 0.4);
    }
    if (!this.wet && this.dripT > 0) {
      const before = this.dripT;
      this.dripT -= dt;
      // drips come thick at first, then thin out
      const gap = 0.05 + 0.16 * (1.6 - before) / 1.6;
      if (Math.floor(before / gap) !== Math.floor(this.dripT / gap)) {
        const d = this.drop.find((x) => !x.on);
        if (d) {
          d.on = true;
          d.v = 0;
          d.p.copy(this.localTip).applyQuaternion(this.model!.root.quaternion).add(pos);
          d.p.x += (Math.random() - 0.5) * 0.25;
          d.p.z += (Math.random() - 0.5) * 0.25;
        }
      }
    }
  }

  private empty() {
    if (this.load <= 0) return;
    this.on.emptied(this.load, this.pos);
    this.load = 0;
    this.wasFull = false;
  }

  /** the rim breaking the surface over a raft sweeps leaves into the bag */
  private scoop(dt: number, moved: number, r: number, rh: number) {
    const { pos, tank } = this;
    this.scoopT -= dt;
    if (pos.y + rh < TANK.h || pos.y - rh > TANK.h || moved < 0.15 * dt) return;
    for (const it of [...tank.items.floaters()]) {
      const size = it.size ?? 1;
      if (Math.hypot(it.x - pos.x, it.z - pos.z) > r + 0.5 * size) continue;
      const room = CAPACITY - this.load;
      if (room <= 0) {
        if (!this.wasFull) this.on.full();
        this.wasFull = true;
        return;
      }
      const by = Math.min(moved * SCOOP, 0.2, room);
      const gone = tank.items.shrinkRaft(it, by);
      this.load = Math.min(CAPACITY, this.load + (gone ? size : by)); // the last scrap comes along whole
      if (gone) this.on.cleared();
      if (this.scoopT <= 0) {
        this.scoopT = 0.22;
        this.on.scooping();
      }
    }
  }

  private placeLeaves(dt: number) {
    const { leaves, model } = this;
    this.shown += (this.load - this.shown) * Math.min(1, dt * (this.load < this.shown ? 5 : 10));
    const n = (this.shown / CAPACITY) * LEAVES;
    leaves.visible = n > 0.05;
    if (!leaves.visible) return;
    leaves.count = Math.min(LEAVES, Math.ceil(n));
    const root = model!.root;
    for (let i = 0; i < leaves.count; i++) {
      const s = this.seeds[i];
      const w = bagWidth(s.t) * s.r;
      rimPoint(s.a, model!.r, _w).multiplyScalar(w);
      bagLine(this.localTip, s.t, _v).add(_w).applyQuaternion(root.quaternion).add(root.position);
      const k = s.s * Math.min(1, n - i);
      leaves.setMatrixAt(i, _m.compose(_v, _q2.copy(root.quaternion).multiply(s.q), _s.set(k, k, k)));
    }
    leaves.instanceMatrix.needsUpdate = true;
  }

  private updateDrops(dt: number) {
    let any = false;
    this.drop.forEach((d, i) => {
      if (d.on) {
        d.v += 14 * dt;
        d.p.y -= d.v * dt;
        if (d.p.y <= TANK.h + surfaceWave(d.p.x, d.p.z, 0).h) {
          d.on = false;
          this.tank.ripples.emit(d.p.x, d.p.z, 0.22, 0.4);
        }
      }
      any ||= d.on;
      const k = d.on ? 1 : 0;
      this.drops.setMatrixAt(i, _m.makeScale(k, k * 1.3, k).setPosition(d.p));
    });
    this.drops.visible = any;
    this.drops.instanceMatrix.needsUpdate = true;
  }
}
const _c = new Color();
