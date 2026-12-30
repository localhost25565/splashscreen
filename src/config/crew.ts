// The cleanup crew: springtails and isopods, kept as colonies rather than as pets (systems/crew.ts). They live on the
// land, breed there and eat droppings, rotted food, dead leaves and dead plants.

export type CrewId = "springtail" | "isopod";

export interface CrewDef {
  name: string;
  plural: string;
  scientific: string;
  blurb: string;
  /** real body length in cm (10 cm = one world unit) */
  cm: number;
  price: number;
  /** how many a bought culture holds, and the most one tank holds */
  culture: number;
  max: number;
  /** the air they need, percent: drier and the colony slowly dies */
  humidity: number;
  /** what one of them eats a second (a dropping is about 1) */
  eats: number;
  /** seconds for a small, well fed colony to grow by about e times */
  breeds: number;
}

export const CREW: Record<CrewId, CrewDef> = {
  springtail: { name: "Springtail", plural: "Springtails", scientific: "Folsomia candida", blurb: "Tiny white hoppers that graze mold and waste on damp land.", cm: 0.22, price: 300, culture: 20, max: 150, humidity: 70, eats: 0.00018, breeds: 240 },
  isopod: { name: "Isopod", plural: "Powder Orange Isopods", scientific: "Porcellionides pruinosus", blurb: "Little orange woodlice that chew up droppings and dead leaves.", cm: 1.1, price: 500, culture: 6, max: 30, humidity: 60, eats: 0.0016, breeds: 420 },
};
export const CREW_IDS: CrewId[] = ["springtail", "isopod"];
/** most dead leaves lying in one tank */
export const LITTER_MAX = 12;
