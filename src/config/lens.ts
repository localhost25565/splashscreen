// How much work the showcase look's camera lens (scene/lens.ts) puts into a picture, for High and for Low.
// Low's numbers come from the speed tests on an ordinary laptop (wiki/v3-plan.md): there, smoothing edges the thorough way took
// a third of every frame.
export interface LensWork {
  /** how often each dot's edges are drawn to smooth them (MSAA). 0 = once */
  samples: number;
  /** the lens smooths the steps it finds in the finished picture instead (FXAA): a little softer on thin blades and fins */
  fxaa: boolean;
  /** looks round a dot in a blurred picture */
  taps: number;
  /** steps through the water for the sun's shafts */
  steps: number;
}
export const LENS: { high: LensWork; low: LensWork } = {
  high: { samples: 4, fxaa: false, taps: 56, steps: 16 },
  low: { samples: 0, fxaa: true, taps: 28, steps: 8 },
};
