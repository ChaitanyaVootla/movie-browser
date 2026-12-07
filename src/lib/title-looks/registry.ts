import { SPECS } from "./specs";
import type { LookKey, TitleLook } from "./types";

function buildRegistry(specs: TitleLook[]): Map<LookKey, TitleLook> {
  const map = new Map<LookKey, TitleLook>();
  for (const s of specs) {
    if (map.has(s.key)) {
      // Never silently overwrite: a duplicate key means two authors claimed the same title.
      if (process.env.NODE_ENV !== "production") throw new Error(`Duplicate title look key: ${s.key}`);
      continue; // production keeps the first
    }
    map.set(s.key, s);
  }
  return map;
}

const REGISTRY: Map<LookKey, TitleLook> = buildRegistry(SPECS);

/** Exact `movie:<id>` / `series:<id>` lookup; a mismatched media type does not apply. */
export function getTitleLook(mediaType: "movie" | "series", id: number): TitleLook | null {
  return REGISTRY.get(`${mediaType}:${id}`) ?? null;
}

export function allTitleLooks(): TitleLook[] {
  return [...REGISTRY.values()];
}
