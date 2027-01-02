// Dev-only model gallery: every pet (with its looks, animations and moods) and every plant, decor piece and piece of gear, to orbit
// and zoom. `bun run gallery`, then http://localhost:3001. The production build (scripts/build.ts) bundles only the
// game's index.html, so nothing here ships.
import { Box3, Color, DirectionalLight, CircleGeometry, GridHelper, HemisphereLight, MathUtils, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CATALOG, SPECIES, SPECIES_IDS, TANK, itemWater, lookParts, normalizeVariant, petWater, randomVariant, setTankSize, variantName, withLookPart, type SpeciesId } from "#config";
import { createPet, type PetWorld } from "#entities/pets";
import type { PickSpot } from "#entities/pets/world";
import { fishFx } from "#models/fish/swimMaterial";
import { buildEggs, disposeEggs, showEggs, type EggModel } from "#models/eggs";
import { LUMPS } from "#config/burrows";
import { timeUniform } from "#scene/materials";
import { BurrowSystem } from "#systems/burrows";
import { MoltSystem } from "#systems/molts";
import { meshFor } from "#systems/items";
import { spotAt, spotsOn } from "#systems/pickSpots";
import { tankPicture } from "#models/gear/tankPicture";
import { JOINT_NAMES, calm, critterActions, fishActions, frogActions, floorY, jointKinds, moodsFor, type Action, type Drive, type Mood } from "./animations";

