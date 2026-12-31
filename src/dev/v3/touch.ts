// The touch test: one Vallisneria, and an animal pushing through it. Leave it swimming by itself, or drag it with a finger
// or the mouse. The plant and the animals are the game's own models; only the bending is new (bend.ts).
import {
  CapsuleGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry, Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { SpeciesId } from "#config";
import { buildFish, type FishModel } from "#models/fish";
import { plantGeometry } from "#models/items";
import { plantSkin, timeUniform } from "#scene/materials";
import { detail, waterLine } from "#scene/surfaceDetail";
import { Bendy, STEP, type Capsule } from "./bend";

if (!(window as unknown as { __v3safe?: boolean }).__v3safe) throw new Error("guard.js didn't run.");
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const renderer = new WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
document.body.prepend(renderer.domElement);
const scene = new Scene();
scene.background = new Color(0x2c6f82);
scene.fog = new Fog(0x2c6f82, 9, 22);
const camera = new PerspectiveCamera(32, 1, 0.05, 60);
camera.position.set(1.6, 2.5, 8.4);
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.target.set(0, 1.6, 0);
orbit.enableDamping = true;
orbit.maxPolarAngle = 1.55;
orbit.maxDistance = 16;
detail.value = 1;
waterLine.value = 4;
scene.add(new HemisphereLight(0xd4ecf4, 0x6a8074, 2));
const sun = new DirectionalLight(0xffedcf, 3);
sun.position.set(-3, 9, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 22 });
sun.shadow.normalBias = 0.025;
sun.shadow.bias = -0.0004;
scene.add(sun);
const ground = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: 0xc9a978, roughness: 1 }));
ground.receiveShadow = true;
scene.add(ground);

// ------------------------------------------------------------------ plants
interface Plant { mesh: Mesh; bend: Bendy }
const plants: Plant[] = [];
const model = plantGeometry("grass");
function addPlant(x: number, z: number, turn: number) {
  const g = model.clone(), mesh = new Mesh(g, plantSkin(g));
  mesh.position.set(x, 0, z);
  mesh.rotation.y = turn;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.updateMatrixWorld();
  scene.add(mesh);
  plants.push({ mesh, bend: new Bendy(g) });
}
addPlant(0, 0, 0);

// ------------------------------------------------------------------ animals
interface Animal { m: FishModel; pos: Vector3; to: Vector3; vel: Vector3; yaw: number; bend: number; phase: number; beat: number; caps: Capsule[]; bars: Group; path: (t: number, out: Vector3) => void }
const animals: Animal[] = [];
const barMat = new MeshBasicMaterial({ color: 0xffd34d, wireframe: true, transparent: true, opacity: 0.55, depthTest: false });
const LOOKS: Partial<Record<SpeciesId, string>> = { angel: "zebra", tetra: "neon", bala: "classic" };

/** the simple rounded shapes that stand for an animal's body, in its own space (nose at +z): a bar from nose to tail, and
 *  for a tall fish another from its top fin to its bottom one */
