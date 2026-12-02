/**
 * The twelve months of a country or language page: which months to ask TMDB
 * about, and how to ask. Pure (the caller passes today's date and the fetch),
 * so the two rules the page relies on are tested: a month's count is exactly
 * what TMDB answered for that month's call, and a month that has not begun
 * makes no call.
 */

export interface MonthRange {
  /** 0 for January. */
  index: number;
  /** First day of the month, ISO. */
  from: string;
  /** Last day of the month, or today when the month is still running. ISO. */
  to: string;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * The year's twelve months as date ranges. A month that has not begun by
 * `today` is null: nothing has been released in it and it is never asked
 * about. The running month ends at `today`. `today` is an ISO date.
 */
export function monthRanges(year: number, today: string): (MonthRange | null)[] {
  return Array.from({ length: 12 }, (_, index) => {
    const lastDay = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
    const from = `${year}-${pad(index + 1)}-01`;
    const to = `${year}-${pad(index + 1)}-${pad(lastDay)}`;
    if (from > today) return null;
    return { index, from, to: to > today ? today : to };
  });
}

export interface MonthAnswer<T> {
  /** TMDB's `total_results` for the month's call: the month's exact count. */
  total: number;
  /** The first page of that call. */
  items: T[];
}

/**
 * One call per month that has begun, none for the rest (they answer zero).
 * Always twelve entries, January first.
 */
export async function loadMonths<T>(
  year: number,
  today: string,
  fetchMonth: (range: MonthRange) => Promise<{ total_results: number; results: T[] }>
): Promise<MonthAnswer<T>[]> {
  return Promise.all(
    monthRanges(year, today).map(async (range): Promise<MonthAnswer<T>> => {
      if (!range) return { total: 0, items: [] };
      const answer = await fetchMonth(range);
      return { total: answer.total_results, items: answer.results };
    })
  );
}
