// How long this device takes to draw one frame, the graphics chip's part included.
import type { WebGLRenderer } from "three";

/** ms for one `draw`, measured over a few of them for about `capMs` at most. `far`: past this many ms one is enough to know */
export function drawCost(renderer: WebGLRenderer, draw: () => void, capMs: number, far = Infinity): number {
  const gl = renderer.getContext(), pixel = new Uint8Array(4);
  /** draw `n` and wait until the chip has really finished them (reading a dot back has to wait for the picture) */
  const time = (n: number) => {
    const t = performance.now();
    for (let i = 0; i < n; i++) draw();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return (performance.now() - t) / n;
  };
  const from = performance.now(), one = time(1);
  if (one > far) return one;
  // (a few at a time, as in play, where the next frame is begun while the chip still works on the last. The middle one of the
  // times counts, so one hiccup doesn't)
  const times: number[] = [];
  do times.push(time(3));
  while (times.length < 7 && performance.now() - from < capMs);
  return times.sort((a, b) => a - b)[times.length >> 1];
}
