// Shop/fish-list thumbnails rendered from the real procedural models (no image files).
import type { AntId } from "#config/ants";
import type { CrewId } from "#config/crew";
import { ANT_GEO } from "#models/ants";
import { gardenMat, harvesterMat } from "#scene/antSkin";
import { CREW_GEO } from "#models/crew";
import { isopodMat, springtailMat } from "#scene/crewSkin";
import { Box3, BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, IcosahedronGeometry, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, Scene, SkinnedMesh, Sphere, SphereGeometry, SRGBColorSpace, WebGLRenderer, WebGLRenderTarget, Vector3 } from "three";
import { MATERIALS, type Material } from "#scene/ground";
import { heapPieces } from "#scene/substratePieces";
import { addGrains } from "#scene/substrateSkin";
import { catalogById, fryShade, SPECIES, lookAtAge, TANK, type SpeciesId } from "#config";
import { buildFish, releaseFish, type FishModel } from "#models/fish";
import { isMussel } from "#models/critters/mussel";
import { gearMesh, meshFor } from "#systems/items";
import { bubbler } from "#models/gear/bubbler";
import { saltBucket } from "#models/gear/saltBucket";
import { bowlLamp } from "#models/gear/bowlLamp";
import { tankPicture } from "#models/gear/tankPicture";

import { cachedThumb, showThumb, storeThumb, type Thumb } from "./thumbStore";

export { showThumb, type Thumb } from "./thumbStore";
let W = 160, H = 120;

let scene: Scene | null = null;
let cam: PerspectiveCamera;
let canvas2d: HTMLCanvasElement;
let ctx: CanvasRenderingContext2D;

function setup() {
  scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, 0x7a9aa8, 2.3));
  const d = new DirectionalLight(0xffffff, 0.9);
  d.position.set(2, 4, 5);
  scene.add(d);
  cam = new PerspectiveCamera(30, W / H, 0.05, 50);
  canvas2d = document.createElement("canvas");
  ctx = canvas2d.getContext("2d")!;
}

/** how a pet stands in its picture: oysters face the viewer with their gape (+Z), mussels show a flank and their siphons, and crabs face on; the rest are seen from the side */
const facing = (species: SpeciesId) => (isMussel(species) ? -0.15 : SPECIES[species].pearls || SPECIES[species].crawl?.sideways ? 0.35 : Math.PI / 2);
/** (a flatfish and a star tip their backs toward you) */
const stand = (m: FishModel, species: SpeciesId) => m.root.rotation.set((m.girth ?? 0) > m.up * 1.4 || m.frame?.flat ? 0.95 : 0, facing(species), 0);

/** The room a model takes up as it is posed now (the box a skinned animal carries leaves room for its every pose). */
function posedBox(obj: Object3D): Box3 {
  const reach: [SkinnedMesh, Box3][] = [];
  obj.traverse((o) => {
    if (!(o instanceof SkinnedMesh) || !o.boundingBox) return;
    reach.push([o, o.boundingBox]);
    (o as { boundingBox: Box3 | null }).boundingBox = null; // (measured afresh)
  });
  const box = new Box3().setFromObject(obj);
  for (const [m, b] of reach) m.boundingBox = b;
  return box;
}

