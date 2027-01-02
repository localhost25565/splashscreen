// Saltwater grazers and pickers: they swim up to something, stop with the snout right at it and take small bites.
// The tangs graze Caulerpa and algae between their laps; the longnose butterflyfish, the Moorish idol and the angelfish
// pick tiny animals out of the live rock, going by the rock's real shape, tipped forward to reach the low places.
import type { Doing } from "../doing";
import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { TANK, catalogById } from "#config";
import { Fish } from "#entities/pets/fish";
import type { Obstacle, PetWorld } from "#entities/pets/world";

const _rock = new Vector3();
const _at = new Vector3();
const _way = new Vector3();
const _p = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _up = new Vector3(0, 1, 0);
const _origin = new Vector3();

/** A fish that feeds at a spot: it swims up, holds still there facing it, and pecks. */
abstract class Pecker extends Fish {
  /** what it bites at, and where its middle stands and how far it tips nose down (radians) to reach it */
  private readonly spot = new Vector3();
  protected readonly post = new Vector3();
  private dip = 0;
  /** seconds left to get there, then seconds left at it */
  private goT = 0;
  protected atT = 0;
  /** it glides the last bit to the spot now, level and facing it, on its side fins / it stands at it now */
  protected near = false;
  private held = false;
  private going = false;
  private peckT = 0;
  private lunge = 0;

  /** a bite taken at `spot` */
  protected bit(_w: PetWorld, _spot: Vector3) {}

  /** how far the middle stands back from what it bites at, tipped by `dip` */
  private back(dip: number) {
    return (this.model.noseZ + 0.03 * this.model.length) * Math.cos(dip) + (this.model.mouthY ?? 0) * Math.sin(dip);
  }
  /**
   * Take up a spot to bite at, facing along (dx, dz) (a unit vector). False when it can't stand there: the glass is too
   * close behind it, another fish is feeding there, or it would have to stand on its head.
   */
  protected settle(w: PetWorld, spot: Vector3, dx: number, dz: number, secs: number): boolean {
    const m = this.model, mouth = m.mouthY ?? 0;
    let dip = 0.06 + Math.random() * 0.2;
    for (let i = 0; i < 2; i++) {
      const b = this.back(dip);
      _at.set(spot.x - dx * b, 0, spot.z - dz * b);
      _p.copy(_at);
      this.clearOfGlass(_p, spot.y);
      if (Math.hypot(_p.x - _at.x, _p.z - _at.z) > 0.03) return false;
      // its fins stay clear of the floor: from there it has to tip down to reach a low spot
      const low = this.ground(w, _at.x, _at.z) + Math.max(0.2 * this.room, m.down * 0.9);
      _at.y = Math.max(low, spot.y - mouth * Math.cos(dip) + m.noseZ * Math.sin(dip));
      dip = Math.max(dip, Math.asin(MathUtils.clamp((_at.y + mouth - spot.y) / m.noseZ, -0.2, 1)));
      if (dip > 0.85) return false;
    }
    if (_at.y > TANK.level - m.up - 0.1 * this.room) return false;
    for (const o of w.obstacles) if (!o.rock && (_at.x - o.x) ** 2 + (_at.z - o.z) ** 2 < (o.r + this.radius * 0.5) ** 2 && _at.y < o.base + o.h) return false;
    for (const o of w.fish) if (o !== this && !o.dead && o instanceof Pecker && o.atT > 0 && o.post.distanceTo(_at) < 0.55 * (o.model.radius + m.radius)) return false;
    this.spot.copy(spot);
    this.post.copy(_at);
    this.dip = dip;
    this.goT = 5 + 2 * m.length + (this.pos.distanceTo(_at) * 1.6) / this.def.speed; // (a big fish takes a while to come round)
    this.atT = secs;
    this.peckT = 0.3 + Math.random() * 0.4;
    this.near = this.held = false;
    return true;
  }

