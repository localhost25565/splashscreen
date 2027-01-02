// Pet: what every animal in the tank has in common, whatever it is. Stats (hunger, happiness, health, sickness,
// death), saving, its 3D model, and the basic swimming physics (shrimp use it for their hops too).
//
// Kinds of pet extend this: Fish (free swimmers, fish.ts) and Critter (crawlers on gravel and glass, critter.ts),
// and species with their own habits extend those (species/). Always make pets with createPet() (index.ts), never
// with `new`: it picks the right class and places the pet once every subclass field exists.
import { deepSpot, draft, keepWet, wet } from "#scene/water";
import { floorHeight } from "#scene/ground";
import type { Doing } from "./doing";
import { Box3, Color, Group, MathUtils, Matrix4, Object3D, Quaternion, Vector3 } from "three";
import { SPECIES, TANK, type Sex, type SpeciesDef, fryShade, lookAtAge, normalizeVariant, keepInTank, pastGlass, sexOf } from "#config";
import { buildFish, releaseFish, type FishModel, type FishUniforms } from "#models/fish";
import type { FishSave } from "#save";
import { FINS } from "#config/visibleLife";
import { hollowCollide, inDoorway, inRoom, isUnder, type Obstacle, type PetWorld } from "./world";

/** seconds a change of look (a young guppy growing up) takes to fade from the old model to the new one */
const FADE_SECS = 2.5;
/** the swim and mood uniforms the fading old look copies from the new one */
const FADE_UNIFORMS: Exclude<keyof FishUniforms, "uGaze">[] = ["uPhase", "uAmp", "uPec", "uBend", "uHead", "uClamp", "uFlare", "uFry", "uTorn", "uRegrown", "uIll", "uGape", "uBreath"];

/** What is left behind when a pet dies: a body that floats up (fish), an empty shell (snails), or nothing (shrimp). */
export type Remains = "corpse" | "shell" | "dissolve";

// scratch objects (shared, never allocated in the loop)
const _past = { x: 0, z: 0 };
const _tmp = new Vector3();
const _box = new Box3();
const _m = new Matrix4();
const _q = new Quaternion();
const _up = new Vector3(0, 1, 0);
const _origin = new Vector3();
const _look = new Vector3();
const _door = new Vector3();
const _from = new Vector3();
const _deadTint = new Color(0.55, 0.57, 0.62);

export abstract class Pet {
  readonly id: number;
  readonly def: SpeciesDef;
  readonly variant: string;
  /** seconds left of growing twice as fast, from eating fry food (baby brine shrimp); not saved */
  fedFry = 0;
  /** still growing: eats fry food (baby brine shrimp) */
  get young() {
    return this.grow < 1;
  }
  /** in the tank's Breeder Box: kept inside it, and nothing outside can get at it (saved as `box`) */
  boxed = false;
  /** pattern seed: makes each koi betta one of a kind */
  readonly seed: number;
  /** babies are small: 0.2 .. 1 of full size (guppy fry start smallest, baby shrimp & snails at 0.4) */
  grow = 1;
  /** hatched in the player's tank, not bought */
  bred = false;
  /** epoch ms it came to the player (missing for pets saved before this was kept) */
  since?: number;
  /** male or female, for species that pair up to breed (guppies); null for the rest */
  readonly sex: Sex | null;
  /** pregnant (livebearers): how far along, 0..1, and the father's look (the fry take after both) */
  brood: { t: number; sire: string } | null = null;
  /** seconds a livebearer mother still rests after a brood before she can carry another (or an egg layer after spawning) */
  broodRest = 0;
  /** spawning: seconds left at `spawnSpot`, where the pair lays its eggs side by side */
  spawnT = 0;
  readonly spawnSpot = new Vector3();
  /** guarding a clutch of eggs (set by the game while it lasts): the spot, and the mate it lets near */
  guardSpot: Vector3 | null = null;
  guardMate = -1;
  /** the old look fading out while the new one fades in (a young male getting his colors and tail) */
  private fading: { old: FishModel; parts: Object3D[]; t: number } | null = null;
  /** the model's full-grown size, which `grow` scales down for babies */
  private base: { scale: number } & Pick<FishModel, "length" | "total" | "noseZ" | "radius" | "up" | "down" | "girth" | "mouthY" | "trail">;
  name: string;
  model: FishModel;
  hunger: number;
  happiness: number;
  health: number;
  readonly pos: Vector3;
  readonly vel = new Vector3();
  readonly target = new Vector3();
  playerControlled = false;
  wanderTimer = 0;
  phase = Math.random() * 10;
  protected lastYaw = 0;
  protected bank = 0;
  /** smoothed body bend into a turn (shader C-curve) */
  protected bend = 0;
  /** the head turns first (headBend); the tail follows on a loose spring and swings a little past */
  private headBend = 0;
  private bendVel = 0;
  /** a long fish's fold: which way it is turning (-1 .. 1) and where it faced last */
  private foldSide = 1;
  private facing = 0;
  protected beatT = 0;
  protected beatSeed = Math.random();
  /** pending digestion timers (seconds until waste drops) */
  digest: number[] = [];
  /** current fraction of cruising speed due to environment */
  vigor = 1;
  sick = false;
  /** died of neglect: floats belly-up until removed */
  dead = false;
  /** seconds spent at zero health (death only comes after a long, warned stretch) */
  critical = 0;
  warned = false;
  deadFor = 0;
  /** dead, and lying in the net (systems/net.ts moves it) */
  netted = false;
  /** seconds of medicine left (sick fish only heal while treated) */
  treated = 0;
  /** 0..1 how well the tank suits this species (set by the game each frame) */
  need = 1;
  /** why the pet is unhappy right now, if it is */
  note: string | null = null;
  /** settled at its night-time resting spot this frame (set by think) */
  sleeping = false;
  /** 0..1 eased sleepiness: drives the sleep pose (still fins, faded colors) */
  sleep = 0;
  /** 0..1 how much of its fins is missing, and how far in the new growth is still colorless (never less than `torn`) */
  torn = 0;
  regrown = 0;
  /** 0..1 eased: how plainly illness shows on its body */
  private ill = 0;
  /** 0..1 eased low happiness: drives the washed-out stress colors */
  stress = 0;
  /** hungry and asking for food at the top front of the tank */
  begging = false;
  private deadQ = new Quaternion();
  private paleTint = new Color(1, 1, 1);

