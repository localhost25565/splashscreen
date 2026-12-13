// What the hand-built rigs (axolotl, dwarf frog, musk turtle, seahorse) share. They pose their own parts in `animate`,
// so the fish swim shader's uniforms are only read for the pet's mood (clamped when sick, flared when excited).
import type { Group, MeshStandardMaterial, Object3D } from "three";
import { BASE_FISH_SCALE, sizeFromSeed, type SpeciesDef } from "#config";
import type { FishModel } from "..";
import type { FishUniforms } from "#models/fish/swimMaterial";

/** a rig's reach at scale 1 (what each means: see FishModel) */
export interface RigSize {
  length: number;
  total: number;
  noseZ: number;
  radius: number;
  up: number;
  down: number;
}

/** swim uniforms that all start at 0, for a rig */
export function idleUniforms(): FishUniforms {
  const u = (v = 0) => ({ value: v });
  return { uPhase: u(), uAmp: u(), uPec: u(), uZ0: u(), uZ1: u(), uK: u(), uEA: u(), uWave: u(), uBend: u(), uClamp: u(), uFlare: u() };
}

/**
 * The FishModel of a hand-built rig: scaled for its species and seed, and posed once at rest (`animate(0, rest)`).
 */
export function rigModel(
  def: SpeciesDef,
  seed: number | undefined,
  parts: { root: Group; body: Object3D; material: MeshStandardMaterial; uniforms: FishUniforms; animate: (dt: number, move: number, swim?: number, tuck?: number) => void },
  size: RigSize,
  rest = 0,
): FishModel {
  const s = def.size * BASE_FISH_SCALE * sizeFromSeed(seed ?? 0);
  parts.root.scale.setScalar(s);
  parts.animate(0, rest);
  return {
    ...parts,
    length: size.length * s,
    total: size.total * s,
    noseZ: size.noseZ * s,
    radius: size.radius * s,
    up: size.up * s,
    down: size.down * s,
  };
}