/** `bg`: null for a clear picture (the page puts its dark water behind it, --water in styles.css); `ink`: draw the picture's pixels over before it is taken (a silhouette); `frame`: what to frame it on, if not all of it */
function snap(key: string, renderer: WebGLRenderer, obj: Object3D, side: boolean, scale = 1, bg: number | null = null, ink?: (img: ImageData) => void, frame?: FishModel["frame"]): Promise<string> {
  if (!scene) setup();
  scene!.background = bg === null ? null : backdrop.setHex(bg);
  W = 160 * scale;
  H = 120 * scale;
  canvas2d.width = W;
  canvas2d.height = H;
  scene!.add(obj);
  // children set their own matrix (matrixAutoUpdate off): bring every world matrix up to date before measuring
  obj.updateMatrixWorld(true);
  const box = posedBox(obj);
  const sphere = frame ? new Sphere(new Vector3(0, frame.y, frame.z).applyMatrix4(obj.matrixWorld), frame.r * obj.scale.x) : box.getBoundingSphere(new Sphere());
  const dist = sphere.radius / Math.sin(MathUtils.degToRad(15)) * 0.95;
  if (side) cam.position.set(sphere.center.x + dist * 0.25, sphere.center.y + dist * 0.12, sphere.center.z + dist);
  else cam.position.set(sphere.center.x + dist * 0.35, sphere.center.y + dist * 0.35, sphere.center.z + dist * 0.9);
  cam.lookAt(sphere.center);
  // drawn off screen, never on the game's canvas (a picture drawn there showed in its bottom-left corner until the
  // game's next frame): an sRGB target, so the GPU encodes the colors as the screen would
  target ??= new WebGLRenderTarget(W, H, { samples: 4, colorSpace: SRGBColorSpace });
  target.setSize(W, H);
  if (pixels.length !== W * H * 4) pixels = new Uint8Array(W * H * 4);
  const before = renderer.getRenderTarget();
  const alpha = renderer.getClearAlpha();
  renderer.getClearColor(clearWas);
  if (bg === null) renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(target);
  renderer.render(scene!, cam);
  renderer.readRenderTargetPixels(target, 0, 0, W, H, pixels);
  renderer.setRenderTarget(before);
  if (bg === null) renderer.setClearColor(clearWas, alpha);
  scene!.remove(obj);
  // the target's rows run bottom to top: flip them into the picture
  const img = ctx.createImageData(W, H);
  const row = W * 4;
  for (let y = 0; y < H; y++) img.data.set(pixels.subarray((H - 1 - y) * row, (H - y) * row), y * row);
  if (bg === null) unmultiply(img.data);
  ink?.(img);
  ctx.putImageData(img, 0, 0);
  // encoded off the main thread (see thumbStore.ts)
  return storeThumb(key, canvas2d);
}
let target: WebGLRenderTarget | null = null;
const backdrop = new Color();
const clearWas = new Color();
let pixels = new Uint8Array(0);

/** `grow` below 1: a baby, shown as it looks at that age (a young guppy's plain look, a fry's missing colors) */
const fryOf = (species: SpeciesId, grow: number) => Math.round(fryShade(species, grow) * 4) / 4;
const fishKey = (species: SpeciesId, variant: string | undefined, big: boolean, seed: number | undefined, grow: number) => {
  const look = variant === undefined ? undefined : lookAtAge(species, variant, grow), fry = fryOf(species, grow);
  return "fish:" + species + ":" + (look ?? "") + ":" + (seed ?? "") + (big ? ":big" : "") + (fry ? ":fry" + fry : "");
};

export function fishThumb(renderer: WebGLRenderer, species: SpeciesId, variant?: string, big = false, seed?: number, grow = 1): Thumb {
  const look = variant === undefined ? undefined : lookAtAge(species, variant, grow);
  // fry color up gradually: a few steps are enough for a picture (and keep the cache small)
  const fry = fryOf(species, grow);
  const key = fishKey(species, variant, big, seed, grow);
  let url: Thumb | undefined = cachedThumb(key);
  if (!url) {
    const m = buildFish(species, look, seed);
    if (m.uniforms.uFry) m.uniforms.uFry.value = fry;
    stand(m, species);
    m.uniforms.uPhase.value = 1.2;
    m.uniforms.uAmp.value = 0.04;
    url = snap(key, renderer, m.root, true, big ? 2 : 1, null, undefined, m.frame);
    releaseFish(m);
  }
  return url;
}

/** drawn over nothing, a see-through pixel comes back darkened by how clear it is: give it its own color again */
function unmultiply(d: Uint8ClampedArray) {
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] / 255;
    if (a === 0 || a === 1) continue;
    for (let k = i; k < i + 3; k++) d[k] = 255 * MathUtils.clamp(own.setRGB(d[k] / 255, 0, 0, SRGBColorSpace).multiplyScalar(1 / a).convertLinearToSRGB().r, 0, 1);
  }
}
const own = new Color();

/** the Shop's own picture of a pet in stock (ui/petShop.ts).
 *  Larger than the other pictures, so kept apart from them */
const shopKey = (species: SpeciesId, variant: string, seed: number, big: boolean) => `shop:${species}:${variant}:${seed}${big ? ":big" : ""}`;
export function shopThumb(renderer: WebGLRenderer, species: SpeciesId, variant: string, seed: number, big: boolean): Thumb {
  const key = shopKey(species, variant, seed, big), had = cachedThumb(key);
  if (had) return had;
  const m = buildFish(species, variant, seed);
  stand(m, species);
  m.uniforms.uPhase.value = 1.2;
  m.uniforms.uAmp.value = 0.04;
  const url = snap(key, renderer, m.root, true, big ? 8 : 4, null, undefined, m.frame);
  releaseFish(m);
  return url;
}

/** one flat color for every part of a model: its outline, for silhouettes */
let flat: MeshBasicMaterial | null = null;
/** the silhouette's color (sand brown); its opacity is left to the page */
const SIL = [176, 140, 98];

