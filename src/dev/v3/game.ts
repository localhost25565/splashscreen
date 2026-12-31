// The real game with one of the two full tanks in it, for the speed test, the look test and the React Three Fiber test.
//   ?tank=40|125  &gfx=low|high  &how=today|look|fiber  &min=minutes to measure (0: just look)  &queue=what to run after
// guard.js has already put pretend storage in place of the player's.
import type { WebGLRenderer } from "three";
import { Meter, type Summary } from "./meter";
import { fullTank, tankName, type Gfx, type TankId } from "./tanks";
import type { Report } from "./report";

const w = window as unknown as {
  __v3safe?: boolean;
  __v3still?: { frames: number; step(): void };
  __v3next: (frame: () => void, win: Window) => number;
  __game: any;
};
if (!w.__v3safe) throw new Error("guard.js didn't run: stopping before the game can touch a saved game.");

const q = new URLSearchParams(location.search);
const tankId: TankId = q.get("tank") === "125" ? "125" : "40", gfx: Gfx = q.get("gfx") === "low" ? "low" : "high";
const how = q.get("how") === "fiber" ? "fiber" : q.get("how") === "look" ? "look" : "today";
const minutes = Math.min(20, Math.max(0, +(q.get("min") ?? 0) || 0));
/** seconds before counting starts: the loading screen lifts and the graphics chip readies its programs */
const SETTLE = 12;

localStorage.setItem("vivaria.save.v1", fullTank(tankId));
localStorage.setItem("vivaria.gfx.v1", gfx); // (Low or High by name, so the game won't change it by itself)

// ---- the game asks here for its next frame (serve.ts points it here), so its work can be timed and React can drive it
let gameFrame: () => void = () => {}, byReact = false, renderer: WebGLRenderer | null = null;
const meter = new Meter(() => renderer?.getPixelRatio() ?? 0);
let drawn = 0;
function turn() {
  if (w.__v3still) {
    if (drawn >= w.__v3still.frames) {
      // (held on this frame, until a check asks for more)
      if (!byReact) requestAnimationFrame(turn);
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
  return byReact ? 0 : win.requestAnimationFrame(turn);
};

const { Lens } = await import("#scene/lens");
const draw = Lens.prototype.render;
Lens.prototype.render = function (...args) {
  renderer ??= (this as unknown as { renderer: WebGLRenderer }).renderer;
  draw.apply(this, args);
};
const { look, addLook } = await import("./look");
if (how === "look") {
  look.show = minutes ? "new" : ((["today", "new"] as const).find((s) => s === q.get("show")) ?? "split");
  addLook();
}
await import("../../main");
const game = w.__game;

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

if (how === "fiber") {
  // (once the game has drawn, so its renderer is known)
  while (!renderer) await new Promise((go) => setTimeout(go, 30));
  const { runInFiber } = await import("./inFiber");
  byReact = true;
  await runInFiber(game, renderer, turn);
}

// ------------------------------------------------------------------ the test's own small panel
const HOW = { today: "Today's version", look: "New look", fiber: "In React Three Fiber" };
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = "") => {
  const e = document.createElement(tag);
  e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const box = el("aside", "", "v3box");
const fold = el("button", HOW[how], "v3fold");
const shut = (on: boolean) => {
  box.classList.toggle("shut", on);
  fold.setAttribute("aria-expanded", String(!on));
};
fold.onclick = () => shut(!box.classList.contains("shut"));
shut(!minutes && innerWidth < 600); // (on a phone it would cover the tank)
box.append(fold, el("p", `${tankName(tankId)}, ${gfx === "low" ? "Low" : "High"}`));
const line = el("p", "");
const back = el("a", "Back to the tests");
back.href = "/";
box.append(line);
// (keys and taps on the panel are not for the game)
for (const e of ["pointerdown", "pointerup", "click", "keydown", "touchstart", "wheel"]) box.addEventListener(e, (ev) => ev.stopPropagation());

if (how === "look") {
  const row = el("div", "", "v3row"), names = { today: "Today", split: "Side by side", new: "New" } as const, bs: HTMLButtonElement[] = [];
  const bar = el("div", "", "v3split");
  const show = () => {
    bs.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.show === look.show)));
    bar.hidden = look.show !== "split";
    bar.style.left = `${look.at * 100}%`;
  };
  for (const k of ["today", "split", "new"] as const) {
    const b = el("button", names[k]);
    b.dataset.show = k;
    b.onclick = () => {
      look.show = k;
      show();
    };
    bs.push(b);
    row.append(b);
  }
  bar.append(el("span", "Today"), el("span", "New"));
  bar.onpointerdown = (e) => {
    e.stopPropagation();
    bar.setPointerCapture(e.pointerId);
  };
  bar.onpointermove = (e) => {
    if (!bar.hasPointerCapture(e.pointerId)) return;
    look.at = Math.min(0.97, Math.max(0.03, e.clientX / innerWidth));
    show();
  };
  box.append(row);
  for (const [on, much, name] of [["reflections", "reflect", "Reflections"], ["shading", "shade", "Soft shading"]] as const) {
    const label = el("label"), tick = el("input"), slide = el("input");
    tick.type = "checkbox";
    tick.checked = look[on];
    tick.onchange = () => (look[on] = tick.checked);
    slide.type = "range";
    slide.min = "0";
    slide.max = "2";
    slide.step = "0.1";
    slide.value = "1";
    slide.setAttribute("aria-label", `${name} strength`);
    slide.oninput = () => (look[much] = +slide.value);
    label.append(tick, name);
    const r = el("div", "", "v3row");
    r.append(label, slide);
    box.append(r);
  }
  if (!minutes) document.body.append(bar);
  show();
}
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
    when: new Date().toISOString(), tank: tankId, gfx, how, minutes: +(meter.seconds / 60).toFixed(1), total, slices: meter.slices, breaks: meter.breaks,
    kept: now.pets === from.pets && now.items === from.items, pets: now.pets, items: now.items,
    screen: `${innerWidth}x${innerHeight}, ${devicePixelRatio} pixels per point`, installed: matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || (navigator as { standalone?: boolean }).standalone === true,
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
  const [first, ...rest] = queue.split(","), [tank, g] = first.split(".");
  const n = new URLSearchParams({ tank, gfx: g, how, min: String(minutes) });
  if (rest.length) n.set("queue", rest.join(","));
  return n.toString();
}
let shown = 0;
function each(t: number) {
  if (ended) return;
  requestAnimationFrame(each);
  if (minutes && !meter.on && performance.now() - opened > SETTLE * 1000) {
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
Object.assign(window, { __v3: { look, meter, count, get drawn() { return drawn; }, get renderer() { return renderer; } } });
