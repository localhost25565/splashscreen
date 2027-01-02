// What each pet can do, for the model gallery (dev only). Nothing here animates a model by hand: an entry sets the
// same state the game's own AI would (heading, speed, sleeping, a species' timers) and the pet's own code poses it:
// Pet.integrate() and each species' pose() for swimmers, Critter.tick() and orient() for crawlers.
// Sources: entities/pets (fish.ts, critter.ts, species/*), models/fish (swimMaterial.ts, rigs/*), models/critters.
import { MathUtils, Vector3 } from "three";
import { TANK } from "#config";
import type { Pet } from "#entities/pets";

/** how the pet should move this frame (reset to standing still before every update) */
export interface Drive {
  /** world units per second along its heading */
  speed: number;
  /** radians per second */
  turn: number;
  /** nose up (+) or down (-), as a share of the speed */
  climb: number;
  /** turtle: how high it is (walks on the bottom, paddles off it); crawlers: which surface */
  place: "floor" | "open" | "glass";
  /** sits on this plant or piece of decor (a catalog id), and its own code moves it about there */
  on?: string;
  /** runs the pet's own code on a patch of soil: a crab's burrow, or a shrimp's molt and the empty shell */
  act?: "burrow" | "molt" | "shell";
}

export interface Ctx {
  pet: any; // the species classes keep their timers private: the gallery sets them directly
  drive: Drive;
  /** seconds since the entry started */
  t: number;
  dt: number;
  /** show the species' egg clutch beside the pet this frame: `t` 0..1 how far the eggs have developed (they darken),
   *  `left` 0..1 of them still there (they go as they hatch). Gone again on a frame that doesn't call it. */
  clutch?(t: number, left: number): void;
}

export interface Action {
  id: string;
  label: string;
  group: string;
  /** seconds for "Play once" (and one turn of the loop) */
  duration: number;
  /** restart on every loop (one-off moves); steady ones just carry on */
  restart?: boolean;
  start?(c: Ctx): void;
  update(c: Ctx): void;
  /** a death: the pet has to be rebuilt afterwards */
  fatal?: boolean;
}

export interface Mood {
  id: string;
  label: string;
  /** called every frame while it is on */
  apply(pet: any): void;
}

// ------------------------------------------------------------ what a species' model can do (read off the model)

/** joint kinds tagged on a critter's vertices (aJ.w, see models/critters/index.ts jointShader) */
export function jointKinds(pet: Pet): Set<number> {
  const kinds = new Set<number>();
  pet.model.root.traverse((o: any) => {
    const aJ = o.geometry?.getAttribute("aJ");
    if (aJ) for (let i = 0; i < aJ.count; i++) if (aJ.getW(i) > 0.5) kinds.add(Math.round(aJ.getW(i)));
  });
  return kinds;
}
export const JOINT_NAMES: Record<number, string> = { 1: "walking legs", 2: "swimmerets", 3: "antennae", 4: "claw arms", 5: "pincer fingers", 6: "tail", 7: "swiveling eyes", 8: "punching clubs", 9: "feeding claws", 10: "fans", 12: "walking legs", 14: "eye stalks", 15: "feelers", 16: "arms" };

/** the joint shader's uniforms, fetched by asking the material to patch an empty shader */
function jointUniforms(pet: any): { uT: { value: number }; uClaw: { value: { x: number; w: number } } } | null {
  let found: any = null;
  pet.model.root.traverse((o: any) => {
    if (found || !o.material?.onBeforeCompile) return;
    const shader = { uniforms: {} as any, vertexShader: "", fragmentShader: "" };
    o.material.onBeforeCompile(shader);
    if (shader.uniforms.uT) found = shader.uniforms;
  });
  return found;
}

/** wind a critter's joint clock forward to the next time `uT * rate + offset` reaches `phase` */
function seek(pet: any, rate: number, offset: number, phase: number) {
  const u = jointUniforms(pet);
  if (!u) return;
  const period = (Math.PI * 2) / rate;
  const now = u.uT.value;
  const at = (phase - offset) / rate;
  pet.model.animate(MathUtils.euclideanModulo(at - now, period), 0, 0, 0);
}

// ------------------------------------------------------------ frogs

