/**
 * Which query-string params of the current page Cue (the AI agent) may see.
 *
 * View state like the Library section's filters lives in the URL
 * (`/library/ratings?type=series&rating=loved`), so the pathname alone does not
 * say everything the user is looking at. Only a
 * small per-route WHITELIST is forwarded, with values length-capped — the
 * URL can carry anything, and none of it should reach the LLM unfiltered.
 * Applied on the client (assistant-floaty) AND re-applied server-side in
 * /api/ai/chat, since the request body is client-controlled.
 */

const ALLOWED: Record<string, readonly string[]> = {
  // Home: the For-you Tune state (`/?tune=series,darker`, taste v2 §5.2) so Cue
  // knows how the row is currently steered.
  "": ["tune"],
  library: ["type", "rating", "sort", "genre", "q"],
  discussions: ["tab"],
  search: ["q", "type"],
  diary: ["media", "rewatch"],
  browse: ["type", "genres", "sort", "providers", "year", "language", "country"],
};

const MAX_VALUE_LENGTH = 100;
const MAX_KEYS = 8;

/** First path segment ("" for home). */
function section(pathname: string): string {
  return pathname.split("/").filter(Boolean)[0] ?? "";
}

/**
 * The whitelisted params of `search` for `pathname`, or undefined when there
 * are none. Unknown params, empty values and over-long values are dropped.
 */
export function pickPageQuery(
  pathname: string,
  search: string | Record<string, string>,
): Record<string, string> | undefined {
  const allowed = ALLOWED[section(pathname)];
  if (!allowed) return undefined;
  const read: (key: string) => string | null | undefined =
    typeof search === "string"
      ? (key) => new URLSearchParams(search).get(key)
      : (key) => (Object.prototype.hasOwnProperty.call(search, key) ? search[key] : undefined);
  const out: Record<string, string> = {};
  for (const key of allowed) {
    const raw = read(key);
    if (typeof raw !== "string") continue;
    const value = raw.trim();
    if (!value || value.length > MAX_VALUE_LENGTH) continue;
    out[key] = value;
    if (Object.keys(out).length >= MAX_KEYS) break;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Human-readable view of a library URL for the agent's hint:
 * "overview (rows of every section)" or "Ratings section (type=series)".
 */
export function describeLibraryView(
  pathname: string,
  query: Record<string, string> | undefined,
): string {
  const section = pathname.split("/").filter(Boolean)[1];
  const label: Record<string, string> = {
    watching: "Watching (Up Next + Continue Watching)",
    watchlist: "Watchlist",
    watched: "Watched",
    ratings: "Ratings",
  };
  if (!section || !label[section]) {
    return "overview (a row each of Continue watching, Airing next, Watchlist, Recently watched, Recently rated)";
  }
  const rest = Object.entries(query ?? {})
    .map(([k, v]) => `${k}=${v}`)
    .join(", ");
  return `${label[section]} section${rest ? ` (${rest})` : ""}`;
}
