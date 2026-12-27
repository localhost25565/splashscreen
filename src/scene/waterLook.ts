// How the water looks each frame: its color and fog (clean, green or brown murk), the room seen through it from
// inside the tank, the time of day's tone on the room, and what shows in the 2D, 3D and free-fly views.
import { Color, MathUtils, type MeshStandardMaterial } from "three";
import { TANK } from "#config";
import { causticStrength } from "./materials";
import { MURK_BROWN, MURK_GREEN, WATER_BROWN, WATER_CLEAN, WATER_DIRTY, type Stage } from "./stage";

const WHITE = new Color(1, 1, 1);
/** the room's light in the 3D views: through the window at sunset / sunrise, and from its own lamp after dark */
const TONE_DUSK = new Color(1, 0.66, 0.46);
const TONE_LAMP = new Color(1, 0.8, 0.56);
/** the showcase look: how far the room steps back round the lit tank (by day; the night dims it by itself), its cool
 *  cast, and what shows past the room's edges */
const SHOW_ROOM = new Color(0.045, 0.058, 0.066);
const SHOW_CLEAR = 0x070c0e;

/** what the water's look is worked out from, each frame */
export interface WaterLookInputs {
  /** 0..100 */
  cleanliness: number;
  /** the share of algae and murk that is brown (see Tank.brownShare) */
  brownShare: number;
  /** 0 daylight .. 1 deep night */
  night: number;
  /** the room's ceiling lamp, 0 off .. 1 on */
  roomLights: number;
  /** the night tint's darkening of the room, per color channel (NightTint.roomShade) */
  roomShade: readonly [number, number, number];
  /** the camera rig: 0 the 2D front view .. 1 a pet's eye (CameraRig.blend), its front distance, and whether it is swung round */
  blend: number;
  frontDist: number;
  orbited: boolean;
  /** the debug free-fly camera is on */
  noclip: boolean;
  /** the showcase look is on: the room goes dark round the tank */
  showcase: boolean;
}

export class WaterLook {
  /** how brown the murk is (0 green, 1 brown), drifting toward what is fouling the tank: overfeeding browns it, too much light greens it */
  private murkBrown = 0.5;
  /** 0 seen from the side .. 1 from straight above */
  fromAbove = 0;
  private readonly water = new Color();
  private readonly dirtyWater = new Color();
  private readonly roomTint = new Color();
  private readonly timeTone = new Color();
  private readonly showTone = new Color();

  constructor(private readonly stage: Stage) {}

  update(dt: number, w: WaterLookInputs) {
    const { stage } = this;
    const { camera, renderer } = stage;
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
    // the room stays out of the water fog: from inside the tank it is seen through the water and glass as one even
    // tint, a little dimmer and bluer (murkier the dirtier the water)
    const roomTint = this.roomTint.setRGB(1, 1, 1).lerp(water, b * (0.3 + 0.45 * dirt)).multiplyScalar(1 - b * (0.2 + 0.25 * dirt));
    // ...and the time of day. The front view reads it from the sky in the window behind the tank; the 3D views mostly
    // look away from it, so the room itself takes the tone: a golden glow through the window as the sun goes down or
    // comes up, and a warm lamp-lit cast in the evening
    const twilight = 4 * w.night * (1 - w.night);
    this.timeTone.setRGB(1, 1, 1).lerp(TONE_DUSK, twilight).lerp(TONE_LAMP, w.night * Math.max(0, w.roomLights) * 0.85);
    roomTint.multiply(this.timeTone.lerp(WHITE, 1 - b));
    // from inside a lit tank the night overlay only darkens the tank, so the room takes its own night here
    const [sr, sg, sb] = w.roomShade;
    roomTint.r *= sr; roomTint.g *= sg; roomTint.b *= sb;
    if (w.showcase) roomTint.multiply(this.showTone.copy(SHOW_ROOM).lerp(WHITE, 0.2 * w.night));
    stage.setRoomTint(roomTint);
    causticStrength.value = (w.showcase ? 0.09 : 0.2) * (1 - dirt * 0.8);
    // the camera in the water (the fish's view, once the swoop has passed through the front glass): from there the
    // glass is hazed from inside; from anywhere outside, by the algae films and the side panes' water sheets
    const cp = camera.position;
    const inWater = !w.noclip && Math.abs(cp.x) < TANK.w / 2 && Math.abs(cp.z) < TANK.d / 2 && cp.y > 0 && cp.y < TANK.h;
    // looking down into the tank, the sunlit surface would lie over everything like milk: it clears as the view rises
    this.fromAbove = MathUtils.smoothstep((cp.y - TANK.h) / Math.max(1, Math.hypot(cp.x, cp.y - TANK.h, cp.z)), 0.25, 0.85);
    (stage.surface.material as MeshStandardMaterial).opacity = w.showcase ? MathUtils.lerp(0.45, 0.12, this.fromAbove) : 0.45;
    stage.haze.visible = inWater;
    stage.hazeMin.value = 0.03 + dirt * 0.5;
    stage.murk.material.opacity = dirt * 0.45;
    stage.murk.visible = !inWater && dirt > 0.02;
    stage.glassMat.opacity = 0.06 + dirt * 0.12;
    stage.sideWaterMat.opacity = (w.showcase ? 0.3 : 0.5) + dirt * 0.35;
    renderer.setClearColor(b > 0.5 ? water : w.showcase ? SHOW_CLEAR : 0x1d3b42);
    const inPov = b > 0.02;
    // the 3D room only shows once the camera is inside it: on a portrait phone the 2D camera starts beyond its far
    // wall, and seeing the room from outside flashed the screen pale for a few frames at the start / end of the swoop
    const inRoom = cp.z < stage.roomFrontZ - 0.3;
    // noclip flies outside the tank too: show the whole room, and see through the tank's side panels
    for (const o of stage.povOnly) o.visible = ((inPov || w.orbited) && inRoom) || w.noclip;
    // the ceiling, though, is always there: a phone's front view, close in with a wide view, looks up at it
    // furniture between the camera and the tank steps out of the way (the desk chair in the front view, the bed or
    // wardrobe as the view swings round)
    stage.roomCutaway(cp, w.noclip, inPov || w.orbited, w.orbited && !inPov);
    for (const o of stage.sidePanels) o.visible = !inWater && !w.noclip;
    if (w.noclip) renderer.setClearColor(0xf3dcab);
  }
}
