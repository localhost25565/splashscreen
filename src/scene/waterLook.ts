// How the water looks each frame: its color and fog (clean, green or brown murk), and the darkness
// round the tank, also as seen through the water from inside it.
import { Color, MathUtils, type Material } from "three";
import { TANK } from "#config";
import { prefs } from "#prefs";
import { causticStrength } from "./materials";
import { BACKDROPS, darkness } from "./surround";
import { surfaceLook } from "./waterSurface";
import { MURK_BROWN, MURK_GREEN, WATER_BROWN, WATER_CLEAN, WATER_DIRTY, type Stage } from "./stage";

/** the dark round the tank and the faint glow in it: nearly black in the showcase look, a deep teal in the plain one */
const SHOW = { deep: new Color(0x0c1212), glow: new Color(0x2a3835) };
const PLAIN = { deep: new Color(0x142b31), glow: new Color(0x2c525b) };
/** the other backdrops' colors, the same in both looks */
const PICKED = new Map(BACKDROPS.filter((b) => b.id !== "night").map((b) => [b.id as string, { deep: new Color(b.deep), glow: new Color(b.glow) }]));

/** what the water's look is worked out from, each frame */
export interface WaterLookInputs {
  /** 0..100 */
  cleanliness: number;
  /** the share of algae and murk that is brown (see Tank.brownShare) */
  brownShare: number;
  /** 0 daylight .. 1 deep night */
  night: number;
  /** the camera rig: 0 the 2D front view .. 1 a pet's eye (CameraRig.blend), and its front distance */
  blend: number;
  frontDist: number;
  /** the debug free-fly camera is on */
  noclip: boolean;
  /** the showcase look is on: it is nearly black round the tank */
  showcase: boolean;
  /** seconds since the last frame, also while the tank stands still */
  frameDt: number;
}

export class WaterLook {
  /** how brown the murk is (0 green, 1 brown), drifting toward what is fouling the tank: overfeeding browns it, too much light greens it */
  private murkBrown = 0.5;
  /** 0 seen from the side .. 1 from straight above */
  fromAbove = 0;
  private readonly water = new Color();
  private readonly dirtyWater = new Color();
  /** the color round the tank now: it fades over to another backdrop */
  private around: { deep: Color; glow: Color } | null = null;

  constructor(private readonly stage: Stage) {}

  update(dt: number, w: WaterLookInputs) {
    const { stage } = this;
    const { camera } = stage;
    const dirt = Math.pow(1 - w.cleanliness / 100, 1.3);
    this.murkBrown += (w.brownShare - this.murkBrown) * Math.min(1, dt * 0.05);
    this.dirtyWater.copy(WATER_DIRTY).lerp(WATER_BROWN, this.murkBrown);
    const water = this.water.copy(WATER_CLEAN).lerp(this.dirtyWater, dirt);
    stage.murk.material.color.copy(MURK_GREEN).lerp(MURK_BROWN, this.murkBrown);
    stage.fog.color.copy(water);
    const b = w.blend;
    const frontDist = w.frontDist - TANK.d / 2; // the front camera's distance to the glass (zooming out moves it back: the fog must start behind the tank)
    const nearF = frontDist + 0.5, farF = frontDist + MathUtils.lerp(70, 7, dirt);
    const nearP = 0.3, farP = MathUtils.lerp(26, 5, dirt);
    stage.fog.near = MathUtils.lerp(nearF, nearP, b);
    stage.fog.far = MathUtils.lerp(farF, farP, b);
    // the dark round the tank stays out of the water fog. From inside the tank it is seen through the water, so it
    // takes the water's color there (deeper at night)
    const want = PICKED.get(prefs.backdrop) ?? (w.showcase ? SHOW : PLAIN), k = 1 - Math.exp(-4 * w.frameDt);
    const around = (this.around ??= { deep: want.deep.clone(), glow: want.glow.clone() });
    around.deep.lerp(want.deep, k);
    around.glow.lerp(want.glow, k);
    const through = (w.showcase ? 0.22 : 0.6) * (1 - 0.75 * w.night);
    darkness.deep.value.copy(water).multiplyScalar(through * 0.55).lerp(around.deep, 1 - b);
    darkness.glow.value.copy(water).multiplyScalar(through).lerp(around.glow, 1 - b);
    causticStrength.value = (w.showcase ? 0.09 : 0.2) * (1 - dirt * 0.8);
    // the camera in the water (the fish's view, once the swoop has passed through the front glass): from there the
    // glass is hazed from inside; from anywhere outside, by the algae films and the side panes' water sheets
    const cp = camera.position;
    const inWater = !w.noclip && Math.abs(cp.x) < TANK.w / 2 && Math.abs(cp.z) < TANK.d / 2 && cp.y > 0 && cp.y < TANK.h;
    // looking down into the tank, the sunlit surface would lie over everything like milk: it clears as the view rises
    this.fromAbove = MathUtils.smoothstep((cp.y - TANK.h) / Math.max(1, Math.hypot(cp.x, cp.y - TANK.h, cp.z)), 0.25, 0.85);
    (stage.surface.material as Material).opacity = w.showcase ? MathUtils.lerp(0.45, 0.12, this.fromAbove) : 0.45;
    surfaceLook.inside.value = inWater ? 1 : 0;
    stage.haze.visible = inWater;
    stage.hazeMin.value = 0.03 + dirt * 0.5;
    stage.murk.material.opacity = dirt * 0.45;
    stage.murk.visible = !inWater && dirt > 0.02;
    stage.glassMat.opacity = 0.06 + dirt * 0.12;
    stage.sideWaterMat.opacity = (w.showcase ? 0.3 : 0.5) + dirt * 0.35;
    for (const o of stage.sidePanels) o.visible = !inWater && !w.noclip;
  }
}
