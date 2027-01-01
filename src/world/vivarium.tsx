// Everything in the 3D picture, as React components: the lights, the case with its ground and water, what lives and stands in
// it, and the tools the player holds. The shapes themselves are built by the game's own model code (models/, systems/), which
// also moves them; a component says what is in the scene, puts it there and takes it out.
// React does nothing on an ordinary frame: only when something comes or goes.
import { flushSync } from "@react-three/fiber";
import { useSyncExternalStore } from "react";
import type { Object3D } from "three";
import type { Pet } from "#entities/pets";
import type { Tank } from "#game/tank";
import type { TankFx } from "#scene/fx";
import type { Shown } from "#scene/shown";
import type { Stage } from "#scene/stage";

export interface VivariumParts {
  stage: Stage;
  tank: Tank;
  fx: TankFx;
  /** what the player holds in the tank: the net, the sponge and vacuum, the Landscape brush's ring */
  tools: readonly Object3D[];
}

/** something the game built. Its shapes and materials are the game's to free, so React never does. */
const Thing = ({ object }: { object: Object3D }) => <primitive object={object} dispose={null} />;
const Things = ({ list }: { list: readonly Object3D[] }) => list.map((o) => <Thing key={o.uuid} object={o} />);

/** what a list holds, kept up at once: the scene has changed by the time the game's own call returns */
function useShown<T>(list: Shown<T>): readonly T[] {
  return useSyncExternalStore((changed) => list.watch(() => flushSync(changed)), list.now);
}

/** the light all round, the sun and moon, and the Tank Light (each with what it points at) */
const Lights = ({ stage }: { stage: Stage }) => <Things list={stage.lights} />;

/** the glass, frame and lid, the ground and the water. A tank of another size is a new case. */
const Case = ({ stage }: { stage: Stage }) => <Things list={useShown(stage.case)} />;

/** the pets, dead or alive, in the tank or climbed out of it */
const Pets = ({ pets }: { pets: Shown<Pet> }) => useShown(pets).map((p) => <Thing key={p.model.root.uuid} object={p.model.root} />);

/** plants, decor and gear, and the small life and matter in the water */
function InTheWater({ tank }: { tank: Tank }) {
  return (
    <>
      <Thing object={tank.ants.group} />
      <Thing object={tank.crew.group} />
      <Thing object={tank.molts.group} />
      <Thing object={tank.burrows.group} />
      <Thing object={tank.items.group} />
      <Thing object={tank.food.group} />
      <Thing object={tank.bubbles.mesh} />
      <Thing object={tank.ripples.mesh} />
      <Thing object={tank.silt.mesh} />
      <Thing object={tank.cleaning.group} />
      <Thing object={tank.shells.group} />
      <Thing object={tank.eggs.group} />
    </>
  );
}

export function Vivarium({ stage, tank, fx, tools }: VivariumParts) {
  return (
    <>
      <primitive object={stage.fog} attach="fog" dispose={null} />
      <Lights stage={stage} />
      <Case stage={stage} />
      <Thing object={stage.darkness} />
      <InTheWater tank={tank} />
      <Things list={fx.parts} />
      <Pets pets={tank.shown} />
      <Things list={tools} />
    </>
  );
}
