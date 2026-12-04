/**
 * Pure helpers for the Library overview (`/library`): which titles each row
 * shows and the one line under each card. No React, no server imports, so the
 * row rules are unit-tested (`library-overview.test.ts`).
 */

/** How many cards an overview row shows before "See all". */
export const OVERVIEW_ROW_LIMIT = 16;

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(d: Date): number {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c.getTime();
}

/**
 * A bare "YYYY-MM-DD" is a calendar day: read it as LOCAL midnight. `new
 * Date("2026-12-05")` is UTC midnight, i.e. Dec 4 in the evening west of UTC,
 * which would make tomorrow's episode read "Today" in the Americas.
 */
function parseDay(value: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
}

/**
 * "Today", "Tomorrow", "Yesterday", "in 3 days", "3 days ago", else "Mar 4"
 * (with the year when it is not this year). Calendar days in local time, so a
 * show airing tonight never reads "in 0 days".
 */
export function relativeDayLabel(date: string | Date, now: Date = new Date()): string {
  const d = typeof date === "string" ? parseDay(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  const diff = Math.round((startOfDay(d) - startOfDay(now)) / DAY_MS);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff <= 7) return `in ${diff} days`;
  if (diff < -1 && diff >= -7) return `${-diff} days ago`;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}

/** A watchlist entry as the overview's Watchlist row needs it. */
export interface WatchlistRowEntry {
  id: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  date: string;
  addedAt: string;
}

interface MovieIn {
  id: number;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  addedAt: Date | string;
}
interface SeriesIn {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date?: string;
  addedAt: Date | string;
}

function iso(v: Date | string): string {
  return typeof v === "string" ? v : v.toISOString();
}

/**
 * The Watchlist row: movies and shows together, most recently saved first.
 * Shows with a new episode coming are left out: the "New episodes" row above
 * already has them, and the same show twice on one screen reads as a bug.
 */
export function watchlistRowEntries(
  data: {
    movies: { newAndUpcoming: MovieIn[]; collection: MovieIn[] };
    series: { returning: SeriesIn[]; completed: SeriesIn[] };
  },
  limit = OVERVIEW_ROW_LIMIT,
): WatchlistRowEntry[] {
  const movies = [...data.movies.newAndUpcoming, ...data.movies.collection].map(
    (m): WatchlistRowEntry => ({
      id: m.id,
      mediaType: "movie",
      title: m.title,
      posterPath: m.poster_path,
      backdropPath: m.backdrop_path,
      date: m.release_date ?? "",
      addedAt: iso(m.addedAt),
    }),
  );
  const series = [...data.series.returning, ...data.series.completed].map(
    (s): WatchlistRowEntry => ({
      id: s.id,
      mediaType: "tv",
      title: s.name,
      posterPath: s.poster_path,
      backdropPath: s.backdrop_path,
      date: s.first_air_date ?? "",
      addedAt: iso(s.addedAt),
    }),
  );
  return [...movies, ...series]
    .sort((a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt))
    .slice(0, limit);
}

/** "Movie · 2024" / "Series · 2019" (the year alone when there is no date). */
export function kindAndYear(mediaType: "movie" | "tv", date: string): string {
  const kind = mediaType === "movie" ? "Movie" : "Series";
  const year = date.slice(0, 4);
  return /^\d{4}$/.test(year) ? `${kind} · ${year}` : kind;
}

/**
 * "Watched yesterday", "Rated 3 days ago", "Added Mar 4": a verb and when, for
 * the line under a card. The card's own marks (the poster's scoop) already show
 * the stars and the heart, so the line never repeats them.
 */
export function whenLine(verb: string, date: string | Date, now: Date = new Date()): string {
  const label = relativeDayLabel(date, now);
  if (!label) return verb;
  const lower = label === "Today" || label === "Yesterday" ? label.toLowerCase() : label;
  return `${verb} ${lower}`;
}

/** A thumb-only rating has no glyph on the card, so its line says it. */
export function ratedLine(
  item: { score: number | null; liked: boolean; thumb: 1 | -1 | null; ratedAt: string },
  now: Date = new Date(),
): string {
  if (item.score === null && !item.liked && item.thumb !== null) {
    return whenLine(item.thumb === 1 ? "Liked" : "Disliked", item.ratedAt, now);
  }
  return whenLine("Rated", item.ratedAt, now);
}