function shapes(m: FishModel): [Vector3, Vector3, number][] {
  const thick = Math.max(0.04, m.girth ?? m.length * 0.12), nose = m.noseZ, tail = m.noseZ - m.length;
  const out: [Vector3, Vector3, number][] = [[new Vector3(0, 0, nose - thick), new Vector3(0, 0, tail + thick), thick]];
  if (m.up + m.down > m.length * 0.7) {
    const slim = thick * 0.55, z = (nose + tail) / 2 - m.length * 0.05;
    out.push([new Vector3(0, m.up * 0.42, z), new Vector3(0, -m.down * 0.42, z), thick * 0.8], [new Vector3(0, m.up - slim, z - m.length * 0.3), new Vector3(0, m.up * 0.42, z), slim], [new Vector3(0, -m.down * 0.42, z), new Vector3(0, -m.down * 0.8, z - m.length * 0.2), slim]);
  }
  return out;
}
const locals = new WeakMap<Capsule, [Vector3, Vector3]>();
function addAnimal(id: SpeciesId, seed: number, path: Animal["path"]) {
  const m = buildFish(id, LOOKS[id] ?? "", seed), bars = new Group(), caps: Capsule[] = [];
  for (const [a, b, r] of shapes(m)) {
    const c: Capsule = { a: new Vector3(), b: new Vector3(), r, v: new Vector3() };
    locals.set(c, [a, b]);
    caps.push(c);
    const bar = new Mesh(new CapsuleGeometry(r, a.distanceTo(b), 4, 10), barMat);
    bar.position.copy(a).add(b).multiplyScalar(0.5);
    bar.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize());
    bars.add(bar);
  }
  bars.visible = $<HTMLInputElement>("bars").checked;
  m.root.traverse((o) => (o.castShadow = o.receiveShadow = true));
  scene.add(m.root, bars);
  const pos = new Vector3();
  path(0, pos);
  animals.push({ m, pos, to: pos.clone(), vel: new Vector3(), yaw: 0, bend: 0, phase: seed, beat: id === "angel" ? 3.2 : id === "bala" ? 5 : 9, caps, bars, path });
}
/** a loop through the plant and round again */
const loop = (seed: number, wide: number, high: number, pace: number) => (t: number, out: Vector3) => {
  const a = t * pace + seed * 2.4;
  out.set(Math.sin(a) * wide, high + Math.sin(a * 0.7 + seed) * 0.35, Math.sin(a * 2) * 0.75);
};
function clearAnimals() {
  for (const f of animals) {
    scene.remove(f.m.root, f.bars);
    for (const b of f.bars.children) (b as Mesh).geometry.dispose();
  }
  animals.length = 0;
}
function choose(what: string) {
  clearAnimals();
  for (const p of plants.splice(1)) {
    scene.remove(p.mesh);
    p.mesh.geometry.dispose();
  }
  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-animal]")) b.setAttribute("aria-pressed", String(b.dataset.animal === what));
  if (what === "crowd") {
    // the most the big tank would ask of it: 6 of these plants and 50 animals
    for (const [x, z, r] of [[-4.4, -0.6, 1], [-2.3, 0.5, 2], [2.2, -0.5, 3], [4.3, 0.4, 4], [0.4, -2.2, 5]]) addPlant(x, z, r);
    for (let i = 0; i < 50; i++) {
      const kind = i < 6 ? "angel" : i < 10 ? "bala" : "tetra", x = ((i * 0.618) % 1) * 9 - 4.5;
      const go = loop(i, 1.6 + (i % 5) * 0.4, 0.7 + (i % 7) * 0.33, 0.28 + (i % 4) * 0.05);
      addAnimal(kind, i + 1, (t, out) => {
        go(t, out);
        out.x += x * 0.55;
      });
    }
  } else addAnimal(what as SpeciesId, 7, loop(0.35, 2.6, what === "tetra" ? 1.5 : 1.75, what === "bala" ? 0.6 : 0.36));
}

const _face = new Vector3(), _was = new Vector3();
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
let clock = 0, held: Animal | null = null;
function swim(f: Animal, dt: number) {
  _was.copy(f.pos);
  if (held !== f) f.path(clock, f.to);
  // it eases after its goal, no faster than it could really swim
  f.pos.addScaledVector(_face.subVectors(f.to, f.pos).multiplyScalar(1 - Math.exp(-dt * 5)).clampLength(0, 5 * dt), 1);
  f.pos.y = Math.max(f.m.down + 0.05, f.pos.y);
  f.vel.lerp(_face.subVectors(f.pos, _was).divideScalar(dt), 0.25);
  const speed = f.vel.length();
  if (speed > 0.08) {
    const turn = wrap(Math.atan2(f.vel.x, f.vel.z) - f.yaw), by = turn * (1 - Math.exp(-dt * 5));
    f.yaw = wrap(f.yaw + by);
    f.bend += ((by / dt) * 0.12 - f.bend) * 0.15;
  } else f.bend *= 0.95;
  f.phase += dt * f.beat * (0.5 + Math.min(2, speed));
  const u = f.m.uniforms, curl = Math.max(-0.5, Math.min(0.5, f.bend));
  u.uPhase.value = f.phase;
  u.uAmp.value = 0.02 + Math.min(0.07, speed * 0.045);
  u.uBend.value = curl * 0.7;
  if (u.uHead) u.uHead.value = curl;
  u.uPec.value = 1 - Math.min(1, speed);
  f.m.root.position.copy(f.pos);
  f.m.root.rotation.set(0, f.yaw, 0);
  f.bars.position.copy(f.pos);
  f.bars.rotation.copy(f.m.root.rotation);
  f.bars.updateMatrixWorld();
  for (const c of f.caps) {
    const [a, b] = locals.get(c)!;
    c.a.copy(a).applyMatrix4(f.bars.matrixWorld);
    c.b.copy(b).applyMatrix4(f.bars.matrixWorld);
    c.v.copy(f.vel);
  }
}