// a roomy box tank (not the round bowl a fresh save starts with), so nothing is clamped by glass
setTankSize("medium");

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = "") => {
  const e = document.createElement(tag);
  e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

// ------------------------------------------------------------------ scene
const canvas = $<HTMLCanvasElement>("view");
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new Scene();
const BG = { light: 0xa8dceb, dark: 0x0c1c24 };
scene.background = new Color(BG.light);
// the tank's own lights (scene/stage.ts)
scene.add(new HemisphereLight(0xffffff, 0xa9c9d2, 2.4));
const sun = new DirectionalLight(0xfff6e8, 0.55);
sun.position.set(2, 5, 4);
scene.add(sun);
const camera = new PerspectiveCamera(35, 1, 0.005, 200);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;

let grid: GridHelper | null = null;
let gridCell = 0.25;
const scroll = new Vector3();

function resize() {
  const { clientWidth: w, clientHeight: h } = $("stage");
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
resize(); // before the first view() frames a model
new ResizeObserver(resize).observe($("stage"));

// ------------------------------------------------------------------ what is shown
type Entry = { kind: "pet"; id: SpeciesId } | { kind: "item"; id: string };
interface Running<T> {
  item: T;
  loop: boolean;
  t: number;
}

let entry: Entry;
let variant = "";
let seed = 7;
/** how grown the pet is (Pet.grow): 1 grown, down to a newborn's size; held there (it doesn't grow up while shown) */
let grow = 1;
let pet: any = null;
let item: Object3D | null = null;
let actions: Action[] = [];
let moods: Mood[] = [];
let action: Running<Action> | null = null;
let mood: Running<Mood> | null = null;
const MOOD_SECONDS = 6;
let paused = false;
let rate = 1;
/** the pet's heading (radians about Y; +X to start, so the camera sees it side on) */
let yaw = Math.PI / 2;
let radius = 1;
const center = new Vector3();
let time = 0;

const world = { dt: 0, time: 0, temp: 25, oxygen: 100, obstacles: [], floorAt: () => (acting ? 0 : TANK.sand), standAt: () => TANK.sand, landAt: (x: number, z: number) => (acting === "burrow" ? burrows.over(x, z) : TANK.level), breederBox: () => false, nearestReef: () => false, pickAgain: readSpot, pickStep: nextSpot, eatHair: () => false } as unknown as PetWorld;

// ------------------------------------------------------------------ a plant or piece of wood for a shrimp to graze on
let prop: { id: string; mesh: Mesh } | null = null;
const moved = new Vector3();
/** where a point on the prop is now; false where nothing would stand in the tank */
function readSpot(s: PickSpot): boolean {
  if (!prop) return false;
  const spots = spotsOn(prop.mesh.geometry);
  if (s.n >= spots.n) return false;
  spotAt(spots, s.n, prop.mesh.matrixWorld, time, s.at, s.out);
  return s.at.y > 0.05 && s.out.y > 0.15;
}
/** the next point, as in the game (systems/items.ts pickStep) */
function nextSpot(s: PickSpot, ahead: Vector3, reach: number, out: PickSpot): boolean {
  let best = -1, top = -Infinity;
  out.uid = 1;
  for (let n = prop ? spotsOn(prop.mesh.geometry).n - 1 : -1; n >= 0; n--) {
    out.n = n;
    if (n === s.n || !readSpot(out)) continue;
    const d = out.at.distanceTo(s.at);
    if (d < reach * 0.25 || d > reach || out.out.dot(s.out) < 0.3) continue;
    const score = new Vector3().subVectors(out.at, s.at).dot(ahead) / d + Math.random() * 1.6;
    if (score > top) (top = score), (best = n);
  }
  out.n = best;
  return best >= 0 && readSpot(out);
}
/** the camera goes along with the pet */
function follow(to: Vector3) {
  const d = new Vector3().subVectors(to, moved);
  moved.copy(to);
  controls.target.add(d);
  camera.position.add(d);
}
function dropProp() {
  if (!prop) return;
  scene.remove(prop.mesh);
  prop = null;
  follow(new Vector3());
  if (grid) grid.visible = $<HTMLInputElement>("grid").checked;
}
/** put the pet on `id`, near its top and toward the camera */
function usePicks(id: string) {
  if (prop?.id === id) return;
  dropProp();
  const mesh = meshFor(id) as Mesh;
  scene.add(mesh);
  mesh.updateMatrixWorld(true);
  prop = { id, mesh };
  const s: PickSpot = { uid: 1, n: 0, plant: false, at: new Vector3(), out: new Vector3() };
  let best = 0, top = -Infinity;
  for (let n = spotsOn(mesh.geometry).n - 1; n >= 0; n--) {
    s.n = n;
    const score = readSpot(s) ? s.at.y + s.out.y + s.at.z * 0.5 : -Infinity;
    if (score > top) (top = score), (best = n);
  }
  for (const p of [pet.spot, pet.from]) {
    p.uid = 1;
    p.n = best;
    readSpot(p);
  }
  pet.along = 1;
  pet.rest = 2;
  pet.stay = Infinity;
  pet.ahead.set(1, 0, 0);
}

// ------------------------------------------------------------------ a patch of ground where the pet does as it does in the tank
const soil = new Mesh(new CircleGeometry(1.5, 64).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: 0x4a3222, roughness: 1 }));
const molts = new MoltSystem(() => 0);
const burrows = new BurrowSystem({ floor: () => 0, slope: (_x, _z, out) => out.set(0, 1, 0), mud: () => 0x4a3220, bare: () => true, level: () => -0.1, room: () => ({ x: 1.2, z: 1.2, round: false }) });
let acting = "";
Object.assign(world, {
  burrow: (f: { id: number }) => burrows.of(f.id), lumpSpot: burrows.lumpSpot.bind(burrows), dumpLump: burrows.dump.bind(burrows),
  shedShell: molts.add.bind(molts), moltNear: () => false, eatMolt: molts.eat.bind(molts),
  nearestSettled: () => false, nearestFood: () => false, nearestPlant: () => false, scrapsNear: () => false, hairNear: () => 0, pickSpot: () => false, baskingDeck: () => false,
});
function endAct() {
  if (!acting) return;
  acting = "";
  scene.remove(soil, molts.group, burrows.group);
  molts.clear();
  burrows.clear();
  if (pet?.def.crawl) {
    Object.assign(pet, { shed: 0, soft: 0, load: false, hole: null, sunk: 0, below: 0, rest: 0, task: "wander" });
    pet.model.body.position.set(0, 0, 0);
    pet.model.body.rotation.x = 0;
  }
}
/** set the scene for `what`, or run it a step */
function act(what: "burrow" | "molt" | "shell", dt: number, t: number) {
  if (acting !== what || t <= dt) {
    endAct();
    acting = what;
    scene.add(molts.group, burrows.group);
    pet.pos.set(0, 0, 0);
    pet.hd = yaw;
    pet.mode = "floor";
    if (what === "burrow") {
      scene.add(soil);
      burrows.add(0, 0, 0.9, 0, pet.id);
      pet.pos.set(-0.5, 0, 0.3);
    } else if (what === "molt") pet.shed = 5;
    else {
      molts.add(pet);
      molts.list[0].age = 5;
      pet.pos.x -= pet.model.length * 0.45;
      pet.pos.z += pet.model.length * 0.25;
      pet.soft = pet.shed = 0;
    }
  }
  if (what === "burrow") {
    if (pet.mode === "floor" && pet.task !== "den" && pet.task !== "haul" && pet.rest <= 0) pet.toBurrow(world);
    if (burrows.list[0]?.dug < LUMPS && pet.spell > 0) pet.spell = 9; // (no breaks)
    pet.moveAmt = pet.vel.length() > 0.005 ? 1 : pet.moveAmt;
    pet.think(world);
  } else if (what === "molt" && pet.shed > 0) pet.molts(world);
  else {
    pet.vel.set(0, 0, 0);
    if (what === "shell" && molts.list[0]) molts.list[0].left = 1 - t / 24;
  }
  pet.tick(dt);
  molts.update(dt);
  burrows.update(dt, [pet]);
}

