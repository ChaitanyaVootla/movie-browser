import type { TitleRef } from "@/lib/features/title-hooks";

/*
 * Which titles a Spotlight view asks an AI one-liner for (pure, no server
 * import): the lead card of each ranked list, the first few box office rows,
 * and the top film of each month. The page passes the result to
 * `getTitleHooks` once per render (src/server/services/title-hooks.ts).
 *
 * Structural parameter types on purpose: these run on the year review's data
 * and on the country / language pages' data alike.
 */

/** Box office rows that carry a one-liner. */
export const GROSS_HOOK_ROWS = 3;

interface MonthLike {
  films: readonly TitleRef[];
}

/** Gross rows are films; a row type without `mediaType` is read as one. */
interface GrossLike {
  id: number;
  mediaType?: TitleRef["mediaType"];
}

function grossRefs(rows: readonly GrossLike[]): TitleRef[] {
  return rows
    .slice(0, GROSS_HOOK_ROWS)
    .map((row) => ({ id: row.id, mediaType: row.mediaType ?? "movie" }));
}

export function bestHookTitles(data: {
  films: readonly TitleRef[];
  series: readonly TitleRef[];
}): TitleRef[] {
  return [data.films[0], data.series[0]].filter((title): title is TitleRef => title !== undefined);
}

export function boxOfficeHookTitles(data: { rows: readonly GrossLike[] }): TitleRef[] {
  return grossRefs(data.rows);
}

export function calendarHookTitles(months: readonly MonthLike[]): TitleRef[] {
  return months
    .map((month) => month.films[0])
    .filter((title): title is TitleRef => title !== undefined);
}

export function hubHookTitles(hub: {
  best: { films: readonly TitleRef[]; series: readonly TitleRef[] };
  boxOffice: { rows: readonly GrossLike[] };
  calendar: { months: readonly MonthLike[] };
}): TitleRef[] {
  return [
    ...bestHookTitles(hub.best),
    ...boxOfficeHookTitles(hub.boxOffice),
    ...calendarHookTitles(hub.calendar.months),
  ];
}

export function scopeHookTitles(data: {
  mostVoted: readonly TitleRef[];
  best: { films: readonly TitleRef[] };
  series: { titles: readonly TitleRef[] };
  gross: readonly GrossLike[];
  months: readonly MonthLike[];
}): TitleRef[] {
  return [
    data.mostVoted[0],
    data.best.films[0],
    data.series.titles[0],
    ...grossRefs(data.gross),
    ...calendarHookTitles(data.months),
  ].filter((title): title is TitleRef => title !== undefined);
}
