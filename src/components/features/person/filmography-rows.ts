/**
 * Rows of the person filmography. Each decade is a row of posters, but a decade
 * with a handful of credits made a row that ended after one or two posters and
 * left the rest of a wide screen empty (DiCaprio: "1980s" one poster, "TBA" two,
 * each a full 380px row). Neighbouring small decades now share ONE row, each
 * group still labelled. Pure, so the packing is testable.
 */

/** A decade with fewer credits than this is "small" and may share a row. */
export const SMALL_DECADE = 6;

export interface FilmographyRow<T> {
  /** Decades in this row, in page order (newest first, "TBA" last). */
  decades: string[];
  groups: Array<{ decade: string; items: T[] }>;
}

/**
 * Packs consecutive small decades into shared rows. A row of small decades
 * closes once it holds `SMALL_DECADE` or more credits, so a long run of small
 * decades never becomes one endless row. A large decade always has its own row.
 */
export function packDecades<T>(
  decades: Array<[string, T[]]>,
  small: number = SMALL_DECADE
): FilmographyRow<T>[] {
  const rows: FilmographyRow<T>[] = [];
  let pack: FilmographyRow<T> | null = null;
  let packCount = 0;

  const flush = () => {
    if (pack) rows.push(pack);
    pack = null;
    packCount = 0;
  };

  for (const [decade, items] of decades) {
    if (items.length === 0) continue;
    if (items.length >= small) {
      flush();
      rows.push({ decades: [decade], groups: [{ decade, items }] });
      continue;
    }
    if (!pack) pack = { decades: [], groups: [] };
    pack.decades.push(decade);
    pack.groups.push({ decade, items });
    packCount += items.length;
    if (packCount >= small) flush();
  }
  flush();
  return rows;
}

/** "2010s", "1980s and TBA", "1970s, 1980s and 1990s". */
export function rowTitle(decades: string[]): string {
  if (decades.length <= 1) return decades[0] ?? "";
  return `${decades.slice(0, -1).join(", ")} and ${decades[decades.length - 1]}`;
}
