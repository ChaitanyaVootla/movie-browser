/**
 * "Watch again" on the home page: which films the signed-in viewer would enjoy
 * seeing again, in what order, and the one short reason shown under each.
 *
 * Pure: no database, no clock, no locale APIs. The caller passes the viewer's
 * history rows (one per film, `fetchRewatchHistory` in
 * `server/db/postgres/social/rewatch.ts`) and today's calendar day.
 * Engineering notes: `.claude/rules/home-page.md` → Watch again.
 *
 * Films only. A series rewatch is a much bigger ask, and a series' "watched"
 * state is progress-based, so v1 leaves series out.
 */

/** One film the viewer has seen (a WATCH event) or rated, with everything the ranking needs. */
export interface RewatchHistoryRow {
  id: number;
  title: string;
  backdropPath: string | null;
  posterPath: string | null;
  /** TMDB release date, "YYYY-MM-DD", or null. */
  releaseDate: string | null;
  collectionId: number | null;
  /** WATCH events for this film (NOTE entries are not viewings). 0 = rated only. */
  watchCount: number;
  /**
   * The latest day the viewer can have seen it, "YYYY-MM-DD": the dated watch,
   * or for a dateless watch (BACKFILL, imports, the rating cascade) the day the
   * row was written, which is an upper bound. Null when there is no WATCH event.
   */
  lastSeen: string | null;
  /** Canonical rating 1–10 (half-stars × 2), or null. */
  score: number | null;
  /** Legacy thumb: 1 / -1, or null. */
  thumb: number | null;
  liked: boolean;
  /** Day the rating row was written ("YYYY-MM-DD"), or null when unrated. */
  ratedOn: string | null;
  favorite: boolean;
  /** The next film of the same collection released after this one, inside the sequel window. */
  sequelTitle: string | null;
  sequelDate: string | null;
  /** A subscription / free service carrying it in the viewer's country. */
  provider: string | null;
  /** That service's logo (TMDB file path), when known. */
  providerLogo?: string | null;
}

export type RewatchReasonKind =
  | "sequel"
  | "anniversary"
  | "favorite"
  | "rewatched"
  | "score"
  | "loved"
  | "liked";

/** What the client renders. Viewer-only data: never put this in cacheable HTML. */
export interface RewatchPick {
  id: number;
  title: string;
  backdropPath: string | null;
  posterPath: string | null;
  reason: string;
  reasonKind: RewatchReasonKind;
  provider: string | null;
  /** The service's logo (TMDB file path); the card shows it instead of the name. */
  providerLogo?: string | null;
}

/** Below this the section does not render at all. */
export const REWATCH_MIN_ITEMS = 3;
export const REWATCH_MAX_ITEMS = 10;
/** A plain "you loved it" needs at least a year since the viewer last saw it. */
export const REWATCH_MIN_GAP_DAYS = 365;
/** "Before Part Three" is a strong enough reason to ask sooner. */
export const REWATCH_SEQUEL_MIN_GAP_DAYS = 120;
/** A sequel counts from this many days before it opens to this many after. */
export const SEQUEL_LEAD_DAYS = 60;
export const SEQUEL_TAIL_DAYS = 14;
/** Release anniversaries: within this many days of today, round ages only. */
export const ANNIVERSARY_WINDOW_DAYS = 3;
/** Affinity a film needs without a timely hook. Score 8, a heart, a favourite or two viewings. */
export const REWATCH_MIN_AFFINITY = 1.4;
/** Scores at or below this rule a film out, whatever else is true. */
export const REWATCH_MAX_BAD_SCORE = 6;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_MS = 86_400_000;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Days since 1970-01-01 for a "YYYY-MM-DD" day (UTC arithmetic: calendar days, not instants). */
export function dayNumber(day: string): number | null {
  if (!DAY_RE.test(day)) return null;
  const ms = Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
  return Number.isFinite(ms) ? Math.floor(ms / DAY_MS) : null;
}

