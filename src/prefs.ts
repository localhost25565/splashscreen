// Comfort settings saved on the device: reduced motion, the left-handed 3D layout, the wallpaper clock, the color round
// the tank and how the camera answers a drag. The ones CSS cares about are a class or data attribute on <html>, so it can react without any extra
// wiring; the camera's are read as it turns (controls/glide.ts).
const MOTION_KEY = "vivaria.motion.v1"; // "1" reduce, "0" full motion, missing = follow the device setting
const LEFTY_KEY = "vivaria.lefty.v1"; // "1" = joystick on the right, action button and exit on the left
const CLOCK_KEY = "vivaria.wallClock.v1"; // "0" = no clock in wallpaper mode
const CLOCK_SPOT_KEY = "vivaria.wallClockSpot.v1";
const BACKDROP_KEY = "vivaria.backdrop.v1"; // an id from BACKDROPS (scene/surround.ts), missing = the plain dark
const CAMERA_SPEED_KEY = "vivaria.cameraSpeed.v1";
const GLIDE_KEY = "vivaria.glide.v1"; // "1" glide, "0" stop with the finger, missing = glide unless motion is reduced
const INVERT_KEY = "vivaria.invertCamera.v1"; // "1" = the view turns against the drag

/** where the wallpaper clock can sit, row by row */
export const CLOCK_SPOTS = [
  "top left", "top center", "top right",
  "middle left", "middle center", "middle right",
  "bottom left", "bottom center", "bottom right",
] as const;
export type ClockSpot = (typeof CLOCK_SPOTS)[number];

/** how fast a drag turns the camera, and how fast it moves by itself in Watch mode */
export const CAMERA_SPEEDS = ["slow", "normal", "fast"] as const;
export type CameraSpeed = (typeof CAMERA_SPEEDS)[number];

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
let backdrop = read(BACKDROP_KEY) ?? "night";
let cameraSpeed: CameraSpeed = CAMERA_SPEEDS.find((v) => v === read(CAMERA_SPEED_KEY)) ?? "normal";
let glidePref = read(GLIDE_KEY);
let invertCamera = read(INVERT_KEY) === "1";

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
  /** the color of the dark round the tank (BACKDROPS in scene/surround.ts) */
  get backdrop() {
    return backdrop;
  },
  setBackdrop(id: string) {
    backdrop = id;
    write(BACKDROP_KEY, id);
  },
  get cameraSpeed() {
    return cameraSpeed;
  },
  setCameraSpeed(v: CameraSpeed) {
    cameraSpeed = v;
    write(CAMERA_SPEED_KEY, v);
  },
  /** a quick drag keeps the view turning for a moment: the player's choice, or on unless motion is reduced */
  get glide() {
    return glidePref === null ? !this.reducedMotion : glidePref === "1";
  },
  setGlide(v: boolean) {
    glidePref = v ? "1" : "0";
    write(GLIDE_KEY, glidePref);
  },
  get invertCamera() {
    return invertCamera;
  },
  setInvertCamera(v: boolean) {
    invertCamera = v;
    write(INVERT_KEY, v ? "1" : "0");
  },
};

apply();
// following the device setting: keep up if it changes while the game is open
if (typeof matchMedia === "function") {
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", () => motionPref === null && apply());
}
