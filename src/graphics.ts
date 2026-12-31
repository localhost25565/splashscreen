// Graphics quality (Auto / Low / High): one saved preference plus the knobs the renderer reads.
//   Auto - picks High if a quick speed check says this device can draw it, else Low. Low is never for good: the check runs
//          again the next time the game opens (an iPhone in Low Power Mode is slow today, not for ever).
//   Low  - clean and light: grounding shadows, soft vignette, capped resolution. Easy on phones.
//   High - adds light shafts, drifting motes, finer caustics, rim-lit fish and full resolution.
// Everything stays procedural (no textures) and the adaptive resolution still guards the frame rate.
export type Quality = "low" | "high";
export type GfxMode = Quality | "auto";

const KEY = "vivaria.gfx.v1";
/** what Auto found last: "high" is trusted from then on (the frame loop still watches it), "low" is checked again */
const AUTO_KEY = "vivaria.gfx.auto.v1";
/** "0" = the plain, evenly lit look; anything else = the showcase look */
const SHOWCASE_KEY = "vivaria.showcase.v1";

function loadMode(): GfxMode {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "low" || v === "high" || v === "auto") return v;
  } catch {
    /* private mode */
  }
  return "auto"; // first run: let the game decide
}
function loadFound(): Quality | null {
  try {
    const v = localStorage.getItem(AUTO_KEY);
    return v === "high" || v === "low" ? v : null;
  } catch {
    return null;
  }
}
function loadShowcase(): boolean {
  try {
    return localStorage.getItem(SHOWCASE_KEY) !== "0";
  } catch {
    return true;
  }
}
const save = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};

/** shared uniforms the shaders read (changing .value switches an effect on or off live, no recompile) */
export const gfxUniforms = {
  /** fish rim light strength */
  rim: { value: 0 },
  /** finer second layer of floor caustics */
  caustic2: { value: 0 },
};

type Listener = (q: Quality) => void;
const listeners = new Set<Listener>();
let mode: GfxMode = loadMode();
/** Auto still has to check this device's speed. It starts on High for that, behind the loading screen */
let unchecked = mode === "auto" && loadFound() !== "high";
let current: Quality = mode === "auto" ? "high" : mode;
/** runs the speed check (main.ts), once the game can draw */
let check: (() => void) | null = null;
let showcase = loadShowcase();
const showcaseListeners = new Set<(on: boolean) => void>();

function apply() {
  const high = current === "high";
  gfxUniforms.rim.value = high ? 0.22 : 0;
  gfxUniforms.caustic2.value = high ? 1 : 0;
  document.documentElement.dataset.gfx = current;
  document.documentElement.classList.toggle("showcase", showcase);
}
apply();

function resolve(q: Quality) {
  if (q === current) return;
  current = q;
  apply();
  for (const l of listeners) l(q);
}

export const graphics = {
  get quality() {
    return current;
  },
  get high() {
    return current === "high";
  },
  /** the player's choice: Auto, Low or High */
  get mode() {
    return mode;
  },
  setMode(m: GfxMode) {
    mode = m;
    save(KEY, m);
    unchecked = m === "auto"; // choosing Auto (again) checks the device afresh
    resolve(m === "auto" ? "high" : m);
    if (unchecked) check?.();
  },
  /** Auto hasn't found out yet what this device can draw: it is on High, to be measured */
  get unchecked() {
    return unchecked;
  },
  /** how to run the check when Auto is chosen while the game is open (it ends with `found`) */
  set onCheck(run: () => void) {
    check = run;
  },
  /** in Auto: what this device can draw, from the speed check, or from the frame loop when High turned out too heavy */
  found(q: Quality) {
    if (mode !== "auto") return;
    unchecked = false;
    save(AUTO_KEY, q);
    resolve(q);
  },
  /** the showcase look: darkness round the tank, one strong sun with real shadows, fine surface detail and a camera lens
   *  (scene/lens.ts). On either quality; off, the tank is evenly lit as it always was. */
  get showcase() {
    return showcase;
  },
  setShowcase(on: boolean) {
    if (on === showcase) return;
    showcase = on;
    save(SHOWCASE_KEY, on ? "1" : "0");
    apply();
    for (const l of showcaseListeners) l(on);
  },
  /** run `fn` now and whenever the showcase look is switched on or off */
  onShowcase(fn: (on: boolean) => void) {
    showcaseListeners.add(fn);
    fn(showcase);
  },
  /** run `fn` now and whenever the quality changes */
  onChange(fn: Listener) {
    listeners.add(fn);
    fn(current);
  },
  /** highest device-pixel ratio worth rendering at this quality */
  maxPixelRatio() {
    const dpr = window.devicePixelRatio || 1;
    const coarse = window.matchMedia?.("(pointer: coarse)").matches;
    return current === "high" ? Math.min(dpr, coarse ? 1.75 : 2) : Math.min(dpr, 1.25);
  },
};
