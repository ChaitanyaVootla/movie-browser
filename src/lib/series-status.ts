/**
 * Cancelled series: the shared rules for the `/series-status` lookup.
 *
 * Card lists (TMDB trending, discover, search) carry no series status, so a
 * card cannot know a series was cancelled. The browser asks `/series-status`
 * once per batch of series ids after the page has mounted; the answer is read
 * from our own database only and edge-cached.
 *
 * Only the canonical query is answered (ascending unique ids, comma-joined), so
 * the edge key space stays bounded and a junk permutation costs a cached 400.
 */

/** TMDB's spelling. */
export const CANCELED_STATUS = "Canceled";

/** Most ids one request may ask about (a long query string is a cache miss magnet). */
export const MAX_STATUS_IDS = 60;

/** id -> number of seasons (null when unknown), for cancelled series only. */
export type CancelledMap = Record<string, number | null>;

export function isCancelledStatus(status: string | null | undefined): boolean {
  return status === CANCELED_STATUS;
}

/** The canonical `ids` value for a set of series ids. */
export function canonicalIds(ids: Iterable<number>): string {
  return [...new Set(ids)]
    .filter((id) => Number.isSafeInteger(id) && id > 0)
    .sort((a, b) => a - b)
    .join(",");
}

export type ParsedIds = { ok: true; ids: number[] } | { ok: false };

/** Accepts only `ids=<ascending unique positive integers>` and nothing else. */
export function parseStatusQuery(search: string): ParsedIds {
  const params = new URLSearchParams(search);
  const keys = [...params.keys()];
  if (keys.length !== 1 || keys[0] !== "ids") return { ok: false };
  const raw = params.get("ids") ?? "";
  if (!/^[1-9]\d{0,9}(,[1-9]\d{0,9})*$/.test(raw)) return { ok: false };
  const ids = raw.split(",").map(Number);
  if (ids.length > MAX_STATUS_IDS) return { ok: false };
  if (canonicalIds(ids) !== raw) return { ok: false };
  return { ok: true, ids };
}

/** "Cancelled after 2 seasons", "Cancelled after 1 season", or plain "Cancelled". */
export function cancelledLabel(seasons: number | null | undefined): string {
  if (!seasons || seasons < 1) return "Cancelled";
  return `Cancelled after ${seasons} ${seasons === 1 ? "season" : "seasons"}`;
}