function makePet(id: SpeciesId) {
  pet?.dispose();
  const def = SPECIES[id];
  pet = createPet({ id: 1, species: id, variant, seed, name: def.name, hunger: 90, happiness: 100, health: 100, x: 0, y: TANK.h / 2, z: 0, grow });
  // the "excited" mood: what each species calls excitement, or forced on
  let proto = Object.getPrototypeOf(pet), own: PropertyDescriptor | undefined;
  while (proto && !(own = Object.getOwnPropertyDescriptor(proto, "excitement"))) proto = Object.getPrototypeOf(proto);
  Object.defineProperty(pet, "excitement", { get: () => (pet.galleryExcited ? 1 : own!.get!.call(pet)) });
  yaw = Math.PI / 2;
  pet.hd = yaw;
  pet.vel.set(0, 0, 0);
  pet.model.root.rotation.set(0, yaw, 0);
  pet.pos.set(0, 0, 0);
  scene.add(pet.model.root);
}

function select(next: Entry, keepLook = false) {
  const same = entry?.kind === next.kind && entry.id === next.id;
  entry = next;
  action = mood = null;
  if (item) scene.remove(item);
  item = null;
  dropClutch();
  dropProp();
  endAct();
  pet?.dispose();
  pet = null;
  scroll.set(0, 0, 0);

  if (next.kind === "pet") {
    if (!keepLook && !same) variant = normalizeVariant(next.id, undefined);
    if (!same) grow = 1;
    makePet(next.id);
    const m = pet.model;
    radius = Math.max(m.total, m.up + m.down, 0.1) * 0.62;
    center.set(0, (m.up - m.down) / 2, 0);
    if (pet.def.kind === "frog") {
      actions = frogActions(pet);
    } else if (pet.def.kind === "fish") {
      actions = fishActions(pet);
    } else {
      actions = critterActions(pet, jointKinds(pet));
    }
    moods = moodsFor(pet);
  } else {
    item = next.id.startsWith("tank") ? tankPicture(next.id) : meshFor(next.id);
    const box = new Box3().setFromObject(item);
    box.getCenter(center);
    radius = box.getSize(new Vector3()).length() / 2;
    scene.add(item);
    actions = [];
    moods = [];
  }
  placeGrid();
  if (!same) view("quarter");
  renderPanel();
  markList();
  history.replaceState(null, "", `#${next.kind}/${next.id}${next.kind === "pet" ? "/" + variant : ""}`);
}

function placeGrid() {
  if (grid) {
    scene.remove(grid);
    grid.dispose();
  }
  gridCell = Math.max(0.05, radius / 3);
  grid = new GridHelper(gridCell * 24, 24, 0x5b8f9c, 0x7fb3c0);
  const y = entry.kind === "pet" ? (pet.def.kind === "fish" ? -pet.model.down - radius * 0.15 : pet.def.kind === "frog" ? -pet.model.down : 0) : new Box3().setFromObject(item!).min.y;
  grid.position.y = y - 0.002;
  grid.visible = $<HTMLInputElement>("grid").checked;
  scene.add(grid);
}

