import type { KindTable } from "../types";
import { embers, lanterns, smoke } from "./fire";
import { fog } from "./fog";
import { dust, fireflies, orbs, spores, stars } from "./glow";
import { ash, rain, sand, snow } from "./precip";
import { rainGlass } from "./rain-glass";
import { bubbles, confetti, leaves, petals } from "./tumble";

export const KINDS: KindTable = {
  dust,
  snow,
  rain,
  "rain-glass": rainGlass,
  ash,
  embers,
  fireflies,
  petals,
  leaves,
  bubbles,
  sand,
  spores,
  stars,
  confetti,
  lanterns,
  orbs,
  smoke,
  fog,
};