export function frogActions(pet: any): Action[] {
  const add = (id: string, label: string, duration: number, update: (c: Ctx) => void, more?: Partial<Action>): Action => ({ id, group: "Movement", label, duration, update, ...more });
  return [
    add("sit", "Sit and look about (throat pumping)", 6, () => {}),
    add("walk", "Walk", 6, (c) => { c.drive.speed = 0.22; }),
    add("hop", "Hop", 1.2, (c) => { if (c.t < c.dt * 1.5) pet.hopT = 0.001; }, { restart: true }),
    add("strike", "Toe tap and tongue strike", 2.2, (c) => { if (c.t < c.dt * 1.5) { pet.strike = 0; pet.model.frog.reach = 0.3; } }, { restart: true }),
    add("sleep", "Sleep", 6, (c) => { c.pet.sleeping = true; }),
    add("swim", "Paddle (out of its depth)", 6, () => { pet.afloat = true; }),
    add("die", "Die", 6, (c) => { if (!c.pet.dead) c.pet.die(); }, { fatal: true }),
  ];
}

// ------------------------------------------------------------ swimmers

export function fishActions(pet: any): Action[] {
  const d = pet.def;
  const id: string = d.id;
  const sp: number = d.speed;
  const turtle = id === "musk", frog = id === "dwarf", axolotl = id === "axolotl";
  const out: Action[] = [];
  const add = (group: string, aid: string, label: string, duration: number, update: (c: Ctx) => void, more?: Partial<Action>) =>
    out.push({ id: aid, group, label, duration, update, ...more });
  const go = (c: Ctx, speed: number, turn = 0, climb = 0) => {
    c.drive.speed = speed;
    c.drive.turn = turn;
    c.drive.climb = climb;
  };
  // down on the gravel (the walkers and a resting frog stand on their feet there)
  const low = (c: Ctx) => {
    c.drive.place = "floor";
    if (turtle || frog || axolotl) c.pet.stand = 1;
  };

  // ---- swimming (every fish: Pet.integrate)
  const M = "Movement";
  add(M, "idle", frog ? "Tread water" : turtle ? "Stand (head sways)" : "Hover (fins scull)", 6, (c) => {
    if (frog) c.pet.restT = 1;
    if (turtle) low(c);
    go(c, 0);
  });
  const swimLabel = frog ? "Kick and glide" : turtle ? "Walk on the bottom" : axolotl ? "Walk on the bottom" : id === "seahorse" ? "Drift upright (dorsal flutters)" : "Swim (cruise)";
  add(M, "swim", swimLabel, 6, (c) => {
    if (turtle || axolotl) low(c);
    go(c, axolotl ? sp * 0.55 : sp);
  });
  if (turtle || axolotl) add(M, "paddle", turtle ? "Paddle swim (off the bottom)" : "Swim (legs folded back, tail wave)", 6, (c) => go(c, sp));
  add(M, "fast", axolotl ? "Swim hard (legs and gills fold back)" : "Swim to food (1.5×)", 5, (c) => {
    if (turtle) low(c);
    go(c, axolotl ? Math.max(1.1, sp * 1.5) : sp * 1.5);
  });
  add(M, "turnL", "Turn left (head leads, tail follows)", 3, (c) => {
    if (turtle) low(c);
    go(c, sp, 1.6);
  });
  add(M, "turnR", "Turn right", 3, (c) => {
    if (turtle) low(c);
    go(c, sp, -1.6);
  });
  add(M, "uturn", "Sharp U-turn (C-curve)", 2.5, (c) => {
    if (turtle) low(c);
    go(c, sp * 1.2, c.t < 0.9 ? 3.5 : 0);
  }, { restart: true });
  add(M, "rise", "Rise and dive", 6, (c) => go(c, sp, 0, Math.sin((c.t / 6) * Math.PI * 2) * 0.55));
  add(M, "sprint", "Sprint / bolt from an attack", 3, (c) => {
    if (turtle) low(c);
    go(c, c.t < 2.2 ? 2.7 : sp);
  }, { restart: true });
  add(M, "flee", "Flee from a tap or a swoop", 3, (c) => {
    if (turtle) low(c);
    go(c, sp * (c.t < 2 ? 1.9 : 1), c.t < 0.5 ? 3.6 : 0);
  }, { restart: true });

  if (pet.model.uniforms.uGape) add(M, "eat", "Eat (snap and chew)", 2.4, (c) => { if (c.t < c.dt * 1.5) c.pet.snap(); }, { restart: true });
  if (pet.model.uniforms.uBreath) add(M, "gasp", "Gasp for air", 5, (c) => { c.pet.airless = true; go(c, sp * 0.2); });

  // ---- species habits (entities/pets/species)
  const S = d.name + " habits";
  if (id === "betta") {
    add(S, "flare", "Flare at a rival (gill covers, tail beats)", 3.6, (c) => {
      c.pet.displayT = Math.max(0, 3.2 - c.t);
      if (!c.pet.displayT) return;
      const fwd = new Vector3(0, 0, 1).applyQuaternion(c.pet.model.root.quaternion);
      // the rival sits where the betta was looking when the display began
      if (!c.pet.rival || c.t <= c.dt * 1.5) c.pet.rival = { pos: c.pet.pos.clone().addScaledVector(fwd.setY(0).normalize(), 1.2), dead: false };
    }, { restart: true });
  }
  if (id === "betta" || d.nips) {
    add(S, "chase", "Chase and nip (fins spread)", 4, (c) => {
      c.pet.chaseT = 1;
      c.pet.chaseHostile = true;
      go(c, 3.2, Math.sin(c.t * 2.4) * 1.8);
    });
  }
  if (id === "betta" || frog) {
    add(S, "gulp", "Gulp air at the surface", 4.5, (c) => {
      const up = c.t < 1.8, hang = !up && c.t < 2.8;
      if (frog && hang) c.pet.restT = 1;
      go(c, hang ? 0 : sp * 0.9, 0, up ? 0.55 : hang ? 0 : -0.55);
    }, { restart: true });
  }
  if (id === "guppy") {
    add(S, "dart", "Dart off in a burst", 2.5, (c) => go(c, c.t < 1 ? sp * 2.2 : sp * 0.4, c.t < 0.3 ? 3 : 0), { restart: true });
    add(S, "tag", "Play tag (fins partly spread)", 5, (c) => {
      c.pet.chaseT = 1;
      c.pet.chaseHostile = false;
      go(c, 2.4, Math.sin(c.t * 2) * 2);
    });
  }
  if (id === "goldfish") {
    add(S, "peck", "Peck the gravel", 4, (c) => go(c, sp * 0.35, 0, Math.sin(c.t * 9) > 0 ? -0.55 : -0.2));
  }
  if (id === "goldfish" || id === "silver" || id === "tang") {
    add(S, "nibble", "Nibble a plant (hover and bite)", 6, (c) => go(c, (c.t % 0.8) < 0.2 ? 0.25 : 0.04));
  }
  if (id === "clown") {
    add(S, "nestle", "Nestle into its anemone", 6, (c) => go(c, sp * 0.5, Math.sin(c.t * 2.2) * 2.4, Math.sin(c.t * 3.4) * 0.5));
  }
  if (id === "wrasse") {
    add(S, "clean", "Clean a client (bob and weave)", 6, (c) => go(c, sp * 0.45, Math.sin(c.t * 1.3) * 2, Math.sin(c.t * 3) * 0.3));
  }
  if (id === "butterfly") {
    add(S, "pick", "Pick at rock crevices", 6, (c) => go(c, (c.t % 2) < 0.8 ? sp * 0.45 : 0.04, Math.sin(c.t * 1.6) * 1.2, -0.25));
  }
  if (id === "gramma") {
    add(S, "ledge", "Hang upside down under a ledge", 5, (c) => {
      c.pet.ledgeT = 1;
      c.pet.flipped = true;
    });
  }
  if (id === "blenny") {
    add(S, "perch", "Hop to a perch and look about", 9, (c) => {
      if (c.t < 0.7) go(c, sp * 1.2, 0, c.t < 0.35 ? 0.3 : -0.4);
      else c.pet.perchT = 1;
    }, { restart: true });
  }
  if (id === "puffer") {
    add(S, "puff", "Puff up into a ball", 6, (c) => {
      c.pet.puffT = c.t < 3.8 ? 1 : 0;
      go(c, c.t < 3.8 ? sp * 0.25 : 0);
    }, { restart: true });
  }
  if (id === "flounder") {
    add(S, "rest", "Lie on the sand (colors fade to match)", 10, (c) => { c.pet.restT = 1; low(c); });
    add(S, "glide", "Glide low over the sand (fins ripple)", 6, (c) => { low(c); go(c, sp); });
  }
  if (id === "seahorse") {
    add(S, "hitch", "Hitch on and hold still", 5, (c) => { c.pet.holdT = 1; });
  }
  if (frog) {
    add(S, "rest", "Rest on the bottom", 6, (c) => { c.pet.restT = 1; low(c); });
    add(S, "sniff", "Sniff along the gravel (nose down)", 6, (c) => {
      c.pet.sniffT = 1;
      go(c, sp * 0.4, Math.sin(c.t * 0.9) * 0.8);
    });
  }
  if (turtle || axolotl) add(S, "rest", "Rest (legs idle)", 6, (c) => { c.pet.restT = 1; low(c); });
  if (frog || axolotl || turtle) {
    add(S, "beg", "Perk up at feeding time", 5, (c) => {
      c.pet.begging = true;
      if (turtle) low(c);
      go(c, sp * 0.3, 0, turtle ? 0 : 0.3);
    });
  }

  breedingActions(pet, add, go);

  add("Life", "die", "Die and float up belly-up", 7, () => {}, { fatal: true, restart: true, start: (c) => c.pet.die() });
  return out;
}