// ------------------------------------------------------------------ the finger
const ray = new Raycaster(), at = new Vector2(), sheet = new Plane(), hit = new Vector3();
const point = (e: PointerEvent) => ray.setFromCamera(at.set((e.clientX / canvas.clientWidth) * 2 - 1, 1 - (e.clientY / canvas.clientHeight) * 2), camera);
const canvas = renderer.domElement;
canvas.addEventListener("pointerdown", (e) => {
  point(e);
  let best = Infinity;
  for (const f of animals) {
    const d = ray.ray.distanceToPoint(f.pos);
    if (d < Math.max(0.3, f.m.length * 0.6) && d < best) {
      best = d;
      held = f;
    }
  }
  if (!held) return;
  orbit.enabled = false;
  canvas.setPointerCapture(e.pointerId);
  camera.getWorldDirection(hit).setY(0).normalize();
  sheet.setFromNormalAndCoplanarPoint(hit.clone(), held.pos);
}, true);
canvas.addEventListener("pointermove", (e) => {
  if (!held) return;
  point(e);
  if (ray.ray.intersectPlane(sheet, hit)) held.to.set(Math.max(-5, Math.min(5, hit.x)), Math.max(0.2, Math.min(3.6, hit.y)), Math.max(-4, Math.min(4, hit.z)));
});
const drop = () => {
  held = null;
  orbit.enabled = true;
};
canvas.addEventListener("pointerup", drop);
canvas.addEventListener("pointercancel", drop);

document.querySelector<HTMLButtonElement>(".v3fold")!.onclick = (e) => {
  const b = e.currentTarget as HTMLButtonElement;
  b.setAttribute("aria-expanded", String(!b.parentElement!.classList.toggle("shut")));
};
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-animal]")) b.onclick = () => choose(b.dataset.animal!);
$<HTMLInputElement>("bars").onchange = () => animals.forEach((f) => (f.bars.visible = $<HTMLInputElement>("bars").checked));
choose("angel");

// ------------------------------------------------------------------ the loop
function resize() {
  const wide = canvas.clientWidth, high = canvas.clientHeight;
  renderer.setSize(wide, high, false);
  camera.aspect = wide / high;
  camera.fov = camera.aspect < 1 ? 58 : 32;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

const spare: Capsule[] = Array.from({ length: 200 }, () => ({ a: new Vector3(), b: new Vector3(), r: 0, v: new Vector3() }));
let cost = 0, spent = 0, frames = 0, since = performance.now(), last = since, owed = 0;
/** one step of the animals and the leaves; returns the ms the leaves took */
function step(): number {
  clock += STEP;
  for (const f of animals) swim(f, STEP);
  const t = performance.now();
  for (const p of plants) {
    let n = 0;
    for (const f of animals) if (Math.hypot(f.pos.x - p.mesh.position.x, f.pos.z - p.mesh.position.z) < 2.6 + f.m.length) for (const c of f.caps) p.bend.local(c, p.mesh.matrixWorld, spare[n++]);
    p.bend.step(n === spare.length ? spare : spare.slice(0, n));
  }
  return performance.now() - t;
}
function frame(t: number) {
  requestAnimationFrame(frame);
  owed = Math.min(0.05, owed + Math.max(0, t - last) / 1000);
  last = t;
  while (owed >= STEP) {
    owed -= STEP;
    cost += step();
  }
  const d = performance.now();
  for (const p of plants) p.bend.draw();
  cost += performance.now() - d;
  timeUniform.value = clock;
  orbit.update();
  renderer.render(scene, camera);
  frames++;
  if (t - since > 500) {
    spent = cost / frames;
    const awake = plants.reduce((n, p) => n + p.bend.awake, 0), all = plants.reduce((n, p) => n + p.bend.leaves.length, 0);
    $("say").textContent = `${((frames * 1000) / (t - since)).toFixed(0)} frames a second. Bending takes ${spent.toFixed(2)} ms of each frame. ${awake ? `${awake} of ${all} leaves moving` : `All ${all} leaves at rest`}.`;
    cost = frames = 0;
    since = t;
  }
}
requestAnimationFrame(frame);
Object.assign(window, { __v3touch: { plants, animals, step, choose, camera, orbit, hold: (f: Animal | null) => (held = f) } });
