// Tank water simulation: cleanliness, oxygen, temperature, salinity and population pressure.
import { PLANT_WARNS } from "./plants";
import { isAway } from "./gearAway";
import { LIGHT_LEVELS, MOON_LEVELS, LIGHT_WHITE, TANK_SIZES, tankSize, catalogById, gearFits, itemHappyTank, tankAtLeast, waterFits, sgOf, waterKind, salinityScore, EVAP_MAX, EVAP_RATE, SALT_DOSE, SALT_MAX, SG_RANGE, type SpeciesDef } from "#config";
import { nightAmount } from "./daynight";
import { ECO, balanceOf, plantsWanted, type Balance, type BalanceKey } from "#config/ecosystem";
import type { GameState } from "#save";

export interface EnvInputs {
  bioload: number; // sum of fish bioload
  fishCount: number;
  plantO2: number; // sum of plant O2 production
  plantCount: number;
  wasteCount: number; // waste particles on the floor
  deadFish: number; // dead fish still floating in the tank
  rottingFood: number; // settled food
  /** how much of the water surface floating plants cover (sum of raft sizes; ~2 is fine, more starts to smother) */
  surfaceCover?: number;
  /** O₂ the corals and anemones make in full light (they need the Tank Light; see plantO2) */
  reefO2?: number;
  /** how much of the floor is under water, 0..1 (for the humidity) */
  wetShare?: number;
  /** how much plant food the plants ask for (1: an average full plant) */
  plantFeed?: number;
  /** bioload of the pets that breathe the air above the water */
  airLoad?: number;
  /** what picks over droppings: the `tidy` of the snails, shrimp and crabs, and the cleanup crew's appetite */
  cleaners?: number;
  /** a cleanup crew or an ant colony lives here (an ecosystem, even without pets) */
  colonies?: boolean;
}

