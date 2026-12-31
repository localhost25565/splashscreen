// The cleanup crew: springtails and isopods, kept as colonies rather than as pets (systems/crew.ts). They live on the
// land, breed there and eat droppings, rotted food, dead leaves and dead plants. The looks of an isopod are colors of one
// species; springtails keep to one color, so each other color is a species of its own.

export type CrewId = "springtail" | "isopod" | "isopodBlue" | "isopodPied" | "springtailOrange" | "springtailBlue";

export interface CrewDef {
  /** what kind of animal it is: how it moves, how many share a tank, and who hunts it */
  group: "springtail" | "isopod";
  /** a plump springtail, without the fork that lets the others jump */
  plump?: true;
  name: string;
  plural: string;
  scientific: string;
  blurb: string;
  /** real body length in cm (10 cm = one world unit) */
  cm: number;
  price: number;
  /** how many a bought culture holds, and the most of its group one tank holds */
  culture: number;
  max: number;
  /** the air they need, percent: drier and the colony slowly dies */
  humidity: number;
  /** what one of them eats a second (a dropping is about 1) */
  eats: number;
  /** seconds for a small, well fed colony to grow by about e times */
  breeds: number;
}

const ISOPOD = { group: "isopod" as const, name: "Isopod", scientific: "Porcellionides pruinosus", cm: 1.1, culture: 6, max: 30, humidity: 60, eats: 0.0016, breeds: 420 };
const PLUMP = { group: "springtail" as const, plump: true as const, cm: 0.3, price: 500, culture: 8, max: 60, humidity: 75, eats: 0.0003, breeds: 360 };

export const CREW: Record<CrewId, CrewDef> = {
  springtail: { group: "springtail", name: "Springtail", plural: "White Springtails", scientific: "Folsomia candida", blurb: "Tiny white hoppers that graze mold and waste on damp land.", cm: 0.22, price: 300, culture: 20, max: 150, humidity: 70, eats: 0.00018, breeds: 240 },
  isopod: { ...ISOPOD, plural: "Powder Orange Isopods", blurb: "Little orange woodlice that chew up droppings and dead leaves.", price: 500 },
  isopodBlue: { ...ISOPOD, plural: "Powder Blue Isopods", blurb: "The wild color: slate blue under a fine pale powder.", price: 500 },
  isopodPied: { ...ISOPOD, plural: "Piebald Isopods", blurb: "Dark and cream in patches, no two alike.", price: 700 },
  springtailOrange: { ...PLUMP, name: "Orange Springtail", plural: "Orange Springtails", scientific: "Bilobella braunerae", blurb: "Plump, knobbly and slow. A springtail that can't jump." },
  springtailBlue: { ...PLUMP, name: "Blue Springtail", plural: "Blue Springtails", scientific: "Neanura muscorum", blurb: "Blue-gray and bristly, from under loose bark. It can't jump." },
};
/** (a colony's place in this list is its place in the save: only add to the end) */
export const CREW_IDS: CrewId[] = ["springtail", "isopod", "isopodBlue", "isopodPied", "springtailOrange", "springtailBlue"];
/** the colors of the one isopod species, and what the Shop calls them */
export const ISOPODS = [["isopod", "Orange"], ["isopodBlue", "Blue"], ["isopodPied", "Piebald"]] as const satisfies readonly (readonly [CrewId, string])[];
/** Colors kept together breed with each other, and those young are the wild color. A color on its own stays pure.
 *  `seconds`: how long a color that is all but lost among others takes to shrink by about e times; `keep`: how many of
 *  each color always breed true, so that none is ever bred away */
export const MIXING = { wild: "isopodBlue" as CrewId, seconds: 5400, keep: 3 };
/** most dead leaves lying in one tank */
export const LITTER_MAX = 12;
