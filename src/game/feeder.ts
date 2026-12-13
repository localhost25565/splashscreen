// The auto feeder: every N in-game hours (set in Tank → Equipment) it drops food from your stock. It waits for morning
// rather than feeding a sleeping tank. Lv 1 picks the food, Lv 2 the number of pinches, and the Lv 3 sensor also
// dispenses at once when a fish begs (then rests a while so the food can be eaten). On auto it drops a pinch for
// every 3 fish that will eat it now (hungry enough to go for food, and not a pellet eater by a flake feeder).
import { sound } from "../audio";
import { GAME_HOUR } from "../systems/daynight";
import type { IconName } from "../ui/icons";
import type { Tank } from "./tank";

export interface FeederHost {
  toast(msg: string, ic: IconName): void;
  /** food came out of the player's stock */
  stockChanged(): void;
}

export class AutoFeeder {
  private cool = 20;
  private sensorCool = 20;
  private warned = false;

  constructor(private readonly tank: Tank, private readonly host: FeederHost) {}

  /** `live`: your own tank (a visited one is only shown); `night`: the pets are resting */
  update(dt: number, live: boolean, night: boolean) {
    const { state, env, items, fish, food, ripples } = this.tank;
    this.cool -= dt;
    this.sensorCool -= dt;
    const fdp = items.feederPos();
    if (live && fdp && env.feederActive()) {
      const type = env.feederFood;
      let eaters = 0, hungry = 0, begging = false;
      for (const f of fish) {
        if (f.def.kind !== "fish" || f.dead || (f.def.diet && f.def.diet !== type)) continue;
        eaters++;
        if (f.hunger < 80) hungry++; // (the hunger below which a fish swims over to food)
        if (f.begging) begging = true;
      }
      const timed = this.cool <= 0 && !night && eaters > 0;
      // (a fish begging for food the feeder doesn't hold, like an axolotl by a flake feeder, can't be helped by it)
      const sensed = this.sensorCool <= 0 && env.feederSensorActive() && begging;
      if (timed || sensed) {
        const want = env.feederPinches(hungry);
        const n = Math.min(want, state.food[type], food.room(type));
        if (want === 0) {
          this.cool = env.feederHours * GAME_HOUR; // on auto with nobody hungry: skip this feeding (it would only rot)
        } else if (n > 0) {
          state.food[type] -= n;
          this.host.stockChanged();
          for (let i = 0; i < n; i++) {
            const fx = fdp.x + (Math.random() - 0.5) * 0.3 * (1 + i * 0.5), fz = fdp.z + 0.2 + Math.random() * 0.15 * i;
            food.drop(type, fx, fz);
            ripples.emit(fx, fz, 0.5, 0.45);
            for (const f of fish) f.notice(fx, fz);
          }
          sound.plop();
          this.cool = env.feederHours * GAME_HOUR;
          this.sensorCool = 45;
        } else {
          this.cool = 30;
          this.sensorCool = 30;
          // (or the water already holds all the food it can: then it just tries again in a moment)
          if (state.food[type] <= 0 && !this.warned) {
            this.warned = true;
            this.host.toast(`The auto feeder is out of ${type === "flake" ? "flakes" : "pellets"}! Buy more in Supplies → Food & Care`, "shop");
          }
        }
      }
    }
    if (state.food[env.feederFood] > 0) this.warned = false;
  }
}
