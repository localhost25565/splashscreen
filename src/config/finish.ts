// How strong each part of the showcase look's finish is ("less plastic", step 4 of wiki/v3-plan.md), for High and for Low.
// 0 switches a part off, and then it costs nothing. Everything reads these numbers, so a part that turns out too slow or
// too strong is changed here and nowhere else. With the showcase look off none of it is there.
// PROVISIONAL: chosen by eye in a container without a graphics chip, not yet measured on the owner's laptop and iPhone.
export interface Finish {
  /** what is round a surface shows in it: wet leaves, shells, scales and stones (scene/surroundings.ts) */
  reflect: number;
  /** soft shade where things meet and in deep folds (scene/softShade.ts) */
  shade: number;
  /** the end panes and the water's underside mirror the tank, as real glass does from inside the water (scene/tankMirror.ts) */
  mirror: number;
  /** finer natural surfaces: mineral grain, worn edges, leaves that differ (scene/surfaceDetail.ts) */
  natural: number;
}
export const FINISH: { high: Finish; low: Finish } = {
  high: { reflect: 1, shade: 1, mirror: 1, natural: 1 },
  low: { reflect: 0, shade: 0, mirror: 0, natural: 0 },
};