  /** Go to the spot and bite at it. False once it is done with it, or can't get there. */
  protected peck(w: PetWorld, dt: number): boolean {
    const p = this.pos, d = p.distanceTo(this.post);
    this.going = true;
    if (!this.held) {
      this.goT -= dt;
      if (this.goT <= 0) { this.atT = 0; return false; }
    }
    if (!this.near) {
      // it comes in from behind its post, so it is facing about the right way by the time it gets there
      const reach = 0.5 * this.model.length;
      _way.subVectors(this.spot, this.post).setY(0).normalize();
      this.target.copy(this.post).addScaledVector(_way, -reach);
      this.target.y += 0.2 * this.room;
      this.clearOfGlass(this.target, this.post.y);
      this.near = d < reach || p.distanceTo(this.target) < reach * 0.6;
      this.paceMul = 0.8;
      return true;
    }
    this.target.copy(this.post);
    this.paceMul = 0;
    this.vel.multiplyScalar(1 - Math.min(1, dt * 5));
    const step = Math.min(d * 2.2, 0.35 * this.def.speed + 0.1) * dt;
    if (d > 1e-4) p.addScaledVector(_way.subVectors(this.post, p), step / d);
    this.held ||= d < 0.05;
    _way.subVectors(this.spot, p).setY(0);
    _q.setFromRotationMatrix(_m.lookAt(_way, _origin, _up));
    this.model.root.quaternion.slerp(_q, Math.min(1, dt * 2.5, (1.6 * dt) / Math.max(1e-3, this.model.root.quaternion.angleTo(_q))));
    if (!this.held) return true;
    this.atT -= dt;
    this.peckT -= dt;
    if (this.peckT <= 0 && this.model.root.quaternion.angleTo(_q) < 0.25) {
      // a couple of quick bites, then a look for the next one
      this.peckT = Math.random() < 0.7 ? 0.45 + Math.random() * 0.4 : 1.1 + Math.random() * 0.8;
      this.lunge = 1;
      this.bit(w, this.spot);
      this.snap();
    }
    return this.atT > 0;
  }

  /** standing at it: the fins hold it in place */
  protected override stroke(_dt: number) {
    const still = this.going && this.near;
    this.near &&= this.going; // (called away, to food say: it starts over)
    this.held &&= this.going;
    this.going = false;
    return still ? 0.02 : 1;
  }
  /** the last bit goes right up to the rock or the plant, past where a swimming fish turns away */
  override avoid(w: PetWorld, desired: Vector3, speed: number) {
    if (this.near && !this.playerControlled) return;
    super.avoid(w, desired, speed);
    if (this.feeding || this.rush) return;
    // these tall, flat fish keep level: they climb and dive on a slant, never straight up or down
    const most = 0.55 * Math.hypot(desired.x, desired.z) + 0.05;
    desired.y = MathUtils.clamp(desired.y, -most, most);
  }
  override integrate(w: PetWorld) {
    super.integrate(w);
    if (this.playerControlled) return;
    // (nor do they point straight up or down while they hang nearly still)
    const q = this.model.root.quaternion, most = this.feeding ? 0.7 : 0.45;
    _way.set(0, 0, 1).applyQuaternion(q);
    if (Math.abs(_way.y) <= most) return;
    const k = Math.sqrt(1 - most * most) / (Math.hypot(_way.x, _way.z) || 1);
    q.setFromRotationMatrix(_m.lookAt(_way.set(_way.x * k, Math.sign(_way.y) * most, _way.z * k), _origin, _up));
  }

  protected override pose(dt: number) {
    const b = this.model.body, there = this.near && !this.playerControlled;
    b.rotation.x = MathUtils.damp(b.rotation.x, there ? this.dip : 0, there ? 3.5 : 5, dt);
    // a peck: a short dart forward and back
    this.lunge = Math.max(0, this.lunge - dt / 0.32);
    const out = Math.sin(this.lunge * this.lunge * Math.PI) * 0.045 * (this.held ? 1 : 0);
    b.position.set(0, -Math.sin(b.rotation.x) * out, Math.cos(b.rotation.x) * out);
  }
}

