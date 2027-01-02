// A model shown live on its own screen in the Shop, to turn and zoom: drag to turn it (a flick keeps it turning a little),
// pinch or scroll to zoom, double tap to put it back. It starts just as its picture shows it (ui/thumbs.ts: the same lights,
// the same view), so the picture can lie under it until the first frame is there.
// There is no second 3D context: like the night glow (systems/fishGlow.ts) it borrows a corner of the game's own canvas right
// before the tank is drawn, copies it out, and the tank is drawn over it.
import { CanvasTexture, MathUtils, PerspectiveCamera, SRGBColorSpace, Vector4, type Scene, type Vector3, type WebGLRenderer } from "three";
import { prefs } from "#prefs";
import { pictureView, type Subject } from "./thumbs";

/** the closest it zooms in, and how far it tips up or down */
const ZOOM = 4, TIP = 1.35;
/** left alone it is drawn this often (a second); in the hand, every frame */
const IDLE_FPS = 30;
/** device pixels for each of the page's, at most */
const SHARP = 2;

/** the page's dark water (--water in styles.css), as the model's background: the game's canvas can't be see-through */
function waterTexture() {
  const css = getComputedStyle(document.documentElement).getPropertyValue("--water"), [mid, deep, edge] = css.match(/#[0-9a-f]{6}/gi) ?? ["#56696a", "#2c3d3e", "#1b292a"];
  const cv = document.createElement("canvas"), c = cv.getContext("2d")!;
  cv.width = 320;
  cv.height = 240;
  // (an ellipse at 50% 40% that reaches the farthest corner)
  c.setTransform(160 * Math.SQRT2, 0, 0, 144 * Math.SQRT2, 160, 96);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, mid);
  g.addColorStop(0.58, deep);
  g.addColorStop(1, edge);
  c.fillStyle = g;
  c.fillRect(-2, -2, 4, 4);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  return t;
}

class Turntable {
  private canvas: HTMLCanvasElement | null = null;
  private ctx!: CanvasRenderingContext2D;
  private make: (() => Subject) | null = null;
  private subject: Subject | null = null;
  /** the next model, while the graphics card gets ready to draw it */
  private coming: Subject | null = null;
  private scene!: Scene;
  private center!: Vector3;
  private cam = new PerspectiveCamera(30, 4 / 3, 0.01, 100);
  private water: CanvasTexture | null = null;
  private viewport = new Vector4();
  private off = new AbortController();
  private size = { w: 0, h: 0 };
  /** how it starts, and how it is turned now: round, up and how close */
  private start = { yaw: 0, tip: 0, dist: 1 };
  private yaw = 0;
  private tip = 0;
  private zoom = 1;
  private spin = 0;
  private homing = false;
  private acc = 0;
  private dirty = true;
  private fingers = new Map<number, { x: number; y: number }>();

  /** show what `make` builds on `canvas`, in place of what showed (another of its kind is seen from the same side) */
  show(canvas: HTMLCanvasElement, make: () => Subject) {
    this.make = make;
    this.dirty = true;
    if (canvas === this.canvas) return;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.yaw = this.tip = this.spin = 0;
    this.zoom = 1;
    this.homing = false;
    this.fingers.clear();
    this.listen(canvas);
  }

  /** `canvas` is going away: its model is let go */
  hide(canvas: HTMLCanvasElement) {
    if (canvas !== this.canvas) return;
    this.off.abort();
    this.drop();
    this.canvas = this.make = null;
  }

  private drop() {
    this.subject?.free();
    this.coming?.free();
    this.subject = this.coming = null;
  }

