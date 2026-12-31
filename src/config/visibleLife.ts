// Visible life (step 6 of wiki/v3-plan.md): what a tank's history looks like on its animals and plants. Torn fins that grow back,
// bitten leaves, snails' trails and the signs of illness. The numbers up to `TRAILS` are the same on every graphics setting and
// only ever change what is seen: health, mood, growth and prices don't read them.

/** Fins. `torn` is how much of its fins a fish is missing (0 whole .. 1), `regrown` how far in the new, still colorless growth reaches */
export const FINS = {
  /** what one bite takes: this, and as much again for each point of health it costs */
  bite: 0.06, perHp: 0.018,
  /** the most that is ever missing */
  most: 0.8,
  /** a second of untreated illness frays them this much, up to `rotMost` */
  rot: 0.0009, rotMost: 0.65,
  /** a second of good care grows this much back (medicine: `cure` times as fast) */
  heal: 0.0011, cure: 1.6,
  /** the new growth takes on its color this fast (a second) */
  color: 0.0007,
};

/** Leaves. `chewed`: how much of a plant's leaves is bitten away (0 .. 1) */
export const LEAVES = {
  /** what one bite takes */
  bite: 0.016,
  /** new leaves replace the bitten ones: this much a second while the plant can live where it is */
  heal: 0.0008,
  /** the drawing goes by this many steps, so plants bitten as much as each other share a material */
  steps: 8,
};

/** Trails of snails, mussels and sea stars (systems/trails.ts), for High and for Low: 0 switches them off, and then they cost nothing.
 *  PROVISIONAL, like config/touch.ts: chosen without a graphics chip, not yet measured on the owner's laptop and iPhone. */
export const TRAILS = {
  high: { /** dots of the trail map to a unit (10 cm) */ fine: 64, /** seconds until a trail has faded */ lasts: 180 },
  low: { fine: 0, lasts: 0 },
};