/** Grazes on the plants between its laps, and pulls one loose now and then. */
export class BlueTang extends Pecker {
  /** its snout, not its middle, is what reaches the plant */
  override get bite() {
    return _p.set(0, this.model.mouthY ?? 0, this.model.noseZ).applyQuaternion(this.model.root.quaternion).add(this.pos);
  }
  protected override interrupt() {
    this.nibT = 0;
  }
  protected override bit(w: PetWorld) {
    w.nibblePlant(this, false);
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
    if (this.nibT > 0) {
      this.nibT = this.peck(w, dt) ? this.atT : 0;
      if (this.nibT <= 0) this.nibCool = 25 + Math.random() * 30;
      return true;
    }
    if (this.nibCool > 0 || this.hunger >= 80 || Math.random() >= dt * 0.15 || !w.nearestPlant(this.pos, _rock)) return false;
    // from the side it is on if there is room for it there, else from the nearest side with room
    const from = Math.atan2(_rock.z - this.pos.z, _rock.x - this.pos.x);
    for (let i = 0; i < 12; i++) {
      const a = from + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5;
      _way.set(_rock.x + (Math.random() - 0.5) * 0.3, _rock.y - Math.random() * 0.25, _rock.z + (Math.random() - 0.5) * 0.3);
      if (!this.settle(w, _way, Math.cos(a), Math.sin(a), 5)) continue;
      this.nibT = 5;
      return true;
    }
    this.nibCool = 5;
    return false;
  }
}

/** The longnose butterflyfish, the Moorish idol and the angelfish: they work their way round the live rock. */
export class Butterflyfish extends Pecker {
  private pickT = 0;
  private pickCool = 5 + Math.random() * 10;

  protected override get habit(): Doing | null {
    return this.pickT > 0 ? "pick" : null;
  }
  protected override cool(dt: number) {
    this.pickCool -= dt;
  }
  protected override interrupt() {
    this.pickT = this.atT = 0;
  }
  /** (it goes by the rock's real shape) */
  protected override ground(w: PetWorld, x: number, z: number) {
    return w.standAt(x, z);
  }
  protected override ignores(o: Obstacle) {
    return this.near && !!o.rock;
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
    if (this.pickT > 0) {
      this.pickT -= dt;
      // done here: on to the next crevice, while there is time (it finishes the one it is at)
      const busy = (this.atT > 0 && this.peck(w, dt)) || (this.pickT > 0 && this.crevice(w));
      this.pickT = busy ? Math.max(this.pickT, 0.01) : 0;
      if (!busy) this.pickCool = 12 + Math.random() * 14;
      return true;
    }
    if (this.pickCool > 0) return false;
    this.pickCool = 4;
    if (!this.crevice(w)) return false;
    this.pickT = 14 + Math.random() * 10;
    return true;
  }

  /** A place on the side of the nearest live rock that it can reach with its snout, its body clear of the stone. */
  private crevice(w: PetWorld): boolean {
    if (!w.nearestReef(this.pos, _rock, "rock")) return false;
    const r = catalogById("liverock").radius ?? 0.7, x = _rock.x, z = _rock.z - r, m = this.model;
    const from = Math.atan2(this.pos.z - z, this.pos.x - x);
    for (let i = 0; i < 20; i++) {
      // not far round the rock from where it is, unless there is no room there
      const a = from + (Math.random() - 0.5) * (1.2 + i * 0.3), dx = Math.cos(a), dz = Math.sin(a);
      const top = (d: number) => w.standAt(x + dx * d, z + dz * d);
      const foot = top(r * 1.9);
      let peak = foot;
      for (let d = 0; d < r * 1.5; d += 0.1) peak = Math.max(peak, top(d));
      if (peak < foot + 0.2) continue;
      const y = foot + (peak - foot) * (0.3 + Math.random() * 0.65);
      let d = r * 1.8;
      while (d > 0 && top(d) < y) d -= 0.03;
      _way.set(x + dx * d, y, z + dz * d);
      if (d <= 0 || !this.settle(w, _way, -dx, -dz, 1.8 + Math.random() * 2.6)) continue;
      const rise = (this.post.y - (m.mouthY ?? 0) - y) / m.noseZ;
      let clear = true;
      for (let k = 0.3; k < 1.5 && clear; k += 0.2) clear = top(d + k * m.noseZ) < y + rise * k * m.noseZ - m.down * 0.75 * Math.min(1, k * 1.3) ** 2 + 0.06;
      if (clear) return true;
    }
    this.atT = 0;
    return false;
  }
}
