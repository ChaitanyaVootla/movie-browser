import { DOOMSDAY } from "./doomsday";
import { DUNE } from "./dune";
import { INTERSTELLAR } from "./interstellar";
import { MIDDLE_EARTH } from "./middle-earth";
import type { Universe } from "./types";

export const UNIVERSES: Universe[] = [DUNE, MIDDLE_EARTH, DOOMSDAY, INTERSTELLAR];

export function getUniverse(slug: string): Universe | undefined {
  return UNIVERSES.find((universe) => universe.slug === slug);
}

export type * from "./types";
