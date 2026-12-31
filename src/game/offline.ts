// Time away: when a tank is loaded after a break, what happened to it while nobody was looking.
import { catalogById, EVAP_MAX, EVAP_RATE, PEARL_OVERGROW, SPECIES } from "#config";
import { FINS, LEAVES } from "#config/visibleLife";
import { growthOn, selfCare, wildFood } from "#config/ecosystem";
import { GROW_RATE, PLANT_FULL } from "#systems/plants";
import type { GameState } from "#save";
import type { Environment } from "#systems/environment";
import type { IconName } from "#ui/icons";
import { listedPets } from "#systems/listed";
import { nameList } from "./names";

/** longest break that counts (s): after an hour away, the tank is as it would be after one */
const MAX_AWAY = 3600;

/**
 * Catch the active tank up on the time since it was saved (up to an hour; nothing while the game was paused). The
 * water and the pets wind down, within limits: nothing dies while you're away. Returns the welcome-back message, or
 * null after less than a minute.
 */
export function catchUpOffline(state: GameState, env: Environment): { msg: string; icon: IconName } | null {
  const away = state.paused ? 0 : Math.min(MAX_AWAY, Math.max(0, (Date.now() - state.savedAt) / 1000));
  if (away < 60) return null;
  const e = state.env;
  // (nothing happened to the ones on sale on the Market: they are held just as they are)
  const listed = listedPets(state.mpDone), pets = state.fish.filter((f) => !listed.has(f));
  // the floors only stop the drop: a tank already worse than them must not get better while you're away
  // (a balanced tank keeps itself going: it gets much less dirty, and its small fish find some food)
  const self = selfCare(e.balance);
  e.cleanliness = Math.min(e.cleanliness, Math.max(45, e.cleanliness - away * 0.008 * (1 - 0.85 * self)));
  for (const f of pets) f.hunger = Math.min(f.hunger, Math.max(15, f.hunger - away * 0.02 * (SPECIES[f.species].prey ? 1 : 1 - wildFood(e.balance, SPECIES[f.species].bioload))));
  e.temp += (22 - e.temp) * Math.min(1, away / 1800);
  // salt water kept evaporating (the Auto Top-Off kept up with it)
  if ((e.salt ?? 0) > 0 && !env.atoActive()) e.evap = Math.min(EVAP_MAX, (e.evap ?? 0) + EVAP_RATE * (env.lidActive() ? 0.5 : 1) * away);

  // babies kept growing, and pregnancies carried on (a brood that came due is born as soon as the tank runs)
  for (const f of pets) {
    if (f.dead) continue;
    const b = SPECIES[f.species].breeds;
    if (f.grow !== undefined && f.grow < 1) {
      f.grow = Math.min(1, f.grow + away / (b?.grows ?? 180));
      if (f.grow >= 1) {
        delete f.grow;
        delete f.box; // grown fry let themselves out of the Breeder Box (as TankLife.tendBreederBox does live)
      }
    }
    if (f.rest) f.rest = Math.max(0, f.rest - away) || undefined;
    if (f.brood && !f.sick) f.brood.t = Math.min(1, f.brood.t + away / (b?.gestation ?? 240));
  }

  // plants grew, slowly; none that was in trouble got any worse (or better)
  for (const it of state.items) {
    const c = catalogById(it.id), size = it.size ?? 1;
    if (c.kind === "plant" && !c.floating && !it.up && !it.dead && !it.ill && size < PLANT_FULL) it.size = +Math.min(PLANT_FULL, size + away * GROW_RATE * growthOn(e.nutrients) * 0.25).toFixed(4);
  }

  // torn fins and bitten leaves grew back a good part (a sick fish's stay as they were)
  for (const f of pets) {
    if (f.dead || f.sick || !(f.torn || f.regrown)) continue;
    f.torn = Math.max(0, (f.torn ?? 0) - FINS.heal * away);
    f.regrown = Math.max(f.torn, (f.regrown ?? 0) - FINS.color * away);
  }
  for (const it of state.items) if (it.chewed && !it.ill) it.chewed = Math.max(0, it.chewed - LEAVES.heal * away) || undefined;

  // pearls kept growing in the oysters and mussels, at the pace the care they had when you left allows (new ones start
  // when the tank runs again)
  for (const f of pets) {
    const p = SPECIES[f.species].pearls;
    if (!p || f.dead || f.sick) continue;
    if (f.pearlRest) f.pearlRest = Math.max(0, f.pearlRest - away) || undefined;
    const care = Math.min(1, Math.max(0, (f.happiness - 30) / 60)) * 0.6 + (f.health / 100) * 0.25 + Math.min(1, f.hunger / 60) * 0.15;
    if (f.pearl && care >= 0.25) f.pearl.t = Math.min(1 + PEARL_OVERGROW, f.pearl.t + (away * (0.35 + 0.65 * care)) / p.grows);
  }

  // eggs kept developing (any that came due hatch as soon as the tank runs; eggs that never hatch wore away)
  for (const c of e.eggs ?? []) {
    const d = SPECIES[c.s]?.breeds?.eggs;
    if (d) c.t = Math.min(1, c.t + away / (d.dud ? 900 : d.hatch));
  }

  // Fish can sicken while you're away, within sensible limits:
  //  - the first 20 minutes are a free pass
  //  - after that health drains slowly, faster the hungrier the fish & dirtier the water ended up
  //  - at most ~75 points are lost and health never drops below 25: fish get sick, but never die offline
  const grace = Math.max(0, away - 1200);
  const sickened: string[] = [];
  if (grace > 0) {
    const waterBad = Math.min(1, Math.max(0, (70 - e.cleanliness) / 50));
    for (const f of pets) {
      if (f.dead) continue;
      const hungerBad = Math.min(1, Math.max(0, (60 - f.hunger) / 60));
      const factor = 0.4 + hungerBad * 0.6 + waterBad * 0.4;
      const before = f.health;
      const loss = Math.min(75, grace * 0.045 * factor * (1 - 0.8 * self));
      f.health = Math.max(Math.min(before, 25), before - loss);
      f.happiness = Math.min(f.happiness, Math.max(20, f.happiness - grace * 0.01));
      if (before >= 30 && f.health < 30) sickened.push(f.name);
    }
  }
  const mins = Math.round(away / 60);
  // with several tanks, say which one (the time away is counted per tank)
  const where = state.tanks.length > 1 ? ` from ${state.tanks[state.active].name}` : "";
  return sickened.length
    ? { msg: `You were away${where} ${mins} min. ${nameList(sickened)} got sick while you were gone! Fix the tank and give medicine.`, icon: "sick" }
    : { msg: `Welcome back! You were away${where} ${mins} min. ${self > 0.8 ? "Your tank kept itself going." : "The fish missed you!"}`, icon: "fish" };
}
