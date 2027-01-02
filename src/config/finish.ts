// How strong each part of the showcase look's finish is ("less plastic", step 4 of wiki/v3-plan.md), for High and for Low.
// 0 switches a part off, and then it costs nothing. Everything reads these numbers, so a part that turns out too slow or
// too strong is changed here and nowhere else. With the showcase look off none of it is there.
// PROVISIONAL: chosen by eye in a container without a graphics chip, not yet measured on the owner's laptop and iPhone.
export interface Finish {
  /** what is round a surface shows in it: wet leaves, shells, scales and stones (scene/surroundings.ts) */
  reflect: number;
  /** soft shade where things meet and in deep folds (scene/softShade.ts) */
  shade: number;
  /** the water's underside mirrors the tank, as it does seen from in the water (scene/tankMirror.ts). 0 switches the end panes' off too */
  mirror: number;
  /** and the end panes do, much fainter than real glass would: at full strength the tank seems to go on behind them */
  panes: number;
  /** finer natural surfaces: mineral grain, worn edges, leaves that differ (scene/surfaceDetail.ts) */
  natural: number;
}
export const FINISH: { high: Finish; low: Finish } = {
  high: { reflect: 1, shade: 1, mirror: 1, panes: 0.3, natural: 1 },
  low: { reflect: 0, shade: 0, mirror: 0, panes: 0, natural: 0 },
};
