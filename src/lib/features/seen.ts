/*
 * What the viewer has already seen, for the Spotlight pages (pure, tested).
 *
 * The pages are ISR-cached and know nothing about the viewer. Their client
 * islands read the user store after it hydrates (`useViewerLibrary` in
 * components/features/spotlight/viewer-state.tsx) and pass the parts they need
 * here. Same definition as the poster cards (`useCardPersonalState`):
 * - a film is seen when it is in `watchedMovies`;
 * - a series is seen when its progress reaches its episode count, and is
 *   "started" while it has progress short of that.
 *
 * Titles are identified by their site path (`/movie/123/slug`), which every
 * list on these pages already carries, so no list needs an extra id field.
 */

export type SeenMediaType = "movie" | "series";

export interface MediaRef {
  type: SeenMediaType;
  id: number;
}

/** The two parts of the user library this module reads. */
export interface ViewerLibrary {
  watchedMovies: ReadonlySet<number>;
  seriesProgress: ReadonlyMap<number, { watched: number; total: number | null }>;
}

export type SeenState = "seen" | "started" | "unseen";

const MEDIA_PATH = /^\/(movie|series)\/(\d+)(?:[/?#]|$)/;

/** `/movie/693134/dune-part-two` → `{ type: "movie", id: 693134 }`; anything else → null. */
export function mediaRefFromHref(href: string): MediaRef | null {
  const match = MEDIA_PATH.exec(href);
  if (!match) return null;
  const id = Number(match[2]);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return { type: match[1] === "movie" ? "movie" : "series", id };
}

export function seenState(ref: MediaRef | null, library: ViewerLibrary): SeenState {
  if (!ref) return "unseen";
  if (ref.type === "movie") return library.watchedMovies.has(ref.id) ? "seen" : "unseen";
  const progress = library.seriesProgress.get(ref.id);
  if (!progress || progress.watched <= 0) return "unseen";
  if (progress.total != null && progress.total > 0 && progress.watched >= progress.total) {
    return "seen";
  }
  return "started";
}

export function isSeenHref(href: string, library: ViewerLibrary): boolean {
  return seenState(mediaRefFromHref(href), library) === "seen";
}

export interface SeenTally {
  /** Titles in the list (each href counted once). */
  total: number;
  seen: number;
  /** Series with progress short of the end. */
  started: number;
  /** Not seen: `total - seen`. */
  left: number;
}

/** How much of a list the viewer has seen. Duplicate hrefs count once. */
export function tallySeen(hrefs: readonly string[], library: ViewerLibrary): SeenTally {
  const unique = [...new Set(hrefs)];
  let seen = 0;
  let started = 0;
  for (const href of unique) {
    const state = seenState(mediaRefFromHref(href), library);
    if (state === "seen") seen += 1;
    else if (state === "started") started += 1;
  }
  return { total: unique.length, seen, started, left: unique.length - seen };
}

export interface CatchUpItem {
  href: string;
  isMovie: boolean;
  /** Minutes; null when unknown. */
  runtime: number | null;
}

export interface CatchUpLeft extends SeenTally {
  /** Films still to watch. */
  filmsLeft: number;
  /** Series not finished. */
  seriesLeft: number;
  /** Runtime of the films still to watch. */
  filmMinutesLeft: number;
}

/** What is left of a catch-up list: the titles not seen, and the films' runtime. */
export function catchUpLeft(items: readonly CatchUpItem[], library: ViewerLibrary): CatchUpLeft {
  const byHref = new Map(items.map((item) => [item.href, item]));
  const tally = tallySeen([...byHref.keys()], library);
  let filmsLeft = 0;
  let seriesLeft = 0;
  let filmMinutesLeft = 0;
  for (const item of byHref.values()) {
    if (isSeenHref(item.href, library)) continue;
    if (item.isMovie) {
      filmsLeft += 1;
      filmMinutesLeft += item.runtime ?? 0;
    } else {
      seriesLeft += 1;
    }
  }
  return { ...tally, filmsLeft, seriesLeft, filmMinutesLeft };
}

/** "You have seen 3 of 12." / "You have seen all 12." — null when nothing is seen. */
export function seenSentence(tally: SeenTally): string | null {
  if (tally.seen === 0 || tally.total === 0) return null;
  if (tally.seen === tally.total) {
    return tally.total === 1 ? "You have seen it." : `You have seen all ${tally.total}.`;
  }
  return `You have seen ${tally.seen} of ${tally.total}.`;
}

/** "Has the viewer seen / disliked it?" as predicates (TMDB's "tv" accepted for "series"). */
export interface ViewerPredicates {
  /** A watched film, or a series watched to the end (one in progress is not). */
  watched: (id: number, mediaType: SeenMediaType | "tv") => boolean;
  /** Thumbed down, or rated 4/10 or lower. */
  disliked: (id: number, mediaType: SeenMediaType | "tv") => boolean;
}

/** "Disliked": the thumb is down (-1), or the score is 4/10 (two stars) or lower. */
export function isDislikedRating(thumb: number | null | undefined, score: number | null | undefined): boolean {
  return thumb === -1 || (score != null && score <= 4);
}