// ------------------------------------------------------------ crawlers

export function critterActions(pet: any, joints: Set<number>): Action[] {
  const d = pet.def;
  const c0 = d.crawl;
  const shrimp = d.kind === "shrimp";
  const star = d.id === "nardoa" || d.id === "patiria";
  const legs = joints.has(1);
  const out: Action[] = [];
  const add = (group: string, id: string, label: string, duration: number, update: (c: Ctx) => void, more?: Partial<Action>) =>
    out.push({ id, group, label, duration, update, ...more });
  const feelers = joints.has(3) || joints.has(15);
  const still = [feelers && "feelers", joints.has(2) && "swimmerets"].filter(Boolean).join(" and ");
  if (d.id === "octopus") return octopusActions(pet);

  const M = "Movement";
  add(M, "idle", still ? `Stand (${still} sway)` : shrimp ? "Stand" : star ? "Lie still" : "Sit (eye stalks sway)", 6, () => {});
  add(M, "walk", legs ? "Walk (leg gait)" : star ? "Glide on tube feet" : "Glide on its foot", 6, (c) => { c.drive.speed = c0.speed * 1.6; });
  if (d.crawl) add(M, "dash", legs ? "Scuttle (player speed)" : "Crawl fast (player speed)", 5, (c) => { c.drive.speed = shrimp ? Math.max(0.4, c0.speed * 3.2) : c0.speed * 2.4; });
  add(M, "turnL", "Turn left", 4, (c) => { c.drive.speed = c0.speed; c.drive.turn = Math.min(1.6, c0.turn); });
  add(M, "turnR", "Turn right", 4, (c) => { c.drive.speed = c0.speed; c.drive.turn = -Math.min(1.6, c0.turn); });
  if (c0.climb > 0) add(M, "climb", "Climb the glass (underside view)", 6, (c) => { c.drive.place = "glass"; c.drive.speed = c0.speed * 1.6; });
  if (c0.hop > 0) add(M, "swim", "Swim (legs tuck, swimmerets beat)", 5, (c) => { c.drive.place = "open"; c.drive.speed = d.speed; });

  if (c0.perch === "pick") {
    add("Grazing", "pickLeaf", "On an anubias (picks, then shuffles on)", 30, (c) => { c.drive.on = "anubias"; });
    add("Grazing", "pickMoss", "On java moss", 30, (c) => { c.drive.on = "moss"; });
    add("Grazing", "pickWood", "On driftwood", 30, (c) => { c.drive.on = "wood"; });
  }
  if (c0.perch === "fans") add("Grazing", "fanWood", "On driftwood, fans open in the current", 30, (c) => { c.drive.on = "wood"; });

  if (c0.perch) add("Molting", "molt", "Creep out of its old shell", 12, (c) => { c.drive.act = "molt"; }, { restart: true });
  if (c0.perch === "pick") add("Molting", "shell", "Eat a shed shell", 24, (c) => { c.drive.act = "shell"; }, { restart: true });
  if (c0.digs) add("Burrow", "burrow", "Dig lump by lump, then live in it", 600, (c) => { c.drive.act = "burrow"; });

  const P = "Parts";
  if (feelers) add(P, "feelers", "Feeler sway", 4, () => {});
  if (joints.has(2)) add(P, "swimmerets", "Swimmeret beat (fast, as when swimming)", 4, (c) => { c.drive.place = "open"; });
  if (joints.has(4)) {
    const w: number = jointUniforms(pet)?.uClaw.value.w || 1;
    add(P, "claws", "Claws lift and wave", (Math.PI * 4) / w, () => {});
  }
  // the finger's pinch: pow(max(0, sin(uT * 1.1 + side * 2)), 6)
  if (joints.has(5)) add(P, "pinch", "Pincers pinch", (Math.PI * 2) / 1.1, () => {}, { restart: true, start: (c) => seek(c.pet, 1.1, 0, 0) });
  // the tail flick: pow(max(0, sin(uT * 0.45 + 1)), 10)
  if (joints.has(6)) add(P, "flick", "Tail lift and flick", 5, () => {}, { restart: true, start: (c) => seek(c.pet, 0.45, 1, Math.PI / 2 - 1.1) });
  if (joints.has(7) || joints.has(14)) add(P, "eyes", "Eyes swivel", 5, () => {});
  // the punch fires when the strike clock (uClaw.x) wraps round; calm, it advances 0.1 a second
  if (joints.has(8)) add(P, "punch", "Club punch", 2.5, () => {}, { restart: true, start: (c) => {
    const x = jointUniforms(c.pet)?.uClaw.value.x ?? 0;
    c.pet.model.animate(((1.999 - x) % 1) / 0.1, 0, 0, 0);
  } });
  if (pet.withdraws) add(P, "withdraw", "Duck into its shell and come out", 6, (c) => { c.pet.alarmT = c.t < 3 ? 1 : 0; }, { restart: true });
  breedingActions(pet, add, null);
  return out;
}