  constructor(s: FishSave) {
    this.id = s.id;
    this.def = SPECIES[s.species];
    this.variant = normalizeVariant(s.species, s.variant);
    this.name = s.name;
    this.hunger = s.hunger;
    this.happiness = s.happiness;
    this.health = s.health;
    this.seed = s.seed ?? s.id; // fish saved before seeds existed keep their id-based look
    this.grow = s.grow ?? 1;
    this.bred = !!s.bred;
    this.since = s.since;
    this.sex = sexOf(s.species, this.variant, s.seed ?? s.id);
    this.brood = s.brood && !s.dead ? { ...s.brood } : null;
    this.broodRest = s.rest ?? 0;
    this.boxed = !!s.box;
    this.sick = !!s.sick && !s.dead;
    this.torn = s.torn ?? 0;
    this.regrown = Math.max(this.torn, s.regrown ?? 0);
    this.ill = this.symptoms;
    this.critical = s.health <= 0 && !s.dead ? Math.max(0, s.critical ?? 0) : 0;
    this.model = buildFish(s.species, this.lookNow, this.seed);
    this.pos = this.model.root.position;
    this.pos.set(s.x, s.y, s.z);
    const m = this.model;
    this.base = { scale: m.root.scale.x, length: m.length, total: m.total, noseZ: m.noseZ, radius: m.radius, up: m.up, down: m.down, girth: m.girth, mouthY: m.mouthY, trail: m.trail };
  }

  /** what is held still while it is for sale on the Market (systems/listed.ts), or null */
  private kept: { hunger: number; happiness: number; health: number; torn: number; regrown: number } | null = null;
  /** it is for sale on the Market: a buyer gets it just as it is, so it can't get sick, die, be eaten, breed or leave */
  get listed() {
    return !!this.kept;
  }
  lock(on: boolean) {
    if (on === this.listed) return;
    const { hunger, happiness, health, torn, regrown } = this;
    this.kept = on ? { hunger, happiness, health, torn, regrown } : null;
  }
  /** the end of a frame: whatever the frame did to a listed pet (hunger, a bite, dirty water) is undone */
  holdStill() {
    if (this.kept) Object.assign(this, this.kept);
  }

  /** Called once by createPet() after construction, when every subclass field exists. */
  init(s: FishSave) {
    this.applyGrow();
    this.place();
    if (s.dead) this.die(true);
  }

  /** Put a freshly made pet somewhere sensible in the tank and give it something to do. */
  protected abstract place(): void;

  /** Autonomous behavior for one frame. */
  abstract think(w: PetWorld): void;

  // ------------------------------------------------------------ traits the game asks about
  /** what it is up to right now (see doing.ts) */
  get doing(): Doing {
    return this.playerControlled ? "ridden" : this.sick ? "ill" : this.sleeping ? "sleep" : this.begging ? "beg" : "wander";
  }
  /** swims freely in open water (fish) rather than crawling on surfaces */
  /** the lump of mud it is carrying (crabs): true, and where that is */
  carries(_out: Vector3): boolean {
    return false;
  }
  /** lives on land, in and out of the water (the vampire crab) */
  get onLand() {
    return !!this.def.land;
  }
  get swims() {
    return false;
  }
  /** what the player can do when controlling it: dash (fish, shrimp) or not (snails) */
  get canBoost() {
    return true;
  }
  /** played, its one action is to clap its shell shut (mussels and oysters) */
  get canShut() {
    return false;
  }
  snapShut(_w: PetWorld) {}
  /** the player has just dashed with it (the octopus inks) */
  dashed() {}
  /** what is left when it dies */
  get remains(): Remains {
    return "corpse";
  }
  /** lets out the odd breath of bubbles */
  get breathesBubbles() {
    return false;
  }
  /** which surface it moves on: pets only bump into others on the same one */
  get surface(): string {
    return "water";
  }
  /** which way it faces when the player takes it over, if its model's heading doesn't say */
  get playYaw(): number | null {
    return null;
  }

  /** how much this pet counts toward the tank's population (babies count less) */
  get bioload() {
    return this.def.bioload * (0.35 + 0.65 * this.grow);
  }

  /** the item it holds on to with its tail, if it does */
  get holds(): number | undefined {
    return undefined;
  }
  /** body radius used for decor collisions: half its length, but a long fish is slim, so it needs less room than that */
  get radius() {
    const l = this.model.length;
    return Math.min(l * 0.5, 0.35 + l * 0.22);
  }

  /**
   * How its steering distances (gaps to the glass and decor, how close is close) compare with those of a fish 8 cm long:
   * 1 for that size and up, less for smaller pets. A neon tetra slips past a stone a tetra's width away.
   */
  get room() {
    return MathUtils.clamp(this.model.length / 0.8, 0.3, 1);
  }

  /** how far the center must stay from the side glass so fins never poke through */
  get wallMargin() {
    return Math.min(Math.max(TANK.margin * this.room, this.model.radius * 0.95), TANK.d / 2 - 0.25);
  }
  /**
   * A big fish for this tank: too long to swim about in it any way it likes. It cruises along the glass, slants over
   * instead of crossing straight from front to back, and folds itself up to turn round.
   */
  get long() {
    return this.swims && !TANK.round && this.model.radius > TANK.d * 0.28;
  }
  /** sprinting (an escape or an attack): even a big fish whips round fast */
  protected get fleeing() {
    return false;
  }
  /** how far a long fish's middle stays from the end glass, and from the front and back glass while it lies along them */
  private get endMargin() {
    return Math.min(this.model.radius * 0.95 + 0.1, TANK.w / 2 - 0.4);
  }
  protected get laneMargin() {
    return Math.min(0.25 + this.model.length * 0.11, TANK.d / 2 - 0.25);
  }
  /** keep a spot this pet's middle is to go to clear of the glass (`gap` more than it has to be) */
  protected clearOfGlass(p: { x: number; z: number }, y: number, gap = 0) {
    if (!this.long) return void keepInTank(p, y, this.wallMargin + gap);
    const x = Math.max(0, TANK.w / 2 - this.endMargin - gap), z = Math.max(0, TANK.d / 2 - this.laneMargin - gap);
    p.x = MathUtils.clamp(p.x, -x, x);
    p.z = MathUtils.clamp(p.z, -z, z);
  }

