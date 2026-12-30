/** The light of the still: a warm lamp from the right and above, the grey-green room behind it, almost nothing on the left. */
import type { Light } from "./stage";
import { norm } from "./vec";

export const LIGHT: Light = {
  dir: norm([0.62, 0.62, 0.5]),
  key: [2.0, 1.62, 1.16],
  sky: [0.1, 0.105, 0.115],
  rimDir: norm([0.75, 0.15, -0.65]),
  rim: [0.8, 0.76, 0.62],
};