/** the octopus (species/pygmyOctopus.ts, models/critters/octopus.ts): arms posed in its shader, moods on its skin */
function octopusActions(pet: any): Action[] {
  const c0 = pet.def.crawl;
  const out: Action[] = [];
  const add = (group: string, id: string, label: string, duration: number, update: (c: Ctx) => void, more?: Partial<Action>) =>
    out.push({ id, group, label, duration, update, ...more });
  const M = "Movement";
  add(M, "idle", "Sit (arms stir, tips curled, breathing; fades to camouflage)", 8, () => {});
  add(M, "walk", "Crawl (waves pass down the arms, each reaching and pushing in turn)", 6, (c) => { c.drive.speed = c0.speed * 1.6; });
  add(M, "dash", "Crawl fast (player speed)", 5, (c) => { c.drive.speed = Math.max(0.4, c0.speed * 3.2); });
  add(M, "turnL", "Turn left", 4, (c) => { c.drive.speed = c0.speed; c.drive.turn = 1.6; });
  add(M, "turnR", "Turn right", 4, (c) => { c.drive.speed = c0.speed; c.drive.turn = -1.6; });
  add(M, "climb", "Climb the glass (suckers view)", 6, (c) => { c.drive.place = "glass"; c.drive.speed = c0.speed * 1.6; });
  add(M, "swim", "Jet (mantle first, arms trailing, mantle pumping)", 5, (c) => { c.drive.place = "open"; c.drive.speed = pet.def.speed; });
  const P = "Parts";
  add(P, "reach", "Reach out with one arm and feel about", 6, (c) => { c.pet.model.reachHold = c.t < 5 ? 1 : 0; }, { restart: true });
  add(P, "ink", "Startled: flush dark, squirt ink and jet off", 6, (c) => {
    c.pet.jetT = c.t < 1.3 ? 1 : 0;
    c.pet.alarmT = c.t < 1.3 ? 1 : 0;
    c.drive.place = c.t < 2.2 ? "open" : "floor";
    c.drive.speed = c.t < 1.3 ? pet.def.speed * 3.4 : c.t < 2.2 ? pet.def.speed : 0;
  }, { restart: true, start: (c) => c.pet.model.ink(new Vector3(0, 0.25, 0), new Vector3(0, 0, 1)) });
  return out;
}

