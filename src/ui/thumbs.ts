// Shop/fish-list thumbnails rendered from the real procedural models (no image files).
import type { AntId } from "#config/ants";
import type { CrewId } from "#config/crew";
import { ANT_GEO } from "#models/ants";
import { gardenMat, harvesterMat } from "#scene/antSkin";
import { CREW_GEO } from "#models/crew";
import { CREW_MAT } from "#scene/crewSkin";
import { Box3, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, Scene, SkinnedMesh, Sphere, SRGBColorSpace, WebGLRenderer, WebGLRenderTarget, Vector3 } from "three";
import { MATERIALS, type Material } from "#scene/ground";
import { heapPieces } from "#scene/substratePieces";
import { addGrains, SHARE_ATTRIBUTES } from "#scene/substrateSkin";
import { catalogById, fryShade, SPECIES, lookAtAge, TANK, type SpeciesId } from "#config";
import { buildFish, releaseFish, type FishModel } from "#models/fish";
import { isMussel } from "#models/critters/mussel";
import { gearMesh, meshFor } from "#systems/items";
import { bubbler } from "#models/gear/bubbler";
import { CARE_PACKS } from "#models/gear/carePacks";
import { saltBucket } from "#models/gear/saltBucket";
import { bowlLamp } from "#models/gear/bowlLamp";
import { NetModel } from "#models/gear/net";
import { scissorHalf } from "#models/gear/handTools";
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
const facing = (species: SpeciesId) => (isMussel(species) ? -0.15 : SPECIES[species].pearls || isCrab(species) ? 0.35 : Math.PI / 2);
/** (these two are crabs that don't walk sideways) */
const isCrab = (species: SpeciesId) => !!SPECIES[species].crawl?.sideways || species === "microCrab" || species === "scarletHermit";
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

/** How a model is seen in its picture: the scene with its lights (the model in it), the middle of it, and the camera's place from
 *  there. `frame`: what to frame it on, if not all of it */
export function pictureView(obj: Object3D, side: boolean, frame?: FishModel["frame"]): { scene: Scene; center: Vector3; from: Vector3 } {
  if (!scene) setup();
  scene!.add(obj);
  // children set their own matrix (matrixAutoUpdate off): bring every world matrix up to date before measuring
  obj.updateMatrixWorld(true);
  const box = posedBox(obj);
  const sphere = frame ? new Sphere(new Vector3(0, frame.y, frame.z).applyMatrix4(obj.matrixWorld), frame.r * obj.scale.x) : box.getBoundingSphere(new Sphere());
  const dist = sphere.radius / Math.sin(MathUtils.degToRad(15)) * 0.95;
  return { scene: scene!, center: sphere.center, from: (side ? new Vector3(0.25, 0.12, 1) : new Vector3(0.35, 0.35, 0.9)).multiplyScalar(dist) };
}