  // ------------------------------------------------------------ size
  /** scale the model (and the sizes the swim code steers by) to `grow` */
  protected applyGrow() {
    const g = this.grow, b = this.base, m = this.model;
    m.root.scale.setScalar(b.scale * g);
    m.length = b.length * g;
    m.total = b.total * g;
    m.noseZ = b.noseZ * g;
    m.radius = b.radius * g;
    m.up = b.up * g;
    m.down = b.down * g;
    m.girth = b.girth && b.girth * g;
    m.mouthY = b.mouthY && b.mouthY * g;
    m.trail = b.trail && b.trail * g;
  }

  /** the look it shows at its age: young guppies all look plain, like little females, until they color up */
  private get lookNow() {
    return lookAtAge(this.def.id, this.variant, this.grow);
  }

  /** a baby grows a little toward full size (in the species' `breeds.grows` seconds, default three minutes) */
  protected growUp(dt: number) {
    if (this.grow >= 1 || this.dead) return;
    const young = this.lookNow;
    // fed on baby brine shrimp, it grows twice as fast for a while (see fedFry)
    const boost = this.fedFry > 0 ? 2 : 1;
    this.fedFry = Math.max(0, this.fedFry - dt);
    this.grow = Math.min(1, this.grow + (dt * boost) / (this.def.breeds?.grows ?? 180));
    if (this.lookNow !== young) this.restyle(this.lookNow);
    this.applyGrow();
  }

  /** make it this far grown at once, bigger or smaller (the debug panel) */
  setGrow(g: number) {
    const was = this.lookNow;
    this.grow = MathUtils.clamp(g, 0.2, 1);
    if (this.lookNow !== was) this.restyle(this.lookNow);
    this.applyGrow();
  }

  /**
   * Change to another look of the same pet (a young male getting his tail and colors). The root stays (`pos` is its
   * position, and the tank holds it): the new parts go in beside the old ones, which fade out over a second or two.
   */
  private restyle(variant: string) {
    this.endFade();
    const old = this.model;
    const m = buildFish(this.def.id, variant, this.seed);
    const parts = [...old.root.children];
    // the old look draws after the new one and doesn't hide it
    for (const k of parts) k.traverse((o) => (o.renderOrder = 1.6));
    old.material.depthWrite = false;
    for (const k of [...m.root.children]) old.root.add(k);
    this.model = { ...m, root: old.root };
    this.base = { ...this.base, length: m.length, total: m.total, noseZ: m.noseZ, radius: m.radius, up: m.up, down: m.down, girth: m.girth, mouthY: m.mouthY, trail: m.trail };
    this.fading = { old, parts, t: 0 };
  }

  /** the old look follows the new one's swimming and tint while it fades out */
  private fade(dt: number) {
    const f = this.fading;
    if (!f) return;
    f.t += dt / FADE_SECS;
    if (f.t >= 1 || this.dead) return this.endFade();
    const from = this.model.uniforms, to = f.old.uniforms;
    for (const k of FADE_UNIFORMS) if (from[k] && to[k]) to[k]!.value = from[k]!.value;
    f.old.body.rotation.copy(this.model.body.rotation);
    f.old.material.color.copy(this.model.material.color);
    f.old.material.emissive.copy(this.model.material.emissive);
    f.old.material.opacity = this.model.material.opacity * (1 - f.t);
  }

  /** 0..1 how far the new look has faded in (1 when no change is under way) */
  protected get fadeIn() {
    return this.fading ? this.fading.t : 1;
  }

  /** drop the old look for good */
  private endFade() {
    const f = this.fading;
    if (!f) return;
    this.fading = null;
    const g = new Group();
    for (const k of f.parts) g.add(k);
    releaseFish({ ...f.old, root: g });
  }

  /** 0..1 how much of a fry it still is: see-through and colorless at first, the colors coming in as it grows */
  get fry() {
    return fryShade(this.def.id, this.grow);
  }

  // ------------------------------------------------------------ events (kinds that care override these)
  /** per-frame upkeep that runs for every pet (growing up, leg animation) */
  tick(dt: number) {
    this.growUp(dt);
    this.fade(dt);
  }
  /** player control for crawlers (see Critter); swimmers use CameraRig.drive */
  playCrawl(_moveY: number, _yaw: number, _pitch: number, _boost: number, _w: PetWorld) {}
  /** something happened at (x, z) on the surface (food landed) */
  notice(_x: number, _z: number) {}
  /** a finger tapped the front glass at `at` */
  tapGlass(_at: Vector3, _radius: number) {}
  /** frightened: bolts away from `from` for a few seconds */
  scare(_from: Vector3, _secs: number) {}

  /** short enough to turn round in the Breeder Box (about 10 cm by 7.5 inside) */
  get fitsBox() {
    return this.model.total <= 1.15;
  }

  /** ease the sleep pose toward `sleeping`: falls asleep over a few seconds, wakes a bit quicker */
  updateSleep(dt: number) {
    const to = this.sleeping ? 1 : 0;
    this.sleep += (to - this.sleep) * Math.min(1, dt * (to ? 0.5 : 1.2));
  }

  toSave(): FishSave {
    return {
      id: this.id,
      species: this.def.id,
      variant: this.variant,
      seed: this.seed,
      ...(this.grow < 1 ? { grow: +this.grow.toFixed(2) } : {}),
      ...(this.bred ? { bred: true } : {}),
      ...(this.since ? { since: this.since } : {}),
      ...(this.boxed ? { box: true } : {}),
      ...(this.broodRest > 0 && !this.dead ? { rest: Math.round(this.broodRest) } : {}),
      ...(this.brood && !this.dead ? { brood: { t: +this.brood.t.toFixed(3), sire: this.brood.sire } } : {}),
      name: this.name,
      hunger: this.hunger,
      happiness: this.happiness,
      health: this.health,
      sick: this.sick || undefined,
      dead: this.dead || undefined,
      ...(this.torn > 0.001 ? { torn: +this.torn.toFixed(3) } : {}),
      ...(this.regrown > 0.001 ? { regrown: +this.regrown.toFixed(3) } : {}),
      ...(this.critical > 0 && !this.dead ? { critical: +this.critical.toFixed(1) } : {}),
      x: +this.pos.x.toFixed(2),
      y: +this.pos.y.toFixed(2),
      z: +this.pos.z.toFixed(2),
    };
  }