// ------------------------------------------------------------ breeding (any species that has young)

type Add = (group: string, id: string, label: string, duration: number, update: (c: Ctx) => void, more?: Partial<Action>) => void;
type Go = (c: Ctx, speed: number, turn?: number, climb?: number) => void;

/**
 * How a species breeds, as the game shows it (config/species `breeds`; entities/pets pet.ts updateMood for the swelling,
 * fish.ts spawning() and guarding(); models/eggs.ts for the clutches). `go` is null for crawlers, which stay put.
 */
function breedingActions(pet: any, add: Add, go: Go | null) {
  const b = pet.def.breeds;
  if (!b) return;
  const B = "Breeding";
  const sp: number = pet.def.speed;
  // only the parent that carries them shows it (a guppy mother, a seahorse father, a berried female shrimp); the sex is
  // part of some looks (pick it above) and comes from the seed for others (try a new seed)
  const carrier = b.carrier ?? "f";
  const wrong = !!pet.sex && pet.sex !== carrier;
  const need = wrong ? ` (needs a ${carrier === "m" ? "male" : "female"}: change Sex or New seed)` : "";
  if (b.style === "livebearer") {
    const dad = carrier === "m";
    add(B, "brood", (dad ? "Pregnant father (his pouch swells)" : "Pregnant (belly swells, gravid spot darkens)") + need, 8, (c) => {
      if (!wrong) c.pet.brood = { t: Math.min(1, c.t / 7), sire: c.pet.variant };
    });
  }
  if (b.style === "berried") {
    add(B, "berried", "Berried (carries her eggs under her tail)" + need, 6, (c) => {
      if (!wrong) c.pet.brood = { t: 0.02 + 0.98 * Math.min(1, c.t / 5), sire: c.pet.variant };
    });
  }
  const e = b.eggs;
  if (b.style !== "eggs" || !e) return;
  if (go) {
    // a pair circles the spot tightly, quivering, fins spread, and the eggs appear as they lay them
    add(B, "spawn", "Spawn with a mate (circle the spot, fins spread)", 5, (c) => {
      c.pet.spawnT = 1;
      go(c, sp * 1.1, 3.4, Math.sin(c.t * 5) * 0.15);
      c.clutch?.(0, Math.min(1, c.t / 4.5));
    });
    if (e.guard) {
      add(B, "guard", `Guard the ${e.look === "nest" ? "bubble nest" : "eggs"} (hover, fan the fins)`, 8, (c) => {
        go(c, sp * 0.2, Math.sin(c.t * 1.3) * 1.4);
        c.clutch?.(0.3, 1);
      });
    }
  }
  if (e.dud) {
    add(B, "eggs", "Eggs (never hatch in fresh water)", 6, (c) => c.clutch?.(0, 1));
    return;
  }
  // the eggs darken as the young inside grow eyes, then hatch one by one
  add(B, "eggs", "Eggs develop and hatch", 8, (c) => {
    if (c.t < 5.5) c.clutch?.(c.t / 5.5, 1);
    else c.clutch?.(1, 1 - (c.t - 5.5) / 2.5);
  }, { restart: true });
}

