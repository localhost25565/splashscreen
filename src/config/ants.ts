// Ant colonies: a queen and her workers, kept as a colony rather than as pets (systems/ants.ts). They dig their nest in
// the soil against the front glass, as in an ant farm, and forage on the ground above it.

export type AntId = "harvester" | "garden";

export interface AntDef {
  name: string;
  scientific: string;
  blurb: string;
  /** body lengths in cm (10 cm = one world unit): queen, worker, big-headed major worker (0: none) */
  queen: number;
  worker: number;
  major: number;
  price: number;
  /** the most workers one colony grows to here (real ones reach thousands) */
  max: number;
  /** peaceful enough to share a bigger tank with other animals; the others live alone */
  peaceful: boolean;
  /** the driest air they do well in, percent */
  humidity: number;
  /** seconds for a small, well fed colony to grow by about e times */
  breeds: number;
  /** what they are fed */
  food: string;
  /** walking speed, units a second */
  speed: number;
}

export const ANTS: Record<AntId, AntDef> = {
  harvester: {
    name: "Harvester Ants", scientific: "Messor barbarus", blurb: "Calm seed gatherers with big red-headed majors. Can share 40 gal or more.",
    queen: 1.5, worker: 0.6, major: 1.2, price: 1500, max: 110, peaceful: true, humidity: 35, breeds: 480, food: "Seeds", speed: 0.14,
  },
  garden: {
    name: "Black Garden Ants", scientific: "Lasius niger", blurb: "Busy hunters with a sweet tooth. They attack others: keep them alone.",
    queen: 0.9, worker: 0.42, major: 0, price: 1000, max: 140, peaceful: false, humidity: 55, breeds: 380, food: "Honey", speed: 0.17,
  },
};
export const ANT_IDS: AntId[] = ["harvester", "garden"];
/** the workers that come with a bought queen */
export const ANT_FOUNDERS = 8;
/** the smallest tank a peaceful colony shares with other animals */
export const ANT_SHARE_SIZE = "medium" as const;

/** the colony a saved tank holds (env.antKind is its place in ANT_IDS plus one), or null */
export const antKind = (env: object): AntId | null => ANT_IDS[((env as { antKind?: number }).antKind ?? 0) - 1] ?? null;

/** why a tank with these ants can't take another animal, or null */
export function antsBarPet(env: object, roomy: boolean): string | null {
  const id = antKind(env);
  if (!id) return null;
  if (!ANTS[id].peaceful) return "These Ants Live Alone";
  return roomy ? null : "Ants Share Only 40 gal or Bigger";
}
