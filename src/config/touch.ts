// How much of "touch, water and sand" (step 5 of wiki/v3-plan.md) is worked out and drawn, for High and for Low. 0 switches a
// part off, and then it costs nothing. These are only what you see move: where a piece comes to rest, the shape sand ends up in
// and what is saved are the same on every setting.
// PROVISIONAL: chosen by eye in a container without a graphics chip, not yet measured on the owner's laptop and iPhone.
export interface Touch {
  /** the most leaves that bend at once when something pushes through the plants (systems/leafBend.ts) */
  leaves: number;
  /** how finely the small waves on the water are worked out: the most heights over the whole surface (systems/waveField.ts).
   *  Off, and without the showcase look, each splash is a plain ring */
  waves: number;
}
export const TOUCH: { high: Touch; low: Touch } = {
  high: { leaves: 220, waves: 36_000 },
  low: { leaves: 0, waves: 0 },
};
