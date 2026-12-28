// The loading screen: something closes over the screen, the scene changes behind it, then it clears to show the new one.
// It is the first thing you see on load (see veilBoot.ts), and plays again for the Pet Store doors, tank upgrades and
// switching tanks. It has three looks (ui/veilLooks.ts), picked at random and never the same twice in a row, all with
// the same timing. Drawn by a shader on a canvas of its own, no images.
// With "reduce motion", or without WebGL, it is a plain fade.
import "#prefs"; // (puts the reduce-motion class on the page)
import { stackedLogo } from "./logo";
import { LOOKS, type Look } from "./veilLooks";

/** the same for every look, seconds */
const COVER = 0.95;
const REVEAL = 1.75;
/** when the game opens, it stays up at least this long, so the logo can be seen */
const OPEN_MIN = 1700;
/** the plain color for reduced motion; also the page's own before anything is drawn (index.html, styles.css) */
const NIGHT = "#0e1819";

/** the look shown last, so the next one is another (kept on this device) */
const LAST_KEY = "vivaria.veil";
/**
 * Handing the screen across a page reload (a new version): the page about to reload stores the look, its layout and how
 * long it has been up, with a picture of the last frame. The new page's head script shows the picture on its very first
 * paint (see index.html), then veilBoot carries on from there, so it looks like one loading screen, not two.
 */
const HAND_KEY = "vivaria.wipeSeed";
const SNAP_KEY = "vivaria.wipeSnap";

/** read from the page: the inlined boot script has a copy of the settings of its own, which a change later doesn't reach */
const reduced = () => document.documentElement.classList.contains("reduce-motion");

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => clamp01(v) ** 2 * (3 - 2 * clamp01(v));
const pickLook = (not: string | null): Look => {
  const all = (Object.keys(LOOKS) as Look[]).filter((l) => l !== not);
  return all[Math.floor(Math.random() * all.length)];
};
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

interface Drawn {
  program: WebGLProgram;
  at: Record<"R" | "T" | "C" | "H" | "V" | "B" | "S", WebGLUniformLocation | null>;
}

/** One for the whole visit: its canvas and shaders are kept between uses, so a door never waits for a shader to build. */
class Veil {
  /** covers the screen (and takes every tap) while it is in the page */
  private box = document.createElement("div");
  private canvas = document.createElement("canvas");
  private logo = document.createElement("div");
  private gl = this.canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  private programs = new Map<Look, WebGLProgram>();
  private ready = new Map<Look, Drawn>();
  private next: Look;
  private look: Look = "mist";
  private layout = 0;
  /** no shader: a plain color that fades */
  private plain = false;
  private phase: "off" | "cover" | "hold" | "reveal" = "off";
  /** seconds into the phase, and since it was covered. They count drawn frames, never more than 1/20 s each: while the
   *  game is busy loading it waits instead of jumping ahead */
  private t = 0;
  private held = 0;
  private born = 0;
  private last = 0;
  private raf = 0;
  /** share of the full resolution, lowered on a device that can't keep up */
  private sharp = 1;
  private slow = 0;
  private then: (() => void) | null = null;

