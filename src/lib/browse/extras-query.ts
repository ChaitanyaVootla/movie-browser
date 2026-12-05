/**
 * The one query string /browse/extras answers (see its route). Shared by the
 * route and the client so they can never disagree: ids sorted and unique,
 * keys in a fixed order.
 */
export function browseExtrasQuery(
  type: "movie" | "tv",
  region: string,
  ids: readonly number[]
): string {
  const sorted = [...new Set(ids)].sort((a, b) => a - b);
  // URLSearchParams form (commas as %2C), the same as /browse/results compares.
  return new URLSearchParams({ ids: sorted.join(","), region, type }).toString();
}