/** `bg`: null for a clear picture (the page puts its dark water behind it, --water in styles.css); `ink`: draw the picture's pixels over before it is taken (a silhouette); `frame`: what to frame it on, if not all of it */
function snap(key: string, renderer: WebGLRenderer, obj: Object3D, side: boolean, scale = 1, bg: number | null = null, ink?: (img: ImageData) => void, frame?: FishModel["frame"]): Promise<string> {
  if (!scene) setup();
  scene!.background = bg === null ? null : backdrop.setHex(bg);
  W = 160 * scale;
  H = 120 * scale;
  canvas2d.width = W;
  canvas2d.height = H;
  const { center, from } = pictureView(obj, side, frame);
  cam.position.copy(center).add(from);
  cam.lookAt(center);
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

/** a pet as it stands in its picture */
function posed(species: SpeciesId, variant: string, seed: number) {
  const m = buildFish(species, variant, seed);
  stand(m, species);
  m.uniforms.uPhase.value = 1.2;
  m.uniforms.uAmp.value = 0.04;
  return m;
}

/** a model to turn and zoom (ui/turntable.ts), standing as it does in its picture */
export interface Subject {
  root: Object3D;
  /** the picture's own view: from the side, and what it is framed on */
  side: boolean;
  frame?: FishModel["frame"];
  /** it moves a little by itself */
  tick?(dt: number): void;
  free(): void;
}
/** a pet of the Shop, alive but staying where it is */
export function shopPetModel(species: SpeciesId, variant: string, seed: number): Subject {
  const m = posed(species, variant, seed), { kind, finBeat } = SPECIES[species], u = m.uniforms;
  return {
    root: m.root, side: true, frame: m.frame,
    tick(dt) {
      u.uPhase.value += dt * (finBeat ?? 4.5) * 0.9;
      u.uAmp.value += (0.055 - u.uAmp.value) * Math.min(1, dt * 2);
      if (species === "dwarf") m.animate?.(dt, -1, 0, 1); // (it sits)
      else if (kind === "fish") m.animate?.(dt, 0, undefined!); // (each rig's own resting pose, as in its picture)
      else m.animate?.(dt, 0, 0, 0);
    },
    free: () => releaseFish(m),
  };
}

/** the Shop's own picture of a pet in stock (menus/petShop.tsx).
 *  Larger than the other pictures, so kept apart from them */
const shopKey = (species: SpeciesId, variant: string, seed: number) => `shop:${species}:${variant}:${seed}`;
export function shopThumb(renderer: WebGLRenderer, species: SpeciesId, variant: string, seed: number): Thumb {
  const key = shopKey(species, variant, seed), had = cachedThumb(key);
  if (had) return had;
  const m = posed(species, variant, seed);
  const url = snap(key, renderer, m.root, true, 4, null, undefined, m.frame);
  releaseFish(m);
  return url;
}

/** one flat color for every part of a model: its outline, for silhouettes */
let flat: MeshBasicMaterial | null = null;
/** the silhouette's color (sand brown); its opacity is left to the page */
const SIL = [176, 140, 98];

/** black on white becomes the outline alone */
function outline(img: ImageData) {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = 255 - d[i + 1];
    d[i] = SIL[0];
    d[i + 1] = SIL[1];
    d[i + 2] = SIL[2];
    d[i + 3] = a < 12 ? 0 : a;
  }
}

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
    url = snap(key, renderer, m.root, true, big ? 2 : 1, 0xffffff, outline, m.frame);
    scene!.overrideMaterial = null;
    releaseFish(m);
  }
  return url;
}

/** the bowl's Tank Light is its own desk lamp */
const isBowlLight = (id: string) => TANK.round && id.startsWith("light");
const itemKey = (id: string, big: Big) => "item:" + id + (isBowlLight(id) ? ":bowl" : "") + sizeKey(big);

