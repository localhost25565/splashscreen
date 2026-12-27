// Graphics quality (Auto / Low / High): one saved preference plus the knobs the renderer reads.
//   Auto - picks Low or High for the device and drops to Low (for good) if the game runs slow.
//   Low  - clean and light: grounding shadows, soft vignette, capped resolution. Easy on phones.
//   High - adds light shafts, drifting motes, finer caustics, rim-lit fish and full resolution.
// Everything stays procedural (no textures) and the adaptive resolution still guards the frame rate.
export type Quality = "low" | "high";
export type GfxMode = Quality | "auto";

const KEY = "splashscreen.gfx.v1";
const SLOW_KEY = "splashscreen.gfx.slow";
/** "0" = the plain, evenly lit look; anything else = the showcase look */
const SHOWCASE_KEY = "splashscreen.showcase.v1";

function loadMode(): GfxMode {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "low" || v === "high" || v === "auto") return v;
  } catch {
    /* private mode */
  }
  return "auto"; // first run: let the game decide
}
function loadSlow(): boolean {
  try {
    return localStorage.getItem(SLOW_KEY) === "1";
  } catch {
    return false;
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
/** what Auto picks: phones start on Low, everything else on High, unless this device already proved slow */
function autoPick(): Quality {
  if (slow) return "low";
  return window.matchMedia?.("(pointer: coarse)").matches ? "low" : "high";
}

/** shared uniforms the shaders read (changing .value switches an effect on or off live, no recompile) */
export const gfxUniforms = {
  /** fish rim light strength */
  rim: { value: 0 },
  /** finer second layer of floor caustics */
  caustic2: { value: 0 },
};

type Listener = (q: Quality) => void;
const listeners = new Set<Listener>();
let slow = loadSlow();
let mode: GfxMode = loadMode();
let current: Quality = mode === "auto" ? autoPick() : mode;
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
    if (m === "auto") {
      slow = false; // choosing Auto again gives the device a fresh try
      save(SLOW_KEY, "0");
    }
    resolve(m === "auto" ? autoPick() : m);
  },
  /** the frame loop calls this when High can't keep up: in Auto mode, step down to Low. Returns true if it did. */
  reportSlow() {
    if (mode !== "auto" || current !== "high") return false;
    slow = true;
    save(SLOW_KEY, "1");
    resolve("low");
    return true;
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