  /** Environmental speed multiplier: cold = slow, low O2 = sluggish, sick = slow. */
  computeVigor(temp: number, oxygen: number) {
    const d = this.def;
    let v = 1;
    if (temp < d.tempMin) v *= MathUtils.clamp(1 - (d.tempMin - temp) * 0.12, 0.35, 1);
    if (temp > d.tempMax) v *= MathUtils.clamp(1 + (temp - d.tempMax) * 0.05, 1, 1.25); // jittery when hot
    if (oxygen < 40 && !this.onLand) v *= MathUtils.clamp(0.4 + oxygen / 66, 0.4, 1);
    if (this.sick) v *= 0.45;
    v *= 0.6 + 0.4 * (this.health / 100);
    this.vigor = v;
    return v;
  }

  /** small enough to swim through this hollow decor's door */
  fitsIn(o: Obstacle) {
    const h = o.hollow;
    return !!h && this.radius < h.w * 0.85 && this.model.up + this.model.down < h.dh * 0.8;
  }

  // ------------------------------------------------------------ swimming physics
  /** extra gap kept from the glass while steering (a fish nibbling algae hugs it) */
  protected get glassGap() {
    return 0.4 * this.room;
  }
  /** how far above the water line the pet may rise (a turtle hauled out onto a Basking Platform's deck) */
  protected get surfaceReach() {
    return 0;
  }
  /** scale of the fin wave (a frog's legs barely ripple) */
  protected get finAmp() {
    return 1;
  }
  /** it wants to stand on the gravel (walkers, a resting frog); otherwise it keeps a little way off it */
  protected get grounded() {
    return false;
  }
  /** where it bites when it eats something it swam up to (a plant): by default anywhere about it will do */
  get bite(): Vector3 {
    return this.pos;
  }
  /** how firmly it stands there now: 0 swimming .. 1 on its feet, and the slope under them (nose down is above 0) */
  stand = 0;
  protected slope = 0;
  /** the height of what is under it at (x, z) */
  protected ground(w: PetWorld, x: number, z: number) {
    return w.floorAt(x, z);
  }
  /** it needn't keep clear of this obstacle's column (it goes by the real shape of it) */
  protected ignores(_o: Obstacle) {
    return false;
  }
  /** Come down onto its feet, or push off from the gravel. */
  private footing(w: PetWorld) {
    const want = this.grounded && !this.boxed;
    if (!want && this.stand <= 0) return;
    const p = this.pos, m = this.model, r = m.length * 0.3, dt = w.dt;
    _look.set(0, 0, 1).applyQuaternion(m.root.quaternion);
    const front = this.ground(w, p.x + _look.x * r, p.z + _look.z * r), back = this.ground(w, p.x - _look.x * r, p.z - _look.z * r);
    const feet = (front + back) / 2 + m.down, down = want && p.y - feet < 0.45 * this.room;
    this.stand = MathUtils.clamp(this.stand + (down ? 1.6 : -2.5) * dt, 0, 1);
    this.slope = MathUtils.clamp(Math.atan2(back - front, 2 * r), -0.5, 0.5);
    if (!down) return;
    p.y += (feet - p.y) * Math.min(1, dt * 8 * this.stand);
    if (!this.playerControlled) this.vel.y *= 1 - this.stand;
  }

  /** species-specific pose after each move (the frog's kick and nose tilt) */
  protected pose(_dt: number, _speed: number) {}

  /** on its way out of a hollow hideout (set by avoid) */
  protected leaving = false;