/**
 * A pet's outline as a transparent picture (Collection: species not found yet). Drawn from the real model in black
 * on white, so the shade of each pixel is how much of it the pet covers, smooth edges included.
 */
const silKey = (species: SpeciesId, variant: string | undefined, big: boolean) => "sil:" + species + ":" + (variant ?? "") + (big ? ":big" : "");

export function silhouetteThumb(renderer: WebGLRenderer, species: SpeciesId, variant?: string, big = false): Thumb {
  const key = silKey(species, variant, big);
  let url: Thumb | undefined = cachedThumb(key);
  if (!url) {
    if (!scene) setup();
    const m = buildFish(species, variant);
    stand(m, species);
    flat ??= new MeshBasicMaterial({ color: 0x000000, side: DoubleSide });
    scene!.overrideMaterial = flat;
    url = snap(key, renderer, m.root, true, big ? 2 : 1, 0xffffff, (img) => {
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const a = 255 - d[i + 1];
        d[i] = SIL[0];
        d[i + 1] = SIL[1];
        d[i + 2] = SIL[2];
        d[i + 3] = a < 12 ? 0 : a;
      }
    }, m.frame);
    scene!.overrideMaterial = null;
    releaseFish(m);
  }
  return url;
}

/** the bowl's Tank Light is its own desk lamp */
const isBowlLight = (id: string) => TANK.round && id.startsWith("light");
const itemKey = (id: string, big: boolean) => "item:" + id + (isBowlLight(id) ? ":bowl" : "") + (big ? ":big" : "");

