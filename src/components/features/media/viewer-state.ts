"use client";

import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { useMounted } from "@/hooks/use-mounted";
import {
  isDislikedRating,
  seenState,
  type SeenState,
  type ViewerLibrary,
  type ViewerPredicates,
} from "@/lib/features/seen";
import {
  selectIsInWatchlist,
  selectLiked,
  selectScore,
  selectSeriesProgress,
  useUserStore,
} from "@/stores/user";
import { hasPersonalState, type PersonalCardState } from "./social-signals";

/*
 * THE viewer-state layer: what the signed-in viewer has done with a title
 * (watched, rated, loved, watchlisted, series progress, disliked), read from the
 * user store. Every surface reads it through here: the poster and wide cards
 * (`movie/card-core.tsx`), the home page tiles (`home/rows/cards.tsx`) and the
 * Spotlight pages (`spotlight/viewer-state.tsx`). The marks drawn from it are in
 * `viewer-marks.tsx`.
 *
 * Nothing here returns personal state before the component has mounted AND the
 * store has hydrated from /api/user/library, so ISR HTML and the first client
 * render are the same for every visitor. (`useMounted` is true at once on a
 * client navigation, so this costs no extra render there.)
 *
 * The definitions (one place, pure, tested in `lib/features/seen.ts`):
 * - a film is watched when it is in `watchedMovies`;
 * - a series is watched when its progress reaches its episode count, and is
 *   started while it has progress short of that;
 * - disliked = thumb down, or a score of 4/10 or lower.
 */

/** Accepts the TMDB word ("tv") as well as ours ("series"). */
export type ViewerMediaType = "movie" | "series" | "tv";

export function storeMediaType(mediaType: ViewerMediaType): "movie" | "series" {
  return mediaType === "movie" ? "movie" : "series";
}

export interface TitleViewerState {
  /** The store has hydrated and the component has mounted: the rest is real. */
  ready: boolean;
  state: SeenState;
  personal: PersonalCardState;
  /** Some cluster/chip to draw. */
  show: boolean;
  /** Seen to the end (a film watched, a series finished): the art goes grey. */
  watched: boolean;
  /** Series progress short of the end, 0 to 100; else null. */
  progressPct: number | null;
  disliked: boolean;
}

const NOTHING: TitleViewerState = {
  ready: false,
  state: "unseen",
  personal: { stars: null, loved: false, watched: false, watchlisted: false },
  show: false,
  watched: false,
  progressPct: null,
  disliked: false,
};

/** One title's state, from ONE store subscription. NOTHING until mounted and hydrated. */
export function useTitleViewerState(id: number, mediaType: ViewerMediaType): TitleViewerState {
  const mounted = useMounted();
  const type = storeMediaType(mediaType);
  const s = useUserStore(
    useShallow((state) => ({
      hydrated: state.isHydrated,
      watchedMovie: type === "movie" && state.watchedMovies.has(id),
      inWatchlist: selectIsInWatchlist(id, type)(state),
      score: selectScore(id, type)(state),
      loved: selectLiked(id, type)(state),
      thumb: state.ratings.get(`${type}:${id}`),
      progress: type === "series" ? selectSeriesProgress(id)(state) : undefined,
    }))
  );
  if (!mounted || !s.hydrated || id <= 0) return NOTHING;

  const state = seenState(
    { type, id },
    {
      watchedMovies: new Set(s.watchedMovie ? [id] : []),
      seriesProgress: new Map(s.progress ? [[id, s.progress]] : []),
    }
  );
  const watched = state === "seen";
  const personal: PersonalCardState = {
    // The canonical score is 1-10; the glyphs take the half-star scale (0.5-5).
    stars: s.score != null ? s.score / 2 : null,
    loved: s.loved,
    watched,
    watchlisted: s.inWatchlist,
  };
  return {
    ready: true,
    state,
    personal,
    show: hasPersonalState(personal),
    watched,
    progressPct: state === "started" && s.progress ? s.progress.pct : null,
    disliked: isDislikedRating(s.thumb, s.score),
  };
}

/** The viewer's library as predicates, for lists that leave seen titles out. */
export interface ViewerHistory extends ViewerLibrary, ViewerPredicates {
  /** Every movie id the viewer has watched or disliked (for a server top-up's exclusions). */
  seenOrDislikedMovieIds: () => number[];
}

/** The viewer's history, or null until mounted and hydrated (guests stay null: their store never hydrates). */
export function useViewerHistory(): ViewerHistory | null {
  const mounted = useMounted();
  const s = useUserStore(
    useShallow((st) => ({
      hydrated: st.isHydrated,
      watchedMovies: st.watchedMovies,
      ratings: st.ratings,
      scores: st.scores,
      seriesProgress: st.seriesProgress,
    }))
  );
  const ready = mounted && s.hydrated;
  return useMemo(() => {
    if (!ready) return null;
    const key = (id: number, t: ViewerMediaType) => `${storeMediaType(t)}:${id}`;
    const library: ViewerLibrary = { watchedMovies: s.watchedMovies, seriesProgress: s.seriesProgress };
    return {
      ...library,
      watched: (id, t) => seenState({ type: storeMediaType(t), id }, library) === "seen",
      disliked: (id, t) => isDislikedRating(s.ratings.get(key(id, t)), s.scores.get(key(id, t))),
      seenOrDislikedMovieIds: () => {
        const ids = new Set(s.watchedMovies);
        for (const k of new Set([...s.ratings.keys(), ...s.scores.keys()])) {
          if (!k.startsWith("movie:")) continue;
          const id = Number(k.slice(6));
          if (isDislikedRating(s.ratings.get(k), s.scores.get(k))) ids.add(id);
        }
        return [...ids];
      },
    };
  }, [ready, s.watchedMovies, s.ratings, s.scores, s.seriesProgress]);
}
