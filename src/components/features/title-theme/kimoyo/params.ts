import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface KimoyoParams {
  /** Size multiplier. */
  size: number;
  /** How brightly the three waking beads breathe at rest (0 = dark). */
  breath: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  breath: { default: 1, min: 0, max: 2 },
} satisfies ParamSpec<keyof KimoyoParams>;
export const KIMOYO_DEFAULTS: KimoyoParams = defaultsOf(SPEC);
export const parseKimoyoParams = (p: SkinParams): KimoyoParams => parseNumbers(SPEC, p);