/** which of the camera buttons the picture is from ("" once it was turned by hand) */
let shownView = "";
const markView = () => { for (const b of $("views").querySelectorAll("button")) b.classList.toggle("on", b.dataset.view === shownView); };
controls.addEventListener("start", () => {
  shownView = "";
  markView();
});
/** look at the model from a side, relative to the way it faces */
function view(name: string) {
  const dist = (radius / Math.sin(MathUtils.degToRad(camera.fov / 2))) * Math.max(1.05, 1.05 / camera.aspect);
  const fwd = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  if (entry.kind === "item") fwd.set(1, 0, 0); // items face the front glass (+Z)
  const side = new Vector3(-fwd.z, 0, fwd.x);
  const up = new Vector3(0, 1, 0);
  const dir =
    name === "side" ? side
    : name === "front" ? (entry.kind === "pet" ? fwd : new Vector3(0, 0, 1))
    : name === "top" ? up.clone().addScaledVector(side, 0.001)
    : name === "below" ? up.clone().negate().addScaledVector(side, 0.001)
    : side.clone().addScaledVector(fwd, 0.6).addScaledVector(up, 0.4);
  controls.target.copy(center).add(moved);
  camera.position.copy(controls.target).addScaledVector(dir.normalize(), dist);
  shownView = name;
  markView();
  controls.minDistance = radius * 0.25;
  controls.maxDistance = radius * 14;
  controls.update();
}

// ------------------------------------------------------------------ playing
function playAction(a: Action, loop: boolean) {
  const stop = action?.item === a && action.loop === loop;
  if (action?.item.fatal) revive();
  action = stop ? null : { item: a, loop, t: 0 };
  if (action) begin(action);
  markRows();
}
function begin(r: Running<Action>) {
  r.t = 0;
  if (r.item.fatal && pet.dead) revive();
  r.item.start?.({ pet, drive: still(), t: 0, dt: 0 });
}
function playMood(m: Mood, loop: boolean) {
  mood = mood?.item === m && mood.loop === loop ? null : { item: m, loop, t: 0 };
  markRows();
}
/** after a death: a fresh one, facing the same way */
function revive() {
  const heading = yaw;
  makePet(entry.id as SpeciesId);
  yaw = pet.hd = heading;
  pet.model.root.rotation.set(0, yaw, 0);
}

const still = (): Drive => ({ speed: 0, turn: 0, climb: 0, place: "open" });

// ------------------------------------------------------------------ a clutch of eggs beside the pet (breeding actions)
let clutch: { model: EggModel; n: number; at: Vector3 } | null = null;
let clutchShown = false;

/** the species' clutch, laid where it would be in the tank: under the surface for a bubble nest or floating plants,
 *  else on the ground just ahead of the pet. It stays put in the world while the pet swims on (the grid scrolls). */
function showClutch(t: number, left: number) {
  const e = pet.def.breeds?.eggs;
  if (!e) return;
  clutchShown = true;
  if (!clutch) {
    const n = e.count[1];
    const high = e.site === "surface" || e.site === "floaters";
    const model = buildEggs(e, n, seed, new Vector3(0, high ? -1 : 1, 0));
    const fwd = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const ground = pet.def.kind === "fish" ? -pet.model.down - radius * 0.15 : 0;
    const at = high ? new Vector3(0, pet.model.up + radius * 0.25, 0) : fwd.multiplyScalar(radius * 1.05).setY(ground);
    clutch = { model, n, at: at.add(scroll) };
    scene.add(model.root);
  }
  clutch.model.root.position.copy(clutch.at).sub(scroll).setY(clutch.at.y);
  showEggs(clutch.model, Math.round(clutch.n * left), t);
}
function dropClutch() {
  if (!clutch) return;
  disposeEggs(clutch.model);
  clutch = null;
}

