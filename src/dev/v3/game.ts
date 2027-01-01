// The real game as it is now with one of the two full tanks in it, to measure it and compare it with the version before the move
// into React Three Fiber (build.ts builds that one from git, with its own copy of this file and of the look and React tests).
//   ?tank=40|125  &gfx=low|high  &how=moved  &min=minutes to measure (0: just look)  &queue=what to run after
//   &part=what to leave out (parts.ts)  &set=which cost test it belongs to
// guard.js has already put pretend storage in place of the player's.
import { NeutralToneMapping, type WebGLRenderer } from "three";
import { Meter, type Summary } from "./meter";
import { fullTank, tankName, type Gfx, type TankId } from "./tanks";
import type { Report } from "./report";
import { PARTS, holdSharpness, isPart, leaveOut, without } from "./parts";

const w = window as unknown as {
  __v3safe?: boolean;
  __v3still?: { frames: number; step(): void };
  __v3next: (frame: () => void, win: Window) => number;
  __game: any;
};
if (!w.__v3safe) throw new Error("guard.js didn't run: stopping before the game can touch a saved game.");

const q = new URLSearchParams(location.search);
const tankId: TankId = q.get("tank") === "125" ? "125" : "40", gfx: Gfx = q.get("gfx") === "low" ? "low" : "high";
const how = "moved";
const minutes = Math.min(20, Math.max(0, +(q.get("min") ?? 0) || 0));
const part = isPart(q.get("part")) ? (q.get("part") as keyof typeof PARTS) : null, set = q.get("set") ?? "";
const sharpness = devicePixelRatio; // (the screen's own: the cost test holds it still below)
/** seconds before counting starts: the loading screen lifts and the graphics chip readies its programs */
const SETTLE = 12;
/** and then until no picture has been held up this long (ms) for 3 seconds (the chip's programs can take a good while), but no
 *  longer than a minute and a half */
const HELD = 250, CALM = 3, PATIENCE = 90;

localStorage.setItem("vivaria.save.v1", fullTank(tankId));
localStorage.setItem("vivaria.gfx.v1", gfx); // (Low or High by name, so the game won't change it by itself)

// ---- the game asks here for its next frame (build.ts points it here), so its work can be timed
let gameFrame: () => void = () => {}, renderer: WebGLRenderer | null = null;
const meter = new Meter(() => renderer?.getPixelRatio() ?? 0);
let drawn = 0;
function turn() {
  if (w.__v3still) {
    if (drawn >= w.__v3still.frames) {
      // (held on this frame, until a check asks for more)
      requestAnimationFrame(turn);
      return;
    }
    w.__v3still.step();
  }
  drawn++;
  const t = performance.now();
  gameFrame();
  meter.worked(performance.now() - t);
}
w.__v3next = (frame, win) => {
  gameFrame = frame;
  return win.requestAnimationFrame(turn);
};

if (part) holdSharpness(part);
const { Lens } = await import("#scene/lens");
let draw = Lens.prototype.render;
if (part) draw = without(part, draw as never, NeutralToneMapping, () => w.__game) as typeof draw;
Lens.prototype.render = function (...args) {
  renderer ??= (this as unknown as { renderer: WebGLRenderer }).renderer;
  draw.apply(this, args);
};
await import("../../main");
const game = w.__game;
if (part) leaveOut(part, (await import("#scene/surfaceDetail")).detail);

// ---- hold the tank as it is: nobody is born, eaten, starves or falls ill, and no plant spreads, so it is as full at the end as
// at the start
const life = game.life, still = () => {};
life.growPlants = life.growDuckweed = life.tryBreed = life.tryHunt = life.tryPredation = still;
game.items.uprootNear = () => null;
game.items.nibbleFloater = () => false;
function hold() {
  for (const f of game.fish) Object.assign(f, { hunger: 85, happiness: 90, health: 100, sick: false });
  Object.assign(game.state.env, { cleanliness: 85, oxygen: 90, temp: 25.5, nutrients: 50 });
}
hold();
setInterval(hold, 1000);
const count = () => ({ pets: game.fish.length as number, items: game.state.items.length as number });

