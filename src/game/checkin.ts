// The parents' check-in: Mom or Dad looks in at random times between 8 AM and 8 PM in-game and pays allowance for a
// well-kept tank (or, for a struggling one, leaves a little help instead).
import type { Vector3 } from "three";
import { PAY, checkinWeight } from "../config";
import { GAME_HOUR, nextCheckinTime } from "../systems/daynight";
import { appSize, type Hud } from "../ui/hud";
import type { IconName } from "../ui/icons";
import type { Tank } from "./tank";

export interface CheckinHost {
  hud: Hud;
  earn(cents: number, why: string | null, at: Vector3 | null, sx?: number, sy?: number, ic?: IconName): void;
  save(): void;
}

export class ParentsCheckin {
  constructor(private readonly tank: Tank, private readonly host: CheckinHost) {
    const state = tank.state;
    // schedule the first visit (new game, or a save from before random visits)
    if (state.checkinAt == null || state.checkinAt < state.time || state.checkinAt - state.time > 24 * GAME_HOUR) {
      state.checkinFrom = state.time;
      state.checkinAt = nextCheckinTime(state.time);
    }
    delete state.checkinTimer;
  }

  /** each frame of your own tank: when it's time, they come by and the next visit is set */
  update() {
    const state = this.tank.state;
    if (state.checkinAt === undefined || state.time < state.checkinAt) return;
    state.checkinFrom = state.time;
    state.checkinAt = nextCheckinTime(state.time);
    if (this.tank.fish.length) this.visit(); // parents don't pay allowance for an empty tank
  }

  private visit() {
    const { tank } = this;
    const { state, env, fish } = tank;
    const { hud } = this.host;
    const inp = tank.envInputs();
    const e = state.env;
    const n = Math.max(1, fish.length);
    let happy = 0, fed = 0, tempOk = 0;
    for (const f of fish) {
      happy += f.happiness;
      fed += Math.min(1, f.hunger / 50);
      tempOk += env.tempScore(f.def.tempMin, f.def.tempMax);
    }
    const score = (e.cleanliness / 100 + Math.min(1, e.oxygen / 60) + tempOk / n + happy / n / 100 + fed / n) / 5;
    const ratio = env.crowd(inp);
    const crowdMult = ratio <= 1 ? 1 : Math.max(0.3, 1 - (ratio - 1));
    // more pets to look after, more allowance: the healthy ones you bought (breeding isn't a money printer), the bigger
    // ones counting for more (so a tank of cheap snails isn't the way to earn)
    let kept = 0;
    for (const f of fish) if (!f.sick && !f.bred) kept += checkinWeight(f.bioload);
    const full = Math.min(PAY.checkinMax, Math.round(PAY.checkinBase + PAY.checkinPerPet * kept));
    const pay = Math.round((full * score * crowdMult) / 5) * 5;
    if (score < 0.45 || pay <= 0) {
      // struggling tank: no allowance, but the parents leave a little help (only when you're out of it, so it can't be farmed)
      const sickOne = fish.some((f) => f.sick);
      if (sickOne && state.medicine <= 0) {
        state.medicine = 1;
        hud.toast("Dad checked the tank: \"It needs some love. I left a bottle of medicine by the tank.\"", "pill");
      } else if (!(state.conditioner ?? 0)) {
        state.conditioner = 1;
        hud.toast("Dad checked the tank: \"It needs some love. I left some water conditioner to help.\"", "pill");
      } else hud.toast("Dad checked the tank: \"It needs some love before allowance!\"", "look");
      this.host.save();
      return;
    }
    const who = Math.random() < 0.5 ? "Mom" : "Dad";
    const line = score > 0.85 ? "Amazing job!" : score > 0.65 ? "Nice work!" : "Not bad, keep it up!";
    const crowd = ratio > 1 ? " (a bit crowded…)" : "";
    this.host.earn(pay, `${who} checked the tank: "${line}"${crowd}`, null, appSize.w / 2, 80, "money");
  }
}
