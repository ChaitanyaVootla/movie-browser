/**
 * Utilities for filtering and categorizing person credits
 */

import { EXCLUDED_TV_GENRES, LATEST_MONTHS } from "./constants";
import { daysSince, isAfterToday, monthsBefore, todayString } from "./release-state";
import type { PersonCombinedCastCredit, PersonCombinedCrewCredit } from "@/types";
import type { LightPersonCastCredit, LightPersonCrewCredit } from "@/types/client-props";

// Original type aliases (kept for backward compatibility)
type Credit = PersonCombinedCastCredit | PersonCombinedCrewCredit;
type LightCredit = LightPersonCastCredit | LightPersonCrewCredit;

/**
 * Base interface for credit types - captures the common fields used by utility functions.
 * Both Credit and LightCredit types satisfy this interface.
 */
interface BaseCredit {
  id: number;
  media_type: "movie" | "tv";
  genre_ids?: number[];
  poster_path: string | null;
  // Date fields - conditional on media_type
  release_date?: string;
  first_air_date?: string;
}

/**
 * Check if a credit is a talk show or news program (should be excluded)
 */
export function isTalkShowOrNews<T extends BaseCredit>(credit: T): boolean {
  // Only applies to TV shows
  if (credit.media_type !== "tv") return false;

  // Check if any of the genres are in the excluded list
  const genres = credit.genre_ids || [];
  return genres.some((genreId) =>
    EXCLUDED_TV_GENRES.includes(genreId as (typeof EXCLUDED_TV_GENRES)[number])
  );
}

/**
 * Filter out talk shows and news programs from credits
 */
export function filterOutTalkShows<T extends BaseCredit>(credits: T[]): T[] {
  return credits.filter((credit) => !isTalkShowOrNews(credit));
}

/**
 * Get the release/air date from a credit
 */
export function getCreditDate<T extends BaseCredit>(credit: T): Date | null {
  const dateStr = credit.media_type === "movie" ? credit.release_date : credit.first_air_date;
  if (!dateStr) return null;
  const date = new Date(dateStr);
  return isNaN(date.getTime()) ? null : date;
}

/** The credit's "YYYY-MM-DD" release / first air date, as stored. */
function creditDay<T extends BaseCredit>(credit: T): string | undefined {
  return credit.media_type === "movie" ? credit.release_date : credit.first_air_date;
}

/**
 * Check if a credit is upcoming (dated after `today`, a "YYYY-MM-DD" day).
 *
 * `today` is a parameter so a client component can pass the day from
 * `useToday`: the person page is cached for a day, and reading the clock in
 * render made the server HTML and the hydration render disagree as soon as a
 * release date passed in between.
 */
export function isUpcoming<T extends BaseCredit>(
  credit: T,
  today: string = todayString()
): boolean {
  return isAfterToday(creditDay(credit), today);
}

/**
 * Check if a credit is "latest" (out, and within the last LATEST_MONTHS)
 */
export function isLatest<T extends BaseCredit>(credit: T, today: string = todayString()): boolean {
  const day = creditDay(credit);
  const days = daysSince(day, today);
  if (!day || days === null || days < 0) return false;
  return day.slice(0, 10) >= monthsBefore(today, LATEST_MONTHS);
}

/**
 * Categorize credits into upcoming and latest
 * Excludes talk shows from both categories
 */
export function categorizeCredits<T extends BaseCredit>(
  credits: T[],
  today: string = todayString()
): {
  upcoming: T[];
  latest: T[];
} {
  const filtered = filterOutTalkShows(credits);

  const upcoming: T[] = [];
  const latest: T[] = [];

  filtered.forEach((credit) => {
    if (isUpcoming(credit, today)) {
      upcoming.push(credit);
    } else if (isLatest(credit, today)) {
      latest.push(credit);
    }
  });

  // Sort upcoming by date (soonest first)
  upcoming.sort((a, b) => {
    const dateA = getCreditDate(a);
    const dateB = getCreditDate(b);
    if (!dateA) return 1;
    if (!dateB) return -1;
    return dateA.getTime() - dateB.getTime();
  });

  // Sort latest by date (most recent first)
  latest.sort((a, b) => {
    const dateA = getCreditDate(a);
    const dateB = getCreditDate(b);
    if (!dateA) return 1;
    if (!dateB) return -1;
    return dateB.getTime() - dateA.getTime();
  });

  return { upcoming, latest };
}

/**
 * Deduplicate credits by ID (keep the one with most info - poster)
 */
export function deduplicateCredits<T extends BaseCredit>(credits: T[]): T[] {
  const seen = new Map<number, T>();
  credits.forEach((credit) => {
    const existing = seen.get(credit.id);
    if (!existing || (credit.poster_path && !existing.poster_path)) {
      seen.set(credit.id, credit);
    }
  });
  return Array.from(seen.values());
}

