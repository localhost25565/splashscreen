// The midnight payout: once a day, as the in-game clock passes 12 AM, the tank on screen pays by how clean it is and how
// happy and healthy its pets are (a struggling one gets a little help instead).
import type { Vector3 } from "three";
import { PAY, payoutWeight } from "#config";
import { midnights } from "#systems/daynight";
import { appSize, type Hud } from "#ui/hud";
import type { IconName } from "#ui/icons";
import type { Tank } from "./tank";

export interface PayoutHost {
  hud: Hud;
  earn(cents: number, why: string | null, at: Vector3 | null, sx?: number, sy?: number, ic?: IconName): void;
  save(): void;
}

export class MidnightPayout {
  constructor(private readonly tank: Tank, private readonly host: PayoutHost) {}

  /** each frame of your own game: pays when a new midnight has passed (whichever tank is on screen, once a day) */
  update() {
    const state = this.tank.state, day = midnights(state.time);
    // (a save from before the payout starts counting from today)
    if (state.paidDay === undefined) state.paidDay = day;
    if (day <= state.paidDay) return;
    state.paidDay = day;
    if (this.tank.fish.some((f) => !f.listed)) this.pay(); // (nothing for an empty tank)
    this.host.save();
  }

  private pay() {
    const { tank } = this;
    const { state, env } = tank;
    const fish = tank.fish.filter((f) => !f.listed); // (pets on sale on the Market earn nothing while they wait)
    const { hud } = this.host;
    let happy = 0, health = 0, kept = 0;
    for (const f of fish) {
      happy += f.happiness;
      health += f.health;
      // more pets to look after, more money: the healthy ones you bought (the ones you bred earn by being sold), the bigger
      // ones counting for more (so a tank of cheap snails isn't the way to earn)
      if (!f.sick && !f.bred) kept += payoutWeight(f.bioload);
    }
    const score = (state.env.cleanliness + (happy + health) / fish.length) / 300;
    const ratio = env.crowd(tank.envInputs());
    const crowdMult = ratio <= 1 ? 1 : Math.max(0.3, 1 - (ratio - 1));
    const full = Math.min(PAY.payoutMax, PAY.payoutBase + PAY.payoutPerPet * kept);
    const pay = Math.round((full * score * crowdMult) / 5) * 5;
    if (score < 0.45 || pay <= 0) {
      // struggling tank: nothing paid, but a little help (only when you're out of it, so it can't be farmed)
      const sickOne = fish.some((f) => f.sick);
      if (sickOne && state.medicine <= 0) {
        state.medicine = 1;
        hud.toast("No midnight payout: your tank needs care. Here is a bottle of medicine to help.", "pill");
      } else if (!(state.conditioner ?? 0)) {
        state.conditioner = 1;
        hud.toast("No midnight payout: your tank needs care. Here is some water conditioner to help.", "pill");
      } else hud.toast("No midnight payout: your tank needs care.", "look");
      return;
    }
    const line = score > 0.85 ? "your tank is spotless and happy!" : score > 0.65 ? "your tank is doing well." : "a cleaner tank and happier pets pay more.";
    const crowd = ratio > 1 ? " (a bit crowded)" : "";
    this.host.earn(pay, `Midnight payout: ${line}${crowd}`, null, appSize.w / 2, 80, "money");
  }
}
