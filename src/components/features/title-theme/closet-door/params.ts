import { defaultsOf, parseNumbers, type ParamSpec } from "../kit";
import type { SkinParams } from "../skin-params";

export interface ClosetDoorParams {
  /** Size multiplier. */
  size: number;
}
const SPEC = {
  size: { default: 1, min: 0.6, max: 1.4 },
} satisfies ParamSpec<keyof ClosetDoorParams>;
export const CLOSET_DOOR_DEFAULTS: ClosetDoorParams = defaultsOf(SPEC);
export const parseClosetDoorParams = (p: SkinParams): ClosetDoorParams => parseNumbers(SPEC, p);
