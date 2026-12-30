/** Authored params of the briefcase skin (`layers.skin.params`) as typed, clamped values. Pure; never throws. */
import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface BriefcaseParams {
  /** 0.4..5 [1.4]: seconds until the lid opens a finger's width by itself for the first time. */
  first: number;
  /** 8..60 [17]: seconds between two later times. */
  every: number;
  /** 0.6..1.4 [1]: how strong the gold is. */
  gold: number;
}

const SPEC = {
  first: { default: 1.4, min: 0.4, max: 5 },
  every: { default: 17, min: 8, max: 60 },
  gold: { default: 1, min: 0.6, max: 1.4 },
} satisfies ParamSpec<keyof BriefcaseParams>;

export const BRIEFCASE_DEFAULTS: BriefcaseParams = defaultsOf(SPEC);

export function parseBriefcaseParams(params: SkinParams): BriefcaseParams {
  return parseNumbers(SPEC, params);
}