// ------------------------------------------------------------ moods (they layer over any action)

export function moodsFor(pet: any): Mood[] {
  const fish = pet.def.kind === "fish";
  const out: Mood[] = [
    fish
      ? { id: "excited", label: "Excited / flared fins", apply: (p) => { p.galleryExcited = true; } }
      : { id: "excited", label: pet.def.id === "octopus" ? "Alarmed (flushes dark, dark clouds pass over it)" : pet.withdraws ? "Alarmed (tap on the glass)" : "Alarmed (claws up, tap on the glass)", apply: (p) => { p.alarmT = 1; } },
    { id: "stressed", label: "Stressed (washed out)", apply: (p) => { p.happiness = 0; } },
    { id: "weak", label: "Weak (health under 60)", apply: (p) => { p.health = 50; } },
    { id: "sick", label: fish ? "Sick (clamped, pale, listing)" : "Sick (pale, slow)", apply: (p) => { p.sick = true; } },
  ];
  if (!fish || pet.sleepsAtNight) out.push({ id: "sleep", label: pet.def.id === "octopus" ? "Resting in its den by day (arms coiled round it, camouflaged)" : "Asleep (faded, still)", apply: (p) => { p.sleeping = true; } });
  return out;
}

/** every timer and flag an action or mood may set, back to calm (done before each frame's update) */
export function calm(pet: any) {
  pet.happiness = 100;
  pet.health = 100;
  pet.sick = false;
  pet.sleeping = false;
  pet.begging = false;
  pet.feeding = false;
  if ("airless" in pet) pet.airless = false;
  pet.galleryExcited = false;
  pet.brood = null;
  pet.spawnT = 0;
  for (const k of ["chaseT", "displayT", "restT", "restPending", "sniffT", "perchT", "perchPending", "ledgeT", "puffT", "holdT", "holdPending", "alarmT"])
    if (k in pet) pet[k] = 0;
  if ("stand" in pet) pet.stand = 0;
  if ("flipped" in pet) pet.flipped = false;
  if ("basking" in pet) pet.basking = false;
  if ("jetT" in pet) pet.jetT = 0;
  if ("reachHold" in pet.model) pet.model.reachHold = 0;
}

/** where a turtle stands to count as walking on the bottom (see MuskTurtle.pose) */
export const floorY = (pet: Pet) => TANK.sand + pet.model.down;
