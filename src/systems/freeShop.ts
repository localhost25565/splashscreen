// Debug → Money → Infinite Money: nothing is taken for anything bought, in the Shop or from another player (who is
// still paid), whatever the balance. It also skips the Shop's locks on tank size, needed gear and pet opening hours; a
// pet's water, ground and room are still checked. The balance itself is left alone, so switching it off (or reloading
// the page) leaves no made-up money in this save.
import type { GameState } from "#save";

export const freeShop = { on: false };

export const canPay = (state: GameState, price: number) => freeShop.on || state.cents >= price;

export function charge(state: GameState, price: number) {
  if (!freeShop.on) state.cents -= price;
}
