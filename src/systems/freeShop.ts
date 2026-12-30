// Debug → Money → Infinite Money: the Shop takes nothing, so anything can be bought whatever the balance. The balance
// itself is left alone, so switching it off (or reloading the page) leaves no made-up money in the save. Buying from
// another player still costs real money: that goes to them.
import type { GameState } from "#save";

export const freeShop = { on: false };

export const canPay = (state: GameState, price: number) => freeShop.on || state.cents >= price;

export function charge(state: GameState, price: number) {
  if (!freeShop.on) state.cents -= price;
}