function stepPet(dt: number) {
  const drive = still();
  // a chosen age stays put (growUp would otherwise creep toward grown)
  if (!pet.dead) pet.grow = grow;
  clutchShown = false;
  if (!pet.dead) calm(pet);
  if (action) {
    action.t += dt;
    if (action.t >= action.item.duration) {
      if (!action.loop) {
        if (action.item.fatal) revive();
        action = null;
        markRows();
      } else if (action.item.restart) begin(action);
    }
  }
  if (mood) {
    mood.t += dt;
    if (!mood.loop && mood.t >= MOOD_SECONDS) {
      mood = null;
      markRows();
    }
  }

  world.dt = dt;
  world.time = time;
  if (pet.dead) {
    dropClutch();
    dropProp();
    const y = Math.min(radius, pet.deadFor * 0.28 * radius);
    pet.pos.set(0, TANK.h / 2, 0);
    pet.updateDead(world);
    pet.pos.set(0, pet.def.kind === "frog" ? 0 : y, 0); // a frog lies on the ground
    return;
  }

  mood?.item.apply(pet);
  action?.item.update({ pet, drive, t: action.t, dt, clutch: showClutch });
  if (!clutchShown) dropClutch();
  if (!drive.on) dropProp();
  if (!drive.act) endAct();
  yaw = MathUtils.euclideanModulo(yaw + drive.turn * dt, Math.PI * 2);
  const vigor = pet.computeVigor(SPECIES[entry.id as SpeciesId].tempMin, 100);
  pet.updateSleep(dt);
  pet.updateMood(dt);

  if (pet.def.kind === "frog") {
    pet.hd = yaw;
    if (pet.hopT > 0 && (pet.hopT += dt / 0.34) >= 1) pet.hopT = 0;
    if (pet.strike > 1.5) pet.strike = -1; // (tick runs the strike on)
    pet.was.set(0, 0, 0);
    pet.pos.set(Math.sin(yaw) * drive.speed * dt, 0, Math.cos(yaw) * drive.speed * dt);
    scroll.x += pet.pos.x;
    scroll.z += pet.pos.z;
    pet.tick(dt);
    pet.pos.set(0, pet.hopT > 0 ? Math.sin(Math.PI * pet.hopT) * 0.1 : 0, 0);
    pet.orient(dt, null);
    pet.afloat = false;
  } else if (pet.def.kind === "fish") {
    const speed = drive.speed * pet.stroke(dt) * vigor * (pet.sleeping ? 0.25 : 1);
    const k = Math.sqrt(1 - drive.climb * drive.climb);
    pet.vel.set(Math.sin(yaw) * speed * k, speed * drive.climb, Math.cos(yaw) * speed * k);
    pet.pos.set(0, drive.place === "floor" ? floorY(pet) : TANK.h / 2, 0);
    pet.target.copy(pet.pos);
    // a standing pet still faces its heading (integrate only turns one that moves)
    scroll.x += pet.vel.x * dt;
    scroll.z += pet.vel.z * dt;
    pet.integrate(world);
    pet.pos.set(0, 0, 0);
  } else if (drive.act) {
    act(drive.act, dt, action?.t ?? 0);
  } else if (drive.on) {
    usePicks(drive.on);
    pet.mode = "on";
    pet.perched(world, pet.def.crawl.speed * vigor, pet.def.crawl.turn);
    pet.tick(dt);
    pet.orient(dt, null);
    follow(pet.pos);
  } else {
    const speed = drive.speed * vigor;
    const glass = drive.place === "glass";
    pet.mode = glass ? "front" : drive.place === "open" && action && ["swim", "swimmerets", "ink"].includes(action.item.id) ? "swim" : "deck";
    pet.hd = glass ? Math.PI / 2 : yaw;
    pet.vel.set(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed);
    pet.pos.set(0, 0, 0);
    pet.tick(dt);
    pet.orient(dt, null);
    if (!glass) {
      scroll.x += pet.vel.x * dt;
      scroll.z += pet.vel.z * dt;
    }
  }
  pet.updateTint();
}

let last = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = paused ? 0 : Math.min(0.05, (now - last) / 1000) * rate;
  last = now;
  if (dt > 0) {
    time += dt;
    timeUniform.value = time;
    fishFx.time.value = time;
    if (pet) stepPet(dt);
  }
  if (grid) {
    grid.visible = !prop && acting !== "burrow" && $<HTMLInputElement>("grid").checked;
    grid.position.x = -MathUtils.euclideanModulo(scroll.x, gridCell);
    grid.position.z = -MathUtils.euclideanModulo(scroll.z, gridCell);
  }
  showNow();
  controls.update();
  renderer.render(scene, camera);
}

// ------------------------------------------------------------------ the list
interface ListItem {
  entry: Entry;
  name: string;
  note: string;
  group: string;
  button: HTMLButtonElement;
}
const list: ListItem[] = [];

function lookCount(id: SpeciesId) {
  const seen = new Set<string>();
  const walk = (v: string) => {
    if (seen.has(v)) return;
    seen.add(v);
    for (const part of lookParts(id, v)) for (const o of part.options) walk(withLookPart(id, v, part.key, o.id));
  };
  walk(normalizeVariant(id, undefined));
  return seen.size;
}

