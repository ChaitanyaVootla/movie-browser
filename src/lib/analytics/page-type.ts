/**
 * Page type from a URL path — the ONE copy.
 *
 * Used by the proxy (server page views) and by the client trackers (page views,
 * web vitals, landings). It has no imports besides a type, so client components
 * can import it without pulling in `context-core.ts` (geoip, bot detection, admin
 * list). There used to be three hand-kept copies, and they had already drifted
 * (only the client ones knew "library").
 *
 * Values are stored as LowCardinality(String) in ClickHouse and validated as a
 * plain string at ingest, so adding a type needs no schema change. Rows written
 * before a type existed keep their old value ("other" for Spotlight before
 * Dec 4 2026): select those by path.
 */

import type { PageType } from "./types";

/** True when `path` is `prefix` itself or anything under `prefix/`. */
function isSection(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

export function getPageTypeFromPath(path: string): PageType {
  const normalized = path.toLowerCase().split("?")[0];

  if (normalized === "/" || normalized === "") return "home";
  if (normalized.startsWith("/movie/")) return "movie";
  if (normalized.startsWith("/series/")) return "series";
  if (normalized.startsWith("/person/")) return "person";
  if (normalized.startsWith("/browse")) return "browse";
  if (normalized.startsWith("/topics/") && normalized !== "/topics/") return "topic_detail";
  if (normalized === "/topics") return "topics";

  // Spotlight (feature pages): the index plus its four page families.
  if (isSection(normalized, "/spotlight")) return "spotlight";
  if (isSection(normalized, "/universe")) return "universe";
  if (isSection(normalized, "/year")) return "year";
  if (isSection(normalized, "/country")) return "country";
  if (isSection(normalized, "/language")) return "language";

  if (normalized.startsWith("/library")) return "library";
  if (normalized.startsWith("/watchlist")) return "watchlist";
  if (normalized.startsWith("/ratings")) return "ratings";
  if (normalized.startsWith("/watched")) return "watched";
  if (normalized.startsWith("/search")) return "search";
  if (normalized.startsWith("/admin")) return "admin";
  return "other";
}

/** Page types that belong to Spotlight, for queries and dashboards. */
export const SPOTLIGHT_PAGE_TYPES = [
  "spotlight",
  "universe",
  "year",
  "country",
  "language",
] as const satisfies readonly PageType[];
