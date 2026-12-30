// The empty shells that dead snails, mussels and oysters leave on the gravel (systems/shells.ts). The living snails are
// built in nerite.ts and freshwaterSnail.ts, the shellfish in bivalve.ts
// and mussel.ts.
import { BufferGeometry, Color, MeshStandardMaterial, Vector3 } from "three";
import type { SpeciesId } from "#config";
import { buildEmptyBivalve, emptyOysterMaterial, isBivalveModel } from "./bivalve";
import { emptySpire, isFreshwaterSnail, spireMarks } from "./freshwaterSnail";
import { emptyMusselMaterial, isMussel } from "./mussel";
import { NERITE_LOOKS, neriteShell } from "./nerite";
import { critterSkin, skinKey, skinKinds } from "./skin";

const shellCache = new Map<string, BufferGeometry>();
/** Just the empty shell (what's left when it dies), centered on its middle. Cached per look. */
export function buildEmptyShell(species: SpeciesId, variant: string): BufferGeometry {
  const key = species + ":" + variant;
  let g = shellCache.get(key);
  if (!g) {
    // (the oyster and the mussels leave their two valves, fallen open)
    g = isBivalveModel(species) ? buildEmptyBivalve(species, variant) : isFreshwaterSnail(species) ? emptySpire(species, variant) : neriteShell(variant);
    g.computeBoundingBox();
    const c = g.boundingBox!.getCenter(new Vector3());
    // (the oyster's shallow bowls are thin: a little higher, or the gravel shows through them)
    g.translate(-c.x, (species === "akoya" ? 0.03 : 0) - c.y, -c.z);
    g.computeBoundingBox();
    shellCache.set(key, g);
  }
  return g;
}

const shellMats = new Map<string, MeshStandardMaterial>();
/** What an empty shell is drawn with: its marks are painted by the shader (skin.ts). */
export function emptyShellMaterial(species: SpeciesId, variant: string): MeshStandardMaterial {
  const key = species + ":" + variant;
  let m = shellMats.get(key);
  if (!m && isBivalveModel(species)) shellMats.set(key, (m = isMussel(species) ? emptyMusselMaterial(species, variant) : emptyOysterMaterial(variant)));
  if (!m) {
    const { mark, pattern } = isFreshwaterSnail(species) ? spireMarks(species, variant) : { mark: (NERITE_LOOKS[variant] ?? NERITE_LOOKS.zebra).mark, pattern: undefined };
    const kinds = skinKinds([buildEmptyShell(species, variant)]);
    m = new MeshStandardMaterial({ vertexColors: true });
    m.onBeforeCompile = (shader) => critterSkin(shader, kinds, new Color(mark), pattern);
    m.customProgramCacheKey = () => "critter" + skinKey(kinds, pattern);
    shellMats.set(key, m);
  }
  return m;
}
