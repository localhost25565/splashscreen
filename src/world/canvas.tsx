// The game's 3D canvas, run by React Three Fiber (React for Three.js). It is the only one that sizes the canvas and sets how
// sharp it draws: the game says what it wants through the stage (stage.resize, stage.setPixelRatio), which asks here.
// The game keeps the rest for itself: when a frame comes (its loop moves to another window for picture-in-picture), the
// camera, and the drawing, which goes through its own lens (scene/lens.ts).
import { advance, createRoot, useFrame } from "@react-three/fiber";
import { PCFShadowMap, type PerspectiveCamera } from "three";
import { Vivarium, type VivariumParts } from "./vivarium";

export interface GameCanvas {
  /** one frame: everything that asked for a turn (`useFrame`) gets it, the game itself last */
  turn(): void;
}

/** the game's own turn. (A priority above 0 also tells React Three Fiber that the drawing is ours.) */
function Game({ frame }: { frame: () => void }) {
  useFrame(frame, 1);
  return null;
}

export function startCanvas(parts: VivariumParts, frame: () => void): GameCanvas {
  const { stage } = parts, { renderer, scene, camera } = stage;
  const root = createRoot(renderer.domElement);
  (camera as PerspectiveCamera & { manual?: boolean }).manual = true; // (its shape is set in stage.resize)
  // what React Three Fiber would otherwise choose for itself is set to what the game's look was made with.
  // (With a renderer that is already there, all of this is done when the call returns)
  void root.configure({
    gl: renderer, scene, camera, frameloop: "never", flat: true, shadows: { enabled: true, type: PCFShadowMap },
    dpr: stage.pixelRatio, size: { width: 0, height: 0, top: 0, left: 0 },
  });
  const store = root.render(<><Vivarium {...parts} /><Game frame={frame} /></>);
  stage.fit = (width, height, pixelRatio) => {
    const { size, viewport, setSize, setDpr } = store.getState();
    if (viewport.dpr !== pixelRatio) setDpr(pixelRatio);
    if (size.width !== width || size.height !== height) setSize(width, height);
  };
  return { turn: () => advance(performance.now() / 1000, true, store.getState()) };
}
