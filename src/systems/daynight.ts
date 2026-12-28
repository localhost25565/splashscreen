// Day/night cycle, 20 minutes in all: 10 minutes of day, a 1.5-minute dusk, 7 minutes of night and a 1.5-minute dawn.
// Driven by the saved play-time counter, so the cycle carries on where you left off.
const DAY_SECONDS = 600;
const DUSK_SECONDS = 90;
const NIGHT_SECONDS = 420;
const DAWN_SECONDS = 90;
const NIGHT_FROM = DAY_SECONDS + DUSK_SECONDS;
const DAWN_FROM = NIGHT_FROM + NIGHT_SECONDS;
/** real seconds in one in-game day */
export const CYCLE = DAWN_FROM + DAWN_SECONDS;

const smooth = (x: number) => x * x * (3 - 2 * x);

/** 0 = full daylight, 1 = deep night. */
export function nightAmount(time: number): number {
  const t = ((time % CYCLE) + CYCLE) % CYCLE;
  if (t < DAY_SECONDS) return 0;
  if (t < NIGHT_FROM) return smooth((t - DAY_SECONDS) / DUSK_SECONDS);
  if (t < DAWN_FROM) return 1;
  return 1 - smooth((t - DAWN_FROM) / DAWN_SECONDS);
}

/** In-game clock: full day from 6 AM to 6 PM, dusk until 7:48 PM, night until 4:12 AM, then dawn. `night` turns with the dusk and dawn messages. */
export function clockInfo(time: number): { text: string; night: boolean } {
  const t = ((time % CYCLE) + CYCLE) % CYCLE;
  const mins = Math.floor(((6 + (t / CYCLE) * 24) % 24) * 60);
  const h = Math.floor(mins / 60), m = mins % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return { text: `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`, night: nightAmount(time) > 0.5 };
}

/** In-game hour of day, 0..24 (the clock starts at 6 AM). */
export function gameHour(time: number): number {
  const t = ((time % CYCLE) + CYCLE) % CYCLE;
  return (6 + (t / CYCLE) * 24) % 24;
}

/** Fish rest by the in-game clock: 9 PM to 7 AM. */
export function isRestTime(time: number): boolean {
  const h = gameHour(time);
  return h >= 21 || h < 7;
}

/** real seconds per in-game hour */
export const GAME_HOUR = CYCLE / 24;

/** Parents drop by at random times, only while they're up and about: 8 AM to 8 PM in-game. */
export const CHECKIN_FROM = 8;
export const CHECKIN_TO = 20;

/** When the parents next look in: 30 to 105 seconds from `now`, moved into the 8 AM-8 PM window (about 9 visits a day).
 *  In real seconds, not in-game hours, so the allowance per minute played doesn't hang on how long a day is. */
export function nextCheckinTime(now: number): number {
  let t = now + 30 + Math.random() * 75;
  const h = gameHour(t);
  if (h < CHECKIN_FROM || h >= CHECKIN_TO) {
    // after hours: the first visit of the next day comes within 45 seconds of 8 AM
    t += ((CHECKIN_FROM - h + 24) % 24) * GAME_HOUR + Math.random() * 45;
  }
  return t;
}

export const SHOP_OPEN_HOUR = 8;
export const SHOP_CLOSE_HOUR = 20;

/** The Pet Store is open from 8 AM to 8 PM in-game. */
export function isShopOpen(time: number): boolean {
  const h = gameHour(time);
  return h >= SHOP_OPEN_HOUR && h < SHOP_CLOSE_HOUR;
}

/** multiply by white = unchanged; by a deep blue = night: 0..255 each */
const tintRGB = (n: number): [number, number, number] => [Math.round(255 - n * (255 - 34)), Math.round(255 - n * (255 - 48)), Math.round(255 - n * (255 - 104))];
const css = ([r, g, b]: [number, number, number]) => `rgb(${r},${g},${b})`;

/** Where the tank sits on screen, for the night tint: a convex outline in 0..1 view coordinates,
 *  or null when the camera is inside the tank (it fills the view). */
export type TankOutline = [number, number][] | null;

/** A moonlit-blue multiply tint laid over the 3D view. While the Tank Light shines the tank is cut out of it
 *  and gets its own, lighter tint, so a lit tank looks the same at night as by day while everything round it goes dark. */
export class NightTint {
  private room: HTMLDivElement;
  private tank: HTMLDivElement;
  private lastRoom = "";
  private lastTank = "";
  private lastClip = "";
  private wasNight: boolean | null = null;
  constructor(parent: HTMLElement) {
    this.room = document.createElement("div");
    this.room.id = "nightTint";
    this.tank = document.createElement("div");
    this.tank.id = "nightTintTank";
    parent.append(this.room, this.tank);
  }

  /** returns "dusk" / "dawn" the moment the night crosses halfway, else null.
   *  `dim` (0..1) scales how dark it gets round the tank; `lit` (0..1) is how much the Tank Light holds the night off the tank. */
  update(time: number, dim = 1, lit = 0, outline: TankOutline = null): "dusk" | "dawn" | null {
    const raw = nightAmount(time);
    const roomCol = css(tintRGB(raw * dim)), tankCol = css(tintRGB(raw * (1 - lit)));
    const split = raw > 0.002 && roomCol !== tankCol;
    let clip = "";
    if (split) {
      const pts = (outline ?? []).map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`);
      // camera inside the tank: the tank fills the view; else the dark round it keeps a tank-shaped hole (the bridge to it cancels out under evenodd)
      clip = outline ? `polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${pts.join(", ")}, ${pts[0]}, 0% 0%)|polygon(${pts.join(", ")})` : "none|none";
    }
    if (clip !== this.lastClip) {
      this.lastClip = clip;
      const [roomClip, tankClip] = clip ? clip.split("|") : ["none", "none"];
      this.room.style.display = clip && !outline ? "none" : "";
      this.room.style.clipPath = roomClip;
      this.tank.style.display = clip ? "block" : "none";
      this.tank.style.clipPath = tankClip;
    }
    if (roomCol !== this.lastRoom) this.room.style.backgroundColor = this.lastRoom = roomCol;
    if (tankCol !== this.lastTank) this.tank.style.backgroundColor = this.lastTank = tankCol;
    const night = raw > 0.5;
    const ev = this.wasNight === null || night === this.wasNight ? null : night ? "dusk" : "dawn";
    this.wasNight = night;
    return ev;
  }
}
