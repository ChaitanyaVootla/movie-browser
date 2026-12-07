import { SPECS } from "./specs";
import type { LookKey, TitleLook } from "./types";

const REGISTRY: Map<LookKey, TitleLook> = new Map(SPECS.map((s) => [s.key, s]));

/** Exact `movie:<id>` / `series:<id>` lookup; a mismatched media type does not apply. */
export function getTitleLook(mediaType: "movie" | "series", id: number): TitleLook | null {
  return REGISTRY.get(`${mediaType}:${id}`) ?? null;
}

export function allTitleLooks(): TitleLook[] {
  return [...REGISTRY.values()];
}