  constructor() {
    let last: string | null = null;
    try { last = localStorage.getItem(LAST_KEY); } catch { /* private mode */ }
    this.next = pickLook(last);
    this.box.id = "veil";
    this.box.setAttribute("aria-hidden", "true");
    this.box.style.cssText = "position:fixed;inset:0;z-index:60;pointer-events:auto;touch-action:none";
    this.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    this.logo.className = "veil-logo";
    this.box.append(this.canvas, this.logo);
    const gl = this.gl;
    if (gl) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    }
  }

  get up() { return this.phase !== "off"; }
  /** milliseconds it has been up */
  get age() { return performance.now() - this.born; }

  /** start building a look's shader (the browser does it in the background until it is first drawn) */
  private build(look: Look) {
    const gl = this.gl;
    if (!gl || this.programs.has(look)) return;
    const program = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"], [gl.FRAGMENT_SHADER, LOOKS[look]]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.bindAttribLocation(program, 0, "a");
    gl.linkProgram(program);
    this.programs.set(look, program);
  }

  /** the look's shader, built; null if this device can't */
  private drawn(look: Look): Drawn | null {
    const gl = this.gl;
    if (!gl || gl.isContextLost()) return null;
    let d = this.ready.get(look);
    if (!d) {
      this.build(look);
      const program = this.programs.get(look)!;
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        for (const s of gl.getAttachedShaders(program) ?? []) if (gl.getShaderInfoLog(s)) console.warn(`Loading screen (${look}): ${gl.getShaderInfoLog(s)}`);
        return null;
      }
      const at = Object.fromEntries((["R", "T", "C", "H", "V", "B", "S"] as const).map((n) => [n, gl.getUniformLocation(program, n)])) as Drawn["at"];
      this.ready.set(look, (d = { program, at }));
    }
    return d;
  }

  /** put it in the page: `covered` from the first frame (a page that is loading), or about to close over the game */
  private show(covered: boolean, logo: boolean, from?: { look: Look; layout: number; held: number }) {
    this.look = from?.look ?? this.next;
    this.layout = from?.layout ?? Math.floor(Math.random() * 60);
    this.held = from?.held ?? 0;
    try { localStorage.setItem(LAST_KEY, this.look); } catch { /* private mode */ }
    this.plain = reduced() || !this.drawn(this.look);
    this.canvas.hidden = this.plain;
    this.box.style.background = this.plain ? NIGHT : "";
    this.box.style.transition = "";
    this.box.style.opacity = this.plain && !covered ? "0" : "1";
    if (logo && !this.logo.firstChild) this.logo.innerHTML = `${stackedLogo()}<i></i>`;
    this.logo.hidden = !logo;
    this.logo.style.opacity = this.plain ? "1" : "0";
    this.phase = covered ? "hold" : "cover";
    this.t = this.last = this.slow = 0;
    this.born = performance.now();
    document.body.appendChild(this.box);
    if (!this.plain) {
      this.draw();
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  private hide() {
    cancelAnimationFrame(this.raf);
    this.box.remove();
    this.phase = "off";
    this.canvas.width = this.canvas.height = 1; // (nothing to keep in memory till next time)
    this.next = pickLook(this.look);
    if (!reduced()) setTimeout(() => this.build(this.next), 600);
  }

  private async fade(to: "0" | "1") {
    void this.box.offsetWidth; // (so the change below is a transition)
    this.box.style.transition = "opacity 0.26s";
    this.box.style.opacity = to;
    await wait(280);
  }

  /** start covered (the page is loading), with the game's logo */
  open(from?: { look: Look; layout: number; held: number }) {
    this.show(true, true, from);
  }

  /** close over the screen; resolves once nothing shows through */
  async cover() {
    this.show(false, false);
    if (this.plain) await this.fade("1");
    else await new Promise<void>((r) => (this.then = r));
    this.phase = "hold";
  }

  /** clear away; resolves when the scene is fully visible */
  async reveal() {
    if (this.plain) await this.fade("0");
    else {
      this.phase = "reveal";
      this.t = 0;
      await new Promise<void>((r) => (this.then = r));
    }
    this.hide();
  }

  private frame = (now: number) => {
    const gap = this.last ? (now - this.last) / 1000 : 0;
    const dt = Math.min(gap, 0.05);
    this.last = now;
    this.t += dt;
    if (this.phase !== "cover") this.held += dt;
    // too slow while it moves: draw it a little softer (loading itself is slow on any device, so that doesn't count)
    if (this.phase !== "hold" && gap > 0.024 && ++this.slow > 5 && this.sharp > 0.5) {
      this.sharp *= 0.75;
      this.slow = 0;
    }
    if (this.gl!.isContextLost()) this.t = 99; // (nothing can be drawn: don't keep the game waiting)
    else this.draw();
    const over = (this.phase === "cover" && this.t >= COVER) || (this.phase === "reveal" && this.t >= REVEAL);
    if (over) {
      if (this.phase === "cover") { this.phase = "hold"; this.t = 0; }
      const then = this.then;
      this.then = null;
      then?.();
    }
    // (after a reveal the last, empty frame stays till hide() takes the canvas away)
    if (!(over && this.phase === "reveal")) this.raf = requestAnimationFrame(this.frame);
  };

  private draw() {
    const gl = this.gl!, d = this.drawn(this.look);
    if (!d) return;
    const k = Math.min(window.devicePixelRatio || 1, 1.5) * this.sharp;
    const w = Math.max(1, Math.round(window.innerWidth * k)), h = Math.max(1, Math.round(window.innerHeight * k));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    const shown = this.phase === "reveal" ? clamp01(this.t / REVEAL) : 0;
    gl.useProgram(d.program);
    gl.uniform2f(d.at.R, w, h);
    gl.uniform1f(d.at.T, this.held + (this.phase === "cover" ? this.t : COVER));
    gl.uniform1f(d.at.C, this.phase === "cover" ? clamp01(this.t / COVER) : 1);
    gl.uniform1f(d.at.H, this.held);
    gl.uniform1f(d.at.V, shown);
    gl.uniform1f(d.at.B, this.logo.hidden ? 1 : smooth(this.held / 0.45));
    gl.uniform1f(d.at.S, this.layout);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.logo.hidden) return;
    this.logo.style.opacity = String(smooth((this.held - 0.2) / 0.6) * (1 - smooth(shown / 0.3)));
    // the line under the logo creeps on while it loads, and is full once the game is there
    this.logo.style.setProperty("--p", String(this.phase === "reveal" ? 1 : 0.9 * (1 - Math.exp(-this.held / 1.1))));
  }

  /** see HAND_KEY */
  handOff() {
    if (this.up && !this.plain && !this.gl!.isContextLost()) {
      this.draw(); // (the picture has to be taken right after drawing)
      sessionStorage.setItem(HAND_KEY, JSON.stringify({ look: this.look, layout: this.layout, held: this.held }));
      sessionStorage.setItem(SNAP_KEY, this.canvas.toDataURL("image/jpeg", 0.85));
    } else sessionStorage.setItem(SNAP_KEY, "color");
  }
}

