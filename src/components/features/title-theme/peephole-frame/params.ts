import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface PeepholeParams {
  /** Size multiplier. */
  size: number;
  /** Who knocks first (hallway.ts). */
  visitor: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
  visitor: { default: 0, min: 0, max: 2, int: true },
} satisfies ParamSpec<keyof PeepholeParams>;
export const PEEPHOLE_DEFAULTS: PeepholeParams = defaultsOf(SPEC);
export const parsePeepholeParams = (p: SkinParams): PeepholeParams => parseNumbers(SPEC, p);
