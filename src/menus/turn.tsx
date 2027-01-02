// The picture on a Shop screen that is a model to turn and zoom (ui/turntable.ts). Its picture shows until the model is there.
import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { Subject } from "#ui/thumbs";
import { turntable } from "#ui/turntable";

/** `id` says when it is another model */
export function Turn({ id, name, picture, make }: { id: string; name: string; picture: ReactNode; make(): Subject }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => turntable.show(canvas.current!, make), [id]);
  useLayoutEffect(() => {
    const el = canvas.current!;
    return () => turntable.hide(el);
  }, []);
  return (
    <>
      {picture}
      {/* (up and down still scrolls the page on a touch screen) */}
      <canvas ref={canvas} tabIndex={0} role="img" aria-label={`${name} in 3D. Turn it with the arrow keys, zoom with plus and minus.`} className="tw:peer tw:absolute tw:inset-0 tw:size-full tw:cursor-grab tw:touch-pan-y tw:opacity-0 tw:outline-none tw:active:cursor-grabbing tw:data-live:opacity-100" />
      <span aria-hidden className="tw:pointer-events-none tw:absolute tw:inset-x-0 tw:bottom-2.5 tw:text-center tw:text-[12.5px] tw:font-medium tw:text-dim tw:transition-opacity tw:duration-500 tw:peer-data-touched:opacity-0">
        <span className="tw:pointer-coarse:hidden">Drag to Turn · Scroll to Zoom</span>
        <span className="tw:hidden tw:pointer-coarse:inline">Drag to Turn · Pinch to Zoom</span>
      </span>
    </>
  );
}