/** the page's one loading screen: made by the inlined boot script, or here on the dev server */
const page = window as unknown as { __veil?: Veil };
const veil = () => (page.__veil ??= new Veil());

/** cover, change the scene, hold a beat, then clear. Calls while it is up are ignored. If `swap` throws, it still clears
 *  (and the error is passed on): a cover left up would hide the game and ignore every later one. */
export async function veilWipe(swap: () => void, hold = 350) {
  const v = veil();
  if (v.up) return;
  await v.cover();
  try {
    swap();
    await wait(hold);
  } finally {
    await v.reveal();
  }
}

/** the first load: the page starts covered (veilBoot); once the game has drawn, clear it */
export async function veilOpen() {
  const v = veil();
  if (!v.up) v.open();
  await wait(Math.max(150, OPEN_MIN - v.age));
  await v.reveal();
}

/** start the covered screen at once (called by the tiny script at the top of the page) */
export function veilBoot() {
  if (page.__veil) return;
  // after a reload behind it, carry on with the very same one
  let from: { look: Look; layout: number; held: number } | undefined;
  try {
    const s = JSON.parse(sessionStorage.getItem(HAND_KEY) ?? "null");
    if (s && Object.hasOwn(LOOKS, s.look) && Number.isFinite(s.layout) && Number.isFinite(s.held)) from = s;
    sessionStorage.removeItem(HAND_KEY);
    sessionStorage.removeItem(SNAP_KEY);
  } catch {
    /* private mode */
  }
  veil().open(from);
  // once it has drawn (it covers everything), drop the still picture the page started with
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      document.documentElement.classList.remove("resume");
      document.getElementById("wipeSnap")?.remove();
    }),
  );
}

/** the page is about to reload: store what the next one needs to carry the screen on */
export function veilHandoff() {
  try {
    veil().handOff();
  } catch {
    /* storage full or private mode: the next page just starts its own */
  }
}