function buildList() {
  const push = (entry: Entry, name: string, note: string, group: string) => {
    const button = el("button");
    button.type = "button";
    button.append(el("span", name), el("small", note));
    button.onclick = () => {
      select(entry);
      $("list").classList.remove("open");
    };
    list.push({ entry, name, note, group, button });
  };
  for (const [water, title] of [["fresh", "Freshwater pets"], ["salt", "Saltwater pets"]] as const)
    for (const id of SPECIES_IDS.filter((s) => petWater(s) === water)) {
      const n = lookCount(id);
      push({ kind: "pet", id }, SPECIES[id].name, n > 1 ? `${n} looks` : "", title);
    }
  for (const [kind, title] of [["plant", "Plants"], ["decor", "Decor"], ["gear", "Gear"]] as const)
    for (const c of CATALOG.filter((c) => c.kind === kind)) push({ kind: "item", id: c.id }, c.name, itemWater(c) === "salt" ? "salt" : "", title);
  for (const [group, label] of [["", "All"], ["Freshwater pets", "Fresh"], ["Saltwater pets", "Salt"], ["Plants", "Plants"], ["Decor", "Decor"], ["Gear", "Gear"]]) {
    const b = el("button", label);
    b.type = "button";
    b.dataset.group = group;
    b.onclick = () => {
      only = group;
      filterList();
    };
    $("filters").append(b);
  }
  filterList();
}

/** which part of the list is shown ("" all of it) */
let only = "";
let shown: ListItem[] = [];
function filterList() {
  const q = $<HTMLInputElement>("search").value.trim().toLowerCase(), box = $("entries");
  shown = list.filter((l) => (!only || l.group === only) && `${l.name} ${l.group} ${l.entry.id}`.toLowerCase().includes(q));
  box.replaceChildren();
  for (const group of new Set(shown.map((l) => l.group))) {
    const inGroup = shown.filter((l) => l.group === group), head = el("h2", group);
    head.append(el("small", String(inGroup.length)));
    box.append(head, ...inGroup.map((l) => l.button));
  }
  if (!shown.length) box.append(el("p", "No model has that name. Try a shorter word, or show All."));
  for (const b of $("filters").querySelectorAll("button")) {
    b.classList.toggle("on", b.dataset.group === only);
    b.setAttribute("aria-pressed", String(b.dataset.group === only));
  }
}
/** the model before or after this one, in the list as it is filtered */
function step(by: 1 | -1) {
  const at = shown.findIndex((l) => l.entry.kind === entry.kind && l.entry.id === entry.id);
  const to = shown[at < 0 ? 0 : (at + by + shown.length) % shown.length];
  if (to) select(to.entry);
}
const markList = () => {
  for (const l of list) {
    const on = l.entry.kind === entry.kind && l.entry.id === entry.id;
    l.button.classList.toggle("on", on);
    if (on) l.button.scrollIntoView({ block: "nearest" });
  }
};

// ------------------------------------------------------------------ the panel
let rows: { key: Action | Mood; once: HTMLButtonElement; loop: HTMLButtonElement }[] = [];