// ------------------------------------------------------------------ the test's own small panel
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = "") => {
  const e = document.createElement(tag);
  e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const box = el("aside", "", "v3box");
const fold = el("button", "After the move", "v3fold");
const shut = (on: boolean) => {
  box.classList.toggle("shut", on);
  fold.setAttribute("aria-expanded", String(!on));
};
fold.onclick = () => shut(!box.classList.contains("shut"));
shut(!minutes && innerWidth < 600); // (on a phone it would cover the tank)
box.append(fold, el("p", `${tankName(tankId)}, ${gfx === "low" ? "Low" : "High"}${part ? `. ${PARTS[part]}` : ""}`));
const line = el("p", "");
const back = el("a", "Back to the tests");
back.href = "/";
box.append(line);
// (keys and taps on the panel are not for the game)
for (const e of ["pointerdown", "pointerup", "click", "keydown", "touchstart", "wheel"]) box.addEventListener(e, (ev) => ev.stopPropagation());

box.append(back);
document.body.append(box);

// ------------------------------------------------------------------ measuring
const from = count();
let begun = 0;
const opened = performance.now();
let ended = false;
async function end() {
  ended = true;
  const total: Summary = meter.finish(), now = count();
  const gl = renderer!.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info");
  const report: Report = {
    when: new Date().toISOString(), tank: tankId, gfx, how, ...(part ? { part, set } : {}), minutes: +(meter.seconds / 60).toFixed(1), total, slices: meter.slices, breaks: meter.breaks,
    kept: now.pets === from.pets && now.items === from.items, pets: now.pets, items: now.items,
    screen: `${innerWidth}x${innerHeight}, ${sharpness} pixels per point`, installed: matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || (navigator as { standalone?: boolean }).standalone === true,
    chip: String((info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER)), browser: navigator.userAgent,
  };
  let kept = false;
  try {
    kept = (await fetch("/results", { method: "POST", body: JSON.stringify(report) })).ok;
  } catch { /* said below */ }
  line.textContent = `Done: ${total.fps.toFixed(1)} frames a second on average, ${total.slowest.toFixed(1)} in the slowest 10 seconds.${kept ? "" : " The numbers could NOT be saved: write these down."}`;
  const next = q.get("queue");
  if (next && kept) setTimeout(() => (location.href = "/game?" + nextUp(next)), 1500);
  else if (kept) setTimeout(() => (location.href = "/#results"), 2500);
}
/** the first test in the queue, with the rest behind it ("40.low,40.high") */
function nextUp(queue: string) {
  const [first, ...rest] = queue.split(","), [tank, g, leave] = first.split(".");
  const n = new URLSearchParams({ tank, gfx: g, how, min: String(minutes), ...(leave ? { part: leave, set } : {}) });
  if (rest.length) n.set("queue", rest.join(","));
  return n.toString();
}
let shown = 0, lastFrame = 0, calmFrom = 0;
function each(t: number) {
  if (ended) return;
  requestAnimationFrame(each);
  if (t - lastFrame > HELD) calmFrom = t;
  lastFrame = t;
  const waited = (performance.now() - opened) / 1000;
  if (minutes && !meter.on && waited > SETTLE && (t - calmFrom > CALM * 1000 || waited > PATIENCE)) {
    begun ||= t;
    meter.start();
    // (keep the screen on, where the browser allows it: not on an iPhone over Wi-Fi)
    void navigator.wakeLock?.request("screen").catch(() => {});
  }
  meter.frame(t);
  if (t - shown < 500) return;
  shown = t;
  if (!minutes) return;
  const left = Math.max(0, minutes * 60 - meter.seconds);
  line.textContent = meter.on ? `${meter.now.toFixed(0)} frames a second. ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")} left. Don't touch anything.` : "Getting ready…";
  if (meter.on && left <= 0) void end();
}
if (!w.__v3still) requestAnimationFrame(each);
// (for the checks in the container)
Object.assign(window, { __v3: { meter, count, get drawn() { return drawn; }, get renderer() { return renderer; } } });
