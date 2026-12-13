// Comfort settings saved on the device: reduced motion, the left-handed 3D layout and the wallpaper clock.
// Each one is a class or data attribute on <html>, so CSS can react to it without any extra wiring.
const MOTION_KEY = "splashscreen.motion.v1"; // "1" reduce, "0" full motion, missing = follow the device setting
const LEFTY_KEY = "splashscreen.lefty.v1"; // "1" = joystick on the right, dash and exit on the left
const CLOCK_KEY = "splashscreen.wallClock.v1"; // "0" = no clock in wallpaper mode
const CLOCK_SPOT_KEY = "splashscreen.wallClockSpot.v1";

/** where the wallpaper clock can sit, row by row */
export const CLOCK_SPOTS = [
  "top left", "top center", "top right",
  "middle left", "middle center", "middle right",
  "bottom left", "bottom center", "bottom right",
] as const;
export type ClockSpot = (typeof CLOCK_SPOTS)[number];

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private mode
  }
}
function write(key: string, v: string) {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* ignore */
  }
}

const systemReduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

let motionPref = read(MOTION_KEY);
let lefty = read(LEFTY_KEY) === "1";
let wallClock = read(CLOCK_KEY) !== "0";
let clockSpot: ClockSpot = CLOCK_SPOTS.find((p) => p === read(CLOCK_SPOT_KEY)) ?? "top center";

function apply() {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  html.classList.toggle("reduce-motion", prefs.reducedMotion);
  html.classList.toggle("lefty", lefty);
  html.classList.toggle("no-wall-clock", !wallClock);
  html.dataset.clock = clockSpot;
}

export const prefs = {
  /** true when animations should be cut down: the player's choice, or the device setting if they never chose */
  get reducedMotion() {
    return motionPref === null ? systemReduced() : motionPref === "1";
  },
  setReducedMotion(v: boolean) {
    motionPref = v ? "1" : "0";
    write(MOTION_KEY, motionPref);
    apply();
  },
  get leftHanded() {
    return lefty;
  },
  setLeftHanded(v: boolean) {
    lefty = v;
    write(LEFTY_KEY, v ? "1" : "0");
    apply();
  },
  get wallClock() {
    return wallClock;
  },
  setWallClock(v: boolean) {
    wallClock = v;
    write(CLOCK_KEY, v ? "1" : "0");
    apply();
  },
  get wallClockSpot() {
    return clockSpot;
  },
  setWallClockSpot(v: ClockSpot) {
    clockSpot = v;
    write(CLOCK_SPOT_KEY, v);
    apply();
  },
};

apply();
// following the device setting: keep up if it changes while the game is open
if (typeof matchMedia === "function") {
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", () => motionPref === null && apply());
}
