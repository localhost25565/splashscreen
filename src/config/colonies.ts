// The inhabitants kept as colonies, not as pets (ants.ts, crew.ts), as the Collection lists them: one entry a species, the
// colors of the isopods as its looks.
import { ANTS, antKind, type AntId } from "./ants";
import { CREW, CREW_IDS, ISOPODS, type CrewId } from "./crew";
import { SPECIES, type SpeciesId } from "./species";
import type { GroupId } from "./store";

export type ColonyId = AntId | "springtail" | "springtailOrange" | "springtailBlue" | "isopod";
/** anything the Collection has a page for */
export type KindId = SpeciesId | ColonyId;
interface Colony { name: string; scientific: string; blurb: string; price: number; group: GroupId; looks: readonly { id: AntId | CrewId; name: string }[] }

const ants = (id: AntId): Colony => ({ ...ANTS[id], group: "ants", looks: [{ id, name: ANTS[id].name }] });
const springtails = (id: CrewId): Colony => ({ ...CREW[id], name: CREW[id].plural, group: "springtails", looks: [{ id, name: CREW[id].plural }] });
export const COLONIES: Record<ColonyId, Colony> = {
  isopod: {
    name: "Isopods", scientific: CREW.isopod.scientific, blurb: "Little woodlice that chew up droppings and dead leaves, powdery orange, slate blue or patched.",
    price: CREW.isopod.price, group: "isopods", looks: ISOPODS.map(([id, name]) => ({ id, name })),
  },
  harvester: ants("harvester"), garden: ants("garden"),
  springtail: springtails("springtail"), springtailOrange: springtails("springtailOrange"), springtailBlue: springtails("springtailBlue"),
};
export const COLONY_IDS = Object.keys(COLONIES) as ColonyId[];
export const isColony = (id: string): id is ColonyId => Object.prototype.hasOwnProperty.call(COLONIES, id);
export const kindName = (id: KindId) => (isColony(id) ? COLONIES[id].name : SPECIES[id].name);

/** the colonies living in a saved tank: each species, and which look of it */
export function coloniesIn(env: { crew?: number[] }): { id: ColonyId; look: AntId | CrewId }[] {
  const ant = antKind(env), here: (AntId | CrewId)[] = CREW_IDS.filter((_, i) => (env.crew?.[i] ?? 0) > 0);
  if (ant) here.push(ant);
  return here.map((look) => ({ id: COLONY_IDS.find((id) => COLONIES[id].looks.some((l) => l.id === look))!, look }));
}
