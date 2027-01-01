// The numbers behind Auto graphics (graphics.ts, scene/adaptiveResolution.ts, scene/drawCost.ts).
// PROVISIONAL: chosen by reasoning, not yet measured. Set them from the speed tests on the owner's laptop and iPhone
// (wiki/v3-plan.md): change them here, nothing else has to follow.
export const AUTO = {
  /** High is picked when one frame of it can be drawn in this many ms. 60 frames a second leave 16.7 for everything: the
   *  drawing, the game's own work and the browser's. */
  highMs: 11,
  /** if High is too slow at full sharpness it gets a second try at this one (device pixels per point), before Low is picked */
  softest: 1.25,
  /** the longest one try may take (ms): the loading screen waits for it */
  tryMs: 350,
  /** when frames come slowly although one could be made in this many ms, something else holds them back (iPhone Low Power Mode
   *  shows 30 a second, however little there is to draw): then neither sharpness nor quality is lowered */
  heldMs: 14,
  /** slower than this (frames a second): draw softer. (The laptop's 40 gal tank on Low stayed at 51 when this was 50, and
   *  reaches 60 one step softer) */
  softenBelow: 55,
  /** slower than this at the lowest sharpness: Auto goes from High to Low */
  lowBelow: 40,
  /** at least this for a while: draw sharper again */
  sharpenFrom: 57,
};