function dayString(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

/** The release-date range the sequel lookup searches, for the SQL. */
export function sequelWindow(today: string): { from: string; to: string } | null {
  const t = dayNumber(today);
  if (t === null) return null;
  return { from: dayString(t - SEQUEL_TAIL_DAYS), to: dayString(t + SEQUEL_LEAD_DAYS) };
}

function shortDate(day: string): string {
  return `${MONTHS[Number(day.slice(5, 7)) - 1] ?? ""} ${Number(day.slice(8, 10))}`;
}

function stars(score: number): string {
  const s = score / 2;
  return `${Number.isInteger(s) ? s : s.toFixed(1)} ${s === 1 ? "star" : "stars"}`;
}

/** " in 2023", or "" when the year is the current one (no "in 2026" on a rating made this year). */
function inYear(day: string | null, today: string): string {
  if (!day) return "";
  const year = day.slice(0, 4);
  return year === today.slice(0, 4) ? "" : ` in ${year}`;
}

/** How much the viewer's own signals say they would enjoy it again. Null = ruled out. */
export function affinity(row: RewatchHistoryRow): number | null {
  if (row.score !== null && row.score <= REWATCH_MAX_BAD_SCORE) return null;
  if (row.thumb !== null && row.thumb < 0) return null;
  let a = 0;
  if (row.favorite) a += 3;
  if (row.score !== null) a += row.score >= 10 ? 2.5 : row.score >= 9 ? 2 : row.score >= 8 ? 1.4 : 0.6;
  else if (row.thumb === 1) a += 0.8;
  if (row.liked) a += 1.4;
  if (row.watchCount >= 2) a += 1.5 + 0.3 * Math.min(row.watchCount - 2, 2);
  return a;
}

/** The round age the film turns within the anniversary window of today, or null. */
export function anniversaryAge(releaseDate: string | null, today: string): number | null {
  const t = dayNumber(today);
  if (!releaseDate || t === null || dayNumber(releaseDate) === null) return null;
  const releaseYear = Number(releaseDate.slice(0, 4));
  const todayYear = Number(today.slice(0, 4));
  // The anniversary can fall in last year or next year when today is near New Year.
  for (const year of [todayYear - 1, todayYear, todayYear + 1]) {
    const mmdd = releaseDate.slice(5) === "02-29" ? "02-28" : releaseDate.slice(5);
    const n = dayNumber(`${year}-${mmdd}`);
    if (n === null || Math.abs(n - t) > ANNIVERSARY_WINDOW_DAYS) continue;
    const age = year - releaseYear;
    return age >= 10 && age % 5 === 0 ? age : null;
  }
  return null;
}

interface Scored {
  row: RewatchHistoryRow;
  rank: number;
  reason: string;
  reasonKind: RewatchReasonKind;
}

function sequelReason(row: RewatchHistoryRow, today: string, t: number): string | null {
  if (!row.sequelTitle || !row.sequelDate) return null;
  const s = dayNumber(row.sequelDate);
  if (s === null || s - t > SEQUEL_LEAD_DAYS || t - s > SEQUEL_TAIL_DAYS) return null;
  // The sequel must come after this film (the SQL asks for that too).
  if (row.releaseDate && row.releaseDate >= row.sequelDate) return null;
  if (s > t) return `Before ${row.sequelTitle}, out ${shortDate(row.sequelDate)}`;
  if (s === t) return `${row.sequelTitle} is out today`;
  return `${row.sequelTitle} is out now`;
}

function plainReason(row: RewatchHistoryRow, today: string): { reason: string; kind: RewatchReasonKind } {
  if (row.favorite) return { reason: "One of your four favourites", kind: "favorite" };
  if (row.watchCount >= 2) return { reason: `You've seen it ${row.watchCount} times`, kind: "rewatched" };
  if (row.score !== null && row.score >= 8) {
    return { reason: `You gave it ${stars(row.score)}${inYear(row.ratedOn, today)}`, kind: "score" };
  }
  if (row.liked) return { reason: `You loved it${inYear(row.ratedOn, today)}`, kind: "loved" };
  if (row.score !== null) {
    return { reason: `You gave it ${stars(row.score)}${inYear(row.ratedOn, today)}`, kind: "score" };
  }
  return { reason: `You liked it${inYear(row.ratedOn ?? row.lastSeen, today)}`, kind: "liked" };
}

function scoreRow(row: RewatchHistoryRow, today: string, t: number): Scored | null {
  const a = affinity(row);
  if (a === null) return null;
  // A rating with no watch event (the calibration deck, pre-cascade ratings) still
  // means "seen"; the rating day bounds when.
  const seenBy = row.lastSeen ?? row.ratedOn;
  const seen = seenBy ? dayNumber(seenBy) : null;
  if (seen === null) return null;
  const gap = t - seen;

  const sequel = sequelReason(row, today, t);
  if (sequel !== null && gap >= REWATCH_SEQUEL_MIN_GAP_DAYS) {
    return { row, rank: 5 + a + Math.min(gap / 365, 6) * 0.3, reason: sequel, reasonKind: "sequel" };
  }
  if (a < REWATCH_MIN_AFFINITY || gap < REWATCH_MIN_GAP_DAYS) return null;

  const age = anniversaryAge(row.releaseDate, today);
  const rank = a + Math.min(gap / 365, 6) * 0.3 + (age !== null ? 1.5 : 0) + (row.provider ? 0.8 : 0);
  if (age !== null) return { row, rank, reason: `${age} years old this week`, reasonKind: "anniversary" };
  const plain = plainReason(row, today);
  return { row, rank, reason: plain.reason, reasonKind: plain.kind };
}

/**
 * Pick and order the films, one per collection, at most `REWATCH_MAX_ITEMS`.
 * Returns [] when fewer than `REWATCH_MIN_ITEMS` qualify: the section must
 * never show a thin row.
 */
export function selectRewatch(rows: readonly RewatchHistoryRow[], today: string): RewatchPick[] {
  const t = dayNumber(today);
  if (t === null) return [];
  const scored: Scored[] = [];
  const seenIds = new Set<number>();
  for (const row of rows) {
    if (seenIds.has(row.id) || !row.backdropPath) continue;
    seenIds.add(row.id);
    const s = scoreRow(row, today, t);
    if (s) scored.push(s);
  }
  scored.sort(
    (x, y) =>
      y.rank - x.rank ||
      (y.row.releaseDate ?? "").localeCompare(x.row.releaseDate ?? "") ||
      x.row.id - y.row.id
  );

  const picks: RewatchPick[] = [];
  const collections = new Set<number>();
  for (const s of scored) {
    if (picks.length >= REWATCH_MAX_ITEMS) break;
    if (s.row.collectionId !== null) {
      if (collections.has(s.row.collectionId)) continue;
      collections.add(s.row.collectionId);
    }
    picks.push({
      id: s.row.id,
      title: s.row.title,
      backdropPath: s.row.backdropPath,
      posterPath: s.row.posterPath,
      reason: s.reason,
      reasonKind: s.reasonKind,
      provider: s.row.provider,
      providerLogo: s.row.providerLogo ?? null,
    });
  }
  return picks.length >= REWATCH_MIN_ITEMS ? picks : [];
}
