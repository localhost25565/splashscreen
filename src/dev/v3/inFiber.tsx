// The React Three Fiber test: the game's tank with React in charge of the canvas, the clock and what is in the tank. The
// lights, the glass and every pet, plant and piece of gear are the ones the game built; React holds each as a component of
// its own, and calls the game once a frame. So any difference from today is what React Three Fiber itself adds.
import { createRoot, useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { PCFShadowMap, type Object3D, type PerspectiveCamera, type Scene, type WebGLRenderer } from "three";

interface Pets { fish: { id: number; model: { root: Object3D } }[] }
interface TankParts extends Pets {
  scene: Scene;
  camera: PerspectiveCamera;
  items: { group: Object3D };
}

/** one thing of the tank, held by React, with its own turn every frame (as each would have after the move) */
function Held({ thing }: { thing: Object3D }) {
  const seen = useRef(0);
  useFrame(() => {
    seen.current += thing.visible ? 1 : 0;
  });
  return <primitive object={thing} dispose={null} />;
}

function Tank({ game, frame }: { game: TankParts; frame: () => void }) {
  const [pets, setPets] = useState(() => [...game.fish]);
  // the game may still add and take out pets: look once a second
  useEffect(() => {
    const t = setInterval(() => setPets((now) => (now.length === game.fish.length && now.every((p, i) => p === game.fish[i]) ? now : [...game.fish])), 1000);
    return () => clearInterval(t);
  }, [game]);
  // (a number here also tells React Three Fiber that the drawing is ours: the game draws through its lens)
  useFrame(frame, 1);
  return (
    <>
      {pets.map((p) => <Held key={p.id} thing={p.model.root} />)}
      <primitive object={game.items.group} dispose={null}>
        {game.items.group.children.map((o) => <Held key={o.uuid} thing={o} />)}
      </primitive>
    </>
  );
}

export async function runInFiber(game: TankParts, renderer: WebGLRenderer, frame: () => void) {
  const canvas = renderer.domElement, root = createRoot(canvas);
  (game.camera as PerspectiveCamera & { manual?: boolean }).manual = true; // (the game sets its own lens and proportions)
  await root.configure({
    gl: renderer, scene: game.scene, camera: game.camera, frameloop: "always",
    // everything React Three Fiber would otherwise choose for itself, set to what the game uses
    flat: true, shadows: { enabled: true, type: PCFShadowMap }, dpr: renderer.getPixelRatio(),
    size: { width: canvas.clientWidth, height: canvas.clientHeight, top: 0, left: 0 },
  });
  root.render(<Tank game={game} frame={frame} />);
}
