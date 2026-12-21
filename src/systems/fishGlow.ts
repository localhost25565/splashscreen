// Night glow for fluorescent fish (glow tetras). The night tint is a multiply layer over the whole 3D view, so a fish
// can't get brighter than the tint allows from inside the scene. Instead the glowing fish are drawn a second time on
// their own, flat in their colors on black, and that picture is laid softened above the tint with a "screen" blend
// (black adds nothing): each glow has the exact shape of its fish, fins, tail beat and all.
import { Color, MathUtils, PerspectiveCamera, type Object3D, type Scene, type Vector3, type WebGLRenderer } from "three";
import { fishFx } from "#models/fish/swimMaterial";

export interface Glower {
  /** the fish's mesh, drawn with the fish material */
  body: Object3D;
  pos: Vector3;
  /** roughly the fish's half length in world units */
  radius: number;
  /** 0..1: how soft its glow is next to a fish's (1 if left out); stones keep their outline */
  soft?: number;
}

/** the camera layer that holds only what glows (and the lights, so the fish shader stays the same program) */
const LAYER = 1;
/** how strong the glow is when it is at its fullest */
const OPACITY = 0.7;

export class FishGlow {
  private canvas = document.createElement("canvas");
  private ctx: CanvasRenderingContext2D;
  private clear = new Color();
  private lightsOn = false;
  private shown = false;
  private blur = "";

  constructor(private parent: HTMLElement) {
    this.canvas.className = "fish-glow";
    this.ctx = this.canvas.getContext("2d")!;
    parent.appendChild(this.canvas);
  }

  /**
   * `strength` 0..1: how much the glow shows (0 hides it). Call it right before the frame is rendered: it borrows the
   * WebGL canvas, which the frame's own render then draws over.
   */
  draw(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, list: Glower[], strength: number) {
    // half size is plenty for a soft glow
    const w = Math.round(this.parent.clientWidth / 2), h = Math.round(this.parent.clientHeight / 2);
    if (strength <= 0.01 || !list.length || !w || !h) return this.hide();
    if (!this.lightsOn) {
      scene.traverse((o) => { if ((o as { isLight?: boolean }).isLight) o.layers.enable(LAYER); });
      this.lightsOn = true;
    }
    let size = 0;
    const perUnit = this.parent.clientHeight / (2 * Math.tan(MathUtils.degToRad(camera.fov) / 2) / camera.zoom);
    for (const g of list) {
      g.body.layers.enable(LAYER);
      size += ((g.radius * (g.soft ?? 1)) * perUnit) / Math.max(0.1, camera.position.distanceTo(g.pos));
    }
    // softened in step with how big the fish look, so the glow hugs their shape near and far
    const blur = `blur(${MathUtils.clamp((size / list.length) * 0.11, 0.8, 9).toFixed(0)}px)`;
    if (blur !== this.blur) this.canvas.style.filter = this.blur = blur;

    const mask = camera.layers.mask, background = scene.background, shadows = renderer.shadowMap.autoUpdate;
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clear);
    camera.layers.set(LAYER);
    scene.background = null;
    renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x000000, 1);
    fishFx.glowPass.value = 1;
    renderer.render(scene, camera);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.ctx.drawImage(renderer.domElement, 0, 0, w, h);
    fishFx.glowPass.value = 0;
    renderer.setClearColor(this.clear, alpha);
    renderer.shadowMap.autoUpdate = shadows;
    scene.background = background;
    camera.layers.mask = mask;

    this.canvas.style.opacity = (Math.min(1, strength) * OPACITY).toFixed(2);
    if (!this.shown) {
      this.shown = true;
      this.canvas.style.display = "block";
    }
  }

  hide() {
    if (!this.shown) return;
    this.shown = false;
    this.canvas.style.display = "none";
  }
}
