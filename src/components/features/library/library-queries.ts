"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import type { RatingsPayload } from "@/lib/library-ratings";
import type { WatchlistMoviesData } from "./watchlist-movies";

/*
 * The Library's three per-viewer reads, ONE hook each, so the overview rows,
 * the section chips and the full sections share the TanStack cache: opening
 * "See all" after the overview renders from memory, and Back from a title
 * restores a section without a refetch (scroll restoration waits on them).
 */

export interface WatchlistSeries {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  first_air_date?: string;
  status: string;
  number_of_seasons: number;
  next_episode_to_air?: {
    air_date: string;
    episode_number: number;
    season_number: number;
  } | null;
  last_episode_to_air?: {
    air_date: string;
    episode_number: number;
    season_number: number;
  } | null;
  addedAt: Date;
}

export interface WatchlistData {
  movies: WatchlistMoviesData;
  series: {
    currentlyAiring: WatchlistSeries[];
    returning: WatchlistSeries[];
    completed: WatchlistSeries[];
    totalCount: number;
  };
}

export interface WatchedMovie {
  id: number;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  release_date?: string;
  runtime?: number;
  genres?: { id: number; name: string }[];
  watchedAt: Date;
}

export interface WatchedData {
  movies: WatchedMovie[];
  totalCount: number;
  allGenres: { id: number; name: string }[];
}

async function getJson<T>(url: string, what: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to fetch ${what}`);
  return (await response.json()) as T;
}

const STALE_MS = 30_000;

function useAuthed(): { enabled: boolean; authLoading: boolean } {
  const { status } = useSession();
  return { enabled: status === "authenticated", authLoading: status === "loading" };
}

export function useWatchlistQuery() {
  const { enabled, authLoading } = useAuthed();
  const query = useQuery({
    queryKey: ["watchlist"],
    queryFn: () => getJson<WatchlistData>("/api/user/watchlist", "watchlist"),
    enabled,
    staleTime: STALE_MS,
  });
  return { ...query, isLoading: authLoading || query.isLoading };
}

export function useWatchedQuery() {
  const { enabled, authLoading } = useAuthed();
  const query = useQuery({
    queryKey: ["watched"],
    queryFn: () => getJson<WatchedData>("/api/user/watched", "watched movies"),
    enabled,
    staleTime: STALE_MS,
  });
  return { ...query, isLoading: authLoading || query.isLoading };
}

export function useRatingsQuery() {
  const { enabled, authLoading } = useAuthed();
  const query = useQuery({
    queryKey: ["ratings"],
    queryFn: () => getJson<RatingsPayload>("/api/user/ratings", "ratings"),
    enabled,
    staleTime: STALE_MS,
  });
  return { ...query, isLoading: authLoading || query.isLoading };
}

/** Total titles on the watchlist (movies + shows), or null while unknown. */
export function watchlistTotal(data: WatchlistData | undefined): number | null {
  if (!data) return null;
  return (data.movies?.totalCount ?? 0) + (data.series?.totalCount ?? 0);
}