/** how large a picture is drawn: for a list, for the Shop's cards (true) or for a screen of its own ("page") */
type Big = boolean | "page";
const sizeKey = (big: Big) => (big === "page" ? ":page" : big ? ":big" : "");
const sizeOf = (big: Big) => (big === "page" ? 8 : big ? 4 : 1);
export function itemThumb(renderer: WebGLRenderer, id: string, big: Big = false): Thumb {
  const bowlLight = isBowlLight(id), key = itemKey(id, big);
  let url: Thumb | undefined = cachedThumb(key);
  if (!url) {
    const c = catalogById(id);
    let obj: Object3D;
    // what this picture made for itself is freed once it's taken (the shared model geometry and materials are kept)
    let free = () => {};
    if (CARE_PACKS[id]) {
      // food and care stand there as they are sold
      const geo = CARE_PACKS[id]();
      obj = gearMesh(geo);
      free = () => geo.dispose();
    } else if (c.care?.type === "salt") {
      // reef salt comes in a tub
      const geo = saltBucket();
      obj = gearMesh(geo);
      free = () => geo.dispose();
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
    } else if (id === "net") {
      const net = new NetModel(0.52, 0.75); // a short handle, so the bag shows
      net.root.rotation.set(0.25, 0.5, -0.55);
      obj = net.root;
      free = () => net.dispose();
    } else if (id === "scissors") {
      const halves = ([1, -1] as const).map((s) => {
        const m = gearMesh(scissorHalf(s));
        m.rotation.z = -0.13 * s;
        return m;
      });
      obj = new Group().add(...halves);
      obj.rotation.set(0.15, 0.55, -0.6);
      free = () => halves.forEach((m) => m.geometry.dispose());
    } else obj = meshFor(id); // (shared geometry and material: nothing to free)
    url = snap(key, renderer, obj, c.kind === "gear", sizeOf(big));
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
  SHARE_ATTRIBUTES.forEach((name, set) => {
    const a = new Float32Array(n * 3);
    if (Math.floor(k / 3) === set) for (let i = 0; i < n; i++) a[i * 3 + (k % 3)] = 1;
    g.setAttribute(name, new BufferAttribute(a, 3));
  });
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

let heapMat: MeshStandardMaterial | null = null;
const subKey = (m: Material, big: Big) => "sub:" + m + sizeKey(big);

/** a little heap of a soil or substrate, as it lies on the floor */
function substrateThumb(renderer: WebGLRenderer, m: Material, big: Big): Thumb {
  const key = subKey(m, big), had = cachedThumb(key);
  if (had) return had;
  if (!heapMat) addGrains((heapMat = new MeshStandardMaterial()), "floor");
  const heap = new Group(), geo = heapGeometry(m), pieces = heapPieces(m, HEAP_R, heapHeight);
  heap.add(new Mesh(geo, heapMat));
  if (pieces) heap.add(pieces);
  heap.rotation.x = 0.22; // (tipped toward you, so its top shows)
  // (framed close: a low heap is much wider than it is tall)
  const url = snap(key, renderer, heap, false, sizeOf(big), null, undefined, { y: HEAP_H * 0.3, z: 0, r: HEAP_R * 1.02 } as FishModel["frame"]);
  geo.dispose();
  pieces?.geometry.dispose();
  (pieces?.material as MeshStandardMaterial | undefined)?.dispose();
  return url;
}
export const showSubstrate = (img: HTMLImageElement, renderer: WebGLRenderer, m: Material, big: Big = true) => lazy(img, subKey(m, big), () => substrateThumb(renderer, m, big));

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

/** one of the cleanup crew, or an ant queen, seen from above and to the side (shared geometry and material: nothing to free) */
function small(id: CrewId | AntId) {
  const ant = id === "harvester" || id === "garden";
  const m = ant ? new Mesh(ANT_GEO[id].queen, id === "harvester" ? harvesterMat : gardenMat) : new Mesh(CREW_GEO[id], CREW_MAT[id]);
  m.rotation.set(0.75, -0.55, 0, "XYZ");
  return m;
}
/** the outline of one not found yet (Collection) */
function smallOutline(renderer: WebGLRenderer, id: CrewId | AntId, big: boolean): Thumb {
  const key = "silSmall:" + id + sizeKey(big), had = cachedThumb(key);
  if (had) return had;
  if (!scene) setup();
  flat ??= new MeshBasicMaterial({ color: 0x000000, side: DoubleSide });
  scene!.overrideMaterial = flat;
  const url = snap(key, renderer, small(id), false, sizeOf(big), 0xffffff, outline);
  scene!.overrideMaterial = null;
  return url;
}
export const showSmallOutline = (img: HTMLImageElement, renderer: WebGLRenderer, id: CrewId | AntId, big = false) => lazy(img, "silSmall:" + id + sizeKey(big), () => smallOutline(renderer, id, big));

/** the Shop's picture of one of the cleanup crew */
export function crewThumb(renderer: WebGLRenderer, id: CrewId, big: Big = true): Thumb {
  const key = "crew:" + id + sizeKey(big);
  let url: Thumb | undefined = cachedThumb(key);
  if (!url) {
    if (!scene) setup();
    url = snap(key, renderer, small(id), false, sizeOf(big));
  }
  return url;
}
/** the Shop's picture of an ant colony: its queen */
export function antThumb(renderer: WebGLRenderer, id: AntId, big: Big = true): Thumb {
  const key = "ants:" + id + sizeKey(big);
  let url: Thumb | undefined = cachedThumb(key);
  if (!url) {
    if (!scene) setup();
    url = snap(key, renderer, small(id), false, sizeOf(big));
  }
  return url;
}
export const showAnt = (img: HTMLImageElement, renderer: WebGLRenderer, id: AntId, big: Big = true) => lazy(img, "ants:" + id + sizeKey(big), () => antThumb(renderer, id, big));
export const showCrew = (img: HTMLImageElement, renderer: WebGLRenderer, id: CrewId, big: Big = true) => lazy(img, "crew:" + id + sizeKey(big), () => crewThumb(renderer, id, big));

export const showItem = (img: HTMLImageElement, renderer: WebGLRenderer, id: string, big: Big = false) =>
  lazy(img, itemKey(id, big), () => itemThumb(renderer, id, big));
export const showFish = (img: HTMLImageElement, renderer: WebGLRenderer, species: SpeciesId, variant?: string, big = false, seed?: number, grow = 1) =>
  lazy(img, fishKey(species, variant, big, seed, grow), () => fishThumb(renderer, species, variant, big, seed, grow));
export const showSilhouette = (img: HTMLImageElement, renderer: WebGLRenderer, species: SpeciesId, variant?: string, big = false) =>
  lazy(img, silKey(species, variant, big), () => silhouetteThumb(renderer, species, variant, big));
export const showShopPet = (img: HTMLImageElement, renderer: WebGLRenderer, species: SpeciesId, variant: string, seed: number) =>
  lazy(img, shopKey(species, variant, seed), () => shopThumb(renderer, species, variant, seed));
