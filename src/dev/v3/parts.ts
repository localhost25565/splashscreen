// The cost test: the same tank measured again and again, each time with one thing left out of the picture, to see what the
// graphics chip spends its time on (?part= in game.ts). Nothing here changes the game: each part is switched off from outside, on
// the test page only.
import type { Object3D, Scene, WebGLRenderer, WebGLRenderTarget } from "three";
import type { TankId } from "./tanks";

/** what is left out, by its name in the address, in the order it is run. "all" is the whole picture: first and last, as the
 *  laptop may have warmed up in between */
export const PARTS = {
  all: "Everything on",
  spare: "No second edge smoothing",
  smooth: "No edge smoothing at all",
  lens: "No camera lens",
  shadows: "No shadows",
  detail: "No fine surface detail",
  pets: "Pets not drawn",
  items: "Plants, decor and gear not drawn",
  rest: "Ground, glass and water not drawn",
  menus: "Menus hidden",
  half: "Half as sharp",
} as const;
export type Part = keyof typeof PARTS;
export const isPart = (p: string | null | undefined): p is Part => !!p && Object.hasOwn(PARTS, p);

/** minutes for each: 11 parts and the whole picture once more come to about 9 minutes with the loading */
export const PART_MINUTES = "0.5";
/** what to run, one after the other, as game.ts reads it */
export const partQueue = (tank: TankId) => [...Object.keys(PARTS), "all"].map((p) => `${tank}.low.${p}`).join(",");

/** Before the game loads. Every run draws equally sharp: the game would otherwise win sharpness back as soon as a part is
 *  gone, and hide what was saved. */
export function holdSharpness(part: Part) {
  Object.defineProperty(window, "devicePixelRatio", { configurable: true, get: () => (part === "half" ? 0.5 : 1) });
  if (part !== "spare" && part !== "smooth") return;
  // the canvas smooths edges too, although with the lens on it only ever gets one flat picture, smoothed already
  const get = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, type: string, how?: object) => unknown;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, how?: object) {
    return get.call(this, type, type === "webgl2" ? { ...how, antialias: false } : how);
  } as typeof HTMLCanvasElement.prototype.getContext;
}

type Render = (this: unknown, scene: Scene, ...rest: never[]) => void;
interface LensInside { renderer: WebGLRenderer; buffer(w: number, h: number): WebGLRenderTarget }
/** `render` of the game's lens (which draws the whole picture) without the part. `game` is there from the first frame on */
export function without(part: Part, lens: object, render: Render, tone: WebGLRenderer["toneMapping"], game: () => any): Render {
  if (part === "smooth") {
    const proto = lens as LensInside, buffer = proto.buffer;
    proto.buffer = function (w, h) {
      const t = buffer.call(this, w, h);
      t.samples = 0; // (read when it is first drawn to)
      return t;
    };
  }
  if (part === "lens") return function (this: unknown, scene, ...rest) {
    const { renderer } = this as LensInside, was = renderer.toneMapping;
    renderer.toneMapping = tone;
    renderer.render(scene, (rest as unknown[])[0] as never);
    renderer.toneMapping = was;
  };
  if (part !== "pets" && part !== "items" && part !== "rest") return render;
  return function (this: unknown, scene, ...rest) {
    const pets = new Set<Object3D>(game().fish.map((f: { model: { root: Object3D } }) => f.model.root)), items: Object3D = game().items.group;
    const hidden = scene.children.filter((o) => o.visible && !(o as { isLight?: boolean }).isLight && (pets.has(o) ? "pets" : o === items ? "items" : "rest") === part);
    for (const o of hidden) o.visible = false;
    render.call(this, scene, ...rest);
    for (const o of hidden) o.visible = true;
  };
}

/** once the game has loaded */
export function leaveOut(part: Part, scene: Scene, detail: { value: number }) {
  if (part === "shadows") scene.traverse((o) => { if ((o as { isLight?: boolean }).isLight) o.castShadow = false; });
  if (part === "detail") detail.value = 0;
  if (part === "menus") document.body.classList.add("v3nomenus");
}
