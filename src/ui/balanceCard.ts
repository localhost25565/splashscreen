// The Balance card on Habitat → Water: how well the tank keeps itself going, what that is made of, and what would help
// most. One element that stays the same and is updated as the tank runs, like the gauges (ui/hud.ts).
import { ECO, balanceWord, type Balance, type BalanceKey } from "#config/ecosystem";
import { icon, iconText, type IconName } from "./icons";
import { roll } from "./rolling";

const ROWS: [BalanceKey, IconName, string][] = [
  ["plants", "sprout", "Plants"],
  ["cleanup", "sparkle", "Clean-Up"],
  ["water", "swirl", "Water"],
  ["air", "bubbles", "Oxygen & Air"],
  ["room", "fish", "Room"],
];

/** the plant food in words: what the plants have to grow on */
const foodText = (n: number) => (n < 8 ? "Plant food: hardly any, so plants grow slowly." : n < 60 ? "Plant food: enough for the plants to grow." : "Plant food: building up, with too few plants to use it.");

export class BalanceCard {
  readonly el = document.createElement("section");
  private readonly value: HTMLElement;
  private readonly word: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly food: HTMLElement;
  private readonly rows = new Map<BalanceKey, HTMLElement>();
  private last = "";

  constructor() {
    const { el } = this;
    el.className = "tgroup balance";
    el.hidden = true;
    el.innerHTML = `<h4>${iconText("sprout", "Balance")}</h4><div class="bal-head"><b></b><span></span></div>
      <div class="pet-stats">${ROWS.map(([, ic, name]) => `<div class="pbar">${icon(ic)}<span class="pbar-l">${name}</span><div class="bar"><i></i></div><span class="pbar-v"></span></div>`).join("")}</div>
      <p class="bal-tip"></p><p class="bal-food"></p>`;
    this.value = el.querySelector(".bal-head b")!;
    this.word = el.querySelector(".bal-head span")!;
    this.tip = el.querySelector(".bal-tip")!;
    this.food = el.querySelector(".bal-food")!;
    el.querySelectorAll<HTMLElement>(".pbar").forEach((row, i) => this.rows.set(ROWS[i][0], row));
  }

  show(b: Balance | null, nutrients: number) {
    this.el.hidden = !b;
    if (!b) return;
    const score = Math.round(b.score), pct = ROWS.map(([k]) => Math.round(b.parts[k] * 100)), food = foodText(nutrients);
    const tip = b.tip ?? "The tank looks after itself. Feed the pets and enjoy it.";
    const key = [score, ...pct, tip, food].join();
    if (key === this.last) return;
    this.last = key;
    const text = `${score}%`;
    if (this.value.textContent !== text) roll(this.value, text);
    this.word.textContent = balanceWord(score);
    this.el.classList.toggle("good", score >= ECO.balanced);
    this.tip.textContent = tip;
    this.food.textContent = food;
    ROWS.forEach(([k], i) => {
      const row = this.rows.get(k)!, v = pct[i];
      row.className = "pbar " + (v < 25 ? "bad" : v < 60 ? "warn" : "good");
      row.querySelector<HTMLElement>(".bar i")!.style.width = `${v}%`;
      row.querySelector(".pbar-v")!.textContent = `${v}%`;
    });
  }
}
