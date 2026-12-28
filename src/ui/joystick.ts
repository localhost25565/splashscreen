// Virtual joystick + action button (a dash) + keyboard + drag-look for 3D POV mode, and switching to another inhabitant.
// Swimming up/down: drag the view (finger or mouse) to tilt, then swim forward.
import { Glide } from "#controls/glide";
import type { PlayerInput } from "#controls/player";
import { $ } from "./hud";
import { hoverTips } from "./tips";

export class PovControls {
  readonly input: PlayerInput = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, looking: false, action: false };
  private joy = { x: 0, y: 0, id: -1 };
  private keys = new Set<string>();
  private lookId = -1;
  private lastX = 0;
  private lastY = 0;
  /** a quick drag carries on for a moment after the finger lifts */
  private readonly glide = new Glide();
  enabled = false;
  onExit: () => void = () => {};
  /** swim on as the next inhabitant (1), or the one before (-1) */
  onSwitch: (dir: 1 | -1) => void = () => {};

  constructor(view: HTMLElement) {
    const base = $("joy");
    const knob = $("joyKnob");
    const R = 46;
    const setKnob = (x: number, y: number) => {
      knob.style.transform = `translate(${x * R}px, ${y * R}px)`;
    };
    base.addEventListener("pointerdown", (e) => {
      this.joy.id = e.pointerId;
      base.classList.add("held");
      base.setPointerCapture(e.pointerId);
      move(e);
    });
    const move = (e: PointerEvent) => {
      if (e.pointerId !== this.joy.id) return;
      const r = base.getBoundingClientRect();
      let x = (e.clientX - (r.left + r.width / 2)) / R;
      let y = (e.clientY - (r.top + r.height / 2)) / R;
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      this.joy.x = x;
      this.joy.y = y;
      setKnob(x, y);
    };
    base.addEventListener("pointermove", move);
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.joy.id) return;
      this.joy = { x: 0, y: 0, id: -1 };
      base.classList.remove("held");
      setKnob(0, 0);
    };
    base.addEventListener("pointerup", end);
    base.addEventListener("pointercancel", end);

    $("btnAction").addEventListener("pointerdown", (e) => { e.preventDefault(); this.input.action = true; });
    $("povPrev").addEventListener("click", () => this.onSwitch(-1));
    $("povNext").addEventListener("click", () => this.onSwitch(1));
    $("btnExit").addEventListener("click", () => this.onExit());
    hoverTips($("hud3d"), $("povTip"));

    // drag anywhere on the 3D view to look around
    view.addEventListener("pointerdown", (e) => {
      if (!this.enabled || this.lookId !== -1) return;
      this.lookId = e.pointerId;
      this.glide.stop();
      // capture: a drag that ends over the joystick or action button must still end here,
      // or the look would stay stuck (tilt held, new drags ignored)
      view.setPointerCapture(e.pointerId);
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    view.addEventListener("pointermove", (e) => {
      if (!this.enabled || e.pointerId !== this.lookId) return;
      this.input.lookX += e.clientX - this.lastX;
      this.input.lookY += e.clientY - this.lastY;
      this.glide.track(e.clientX - this.lastX, e.clientY - this.lastY);
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    const lookEnd = (e: PointerEvent) => {
      if (e.pointerId !== this.lookId) return;
      this.lookId = -1;
      if (e.type === "pointerup") this.glide.release();
    };
    view.addEventListener("pointerup", lookEnd);
    view.addEventListener("pointercancel", lookEnd);
    view.addEventListener("lostpointercapture", lookEnd);

    window.addEventListener("keydown", (e) => {
      if (!this.enabled) return;
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      this.keys.add(e.code);
      if (e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") { if (!e.repeat) this.input.action = true; e.preventDefault(); }
      if (e.code === "Escape") this.onExit();
      if ((e.code === "KeyQ" || e.code === "KeyE") && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) this.onSwitch(e.code === "KeyE" ? 1 : -1);
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
  }

  /** Merge keyboard + touch into input each frame. */
  poll(dt: number) {
    const k = this.keys;
    const kx = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    const ky = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    // joystick: up = forward; small deadzone
    const dz = (v: number) => (Math.abs(v) < 0.12 ? 0 : v);
    this.input.moveX = Math.max(-1, Math.min(1, kx + dz(this.joy.x)));
    this.input.moveY = Math.max(-1, Math.min(1, ky - dz(this.joy.y)));
    const on = this.glide.step(dt);
    if (on) {
      this.input.lookX += on.dx;
      this.input.lookY += on.dy;
    }
    this.input.looking = this.lookId !== -1 || this.glide.going;
  }

  reset() {
    this.keys.clear();
    this.joy = { x: 0, y: 0, id: -1 };
    this.glide.stop();
    $("joyKnob").style.transform = "";
    $("joy").classList.remove("held");
    this.lookId = -1;
    this.input.lookX = this.input.lookY = 0;
    this.input.action = false;
    this.lookId = -1;
  }
}