/** `big`: the larger picture for the Shop's cards */
export function itemThumb(renderer: WebGLRenderer, id: string, big = false): Thumb {
  const bowlLight = isBowlLight(id), key = itemKey(id, big);
  let url: Thumb | undefined = cachedThumb(key);
  if (!url) {
    const c = catalogById(id);
    let obj: Object3D;
    // what this picture made for itself is freed once it's taken (the shared model geometry and materials are kept)
    let free = () => {};
    const freeAll = () =>
      obj.traverse((o) => {
        const m = o as Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (m.material as MeshStandardMaterial).dispose();
      });
    if (c.kind === "food") {
      obj = new Group();
      const isFlake = id === "flakes", isBrine = id === "brine";
      // (baby brine shrimp: a jar of tiny pink-orange specks)
      const geo = isFlake ? new CircleGeometry(0.12, 6) : isBrine ? new IcosahedronGeometry(0.045, 0) : new IcosahedronGeometry(0.1, 1);
      const mat = new MeshStandardMaterial({ color: isFlake ? 0xe8873a : isBrine ? 0xf08a5c : 0x9b4d2c, side: DoubleSide });
      // a little jar of food
      const jar = new Mesh(new CylinderGeometry(0.5, 0.5, 0.9, 18), new MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
      const lid = new Mesh(new CylinderGeometry(0.52, 0.52, 0.18, 18), new MeshStandardMaterial({ color: isFlake ? 0xff6a9a : isBrine ? 0x46c08a : 0x3fa9ff }));
      lid.position.y = 0.54;
      obj.add(jar, lid);
      const n = isBrine ? 90 : 26;
      for (let i = 0; i < n; i++) {
        const p = new Mesh(geo, mat);
        const a = i * 2.4, r = 0.12 + (i % 5) * 0.07;
        p.position.set(Math.cos(a) * r, -0.35 + (i / n) * 0.6, Math.sin(a) * r);
        p.rotation.set(i, i * 2, 0);
        obj.add(p);
      }
      free = freeAll;
    } else if (c.care?.type === "salt") {
      // reef salt comes in a tub
      const geo = saltBucket();
      obj = gearMesh(geo);
      free = () => geo.dispose();
    } else if (c.kind === "care") {
      // a little medicine bottle (green with a cross), or a blue water-conditioner bottle (with a drop)
      const cond = c.care?.type === "conditioner";
      const tint = cond ? 0x48a8ff : 0x3fcf8e;
      obj = new Group();
      const bottle = new Mesh(new CylinderGeometry(0.34, 0.38, 0.8, 18), new MeshStandardMaterial({ color: tint, transparent: true, opacity: 0.75 }));
      const neck = new Mesh(new CylinderGeometry(0.16, 0.2, 0.2, 14), new MeshStandardMaterial({ color: tint, transparent: true, opacity: 0.75 }));
      neck.position.y = 0.5;
      const cap = new Mesh(new CylinderGeometry(0.2, 0.2, 0.14, 14), new MeshStandardMaterial({ color: 0xffffff }));
      cap.position.y = 0.67;
      const label = new Mesh(new CylinderGeometry(0.385, 0.385, 0.3, 18, 1, true), new MeshStandardMaterial({ color: 0xffffff, side: DoubleSide }));
      label.position.y = -0.02;
      const crossH = new Mesh(new BoxGeometry(0.16, 0.05, 0.02), new MeshStandardMaterial({ color: 0xff4d5e }));
      const crossV = new Mesh(new BoxGeometry(0.05, 0.16, 0.02), new MeshStandardMaterial({ color: 0xff4d5e }));
      crossH.position.set(0, -0.02, 0.4); crossV.position.copy(crossH.position);
      if (cond) {
        const drop = new Mesh(new SphereGeometry(0.1, 12, 10), new MeshStandardMaterial({ color: 0x2f8fe8 }));
        drop.position.set(0, -0.04, 0.4);
        drop.scale.set(1, 1.3, 0.3);
        obj.add(bottle, neck, cap, label, drop);
      } else obj.add(bottle, neck, cap, label, crossH, crossV);
      free = freeAll;
    } else if (id === "bubbler") {
      // the bubbler's air line runs the full tank height, which shrinks the stone to a speck: show a short one
      const geo = bubbler(0.75);
      obj = gearMesh(geo);
      free = () => geo.dispose();
    } else if (bowlLight) {
      const geo = bowlLamp(id === "light3" ? 3 : id === "light2" ? 2 : 1);
      obj = gearMesh(geo);
      free = () => geo.dispose();
    } else if (id.startsWith("tank")) {
      obj = tankPicture(id);
      free = () => obj.traverse((o) => (o as Mesh).geometry?.dispose());
    } else obj = meshFor(id); // (shared geometry and material: nothing to free)
    url = snap(key, renderer, obj, c.kind === "gear", big ? 4 : 1);
    free();
  }
  return url;
}

// ------------------------------------------------------------------ substrates

const HEAP_R = 0.55, HEAP_H = 0.26;
const heapHeight = (x: number, z: number) => {
  const u = Math.min(1, Math.hypot(x, z) / HEAP_R);
  // a poured heap: rounded on top, running out thin at the foot, never quite even
  return HEAP_H * (1 - u * u) ** 1.3 * (1 + 0.1 * Math.sin(x * 17 + z * 9) * Math.sin(z * 13 - x * 7));
};

/** the heap itself, wearing the floor's own grains (substrateSkin.ts) */
function heapGeometry(m: Material) {
  const RINGS = 24, AROUND = 64, pos: number[] = [], index: number[] = [];
  for (let i = 0; i <= RINGS; i++)
    for (let j = 0; j <= AROUND; j++) {
      const a = (j / AROUND) * Math.PI * 2, r = (i / RINGS) * HEAP_R, x = Math.cos(a) * r, z = Math.sin(a) * r;
      pos.push(x, heapHeight(x, z), z);
      if (i < RINGS && j < AROUND) {
        const v = i * (AROUND + 1) + j, w = v + AROUND + 1;
        index.push(v, v + 1, w, v + 1, w + 1, w);
      }
    }
  const g = new BufferGeometry(), n = pos.length / 3, k = MATERIALS.indexOf(m);
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  ["aKa", "aKb", "aKc"].forEach((name, set) => {
    const a = new Float32Array(n * 3);
    if (Math.floor(k / 3) === set) for (let i = 0; i < n; i++) a[i * 3 + (k % 3)] = 1;
    g.setAttribute(name, new BufferAttribute(a, 3));
  });
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

let heapMat: MeshStandardMaterial | null = null;
const subKey = (m: Material) => "sub:" + m;

/** a little heap of a soil or substrate, as it lies on the floor */
function substrateThumb(renderer: WebGLRenderer, m: Material): Thumb {
  const key = subKey(m), had = cachedThumb(key);
  if (had) return had;
  if (!heapMat) addGrains((heapMat = new MeshStandardMaterial()), "floor");
  const heap = new Group(), geo = heapGeometry(m), pieces = heapPieces(m, HEAP_R, heapHeight);
  heap.add(new Mesh(geo, heapMat));
  if (pieces) heap.add(pieces);
  heap.rotation.x = 0.22; // (tipped toward you, so its top shows)
  // (framed close: a low heap is much wider than it is tall)
  const url = snap(key, renderer, heap, false, 4, null, undefined, { y: HEAP_H * 0.3, z: 0, r: HEAP_R * 1.02 } as FishModel["frame"]);
  geo.dispose();
  pieces?.geometry.dispose();
  (pieces?.material as MeshStandardMaterial | undefined)?.dispose();
  return url;
}
export const showSubstrate = (img: HTMLImageElement, renderer: WebGLRenderer, m: Material) => lazy(img, subKey(m), () => substrateThumb(renderer, m));

// ------------------------------------------------------------------ pictures for lists
// Drawing a picture builds its model, so a list shows at once with its pictures still to come: they are drawn a few each
// frame, the ones in view first, and each card waits with a soft pulse (.pic-wait). One made before shows right away.

const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
let jobs: { img: HTMLImageElement; make: () => Thumb }[] = [];
let drawing = false;

function lazy(img: HTMLImageElement, key: string, make: () => Thumb) {
  jobs = jobs.filter((j) => j.img !== img);
  const had = cachedThumb(key);
  img.classList.toggle("pic-wait", !had);
  if (had) return showThumb(img, had);
  showThumb(img, BLANK);
  img.onload = () => {
    if (img.src === BLANK) return;
    img.classList.remove("pic-wait");
    img.onload = null;
  };
  jobs.push({ img, make });
  if (!drawing) {
    drawing = true;
    requestAnimationFrame(drawSome);
  }
}

function drawSome() {
  // (a page drawn again leaves its old pictures behind)
  jobs = jobs.filter((j) => j.img.isConnected);
  const inView = (j: (typeof jobs)[number]) => {
    const r = j.img.getBoundingClientRect(), view = j.img.closest(".sheet-body")?.getBoundingClientRect();
    return r.height > 0 && r.bottom > (view?.top ?? 0) && r.top < (view?.bottom ?? innerHeight);
  };
  // (one look at the layout per frame: the order holds while this frame's pictures are drawn)
  const seen = jobs.filter(inView);
  const order = [...seen, ...jobs.filter((j) => !seen.includes(j))];
  const t0 = performance.now();
  let done = 0;
  while (done < order.length && (!done || performance.now() - t0 < 10)) {
    const j = order[done++];
    showThumb(j.img, j.make());
  }
  jobs = order.slice(done);
  // a slow one (a model built for the first time) gets a breather after it, so scrolling and taps still get through
  if (!jobs.length) drawing = false;
  else if (performance.now() - t0 > 30) setTimeout(() => requestAnimationFrame(drawSome), 80);
  else requestAnimationFrame(drawSome);
}

/** the Shop's picture of one of the cleanup crew, seen from above and to the side */
export function crewThumb(renderer: WebGLRenderer, id: CrewId): Thumb {
  const key = "crew:" + id;
  let url: Thumb | undefined = cachedThumb(key);
  if (!url) {
    if (!scene) setup();
    const m = new Mesh(CREW_GEO[id], id === "isopod" ? isopodMat : springtailMat);
    m.rotation.set(0.75, -0.55, 0, "XYZ");
    url = snap(key, renderer, m, false, 4); // (shared geometry and material: nothing to free)
  }
  return url;
}
/** the Shop's picture of an ant colony: its queen */
export function antThumb(renderer: WebGLRenderer, id: AntId): Thumb {
  const key = "ants:" + id;
  let url: Thumb | undefined = cachedThumb(key);
  if (!url) {
    if (!scene) setup();
    const m = new Mesh(ANT_GEO[id].queen, id === "harvester" ? harvesterMat : gardenMat);
    m.rotation.set(0.75, -0.55, 0, "XYZ");
    url = snap(key, renderer, m, false, 4);
  }
  return url;
}
export const showAnt = (img: HTMLImageElement, renderer: WebGLRenderer, id: AntId) => lazy(img, "ants:" + id, () => antThumb(renderer, id));
export const showCrew = (img: HTMLImageElement, renderer: WebGLRenderer, id: CrewId) => lazy(img, "crew:" + id, () => crewThumb(renderer, id));

export const showItem = (img: HTMLImageElement, renderer: WebGLRenderer, id: string, big = false) =>
  lazy(img, itemKey(id, big), () => itemThumb(renderer, id, big));
export const showFish = (img: HTMLImageElement, renderer: WebGLRenderer, species: SpeciesId, variant?: string, big = false, seed?: number, grow = 1) =>
  lazy(img, fishKey(species, variant, big, seed, grow), () => fishThumb(renderer, species, variant, big, seed, grow));
export const showSilhouette = (img: HTMLImageElement, renderer: WebGLRenderer, species: SpeciesId, variant?: string, big = false) =>
  lazy(img, silKey(species, variant, big), () => silhouetteThumb(renderer, species, variant, big));
export const showShopPet = (img: HTMLImageElement, renderer: WebGLRenderer, species: SpeciesId, variant: string, seed: number, big: boolean) =>
  lazy(img, shopKey(species, variant, seed, big), () => shopThumb(renderer, species, variant, seed, big));