function row(key: Action | Mood, label: string, play: (loop: boolean) => void) {
  // (the whole name loops it; what is in brackets in its label goes on a second line)
  const div = el("div", "", "row"), [, name, more] = label.match(/^([^(]+?)\s*(?:\((.*)\))?$/) ?? [, label];
  const loop = el("button", name, "loop"), once = el("button", "Once", "once");
  if (more) loop.append(el("small", more[0].toUpperCase() + more.slice(1)));
  once.type = loop.type = "button";
  once.ariaLabel = `${name}, once`;
  once.onclick = () => play(false);
  loop.onclick = () => play(true);
  div.dataset.id = key.id;
  div.append(loop, once);
  rows.push({ key, once, loop });
  return div;
}

function markRows() {
  for (const r of rows) {
    const run = action?.item === r.key ? action : mood?.item === r.key ? mood : null;
    r.once.classList.toggle("on", !!run && !run.loop);
    r.loop.classList.toggle("on", !!run && run.loop);
  }
}

function showNow() {
  const parts = [action && `${action.item.label}${action.loop ? " (loop)" : ""}`, mood && `${mood.item.label}${mood.loop ? " (loop)" : ""}`].filter(Boolean);
  $("now").classList.toggle("idle", !parts.length);
  if (!parts.length) {
    $("nowText").textContent = entry.kind === "pet" ? "Standing by. Pick an animation to loop it." : "Drag to turn it, scroll or pinch to zoom.";
    ($("progress").firstElementChild as HTMLElement).style.width = "0";
    return;
  }
  $("nowText").textContent = parts.join("  +  ");
  const run = action ?? mood!;
  const dur = action ? action.item.duration : MOOD_SECONDS;
  ($("progress").firstElementChild as HTMLElement).style.width = `${((run.t % dur) / dur) * 100}%`;
}

const triangles = (o: Object3D) => {
  let n = 0;
  o.traverse((m) => { if (m instanceof Mesh) n += (m.geometry.index?.count ?? m.geometry.getAttribute("position").count) / 3; });
  return Math.round(n).toLocaleString("en");
};

function renderPanel() {
  rows = [];
  const looks = $("looks"), acts = $("actions"), md = $("moods");
  looks.replaceChildren();
  acts.replaceChildren();
  md.replaceChildren();

  const facts = (...all: [string, string | undefined][]) => $("facts").replaceChildren(...all.filter(([, v]) => v).flatMap(([k, v]) => [el("dt", k), el("dd", v)]));
  if (entry.kind === "item") {
    const c = CATALOG.find((x) => x.id === entry.id)!;
    $("name").textContent = c.name;
    $("sub").textContent = c.scientific ?? "";
    $("blurb").textContent = c.blurb;
    const size = new Box3().setFromObject(item!).getSize(new Vector3()), cm = (v: number) => Math.round(v * 10);
    facts(["Size", `${cm(size.x)} × ${cm(size.z)} cm, ${cm(size.y)} cm tall`], ["Water", itemWater(c) === "salt" ? "Salt" : undefined], ["Triangles", triangles(item!)]);
    if (c.kind === "plant") looks.append(el("p", "Plants sway with the current all the time.", "note"));
    return;
  }

  const id = entry.id;
  const def = SPECIES[id];
  $("name").textContent = def.name;
  $("sub").textContent = def.scientific;
  const joints = def.kind === "fish" ? [] : [...jointKinds(pet)].sort().map((k) => JOINT_NAMES[k]);
  $("blurb").textContent = def.blurb;
  facts(
    ["Length", `${+(pet.model.length * 10).toFixed(1)} cm`],
    ["Water", `${petWater(id) === "salt" ? "Salt" : "Fresh"}, ${def.tempMin}–${def.tempMax} °C`],
    ["Moves", [...new Set(joints.filter(Boolean))].join(", ")],
    ["Triangles", triangles(pet.model.root)],
  );

  looks.append(el("h2", "Look"));
  const restyle = () => select(entry, true);
  for (const part of lookParts(id, variant)) {
    const label = el("label", part.label, "field");
    const sel = el("select");
    for (const o of part.options) sel.append(new Option(o.name, o.id, false, o.id === part.value));
    sel.onchange = () => {
      variant = withLookPart(id, variant, part.key, sel.value);
      restyle();
    };
    label.append(sel);
    looks.append(label);
  }
  // age: a newborn (the species' own birth size, see `breeds.born`), half grown, or grown; young looks show (a
  // tadpole, a plain young guppy) and fry are see-through and colorless
  if (def.breeds) {
    const born = def.breeds.born ?? (def.kind === "fish" ? 0.22 : 0.4);
    const ages: [string, number][] = [["Grown", 1], ["Young", 0.6], ["Newborn", born]];
    const label = el("label", "Age", "field");
    const sel = el("select");
    for (const [name, g] of ages) sel.append(new Option(name, String(g), false, Math.abs(g - grow) < 1e-6));
    if (!ages.some(([, g]) => Math.abs(g - grow) < 1e-6)) sel.value = "1";
    sel.onchange = () => {
      grow = +sel.value;
      restyle();
      view("quarter"); // frame the new size
    };
    label.append(sel);
    looks.append(label);
  }
  const bar = el("div", "", "bar");
  const button = (text: string, fn: () => void) => {
    const b = el("button", text);
    b.type = "button";
    b.onclick = fn;
    bar.append(b);
  };
  if (lookParts(id, variant).length) button("Random look", () => { variant = randomVariant(id); restyle(); });
  button("New seed", () => { seed = 1 + Math.floor(Math.random() * 1e6); restyle(); });
  looks.append(el("p", `${variantName(id, variant)}, seed ${seed} (its size and markings)`, "note"), bar);

  acts.append(el("h2", "Animations"));
  let group = "";
  for (const a of actions) {
    if (a.group !== group) acts.append(el("h3", (group = a.group)));
    acts.append(row(a, a.label, (loop) => playAction(a, loop)));
  }
  md.append(el("h2", "Mood"));
  md.append(el("p", "Plays on top of an animation.", "note"));
  for (const m of moods) md.append(row(m, m.label, (loop) => playMood(m, loop)));
}

// ------------------------------------------------------------------ controls
$<HTMLInputElement>("search").oninput = filterList;
$("menu").onclick = () => $("list").classList.toggle("open");
canvas.addEventListener("pointerdown", () => $("list").classList.remove("open"));
for (const b of $("views").querySelectorAll("button")) b.onclick = () => view(b.dataset.view!);
$("pause").onclick = () => {
  paused = !paused;
  $("pause").textContent = paused ? "Resume" : "Pause";
  $("pause").classList.toggle("on", paused);
};
$("stop").onclick = () => {
  if (action?.item.fatal) revive();
  action = mood = null;
  markRows();
};
$<HTMLInputElement>("speed").oninput = (e) => {
  rate = +(e.target as HTMLInputElement).value;
  $("speedOut").textContent = `${rate}×`;
};
$<HTMLInputElement>("grid").onchange = () => {}; // (read every frame)
$<HTMLInputElement>("lamp").onchange = (e) => { fishFx.light.value = (e.target as HTMLInputElement).checked ? 1 : 0; };
$<HTMLInputElement>("blue").onchange = (e) => { fishFx.blue.value = (e.target as HTMLInputElement).checked ? 1 : 0; };
$<HTMLInputElement>("dark").onchange = (e) => (scene.background as Color).setHex((e.target as HTMLInputElement).checked ? BG.dark : BG.light);

$("prev").onclick = () => step(-1);
$("next").onclick = () => step(1);
$("shot").onclick = () => {
  const a = el("a");
  renderer.render(scene, camera);
  a.href = canvas.toDataURL("image/png");
  a.download = `${entry.id}${action ? `-${action.item.id}` : ""}.png`;
  a.click();
};
window.addEventListener("keydown", (e: KeyboardEvent) => {
  const at = e.target as HTMLElement, search = $<HTMLInputElement>("search");
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (at === search) {
    if (e.key === "Escape") search.blur();
    if (e.key === "Enter" && shown[0]) select(shown[0].entry), search.blur();
    return;
  }
  if (at.tagName === "SELECT") return;
  const cam = ["quarter", "side", "front", "top", "below"][+e.key - 1];
  if (cam) view(cam);
  else if (e.key === "/") search.focus(), search.select();
  else if (e.key === "[") step(-1);
  else if (e.key === "]") step(1);
  else if (e.key === "Escape") $("stop").click();
  else if (e.key === " " && at.tagName !== "BUTTON" && at.tagName !== "INPUT") $("pause").click();
  else return;
  e.preventDefault();
});

buildList();
const [, kind, id, look] = location.hash.match(/^#(pet|item)\/([^/]+)\/?(.*)$/) ?? [];
const found = list.find((l) => l.entry.kind === kind && l.entry.id === id);
if (found?.entry.kind === "pet") variant = normalizeVariant(found.entry.id, look);
select(found?.entry ?? list[0].entry, true);
view("quarter");
requestAnimationFrame(frame);

(window as unknown as { __gallery: unknown }).__gallery = {
  list: list.map((l) => l.entry),
  select,
  view,
  /** look from an angle (degrees round it from the front, and up), `near` times as close as the views, at a point (default: its middle) */
  look(round: number, up: number, near = 1, x = center.x, y = center.y, z = center.z) {
    const a = MathUtils.degToRad(round), e = MathUtils.degToRad(up);
    controls.minDistance = 0;
    controls.target.set(x, y, z);
    camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(radius / Math.sin(MathUtils.degToRad(camera.fov / 2)) / near).add(controls.target);
    controls.update();
  },
  /** the burrow of the Burrow action: to jump ahead */
  burrows,
  seed(n: number) { seed = n; select(entry, true); },
  play: (id: string, loop = true) => playAction(actions.find((a) => a.id === id)!, loop),
  mood: (id: string, loop = true) => playMood(moods.find((m) => m.id === id)!, loop),
  get actions() { return actions.map((a) => a.id); },
  get moods() { return moods.map((m) => m.id); },
  get pet() { return pet; },
  step: (seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) { time += 1 / 60; if (pet) stepPet(1 / 60); } controls.update(); renderer.render(scene, camera); },
};
