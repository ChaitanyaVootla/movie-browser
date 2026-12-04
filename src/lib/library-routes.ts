/**
 * Canonical URLs for the Library (`/library`).
 *
 * `/library` is the overview: one short row per part of the collection, each
 * with "See all". The full sections are their own paths:
 *   /library/watching  /library/watchlist  /library/watched  /library/ratings
 * Each section keeps its view state (sub-tab, filters, sort) in the query
 * string, so every view is a deep link and Back restores it.
 *
 * Old URLs still resolve: `/library?tab=X…` (the pre-Dec-2026 tabbed page) is
 * replaced client-side by `libraryUrlFromLegacyQuery`, and the even older
 * `/watchlist`, `/watched` and `/ratings` routes redirect via
 * `legacyLibraryUrl`. Keep every internal link on `libraryHref` so nothing
 * relies on a redirect hop.
 */

export const LIBRARY_HOME = "/library";

export const LIBRARY_SECTIONS = ["watching", "watchlist", "watched", "ratings"] as const;
export type LibrarySection = (typeof LIBRARY_SECTIONS)[number];

/** Kept for callers that still say "tab". */
export const LIBRARY_TABS = LIBRARY_SECTIONS;
export type LibraryTab = LibrarySection;

export const LIBRARY_SECTION_LABELS: Record<LibrarySection, string> = {
  watching: "Watching",
  watchlist: "Watchlist",
  watched: "Watched",
  ratings: "Ratings",
};

export function isLibrarySection(value: unknown): value is LibrarySection {
  return typeof value === "string" && (LIBRARY_SECTIONS as readonly string[]).includes(value);
}

/** URL of a section (+ optional view params); no section = the overview. */
export function libraryHref(
  section?: LibrarySection,
  params: Record<string, string | undefined> = {},
): string {
  const path = section ? `${LIBRARY_HOME}/${section}` : LIBRARY_HOME;
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) search.set(k, v);
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
}

/** The section a library pathname is on, or null for the overview / anything else. */
export function librarySectionFromPath(pathname: string): LibrarySection | null {
  const [first, second] = pathname.split("/").filter(Boolean);
  if (first !== "library") return null;
  return isLibrarySection(second) ? second : null;
}

/**
 * `/library?tab=X&…` (the old tabbed page) → `/library/X?…`, keeping every
 * other param. Null when the query has no valid `tab` (stay on the overview).
 * The old default tab was "watching", so `?tab=watching` lands there too.
 */
export function libraryUrlFromLegacyQuery(search: string): string | null {
  const params = new URLSearchParams(search);
  const tab = params.get("tab");
  if (!isLibrarySection(tab)) return null;
  params.delete("tab");
  const rest: Record<string, string> = {};
  params.forEach((v, k) => {
    rest[k] = v;
  });
  return libraryHref(tab, rest);
}

type SearchRecord = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/**
 * Map a legacy route + its query to the equivalent library URL, preserving
 * the sub-view the old URL encoded:
 *   /watchlist?tab=movies                → /library/watchlist?type=movies
 *   /watched                             → /library/watched
 *   /ratings?type=series&rating=dislikes → /library/ratings?type=series&rating=dislikes
 */
export function legacyLibraryUrl(
  route: "watchlist" | "watched" | "ratings",
  searchParams: SearchRecord = {},
): string {
  if (route === "watchlist") {
    const sub = first(searchParams.tab);
    return libraryHref("watchlist", { type: sub === "movies" ? "movies" : undefined });
  }
  if (route === "watched") return libraryHref("watched");
  const type = first(searchParams.type);
  const rating = first(searchParams.rating);
  return libraryHref("ratings", {
    type: type === "series" ? "series" : undefined,
    rating: rating === "dislikes" ? "dislikes" : undefined,
  });
}