  private listen(el: HTMLCanvasElement) {
    this.off.abort();
    this.off = new AbortController();
    const on = { signal: this.off.signal };
    const seen = new ResizeObserver(([e]) => {
      this.size = { w: e.contentRect.width, h: e.contentRect.height };
      this.dirty = true;
    });
    seen.observe(el);
    on.signal.addEventListener("abort", () => seen.disconnect());
    const gap = () => {
      const [a, b] = [...this.fingers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    let tapAt = 0, moved = 0;
    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.stopPropagation(); // (a drag here turns the model: it doesn't go back to the list)
      if (!this.fingers.size) moved = 0;
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture(e.pointerId);
      this.spin = 0;
      this.homing = false;
    }, on);
    el.addEventListener("pointermove", (e) => {
      const f = this.fingers.get(e.pointerId);
      if (!f) return;
      const dx = e.clientX - f.x, dy = e.clientY - f.y, two = this.fingers.size === 2, was = two ? gap() : 0;
      f.x = e.clientX;
      f.y = e.clientY;
      moved += Math.hypot(dx, dy);
      if (two) this.zoomBy(gap() / Math.max(1, was));
      else if (this.fingers.size === 1) {
        // (slower up close, so the spot under the finger keeps up with it)
        const k = 5 / Math.max(200, this.size.w) / Math.sqrt(this.zoom);
        this.turn(-dx * k, dy * k);
        this.spin = MathUtils.lerp(this.spin, (-dx * k) / 0.016, 0.3);
      }
    }, on);
    const end = (e: PointerEvent) => {
      if (!this.fingers.delete(e.pointerId)) return;
      if (e.type !== "pointerup") this.spin = 0;
      if (this.fingers.size || moved > 8 || e.type !== "pointerup") return;
      this.spin = 0;
      if (e.timeStamp - tapAt < 350) this.home();
      tapAt = e.timeStamp;
    };
    el.addEventListener("pointerup", end, on);
    el.addEventListener("pointercancel", end, on);
    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.zoomBy(Math.exp(-MathUtils.clamp(e.deltaMode ? e.deltaY * 30 : e.deltaY, -120, 120) * 0.002));
    }, { ...on, passive: false });
    el.addEventListener("keydown", (e) => {
      const step = { ArrowLeft: [0.25, 0], ArrowRight: [-0.25, 0], ArrowUp: [0, 0.2], ArrowDown: [0, -0.2] }[e.key];
      if (step) this.turn(step[0], step[1]);
      else if (e.key === "+" || e.key === "=") this.zoomBy(1.2);
      else if (e.key === "-") this.zoomBy(1 / 1.2);
      else if (e.key === "Home") this.home();
      else return;
      e.preventDefault();
      e.stopPropagation(); // (the arrows also turn the tank)
    }, on);
  }

  private turn(yaw: number, tip: number) {
    this.homing = false;
    this.yaw += yaw;
    this.tip = MathUtils.clamp(this.start.tip + this.tip + tip, -TIP, TIP) - this.start.tip;
    this.touched();
  }
  private zoomBy(k: number) {
    this.homing = false;
    this.zoom = MathUtils.clamp(this.zoom * k, 1, ZOOM);
    this.touched();
  }
  private touched() {
    this.dirty = true;
    this.canvas!.dataset.touched = ""; // (the tip under it has done its job)
  }
  /** back to how it started, the short way round */
  private home() {
    this.yaw = MathUtils.euclideanModulo(this.yaw + Math.PI, Math.PI * 2) - Math.PI;
    this.spin = 0;
    this.homing = true;
    this.dirty = true;
  }

  /** Make the model. Its first drawing can take the graphics card seconds to get ready for, so that is done in the background:
   *  its picture (or the one before it) shows until then. */
  private build(renderer: WebGLRenderer) {
    this.coming?.free();
    const s = (this.coming = this.make!());
    this.make = null;
    const v = pictureView(s.root, s.side, s.frame);
    const ready = renderer.compileAsync(v.scene, this.cam);
    v.scene.remove(s.root);
    const show = () => {
      if (this.coming !== s) return; // (let go, or another was picked)
      this.coming = null;
      this.subject?.free();
      this.subject = s;
      this.scene = v.scene;
      this.center = v.center;
      this.start = { yaw: Math.atan2(v.from.x, v.from.z), tip: Math.asin(v.from.y / v.from.length()), dist: v.from.length() };
      this.dirty = true;
    };
    ready.then(show, show);
  }

  /** Call it right before a frame is rendered: it borrows the WebGL canvas, which the frame's own render then draws over.
   *  False: the tank, covered by the Shop, needn't be drawn this time. */
  draw(renderer: WebGLRenderer, dt: number): boolean {
    const { canvas, size } = this;
    if (!canvas || !size.w || !size.h) return true; // (nothing to show, or the sheet is closed)
    if (this.make) this.build(renderer);
    const s = this.subject;
    if (!s) return true;
    const held = this.fingers.size > 0;
    if (this.spin && !held) {
      this.yaw += this.spin * dt;
      this.spin *= Math.exp(-dt * 3.5);
      if (Math.abs(this.spin) < 0.02 || prefs.reducedMotion) this.spin = 0;
      this.dirty = true;
    }
    if (this.homing) {
      const k = prefs.reducedMotion ? 1 : 1 - Math.exp(-dt * 9);
      this.yaw -= this.yaw * k;
      this.tip -= this.tip * k;
      this.zoom += (1 - this.zoom) * k;
      if (Math.abs(this.yaw) + Math.abs(this.tip) + this.zoom - 1 < 0.002) {
        this.yaw = this.tip = 0;
        this.zoom = 1;
        this.homing = false;
      }
      this.dirty = true;
    }
    this.acc += dt;
    const moves = !!s.tick && !prefs.reducedMotion;
    if (!this.dirty && this.acc < 1 / IDLE_FPS - 0.004) return false;
    if (!this.dirty && !moves) {
      this.acc = 0;
      return true;
    }
    if (moves) s.tick!(Math.min(0.1, this.acc));
    this.acc = 0;
    this.dirty = false;

    // as sharp as the screen, as far as the game's canvas has room
    const gl = renderer.domElement, sharp = Math.min(SHARP, devicePixelRatio, gl.width / size.w, gl.height / size.h);
    const w = Math.floor(size.w * sharp), h = Math.floor(size.h * sharp), ratio = renderer.getPixelRatio();
    if (w < 1 || h < 1) return true;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const { cam, center } = this, yaw = this.start.yaw + this.yaw, tip = this.start.tip + this.tip, { dist } = this.start;
    cam.aspect = w / h;
    cam.zoom = this.zoom; // (the lens, not the camera's place: moving in would end up inside a long fish)
    cam.near = dist * 0.1;
    cam.far = dist * 4;
    cam.updateProjectionMatrix();
    cam.position.set(center.x + Math.sin(yaw) * Math.cos(tip) * dist, center.y + Math.sin(tip) * dist, center.z + Math.cos(yaw) * Math.cos(tip) * dist);
    cam.lookAt(center);

    renderer.getViewport(this.viewport);
    renderer.setViewport(0, 0, w / ratio, h / ratio);
    renderer.setScissor(0, 0, w / ratio, h / ratio);
    renderer.setScissorTest(true);
    this.scene.background = this.water ??= waterTexture();
    this.scene.add(s.root); // (only while it is drawn: the pictures are taken in the same place)
    renderer.render(this.scene, cam);
    this.scene.remove(s.root);
    this.scene.background = null;
    renderer.setScissorTest(false);
    renderer.setViewport(this.viewport);
    this.ctx.drawImage(gl, 0, gl.height - h, w, h, 0, 0, w, h);
    canvas.dataset.live = "";
    return true;
  }
}
export const turntable = new Turntable();
