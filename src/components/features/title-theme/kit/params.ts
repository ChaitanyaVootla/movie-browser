/**
 * Authored skin params (`layers.skin.params`, untyped `number | string`) parsed
 * into typed, clamped numbers. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 *
 * A prop declares its params once as a spec and gets both its defaults and its
 * parser from it:
 *
 *   const SPEC = { size: { default: 1, min: 0.6, max: 1.6 } } satisfies ParamSpec<keyof MyParams>;
 *   export const MY_DEFAULTS: MyParams = defaultsOf(SPEC);
 *   export const parseMyParams = (p: SkinParams): MyParams => parseNumbers(SPEC, p);
 */

import type { SkinParams } from "../skin-params";

/** A raw authored value, as it can arrive from a spec. */
export type RawParam = number | string | boolean | null | undefined;

/** A number from an authored value, clamped to [min, max]; the fallback when unusable. */
export function num(raw: RawParam, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** `num`, rounded to an integer (after clamping). */
export function int(raw: RawParam, fallback: number, min: number, max: number): number {
  return Math.round(num(raw, fallback, min, max));
}

export interface NumSpec {
  default: number;
  min: number;
  max: number;
  /** Round the result (after clamping). */
  int?: boolean;
}

export type ParamSpec<K extends string> = Readonly<Record<K, NumSpec>>;

/** The defaults of a spec, as a params object. */
export function defaultsOf<K extends string>(spec: ParamSpec<K>): Record<K, number> {
  const out = {} as Record<K, number>;
  for (const key of Object.keys(spec) as K[]) out[key] = spec[key].default;
  return out;
}

/** Every key of the spec parsed from the authored params (missing params object = defaults). */
export function parseNumbers<K extends string>(spec: ParamSpec<K>, params: SkinParams): Record<K, number> {
  const out = {} as Record<K, number>;
  for (const key of Object.keys(spec) as K[]) {
    const s = spec[key];
    out[key] = (s.int ? int : num)(params?.[key], s.default, s.min, s.max);
  }
  return out;
}