  /** Steer `desired` away from the glass, the floor, the surface and decor. */
  avoid(w: PetWorld, desired: Vector3, speed: number) {
    this.leaving = false;
    const m = this.wallMargin + this.glassGap;
    const p = this.pos, near = this.room;
    if (this.long) {
      const x = Math.abs(p.x) - (TANK.w / 2 - this.endMargin - 0.4), z = Math.abs(p.z) - (TANK.d / 2 - this.laneMargin - 0.15);
      if (x > 0) desired.x -= Math.sign(p.x) * Math.min(1.5, x * 2) * speed;
      if (z > 0) desired.z -= Math.sign(p.z) * Math.min(1.5, z * 3) * speed;
    } else {
      // the glass: the box's four panes, or the bowl's curve (pushed straight back toward the middle)
      pastGlass(p.x, p.y, p.z, m, _past);
      desired.x += (_past.x / m) * speed * 2;
      desired.z += (_past.z / m) * speed * 2;
    }
    // the shore ahead (or under it): turn for the pool
    const ahead = (0.4 * near) / (Math.hypot(desired.x, desired.z) || 1);
    if (!this.boxed && !wet(p.x + desired.x * ahead, p.z + desired.z * ahead, draft(this.model))) {
      const to = deepSpot(), x = to.x - p.x, z = to.z - p.z, d = Math.hypot(x, z) || 1;
      desired.x = (x / d) * speed;
      desired.z = (z / d) * speed;
    }
    const floor = this.ground(w, p.x, p.z) + this.model.down;
    // ease off the floor and surface: cancel the dive, then push back harder the deeper in we are,
    // so seeking and avoiding never cancel out into a stuck, shaking fish
    const lo = floor + 0.3 * near * (1 - this.stand), hi = TANK.level + this.surfaceReach - this.model.up - 0.15 * near;
    if (p.y < lo) desired.y = Math.max(desired.y, 0) + speed * Math.min(1.5, (lo - p.y) / (0.3 * near));
    if (p.y > hi) desired.y = Math.min(desired.y, 0) - speed * Math.min(1.5, (p.y - hi) / (0.3 * near));
    for (const o of w.obstacles) {
      if (this.ignores(o) || isUnder(o, p, this.radius)) continue;
      if (o.hollow) {
        const h = o.hollow;
        if (inDoorway(o, p.x, p.z, p.y, this.radius) || inRoom(o, p.x, p.z, p.y)) {
          if (inRoom(o, this.target.x, this.target.z, this.target.y)) continue;
          if (!this.hidesIn(o)) this.wayOut(o, desired, speed);
          else if (inRoom(o, p.x, p.z, p.y)) {
            // stays in there: not out through the door
            const along = (p.x - h.x) * h.dx + (p.z - h.z) * h.dz, deep = h.r * 0.4;
            const back = Math.max(0, desired.x * h.dx + desired.z * h.dz) * MathUtils.clamp(along / deep, 0, 1) + Math.max(0, along - deep) * speed * 3;
            desired.x -= h.dx * back;
            desired.z -= h.dz * back;
          }
          continue;
        }
        // heading for a spot inside: go round to the doorway first, low enough to fit under its top
        if (this.fitsIn(o) && inRoom(o, this.target.x, this.target.z, this.target.y)) {
          const reach = o.r + this.radius + 0.35 * near;
          _door.set(h.x + h.dx * reach, Math.min(p.y, o.base + h.dh * 0.45), h.z + h.dz * reach);
          if ((p.x - _door.x) ** 2 + (p.z - _door.z) ** 2 > 0.04) {
            desired.subVectors(_door, p).setLength(speed);
            continue;
          }
          // at the door: line up with it and swim straight in
          desired.set(-h.dx * speed, Math.min(0, o.base + h.dh * 0.45 - p.y), -h.dz * speed);
          continue;
        }
      }
      const dx = p.x - o.x, dz = p.z - o.z;
      const rr = o.r + this.radius + 0.15 * near;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && p.y < o.base + o.h + 0.2 * near) {
        const dd = Math.sqrt(d2) || 0.001;
        const push = (1 - dd / rr) * speed * 3;
        desired.x += (dx / dd) * push;
        desired.z += (dz / dd) * push;
        desired.y += push * 0.4;
      }
    }
  }

  /** too frightened to leave this hideout just now */
  protected hidesIn(_o: Obstacle) {
    return false;
  }

  /**
   * In a hollow hideout or at its door, bound for somewhere outside: over to the doorway, low enough to fit under its top,
   * and out head first. Outside the door it goes round the hideout, not back in.
   */
  private wayOut(o: Obstacle, desired: Vector3, speed: number) {
    const h = o.hollow!, p = this.pos, near = this.room;
    const rx = p.x - h.x, rz = p.z - h.z;
    const along = rx * h.dx + rz * h.dz, across = rx * h.dz - rz * h.dx;
    // where the front of its wall is, and where it is clear of that (or up to the glass, if that is closer)
    const wall = o.r + (o.x - h.x) * h.dx + (o.z - h.z) * h.dz, free = wall + this.radius + 0.15 * near;
    _past.x = h.x + h.dx * free;
    _past.z = h.z + h.dz * free;
    keepInTank(_past, p.y, this.wallMargin);
    const clear = Math.max(h.r + 0.03, Math.min(free, (_past.x - h.x) * h.dx + (_past.z - h.z) * h.dz - 0.01)), front = Math.min(wall, clear - 0.03);
    // what it wants is behind the hideout: turn off to that side of the door
    const back = -(desired.x * h.dx + desired.z * h.dz);
    if (back > 0) {
      const turn = back * MathUtils.clamp((clear - along) / (0.2 * near) + 1, 0, 1);
      const side = (this.target.x - h.x) * h.dz - (this.target.z - h.z) * h.dx + across < 0 ? -turn : turn;
      desired.x += h.dx * turn + h.dz * side;
      desired.z += h.dz * turn - h.dx * side;
    }
    if (along >= clear) return;
    // not in line with the doorway yet, or too high for it: first to a spot just inside it
    const y = o.base + h.dh * 0.45, gap = Math.max(0.02, h.w - this.radius * 0.6);
    const off = MathUtils.clamp(Math.max((Math.abs(across) / gap) * 1.5, (p.y - y) / (h.dh * 0.25)) - 0.5, 0, 1);
    this.leaving = along < front;
    const ahead = MathUtils.lerp(clear + 0.2 * near, Math.max(h.r * 0.5, along), off) - along; // (never back from the door)
    _door.set(h.dx * ahead - h.dz * across, y - p.y, h.dz * ahead + h.dx * across).setLength(speed);
    desired.lerp(_door, Math.min(1, (clear - along) / (clear - front)));
  }

  /** a long fish slants over toward the front or back glass as it swims along, instead of heading straight for it */
  protected slant(desired: Vector3) {
    const h = Math.hypot(desired.x, desired.z), steep = 0.42;
    if (h < 1e-4 || Math.abs(desired.z) <= steep * h) return;
    _look.set(0, 0, 1).applyQuaternion(this.model.root.quaternion);
    const way = Math.abs(desired.x) > 0.3 * h ? desired.x : _look.x;
    desired.z = Math.sign(desired.z) * steep * h;
    desired.x = (way < 0 ? -1 : 1) * Math.sqrt(1 - steep * steep) * h;
  }

  /** the bend (in the shader's units) that folds a long fish enough to fit between the front and back glass as it lies now */
  private fold(step: number): number {
    _look.set(0, 0, 1).applyQuaternion(this.model.root.quaternion);
    const face = Math.atan2(_look.x, _look.z);
    let d = face - this.facing;
    if (d > Math.PI) d -= Math.PI * 2;
    else if (d < -Math.PI) d += Math.PI * 2;
    this.facing = face;
    if (Math.abs(d) > step * 0.12) this.foldSide += (Math.sign(d) - this.foldSide) * Math.min(1, step * 7);
    // (the body takes a moment to follow, so it starts to fold for where it will be facing by then)
    const soon = step > 0 ? face + (d / step) * 0.3 : face, across = Math.max(Math.abs(Math.cos(face)), Math.abs(Math.cos(soon)));
    // half its length now has to reach only `r` of the way: the arc whose chord is that much shorter, sin(a) / a = r
    const r = Math.max(0.4, (TANK.d / 2 - 0.25) / Math.max(1e-3, across * this.model.radius));
    if (r >= 1) return 0;
    const a = Math.sqrt(10 - Math.sqrt(Math.max(0, 100 - 120 * (1 - r))));
    return (this.foldSide * a) / this.arcPerBend;
  }
  /** how far round (radians) the tail end of the body turns for each unit of bend */
  private get arcPerBend() {
    const u = this.model.uniforms;
    return 2.85 / Math.max(0.05, u.uZ0.value - u.uZ1.value);
  }

  /** Move, collide, orient, animate. Shared by AI and player control. */
  integrate(w: PetWorld) {
    const dt = w.dt;
    _from.copy(this.pos);
    if (this.model.length > 1.6 && this.swims) {
      // a big fish goes where it points: it drives forward along its body and slips only a little sideways, so it comes
      // round in a curve (or folds round on the spot) instead of gliding off tail first
      _look.set(0, 0, 1).applyQuaternion(this.model.root.quaternion);
      const ahead = this.vel.dot(_look);
      this.pos.addScaledVector(_look, Math.max(0, ahead) * dt).addScaledVector(_tmp.copy(this.vel).addScaledVector(_look, -ahead), 0.35 * dt);
    } else this.pos.addScaledVector(this.vel, dt);
    // hard collision with decor columns
    for (const o of w.obstacles) {
      if (this.ignores(o) || isUnder(o, this.pos, this.radius)) continue;
      if (o.hollow && hollowCollide(o, this.pos, this.radius, _from)) continue;
      const dx = this.pos.x - o.x, dz = this.pos.z - o.z;
      const rr = o.r + this.radius * 0.5;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && this.pos.y < o.base + o.h) {
        const dd = Math.sqrt(d2) || 0.001;
        this.pos.x = o.x + (dx / dd) * rr;
        this.pos.z = o.z + (dz / dd) * rr;
      }
    }
    this.clampToTank(w);
    this.footing(w);

    // orient toward velocity (keep mostly level, like real fish)
    const sp = this.vel.length();
    // a big fish comes round more slowly and tips up and down less
    const big = Math.max(1, Math.sqrt(this.model.length / 1.3));
    if (sp > 0.03) {
      _look.copy(this.vel);
      _look.y = MathUtils.clamp(_look.y, (-sp * 0.55) / big, (sp * 0.55) / big);
      _m.lookAt(_look, _origin, _up); // object lookAt convention: +Z faces the direction
      _q.setFromRotationMatrix(_m);
      this.model.root.quaternion.slerp(_q, Math.min(1, (dt * 5) / big, big > 1.1 ? ((this.fleeing ? 7 : 3.6) * dt) / big / Math.max(1e-3, this.model.root.quaternion.angleTo(_q)) : 1));
    }

    // bank into turns (roll toward the inside of the curve), like real fish
    const yaw = Math.atan2(this.vel.x, this.vel.z);
    let dyaw = yaw - this.lastYaw;
    if (dyaw > Math.PI) dyaw -= Math.PI * 2;
    else if (dyaw < -Math.PI) dyaw += Math.PI * 2;
    this.lastYaw = yaw;
    const turn = sp > 0.05 && dt > 0 ? dyaw / dt : 0;
    this.bank += (MathUtils.clamp(-turn * 0.12, -0.4, 0.4) - this.bank) * Math.min(1, dt * 3);
    // the body curves into the turn (head leads, tail trails), and a hard turn costs a little speed
    const step = Math.min(dt, 0.05);
    let bendTarget = this.sick ? 0 : MathUtils.clamp(turn * 0.15, -0.28, 0.28);
    if (this.long) {
      const fold = this.fold(step);
      if (Math.abs(fold) > Math.abs(bendTarget)) bendTarget = fold;
    }
    this.headBend += (bendTarget - this.headBend) * Math.min(1, step * 9);
    this.bendVel += ((this.headBend - this.bend) * 55 - this.bendVel * 8) * step;
    this.bend += this.bendVel * step;
    this.model.uniforms.uBend.value = this.bend;
    if (this.model.uniforms.uHead) this.model.uniforms.uHead.value = this.headBend;
    if (!this.playerControlled) this.vel.multiplyScalar(1 - Math.min(0.3, Math.abs(turn) * 0.04) * Math.min(1, dt * 5));

    // swim animation: one smooth body wave (vertex shader) + fin ripple + pectoral flutter.
    // Beat rate drifts slowly so fish alternate between cruising and gliding instead of ticking like metronomes.
    this.beatT += dt;
    const glide = 0.8 + 0.35 * Math.sin(this.beatT * 0.6 + this.beatSeed * 7) + 0.1 * Math.sin(this.beatT * 1.7 + this.beatSeed * 3);
    const sl = this.sleep, own = sp / this.room; // speed for its size: a small fish beats faster to go as fast
    const freq = ((this.def.finBeat ?? 4.5) + own * 6) * glide * (1 - 0.6 * sl);
    this.phase += dt * freq;
    const u = this.model.uniforms;
    u.uPhase.value = this.phase;
    // asleep: fins held almost still, just a slow breathing ripple
    const target = ((0.06 + Math.min(own, 2.2) * 0.06) * (0.75 + 0.25 * glide) + Math.abs(this.bank) * 0.08 + Math.abs(this.bend) * 0.2) * (1 - 0.8 * sl);
    u.uAmp.value += (target * this.finAmp - u.uAmp.value) * Math.min(1, dt * 4);
    u.uPec.value = (1 - Math.min(1, own * 0.5)) * (1 - 0.75 * sl);
    // sick fish list to one side
    const m = this.model;
    m.body.rotation.z = MathUtils.lerp(m.body.rotation.z, (this.sick ? 0.7 : this.bank) * (1 - this.stand), Math.min(1, dt * 4));
    this.pose(dt, sp);
  }

  /** Keep the pet inside the water, off the glass and floor. */
  clampToTank(w?: PetWorld) {
    const m = this.wallMargin;
    const p = this.pos;
    _tmp.set(0, 0, 1).applyQuaternion(this.model.root.quaternion);
    if (this.long) {
      // a long fish: as far in as it reaches toward each pane, the way it lies and folds now
      const a = Math.abs(this.bend) * this.arcPerBend, reach = this.model.radius * 0.95 * (a < 0.05 ? 1 : a < Math.PI / 2 ? Math.sin(a) / a : 1 / a);
      const x = Math.max(0, TANK.w / 2 - Math.max(this.laneMargin, Math.abs(_tmp.x) * reach + 0.05)), z = Math.max(0, TANK.d / 2 - Math.max(this.laneMargin, Math.abs(_tmp.z) * reach + 0.05));
      p.x = MathUtils.clamp(p.x, -x, x);
      p.z = MathUtils.clamp(p.z, -z, z);
    } else {
      keepInTank(p, p.y, m);
      const trail = this.model.trail;
      if (trail) {
        // the streamer behind it needs room too: with its tail to the glass it stays farther out
        const back = this.model.radius + trail, end = { x: p.x - _tmp.x * back, z: p.z - _tmp.z * back }, ex = end.x, ez = end.z;
        keepInTank(end, p.y, 0.05);
        p.x += end.x - ex;
        p.z += end.z - ez;
        keepInTank(p, p.y, m);
      }
    }
    this.keepToBox(w);
    if (!this.boxed) keepWet(p, draft(this.model));
    // keep fins out of the gravel and below the water surface (tilting raises the nose/tail)
    // banking rolls the fins sideways-up, and the fin ripple lifts tips a little
    const tilt = Math.abs(_tmp.y) * this.model.radius + Math.abs(this.bank) * this.model.radius * 0.45;
    const lift = Math.max(0.2 * this.room, this.model.down * 0.85 + tilt * 0.5, tilt * 0.9);
    const floor = (w ? this.ground(w, p.x, p.z) : floorHeight(p.x, p.z)) + (this.stand > 0 ? MathUtils.lerp(lift, this.model.down * 0.6, this.stand) : lift);
    const top = TANK.level + this.surfaceReach - Math.max(0.15 * this.room, this.model.up * 1.05 + tilt * 0.7 + 0.05 * this.room, tilt + 0.05 * this.room);
    p.y = MathUtils.clamp(p.y, Math.min(floor, top), top);
  }

  /**
   * The Breeder Box: a pet inside stays inside (its body clear of the slats), and one outside can't swim into it. With
   * no box in the tank any more, a pet that was in it is free.
   */
  protected keepToBox(w?: PetWorld) {
    if (!w || !this.swims) return;
    if (!w.breederBox(_box)) {
      this.boxed = false;
      return;
    }
    const p = this.pos, r = Math.min(this.model.radius * 0.6, 0.25);
    if (this.boxed) {
      p.x = MathUtils.clamp(p.x, _box.min.x + r, _box.max.x - r);
      p.z = MathUtils.clamp(p.z, _box.min.z + r, _box.max.z - r);
      p.y = MathUtils.clamp(p.y, _box.min.y + this.model.down * 0.8, _box.max.y - this.model.up * 0.6);
      return;
    }
    _box.expandByScalar(r + 0.08);
    if (!_box.containsPoint(p)) return;
    // pushed out the nearest way: a side, or underneath (never up through the top)
    const out = [p.x - _box.min.x, _box.max.x - p.x, p.z - _box.min.z, _box.max.z - p.z, p.y - _box.min.y];
    const k = out.indexOf(Math.min(...out));
    if (k === 0) p.x = _box.min.x;
    else if (k === 1) p.x = _box.max.x;
    else if (k === 2) p.z = _box.min.z;
    else if (k === 3) p.z = _box.max.z;
    else p.y = _box.min.y;
  }

  /** keep a swim target inside the box (boxed) or out of it (everyone else) */
  protected boxTarget(w: PetWorld) {
    if (!this.swims || !w.breederBox(_box)) return;
    const t = this.target;
    if (this.boxed) {
      _box.expandByScalar(-0.12);
      t.x = MathUtils.clamp(t.x, _box.min.x, _box.max.x);
      t.y = MathUtils.clamp(t.y, _box.min.y, _box.max.y);
      t.z = MathUtils.clamp(t.z, _box.min.z, _box.max.z);
    } else if (_box.expandByScalar(0.2).containsPoint(t)) t.y = _box.min.y - 0.1;
  }

  // ------------------------------------------------------------ mood (shown by the body, no UI)
  /** 0..1 how worked up it is right now: a flare, a threat display, begging for food */
  protected get excitement() {
    return 0;
  }

  /** 0..1 how plainly it looks ill: the first signs before it is really sick, worst when it is weakest, gone as it gets well */
  private get symptoms() {
    if (this.dead) return 0;
    return this.sick ? MathUtils.clamp((58 - this.health) / 34, 0.15, 1) : MathUtils.clamp((45 - this.health) / 15, 0, 1) * 0.3;
  }

  /** something bit it, at a cost of `hp` health: a piece of its fins is gone (only on fish whose fins can show it) */
  tearFins(hp: number) {
    if (!this.model.uniforms.uTorn) return;
    this.torn = Math.min(FINS.most, this.torn + FINS.bite + FINS.perHp * hp);
    this.regrown = Math.max(this.regrown, this.torn);
  }

  /** untreated illness frays the fins; in good care (`well`) they grow back, clear at first, and take on their color after that */
  mendFins(dt: number, well: boolean) {
    if (!this.model.uniforms.uTorn) return;
    if (this.sick && this.treated <= 0) this.torn = Math.max(this.torn, Math.min(FINS.rotMost, this.torn + FINS.rot * dt));
    else if (well && this.torn > 0) this.torn = Math.max(0, this.torn - FINS.heal * (this.treated > 0 ? FINS.cure : 1) * dt);
    this.regrown = Math.max(this.torn, this.regrown - (well ? FINS.color * dt : 0));
  }

  /** ease the mood poses: stress from low happiness, clamped fins when ill, flare when excited */
  updateMood(dt: number) {
    if (this.dead) return;
    const u = this.model.uniforms;
    const stress = MathUtils.clamp((50 - this.happiness) / 35, 0, 1);
    this.stress += (stress - this.stress) * Math.min(1, dt * 0.8);
    const clamp = this.sick ? 1 : this.health < 60 ? 0.5 : this.stress * 0.3;
    u.uClamp.value += (clamp - u.uClamp.value) * Math.min(1, dt * 1.5);
    const flare = this.sick ? 0 : this.excitement;
    u.uFlare.value += (flare - u.uFlare.value) * Math.min(1, dt * 7);
    this.ill += (this.symptoms - this.ill) * Math.min(1, dt * 0.6);
    if (u.uIll) u.uIll.value = this.ill < 0.004 ? 0 : this.ill;
    if (u.uTorn) u.uTorn.value = this.torn;
    if (u.uRegrown) u.uRegrown.value = this.regrown;
    // a pregnant livebearer rounds out as the brood grows; a berried shrimp shows her eggs from the start
    const berried = this.def.breeds?.style === "berried";
    this.moveMouth(dt);
    if (u.uGravid) u.uGravid.value = !this.brood ? 0 : berried ? Math.max(0.02, this.brood.t) : MathUtils.smoothstep(this.brood.t, 0.05, 0.95);
  }

  // ------------------------------------------------------------ mouth, gills and eyes
  private breathAt = Math.random() * 6;
  /** seconds since it last bit or yawned (nothing: long ago), and which it was */
  private biteAt = Infinity;
  private yawning = false;
  private yawnIn = 8 + Math.random() * 30;
  private gazeIn = Math.random() * 2;
  private readonly gazeAt = { x: 0, y: 0 };

  /** 0..1 how hard it is fighting for air */
  protected get breathless() {
    return 0;
  }

  /** it snaps something up: the mouth shoots open, shuts on it, and chews a few times */
  snap() {
    this.biteAt = 0;
    this.yawning = false;
  }

  /**
   * Breathing as a fish does it: the mouth opens to draw water in, then shuts as the gill covers lift to let it out. Faster
   * in small fish, after a sprint and short of air; slow asleep. Those that don't breathe that way (the axolotl, the
   * dwarf frog, the turtle) only open their mouths to eat, and to gulp or yawn now and then.
   */
  private moveMouth(dt: number) {
    const u = this.model.uniforms, gape = u.uGape;
    if (!gape) return;
    this.biteAt += dt;
    let open = 0;
    if (u.uBreath) {
      const air = this.breathless, hard = Math.min(1, this.vel.length() / Math.max(0.2, this.room * 2.5)), keen = u.uFlare.value;
      this.breathAt += dt * Math.PI * 2 * (1.2 / Math.max(0.5, this.model.length) ** 0.35) * (1 + 0.5 * hard + 0.4 * keen + 0.9 * air) * (1 - 0.5 * this.sleep);
      const deep = (1 + 0.5 * hard + 1.1 * air) * (1 - 0.35 * this.sleep);
      open = (0.05 + 0.15 * Math.max(0, Math.sin(this.breathAt))) * deep;
      u.uBreath.value = Math.min(1, 0.42 * Math.max(0, Math.sin(this.breathAt - 1.9)) * deep);
    } else if (!this.sleeping && (this.yawnIn -= dt) <= 0) {
      this.yawnIn = 18 + Math.random() * 40;
      if (this.biteAt > 3) { this.biteAt = 0; this.yawning = true; }
    }
    const s = this.biteAt;
    if (this.yawning) open = Math.max(open, 0.6 * MathUtils.smoothstep(s, 0, 0.5) * (1 - MathUtils.smoothstep(s, 0.9, 1.3)));
    else if (s < 2) open = Math.max(open, s < 0.3 ? Math.sin(Math.min(1, s / 0.3) * Math.PI) ** 0.6 : 0.3 * Math.max(0, Math.sin((s - 0.3) * 17)) * (1 - s / 2));
    gape.value = open;
    if (u.uGaze) {
      // its eyes dart to something new now and then, both together forward or back
      if ((this.gazeIn -= dt) <= 0) {
        this.gazeIn = 0.6 + Math.random() * (this.sleeping ? 12 : 3.2);
        this.gazeAt.x = this.sleeping ? 0 : (Math.random() - 0.4) * 0.34;
        this.gazeAt.y = this.sleeping ? -0.08 : (Math.random() - 0.5) * 0.24;
      }
      const g = u.uGaze.value, k = 1 - Math.exp(-dt * 22);
      g.x += (this.gazeAt.x - g.x) * k;
      g.y += (this.gazeAt.y - g.y) * k;
    }
  }

  // ------------------------------------------------------------ health & death
  /** Pass away: stop moving and drift up belly-up. `instant` snaps the pose (used when loading a save). */
  die(instant = false) {
    this.dead = true;
    this.stand = 0;
    this.brood = null;
    if (this.model.uniforms.uGravid) this.model.uniforms.uGravid.value = 0;
    this.sick = false;
    this.begging = false;
    this.playerControlled = false;
    this.vel.set(0, 0, 0);
    // keep the current heading, roll onto the back
    _look.set(0, 0, 1).applyQuaternion(this.model.root.quaternion);
    const yaw = Math.atan2(_look.x, _look.z);
    this.deadQ.setFromAxisAngle(_up, yaw).multiply(_q.setFromAxisAngle(_look.set(0, 0, 1), Math.PI));
    if (instant) {
      this.model.root.quaternion.copy(this.deadQ);
      this.pos.y = TANK.level - this.model.up - 0.25;
      this.model.material.color.setRGB(0.55, 0.57, 0.62);
      this.clampToTank();
    }
    const u = this.model.uniforms;
    u.uAmp.value = 0;
    u.uPec.value = 0;
    u.uClamp.value = 0;
    u.uFlare.value = 0;
    // no half-finished turn or raised gill covers on the way up
    u.uBend.value = this.bend = this.headBend = this.bendVel = 0;
    if (u.uHead) u.uHead.value = 0;
    if (u.uGill) u.uGill.value = 0;
    if (u.uGape) u.uGape.value = 0.12; // (its mouth is left a little open)
    if (u.uBreath) u.uBreath.value = 0;
    this.stress = 0;
    this.model.material.emissive.setRGB(0, 0, 0);
  }

  /** Per-frame update for a dead pet. */
  updateDead(w: PetWorld) {
    const dt = w.dt;
    this.deadFor += dt;
    this.model.root.quaternion.slerp(this.deadQ, Math.min(1, dt * 2));
    this.model.body.rotation.z *= 1 - Math.min(1, dt * 4);
    this.pos.y += 0.28 * dt; // buoyant: drifts to the surface
    this.pos.x += Math.sin(w.time * 0.4 + this.beatSeed * 6) * 0.03 * dt;
    this.model.material.color.lerp(_deadTint, Math.min(1, dt * 0.8));
    this.clampToTank();
  }

  /** Visual tint for health: sick pets look pale. */
  updateTint() {
    const t = this.sick ? 0.55 : this.health < 60 ? 0.85 : 1;
    // asleep: colors fade to a dull, cool gray, like real fish at night
    const s = this.sleep;
    const k = 1 - 0.35 * this.stress;
    // newborn fry: their colors haven't come in yet (grayed in the shader, uFry; a little silvery glow below)
    const y = this.fry;
    if (this.model.uniforms.uFry) this.model.uniforms.uFry.value = y;
    this.paleTint.setRGB(t * k * (1 - 0.42 * s), t * k * (1 - 0.38 * s), (t + (1 - t) * 0.5) * k * (1 - 0.24 * s));
    this.model.material.color.lerp(this.paleTint, 0.05);
    // ...and a faint gray glow on top washes the colors out (paler, not just darker)
    // the same gray wash, stronger, for a stressed pet
    const g = this.stress;
    this.model.material.emissive.setRGB(0.05 * s + 0.09 * g + 0.06 * y, 0.055 * s + 0.09 * g + 0.065 * y, 0.065 * s + 0.095 * g + 0.07 * y);
    // ...and they are see-through, like real fry (only the eyes and gut show)
    if (this.swims) this.model.material.opacity = (1 - 0.35 * y) * this.fadeIn;
  }

  /** told when the pet is disposed of, so it is taken out of the picture first */
  onGone: (() => void) | null = null;

  dispose() {
    this.endFade();
    this.onGone?.();
    this.model.root.removeFromParent(); // (in the gallery, which puts it in a scene itself)
    releaseFish(this.model);
  }
}