/** a level setting as a whole number in lo..hi (`def` when unset or not a number): some are used as array indexes */
const step = (v: number | undefined, def: number, lo: number, hi: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : def;

/** how much a mat of floating plants shades the tank (0 clear ... 0.6 thick): a raft or so is fine, more starts to block the light */
export const matShade = (cover: number) => Math.min(0.6, Math.max(0, cover - 1) * 0.2);

/** 0..1: how blue a lamp color (0xRRGGBB) is, which is what makes glow fish fluoresce. Moonlight and the blue and
 *  violet colors count fully, teal a little, white and warm colors not at all. */
export function blueLight(color: number) {
  const r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255;
  const k = Math.min(1, Math.max(0, ((b - (r + g) / 2) / 255 - 0.12) / 0.26));
  return k * k * (3 - 2 * k);
}

export class Environment {
  constructor(private s: GameState) {}

  get e() {
    return this.s.env;
  }

  /** the gear is owned, set up and not turned off (gear too big for this tank stays packed away: see gearFits) */
  has(gear: string) {
    return this.s.gear.includes(gear) && gearFits(gear) && !isAway(this.e, gear);
  }

  /** the level of the filter that is running, or 0 */
  get filterLevel() {
    if (this.e.filterOn === false) return 0;
    return this.has("filter3") ? 3 : this.has("filter2") ? 2 : this.has("filter1") ? 1 : 0;
  }

  /** Healthy bioload this tank supports. */
  capacity(plantCount: number) {
    const f = this.filterLevel;
    // salt water: live rock is the reef's biological filter, and a protein skimmer takes waste out before it rots
    const reef = Math.min(this.liveRock, 3.6) + (this.skimmerActive() ? 2.5 : 0);
    const base = ((f === 0 ? 3 : 4 + (f - 1) * 2.5) + Math.min(plantCount, 8) * 0.5 + reef) * TANK_SIZES[tankSize()].capacity;
    return base * (1 - Math.min(0.5, this.cramped * 0.15));
  }

  /** the cleaning power of the live rock in the tank (its `bio`), when the water suits it */
  get liveRock() {
    let b = 0;
    for (const it of this.s.items) {
      const c = catalogById(it.id);
      if (c.bio && waterFits(c)) b += c.bio;
    }
    return b;
  }

  /** plants and decor too big to sit comfortably in this tank: each takes ~15% of the swimming room (half at most) */
  get cramped() {
    let n = 0;
    for (const it of this.s.items) if (!tankAtLeast(itemHappyTank(catalogById(it.id)))) n++;
    return n;
  }

  /** ambient room temperature drifts slowly through the "day" */
  ambient(t: number) {
    return 22 + Math.sin(t / 240) * 2.5 + Math.sin(t / 61) * 0.6;
  }

  heaterActive() {
    return this.has("heater") && this.e.heaterOn && this.e.temp < this.e.targetTemp - 0.1;
  }
  chillerActive() {
    return this.has("chiller") && this.e.chillerOn && this.e.temp > this.e.targetTemp + 0.1;
  }
  skimmerActive() {
    return this.has("skimmer");
  }
  /** the Auto Top-Off keeps the water level up (salt water only, like the skimmer) */
  atoActive() {
    return this.has("ato");
  }

  // ---- salinity (see config/water.ts) ----
  /** specific gravity of the water right now: 1.000 fresh, ~1.025 sea water */
  get salinity() {
    return sgOf(this.e.salt ?? 0, this.e.evap ?? 0);
  }
  get water() {
    return waterKind(this.salinity);
  }
  /** 0..1: how well the water's salinity suits a species */
  salinityScore(d: SpeciesDef) {
    return salinityScore(this.salinity, SG_RANGE[d.water ?? "fresh"]);
  }
  /** pour in one dose of salt mix */
  addSalt() {
    this.e.salt = Math.min(SALT_MAX, (this.e.salt ?? 0) + SALT_DOSE);
  }
  /** fill back up to the line with fresh water: what evaporated comes back, the salt stays */
  topOff() {
    this.e.evap = 0;
  }
  /** swap half the water for fresh: half the salt goes out with it (and the level is topped up as it refills) */
  freshWaterChange() {
    const salt = (this.e.salt ?? 0) * 0.5;
    this.e.salt = salt < 0.0008 ? 0 : salt; // a trace is as good as fresh
    if (this.e.nutrients !== undefined) this.e.nutrients *= 0.5;
    this.e.evap = 0;
  }
  /** how far the water level has dropped, 0..1 of the way to the most it can */
  get evapShare() {
    return Math.min(1, (this.e.evap ?? 0) / EVAP_MAX);
  }

  bubblerActive() {
    return this.has("bubbler") && this.e.bubblerOn;
  }
  /** the pump is running a waterfall or a fountain, which stir air into the water */
  flowActive() {
    return this.has("pump") && this.e.pumpOn !== false && (this.has("waterfall") || this.has("fountain"));
  }
  /** the mister sprays now and then */
  misterActive() {
    return this.has("mister") && this.e.misterOn !== false;
  }
  /** the fogger is running */
  foggerActive() {
    return this.has("fogger") && this.e.foggerOn !== false;
  }
  /** the lid is bought and switched on */
  lidActive() {
    return this.has("lid") && this.e.lidOn !== false;
  }
  feederActive() {
    return this.has("feeder") && this.e.feederOn !== false;
  }
  /** 0 = no feeder bought, else the feeder's level 1..3 */
  get feederTier() {
    return this.has("feeder3") ? 3 : this.has("feeder2") ? 2 : this.has("feeder") ? 1 : 0;
  }
  /** what the feeder drops */
  get feederFood(): "flake" | "pellet" {
    return this.e.feederFood === "pellet" ? "pellet" : "flake";
  }
  /** pinches per feeding the Lv 2 control asks for: 0 = auto (always before Lv 2), else 1..10 */
  get feederAmount() {
    return this.feederTier >= 2 ? step(this.e.feederAmount, 0, 0, 10) : 0;
  }
  /** pinches one feeding drops when `hungry` fish will eat its food: the chosen amount, or on auto a pinch for every
   *  3 of them (up to 10) and none while nobody is hungry, so a quick timer or a full tank doesn't overfeed */
  feederPinches(hungry: number) {
    return this.feederAmount || Math.min(10, Math.ceil(Math.max(0, hungry) / 3));
  }
  /** Lv 3 hunger sensor is built and switched on */
  feederSensorActive() {
    return this.feederTier >= 3 && this.e.feederSensor !== false;
  }
  /** how often the auto feeder drops food, in in-game hours */
  get feederHours() {
    return step(this.e.feederHours, 4, 1, 8);
  }
  /** 0 = no light bought, else the light's level 1..3 */
  get lightTier() {
    return this.has("light3") ? 3 : this.has("light2") ? 2 : this.has("light") ? 1 : 0;
  }
  /** brightness choice 0..2 (Low / Medium / High) */
  get lightLevel() {
    return step(this.e.lightLevel, 1, 0, 2);
  }
  get lightPower() {
    return LIGHT_LEVELS[this.lightLevel].power;
  }
  /** the light's color: white unless the Lv 2 RGB option is bought and picked */
  get lightColor() {
    return this.lightTier >= 2 ? this.e.lightColor ?? LIGHT_WHITE : LIGHT_WHITE;
  }
  /** where the lamp's vertex sits (-1..1 each way): movable from Lv 2, centered otherwise */
  get lightSpotX() {
    return this.lightTier >= 2 ? Math.min(1, Math.max(-1, this.e.lightX ?? 0)) : 0;
  }
  get lightSpotZ() {
    return this.lightTier >= 2 ? Math.min(1, Math.max(-1, this.e.lightZ ?? 0)) : 0;
  }
  /** how wide the beam's cone is (0..1): adjustable from Lv 2, the original cone otherwise */
  get lightWidth() {
    return this.lightTier >= 2 ? Math.min(1, Math.max(0, this.e.lightWidth ?? 0.5)) : 0.5;
  }
  /** Lv 3 auto mode is bought and switched on */
  get lightAuto() {
    return this.lightTier >= 3 && !!this.e.lightAuto;
  }
  /** auto mode shines by day (off at night) or by night (off by day) */
  get lightSchedule(): "day" | "night" {
    return this.e.lightSchedule === "night" ? "night" : "day";
  }
  /** how bright moonlight glows, as a share of the lamp (Faint / Soft / Bright) */
  get moonPower() {
    return MOON_LEVELS[step(this.e.lightMoonLevel, 1, 0, 2)].power;
  }
  /** 0..1: how far auto mode has the light on right now; it fades over dusk and dawn */
  autoK(t: number) {
    const n = nightAmount(t);
    return this.lightSchedule === "night" ? n : 1 - n;
  }
  /** 0..1: how far the light is shining right now (auto mode fades it out and back in over dusk and dawn) */
  lightK(t: number) {
    if (!this.lightTier || !this.e.lightOn) return 0;
    return this.lightAuto ? this.autoK(t) : 1;
  }
  /** moonlight mode: whenever auto mode switches the light off, it glows a dim blue instead (0..1).
   *  In step with auto mode, so the two crossfade: as one fades out the other fades in. */
  moonK(t: number) {
    return this.lightAuto && this.e.lightMoon && this.e.lightOn ? 1 - this.autoK(t) : 0;
  }
  /**
   * how well plants use the light's color (plain white = 1). Red drives photosynthesis best; green and blue do about
   * equally well, a little below white (McCree's action spectrum: green is not wasted, a common misconception).
   */
  get lightSpectrum() {
    const c = this.lightColor;
    const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    const sum = r + g + b;
    return sum ? (1.2 * r + 0.9 * g + 0.9 * b) / sum : 1;
  }
  /**
   * Algae pressure from the light: bright light with too few plants to use it lets algae bloom.
   * `excess` is how many more plants the light would want (High wants ~3.5, Medium ~2.5, Low ~1.5).
   */
  lightExcess(t: number, plantCount: number) {
    return Math.max(0, this.lightPower * this.lightK(t) * 2.5 - plantCount);
  }
  lightActive(t: number) {
    return this.lightK(t) > 0.05;
  }

  /** how much one pet's mess shows in this tank: 1 in a bare Bowl, less the more stock the tank is set up for */
  dilution(plantCount: number) {
    return 1.5 / Math.max(1.5, this.capacity(plantCount));
  }

  /** 1 = at capacity; >1 overpopulated */
  crowd(inp: EnvInputs) {
    return inp.bioload / this.capacity(inp.plantCount);
  }

  /** where the air's humidity is heading (percent): a lid holds the damp in; open water, plants, falling water, the
   *  mister and the fogger add to it. What adds most counts in full, the others half: open to the room, all of them
   *  together still fall short of a lid with some water under it */
  humidityTarget(inp: EnvInputs) {
    const wet = inp.wetShare ?? 0, green = Math.min(1, inp.plantCount / 3), lid = this.lidActive();
    const adds = [this.flowActive() ? (lid ? 4 : 10) : 0, this.misterActive() ? (lid ? 10 : 16) : 0, this.foggerActive() ? (lid ? 8 : 13) : 0];
    const gear = (adds[0] + adds[1] + adds[2] + Math.max(...adds)) / 2;
    return lid ? Math.min(98, 74 + 18 * Math.min(1, wet * 2.5) + 4 * green + gear) : Math.min(88, 50 + 12 * wet + 5 * green + gear);
  }

  get humidity() {
    return this.e.humidity ?? 70;
  }

  /** how much plant food the tank can take up a second at its best: the plants, more under the Tank Light (`lamp`: how far
   *  it shines), and in a reef the live rock and the skimmer */
  uptake(inp: EnvInputs, lamp: number) {
    const reef = 0.16 * Math.min(this.liveRock, 3.6) + (this.skimmerActive() ? 0.25 : 0);
    const plants = Math.min(1.6, (inp.plantFeed ?? 0) / plantsWanted()) * (0.7 + 0.4 * Math.min(1.4, this.lightPower * lamp * this.lightSpectrum));
    return ECO.uptake * (plants + reef);
  }

  /** where the freshness of the air above the water is heading (percent): under a lid it goes stale as land pets breathe
   *  it, and plants freshen it */
  private airTarget(inp: EnvInputs) {
    if (!this.lidActive()) return 100;
    const green = Math.min(1, (inp.plantFeed ?? 0) / plantsWanted());
    return Math.min(100, Math.max(20, 62 + 38 * green + (this.flowActive() ? 6 : 0) - (9 * (inp.airLoad ?? 0)) / TANK_SIZES[tankSize()].capacity));
  }

  /** how well the tank keeps itself going (see config/ecosystem.ts), or null while nothing lives in it */
  balance: Balance | null = null;
  private balanceClock = 0;

  /** a different tank is on screen: work its Balance out afresh */
  resetBalance() {
    this.balance = null;
    this.balanceClock = 0;
  }

  private weigh(dt: number, inp: EnvInputs, organic: number) {
    this.balanceClock -= dt;
    if (this.balanceClock > 0) return;
    const step = 0.5 - this.balanceClock;
    this.balanceClock = 0.5;
    if (!inp.fishCount && !inp.colonies) {
      this.balance = null;
      delete this.e.balance;
      return;
    }
    const e = this.e, clamp = (v: number) => Math.min(1, Math.max(0, v));
    // (auto mode's light counts as most of a day's, so the Balance doesn't swing with the clock)
    const lamp = !this.lightTier || !e.lightOn ? 0 : this.lightAuto ? 0.8 : 1;
    const lying = inp.wasteCount + inp.rottingFood, fine = 3 + 4 * TANK_SIZES[tankSize()].capacity, airy = !!inp.airLoad;
    const parts: Record<BalanceKey, number> = {
      plants: clamp((this.uptake(inp, lamp) * 0.8) / organic),
      cleanup: Math.min(inp.cleaners ? 1 : 0.6, clamp(1 - (lying - fine) / (fine * 2))) * (inp.deadFish ? 0.5 : 1),
      water: clamp((e.cleanliness - 35) / 45),
      air: Math.min(clamp(e.oxygen / 65), airy ? clamp((e.air ?? 100) / 65) : 1),
      room: clamp((1.6 - this.crowd(inp)) / 0.6),
    };
    const now = balanceOf(parts);
    e.balance = e.balance === undefined ? now : e.balance + (now - e.balance) * Math.min(1, step / 40);
    const weakest = (Object.keys(parts) as BalanceKey[]).reduce((a, b) => (parts[b] < parts[a] ? b : a));
    this.balance = { score: e.balance, parts, tip: parts[weakest] > 0.95 ? null : this.balanceTip(weakest, inp, lying > fine, airy) };
  }

  private balanceTip(k: BalanceKey, inp: EnvInputs, littered: boolean, airy: boolean): string {
    if (k === "plants") return !inp.plantCount
      ? this.water === "salt" ? "Nothing takes up the waste. Add Caulerpa, live rock or a skimmer." : "Nothing takes up the waste. Add plants that suit this tank."
      : "The animals make more waste than the plants use. Add plants, let them grow, or light them.";
    if (k === "cleanup") return inp.deadFish ? "Something dead is fouling the tank. Tap it to take it out." : littered
      ? "Droppings and leftovers are piling up. Feed a little less, and clean them up."
      : `Nothing here eats the leftovers. Add ${this.water === "salt" ? "a hermit crab, a sea star or shrimp" : "snails or shrimp, or springtails on dry land"}.`;
    if (k === "water") return "The water is still dirty. Scrub the glass to give the plants a head start.";
    if (k === "air") return airy && (this.e.air ?? 100) < this.e.oxygen ? "The air is stale. Add plants to freshen it." : "Oxygen is low. Add plants or an air bubbler.";
    return "It's too crowded. Move some pets to another habitat, or add plants.";
  }

  update(dt: number, t: number, inp: EnvInputs) {
    const e = this.e;
    const ratio = this.crowd(inp);
    const over = ratio > 1 ? 1 + (ratio - 1) * 2.2 : 1;

    // ---- temperature ----
    // an open tank swaps heat with the room much faster than a lidded one
    e.temp += (this.ambient(t) - e.temp) * (this.lidActive() ? 0.004 : 0.008) * dt;
    if (this.heaterActive()) e.temp += Math.min(0.06 * dt, e.targetTemp - e.temp);
    if (this.chillerActive()) e.temp -= Math.min(0.06 * dt, e.temp - e.targetTemp);
    e.temp = Math.max(14, Math.min(34, e.temp));

    // ---- humidity ----
    const damp = this.humidityTarget(inp);
    e.humidity = e.humidity === undefined ? damp : e.humidity + (damp - e.humidity) * Math.min(1, dt / 45);

    // ---- the air above the water ----
    const fresh = this.airTarget(inp);
    e.air = e.air === undefined ? fresh : e.air + (fresh - e.air) * Math.min(1, dt / 60);

    // ---- salinity ----
    // salty water evaporates and leaves its salt behind, so the salinity creeps up until it is topped off; a lid holds
    // the water in, warm water goes faster. The Auto Top-Off refills as it goes.
    if ((e.salt ?? 0) > 0) {
      if (this.atoActive()) e.evap = 0;
      else e.evap = Math.min(EVAP_MAX, (e.evap ?? 0) + EVAP_RATE * (this.lidActive() ? 0.5 : 1) * (1 + Math.max(0, e.temp - 24) * 0.08) * dt);
    } else e.evap = 0;

    // ---- oxygen ----
    const hot = 1 + Math.max(0, e.temp - 26) * 0.15;
    const consume = inp.bioload * 0.11 * hot * over;
    // a bigger tank has more surface to breathe through and a bigger air pump, in step with the stock it is rated
    // for (the smaller tanks keep the Medium Tank's: they never ran short)
    const room = Math.max(1, TANK_SIZES[tankSize()].capacity);
    // a thick mat of duckweed blocks the surface gas exchange
    const smother = 1 - Math.min(0.6, Math.max(0, ((inp.surfaceCover ?? 0) - 2) * 0.2));
    const surface = ((100 - e.oxygen) * (0.006 + this.filterLevel * 0.0015 + (this.skimmerActive() ? 0.002 : 0)) / (hot * 0.5 + 0.5)) * smother * room;
    // a thick mat of duckweed also shades the water: the Tank Light does much less for the plants, and they photosynthesize less
    const shade = matShade(inp.surfaceCover ?? 0);
    // the plants and the reef scale with it too: a bigger tank grows bigger plants and coral heads
    const produce = room * inp.plantO2 * (1 - 0.35 * shade) * (1 + 0.5 * this.lightPower * this.lightK(t) * this.lightSpectrum * (1 - shade)) + (this.bubblerActive() ? 0.9 * room : 0) + (this.flowActive() ? 0.35 * room : 0);
    // corals and anemones live on the light their algae make sugar from: a little O₂ in the dark, full output under the lamp
    const reef = room * (inp.reefO2 ?? 0) * (0.2 + 0.8 * Math.min(1.2, this.lightPower * this.lightK(t)));
    e.oxygen += (produce + reef + surface - consume) * dt;
    e.oxygen = Math.max(0, Math.min(100, e.oxygen));

    // ---- cleanliness ----
    // tuned so a starter tank stays spotless ~6 min and takes about an hour to get really dirty; what the animals and
    // leftovers put in is diluted by the tank's capacity, so a full tank of any size dirties at about that pace
    const mess = inp.bioload * 0.014 * over + inp.wasteCount * 0.004 + inp.rottingFood * 0.008 + Math.min(inp.deadFish, 2) * 0.012; // a dead fish fouls the water (so algae blooms), but a few don't snowball into a wipe-out
    const organic = ECO.dust + mess * this.dilution(inp.plantCount);
    const drain = organic + this.lightExcess(t, inp.plantCount) * 0.0025;
    const filter = this.filterLevel * 0.008 + (this.skimmerActive() ? 0.006 : 0);
    // water conditioner: dirt builds up much slower for a few minutes
    let calm = 1;
    if ((e.conditionerT ?? 0) > 0) {
      e.conditionerT = Math.max(0, e.conditionerT! - dt);
      calm = 0.35;
    }
    // the waste turns into plant food, and what the plants take up of it leaves the water clean again (a filter only
    // changes waste into plant food: it takes none of that out)
    const food = e.nutrients ?? ECO.nutrients;
    const taken = (this.uptake(inp, this.lightK(t)) * food) / (food + ECO.half);
    e.nutrients = Math.max(0, Math.min(100, food + (organic - taken) * dt));
    const loss = Math.max(0.004, drain - filter) * calm - taken;
    e.cleanliness = loss > 0 ? e.cleanliness - loss * dt : Math.max(e.cleanliness, Math.min(ECO.clearest, e.cleanliness - loss * dt));
    e.cleanliness = Math.max(0, Math.min(100, e.cleanliness));

    this.weigh(dt, inp, organic);
  }

  /** 0..1: how far the plants starve the algae: there are plenty of them, and little plant food left over */
  algaeStarved(inp: EnvInputs) {
    return Math.min(1, (inp.plantFeed ?? 0) / plantsWanted()) * Math.min(1, Math.max(0, (45 - (this.e.nutrients ?? 100)) / 30));
  }

  /** Quick summary of how good conditions are for a fish with a temp range (0..1). */
  tempScore(min: number, max: number) {
    const t = this.e.temp;
    if (t >= min && t <= max) return 1;
    const off = t < min ? min - t : t - max;
    return Math.max(0, 1 - off / 5);
  }

  /**
   * What the plants and reef pieces give: plant O₂ and how many plants, the reef's O₂ in full light, and how many
   * corals, anemones and pieces of live rock there are; and how much plant food the plants ask for. A plant in the wrong water (a freshwater plant in a reef)
   * wilts: it makes nothing and doesn't count.
   */
  plantO2(items: { id: string; up?: boolean; size?: number; ill?: number; dead?: true }[]) {
    let o = 0, n = 0, feed = 0, reefO2 = 0, corals = 0, anemones = 0, rock = 0;
    for (const it of items) {
      const c = catalogById(it.id);
      if (!waterFits(c)) continue;
      if (c.kind === "plant" && !it.up && !it.dead) {
        // a bigger plant makes more, a wilting one little
        o += (c.o2 ?? 0) * Math.min(1.3, it.size ?? 1) * ((it.ill ?? 0) >= PLANT_WARNS[0] ? 0.3 : 1);
        if ((it.ill ?? 0) < PLANT_WARNS[0]) feed += (c.feeds ?? 1) * Math.min(1.3, it.size ?? 1);
        n++;
      } else if (c.reef) {
        reefO2 += c.o2 ?? 0;
        corals++;
        if (c.reef.anemone) anemones++;
      } else if (c.bio) rock++;
    }
    return { o2: o, count: n, feed, reefO2, corals, anemones, rock };
  }
}
